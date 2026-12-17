import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import type { NotificationItem, UserProfile } from '../types.ts';
import {
  AuthGateCard,
  DangerButton,
  EmptyState,
  LoadingRows,
  PageHeader,
  Panel,
  SecondaryButton,
  StatusBanner,
} from '../components/ui.tsx';

export function NotificationsView({
  user,
  onOpenAuth,
  onUnreadChanged,
}: {
  user: UserProfile | null;
  onOpenAuth: () => void;
  onUnreadChanged?: (unreadCount: number) => void;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterUnread, setFilterUnread] = useState(false);

  const syncUnread = useCallback(
    (list: NotificationItem[]) => {
      onUnreadChanged?.(list.filter((n) => !n.isRead).length);
    },
    [onUnreadChanged]
  );

  const loadNotifications = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>(
        '/api/notifications'
      );
      setItems(res.notifications);
      syncUnread(res.notifications);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load notifications.'
      );
    } finally {
      setLoading(false);
    }
  }, [user, syncUnread]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  if (!user) {
    return <AuthGateCard featureName="Notifications" onOpenAuth={onOpenAuth} />;
  }

  const markRead = async (id: number) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: 'PUT' });
      const next = items.map((n) => (n.id === id ? { ...n, isRead: true } : n));
      setItems(next);
      syncUnread(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update.');
    }
  };

  const markAllRead = async () => {
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PUT' });
      const next = items.map((n) => ({ ...n, isRead: true }));
      setItems(next);
      syncUnread(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update all.');
    }
  };

  const deleteNotification = async (id: number) => {
    try {
      await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
      const next = items.filter((n) => n.id !== id);
      setItems(next);
      syncUnread(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete.');
    }
  };

  const visible = filterUnread ? items.filter((n) => !n.isRead) : items;
  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        subtitle="Team invitations, hackathon verification updates, and account alerts stored in PostgreSQL."
        action={
          <div className="flex flex-wrap gap-2">
            <SecondaryButton
              type="button"
              onClick={() => setFilterUnread((v) => !v)}
              className="text-xs"
            >
              {filterUnread ? 'Show All' : `Unread Only (${unreadCount})`}
            </SecondaryButton>
            {unreadCount > 0 ? (
              <SecondaryButton
                type="button"
                onClick={markAllRead}
                className="text-xs"
              >
                <CheckCheck className="h-4 w-4 text-[#115E59]" />
                Mark All Read
              </SecondaryButton>
            ) : null}
          </div>
        }
      />

      <StatusBanner type="error" message={error} onDismiss={() => setError('')} />

      {loading ? (
        <LoadingRows count={4} />
      ) : visible.length === 0 ? (
        <EmptyState
          title={filterUnread ? 'No unread notifications' : 'No notifications yet'}
          description="Alerts appear here when teammates join your hackathon squad, invite you to a team, or when an admin verifies a submitted hackathon."
        />
      ) : (
        <Panel className="divide-y divide-[#E5DFD3] p-0">
          {visible.map((item) => (
            <div
              key={item.id}
              className={`flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center ${
                item.isRead ? 'bg-white' : 'bg-[#EEF6F4]/60'
              }`}
            >
              <div className="flex items-start gap-3">
                <Bell
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    item.isRead ? 'text-[#78716C]' : 'text-[#115E59]'
                  }`}
                />
                <div>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {item.title}
                    </p>
                    <span className="font-mono text-[11px] font-medium capitalize text-[#115E59]">
                      · {item.category}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[#57534E]">{item.message}</p>
                  <p className="mt-1 font-mono text-xs text-[#78716C] tabular-nums">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!item.isRead ? (
                  <SecondaryButton
                    type="button"
                    onClick={() => markRead(item.id)}
                    className="px-2.5 py-1 text-xs"
                  >
                    Mark Read
                  </SecondaryButton>
                ) : null}
                <DangerButton
                  type="button"
                  onClick={() => deleteNotification(item.id)}
                  aria-label="Delete notification"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </DangerButton>
              </div>
            </div>
          ))}
        </Panel>
      )}
    </div>
  );
}
