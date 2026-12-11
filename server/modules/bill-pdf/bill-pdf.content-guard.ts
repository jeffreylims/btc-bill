/**
 * 导出前的禁用词扫描：只对将被印进 PDF 的文本做检查。
 * 命中定性词或置信度/评级百分比即拒绝导出，由调用方降级成页面提示。
 */
const BANNED_WORDS = [
  '风险',
  '安全',
  '谨慎',
  '可疑',
  '建议打钱',
  '跑路',
  '骗子',
  '混币',
  '洗钱',
  '诈骗',
  '庞氏',
  '黑钱',
];

const BANNED_PATTERNS: RegExp[] = [
  /(置信度|可信度|风险等级|风险评分|风险评级|评级)\s*[:：]?\s*\d+(\.\d+)?/u,
  /\d+(\.\d+)?\s*%\s*(的)?(置信|可信)/u,
];

/** 产品指定的固定免责句，含「风险」但属明确允许的文案 */
export const APPROVED_DISCLAIMER =
  '仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议。';

export interface ContentScanResult {
  ok: boolean;
  hits: string[];
}

export const scanFactualContent = (texts: string[]): ContentScanResult => {
  const hits: string[] = [];
  for (const raw of texts) {
    const text = raw.split(APPROVED_DISCLAIMER).join('');
    for (const word of BANNED_WORDS) {
      if (text.includes(word) && !hits.includes(word)) {
        hits.push(word);
      }
    }
    for (const pattern of BANNED_PATTERNS) {
      if (pattern.test(text)) {
        const matched = text.match(pattern)?.[0] ?? '百分比定性';
        if (!hits.includes(matched)) {
          hits.push(matched);
        }
      }
    }
  }
  return { ok: hits.length === 0, hits };
};
