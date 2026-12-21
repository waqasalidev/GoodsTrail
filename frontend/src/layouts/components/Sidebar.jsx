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
    <div className="flex flex-col h-full bg-[#0B1B31] text-slate-300 border-r border-white/10 overflow-hidden">
      <div
        className={`h-16 px-3.5 flex items-center border-b border-white/10 shrink-0 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0 flex-1 pr-1">
            <BrandLogo
              size="md"
              showText
              subtitle="Supply Chain Intelligence"
            />
          </div>
        )}
        <button
          onClick={() => dispatch(toggleSidebar())}
          className="hidden lg:inline-flex p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Toggle sidebar"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          onClick={() => dispatch(setMobileSidebarOpen(false))}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 py-3 px-2.5 space-y-4 overflow-y-auto sidebar-scroll">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400/80">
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
                      `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        isActive
                          ? 'bg-gradient-to-r from-[#079FAD] to-[#16B8B0] text-white shadow-sm'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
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

      <div className="p-3 border-t border-white/10 shrink-0 space-y-2.5">
        {!collapsed && (
          <div className="rounded-xl bg-white/5 border border-white/10 p-2.5">
            <p className="text-[11px] font-semibold text-teal-300">Track · Manage · Grow</p>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">
              Smarter supply chain for {user?.organization?.name || 'your business'}.
            </p>
          </div>
        )}

        {!collapsed && user && (
          <div className="flex items-center gap-2.5 px-2 py-1">
            <div className="w-8 h-8 rounded-full bg-[#079FAD] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {(user.name || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{user.name}</p>
              <p className="text-[10px] text-slate-400 capitalize truncate">
                {(user.role || 'MEMBER').toLowerCase()}
              </p>
            </div>
          </div>
        )}

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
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
