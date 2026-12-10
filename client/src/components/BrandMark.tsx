import { cn } from '@/lib/utils';

interface BrandMarkProps {
  className?: string;
}

const BrandMark = ({ className }: BrandMarkProps) => (
  <span
    aria-hidden="true"
    className={cn(
      'flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-primary text-primary-foreground',
      className
    )}
  >
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="size-[19px]"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="4" y="4" width="16" height="16" rx="4.5" />
      <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4" />
      <circle cx="16" cy="16" r="1" fill="currentColor" stroke="none" />
    </svg>
  </span>
);

export default BrandMark;
