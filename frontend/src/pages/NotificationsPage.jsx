import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Bell, CheckCheck } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast, setUnreadNotifications } from '../store/uiSlice';
import { Badge } from '../components/ui/Badge';

export function NotificationsPage() {
  const dispatch = useDispatch();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications?limit=50');
      setItems(data.data);
      dispatch(setUnreadNotifications(data.meta?.unreadCount || 0));
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    try {
      await api.post('/notifications/read-all');
      dispatch(setUnreadNotifications(0));
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      load();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
          <p className="text-sm text-slate-500">Real-time low stock, expiry, order, and recall alerts.</p>
        </div>
        <button
          onClick={markAllRead}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-sm font-medium rounded-lg hover:bg-slate-50"
        >
          <CheckCheck className="w-4 h-4 text-teal-600" />
          Mark all read
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-400">Loading notifications...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No notifications yet.</p>
          </div>
        ) : (
          items.map((n) => (
            <div
              key={n._id}
              onClick={() => !n.isRead && markRead(n._id)}
              className={`p-4 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                n.isRead ? 'bg-white' : 'bg-teal-50/40 hover:bg-teal-50/70'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-slate-900">{n.title}</span>
                  <Badge status={n.severity} />
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-teal-500" />}
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
              </div>
              <span className="text-xs text-slate-400 whitespace-nowrap">
                {new Date(n.createdAt).toLocaleString()}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
