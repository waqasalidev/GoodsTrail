export function FilterBar({ children, className = '' }) {
  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center gap-3 ${className}`}
    >
      {children}
    </div>
  );
}
