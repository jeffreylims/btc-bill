import { AlertTriangle, RotateCw } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { useChainConfigs } from '@client/src/hooks/useChainConfigs';

import HomeContent from './HomeContent';
import HomePageSkeleton from './HomePageSkeleton';

interface HomeConfigErrorProps {
  onRetry: () => void;
}

const HomeConfigError = ({ onRetry }: HomeConfigErrorProps) => (
  <div className="mx-auto flex min-h-[52vh] max-w-md flex-col items-center justify-center text-center">
    <div className="flex size-14 items-center justify-center rounded-[18px] bg-destructive/8 text-destructive">
      <AlertTriangle className="size-6" />
    </div>
    <h1 className="mt-5 text-[20px] font-semibold">
      链配置暂时没有加载下来
    </h1>
    <p className="mt-2.5 text-sm leading-6 text-muted-foreground">
      请稍后重试，页面会自动重新读取链配置。
    </p>
    <Button type="button" className="mt-6" onClick={onRetry}>
      <RotateCw className="size-4" />
      重试
    </Button>
  </div>
);

const HomePage = () => {
  const { data, isLoading, refetch } = useChainConfigs();

  if (isLoading) {
    return <HomePageSkeleton />;
  }

  if (!data || data.chains.length === 0) {
    return <HomeConfigError onRetry={() => void refetch()} />;
  }

  return <HomeContent chains={data.chains} />;
};

export default HomePage;
