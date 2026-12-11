import fs from 'node:fs';
import path from 'node:path';

/**
 * 中文字体随应用打包，不读系统字体、不走外部 CDN。
 * 编译产物里字体落在 dist/server/assets/fonts，源码态回落 server/assets/fonts。
 */
const FONT_FILE = 'NotoSansCJKsc-Regular.otf';

const candidates = (): string[] => {
  const fromEnv = process.env.BILL_PDF_FONT_PATH?.trim();
  return [
    ...(fromEnv ? [fromEnv] : []),
    path.join(__dirname, '../../assets/fonts', FONT_FILE),
    path.join(process.cwd(), 'server/assets/fonts', FONT_FILE),
    path.join(process.cwd(), 'dist/server/assets/fonts', FONT_FILE),
  ];
};

export const resolvePdfFontPath = (): string => {
  const found = candidates().find((item) => fs.existsSync(item));
  if (!found) {
    throw new Error(
      `PDF 中文字体缺失：${FONT_FILE} 未找到（查找路径 ${candidates().join(' / ')}）`,
    );
  }
  return found;
};
