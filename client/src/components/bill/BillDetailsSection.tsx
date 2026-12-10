import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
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
      <Button
        type="button"
        variant="outline"
        className="group h-auto min-h-12 w-full justify-between gap-3 whitespace-normal px-4 py-3 text-left"
      >
        <span className="min-w-0">
          <span className="block text-[13px] font-medium">
            查看完整账单
          </span>
          <span className="mt-0.5 block text-[11px] font-normal leading-5 text-muted-foreground">
            余额、月度汇总与逐笔明细都在这里，需要时再展开
          </span>
        </span>
        <ChevronDown className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
      </Button>
    </CollapsibleTrigger>
    <CollapsibleContent>
      <div className="space-y-5 pt-5">{children}</div>
    </CollapsibleContent>
  </Collapsible>
);

export default BillDetailsSection;
