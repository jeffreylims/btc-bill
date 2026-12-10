import type { BtcTxInputAddress } from '@shared/api.interface';
import {
  groupInputTypes,
  type InputTypeGroup,
} from '@client/src/utils/tx-summary';
import { cn } from '@/lib/utils';

import AddressTypeTag from './AddressTypeTag';

interface TxInputTypesProps {
  inputs: BtcTxInputAddress[];
  className?: string;
}

const TxInputTypes = ({ inputs, className }: TxInputTypesProps) => {
  if (inputs.length === 0) {
    return (
      <span className={cn('text-[10px] text-muted-foreground', className)}>
        —
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex flex-wrap items-center gap-1 align-middle',
        className,
      )}
    >
      {groupInputTypes(inputs).map((group: InputTypeGroup) => (
        <AddressTypeTag
          key={group.type}
          type={group.type}
          count={group.count}
          isSelf={group.hasSelf}
        />
      ))}
    </span>
  );
};

export default TxInputTypes;
