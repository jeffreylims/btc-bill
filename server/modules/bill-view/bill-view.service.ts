import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import type {
  AccountAddressBill,
  AccountTxItem,
  BillFingerprintCheck,
  BtcAddressBill,
  BtcTxItem,
  ChainBillView,
  ChainConfig,
  EthAddressBill,
  EthTxItem,
  ViewAmount,
  ViewDocument,
  ViewDocumentSection,
  ViewFreshness,
  ViewMetricCard,
  ViewMonthCell,
  ViewMonthColumn,
  ViewMonthRow,
  ViewMonthly,
  ViewTx,
} from '@shared/api.interface';
import {
  BTC_ADDRESS_TYPE_LABELS,
  VERDICT_KIND_LABELS,
} from '@shared/api.interface';
import type { AdminVerdictThresholds } from '@shared/api.interface';
import { ChainRegistryService } from '@server/modules/chain/chain.registry';
import { AppConfigService } from '@server/modules/app-config/app-config.service';
import { DEFAULT_VERDICT_THRESHOLDS } from '@server/modules/app-config/app-config.defaults';
import { VERDICT_RULES_CONFIG } from '@server/modules/verdict/verdict.config';
import { toVerdictInput } from '@server/modules/verdict/verdict.mapper';
import {
  createTokenOnlyVerdict,
  createUnknownVerdict,
  evaluateVerdict,
} from '@server/modules/verdict/verdict.rules';
import type { AddressVerdict } from '@shared/api.interface';

import {
  computeAccountBillFingerprint,
  computeBtcBillFingerprint,
  computeEthBillFingerprint,
} from './bill-fingerprint';
import {
  buildAccountTx,
  buildBtcTx,
  buildEthTx,
  btcFiatText,
} from './tx-view.builder';
import {
  formatAtomic,
  formatGeneratedAt,
  formatMonthLabel,
  makeAmount,
  makeUnsignedAmount,
  shortenMiddle,
} from './view.shared';
import { emptyFlow } from '@server/common/utils/token-flow';

interface BtcTotals {
  confirmedCount: number;
  coinbaseCount: number;
  coinbaseSat: number;
  incomeSat: number;
  expenseSat: number;
}

interface EthTotals {
  successCount: number;
  failedCount: number;
  incomeWei: bigint;
  specialInflowWei: bigint;
  specialInflowCount: number;
  expenseWei: bigint;
  selfCount: number;
  selfWei: bigint;
  gasFeeWei: bigint;
  netWei: bigint;
}

interface AccountTotals {
  successCount: number;
  failedCount: number;
  incomeAtomic: bigint;
  incomeCount: number;
  expenseAtomic: bigint;
  expenseCount: number;
  selfCount: number;
  selfAtomic: bigint;
  feeAtomic: bigint;
  netAtomic: bigint;
}

@Injectable()
export class BillViewService {
  constructor(
    private readonly chainRegistry: ChainRegistryService,
    private readonly configService: AppConfigService,
  ) {}

  async getView(
    chain: string,
    address: string,
    bypassCache = false,
    ipMasked = '',
  ): Promise<ChainBillView> {
    const { adapter, config } = await this.chainRegistry.resolve(chain);
    if (config.available === false) {
      throw new ServiceUnavailableException(
        config.unavailableMessage || '这条链暂时没有开放',
      );
    }
    const bill = await adapter.getAddressBill(address, {
      bypassCache,
      ipMasked,
    });
    return this.buildView(bill, config);
  }

  /** 校验：按同一口径复算该地址账单指纹，与传入值比对（格式不合法按 400 处理） */
  checkFingerprint(
    view: ChainBillView,
    expected: string,
  ): BillFingerprintCheck {
    const normalized = expected.trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/u.test(normalized)) {
      throw new BadRequestException(
        '指纹格式不正确：应为 64 位十六进制字符',
      );
    }
    return {
      chain: view.chain,
      address: view.address,
      expected: normalized,
      fingerprint: view.fingerprint,
      fingerprintShort: view.fingerprintShort,
      match: view.fingerprint === normalized,
    };
  }

  async buildView(
    bill: ChainAddressBillLike,
    config: ChainConfig,
  ): Promise<ChainBillView> {
    const [thresholds, copy] = await Promise.all([
      this.configService.getThresholds(),
      this.configService.getCopy(),
    ]);
    const verdict = this.buildConclusion(bill, thresholds);
    const headline =
      verdict.verdict === 'unknown' &&
      verdict.headline === '暂无可核对的交易记录'
        ? copy.unknownHeadline
        : verdict.headline;
    const nowMs = Date.now();
    const common = {
      schemaVersion: 1 as const,
      chainName: config.name,
      symbol: config.symbol,
      generatedAt: bill.generatedAt,
      generatedAtText: `${formatGeneratedAt(bill.generatedAt)}（北京时间）`,
      freshness: buildFreshness(bill),
      source: bill.source,
      sourceName: bill.dataSourceName,
      sourceUrl: config.dataSourceUrl ?? '',
      scopeNote: copy.scopeNote,
      conclusion: {
        verdict: verdict.verdict,
        kindLabel: VERDICT_KIND_LABELS[verdict.verdict],
        headline,
        reasons: verdict.reasons,
        dataCompleteness: verdict.dataCompleteness,
        isUnknown: verdict.verdict === 'unknown',
        disclaimer: copy.disclaimer,
        scopeLine: copy.conclusionScopeLine,
      },
    };

    if (bill.chain === 'btc') {
      return this.buildBtcView(bill, config, common, nowMs);
    }
    if (bill.chain === 'eth' || bill.chain === 'bsc') {
      return this.buildEthView(bill, config, common, nowMs);
    }
    if (
      bill.chain === 'tron' ||
      bill.chain === 'sol' ||
      bill.chain === 'gram'
    ) {
      return this.buildAccountView(bill, config, common, nowMs);
    }
    throw new ServiceUnavailableException('这条链暂时没有开放');
  }

  private buildConclusion(
    bill: ChainAddressBillLike,
    thresholds: AdminVerdictThresholds,
  ): AddressVerdict {
    const contractOnlyCount = this.countContractOnlyRows(bill);
    if (contractOnlyCount !== null) {
      return createTokenOnlyVerdict(contractOnlyCount);
    }
    const input = toVerdictInput(bill);
    if (input === null) {
      return createUnknownVerdict();
    }
    const rules = {
      ...VERDICT_RULES_CONFIG,
      fresh: { maxTxCount: thresholds.freshMaxTxCount },
      longIdle: { days: thresholds.longIdleDays },
      concentration: { ratio: thresholds.concentrationRatio },
    };
    try {
      return evaluateVerdict(
        input,
        rules,
        undefined,
        thresholds.unconfirmedRatio,
      );
    } catch {
      return createUnknownVerdict();
    }
  }

  private countContractOnlyRows(
    bill: ChainAddressBillLike,
  ): number | null {
    if (
      bill.chain !== 'tron' &&
      bill.chain !== 'sol' &&
      bill.chain !== 'gram'
    ) {
      return null;
    }
    const txs = bill.confirmedTxs;
    if (!Array.isArray(txs) || txs.length === 0) {
      return null;
    }
    const allContract = txs.every(
      (tx: AccountTxItem): boolean => tx.isContractTransfer === true,
    );
    return allContract ? txs.length : null;
  }

  private buildBtcTotals(txs: BtcTxItem[]): BtcTotals {
    return txs.reduce<BtcTotals>(
      (totals, tx) => {
        const isCoinbase = tx.isCoinbase;
        return {
          confirmedCount: totals.confirmedCount + 1,
          coinbaseCount: totals.coinbaseCount + (isCoinbase ? 1 : 0),
          coinbaseSat:
            totals.coinbaseSat + (isCoinbase ? tx.inflowSat : 0),
          incomeSat:
            totals.incomeSat +
            (!isCoinbase && tx.direction === 'in' ? tx.inflowSat : 0),
          expenseSat:
            totals.expenseSat +
            (tx.direction === 'out'
              ? tx.outflowSat
              : tx.direction === 'self'
                ? tx.feeSat
                : 0),
        };
      },
      {
        confirmedCount: 0,
        coinbaseCount: 0,
        coinbaseSat: 0,
        incomeSat: 0,
        expenseSat: 0,
      },
    );
  }

  private buildEthTotals(txs: EthTxItem[]): EthTotals {
    return txs.reduce<EthTotals>(
      (totals, tx) => {
        const ordinaryIncome =
          !tx.isError && tx.direction === 'in' && !tx.isSpecialInflow;
        const specialIncome =
          !tx.isError && tx.direction === 'in' && tx.isSpecialInflow;
        const selfTransfer = !tx.isError && tx.direction === 'self';
        return {
          successCount: totals.successCount + (tx.isError ? 0 : 1),
          failedCount: totals.failedCount + (tx.isError ? 1 : 0),
          incomeWei:
            totals.incomeWei +
            (ordinaryIncome ? BigInt(tx.inflowWei) : 0n),
          specialInflowWei:
            totals.specialInflowWei +
            (specialIncome ? BigInt(tx.inflowWei) : 0n),
          specialInflowCount:
            totals.specialInflowCount + (specialIncome ? 1 : 0),
          expenseWei:
            totals.expenseWei +
            (tx.direction === 'out' ? BigInt(tx.outflowWei) : 0n),
          selfCount: totals.selfCount + (selfTransfer ? 1 : 0),
          selfWei:
            totals.selfWei +
            (selfTransfer ? BigInt(tx.valueWei) : 0n),
          gasFeeWei:
            totals.gasFeeWei +
            (tx.feeBearer === 'self' ? BigInt(tx.gasFeeWei) : 0n),
          netWei: totals.netWei + BigInt(tx.netWei),
        };
      },
      {
        successCount: 0,
        failedCount: 0,
        incomeWei: 0n,
        specialInflowWei: 0n,
        specialInflowCount: 0,
        expenseWei: 0n,
        selfCount: 0,
        selfWei: 0n,
        gasFeeWei: 0n,
        netWei: 0n,
      },
    );
  }

  private buildAccountTotals(txs: AccountTxItem[]): AccountTotals {
    return txs.reduce<AccountTotals>(
      (totals, tx) => {
        const income = !tx.isError && tx.direction === 'in';
        const selfTransfer = !tx.isError && tx.direction === 'self';
        const feeOnlyExpense =
          tx.direction !== 'out' &&
          tx.direction !== 'self' &&
          tx.feeBearer === 'self'
            ? BigInt(tx.feeAtomic)
            : 0n;
        const expense =
          (tx.direction === 'out' ? BigInt(tx.outflowAtomic) : 0n) +
          feeOnlyExpense;
        return {
          successCount: totals.successCount + (tx.isError ? 0 : 1),
          failedCount: totals.failedCount + (tx.isError ? 1 : 0),
          incomeAtomic:
            totals.incomeAtomic +
            (income ? BigInt(tx.inflowAtomic) : 0n),
          incomeCount: totals.incomeCount + (income ? 1 : 0),
          expenseAtomic: totals.expenseAtomic + expense,
          expenseCount: totals.expenseCount + (expense > 0n ? 1 : 0),
          selfCount: totals.selfCount + (selfTransfer ? 1 : 0),
          selfAtomic:
            totals.selfAtomic +
            (selfTransfer ? BigInt(tx.valueAtomic) : 0n),
          feeAtomic:
            totals.feeAtomic +
            (tx.feeBearer === 'self' ? BigInt(tx.feeAtomic) : 0n),
          netAtomic: totals.netAtomic + BigInt(tx.netAtomic),
        };
      },
      {
        successCount: 0,
        failedCount: 0,
        incomeAtomic: 0n,
        incomeCount: 0,
        expenseAtomic: 0n,
        expenseCount: 0,
        selfCount: 0,
        selfAtomic: 0n,
        feeAtomic: 0n,
        netAtomic: 0n,
      },
    );
  }

  private buildBtcView(
    bill: BtcAddressBill,
    config: ChainConfig,
    common: CommonView,
    nowMs: number,
  ): ChainBillView {
    const totals = this.buildBtcTotals(bill.confirmedTxs);
    const txs = bill.confirmedTxs.map((tx: BtcTxItem) =>
      buildBtcTx(tx, bill, nowMs),
    );
    const pendingTxs = bill.pendingTxs.map((tx: BtcTxItem) =>
      buildBtcTx(tx, bill, nowMs),
    );
    const latestRaw = bill.pendingTxs[0] ?? bill.confirmedTxs[0] ?? null;
    const latest = latestRaw
      ? buildBtcTx(latestRaw, bill, nowMs)
      : null;
    const fiat = btcFiatText(bill);
    const metrics: ViewMetricCard[] = [
      {
        icon: 'wallet',
        label: '地址余额',
        value: `${formatAtomic(BigInt(bill.balanceSat), 8)} BTC`,
        hint: `由 ${bill.chainStats.utxoCount.toLocaleString('zh-CN')} 个 UTXO 组成，也就是还没花掉的收款`,
        extra: fiat ? `${fiat} · 仅供参考，价格随行情波动` : null,
        tone: 'neutral',
      },
      {
        icon: 'in',
        label: '本批转账到账',
        value: `+${formatAtomic(BigInt(totals.incomeSat), 8)} BTC`,
        hint: `${totals.confirmedCount} 笔已确认交易${
          totals.coinbaseCount > 0
            ? `，其中系统奖励 ${totals.coinbaseCount} 笔`
            : ''
        }`,
        extra:
          totals.coinbaseSat > 0
            ? `另有系统奖励 +${formatAtomic(
                BigInt(totals.coinbaseSat),
                8,
              )} BTC（非转账）`
            : null,
        tone: 'income',
      },
      {
        icon: 'out',
        label: '本批扣款',
        value:
          totals.expenseSat > 0
            ? `-${formatAtomic(BigInt(totals.expenseSat), 8)} BTC`
            : '0 BTC',
        hint: '含本地址支付的手续费',
        extra: null,
        tone: totals.expenseSat > 0 ? 'expense' : 'neutral',
      },
    ];
    const monthly = this.buildBtcMonthly(bill, totals);
    const fingerprint = computeBtcBillFingerprint(bill, totals);
    const document = this.buildDocument({
      chain: 'btc',
      title: 'BTC 链上账单',
      address: bill.address,
      generatedAtText: common.generatedAtText,
      addressTypeLabel: BTC_ADDRESS_TYPE_LABELS[bill.addressType],
      sourceName: bill.dataSourceName,
      monthly,
      txs,
      pendingTxs,
      scopeNote: common.scopeNote,
      symbol: 'BTC',
      feeLabel: '手续费',
    });
    return {
      ...common,
      chain: 'btc',
      decimals: 8,
      address: bill.address,
      addressTypeLabel: BTC_ADDRESS_TYPE_LABELS[bill.addressType],
      conclusionLayout: 'balance',
      balanceLabel: '地址余额',
      balance: makeUnsignedAmount(bill.balanceSat, 8, 'BTC'),
      balanceNote: `由 ${bill.chainStats.utxoCount.toLocaleString(
        'zh-CN',
      )} 个 UTXO 组成，也就是还没花掉的收款`,
      fiatText: fiat,
      fiatNote: fiat ? '仅供参考，价格随行情波动' : null,
      metrics,
      latest,
      latestEmptyText:
        '这个地址还没有链上转账，暂时没有“最近一笔”可以看。',
      pendingCount: pendingTxs.length,
      pendingNotice:
        pendingTxs.length > 0
          ? `还有 ${pendingTxs.length} 笔在排队，没算进下面的账单。`
          : null,
      monthly,
      tokens: emptyFlow('empty', 'BTC'),
      txs,
      pendingTxs,
      txTitle: '逐笔明细',
      txSubtitle: '按时间从新到旧，展开可以看地址和金额去向。',
      pendingTitle: '待打包交易',
      pendingSubtitle: '还没上链，不计入下面的月度汇总。',
      emptyTitle: '这次没有拉到交易记录',
      emptyText:
        '地址可能刚创建、还没有收到 BTC，或者记录不在公开接口返回的这一批里。可以换一个地址，或稍后刷新再试。',
      limitsTitle: '账单范围与限制',
      limits: this.buildLimits(
        bill,
        txs,
        pendingTxs,
        config.scopeNotes,
      ),
      document,
      truncated: bill.truncated,
      hasAnyTx: txs.length + pendingTxs.length > 0,
      fingerprint,
      fingerprintShort: fingerprint.slice(0, 16),
    };
  }

  private buildEthView(
    bill: EthAddressBill,
    config: ChainConfig,
    common: CommonView,
    _nowMs: number,
  ): ChainBillView {
    const symbol = config.symbol;
    const totals = this.buildEthTotals(bill.confirmedTxs);
    const fingerprint = computeEthBillFingerprint(bill, totals);
    const txs = bill.confirmedTxs.map((tx: EthTxItem) =>
      buildEthTx(tx, symbol, config.explorerTxUrlTemplate),
    );
    const latest = txs[0] ?? null;
    const metrics: ViewMetricCard[] = [
      {
        icon: 'wallet',
        label: '地址余额',
        value: `${formatAtomic(BigInt(bill.balanceWei), 18)} ${symbol}`,
        hint: `地址当前全部 ${symbol} 主币余额，来自 ${bill.dataSourceName}`,
        extra: null,
        tone: 'neutral',
      },
      {
        icon: 'in',
        label: '本批普通到账',
        value:
          totals.incomeWei > 0n
            ? `+${formatAtomic(totals.incomeWei, 18)} ${symbol}`
            : `— ${symbol}`,
        hint: `不含自转与特殊转入；${
          totals.specialInflowCount > 0
            ? `另有特殊转入 ${totals.specialInflowCount} 笔`
            : '失败交易不计到账'
        }`,
        extra:
          totals.specialInflowWei > 0n
            ? `特殊转入 +${formatAtomic(
                totals.specialInflowWei,
                18,
              )} ${symbol}（带合约方法调用）`
            : null,
        tone: totals.incomeWei > 0n ? 'income' : 'neutral',
      },
      {
        icon: 'out',
        label: '本批扣款',
        value:
          totals.expenseWei > 0n
            ? `-${formatAtomic(totals.expenseWei, 18)} ${symbol}`
            : `— ${symbol}`,
        hint: '含本地址支付的 gas；失败交易只算 gas',
        extra: null,
        tone: totals.expenseWei > 0n ? 'expense' : 'neutral',
      },
    ];
    const monthly = this.buildEthMonthly(bill, totals, symbol);
    const document = this.buildDocument({
      chain: bill.chain,
      title: `${symbol} 链上账单`,
      address: bill.address,
      generatedAtText: common.generatedAtText,
      addressTypeLabel: '0x 地址',
      sourceName: bill.dataSourceName,
      monthly,
      txs,
      pendingTxs: [],
      scopeNote: common.scopeNote,
      symbol,
      feeLabel: 'gas',
    });
    return {
      ...common,
      chain: bill.chain,
      decimals: 18,
      address: bill.address,
      addressTypeLabel: '0x 地址',
      conclusionLayout: 'balance',
      balanceLabel: '地址余额',
      balance: makeUnsignedAmount(bill.balanceWei, 18, symbol),
      balanceNote: `地址当前全部 ${symbol} 主币余额，来自 ${bill.dataSourceName}`,
      fiatText: null,
      fiatNote: null,
      metrics,
      latest,
      latestEmptyText: `这个地址还没有普通 ${symbol} 转账，暂时没有“最近一笔”可以看。`,
      pendingCount: 0,
      pendingNotice: null,
      monthly,
      tokens: bill.tokenFlow,
      txs,
      pendingTxs: [],
      txTitle: '逐笔明细',
      txSubtitle: '按时间从新到旧，展开可以看 gas、方法和原始调用证据。',
      pendingTitle: '待打包交易',
      pendingSubtitle: '',
      emptyTitle: `这次没有拉到普通 ${symbol} 转账`,
      emptyText: `地址可能刚创建、还没有普通 ${symbol} 转账，或者只有代币转账、合约内部转账，这些不在本工具的统计范围内。可以换一个地址，或稍后刷新再试。`,
      limitsTitle: '账单范围与限制',
      limits: this.buildLimits(bill, txs, [], config.scopeNotes),
      document,
      truncated: bill.truncated,
      hasAnyTx: txs.length > 0,
      fingerprint,
      fingerprintShort: fingerprint.slice(0, 16),
    };
  }

  private buildAccountView(
    bill: AccountAddressBill,
    config: ChainConfig,
    common: CommonView,
    _nowMs: number,
  ): ChainBillView {
    const totals = this.buildAccountTotals(bill.confirmedTxs);
    const fingerprint = computeAccountBillFingerprint(bill, totals);
    const txs = bill.confirmedTxs.map((tx: AccountTxItem) =>
      buildAccountTx(tx, bill),
    );
    const latest = txs[0] ?? null;
    const metrics: ViewMetricCard[] = [
      {
        icon: 'wallet',
        label: '当前余额',
        value: `${formatAtomic(
          BigInt(bill.balanceAtomic),
          bill.decimals,
        )} ${bill.symbol}`,
        hint: `地址当前全部 ${bill.symbol} 主币余额，来自 ${bill.dataSourceName}`,
        extra: null,
        tone: 'neutral',
      },
      {
        icon: 'in',
        label: '本批到账',
        value:
          totals.incomeAtomic > 0n
            ? `+${formatAtomic(totals.incomeAtomic, bill.decimals)} ${
                bill.symbol
              }`
            : `— ${bill.symbol}`,
        hint: `${totals.incomeCount} 笔成功收入；不含自转，失败交易不计到账`,
        extra: null,
        tone: totals.incomeAtomic > 0n ? 'income' : 'neutral',
      },
      {
        icon: 'out',
        label: '本批扣款',
        value:
          totals.expenseAtomic > 0n
            ? `-${formatAtomic(totals.expenseAtomic, bill.decimals)} ${
                bill.symbol
              }`
            : `— ${bill.symbol}`,
        hint:
          bill.chain === 'gram'
            ? `${totals.expenseCount} 笔有扣款，已含本地址支付的${bill.feeLabel}（GRAM 每笔交易都由本地址付网络费）；失败交易的${bill.feeLabel}也算扣款`
            : `${totals.expenseCount} 笔支出，已含本地址支付的${bill.feeLabel}；失败交易的${bill.feeLabel}也算扣款`,
        extra: null,
        tone: totals.expenseAtomic > 0n ? 'expense' : 'neutral',
      },
      {
        icon: 'activity',
        label: '最近一笔',
        value: latest
          ? `${latest.amount.signedDisplay} ${bill.symbol}`
          : '暂无交易',
        hint: latest ? latest.timeText : '这个地址还没有本批交易',
        extra: null,
        tone: latest ? latest.amount.tone : 'neutral',
      },
    ];
    const monthly = this.buildAccountMonthly(bill, totals);
    const document = this.buildDocument({
      chain: bill.chain,
      title: `${bill.symbol} 链上账单`,
      address: bill.address,
      generatedAtText: common.generatedAtText,
      addressTypeLabel: config.addressLabel,
      sourceName: bill.dataSourceName,
      monthly,
      txs,
      pendingTxs: [],
      scopeNote: common.scopeNote,
      symbol: bill.symbol,
      feeLabel: bill.feeLabel,
    });
    return {
      ...common,
      chain: bill.chain,
      decimals: bill.decimals,
      address: bill.address,
      addressTypeLabel: config.addressLabel,
      conclusionLayout: 'stats',
      balanceLabel: '当前余额',
      balance: makeUnsignedAmount(
        bill.balanceAtomic,
        bill.decimals,
        bill.symbol,
      ),
      balanceNote: `地址当前全部 ${bill.symbol} 主币余额，来自 ${bill.dataSourceName}`,
      fiatText: null,
      fiatNote: null,
      metrics,
      latest,
      latestEmptyText: '这个地址还没有本批交易。',
      pendingCount: 0,
      pendingNotice: null,
      monthly,
      tokens: bill.tokenFlow,
      txs,
      pendingTxs: [],
      txTitle: '逐笔明细',
      txSubtitle: '按时间从新到旧，展开可以看费用、状态和原始类型。',
      pendingTitle: '待打包交易',
      pendingSubtitle: '',
      emptyTitle: `这次没有拉到 ${bill.symbol} 原生转账`,
      emptyText: `地址可能刚创建，或者只有合约/代币转账；本版只统计 ${bill.symbol} 原生主币，合约内部金额未纳入。可以换一个地址，或稍后刷新再试。`,
      limitsTitle: '账单范围与限制',
      limits: this.buildLimits(bill, txs, [], config.scopeNotes),
      document,
      truncated: bill.truncated,
      hasAnyTx: txs.length > 0,
      fingerprint,
      fingerprintShort: fingerprint.slice(0, 16),
    };
  }

  private buildBtcMonthly(
    bill: BtcAddressBill,
    totals: BtcTotals,
  ): ViewMonthly {
    const rows = bill.monthlySummaries.map((item): ViewMonthRow => {
      const income =
        item.incomeSat > 0
          ? `+${formatAtomic(BigInt(item.incomeSat), 8)}`
          : '0';
      const expense =
        item.expenseSat > 0
          ? `-${formatAtomic(BigInt(item.expenseSat), 8)}`
          : '0';
      const net = makeAmount(item.netSat, 8, 'BTC');
      const cells: Record<string, ViewMonthCell> = {
        month: {
          display: formatMonthLabel(item.month),
          note: null,
          tone: 'neutral',
        },
        count: {
          display: `${item.txCount} 笔`,
          note:
            item.coinbaseCount > 0
              ? `含 ${item.coinbaseCount} 笔系统奖励`
              : null,
          tone: 'neutral',
        },
        income: {
          display: income,
          note:
            item.coinbaseSat > 0
              ? `另有奖励 +${formatAtomic(
                  BigInt(item.coinbaseSat),
                  8,
                )}（非转账）`
              : null,
          tone: item.incomeSat > 0 ? 'income' : 'neutral',
        },
        expense: {
          display: expense,
          note: null,
          tone: item.expenseSat > 0 ? 'expense' : 'neutral',
        },
        net: {
          display: net.signedDisplay,
          note: null,
          tone: net.tone,
        },
      };
      return {
        key: item.month,
        month: item.month,
        label: formatMonthLabel(item.month),
        cells,
      };
    });
    const totalNet = makeAmount(
      totals.incomeSat + totals.coinbaseSat - totals.expenseSat,
      8,
      'BTC',
    );
    const total: ViewMonthRow = {
      key: 'total',
      month: '合计',
      label: '合计',
      cells: {
        month: { display: '合计', note: null, tone: 'neutral' },
        count: {
          display: `${totals.confirmedCount} 笔`,
          note: null,
          tone: 'neutral',
        },
        income: {
          display: `+${formatAtomic(BigInt(totals.incomeSat), 8)}`,
          note:
            totals.coinbaseSat > 0
              ? `另有奖励 +${formatAtomic(
                  BigInt(totals.coinbaseSat),
                  8,
                )}`
              : null,
          tone: totals.incomeSat > 0 ? 'income' : 'neutral',
        },
        expense: {
          display:
            totals.expenseSat > 0
              ? `-${formatAtomic(BigInt(totals.expenseSat), 8)}`
              : '0',
          note: null,
          tone: totals.expenseSat > 0 ? 'expense' : 'neutral',
        },
        net: {
          display: totalNet.signedDisplay,
          note: null,
          tone: totalNet.tone,
        },
      },
    };
    return {
      title: '每月收付',
      subtitle: '只算已确认交易，按北京时间归月',
      summaryText: `${rows.length} 个月 · ${totals.confirmedCount} 笔已确认交易`,
      emptyText: '暂无已确认交易。',
      note:
        '自转的找零会同时计入每月到账和扣款，两边看起来都会变大，不是新增资金；系统奖励单列，不计作转账收入。',
      columns: [
        { key: 'month', label: '月份', align: 'left' },
        { key: 'count', label: '笔数', align: 'right' },
        { key: 'income', label: '到账', align: 'right' },
        { key: 'expense', label: '扣款', align: 'right' },
        { key: 'net', label: '净额', align: 'right' },
      ],
      rows,
      total,
    };
  }

  private buildEthMonthly(
    bill: EthAddressBill,
    totals: EthTotals,
    symbol = 'ETH',
  ): ViewMonthly {
    const columns: ViewMonthColumn[] = [
      { key: 'month', label: '月份', align: 'left' },
      { key: 'count', label: '笔数', align: 'right' },
      { key: 'income', label: '普通到账', align: 'right' },
      { key: 'special', label: '特殊转入', align: 'right' },
      { key: 'expense', label: '扣款', align: 'right' },
      { key: 'self', label: '自转', align: 'right' },
      { key: 'fee', label: 'gas', align: 'right' },
      { key: 'net', label: '净额', align: 'right' },
    ];
    const rows = bill.monthlySummaries.map((item): ViewMonthRow => {
      const net = makeAmount(item.netWei, 18, symbol);
      return {
        key: item.month,
        month: item.month,
        label: formatMonthLabel(item.month),
        cells: {
          month: {
            display: formatMonthLabel(item.month),
            note: null,
            tone: 'neutral',
          },
          count: {
            display: `${item.txCount} 笔`,
            note: item.failedCount > 0 ? `失败 ${item.failedCount} 笔` : null,
            tone: 'neutral',
          },
          income: {
            display: `+${formatAtomic(BigInt(item.incomeWei), 18)}`,
            note: null,
            tone: BigInt(item.incomeWei) > 0n ? 'income' : 'neutral',
          },
          special: {
            display:
              item.specialInflowCount > 0
                ? `+${formatAtomic(BigInt(item.specialInflowWei), 18)}`
                : '—',
            note:
              item.specialInflowCount > 0
                ? `${item.specialInflowCount} 笔`
                : null,
            tone: item.specialInflowCount > 0 ? 'primary' : 'neutral',
          },
          expense: {
            display:
              BigInt(item.expenseWei) > 0n
                ? `-${formatAtomic(BigInt(item.expenseWei), 18)}`
                : '0',
            note: null,
            tone: BigInt(item.expenseWei) > 0n ? 'expense' : 'neutral',
          },
          self: {
            display:
              item.selfCount > 0
                ? formatAtomic(BigInt(item.selfWei), 18)
                : '—',
            note: item.selfCount > 0 ? `${item.selfCount} 笔` : null,
            tone: item.selfCount > 0 ? 'self' : 'neutral',
          },
          fee: {
            display: formatAtomic(BigInt(item.gasFeeWei), 18),
            note: null,
            tone: 'neutral',
          },
          net: {
            display: net.signedDisplay,
            note: null,
            tone: net.tone,
          },
        },
      };
    });
    const total: ViewMonthRow = {
      key: 'total',
      month: '合计',
      label: '合计',
      cells: {
        month: { display: '合计', note: null, tone: 'neutral' },
        count: {
          display: `${totals.successCount} 笔`,
          note: totals.failedCount > 0 ? `失败 ${totals.failedCount} 笔` : null,
          tone: 'neutral',
        },
        income: {
          display: `+${formatAtomic(totals.incomeWei, 18)}`,
          note: null,
          tone: totals.incomeWei > 0n ? 'income' : 'neutral',
        },
        special: {
          display:
            totals.specialInflowCount > 0
              ? `+${formatAtomic(totals.specialInflowWei, 18)}`
              : '—',
          note:
            totals.specialInflowCount > 0
              ? `${totals.specialInflowCount} 笔`
              : null,
          tone:
            totals.specialInflowCount > 0 ? 'primary' : 'neutral',
        },
        expense: {
          display:
            totals.expenseWei > 0n
              ? `-${formatAtomic(totals.expenseWei, 18)}`
              : '0',
          note: null,
          tone: totals.expenseWei > 0n ? 'expense' : 'neutral',
        },
        self: {
          display:
            totals.selfCount > 0
              ? formatAtomic(totals.selfWei, 18)
              : '—',
          note: totals.selfCount > 0 ? `${totals.selfCount} 笔` : null,
          tone: totals.selfCount > 0 ? 'self' : 'neutral',
        },
        fee: {
          display: formatAtomic(totals.gasFeeWei, 18),
          note: null,
          tone: 'neutral',
        },
        net: {
          display: makeAmount(totals.netWei, 18, symbol).signedDisplay,
          note: null,
          tone: totals.netWei > 0n
            ? 'income'
            : totals.netWei < 0n
              ? 'expense'
              : 'neutral',
        },
      },
    };
    return {
      title: '每月收付',
      subtitle: '只算已确认交易，按北京时间归月',
      summaryText: `${rows.length} 个月 · ${totals.successCount} 笔成功交易`,
      emptyText: '暂无已确认交易。',
      note:
        '普通到账不含自转与特殊转入；自转本金单列；gas 汇总本地址支付的全部 gas，含自转与失败交易。',
      columns,
      rows,
      total,
    };
  }

  private buildAccountMonthly(
    bill: AccountAddressBill,
    totals: AccountTotals,
  ): ViewMonthly {
    const columns: ViewMonthColumn[] = [
      { key: 'month', label: '月份', align: 'left' },
      { key: 'count', label: '笔数', align: 'right' },
      { key: 'income', label: '到账', align: 'right' },
      { key: 'expense', label: '扣款', align: 'right' },
      { key: 'self', label: '自转', align: 'right' },
      { key: 'fee', label: bill.feeLabel, align: 'right' },
      { key: 'net', label: '净额', align: 'right' },
    ];
    const rows = bill.monthlySummaries.map((item): ViewMonthRow => {
      const net = makeAmount(item.netAtomic, bill.decimals, bill.symbol);
      return {
        key: item.month,
        month: item.month,
        label: formatMonthLabel(item.month),
        cells: {
          month: {
            display: formatMonthLabel(item.month),
            note: null,
            tone: 'neutral',
          },
          count: {
            display: `${item.txCount} 笔`,
            note: item.failedCount > 0 ? `失败 ${item.failedCount} 笔` : null,
            tone: 'neutral',
          },
          income: {
            display: `+${formatAtomic(
              BigInt(item.incomeAtomic),
              bill.decimals,
            )}`,
            note: null,
            tone: BigInt(item.incomeAtomic) > 0n ? 'income' : 'neutral',
          },
          expense: {
            display:
              BigInt(item.expenseAtomic) > 0n
                ? `-${formatAtomic(
                    BigInt(item.expenseAtomic),
                    bill.decimals,
                  )}`
                : '0',
            note: null,
            tone:
              BigInt(item.expenseAtomic) > 0n ? 'expense' : 'neutral',
          },
          self: {
            display:
              item.selfCount > 0
                ? formatAtomic(BigInt(item.selfAtomic), bill.decimals)
                : '—',
            note: item.selfCount > 0 ? `${item.selfCount} 笔` : null,
            tone: item.selfCount > 0 ? 'self' : 'neutral',
          },
          fee: {
            display: formatAtomic(BigInt(item.feeAtomic), bill.decimals),
            note: null,
            tone: 'neutral',
          },
          net: {
            display: net.signedDisplay,
            note: null,
            tone: net.tone,
          },
        },
      };
    });
    const total: ViewMonthRow = {
      key: 'total',
      month: '合计',
      label: '合计',
      cells: {
        month: { display: '合计', note: null, tone: 'neutral' },
        count: {
          display: `${totals.successCount} 笔`,
          note: totals.failedCount > 0 ? `失败 ${totals.failedCount} 笔` : null,
          tone: 'neutral',
        },
        income: {
          display: `+${formatAtomic(totals.incomeAtomic, bill.decimals)}`,
          note: null,
          tone: totals.incomeAtomic > 0n ? 'income' : 'neutral',
        },
        expense: {
          display:
            totals.expenseAtomic > 0n
              ? `-${formatAtomic(
                  totals.expenseAtomic,
                  bill.decimals,
                )}`
              : '0',
          note: null,
          tone: totals.expenseAtomic > 0n ? 'expense' : 'neutral',
        },
        self: {
          display:
            totals.selfCount > 0
              ? formatAtomic(totals.selfAtomic, bill.decimals)
              : '—',
          note: totals.selfCount > 0 ? `${totals.selfCount} 笔` : null,
          tone: totals.selfCount > 0 ? 'self' : 'neutral',
        },
        fee: {
          display: formatAtomic(totals.feeAtomic, bill.decimals),
          note: null,
          tone: 'neutral',
        },
        net: {
          display: makeAmount(
            totals.netAtomic,
            bill.decimals,
            bill.symbol,
          ).signedDisplay,
          note: null,
          tone: totals.netAtomic > 0n
            ? 'income'
            : totals.netAtomic < 0n
              ? 'expense'
              : 'neutral',
        },
      },
    };
    return {
      title: '每月收付',
      subtitle: '只算已确认交易，按北京时间归月',
      summaryText: `${rows.length} 个月 · ${totals.successCount} 笔成功交易`,
      emptyText: '暂无已确认交易。',
      note: `自转本金单列；${bill.feeLabel}汇总本地址实际支付的部分，含自转与失败交易。`,
      columns,
      rows,
      total,
    };
  }

  private buildLimits(
    bill: ChainAddressBillLike,
    txs: ViewTx[],
    pendingTxs: ViewTx[],
    scopeNotes: string[],
  ): string[] {
    const lines: string[] = [];
    const pendingText =
      bill.chain === 'btc' ? `、${pendingTxs.length} 笔待打包` : '';
    lines.push(
      `公开接口每次只返回最近一批记录：本次展示 ${txs.length} 笔已确认${pendingText}${
        bill.truncated ? '，还有更早的记录没有展示' : ''
      }。`,
    );
    for (const note of scopeNotes) {
      lines.push(note);
    }
    if (bill.chain === 'btc') {
      lines.push(
        '地址余额来自全量链上统计；本批收付、每月收付和逐笔明细只算本次拉到的记录，两者口径不同。',
      );
      lines.push(
        '自转的找零会在每月到账和扣款两边同时出现，逐笔明细里已经写明找零金额。',
      );
    }
    if (bill.chain === 'eth' || bill.chain === 'bsc') {
      const symbol = bill.chain === 'bsc' ? 'BNB' : 'ETH';
      lines.push(
        `余额是地址当前的全量 ${symbol} 主币余额；交易明细通常最多返回最近 50 笔普通交易。`,
      );
    }
    if (
      bill.chain === 'tron' ||
      bill.chain === 'sol' ||
      bill.chain === 'gram'
    ) {
      lines.push(
        `余额是地址当前的全量 ${bill.symbol} 主币余额；交易明细通常最多返回最近 50 笔。`,
      );
    }
    lines.push(
      '只客观整理链上已经发生的事实，不做身份定性，也不构成投资建议。',
    );
    return lines;
  }

  private buildDocument(input: DocumentInput): ViewDocument {
    const monthlySection: ViewDocumentSection = {
      title: '一、每月收付（只算已确认）',
      emptyText: '暂无已确认交易。',
      rows: input.monthly.rows.map((row) => ({
        primary: `${row.label} · ${row.cells.count?.display ?? ''}`,
        secondary: input.monthly.columns
          .filter(
            (column: ViewMonthColumn) =>
              column.key !== 'month' && column.key !== 'count',
          )
          .map((column: ViewMonthColumn) => {
            const cell = row.cells[column.key];
            return cell
              ? `${column.label} ${cell.display}${
                  cell.note ? `（${cell.note}）` : ''
                }`
              : '';
          })
          .filter((line: string) => line !== ''),
      })),
    };
    const detailSection: ViewDocumentSection = {
      title: '二、逐笔明细',
      emptyText: '暂无已确认交易。',
      rows: input.txs.map((tx) => ({
        primary: `${tx.timeText} · ${tx.directionBadge.label} · ${tx.amount.signedDisplay} ${input.symbol}`,
        secondary: [
          `口径：${tx.amountLabel}`,
          `${tx.feeLabel}：${tx.fee.signedDisplay} ${input.symbol}（${tx.feeOwnerText}）`,
          `状态：${tx.status.label} · ${tx.confirmationText}`,
          `交易哈希：${tx.hash}`,
          tx.summary,
        ],
      })),
    };
    const sections: ViewDocumentSection[] = [monthlySection, detailSection];
    if (input.chain === 'btc') {
      sections.push({
        title: '三、待打包交易（不计入上面的合计）',
        emptyText: '当前没有待打包交易。',
        rows: input.pendingTxs.map((tx) => ({
          primary: `${tx.directionBadge.label} · 预计 ${tx.amount.signedDisplay} ${input.symbol}`,
          secondary: [
            `口径：${tx.amountLabel}`,
            `${tx.feeLabel}：${tx.fee.signedDisplay} ${input.symbol}（${tx.feeOwnerText}）`,
            tx.pendingHint ?? '等待矿工打包',
            `交易哈希：${tx.hash}`,
            tx.summary,
          ],
        })),
      });
    }
    const metaLines = [
      `地址：${input.address}`,
      `${input.addressTypeLabel} · 生成于 ${input.generatedAtText}`,
      `数据来自 ${input.sourceName}`,
    ];
    const footer = input.scopeNote;
    const textLines: string[] = [
      input.title,
      '',
      ...metaLines,
      '',
    ];
    for (const section of sections) {
      textLines.push(section.title);
      if (section.rows.length === 0) {
        textLines.push(section.emptyText);
      } else {
        for (const row of section.rows) {
          textLines.push(row.primary);
          for (const line of row.secondary) {
            textLines.push(`  ${line}`);
          }
        }
      }
      textLines.push('');
    }
    textLines.push(footer);
    const csvLines: string[] = [
      [
        '时间',
        '方向',
        '金额',
        '金额口径',
        input.feeLabel,
        '费用承担',
        '状态',
        '确认数',
        '交易哈希',
        '白话',
      ].join(','),
    ];
    for (const tx of input.txs) {
      csvLines.push(
        [
          tx.timeText,
          tx.directionBadge.label,
          `${tx.amount.signedDisplay} ${input.symbol}`,
          tx.amountLabel,
          `${tx.fee.display} ${input.symbol}`,
          tx.feeOwnerText,
          tx.status.label,
          tx.confirmationText,
          tx.hash,
          tx.summary,
        ]
          .map(csvCell)
          .join(','),
      );
    }
    csvLines.push('');
    csvLines.push('每月收付（只算已确认）');
    csvLines.push(
      ['月份', '笔数', '到账', '扣款', '自转', input.feeLabel, '净额'].join(
        ',',
      ),
    );
    for (const row of input.monthly.rows) {
      csvLines.push(
        [
          row.label,
          row.cells.count?.display ?? '',
          row.cells.income?.display ?? '',
          row.cells.expense?.display ?? '',
          row.cells.self?.display ?? '',
          row.cells.fee?.display ?? '',
          row.cells.net?.display ?? '',
        ]
          .map(csvCell)
          .join(','),
      );
    }
    csvLines.push('');
    csvLines.push(`账单信息：${metaLines.join('；')}`);
    csvLines.push(footer);
    return {
      title: input.title,
      metaLines,
      sections,
      footer,
      text: textLines.join('\n'),
      csvFileName: `${input.chain}-${shortenMiddle(input.address, 6, 4)}-bill.csv`,
      csvContent: csvLines.join('\n'),
    };
  }
}

interface CommonView {
  schemaVersion: 1;
  chainName: string;
  symbol: string;
  generatedAt: string;
  generatedAtText: string;
  freshness: ViewFreshness;
  source: string;
  sourceName: string;
  sourceUrl: string;
  scopeNote: string;
  conclusion: ChainBillView['conclusion'];
}

interface DocumentInput {
  chain: string;
  title: string;
  address: string;
  generatedAtText: string;
  addressTypeLabel: string;
  sourceName: string;
  monthly: ViewMonthly;
  txs: ViewTx[];
  pendingTxs: ViewTx[];
  scopeNote: string;
  symbol: string;
  feeLabel: string;
}

type ChainAddressBillLike =
  | BtcAddressBill
  | EthAddressBill
  | AccountAddressBill;

/** 上游失败回退缓存时，把数据旧了多久翻成一句人话 */
function buildFreshness(bill: ChainAddressBillLike): ViewFreshness {
  if (bill.stale !== true) {
    return { stale: false, cacheAgeSeconds: 0, staleText: '' };
  }
  const cacheAgeSeconds = Math.max(0, bill.cachedAgeSeconds ?? 0);
  const minutes = Math.max(1, Math.round(cacheAgeSeconds / 60));
  return {
    stale: true,
    cacheAgeSeconds,
    staleText: `数据为 ${minutes} 分钟前缓存的一份，数据源暂时不可用，稍后会自动重试`,
  };
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
