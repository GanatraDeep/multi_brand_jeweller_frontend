import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { Skeleton } from './components/ui';
import { SessionProvider } from './lib/session';
import { AffiliatePage } from './pages/AffiliatePage';
import { AffiliatesPage } from './pages/AffiliatesPage';
import { NotePrintPage } from './pages/NotePrintPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { AttendancePage } from './pages/AttendancePage';
import { IntegrationEditorPage } from './pages/IntegrationEditorPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { InvoicePage, InvoicePrintPage } from './pages/InvoicePage';
import { InvoicesPage } from './pages/InvoicesPage';
import { InvoiceTemplatesPage } from './pages/InvoiceTemplatesPage';
import { MailSettingsPage } from './pages/MailSettingsPage';
import { ApplyPriceRulesPage } from './pages/ApplyPriceRulesPage';
import { PricingSettingsPage } from './pages/PricingSettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { BackupPage } from './pages/BackupPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CustomersPage } from './pages/CustomersPage';
import { ImportProductsPage } from './pages/ImportProductsPage';
import { CartsPage } from './pages/CartsPage';
import { BulkUpdateProductsPage } from './pages/BulkUpdateProductsPage';
import { InventoryPage } from './pages/InventoryPage';
import { LabelsPage } from './pages/LabelsPage';
import { LoginPage } from './pages/LoginPage';
import { NewProductPage } from './pages/NewProductPage';
import { OrdersPage } from './pages/OrdersPage';
import { PayrollPage, PayslipPrintPage, PayslipsPrintPage } from './pages/PayrollPage';
import { PrivateStoresPage } from './pages/PrivateStoresPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { ReportsPage } from './pages/ReportsPage';
import { BlogPostPage } from './pages/BlogPostPage';
import { ShippingPage } from './pages/ShippingPage';
import { StorefrontStudioPage } from './pages/StorefrontStudioPage';
import { StorefrontsPage } from './pages/StorefrontsPage';
import { TeamPage } from './pages/TeamPage';

// The dashboard pulls in the charting library; load it on demand so other pages open fast.
const AccountingPage = lazy(() => import('./pages/AccountingPage').then((m) => ({ default: m.AccountingPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/print/invoice/:id"
        element={
          <SessionProvider fallback={<Navigate to="/login" replace />}>
            <InvoicePrintPage />
          </SessionProvider>
        }
      />
      {[
        { path: '/print/note/:id', page: <NotePrintPage /> },
        { path: '/print/payslip/:id', page: <PayslipPrintPage /> },
        { path: '/print/payslips/:month', page: <PayslipsPrintPage /> },
      ].map(({ path, page }) => (
        <Route
          key={path}
          path={path}
          element={<SessionProvider fallback={<Navigate to="/login" replace />}>{page}</SessionProvider>}
        />
      ))}
      <Route
        element={
          <SessionProvider fallback={<Navigate to="/login" replace />}>
            <Layout />
          </SessionProvider>
        }
      >
        <Route
          index
          element={
            <Suspense fallback={<Skeleton className="h-96 w-full" />}>
              <DashboardPage />
            </Suspense>
          }
        />
        <Route path="reports" element={<ReportsPage />} />
        <Route
          path="accounting"
          element={
            <Suspense fallback={<Skeleton className="h-96 w-full" />}>
              <AccountingPage />
            </Suspense>
          }
        />
        <Route path="orders" element={<OrdersPage />} />
        <Route path="shipping" element={<ShippingPage />} />
        <Route path="affiliates" element={<AffiliatesPage />} />
        <Route path="affiliates/:storefrontId/:id" element={<AffiliatePage />} />
        <Route path="private-stores" element={<PrivateStoresPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="carts" element={<CartsPage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/new" element={<NewProductPage />} />
        <Route path="products/import" element={<ImportProductsPage />} />
        <Route path="products/update" element={<BulkUpdateProductsPage />} />
        <Route path="products/:id" element={<ProductDetailPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="purchases" element={<PurchasesPage />} />
        <Route path="labels" element={<LabelsPage />} />
        <Route path="categories" element={<CategoriesPage />} />
        <Route path="storefronts" element={<StorefrontsPage />} />
        <Route path="storefronts/:id/studio" element={<StorefrontStudioPage />} />
        <Route path="storefronts/:id/blog/:postId" element={<BlogPostPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="approvals" element={<ApprovalsPage />} />
        <Route path="invoices" element={<InvoicesPage />} />
        <Route path="invoices/:id" element={<InvoicePage />} />
        <Route path="invoice-templates" element={<InvoiceTemplatesPage />} />
        <Route path="settings/pricing" element={<PricingSettingsPage />} />
        <Route path="settings/pricing/apply" element={<ApplyPriceRulesPage />} />
        <Route path="settings/email" element={<MailSettingsPage />} />
        <Route path="settings/backup" element={<BackupPage />} />
        <Route path="settings/integrations" element={<IntegrationsPage />} />
        <Route path="settings/integrations/:id" element={<IntegrationEditorPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="payroll" element={<PayrollPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
