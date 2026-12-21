import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { EmployeeLayout } from '../layouts/EmployeeLayout';
import { ProtectedRoute } from './ProtectedRoute';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ForgotPasswordPage } from '../pages/auth/ForgotPasswordPage';
import { OnboardingPage } from '../pages/auth/OnboardingPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ProductsPage } from '../pages/ProductsPage';
import { ProductDetailsPage } from '../pages/ProductDetailsPage';
import { CategoriesPage } from '../pages/CategoriesPage';
import { WarehousesPage } from '../pages/WarehousesPage';
import { WarehouseDetailsPage } from '../pages/WarehouseDetailsPage';
import { SuppliersPage } from '../pages/SuppliersPage';
import { SupplierDetailsPage } from '../pages/SupplierDetailsPage';
import { CustomersPage } from '../pages/CustomersPage';
import { CustomerDetailsPage } from '../pages/CustomerDetailsPage';
import { InventoryPage } from '../pages/InventoryPage';
import { BatchesPage } from '../pages/BatchesPage';
import { BatchDetailsPage } from '../pages/BatchDetailsPage';
import { PurchaseOrdersPage } from '../pages/PurchaseOrdersPage';
import { SalesOrdersPage } from '../pages/SalesOrdersPage';
import { TransfersPage } from '../pages/TransfersPage';
import { TraceabilityPage } from '../pages/TraceabilityPage';
import { ScannerPage } from '../pages/ScannerPage';
import { RecallsPage } from '../pages/RecallsPage';
import { RecallDetailsPage } from '../pages/RecallDetailsPage';
import { NotificationsPage } from '../pages/NotificationsPage';
import { ReportsPage } from '../pages/ReportsPage';
import { TeamPage } from '../pages/TeamPage';
import { SettingsPage } from '../pages/SettingsPage';
import { EmployeeDashboardPage } from '../pages/employee/EmployeeDashboardPage';
import { EmployeeProductsPage } from '../pages/employee/EmployeeProductsPage';
import { EmployeeProductDetailsPage } from '../pages/employee/EmployeeProductDetailsPage';
import { EmployeeStockPage } from '../pages/employee/EmployeeStockPage';
import { EmployeeWarehousesPage } from '../pages/employee/EmployeeWarehousesPage';
import { EmployeeTransactionsPage } from '../pages/employee/EmployeeTransactionsPage';
import { EmployeeProfilePage } from '../pages/employee/EmployeeProfilePage';
import { StorefrontPage } from '../pages/public/StorefrontPage';
import { StorefrontProductPage } from '../pages/public/StorefrontProductPage';

const ROUTE_TITLES = [
  ['/login', 'Sign In'],
  ['/register', 'Create Workspace'],
  ['/forgot-password', 'Reset Password'],
  ['/onboarding', 'Workspace Onboarding'],
  ['/dashboard', 'Dashboard'],
  ['/products', 'Products'],
  ['/categories', 'Categories'],
  ['/warehouses', 'Warehouses'],
  ['/suppliers', 'Suppliers'],
  ['/customers', 'Customers'],
  ['/inventory', 'Inventory & Ledger'],
  ['/batches', 'Batch Tracking'],
  ['/purchase-orders', 'Purchase Orders'],
  ['/sales-orders', 'Sales Orders'],
  ['/transfers', 'Warehouse Transfers'],
  ['/traceability', 'Traceability'],
  ['/scanner', 'QR & Barcode Scanner'],
  ['/recalls', 'Recall & Quarantine'],
  ['/notifications', 'Notifications'],
  ['/reports', 'Reports & Exports'],
  ['/team', 'Team'],
  ['/settings', 'Settings'],
  ['/employee/dashboard', 'Employee Dashboard'],
  ['/employee/products', 'Employee Products'],
  ['/employee/stock', 'Employee Stock'],
  ['/employee/warehouses', 'Employee Warehouses'],
  ['/employee/transactions', 'Transactions'],
  ['/employee/profile', 'Profile'],
];

function RouteTitleSync() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname.startsWith('/store/')) return;
    const match = ROUTE_TITLES.find(([prefix]) => pathname.startsWith(prefix));
    document.title = match ? `${match[1]} | GoodsTrail` : 'GoodsTrail — Supply Chain Intelligence';
  }, [pathname]);
  return null;
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <RouteTitleSync />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/store/:organizationSlug" element={<StorefrontPage />} />
        <Route path="/store/:organizationSlug/product/:productId" element={<StorefrontProductPage />} />
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute>
              <OnboardingPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/employee"
          element={
            <ProtectedRoute allowedRoles={['EMPLOYEE']}>
              <EmployeeLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/employee/dashboard" replace />} />
          <Route path="dashboard" element={<EmployeeDashboardPage />} />
          <Route path="products" element={<EmployeeProductsPage />} />
          <Route path="products/:id" element={<EmployeeProductDetailsPage />} />
          <Route path="stock" element={<EmployeeStockPage />} />
          <Route path="warehouses" element={<EmployeeWarehousesPage />} />
          <Route path="transactions" element={<EmployeeTransactionsPage />} />
          <Route path="profile" element={<EmployeeProfilePage />} />
        </Route>

        <Route
          path="/"
          element={
            <ProtectedRoute
              allowedRoles={[
                'SUPER_ADMIN',
                'OWNER',
                'ADMIN',
                'MANAGER',
                'WAREHOUSE_MANAGER',
                'VIEWER',
              ]}
            >
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/:id" element={<ProductDetailsPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="warehouses" element={<WarehousesPage />} />
          <Route path="warehouses/:id" element={<WarehouseDetailsPage />} />
          <Route path="suppliers" element={<SuppliersPage />} />
          <Route path="suppliers/:id" element={<SupplierDetailsPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/:id" element={<CustomerDetailsPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="batches" element={<BatchesPage />} />
          <Route path="batches/:id" element={<BatchDetailsPage />} />
          <Route path="purchase-orders" element={<PurchaseOrdersPage />} />
          <Route path="sales-orders" element={<SalesOrdersPage />} />
          <Route path="transfers" element={<TransfersPage />} />
          <Route path="traceability" element={<TraceabilityPage />} />
          <Route path="scanner" element={<ScannerPage />} />
          <Route path="recalls" element={<RecallsPage />} />
          <Route path="recalls/:id" element={<RecallDetailsPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="team" element={<TeamPage />} />
          <Route path="employees" element={<TeamPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
