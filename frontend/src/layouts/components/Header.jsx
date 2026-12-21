import { Menu } from 'lucide-react';
import { useDispatch } from 'react-redux';
import { setMobileSidebarOpen } from '../../store/uiSlice';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { Breadcrumbs } from './Breadcrumbs';
import { OrgSwitcher } from './OrgSwitcher';
import { GlobalSearch } from './GlobalSearch';
import { ThemeToggle } from './ThemeToggle';
import { NotificationPanel } from './NotificationPanel';
import { UserProfileMenu } from './UserProfileMenu';

export function Header({ user, onLogout }) {
  const dispatch = useDispatch();

  return (
    <header className="h-14 sm:h-16 bg-white dark:bg-slate-900 border-b border-[#E5EDF5] dark:border-slate-800 px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <button
          onClick={() => dispatch(setMobileSidebarOpen(true))}
          className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="lg:hidden shrink-0">
          <BrandLogo size="sm" />
        </div>
        <div className="min-w-0 max-w-[140px] sm:max-w-none">
          <OrgSwitcher />
        </div>
        <div className="hidden xl:flex min-w-0">
          <Breadcrumbs />
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <GlobalSearch />
        <ThemeToggle />
        <NotificationPanel />
        <UserProfileMenu user={user} onLogout={onLogout} />
      </div>
    </header>
  );
}
