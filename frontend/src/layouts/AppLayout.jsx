import { useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  LayoutDashboard,
  Package,
  Warehouse,
  Truck,
  Users,
  Boxes,
  Layers,
  ClipboardList,
  ShoppingCart,
  ArrowLeftRight,
  GitBranch,
  AlertTriangle,
  Bell,
  BarChart3,
  ShieldCheck,
  Settings,
  LogOut,
  Menu,
} from 'lucide-react';
import { api } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import { logoutState } from '../store/authSlice';
import { setUnreadNotifications, toggleSidebar } from '../store/uiSlice';
import { ToastContainer } from '../components/ui/ToastContainer';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/warehouses', label: 'Warehouses', icon: Warehouse },
  { to: '/inventory', label: 'Inventory & Ledger', icon: Boxes },
  { to: '/batches', label: 'Batches', icon: Layers },
  { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList },
  { to: '/sales-orders', label: 'Sales Orders', icon: ShoppingCart },
  { to: '/transfers', label: 'Stock Transfers', icon: ArrowLeftRight },
  { to: '/traceability', label: 'Traceability', icon: GitBranch },
  { to: '/recalls', label: 'Recalls', icon: AlertTriangle },
  { to: '/suppliers', label: 'Suppliers', icon: Truck },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/team', label: 'Team & Roles', icon: ShieldCheck },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, accessToken } = useSelector((s) => s.auth);
  const { unreadNotifications, sidebarOpen } = useSelector((s) => s.ui);

  useEffect(() => {
    if (accessToken) {
      connectSocket(accessToken);
      api
        .get('/notifications?limit=1&unreadOnly=true')
        .then((res) => {
          dispatch(setUnreadNotifications(res.data?.meta?.unreadCount || 0));
        })
        .catch(() => {});
    }
    return () => disconnectSocket();
  }, [accessToken, dispatch]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network errors during logout
    } finally {
      disconnectSocket();
      dispatch(logoutState());
      navigate('/login');
    }
  };

  const segments = location.pathname.split('/').filter(Boolean);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'w-64' : 'w-20'
        } bg-navy-950 text-slate-300 flex flex-col shrink-0 transition-all duration-200 border-r border-navy-800`}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-navy-800">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center text-navy-950 font-bold text-sm shrink-0">
              TF
            </div>
            {sidebarOpen && (
              <div className="truncate">
                <span className="text-white font-semibold tracking-tight text-base">TraceFlow</span>
                <p className="text-[10px] text-teal-400 uppercase tracking-wider truncate">
                  {user?.organization?.name || 'Enterprise'}
                </p>
              </div>
            )}
          </div>
          <button
            onClick={() => dispatch(toggleSidebar())}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-navy-800"
            aria-label="Toggle sidebar"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 py-4 px-2.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-teal-600/20 text-teal-400 border border-teal-500/30'
                      : 'text-slate-300 hover:bg-navy-900 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {sidebarOpen && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-navy-800">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {sidebarOpen && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <span className="font-medium text-slate-800">TraceFlow</span>
            {segments.map((seg, i) => (
              <span key={i} className="flex items-center gap-2">
                <span>/</span>
                <span className="capitalize text-slate-600">{seg.replace('-', ' ')}</span>
              </span>
            ))}
          </div>

          <div className="flex items-center gap-4">
            <NavLink
              to="/notifications"
              className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </NavLink>

            <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
              <div className="w-8 h-8 rounded-full bg-navy-900 text-white text-xs font-semibold flex items-center justify-center">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold text-slate-800 leading-tight">{user?.name}</p>
                <p className="text-[11px] text-slate-500 leading-tight">{user?.role}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <ToastContainer />
    </div>
  );
}
