/**
 * EVM 失败交易 revert 解码：把链上返回的回退数据（revert data）
 * 解析成可归类的失败原因，并翻成「发生了什么 / 为什么 / 怎么办」三行人话。
 *
 * 纯函数，不连网络；重放取到的 revert data 在这里解码，取不到时由上层标 unavailable。
 */

export type FailureCategory =
  | 'insufficient-balance'
  | 'insufficient-allowance'
  | 'slippage'
  | 'expired'
  | 'zero-or-restricted'
  | 'out-of-gas'
  | 'unknown';

/** 解码后的失败原因，三行结构对齐前端展示 */
export interface DecodedRevert {
  category: FailureCategory;
  /** 4 字节错误选择器（0x 开头），解析不到为 null */
  selector: string | null;
  /** 链上返回的原始错误说明字符串，解析不到为 null */
  rawMessage: string | null;
  /** Panic 错误码（0x4e487b71），普通 Error 为 null */
  panicCode: number | null;
  /** 发生了什么（人话） */
  what: string;
  /** 为什么会这样 */
  why: string;
  /** 能直接执行的动作 */
  action: string;
}

const ERROR_STRING_SELECTOR = '0x08c379a0';
const PANIC_SELECTOR = '0x4e487b71';

/**
 * Solidity 0.8+ / OpenZeppelin v5 标准自定义错误选择器。
 * 这类回退不带 Error(string) 字符串，只能靠 4 字节选择器归类；
 * 参数（余额、额度、所需数量）不展开，三行模板按归类给人话。
 * 选择器由错误签名经 Keccak-256 取前 4 字节得到，签名见注释。
 */
const CUSTOM_ERROR_SELECTORS: Record<string, FailureCategory> = {
  // ERC20InsufficientBalance(address,uint256,uint256)
  '0xe450d38c': 'insufficient-balance',
  // ERC20InsufficientAllowance(address,uint256,uint256)
  '0xfb8f41b2': 'insufficient-allowance',
  // ERC20InvalidReceiver(address)
  '0xec442f05': 'zero-or-restricted',
  // ERC20InvalidSender(address)
  '0x96c6fd1e': 'zero-or-restricted',
  // ERC20InvalidSpender(address)
  '0x94280d62': 'zero-or-restricted',
};

interface CategoryCopy {
  what: string;
  why: string;
  action: string;
}

const CATEGORY_COPY: Record<FailureCategory, CategoryCopy> = {
  'insufficient-balance': {
    what: '这笔转账被合约拒绝：你这个地址持有的代币不够这笔转账金额。',
    why: '钱包里该代币余额少于要转出的数量，或这笔余额被合约冻结、地址被限制。',
    action: '先核对代币余额够不够；换一笔小额试转，仍失败就联系代币发行方确认地址状态。',
  },
  'insufficient-allowance': {
    what: '这次操作被拒绝：授权给合约的代币额度不够。',
    why: '之前 approve 的额度已经用完，或者根本没授权，合约动不了这笔代币。',
    action: '先在钱包里给对应合约重新 approve 足够额度，再回来提交这次操作。',
  },
  slippage: {
    what: '兑换没成交：成交价达不到你设的最低要求（滑点超限）。',
    why: '报价在提交之后发生变动，或你设的滑点下限太严，链上价格已经越过保护线。',
    action: '把滑点从 0.5% 放宽到 1%~2%，刷新报价后重新提交；行情剧烈波动时分批兑换。',
  },
  expired: {
    what: '这笔交易过期被拒绝：提交时设定的有效期已经过了。',
    why: '链上时间超过交易 deadline，节点和合约按过期处理，避免旧单在行情变化后成交。',
    action: '重新发起一笔交易，钱包会生成新的有效期；着急就等网络确认顺畅后再提交。',
  },
  'zero-or-restricted': {
    what: '这笔交易被拒绝：金额为 0，或收款 / 发起地址被合约限制。',
    why: '合约禁止零金额转账、零地址收款，或该地址被冻结、拉黑、合约暂停。',
    action: '核对收款地址和金额不为 0；确认地址没被代币冻结，必要时联系项目方确认状态。',
  },
  'out-of-gas': {
    what: '合约执行没走完就把 gas 用完了（gas 不足 / out of gas）。',
    why: '合约逻辑比较复杂，预设的 gas 上限撑不到完整执行，中途被耗尽中断。',
    action: '在钱包里把 gas limit 调高 20%~50% 再重试；DApp 自动估的 gas 可以手动上调。',
  },
  unknown: {
    what: '这笔合约调用被拒绝，链上返回的可解码信息不足。',
    why: '节点和合约没有给出可解析的错误说明，只能看到调用被回退。',
    action: '在区块浏览器打开这笔交易看 Internal Txns 和 Logs；若是你发起的操作，联系对应 DApp 或合约方确认。',
  },
};

/** 关键词 → 归类（小写匹配，命中即归类） */
const KEYWORD_RULES: Array<{ category: FailureCategory; patterns: RegExp[] }> = [
  {
    category: 'insufficient-balance',
    patterns: [
      /exceeds balance/,
      /insufficient balance/,
      /balance too low/,
      /not enough balance/,
      /balance is insufficient/,
      /insufficient[ _]input[ _]amount/,
    ],
  },
  {
    category: 'insufficient-allowance',
    patterns: [
      /exceeds allowance/,
      /insufficient allowance/,
      /allowance is insufficient/,
      /not enough allowance/,
    ],
  },
  {
    category: 'slippage',
    patterns: [
      /slippage/,
      /too little received/,
      /too much input/,
      /minimum.*received/,
      /price.*(impact|changed|moved)/,
      /insufficient[ _]output[ _]amount/,
      /excessive[ _]input[ _]amount/,
    ],
  },
  {
    category: 'expired',
    patterns: [/expired/, /deadline/, /too old/, /transaction.*old/],
  },
  {
    category: 'zero-or-restricted',
    patterns: [
      /zero address/,
      /amount.*zero/,
      /invalid (receiver|sender|to|from)/,
      /restricted/,
      /blacklist/,
      /frozen/,
      /paused/,
    ],
  },
  {
    category: 'out-of-gas',
    patterns: [/out of gas/, /gas exhausted/, /out of time/],
  },
];

function stripHex(data: string): string {
  return data.toLowerCase().startsWith('0x') ? data.slice(2) : data.toLowerCase();
}

/** 解析 ABI 编码的动态字符串（Error(string) 的参数） */
function decodeAbiString(hex: string, offsetWords: number): string | null {
  try {
    const words = hex.match(/.{1,64}/g);
    if (!words) return null;
    const offset = Number.parseInt(words[offsetWords] ?? '0', 16);
    const lengthOffset = offset / 32;
    const length = Number.parseInt(words[lengthOffset] ?? '0', 16);
    if (length <= 0) return '';
    const dataStart = lengthOffset + 1;
    const chars = words
      .slice(dataStart, dataStart + Math.ceil(length / 32))
      .join('');
    const bytes = chars.slice(0, length * 2);
    return Buffer.from(bytes, 'hex').toString('utf8');
  } catch {
    return null;
  }
}

function classifyMessage(message: string): FailureCategory {
  const lower = message.toLowerCase();
  for (const rule of KEYWORD_RULES) {
    if (rule.patterns.some((p) => p.test(lower))) {
      return rule.category;
    }
  }
  return 'unknown';
}

function panicCategory(_code: number): FailureCategory {
  // Panic 多为断言/算术越界，不属于余额、授权、滑点等业务原因，归 unknown 保留原始码
  return 'unknown';
}

/**
 * 解码 revert data。
 * @param data 链上返回的回退数据（0x 开头 hex）；空 / null 返回 unknown
 * @param gasExhausted 该交易是否 gas 已耗尽（gasUsed >= gasLimit），优先判 out-of-gas
 */
export function decodeRevert(
  data: string | null | undefined,
  gasExhausted = false,
): DecodedRevert {
  const fallback = (category: FailureCategory, selector: string | null, rawMessage: string | null, panicCode: number | null): DecodedRevert => ({
    category,
    selector,
    rawMessage,
    panicCode,
    ...CATEGORY_COPY[category],
  });

  if (gasExhausted) {
    return fallback('out-of-gas', null, null, null);
  }
  if (!data || !stripHex(data)) {
    return fallback('unknown', null, null, null);
  }

  const hex = stripHex(data);
  const selector = `0x${hex.slice(0, 8)}`;
  const body = hex.slice(8);

  if (selector === ERROR_STRING_SELECTOR) {
    const message = decodeAbiString(body, 0);
    const category = message ? classifyMessage(message) : 'unknown';
    return fallback(category, selector, message, null);
  }

  if (selector === PANIC_SELECTOR) {
    const codeWord = body.slice(0, 64);
    const panicCode = Number.parseInt(codeWord, 16);
    return fallback(panicCategory(panicCode), selector, null, Number.isNaN(panicCode) ? null : panicCode);
  }

  // 标准自定义错误选择器直接归类；参数不解码，只保留选择器作证据
  const customCategory = CUSTOM_ERROR_SELECTORS[selector];
  if (customCategory) {
    return fallback(customCategory, selector, null, null);
  }

  // 非标准选择器：没有可解码字符串，保留选择器，归 unknown
  return fallback('unknown', selector, null, null);
}
