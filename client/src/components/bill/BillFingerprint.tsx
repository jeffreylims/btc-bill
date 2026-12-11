import type { ChainBillView } from '@shared/api.interface';
import CopyButton from '@client/src/components/bill/CopyButton';

interface BillFingerprintProps {
  view: ChainBillView;
}

/** 账单指纹：服务端算好，前端只展示前 16 位并提供完整 64 位复制 */
const BillFingerprint = ({ view }: BillFingerprintProps) => (
  <section
    className="mt-6 border-t border-border/70 pt-4"
    aria-label="账单指纹"
  >
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="text-[11px] font-medium text-foreground">
        账单指纹
      </span>
      <code className="tnum text-[11px] leading-5 text-muted-foreground">
        {view.fingerprintShort}
      </code>
      <CopyButton
        value={view.fingerprint}
        label="复制完整指纹"
        size="sm"
        className="h-6 px-2 text-[11px]"
      />
    </div>
    <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
      指纹由链、地址、余额、三数字、月度汇总与逐笔明细规范化算出，不含生成时间与行情；同一份数据反复取数指纹不变，任何一笔事实变化指纹都会不同。
    </p>
  </section>
);

export default BillFingerprint;
