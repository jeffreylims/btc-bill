import type PDFKit from 'pdfkit';

export const PAGE = { width: 595.28, height: 841.89, margin: 40 };

export const COLORS = {
  ink: '#2a2521',
  muted: '#7b7167',
  line: '#ded5c8',
  accent: '#9a4a22',
  band: '#f4efe6',
  paper: '#fffdf9',
};

export interface CellSpec {
  text: string;
  width: number;
  align?: 'left' | 'right' | 'center';
  size?: number;
  color?: string;
  ellipsis?: boolean;
}

export interface TextOptions {
  size?: number;
  color?: string;
  align?: 'left' | 'right' | 'center';
  gap?: number;
  x?: number;
  width?: number;
  bold?: boolean;
}

/**
 * 极薄的版式层：只管分页、光标、表格行与页码，不碰任何业务数据。
 * 超过 maxPages 时返回 false，由渲染层停下来并标注截断。
 */
export class PdfLayout {
  private readonly doc: PDFKit.PDFDocument;
  private readonly maxPages: number;
  private readonly headerText: string;
  private readonly bottom: number;
  private pageNo = 0;
  private cursorY = 0;

  readonly texts: string[] = [];
  truncated = false;

  constructor(doc: PDFKit.PDFDocument, maxPages: number, headerText: string) {
    this.doc = doc;
    this.maxPages = maxPages;
    this.headerText = headerText;
    this.bottom = PAGE.height - PAGE.margin - 44;
    this.newPage();
  }

  get y(): number {
    return this.cursorY;
  }

  set y(value: number) {
    this.cursorY = value;
  }

  get page(): number {
    return this.pageNo;
  }

  get rawDoc(): PDFKit.PDFDocument {
    return this.doc;
  }

  get contentWidth(): number {
    return PAGE.width - PAGE.margin * 2;
  }

  get bottomLimit(): number {
    return this.bottom;
  }

  private static readonly CONTENT_TOP = 66;

  newPage(): void {
    if (this.pageNo > 0) {
      this.doc.addPage();
    }
    this.pageNo += 1;
    this.doc.fontSize(8.5).fillColor(COLORS.muted);
    this.doc.text(this.headerText, PAGE.margin, PAGE.margin, {
      width: this.contentWidth,
      lineBreak: false,
      ellipsis: true,
    });
    this.texts.push(this.headerText);
    this.doc
      .moveTo(PAGE.margin, PAGE.margin + 14)
      .lineTo(PAGE.margin + this.contentWidth, PAGE.margin + 14)
      .lineWidth(0.7)
      .strokeColor(COLORS.line)
      .stroke();
    this.cursorY = PdfLayout.CONTENT_TOP;
  }

  ensure(height: number): boolean {
    if (this.cursorY + height <= this.bottom) {
      return true;
    }
    if (this.pageNo >= this.maxPages) {
      this.truncated = true;
      return false;
    }
    this.newPage();
    return this.cursorY + height <= this.bottom;
  }

  text(text: string, options: TextOptions = {}): boolean {
    if (!text) {
      return true;
    }
    const width = options.width ?? this.contentWidth;
    const size = options.size ?? 9;
    this.doc.fontSize(size).fillColor(options.color ?? COLORS.ink);
    const height = this.doc.heightOfString(text, { width });
    if (!this.ensure(height + (options.gap ?? 0))) {
      return false;
    }
    this.doc.text(text, options.x ?? PAGE.margin, this.cursorY, {
      width,
      align: options.align ?? 'left',
    });
    this.texts.push(text);
    this.cursorY += height + (options.gap ?? 0);
    return true;
  }

  /** 按可用宽度收字号，保证长金额不被省略或截断 */
  fitSize(text: string, width: number, base: number, min = 6): number {
    if (!text) {
      return base;
    }
    this.doc.fontSize(base);
    const measured = this.doc.widthOfString(text);
    if (measured <= width) {
      return base;
    }
    return Math.max(min, Math.round((base * width) / measured * 10) / 10);
  }

  /** 单行说明（不换行、超出省略），用于失败原因这类附注 */
  noteLine(text: string, size = 7.5, color: string = COLORS.muted): boolean {
    const height = 11;
    if (!this.ensure(height)) {
      return false;
    }
    this.doc.fontSize(size).fillColor(color);
    this.doc.text(text, PAGE.margin + 4, this.cursorY - 2, {
      width: this.contentWidth - 8,
      height: 10,
      ellipsis: true,
    });
    this.texts.push(text);
    this.cursorY += height - 2;
    return true;
  }

  rule(gap = 8): void {
    if (!this.ensure(gap + 1)) {
      return;
    }
    this.doc
      .moveTo(PAGE.margin, this.cursorY + gap / 2)
      .lineTo(PAGE.margin + this.contentWidth, this.cursorY + gap / 2)
      .lineWidth(0.7)
      .strokeColor(COLORS.line)
      .stroke();
    this.cursorY += gap + 1;
  }

  sectionTitle(text: string, subtitle?: string | null): boolean {
    if (!this.text(text, { size: 11, color: COLORS.ink, gap: subtitle ? 0 : 4 })) {
      return false;
    }
    if (subtitle) {
      return this.text(subtitle, { size: 8.5, color: COLORS.muted, gap: 4 });
    }
    return true;
  }

  tableHeader(cells: CellSpec[], height = 16): boolean {
    if (!this.ensure(height)) {
      return false;
    }
    this.doc
      .rect(PAGE.margin, this.cursorY, this.contentWidth, height)
      .fillColor(COLORS.band)
      .fill();
    let x = PAGE.margin;
    for (const cell of cells) {
      this.doc
        .fontSize(cell.size ?? 8)
        .fillColor(COLORS.muted)
        .text(cell.text, x + 3, this.cursorY + 4, {
          width: cell.width - 6,
          height: height - 7,
          align: cell.align ?? 'left',
          ellipsis: true,
        });
      this.texts.push(cell.text);
      x += cell.width;
    }
    this.cursorY += height;
    return true;
  }

  tableRow(
    cells: CellSpec[],
    options: {
      height?: number;
      line?: boolean;
      band?: boolean;
      wrap?: boolean;
    } = {},
  ): boolean {
    const baseHeight = options.height ?? 15;
    let height = baseHeight;
    if (options.wrap) {
      const measured = cells.map((cell) => {
        this.doc.fontSize(cell.size ?? 7);
        return this.doc.heightOfString(cell.text, { width: cell.width - 12 });
      });
      height = Math.max(baseHeight, Math.max(...measured) + 5);
    }
    if (!this.ensure(height)) {
      return false;
    }
    if (options.band) {
      this.doc
        .rect(PAGE.margin, this.cursorY, this.contentWidth, height)
        .fillColor(COLORS.band)
        .fill();
    }
    let x = PAGE.margin;
    for (const cell of cells) {
      const base = cell.size ?? 7;
      const size = options.wrap
        ? base
        : cell.ellipsis
          ? base
          : this.fitSize(cell.text, cell.width - 12, base, 5.5);
      this.doc
        .fontSize(size)
        .fillColor(cell.color ?? COLORS.ink)
        .text(cell.text, x + 3, this.cursorY + 3.5, {
          width: cell.align === 'right' ? cell.width - 9 : cell.width - 6,
          height: height - 6,
          align: cell.align ?? 'left',
          ...(options.wrap ? {} : { ellipsis: true }),
        });
      this.texts.push(cell.text);
      x += cell.width;
    }
    this.cursorY += height;
    if (options.line !== false) {
      this.doc
        .moveTo(PAGE.margin, this.cursorY)
        .lineTo(PAGE.margin + this.contentWidth, this.cursorY)
        .lineWidth(0.4)
        .strokeColor(COLORS.line)
        .stroke();
    }
    return true;
  }

  truncationNote(text: string): void {
    this.doc
      .fontSize(8)
      .fillColor(COLORS.accent)
      .text(text, PAGE.margin, this.bottom + 6, {
        width: this.contentWidth,
        align: 'left',
        lineBreak: false,
        ellipsis: true,
      });
    this.texts.push(text);
  }

  stampFooters(label: (page: number, total: number) => string): number {
    const range = this.doc.bufferedPageRange();
    for (let index = 0; index < range.count; index += 1) {
      const pageLabel = label(index + 1, range.count);
      this.texts.push(pageLabel);
      this.doc.switchToPage(range.start + index);
      this.doc
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(pageLabel, PAGE.margin, PAGE.height - PAGE.margin - 22, {
          width: this.contentWidth,
          align: 'center',
          lineBreak: false,
        });
    }
    return range.count;
  }
}
