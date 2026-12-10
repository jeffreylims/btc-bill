import { Info } from 'lucide-react';

interface LimitsNoticeProps {
  confirmedCount: number;
  pendingCount: number;
  confirmedTotal: number;
  pendingTotal: number;
  truncated: boolean;
}

const LimitsNotice = ({
  confirmedCount,
  pendingCount,
  confirmedTotal,
  pendingTotal,
  truncated,
}: LimitsNoticeProps) => {
  return (
    <div className="rounded-lg border border-border bg-card p-4 md:p-5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        <Info className="size-3.5 text-primary" />
        账单范围与限制
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-6 text-muted-foreground">
        <li>
          公开接口每次只返回最近一批记录（通常最多 50 笔已确认、50
          笔待打包），不是完整历史。上游统计显示本地址共有{' '}
          <span className="tnum">{confirmedTotal}</span> 笔已确认、
          <span className="tnum">{pendingTotal}</span> 笔待打包；本次展示{' '}
          <span className="tnum">{confirmedCount}</span> 笔已确认、
          <span className="tnum">{pendingCount}</span> 笔待打包
          {truncated ? '，还有更早的记录没有展示' : ''}。
        </li>
        <li>
          待打包交易每 45 秒自动检查一次，确认后会移到已确认明细；切回页面时也会立即检查。
        </li>
        <li>
          地址余额来自全量链上统计；本批收付、每月收付和逐笔明细只算本次拉到的记录，两者口径不同。
        </li>
        <li>
          只统计 BTC 主链转账，不含铭文、BRC-20、Runes
          等代币，也不展示这些资产的记录。
        </li>
        <li>
          自转的找零会在每月到账和扣款两边同时出现，逐笔明细里已经写明找零金额。
        </li>
        <li>
          只客观整理链上已经发生的事实，不判断风险，也不构成投资建议。
        </li>
      </ul>
    </div>
  );
};

export default LimitsNotice;
