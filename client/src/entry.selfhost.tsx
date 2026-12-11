import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from 'react-error-boundary';

import RoutesComponent from './app.tsx';
import './index.selfhost.css';
import { Toaster } from '@client/src/components/ui/sonner';
import { Button } from '@client/src/components/ui/button';

// 自建部署挂在站点根路径；反向代理到子路径时用 VITE_BASE_PATH 覆盖
const BASENAME = (import.meta.env.VITE_BASE_PATH ?? '/').trim() || '/';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false },
  },
});

function AppErrorFallback({
  error,
  resetErrorBoundary,
}: {
  error: Error;
  resetErrorBoundary: () => void;
}): React.ReactElement {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="sheet w-full max-w-md p-6 text-center">
        <p className="font-display text-[19px] leading-[1.35]">
          页面暂时没能加载出来
        </p>
        <p className="mt-2 break-words text-[13px] text-muted-foreground">
          {error.message || '发生未知错误，可以刷新页面再试一次。'}
        </p>
        <Button className="mt-5" onClick={resetErrorBoundary}>
          重试
        </Button>
      </div>
    </div>
  );
}

const MainApp = () => (
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter basename={BASENAME}>
        <ErrorBoundary
          fallbackRender={({ error, resetErrorBoundary }) => (
            <AppErrorFallback
              error={error as Error}
              resetErrorBoundary={resetErrorBoundary}
            />
          )}
        >
          <RoutesComponent />
          {createPortal(<Toaster />, document.body)}
        </ErrorBoundary>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);

createRoot(document.getElementById('root')!).render(<MainApp />);
