export function FilterBar({ children, className = '' }) {
  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center gap-2.5 [&>*]:min-w-0 ${className}`}
    >
      {children}
    </div>
  );
}
