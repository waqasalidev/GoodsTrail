export function Input({ className = '', error = false, ...props }) {
  return (
    <input
      className={`w-full h-10 px-3.5 py-2 text-sm rounded-lg border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 transition-colors ${
        error
          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
      } ${className}`}
      {...props}
    />
  );
}
