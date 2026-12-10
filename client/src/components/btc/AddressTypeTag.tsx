import type { BtcAddressType } from '@shared/api.interface';
import { BTC_ADDRESS_TYPE_SHORT_LABELS } from '@shared/api.interface';
import { cn } from '@/lib/utils';

import GlossaryTerm from './GlossaryTerm';

interface AddressTypeTagProps {
  type: BtcAddressType;
  count?: number;
  isSelf?: boolean;
  className?: string;
}

const AddressTypeTag = ({
  type,
  count = 1,
  isSelf = false,
  className,
}: AddressTypeTagProps) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] leading-4 text-muted-foreground',
      className,
    )}
  >
    <GlossaryTerm term={type}>
      {BTC_ADDRESS_TYPE_SHORT_LABELS[type]}
    </GlossaryTerm>
    {count > 1 ? <span className="tnum">×{count}</span> : null}
    {isSelf ? <span className="text-primary">本地址</span> : null}
  </span>
);

export default AddressTypeTag;
