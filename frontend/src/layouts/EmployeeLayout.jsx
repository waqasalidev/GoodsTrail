import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  PackageSearch,
  ArrowLeftRight,
  Warehouse,
  History,
  UserCircle,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import { logoutState } from '../store/authSlice';
import { ToastContainer } from '../components/ui/ToastContainer';

const EMPLOYEE_NAV = [
  { to: '/employee/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/employee/products', label: 'Product Lookup', icon: PackageSearch },
  { to: '/employee/stock', label: 'Receive / Issue Stock', icon: ArrowLeftRight },
  { to: '/employee/warehouses', label: 'Warehouses', icon: Warehouse },
  { to: '/employee/transactions', label: 'Transaction History', icon: History },
  { to: '/employee/profile', label: 'My Profile', icon: UserCircle },
];

export function EmployeeLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, accessToken } = useSelector((s) => s.auth);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (accessToken) {
      connectSocket(accessToken, user?.organizationId, queryClient);
    }
    return () => disconnectSocket();
  }, [accessToken, user?.organizationId, queryClient]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore logout error
    } finally {
      disconnectSocket();
      dispatch(logoutState());
      navigate('/login');
    }
  };

  const navContent = (
    <div className="flex flex-col h-full bg-navy-950 text-slate-300 border-r border-navy-800">
      <div className="h-16 px-4 flex items-center justify-between border-b border-navy-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-teal-500 flex items-center justify-center text-navy-950 font-bold text-sm shrink-0">
            TF
          </div>
          <div className="truncate">
            <span className="text-white font-semibold text-sm">TraceFlow Staff</span>
            <p className="text-[10px] text-teal-400 uppercase tracking-wider truncate">
              {user?.organization?.name || 'Employee Portal'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {EMPLOYEE_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-500/15 text-teal-300 border border-teal-500/30'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-navy-800">
        <div className="px-3 py-2 mb-2 rounded-lg bg-navy-900 text-xs">
          <p className="font-semibold text-white truncate">{user?.name}</p>
          <p className="text-slate-400 truncate">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-rose-300 hover:bg-rose-500/10"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside className="hidden lg:block w-64 shrink-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 h-full">{navContent}</div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-semibold text-sm text-slate-900">Employee Inventory Portal</span>
          <div className="w-8" />
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
      <ToastContainer />
    </div>
  );
}
