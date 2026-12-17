export function Select({ className = '', error = false, children, ...props }) {
  return (
    <select
      className={`w-full px-3.5 py-2 text-sm rounded-lg border bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 dark:bg-slate-900 dark:text-slate-100 ${
        error
          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
          : 'border-slate-200 dark:border-slate-700'
      } ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}
