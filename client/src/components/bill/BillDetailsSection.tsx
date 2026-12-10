import type { ReactNode } from 'react';
import { ChevronDown, Rows3 } from 'lucide-react';

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@client/src/components/ui/collapsible';

interface BillDetailsSectionProps {
  children: ReactNode;
}

const BillDetailsSection = ({ children }: BillDetailsSectionProps) => (
  <Collapsible>
    <CollapsibleTrigger asChild>
      <button
        type="button"
        className="group flex w-full items-center gap-4 rounded-[20px] bg-card px-4 py-4 text-left shadow-[var(--shadow-xs)] transition-all duration-200 hover:bg-secondary/45 hover:shadow-[var(--shadow-sm)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/15 md:px-5"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-secondary text-primary transition-colors group-hover:bg-card">
          <Rows3 className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="text-[14px] font-semibold">查看完整账单</span>
            <span className="text-[11px] text-muted-foreground">
              余额 · 月度汇总 · 逐笔明细
            </span>
          </span>
          <span className="mt-1 block text-[11px] leading-5 text-muted-foreground">
            需要更多细节时再展开，首屏先看结论。
          </span>
        </span>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-all duration-200 group-hover:bg-card group-hover:text-foreground group-data-[state=open]:rotate-180">
          <ChevronDown className="size-4" />
        </span>
      </button>
    </CollapsibleTrigger>
    <CollapsibleContent>
      <div className="space-y-4 pt-4 md:space-y-5">{children}</div>
    </CollapsibleContent>
  </Collapsible>
);

export default BillDetailsSection;
