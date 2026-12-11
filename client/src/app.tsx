import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';

import AdminGuard from './components/admin/AdminGuard';
import AdminLayout from './components/admin/AdminLayout';
import Layout from './components/Layout';
import HomePage from './pages/Home/HomePage';
import NotFound from './pages/NotFound/NotFound';
import { Skeleton } from '@client/src/components/ui/skeleton';

const BillPage = lazy(() => import('@client/src/pages/Bill/BillPage'));
const EthBillPage = lazy(() => import('@client/src/pages/EthBill/EthBillPage'));
const AccountBillPage = lazy(
  () => import('@client/src/pages/Account/AccountBillPage'),
);
const AdminLoginPage = lazy(
  () => import('@client/src/pages/Admin/AdminLoginPage'),
);
const AdminStatsPage = lazy(
  () => import('@client/src/pages/Admin/AdminStatsPage'),
);
const AdminRecordsPage = lazy(
  () => import('@client/src/pages/Admin/AdminRecordsPage'),
);
const AdminPasswordPage = lazy(
  () => import('@client/src/pages/Admin/AdminPasswordPage'),
);
const AdminConfigPage = lazy(
  () => import('@client/src/pages/Admin/AdminConfigPage'),
);
const AdminAuditPage = lazy(
  () => import('@client/src/pages/Admin/AdminAuditPage'),
);
const AdminSessionsPage = lazy(
  () => import('@client/src/pages/Admin/AdminSessionsPage'),
);
const AdminApiKeysPage = lazy(
  () => import('@client/src/pages/Admin/AdminApiKeysPage'),
);
const AdminSharesPage = lazy(
  () => import('@client/src/pages/Admin/AdminSharesPage'),
);
const PrivacyPage = lazy(() => import('@client/src/pages/Legal/PrivacyPage'));
const TermsPage = lazy(() => import('@client/src/pages/Legal/TermsPage'));
const DisclaimerPage = lazy(
  () => import('@client/src/pages/Legal/DisclaimerPage'),
);
const DonatePage = lazy(() => import('@client/src/pages/Legal/DonatePage'));
const ShareBillPage = lazy(
  () => import('@client/src/pages/Share/ShareBillPage'),
);
const ExplorerHomePage = lazy(
  () => import('@client/src/pages/Explorer/ExplorerHomePage'),
);
const ExplorerBlockPage = lazy(
  () => import('@client/src/pages/Explorer/ExplorerBlockPage'),
);
const ExplorerTxPage = lazy(
  () => import('@client/src/pages/Explorer/ExplorerTxPage'),
);
const ExplorerAddressPage = lazy(
  () => import('@client/src/pages/Explorer/ExplorerAddressPage'),
);

const PageFallback = () => (
  <div className="space-y-6">
    <Skeleton className="h-4 w-24" />
    <Skeleton className="h-7 w-2/3" />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <Skeleton key={index} className="h-24 w-full" />
      ))}
    </div>
    <Skeleton className="h-64 w-full" />
  </div>
);

const page = (node: ReactNode) => (
  <Suspense fallback={<PageFallback />}>{node}</Suspense>
);

const RoutesComponent = () => {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="bill/eth/:address" element={page(<EthBillPage />)} />
        <Route path="bill/:chain/:address" element={page(<AccountBillPage />)} />
        <Route path="bill/:address" element={page(<BillPage />)} />
        <Route path="explorer" element={page(<ExplorerHomePage />)} />
        <Route
          path="explorer/block/:id"
          element={page(<ExplorerBlockPage />)}
        />
        <Route path="explorer/tx/:id" element={page(<ExplorerTxPage />)} />
        <Route
          path="explorer/address/:address"
          element={page(<ExplorerAddressPage />)}
        />
        <Route path="privacy" element={page(<PrivacyPage />)} />
        <Route path="terms" element={page(<TermsPage />)} />
        <Route path="disclaimer" element={page(<DisclaimerPage />)} />
        <Route path="donate" element={page(<DonatePage />)} />
      </Route>
      <Route path="share/:token" element={page(<ShareBillPage />)} />
      <Route path="admin/login" element={page(<AdminLoginPage />)} />
      <Route path="admin" element={<AdminGuard />}>
        <Route
          path="password"
          element={page(<AdminPasswordPage />)}
        />
        <Route element={<AdminLayout />}>
          <Route index element={page(<AdminStatsPage />)} />
          <Route
            path="records"
            element={page(<AdminRecordsPage />)}
          />
          <Route
            path="config"
            element={page(<AdminConfigPage />)}
          />
          <Route
            path="audit"
            element={page(<AdminAuditPage />)}
          />
          <Route
            path="sessions"
            element={page(<AdminSessionsPage />)}
          />
          <Route
            path="api-keys"
            element={page(<AdminApiKeysPage />)}
          />
          <Route
            path="shares"
            element={page(<AdminSharesPage />)}
          />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default RoutesComponent;
