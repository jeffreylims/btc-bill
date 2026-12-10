import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@client/src/components/ui/button';
import { cn } from '@/lib/utils';

interface CopyButtonProps {
  value: string;
  label?: string;
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  size?: 'default' | 'sm' | 'icon';
  className?: string;
}

const copyBySelection = (text: string): void => {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  const succeeded = document.execCommand('copy');
  textarea.remove();
  if (!succeeded) {
    throw new Error('copy failed');
  }
};

const CopyButton = ({
  value,
  label,
  variant = 'outline',
  size = 'sm',
  className,
}: CopyButtonProps) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = async (): Promise<void> => {
    try {
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(value);
        } catch {
          copyBySelection(value);
        }
      } else {
        copyBySelection(value);
      }
      setCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('复制失败，请手动选择文本复制');
    }
  };

  const isIconOnly = size === 'icon';

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleCopy}
      aria-label={isIconOnly ? (copied ? '已复制' : '复制') : undefined}
      className={cn(
        'rounded-full',
        copied && 'border-status-income text-status-income',
        className,
      )}
    >
      {copied ? <Check /> : <Copy />}
      {isIconOnly ? null : <span>{copied ? '已复制' : (label ?? '复制')}</span>}
    </Button>
  );
};

export default CopyButton;
