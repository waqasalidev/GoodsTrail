import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Trash2, ExternalLink } from 'lucide-react';
import { api, getErrorMessage } from '../services/api';
import { addToast, setUnreadNotifications } from '../store/uiSlice';
import { Badge, Button, LoadingState, EmptyState } from '../components/ui';
import { PageHeader } from '../layouts/components/PageHeader';

const resolveResourceLink = (n) => {
  const type = n.resourceType || n.entityType;
  const id = n.resourceId || n.entityId;
  if (!type || !id) return null;
  if (type === 'Product') return `/products/${id}`;
  if (type === 'Batch') return `/batches/${id}`;
  if (type === 'Recall') return `/recalls/${id}`;
  if (type === 'PurchaseOrder') return '/purchase-orders';
  if (type === 'SalesOrder') return '/sales-orders';
  if (type === 'Transfer') return '/transfers';
  return null;
};

export function NotificationsPage() {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['notifications', { unreadOnly }],
    queryFn: async () => {
      const res = await api.get('/notifications', {
        params: { limit: 50, ...(unreadOnly ? { unreadOnly: 'true' } : {}) },
      });
      dispatch(setUnreadNotifications(res.data?.meta?.unreadCount || 0));
      return res.data.data || [];
    },
  });

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      dispatch(setUnreadNotifications(0));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const deleteItem = async (id) => {
    try {
      await api.delete(`/notifications/${id}`);
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getErrorMessage(err) }));
    }
  };

  const items = data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications Center"
        subtitle="Real-time low stock, expiry, order, transfer, and recall alerts."
        actions={
          <>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer mr-2">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="rounded border-slate-300 text-teal-600"
              />
              Unread only
            </label>
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="w-4 h-4 text-teal-600" />
              Mark all read
            </Button>
          </>
        }
      />

      {isLoading ? (
        <LoadingState message="Loading notifications..." rows={4} />
      ) : items.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
          <EmptyState icon={Bell} title="No notifications" description="Real-time alerts for your organization will appear here." />
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((n) => {
            const link = resolveResourceLink(n);
            return (
              <div
                key={n._id}
                className={`p-4 flex items-start justify-between gap-4 transition-colors ${
                  n.isRead ? '' : 'bg-teal-50/40 dark:bg-teal-950/20'
                }`}
              >
                <div
                  className="flex-1 cursor-pointer"
                  onClick={() => !n.isRead && markRead(n._id)}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900 dark:text-slate-100">{n.title}</span>
                    <Badge status={n.severity} />
                    {!n.isRead && <span className="w-2 h-2 rounded-full bg-teal-500" />}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.message}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                  {link && (
                    <Link to={link} className="p-1.5 text-slate-400 hover:text-teal-600" title="View resource">
                      <ExternalLink className="w-4 h-4" />
                    </Link>
                  )}
                  <button
                    onClick={() => deleteItem(n._id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                    title="Delete notification"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
