import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type {
  ExplorerAddressSummary,
  ExplorerAddressTxs,
  ExplorerBlock,
  ExplorerBlockList,
  ExplorerBlockSummary,
  ExplorerFeeSummary,
  ExplorerScriptIo,
  ExplorerSearchResult,
  ExplorerTx,
} from '@shared/explorer.interface';
import { checkBtcAddress } from '@shared/btc-address';

import { ExplorerClient, ExplorerUpstreamError } from './explorer.client';
import { classifyTx } from './tx-classify';
import type {
  EsploraAddressInfo,
  EsploraBlockRaw,
  EsploraMempoolInfo,
  EsploraRecommendedFees,
  EsploraTxRaw,
  EsploraVin,
  EsploraVout,
} from './explorer.types';

/** 内存缓存 TTL（毫秒）：区块 / 交易 / 费率 45s，地址摘要 30s，地址交易 15s */
const TTL_BLOCK_MS = 45_000;
const TTL_TX_MS = 45_000;
const TTL_FEES_MS = 45_000;
const TTL_ADDRESS_SUMMARY_MS = 30_000;
const TTL_ADDRESS_TXS_MS = 15_000;
const TTL_TIP_MS = 15_000;
const TTL_BLOCK_HEIGHT_MS = 45_000;

/** Esplora 区块内交易接口单页上限 */
const BLOCK_TX_PAGE = 25;
/** Esplora 地址链上交易接口单页上限 */
const ADDRESS_TX_PAGE = 25;
const RECENT_TX_LIMIT = 10;

/** 交易游标编码：对外只给不透明字符串，内部承载起始位置，不暴露 offset 语义 */
const encodeCursor = (start: number): string =>
  Buffer.from(String(start), 'utf8').toString('base64url');

const decodeCursor = (cursor?: string): number => {
  const value = (cursor ?? '').trim();
  if (!value) {
    return 0;
  }
  try {
    const parsed = Number.parseInt(
      Buffer.from(value, 'base64url').toString('utf8'),
      10,
    );
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
};

const parseBlockTxLimit = (raw?: string): number => {
  const value = (raw ?? '').trim();
  if (!value) {
    return BLOCK_TX_PAGE;
  }
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > BLOCK_TX_PAGE) {
    throw new BadRequestException('每页条数应为 1 - 25 之间的整数。');
  }
  return parsed;
};

const HEX64_PATTERN = /^[0-9a-fA-F]{64}$/u;
const HEIGHT_PATTERN = /^\d{1,10}$/u;

const ADDRESS_DISCLAIMER =
  '数据来自公开 Esplora 节点，非完整历史索引：只展示最近可见的约 25 笔交易与节点统计值，不等于这个地址的全部历史。';

const SCRIPT_TYPE_LABELS: Record<string, string> = {
  p2pkh: 'P2PKH（Legacy）',
  p2sh: 'P2SH',
  multisig: '多签',
  op_return: 'OP_RETURN（数据）',
  v0_p2wpkh: 'P2WPKH（SegWit）',
  v0_p2wsh: 'P2WSH（SegWit）',
  v1_p2tr: 'P2TR（Taproot）',
  anchor: 'Anchor 输出',
  coinbase: 'Coinbase（打包奖励）',
  unknown: '未知脚本',
};

const scriptLabel = (scriptType: string): string =>
  SCRIPT_TYPE_LABELS[scriptType] ?? scriptType;

const isoTime = (seconds: number | null | undefined): string | null =>
  typeof seconds === 'number' && seconds > 0
    ? new Date(seconds * 1_000).toISOString()
    : null;

const round2 = (value: number): number => Math.round(value * 100) / 100;

interface DerivedFees {
  fastest: number | null;
  halfHour: number | null;
  hour: number | null;
  minimum: number | null;
}

const deriveFeesFromHistogram = (histogram: number[][]): DerivedFees => {
  const rows = histogram
    .filter(
      (row: number[]) =>
        Array.isArray(row) && row.length >= 2 && Number.isFinite(row[0]),
    )
    .map((row: number[]) => ({
      feeRate: Math.max(Math.round(row[0]), 1),
      vsize: Math.max(row[1], 0),
    }))
    .sort((a: { feeRate: number }, b: { feeRate: number }) => b.feeRate - a.feeRate);

  if (rows.length === 0) {
    return { fastest: null, halfHour: null, hour: null, minimum: null };
  }

  const rateAtVsize = (targetVsize: number): number => {
    let cumulative = 0;
    for (const row of rows) {
      cumulative += row.vsize;
      if (cumulative >= targetVsize) {
        return row.feeRate;
      }
    }
    return rows[rows.length - 1].feeRate;
  };

  return {
    fastest: rows[0].feeRate,
    halfHour: rateAtVsize(500_000),
    hour: rateAtVsize(2_000_000),
    minimum: rows[rows.length - 1].feeRate,
  };
};

@Injectable()
export class ExplorerService {
  private readonly logger = new Logger(ExplorerService.name);

  constructor(private readonly client: ExplorerClient) {}

  async search(rawQuery: string): Promise<ExplorerSearchResult> {
    const query = (rawQuery ?? '').trim();
    if (!query) {
      throw new BadRequestException(
        '请输入区块高度、区块哈希、交易号或 BTC 地址。',
      );
    }

    if (HEIGHT_PATTERN.test(query)) {
      const height = Number(query);
      const blockHash = await this.resolveBlockHashByHeight(height);
      return {
        query,
        type: 'block',
        value: String(height),
        path: `/explorer/block/${height}`,
        label: `区块 #${height}（${this.shortHash(blockHash)}）`,
      };
    }

    if (HEX64_PATTERN.test(query)) {
      const hash = query.toLowerCase();
      const tx = await this.findTxOrNull(hash);
      if (tx) {
        return {
          query,
          type: 'tx',
          value: tx.txid,
          path: `/explorer/tx/${tx.txid}`,
          label: `交易 ${this.shortHash(tx.txid)}`,
        };
      }
      const block = await this.findBlockOrNull(hash);
      if (block) {
        return {
          query,
          type: 'block',
          value: String(block.height),
          path: `/explorer/block/${block.height}`,
          label: `区块 #${block.height}（${this.shortHash(block.id)}）`,
        };
      }
      throw new NotFoundException(
        '这个 64 位哈希既不是已上链的区块，也不是公开节点能查到的交易，请核对后重试。',
      );
    }

    const addressCheck = checkBtcAddress(query);
    if (addressCheck.ok === true) {
      return {
        query,
        type: 'address',
        value: addressCheck.parsed.normalized,
        path: `/explorer/address/${encodeURIComponent(addressCheck.parsed.normalized)}`,
        label: `地址 ${this.shortHash(addressCheck.parsed.normalized)}`,
      };
    }

    throw new BadRequestException(
      '没有识别出要查什么：请填区块高度、64 位区块哈希、64 位交易号，或 1 / 3 / bc1 开头的 BTC 主网地址。',
    );
  }

  async listBlocks(rawCursor?: string): Promise<ExplorerBlockList> {
    const cursor = (rawCursor ?? '').trim();
    if (cursor && !/^\d{1,10}$/u.test(cursor)) {
      throw new BadRequestException(
        '翻页参数不正确：区块列表的游标应为下一批的起始高度。',
      );
    }
    const startHeight = cursor ? Number(cursor) : null;
    if (startHeight !== null && startHeight <= 0) {
      return { blocks: [], nextCursor: null };
    }
    const path = startHeight === null ? '/blocks' : `/blocks/${startHeight}`;
    const result = await this.call(
      '区块列表',
      () => this.client.getJson<EsploraBlockRaw[]>(path, TTL_BLOCK_MS),
    );
    const blocks = (result.data ?? []).map((block: EsploraBlockRaw) =>
      this.toBlockSummary(block),
    );
    const last = blocks[blocks.length - 1];
    return {
      blocks,
      nextCursor: last && last.height > 1 ? String(last.height - 1) : null,
    };
  }

  async getBlock(
    hashOrHeight: string,
    rawCursor?: string,
    rawLimit?: string,
  ): Promise<ExplorerBlock> {
    const raw = (hashOrHeight ?? '').trim();
    if (!raw) {
      throw new BadRequestException('请填区块高度或 64 位区块哈希。');
    }
    const hash = await this.resolveBlockHash(raw);
    const limit = parseBlockTxLimit(rawLimit);
    const start = decodeCursor(rawCursor);
    const txsPath = `/block/${hash}/txs?start_index=${start}&limit=${limit}`;

    const [block, txs, tipHeight] = await Promise.all([
      this.call(
        '区块',
        () => this.client.getJson<EsploraBlockRaw>(`/block/${hash}`, TTL_BLOCK_MS),
        '没有找到这个区块，请核对高度或哈希。',
      ),
      this.call(
        '区块交易',
        () => this.client.getJson<EsploraTxRaw[]>(txsPath, TTL_BLOCK_MS),
        '没有找到这个区块的交易列表。',
      ),
      this.getTipHeight(),
    ]);

    const nextBlockHash = await this.findBlockHashByHeight(
      block.data.height + 1,
    );
    const txsRaw = txs.data ?? [];
    const pageTxs = txsRaw.slice(0, limit);
    const txsHasMore = txsRaw.length >= limit;
    const txsNextCursor = txsHasMore ? encodeCursor(start + limit) : null;
    return {
      ...this.toBlockSummary(block.data),
      version: block.data.version ?? null,
      merkleRoot: block.data.merkle_root ?? null,
      previousBlockHash: block.data.previousblockhash ?? null,
      nextBlockHash,
      difficulty: block.data.difficulty ?? null,
      nonce: block.data.nonce ?? null,
      txs: pageTxs.map((tx: EsploraTxRaw) =>
        this.toTx(tx, tipHeight, block.data.height),
      ),
      txsTruncated: block.data.tx_count > pageTxs.length,
      txsNextCursor,
      txsHasMore,
    };
  }

  async getTx(txid: string): Promise<ExplorerTx> {
    const normalized = (txid ?? '').trim().toLowerCase();
    if (!HEX64_PATTERN.test(normalized)) {
      throw new BadRequestException('交易号应为 64 位十六进制字符串。');
    }
    const [tx, tipHeight] = await Promise.all([
      this.call(
        '交易',
        () =>
          this.client.getJson<EsploraTxRaw>(`/tx/${normalized}`, TTL_TX_MS),
        '没有找到这笔交易，可能交易号填错了，或它还没被任何公开节点看到。',
      ),
      this.getTipHeight(),
    ]);
    return this.toTx(tx.data, tipHeight);
  }

  async getAddress(rawAddress: string): Promise<ExplorerAddressSummary> {
    const address = this.parseAddress(rawAddress);
    const encoded = encodeURIComponent(address);
    const [info, mempoolTxs, chainTxs, tipHeight] = await Promise.all([
      this.call(
        '地址摘要',
        () =>
          this.client.getJson<EsploraAddressInfo>(
            `/address/${encoded}`,
            TTL_ADDRESS_SUMMARY_MS,
          ),
        '没有找到这个地址的记录。',
      ),
      this.call(
        '地址待确认交易',
        () =>
          this.client.getJson<EsploraTxRaw[]>(
            `/address/${encoded}/txs/mempool`,
            TTL_ADDRESS_TXS_MS,
          ),
      ),
      this.call(
        '地址链上交易',
        () =>
          this.client.getJson<EsploraTxRaw[]>(
            `/address/${encoded}/txs/chain`,
            TTL_ADDRESS_TXS_MS,
          ),
      ),
      this.getTipHeight(),
    ]);

    const chain = info.data.chain_stats;
    const mempool = info.data.mempool_stats;
    const recentRaw = [...(mempoolTxs.data ?? []), ...(chainTxs.data ?? [])].slice(
      0,
      RECENT_TX_LIMIT,
    );

    return {
      address,
      balanceSat:
        chain.funded_txo_sum -
        chain.spent_txo_sum +
        (mempool.funded_txo_sum - mempool.spent_txo_sum),
      totalReceivedSat: chain.funded_txo_sum + mempool.funded_txo_sum,
      totalSentSat: chain.spent_txo_sum + mempool.spent_txo_sum,
      txCount: chain.tx_count + mempool.tx_count,
      mempoolTxCount: mempool.tx_count,
      recentTxs: recentRaw.map((tx: EsploraTxRaw) => this.toTx(tx, tipHeight)),
      disclaimer: ADDRESS_DISCLAIMER,
      source: info.source,
    };
  }

  async getAddressTxs(
    rawAddress: string,
    rawCursor?: string,
    rawLimit?: string,
  ): Promise<ExplorerAddressTxs> {
    const address = this.parseAddress(rawAddress);
    const encoded = encodeURIComponent(address);
    const cursor = (rawCursor ?? '').trim();
    if (cursor && !HEX64_PATTERN.test(cursor)) {
      throw new BadRequestException(
        '翻页参数不正确：地址交易的游标应为上一页最后一笔交易的 64 位交易号。',
      );
    }
    const limit = this.parseLimit(rawLimit);

    const path = cursor
      ? `/address/${encoded}/txs/chain/${cursor.toLowerCase()}`
      : `/address/${encoded}/txs/chain`;

    const [chainPage, tipHeight, mempoolPage] = await Promise.all([
      this.call(
        '地址链上交易',
        () => this.client.getJson<EsploraTxRaw[]>(path, TTL_ADDRESS_TXS_MS),
        '没有找到这个地址的交易记录。',
      ),
      this.getTipHeight(),
      cursor
        ? Promise.resolve<EsploraTxRaw[]>([])
        : this.call(
            '地址待确认交易',
            () =>
              this.client.getJson<EsploraTxRaw[]>(
                `/address/${encoded}/txs/mempool`,
                TTL_ADDRESS_TXS_MS,
              ),
          ).then((result) => result.data ?? []),
    ]);

    const chainTxs = (chainPage.data ?? []).slice(0, limit);
    const lastConfirmed = chainTxs[chainTxs.length - 1];
    // 只有链上这一页被填满时，才说明后面可能还有更早的交易
    const hasMore = (chainPage.data ?? []).length >= ADDRESS_TX_PAGE;
    const nextCursor = hasMore && lastConfirmed ? lastConfirmed.txid : null;

    const items = [...mempoolPage, ...chainTxs].map((tx: EsploraTxRaw) =>
      this.toTx(tx, tipHeight),
    );

    return {
      address,
      items,
      nextCursor,
      hasMore: nextCursor !== null,
      disclaimer: ADDRESS_DISCLAIMER,
      source: chainPage.source,
    };
  }

  async getFees(): Promise<ExplorerFeeSummary> {
    const [recommended, mempool] = await Promise.all([
      this.client.getOptionalJson<EsploraRecommendedFees>(
        '/v1/fees/recommended',
        TTL_FEES_MS,
      ),
      this.call('内存池', () =>
        this.client.getJson<EsploraMempoolInfo>('/mempool', TTL_FEES_MS),
      ),
    ]);

    const histogram = Array.isArray(mempool.data.fee_histogram)
      ? mempool.data.fee_histogram
      : [];
    const derived = deriveFeesFromHistogram(histogram);
    const byNode =
      recommended &&
      typeof recommended.fastestFee === 'number' &&
      typeof recommended.halfHourFee === 'number' &&
      typeof recommended.hourFee === 'number';

    return {
      source: mempool.source,
      mempoolTxCount: mempool.data.count ?? 0,
      mempoolVsize: mempool.data.vsize ?? 0,
      fastestSatPerVb: byNode ? recommended.fastestFee : derived.fastest,
      halfHourSatPerVb: byNode ? recommended.halfHourFee : derived.halfHour,
      hourSatPerVb: byNode ? recommended.hourFee : derived.hour,
      minimumSatPerVb: byNode
        ? (recommended.minimumFee ?? derived.minimum)
        : derived.minimum,
      estimated: !byNode,
      updatedAt: new Date().toISOString(),
      note: byNode
        ? '推荐值取自公开节点的费率接口，观察时间 45 秒缓存。'
        : '公开节点没有提供推荐费率，这几档按当前 mempool 费率分布估算。',
    };
  }

  private parseAddress(raw: string): string {
    const check = checkBtcAddress((raw ?? '').trim());
    if (check.ok === false) {
      throw new BadRequestException(check.message);
    }
    return check.parsed.normalized;
  }

  private parseLimit(rawLimit?: string): number {
    const raw = (rawLimit ?? '').trim();
    if (!raw) {
      return ADDRESS_TX_PAGE;
    }
    if (!/^\d{1,2}$/u.test(raw)) {
      throw new BadRequestException('每页条数应为 1 - 25 之间的整数。');
    }
    const parsed = Number(raw);
    if (parsed < 1 || parsed > ADDRESS_TX_PAGE) {
      throw new BadRequestException('每页条数应为 1 - 25 之间的整数。');
    }
    return parsed;
  }

  private async resolveBlockHash(raw: string): Promise<string> {
    if (HEIGHT_PATTERN.test(raw)) {
      return this.resolveBlockHashByHeight(Number(raw));
    }
    if (HEX64_PATTERN.test(raw)) {
      return raw.toLowerCase();
    }
    throw new BadRequestException(
      '区块参数请填区块高度（纯数字）或 64 位区块哈希。',
    );
  }

  private async resolveBlockHashByHeight(height: number): Promise<string> {
    const result = await this.call(
      '区块高度',
      () =>
        this.client.getText(`/block-height/${height}`, TTL_BLOCK_HEIGHT_MS),
      `没有找到高度为 ${height} 的区块，可能还没出块，或高度填错了。`,
    );
    return result.data;
  }

  private async findBlockHashByHeight(height: number): Promise<string | null> {
    try {
      const result = await this.client.getText(
        `/block-height/${height}`,
        TTL_BLOCK_HEIGHT_MS,
      );
      return result.data;
    } catch (error: unknown) {
      if (error instanceof ExplorerUpstreamError) {
        return null;
      }
      throw error;
    }
  }

  private async findTxOrNull(txid: string): Promise<EsploraTxRaw | null> {
    try {
      const result = await this.client.getJson<EsploraTxRaw>(
        `/tx/${txid}`,
        TTL_TX_MS,
      );
      return result.data;
    } catch (error: unknown) {
      if (error instanceof ExplorerUpstreamError && error.kind === 'not_found') {
        return null;
      }
      throw this.toHttpError(error, '查询交易失败。');
    }
  }

  private async findBlockOrNull(hash: string): Promise<EsploraBlockRaw | null> {
    try {
      const result = await this.client.getJson<EsploraBlockRaw>(
        `/block/${hash}`,
        TTL_BLOCK_MS,
      );
      return result.data;
    } catch (error: unknown) {
      if (error instanceof ExplorerUpstreamError && error.kind === 'not_found') {
        return null;
      }
      throw this.toHttpError(error, '查询区块失败。');
    }
  }

  private async getTipHeight(): Promise<number | null> {
    try {
      const result = await this.client.getText(
        '/blocks/tip/height',
        TTL_TIP_MS,
      );
      const parsed = Number.parseInt(result.data, 10);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch (error: unknown) {
      // 确认数取不到不影响主体信息，降级为最少 1 个确认
      this.logger.warn(
        `explorer tip height unavailable: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  private async call<T>(
    label: string,
    run: () => Promise<{ data: T; source: string }>,
    notFoundMessage?: string,
  ): Promise<{ data: T; source: string }> {
    try {
      return await run();
    } catch (error: unknown) {
      throw this.toHttpError(
        error,
        notFoundMessage ??
          `${label}暂时没有取到，请核对参数后重试。`,
        label,
      );
    }
  }

  private toHttpError(
    error: unknown,
    notFoundMessage: string,
    label = '记录',
  ): never {
    if (error instanceof ExplorerUpstreamError) {
      if (error.kind === 'not_found') {
        throw new NotFoundException(notFoundMessage);
      }
      if (error.kind === 'bad_request') {
        throw new BadRequestException(
          '公开节点认为这个查询条件不合法，请检查高度 / 哈希 / 地址格式后重试。',
        );
      }
      this.logger.warn(`explorer ${label} upstream error: ${error.message}`);
      throw new ServiceUnavailableException(
        '公开 BTC 数据节点暂时没有返回结果，请稍后重试。',
      );
    }
    throw error;
  }

  private toBlockSummary(block: EsploraBlockRaw): ExplorerBlockSummary {
    return {
      hash: block.id,
      height: block.height,
      time: isoTime(block.timestamp),
      txCount: block.tx_count,
      size: block.size,
      weight: typeof block.weight === 'number' ? block.weight : null,
    };
  }

  private toTx(
    raw: EsploraTxRaw,
    tipHeight: number | null,
    knownBlockHeight?: number | null,
  ): ExplorerTx {
    const blockHeight = raw.status.block_height ?? knownBlockHeight ?? null;
    const confirmed = raw.status.confirmed === true;
    const confirmations = confirmed
      ? blockHeight !== null && tipHeight !== null
        ? Math.max(tipHeight - blockHeight + 1, 1)
        : 1
      : 0;

    const inputs = (raw.vin ?? []).map((vin: EsploraVin) =>
      this.toInput(vin),
    );
    const outputs = (raw.vout ?? []).map((vout: EsploraVout) =>
      this.toOutput(vout),
    );
    const hasCoinbaseInput = inputs.some(
      (input: ExplorerScriptIo) => input.isCoinbase,
    );
    const allPrevoutsKnown = (raw.vin ?? []).every(
      (vin: EsploraVin) => typeof vin.prevout?.value === 'number',
    );
    const totalInputSat = hasCoinbaseInput
      ? null
      : allPrevoutsKnown
        ? inputs.reduce(
            (sum: number, input: ExplorerScriptIo) => sum + input.valueSat,
            0,
          )
        : null;
    const totalOutputSat = outputs.reduce(
      (sum: number, output: ExplorerScriptIo) => sum + output.valueSat,
      0,
    );
    const vsize =
      raw.weight && raw.weight > 0 ? Math.ceil(raw.weight / 4) : raw.size;
    const feeSat =
      typeof raw.fee === 'number'
        ? raw.fee
        : totalInputSat !== null
          ? totalInputSat - totalOutputSat
          : 0;
    const rbf = (raw.vin ?? []).some(
      (vin: EsploraVin) =>
        vin.is_coinbase !== true &&
        typeof vin.sequence === 'number' &&
        vin.sequence < 0xfffffffe,
    );

    const addresses: string[] = [];
    const seen = new Set<string>();
    for (const io of [...inputs, ...outputs]) {
      if (io.address && !seen.has(io.address)) {
        seen.add(io.address);
        addresses.push(io.address);
      }
    }

    const { txType, humanReadable } = classifyTx({ inputs, outputs });

    return {
      txid: raw.txid,
      confirmed,
      confirmations,
      blockHeight,
      blockTime: isoTime(raw.status.block_time),
      feeSat,
      size: raw.size,
      weight: raw.weight ?? 0,
      vsize,
      feeRate: vsize > 0 ? round2(feeSat / vsize) : 0,
      rbf,
      inputCount: inputs.length,
      outputCount: outputs.length,
      totalInputSat,
      totalOutputSat,
      addresses,
      txType,
      humanReadable,
      inputs,
      outputs,
    };
  }

  private toInput(vin: EsploraVin): ExplorerScriptIo {
    const scriptType =
      vin.prevout?.scriptpubkey_type ?? (vin.is_coinbase ? 'coinbase' : 'unknown');
    return {
      address: vin.prevout?.scriptpubkey_address ?? null,
      valueSat: typeof vin.prevout?.value === 'number' ? vin.prevout.value : 0,
      scriptType,
      scriptTypeLabel: scriptLabel(scriptType),
      prevTxid: vin.txid ?? null,
      prevVout: typeof vin.vout === 'number' ? vin.vout : null,
      isCoinbase: vin.is_coinbase === true,
    };
  }

  private toOutput(vout: EsploraVout): ExplorerScriptIo {
    const scriptType = vout.scriptpubkey_type ?? 'unknown';
    return {
      address: vout.scriptpubkey_address ?? null,
      valueSat: typeof vout.value === 'number' ? vout.value : 0,
      scriptType,
      scriptTypeLabel: scriptLabel(scriptType),
      prevTxid: null,
      prevVout: null,
      isCoinbase: false,
    };
  }

  private shortHash(value: string): string {
    if (value.length <= 16) {
      return value;
    }
    return `${value.slice(0, 8)}…${value.slice(-6)}`;
  }
}
