import { Link } from 'react-router-dom';
import { Settings, Users, LogOut, ChevronDown } from 'lucide-react';
import { Dropdown } from '../../components/ui/Dropdown';

export function UserProfileMenu({ user, onLogout }) {
  return (
    <Dropdown
      trigger={
        <div className="flex items-center gap-2 pl-1.5 sm:pl-3 border-l border-slate-200 dark:border-slate-700 hover:opacity-80">
          <div className="w-8 h-8 rounded-full bg-navy-900 dark:bg-teal-600 text-white text-xs font-semibold flex items-center justify-center">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
          <div className="hidden sm:block text-left">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
              {user?.name || 'User'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
              {user?.role || 'MEMBER'}
            </p>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
        </div>
      }
    >
      <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
          {user?.email}
        </p>
        <p className="text-[11px] text-teal-600 truncate">
          {user?.organization?.name || 'Organization'}
        </p>
      </div>
      <Link
        to="/employees"
        className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
      >
        <Users className="w-3.5 h-3.5" />
        Team &amp; Roles
      </Link>
      <Link
        to="/settings"
        className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
      >
        <Settings className="w-3.5 h-3.5" />
        Organization Settings
      </Link>
      <button
        onClick={onLogout}
        className="w-full flex items-center gap-2 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-left"
      >
        <LogOut className="w-3.5 h-3.5" />
        Sign out
      </button>
    </Dropdown>
  );
}
