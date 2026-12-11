import type { ReactNode } from 'react';

interface ExternalLinkProps {
  href: string;
  className?: string;
  children: ReactNode;
}

/** 站外链接：新标签打开，不经过平台跳转组件，自建部署同样可用 */
const ExternalLink = ({ href, className, children }: ExternalLinkProps) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className={className}
  >
    {children}
  </a>
);

export default ExternalLink;
