import { ChevronDown } from 'lucide-react';

export function Select({ className = '', error = false, children, ...props }) {
  return (
    <div className="relative w-full">
      <select
        className={`w-full h-10 appearance-none pl-3.5 pr-9 py-2 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 dark:bg-slate-900 dark:text-slate-100 dark:[color-scheme:dark] transition-colors ${
          error
            ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
            : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
        aria-hidden="true"
      />
    </div>
  );
}
