import PDFDocument from 'pdfkit';

import type {
  ChainBillView,
  ViewAmount,
  ViewMetricCard,
  ViewTx,
} from '@shared/api.interface';

import { resolvePdfFontPath } from './pdf-font';
import { COLORS, PAGE, PdfLayout, type CellSpec } from './bill-pdf.layout';

const MAX_PAGES = 3;
const FONT = 'bill-cn';

export interface RenderedBillPdf {
  buffer: Buffer;
  texts: string[];
  pages: number;
  truncated: boolean;
}

const amountText = (amount: ViewAmount, symbol: string): string =>
  amount.signedDisplay === '—' ? '—' : `${amount.signedDisplay} ${symbol}`.trim();

const feeText = (tx: ViewTx, symbol: string): string =>
  tx.fee.display === '—' ? '—' : `${tx.fee.display} ${symbol}`.trim();

const noteText = (tx: ViewTx): string =>
  [
    ...tx.badges.map((badge) => badge.label),
    ...(tx.amount.display === '—' ? [] : [tx.feeOwnerText]),
  ]
    .filter((part): part is string => Boolean(part))
    .join(' · ');

const metric = (
  metrics: ViewMetricCard[],
  icon: ViewMetricCard['icon'],
): ViewMetricCard | undefined =>
  metrics.find((item: ViewMetricCard) => item.icon === icon);

const txCells = (
  tx: ViewTx,
  view: ChainBillView,
  widths: number[],
): CellSpec[] => [
  { text: tx.timeText, width: widths[0] },
  { text: tx.directionBadge.label, width: widths[1] },
  {
    text: amountText(tx.amount, view.symbol),
    width: widths[2],
    align: 'right',
  },
  { text: feeText(tx, view.symbol), width: widths[3], align: 'right' },
  { text: tx.status.label, width: widths[4] },
  { text: noteText(tx), width: widths[5], size: 7, ellipsis: true },
];

const drawMetrics = (layout: PdfLayout, view: ChainBillView): void => {
  const cards = [
    { card: metric(view.metrics, 'in'), fallback: '本批收到', extra: null },
    { card: metric(view.metrics, 'out'), fallback: '本批转出', extra: null },
    {
      card: metric(view.metrics, 'wallet'),
      fallback: view.balanceLabel,
      extra: view.fiatText,
    },
  ];
  const colWidth = layout.contentWidth / 3;
  const innerWidth = colWidth - 16;
  const startY = layout.y;
  let blockHeight = 0;
  const doc: PDFKit.PDFDocument = layout.rawDoc;

  cards.forEach((item, index) => {
    const x = PAGE.margin + colWidth * index + 8;
    let cursor = startY;
    const draw = (
      text: string,
      size: number,
      color: string,
      height: number,
    ): void => {
      if (!text) {
        return;
      }
      doc.fontSize(size).fillColor(color);
      doc.text(text, x, cursor, { width: innerWidth, height, ellipsis: true });
      layout.texts.push(text);
      cursor += doc.heightOfString(text, { width: innerWidth }) + 1;
    };
    draw(item.card?.label ?? item.fallback, 8, COLORS.muted, 10);
    const valueText = item.card?.value ?? '—';
    draw(
      valueText,
      layout.fitSize(valueText, innerWidth, 14, 9),
      COLORS.ink,
      60,
    );
    draw(item.card?.hint ?? '', 7.5, COLORS.muted, 20);
    draw(item.extra ?? '', 7.5, COLORS.muted, 10);
    blockHeight = Math.max(blockHeight, cursor - startY);
  });

  if (layout.y + blockHeight > layout.bottomLimit) {
    layout.truncated = true;
    return;
  }
  for (let index = 1; index < 3; index += 1) {
    const x = PAGE.margin + colWidth * index;
    doc
      .moveTo(x, startY + 1)
      .lineTo(x, startY + blockHeight - 2)
      .lineWidth(0.6)
      .strokeColor(COLORS.line)
      .stroke();
  }
  layout.y = startY + blockHeight + 8;
};

const drawMonthlyBlocks = (
  layout: PdfLayout,
  monthly: ChainBillView['monthly'],
): void => {
  const doc = layout.rawDoc;
  const columns = monthly.columns.filter(
    (column) => column.key !== 'month' && column.key !== 'count',
  );
  const half = layout.contentWidth / 2;
  const drawMonth = (row: {
    label: string;
    cells: Record<string, { display: string } | undefined>;
  }): boolean => {
    const count = row.cells.count?.display ?? '—';
    const title = `${row.cells.month?.display ?? row.label} · ${count}`;
    if (!layout.ensure(14)) {
      return false;
    }
    doc.fontSize(9).fillColor(COLORS.ink);
    doc.text(title, PAGE.margin + 2, layout.y, {
      width: layout.contentWidth - 4,
      lineBreak: false,
      ellipsis: true,
    });
    layout.texts.push(title);
    layout.y += 14;
    for (let index = 0; index < columns.length; index += 2) {
      if (!layout.ensure(12)) {
        return false;
      }
      const lineY = layout.y;
      const pair = columns.slice(index, index + 2);
      pair.forEach((column, offset) => {
        const x = PAGE.margin + half * offset + (offset === 0 ? 2 : 14);
        const pairWidth = half - (offset === 0 ? 14 : 26);
        const value = row.cells[column.key]?.display ?? '—';
        doc.fontSize(6.5).fillColor(COLORS.muted);
        doc.text(column.label, x, lineY, {
          width: 60,
          lineBreak: false,
        });
        layout.texts.push(column.label);
        doc.fontSize(7.5).fillColor(COLORS.ink);
        doc.text(value, x + 62, lineY, {
          width: pairWidth - 62,
          lineBreak: false,
        });
        layout.texts.push(value);
      });
      layout.y += 12;
    }
    return true;
  };

  for (const row of monthly.rows) {
    if (!drawMonth(row)) {
      return;
    }
  }
  if (monthly.total) {
    layout.rule(6);
    drawMonth(monthly.total);
  }
  layout.text(monthly.summaryText, { size: 7.5, color: COLORS.muted, gap: 2 });
  layout.text(monthly.note, { size: 7.5, color: COLORS.muted, gap: 6 });
};

const drawMonthly = (layout: PdfLayout, view: ChainBillView): void => {
  const monthly = view.monthly;
  layout.sectionTitle(monthly.title, monthly.subtitle);
  if (monthly.rows.length === 0) {
    layout.text(monthly.emptyText, { size: 8.5, color: COLORS.muted, gap: 6 });
    return;
  }
  if (monthly.columns.length > 6) {
    drawMonthlyBlocks(layout, monthly);
    return;
  }
  const columns = monthly.columns;
  const cellWidth = layout.contentWidth / columns.length;
  const widthAt = (index: number): number =>
    index === columns.length - 1
      ? layout.contentWidth - cellWidth * (columns.length - 1)
      : cellWidth;
  const header: CellSpec[] = columns.map((column, index) => ({
    text: column.label,
    width: widthAt(index),
    align: column.align === 'left' ? ('left' as const) : ('right' as const),
  }));
  if (!layout.tableHeader(header)) {
    return;
  }
  const rowCells = (
    row: { label: string; cells: Record<string, { display: string } | undefined> },
    color: string,
  ): CellSpec[] =>
    columns.map((column, index) => ({
      text:
        index === 0
          ? row.label
          : (row.cells[column.key]?.display ?? '—'),
      width: widthAt(index),
      align: column.align === 'left' ? ('left' as const) : ('right' as const),
      color,
    }));
  const wrap = columns.length > 6;
  for (const row of monthly.rows) {
    if (!layout.tableRow(rowCells(row, COLORS.ink), { wrap })) {
      return;
    }
  }
  if (monthly.total) {
    layout.tableRow(rowCells(monthly.total, COLORS.ink), {
      band: true,
      line: false,
      wrap,
    });
  }
  layout.text(monthly.summaryText, { size: 7.5, color: COLORS.muted, gap: 2 });
  layout.text(monthly.note, { size: 7.5, color: COLORS.muted, gap: 6 });
};

const drawTransactions = (layout: PdfLayout, view: ChainBillView): void => {
  layout.sectionTitle(view.txTitle, view.txSubtitle);
  if (view.txs.length === 0) {
    layout.text(view.emptyTitle, { size: 9.5, color: COLORS.ink, gap: 2 });
    layout.text(view.emptyText, { size: 8.5, color: COLORS.muted, gap: 8 });
    return;
  }
  const widths = [
    78,
    44,
    120,
    92,
    58,
    layout.contentWidth - (78 + 44 + 120 + 92 + 58),
  ];
  const header: CellSpec[] = [
    { text: '时间', width: widths[0] },
    { text: '方向', width: widths[1] },
    { text: '金额', width: widths[2], align: 'right' },
    { text: view.txs[0].feeLabel, width: widths[3], align: 'right' },
    { text: '状态', width: widths[4] },
    { text: '备注', width: widths[5] },
  ];
  if (!layout.tableHeader(header)) {
    return;
  }
  for (const tx of view.txs) {
    if (!layout.tableRow(txCells(tx, view, widths))) {
      return;
    }
    if (tx.failure) {
      const reason = `${tx.failure.title}：${tx.failure.reason}`;
      if (!layout.noteLine(reason)) {
        return;
      }
    } else if (tx.amount.display === '—' && tx.notes.length > 0) {
      if (!layout.noteLine(tx.notes[0])) {
        return;
      }
    }
  }
  layout.y += 6;
};

const drawPending = (layout: PdfLayout, view: ChainBillView): void => {
  if (view.pendingTxs.length === 0) {
    return;
  }
  layout.sectionTitle(view.pendingTitle, view.pendingSubtitle);
  if (view.pendingNotice) {
    layout.text(view.pendingNotice, {
      size: 7.5,
      color: COLORS.muted,
      gap: 4,
    });
  }
  const widths = [
    78,
    44,
    120,
    92,
    58,
    layout.contentWidth - (78 + 44 + 120 + 92 + 58),
  ];
  const header: CellSpec[] = [
    { text: '时间', width: widths[0] },
    { text: '方向', width: widths[1] },
    { text: '金额', width: widths[2], align: 'right' },
    { text: view.pendingTxs[0].feeLabel, width: widths[3], align: 'right' },
    { text: '状态', width: widths[4] },
    { text: '备注', width: widths[5] },
  ];
  if (!layout.tableHeader(header)) {
    return;
  }
  for (const tx of view.pendingTxs) {
    const cells = txCells(tx, view, widths);
    cells[5] = {
      text: [noteText(tx), tx.pendingHint ?? null]
        .filter((part): part is string => Boolean(part))
        .join(' · '),
      width: widths[5],
      size: 7,
      ellipsis: true,
    };
    if (!layout.tableRow(cells)) {
      return;
    }
    if (tx.pendingHint && !layout.noteLine(tx.pendingHint)) {
      return;
    }
  }
  layout.y += 6;
};

const drawLimits = (layout: PdfLayout, view: ChainBillView): void => {
  layout.sectionTitle(view.limitsTitle);
  for (const line of view.limits) {
    layout.text(`· ${line}`, { size: 7.5, color: COLORS.muted, gap: 1 });
  }
  layout.text(view.scopeNote, { size: 7.5, color: COLORS.muted, gap: 2 });
};

export const renderBillPdf = (view: ChainBillView): Promise<RenderedBillPdf> =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: PAGE.margin,
      bufferPages: true,
      info: {
        Title: `${view.chainName} 地址账单`,
        Subject: view.address,
        Creator: '链上账单工具',
      },
    });
    const chunks: Buffer[] = [];
    let layoutRef: PdfLayout | null = null;
    let lastPageCount: number | null = null;
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => {
      resolve({
        buffer: Buffer.concat(chunks),
        texts: layoutRef?.texts ?? [],
        pages: lastPageCount ?? layoutRef?.page ?? 0,
        truncated: layoutRef?.truncated ?? false,
      });
    });

    doc.registerFont(FONT, resolvePdfFontPath());
    doc.font(FONT);

    const headerText = `${view.chainName} ${view.symbol} · 地址账单`;
    const layout = new PdfLayout(doc, MAX_PAGES, headerText);
    layoutRef = layout;

    layout.text(view.document.title, { size: 17, gap: 6 });

    const metaLines = [
      `链：${view.chainName}（${view.symbol}）`,
      `地址：${view.address}`,
      ...(view.addressTypeLabel ? [`地址类型：${view.addressTypeLabel}`] : []),
      `生成时间：${view.generatedAtText}`,
      `数据来源：${view.sourceName}`,
    ];
    for (const line of metaLines) {
      layout.text(line, { size: 8.5, color: COLORS.muted, gap: 1 });
    }
    if (view.freshness.stale && view.freshness.staleText) {
      layout.text(view.freshness.staleText, {
        size: 8,
        color: COLORS.accent,
        gap: 2,
      });
    }
    layout.rule(10);

    drawMetrics(layout, view);
    layout.rule(8);

    if (!view.conclusion.headline.includes(view.conclusion.kindLabel)) {
      layout.text(view.conclusion.kindLabel, {
        size: 8.5,
        color: COLORS.muted,
        gap: 2,
      });
    }
    layout.text(view.conclusion.headline, { size: 12, gap: 3 });
    for (const reason of view.conclusion.reasons) {
      layout.text(`· ${reason}`, { size: 8.5, color: COLORS.muted, gap: 1 });
    }
    layout.text(view.conclusion.scopeLine, {
      size: 7.5,
      color: COLORS.muted,
      gap: 2,
    });
    layout.text(view.conclusion.disclaimer, {
      size: 7.5,
      color: COLORS.muted,
      gap: 10,
    });

    drawMonthly(layout, view);
    layout.rule(8);
    drawTransactions(layout, view);
    drawPending(layout, view);
    layout.rule(8);
    drawLimits(layout, view);

    if (layout.truncated) {
      layout.truncationNote(
        '这份 PDF 只印到第 3 页，后面的明细请在页面账单里查看。',
      );
    }

    const pages = layout.stampFooters(
      (page: number, total: number) =>
        `第 ${page} 页 / 共 ${total} 页 · 账单指纹 ${view.fingerprint}`,
    );
    layoutRef = layout;
    lastPageCount = pages;
    doc.end();
  });
