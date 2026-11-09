import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation } from 'react-router';
import type { Permission } from '@fadenwerk/shared';
import { Shell } from '@/components/Shell';
import { ErrorState, SkeletonRows } from '@/components/ui';
import { useCan, useStaff } from '@/lib/staff';
import { LoginPage } from '@/pages/LoginPage';
import { ForbiddenPage, NotFoundPage } from '@/pages/StatusPages';

// Each page is its own chunk, loaded when first opened
const ChatPage = lazy(() => import('@/pages/ChatPage').then((m) => ({ default: m.ChatPage })));
const DeliveriesPage = lazy(() => import('@/pages/DeliveriesPage').then((m) => ({ default: m.DeliveriesPage })));
const ReturnPage = lazy(() => import('@/pages/ReturnsPage').then((m) => ({ default: m.ReturnPage })));
const ReturnsPage = lazy(() => import('@/pages/ReturnsPage').then((m) => ({ default: m.ReturnsPage })));
const TeamPage = lazy(() => import('@/pages/TeamPage').then((m) => ({ default: m.TeamPage })));
const AuditPage = lazy(() => import('@/pages/AuditPage').then((m) => ({ default: m.AuditPage })));
const CustomerPage = lazy(() => import('@/pages/CustomersPage').then((m) => ({ default: m.CustomerPage })));
const CustomersPage = lazy(() => import('@/pages/CustomersPage').then((m) => ({ default: m.CustomersPage })));
const InventoryPage = lazy(() => import('@/pages/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const OrderPage = lazy(() => import('@/pages/OrderPage').then((m) => ({ default: m.OrderPage })));
const OrdersPage = lazy(() => import('@/pages/OrdersPage').then((m) => ({ default: m.OrdersPage })));
const OverviewPage = lazy(() => import('@/pages/OverviewPage').then((m) => ({ default: m.OverviewPage })));
const PackingSlipPage = lazy(() => import('@/pages/PackingSlipPage').then((m) => ({ default: m.PackingSlipPage })));
/** Signed-in staff only; everyone else goes to the sign-in page and comes back afterwards. */
function RequireStaff() {
  const { data, isPending, isError, error } = useStaff();
  const location = useLocation();
  if (isPending) return <SkeletonRows rows={6} height={60} />;
  if (isError) return <ErrorState error={error} />;
  if (!data) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

/** Hides pages a role can't use (the API refuses them anyway). */
function Allow({ permission, children }: { permission: Permission; children: ReactNode }) {
  const can = useCan();
  return can(permission) ? <>{children}</> : <ForbiddenPage />;
}

/** Warehouse staff have no overview: start them on the orders list. */
function Home() {
  const can = useCan();
  return can('overview.view') ? <OverviewPage /> : <Navigate to="/orders" replace />;
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireStaff />,
    children: [
      { path: '/orders/:number/packing-slip', element: <Allow permission="orders.view"><Suspense fallback={<SkeletonRows />}><PackingSlipPage /></Suspense></Allow> },
      {
        element: <Shell />,
        children: [
          { index: true, element: <Home /> },
          { path: 'orders', element: <Allow permission="orders.view"><OrdersPage /></Allow> },
          { path: 'orders/:number', element: <Allow permission="orders.view"><OrderPage /></Allow> },
          { path: 'deliveries', element: <Allow permission="deliveries.view"><DeliveriesPage /></Allow> },
          { path: 'returns', element: <Allow permission="returns.view"><ReturnsPage /></Allow> },
          { path: 'returns/:rma', element: <Allow permission="returns.view"><ReturnPage /></Allow> },
          { path: 'chat', element: <Allow permission="chat.view"><ChatPage /></Allow> },
          { path: 'chat/:id', element: <Allow permission="chat.view"><ChatPage /></Allow> },
          { path: 'inventory', element: <Allow permission="inventory.view"><InventoryPage /></Allow> },
          { path: 'customers', element: <Allow permission="customers.view"><CustomersPage /></Allow> },
          { path: 'customers/:id', element: <Allow permission="customers.view"><CustomerPage /></Allow> },
          { path: 'team', element: <Allow permission="team.view"><TeamPage /></Allow> },
          { path: 'audit', element: <Allow permission="audit.view"><AuditPage /></Allow> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
