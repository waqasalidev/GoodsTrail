import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export function Breadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);

  return (
    <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-sm">
      <Link
        to="/dashboard"
        className="font-semibold text-slate-800 dark:text-slate-100 hover:text-teal-600 transition-colors"
      >
        GoodsTrail
      </Link>
      {segments.map((seg, idx) => {
        const path = '/' + segments.slice(0, idx + 1).join('/');
        const isLast = idx === segments.length - 1;
        return (
          <span key={path} className="flex items-center gap-1.5">
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            {isLast ? (
              <span className="capitalize font-medium text-slate-600 dark:text-slate-300">
                {seg.replace('-', ' ')}
              </span>
            ) : (
              <Link
                to={path}
                className="capitalize text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              >
                {seg.replace('-', ' ')}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
