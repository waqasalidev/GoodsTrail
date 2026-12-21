import { NavLink } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Package,
  Warehouse,
  Truck,
  Users,
  Boxes,
  Layers,
  Tag,
  ClipboardList,
  ShoppingCart,
  ArrowLeftRight,
  GitBranch,
  QrCode,
  AlertTriangle,
  BarChart3,
  ShieldCheck,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from 'lucide-react';
import { setMobileSidebarOpen, toggleSidebar } from '../../store/uiSlice';

import { BrandLogo } from '../../components/ui/BrandLogo';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Catalog & Network',
    items: [
      { to: '/products', label: 'Products', icon: Package },
      { to: '/categories', label: 'Categories', icon: Tag },
      { to: '/warehouses', label: 'Warehouses', icon: Warehouse },
      { to: '/suppliers', label: 'Suppliers', icon: Truck },
      { to: '/customers', label: 'Customers', icon: Users },
    ],
  },
  {
    label: 'Inventory & Lots',
    items: [
      { to: '/inventory', label: 'Inventory & Ledger', icon: Boxes },
      { to: '/batches', label: 'Batch Tracking', icon: Layers },
    ],
  },
  {
    label: 'Orders & Logistics',
    items: [
      { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
      { to: '/sales-orders', label: 'Sales Orders', icon: ShoppingCart },
      { to: '/transfers', label: 'Transfers', icon: ArrowLeftRight },
    ],
  },
  {
    label: 'Traceability & Risk',
    items: [
      { to: '/traceability', label: 'Traceability', icon: GitBranch },
      { to: '/scanner', label: 'QR & Barcode Scan', icon: QrCode },
      { to: '/recalls', label: 'Recalls', icon: AlertTriangle },
    ],
  },
  {
    label: 'Administration',
    items: [
      { to: '/employees', label: 'Employees', icon: ShieldCheck },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

function SidebarContent({ collapsed, user, onLogout, onNavigate }) {
  const dispatch = useDispatch();

  return (
    <div className="flex flex-col h-full bg-navy-950 text-slate-300 border-r border-navy-800 overflow-hidden">
      <div
        className={`h-16 px-3.5 flex items-center border-b border-navy-800 shrink-0 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <div className="flex items-center gap-2.5 overflow-hidden">
            <BrandLogo
              size="md"
              showText
              subtitle={user?.organization?.name || 'Enterprise'}
            />
          </div>
        )}
        <button
          onClick={() => dispatch(toggleSidebar())}
          className="hidden lg:inline-flex p-2 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 transition-colors"
          aria-label="Toggle sidebar"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          onClick={() => dispatch(setMobileSidebarOpen(false))}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800 transition-colors"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 py-4 px-2.5 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-teal-600/20 text-teal-400 border border-teal-500/30'
                          : 'text-slate-300 hover:bg-navy-900 hover:text-white'
                      }`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3 border-t border-navy-800 shrink-0">
        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );
}

export function Sidebar({ user, onLogout }) {
  const dispatch = useDispatch();
  const { sidebarOpen, mobileSidebarOpen } = useSelector((s) => s.ui);

  return (
    <>
      {/* Desktop Sidebar — smooth left-to-right width collapse */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-300 ease-in-out ${
          sidebarOpen ? 'w-64' : 'w-[72px]'
        }`}
      >
        <div className="sticky top-0 h-screen">
          <SidebarContent collapsed={!sidebarOpen} user={user} onLogout={onLogout} />
        </div>
      </aside>

      {/* Mobile Drawer Sidebar — smooth left-to-right slide */}
      <div
        className={`fixed inset-0 z-50 lg:hidden flex transition-opacity duration-300 ${
          mobileSidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileSidebarOpen}
      >
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => dispatch(setMobileSidebarOpen(false))}
        />
        <div
          className={`relative z-10 w-64 h-full transform transition-transform duration-300 ease-in-out ${
            mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <SidebarContent
            collapsed={false}
            user={user}
            onLogout={onLogout}
            onNavigate={() => dispatch(setMobileSidebarOpen(false))}
          />
        </div>
      </div>
    </>
  );
}
