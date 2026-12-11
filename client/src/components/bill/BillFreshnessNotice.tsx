import type { ViewFreshness } from '@shared/api.interface';

interface BillFreshnessNoticeProps {
  freshness: ViewFreshness;
}

const BillFreshnessNotice = ({ freshness }: BillFreshnessNoticeProps) => {
  if (freshness.stale !== true) {
    return null;
  }

  return (
    <p
      role="status"
      className="surface-inset mt-4 px-3.5 py-3 text-[13px] leading-6 text-muted-foreground"
    >
      {freshness.staleText}
    </p>
  );
};

export default BillFreshnessNotice;
