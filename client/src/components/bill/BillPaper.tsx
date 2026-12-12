import type { ChainBillView } from '@shared/api.interface';
import BillFingerprint from '@client/src/components/bill/BillFingerprint';
import BillFreshnessNotice from '@client/src/components/bill/BillFreshnessNotice';
import BillHeadline from '@client/src/components/bill/BillHeadline';
import BillSummaryStrip from '@client/src/components/bill/BillSummaryStrip';
import BillViewLimits from '@client/src/components/bill/BillViewLimits';
import BillViewMonthly from '@client/src/components/bill/BillViewMonthly';
import BillViewTokens from '@client/src/components/bill/BillViewTokens';
import BillViewTransactions from '@client/src/components/bill/BillViewTransactions';

interface BillPaperProps {
  view: ChainBillView;
}

/** 账单纸面：账单页与只读分享页共用同一份展示模型与版式 */
const BillPaper = ({ view }: BillPaperProps) => (
  <article className="sheet mt-5 px-4 pb-6 pt-1 md:px-7 md:pb-8">
    {view.freshness ? (
      <BillFreshnessNotice freshness={view.freshness} />
    ) : null}
    <BillSummaryStrip view={view} />
    <div className="rule" />
    <BillHeadline conclusion={view.conclusion} />
    <BillViewTransactions view={view} />
    <BillViewTokens tokens={view.tokens} />
    <BillViewMonthly view={view} />
    <BillViewLimits view={view} />
    <BillFingerprint view={view} />
  </article>
);

export default BillPaper;
