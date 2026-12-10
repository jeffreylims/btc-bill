import { Copy } from 'lucide-react';
import { toast } from 'sonner';

import type { ViewDocument } from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';

interface BillViewDocumentProps {
  document: ViewDocument;
}

const copyText = async (text: string, message: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error('复制失败，请手动选中文本复制');
  }
};

const BillViewDocument = ({ document }: BillViewDocumentProps) => (
  <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <p className="text-[13px] font-semibold">{document.title}</p>
        <p className="mt-0.5 text-[10px] text-muted-foreground">
          文本与 CSV 使用同一份服务端数据
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copyText(document.text, '账单文本已复制')}
        >
          <Copy className="size-3.5" />
          复制文本
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copyText(document.csvContent, 'CSV 已复制')}
        >
          <Copy className="size-3.5" />
          复制 CSV
        </Button>
      </div>
    </div>
    <div className="max-h-[360px] overflow-auto rounded-[14px] bg-secondary/30 p-3">
      {document.sections.map((section) => (
        <div key={section.title} className="mb-4 last:mb-0">
          <p className="text-[11px] font-semibold text-foreground">
            {section.title}
          </p>
          {section.rows.length === 0 ? (
            <p className="mt-1 text-[10px] text-muted-foreground">
              {section.emptyText}
            </p>
          ) : (
            <ul className="mt-1.5 space-y-1.5">
              {section.rows.map((row) => (
                <li
                  key={`${section.title}-${row.primary}`}
                  className="rounded-[10px] bg-card px-2.5 py-2"
                >
                  <p className="tnum break-all text-[10px] leading-4 text-foreground">
                    {row.primary}
                  </p>
                  {row.secondary.map((line) => (
                    <p
                      key={line}
                      className="tnum break-all text-[10px] leading-4 text-muted-foreground"
                    >
                      {line}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      <div className="border-t border-border/60 pt-2">
        {document.metaLines.map((line) => (
          <p
            key={line}
            className="tnum break-all text-[10px] leading-4 text-muted-foreground"
          >
            {line}
          </p>
        ))}
        <p className="mt-1 text-[10px] leading-4 text-muted-foreground">
          {document.footer}
        </p>
      </div>
    </div>
  </div>
);

export default BillViewDocument;
