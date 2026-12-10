import type { ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@client/src/components/ui/popover';
import { GLOSSARY, type GlossaryKey } from '@client/src/utils/glossary';
import { cn } from '@/lib/utils';

interface GlossaryTermProps {
  term: GlossaryKey;
  children?: ReactNode;
  showIcon?: boolean;
  className?: string;
}

const GlossaryTerm = ({
  term,
  children,
  showIcon = false,
  className,
}: GlossaryTermProps) => {
  const entry = GLOSSARY[term];

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`名词解释：${entry.label}`}
          className={cn(
            'inline-flex cursor-help items-center gap-0.5 rounded-sm border-b border-dotted border-current/40 text-left align-baseline transition-colors hover:border-current hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
            className,
          )}
        >
          {children ?? entry.label}
          {showIcon ? (
            <HelpCircle className="size-3 shrink-0 opacity-70" />
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-72 max-w-[calc(100vw-2rem)] space-y-1 p-3"
      >
        <p className="text-xs font-semibold">{entry.label}</p>
        <p className="text-[11px] leading-5 text-muted-foreground">
          {entry.description}
        </p>
      </PopoverContent>
    </Popover>
  );
};

export default GlossaryTerm;
