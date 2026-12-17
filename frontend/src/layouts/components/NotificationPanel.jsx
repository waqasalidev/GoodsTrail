import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../../services/api';
import { setUnreadNotifications } from '../../store/uiSlice';

export function NotificationPanel() {
  const dispatch = useDispatch();
  const unreadNotifications = useSelector((s) => s.ui.unreadNotifications);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const ref = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const toggleOpen = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      try {
        const { data } = await api.get('/notifications?limit=5');
        setItems(data.data || []);
        dispatch(setUnreadNotifications(data.meta?.unreadCount || 0));
      } catch {
        // ignore if offline
      }
    }
  };

  const handleMarkAll = async () => {
    try {
      await api.post('/notifications/read-all');
      dispatch(setUnreadNotifications(0));
      setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
    } catch {
      // ignore
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={toggleOpen}
        className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
        aria-label="Notifications"
      >
        <Bell className="w-5 h-5" />
        {unreadNotifications > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadNotifications > 9 ? '9+' : unreadNotifications}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              Notifications
            </span>
            <button
              onClick={handleMarkAll}
              className="text-xs text-teal-600 hover:underline inline-flex items-center gap-1"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Mark all read
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-400">No recent notifications.</p>
            ) : (
              items.map((n) => (
                <div key={n._id} className="p-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">{n.title}</p>
                  <p className="text-slate-500 mt-0.5 line-clamp-2">{n.message}</p>
                </div>
              ))
            )}
          </div>
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="block py-2.5 text-center text-xs font-semibold text-teal-600 border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            View all notifications
          </Link>
        </div>
      )}
    </div>
  );
}
