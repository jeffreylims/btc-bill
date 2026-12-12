/**
 * EVM 代币合约调用 calldata 解码（纯函数，不连网络）。
 *
 * 只解常见 ERC-20 方法的收款方 / 授权方 / 金额，供失败交易补「要转多少、给了谁」。
 * 解不出的方法保留选择器，不编造参数。
 */

export interface DecodedTokenCall {
  /** 4 字节选择器（0x 开头），解析不到为 null */
  methodId: string | null;
  methodName: string;
  /** 收款方地址（transfer / transferFrom 的 to、approve 的被授权方） */
  to: string | null;
  /** transferFrom 的转出方；其他方法为 null */
  from: string | null;
  /** 金额原子原值；解不出为 '0' */
  valueAtomic: string;
}

function strip0x(data: string): string {
  return data.toLowerCase().startsWith('0x') ? data.slice(2) : data.toLowerCase();
}

function wordsOf(body: string): string[] {
  const words: string[] = [];
  for (let i = 0; i < body.length; i += 64) {
    words.push(body.slice(i, i + 64));
  }
  return words;
}

/** 32 字节 ABI word 里的地址：占后 20 字节（40 个 hex） */
function decodeAddress(word: string | undefined): string | null {
  if (!word) return null;
  const addr = word.slice(24);
  if (!/^[0-9a-f]{40}$/.test(addr)) return null;
  return `0x${addr}`;
}

function decodeUint(word: string | undefined): string {
  if (!word) return '0';
  try {
    return BigInt(`0x${word}`).toString();
  } catch {
    return '0';
  }
}

/** 解码一笔代币合约调用的 calldata；input 为空 / 非 hex 时返回空参数 */
export function decodeEvmTokenCall(input: string | null | undefined): DecodedTokenCall {
  const empty: DecodedTokenCall = {
    methodId: null,
    methodName: '接口不提供',
    to: null,
    from: null,
    valueAtomic: '0',
  };
  if (!input || !strip0x(input)) return empty;

  const hex = strip0x(input);
  const selector = `0x${hex.slice(0, 8)}`;
  const words = wordsOf(hex.slice(8));

  switch (selector) {
    // transfer(address,uint256)
    case '0xa9059cbb':
      return {
        methodId: selector,
        methodName: 'transfer(address,uint256)',
        to: decodeAddress(words[0]),
        from: null,
        valueAtomic: decodeUint(words[1]),
      };
    // transferFrom(address,address,uint256)
    case '0x23b872dd':
      return {
        methodId: selector,
        methodName: 'transferFrom(address,address,uint256)',
        from: decodeAddress(words[0]),
        to: decodeAddress(words[1]),
        valueAtomic: decodeUint(words[2]),
      };
    // approve(address,uint256)
    case '0x095ea7b3':
      return {
        methodId: selector,
        methodName: 'approve(address,uint256)',
        to: decodeAddress(words[0]),
        from: null,
        valueAtomic: decodeUint(words[1]),
      };
    default:
      return { ...empty, methodId: selector, methodName: '未知合约方法' };
  }
}
