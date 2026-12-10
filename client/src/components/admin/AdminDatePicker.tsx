import { forwardRef, useState } from 'react';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { Calendar } from '@client/src/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@client/src/components/ui/popover';
import { cn } from '@/lib/utils';

interface AdminDatePickerProps {
  id?: string;
  value?: string;
  onChange: (value: string) => void;
  placeholder: string;
}

const AdminDatePicker = forwardRef<
  HTMLButtonElement,
  AdminDatePickerProps
>(function AdminDatePicker(
  { id, value, onChange, placeholder },
  ref,
) {
  const [open, setOpen] = useState(false);
  const selected = value
    ? new Date(`${value}T00:00:00`)
    : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          ref={ref}
          id={id}
          type="button"
          variant="outline"
          className={cn(
            'h-10 w-full justify-start rounded-[12px] border-border/60 px-3 text-left font-normal',
            !value && 'text-muted-foreground',
          )}
        >
          <CalendarIcon className="size-3.5 text-muted-foreground" />
          <span className="tnum text-[13px]">
            {value || placeholder}
          </span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={(date: Date | undefined) => {
            onChange(date ? format(date, 'yyyy-MM-dd') : '');
            setOpen(false);
          }}
          defaultMonth={selected}
          autoFocus
        />
        {value ? (
          <div className="border-t border-border/60 p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              清除日期
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
});

export default AdminDatePicker;
