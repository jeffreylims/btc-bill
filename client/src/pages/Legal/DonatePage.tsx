import { useState } from 'react';
import { Copy, ExternalLink } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { COFFEE_URL } from '@client/src/lib/support';

const openExternal = (url: string): void => {
  window.open(url, '_blank', 'noopener,noreferrer');
};

interface DonateLink {
  /** 展示用的币种或渠道名，如「BTC」「ETH」「爱发电」 */
  label: string;
  /** 收款地址；填了才展示可复制地址 */
  address?: string;
  /** 外部支持页链接；必须是完整 http(s) 地址，留空不渲染 */
  url?: string;
  /** 一句说明，例如网络类型或备注 */
  note: string;
}

/** 捐赠入口在前端常量里配置；当前仅挂 Buy Me a Coffee 占位外链，未公布链上收款地址 */
const DONATE_LINKS: DonateLink[] = [
  {
    label: 'Buy Me a Coffee',
    url: COFFEE_URL,
    note: '自愿支持，新窗口打开；不捐赠也能使用全部功能',
  },
];

const CopyAddressButton = ({ address }: { address: string }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void handleCopy()}
      aria-label={`复制 ${address} 地址`}
    >
      <Copy />
      {copied ? '已复制' : '复制地址'}
    </Button>
  );
};

const DonatePage = () => {
  return (
    <article className="sheet px-5 py-7 md:px-9 md:py-9">
      <p className="eyebrow">自愿支持</p>
      <h1 className="font-display mt-2 text-[26px] font-semibold leading-tight md:text-[30px]">
        请我喝一杯咖啡
      </h1>
      <p className="mt-3 max-w-[64ch] text-[13px] leading-7 text-muted-foreground">
        这个地址查询工具一直免费开放：不用注册、不用登录，也不会接触你的钱包、私钥或助记词。查地址、看账单、导出 PDF，所有功能都不收费。
      </p>

      <div className="mt-7">
        <section className="rule py-5 first:pt-0">
          <h2 className="text-[15px] font-semibold leading-6">
            为什么会有这个入口
          </h2>
          <p className="mt-2 text-[13px] leading-7 text-foreground/90">
            查询账单要靠公开节点取数，域名、服务器和带宽每个月都有固定开销。如果你觉得它省了你的事，可以自愿支持一点开发与服务器成本。
          </p>
        </section>

        <section className="rule py-5">
          <h2 className="text-[15px] font-semibold leading-6">捐赠完全自愿</h2>
          <p className="mt-2 text-[13px] leading-7 text-foreground/90">
            不捐赠也能用全部功能，捐赠不会解锁额外能力，也不会影响查询结果、结论或任何页面展示。金额随意，量力而行即可。
          </p>
          <p className="mt-2 text-[13px] leading-7 text-foreground/90">
            这是唯一一个自愿付费入口：页面不卖数据，也不提供付费排名或推广位。
          </p>
        </section>

        <section className="rule py-5">
          <h2 className="text-[15px] font-semibold leading-6">支持方式</h2>
          {DONATE_LINKS.length === 0 ? (
            <div className="surface-inset mt-3 px-4 py-4">
              <p className="text-[13px] text-foreground">捐赠方式待补充</p>
              <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
                这里还没有公布收款地址或支持链接。等正式渠道确定后会在本页更新，在此之前请不要向任何自称本站的账号转账。
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-3">
              {DONATE_LINKS.map((item) => (
                <li
                  key={`${item.label}-${item.address ?? item.url ?? ''}`}
                  className="surface-inset px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-foreground">
                      {item.label}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {item.address ? (
                        <CopyAddressButton address={item.address} />
                      ) : null}
                      {item.url ? (
                        <button
                          type="button"
                          onClick={() => openExternal(item.url ?? '')}
                          className="inline-flex items-center gap-1 text-[12px] text-primary hover:underline"
                        >
                          前往支持页
                          <ExternalLink className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </div>
                  {item.address ? (
                    <p className="tnum mt-2 break-all text-[12px] text-foreground">
                      {item.address}
                    </p>
                  ) : null}
                  <p className="mt-1 text-[12px] leading-6 text-muted-foreground">
                    {item.note}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="surface-inset mt-2 px-4 py-3 text-[12px] leading-6 text-muted-foreground">
        转账前请自行核对地址与网络类型；链上转账一旦发出无法撤回。本页只提供静态信息，不发起支付、不记录订单。
      </p>
    </article>
  );
};

export default DonatePage;
