import { useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { removeToast } from '../../store/uiSlice';

const ICONS = {
  success: <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />,
  warning: <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />,
  error: <XCircle className="w-5 h-5 text-rose-500 shrink-0" />,
  info: <Info className="w-5 h-5 text-teal-500 shrink-0" />,
};

export function ToastContainer() {
  const toasts = useSelector((s) => s.ui.toasts);
  const dispatch = useDispatch();

  useEffect(() => {
    if (toasts.length === 0) return;
    const latest = toasts[toasts.length - 1];
    const timer = setTimeout(() => {
      dispatch(removeToast(latest.id));
    }, 4500);
    return () => clearTimeout(timer);
  }, [toasts, dispatch]);

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-4 z-[130] flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 bg-white dark:bg-slate-900 border border-[#E5EDF5] dark:border-slate-700 rounded-xl shadow-lg p-3.5 text-sm"
        >
          {ICONS[toast.type] || ICONS.info}
          <div className="flex-1 min-w-0">
            {toast.title && <p className="font-semibold text-slate-900 dark:text-slate-100">{toast.title}</p>}
            <p className="text-slate-600 dark:text-slate-300 text-xs mt-0.5 break-words">{toast.message}</p>
          </div>
          <button
            onClick={() => dispatch(removeToast(toast.id))}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
