import type { EthTxItem } from '@shared/api.interface';
import { TriangleAlert } from 'lucide-react';

import { getEthFailureExplanation } from '@client/src/utils/eth-failure';

interface EthFailurePanelProps {
  tx: EthTxItem;
}

const EthFailurePanel = ({ tx }: EthFailurePanelProps) => {
  const explanation = getEthFailureExplanation(tx);
  if (!explanation) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-[16px] border border-destructive/20 bg-destructive/5">
      <div className="flex items-center gap-2 border-b border-destructive/15 px-3 py-2 text-destructive">
        <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" />
        <p className="text-[11px] font-medium">这笔交易失败了</p>
      </div>

      <dl className="divide-y divide-destructive/15">
        <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[84px_1fr] sm:gap-3">
          <dt className="text-[10px] font-medium text-destructive">
            人话原因
          </dt>
          <dd className="text-[11px] leading-5 text-foreground">
            {explanation.reason}
          </dd>
        </div>
        <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[84px_1fr] sm:gap-3">
          <dt className="text-[10px] font-medium text-destructive">
            该怎么办
          </dt>
          <dd className="text-[11px] leading-5 text-foreground">
            {explanation.action}
          </dd>
        </div>
        <div className="grid gap-1 px-3 py-2.5 sm:grid-cols-[84px_1fr] sm:gap-3">
          <dt className="text-[10px] font-medium text-destructive">
            原始调用证据
          </dt>
          <dd className="tnum break-all text-[10px] leading-5 text-muted-foreground">
            {explanation.evidence}
          </dd>
        </div>
      </dl>
    </div>
  );
};

export default EthFailurePanel;
