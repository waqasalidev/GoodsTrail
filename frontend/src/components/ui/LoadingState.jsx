import { Loader2 } from 'lucide-react';

export function LoadingState({ message = 'Loading data...', rows = 4 }) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
        <span>{message}</span>
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-4 bg-slate-100 dark:bg-slate-800 rounded animate-pulse w-full" />
        ))}
      </div>
    </div>
  );
}
