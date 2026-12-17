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
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start gap-3 bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 text-sm"
        >
          {ICONS[toast.type] || ICONS.info}
          <div className="flex-1 min-w-0">
            {toast.title && <p className="font-semibold text-slate-900">{toast.title}</p>}
            <p className="text-slate-600 text-xs mt-0.5 break-words">{toast.message}</p>
          </div>
          <button
            onClick={() => dispatch(removeToast(toast.id))}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
