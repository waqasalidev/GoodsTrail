import { AlertCircle } from 'lucide-react';
import { Button } from './Button';

export function ErrorState({ title = 'Unable to load data', message, onRetry }) {
  return (
    <div className="p-5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <h3 className="text-sm font-semibold text-rose-800 dark:text-rose-200">{title}</h3>
          {message && <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{message}</p>}
        </div>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
