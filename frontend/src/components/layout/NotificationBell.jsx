import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarCheck, CheckCheck, Info, MessageSquare, Trash2 } from 'lucide-react';
import { api } from '../../services/api.js';
import { getSocket } from '../../services/socket.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { cn, timeAgo } from '../../lib/utils.js';
import { Spinner } from '../ui/index.jsx';

const TYPE_ICON = { message: MessageSquare, booking: CalendarCheck, system: Info };

function normalizeLink(item) {
  const link = item.link || '';
  // Older notifications used query-string tabs.
  const tab = link.match(/^\/dashboard\?tab=(\w+)/)?.[1];
  if (tab) return `/dashboard/${tab === 'overview' ? '' : tab}`;
  if (!link && item.type === 'message' && item.sender?._id) return `/chat/${item.sender._id}`;
  if (!link && item.type === 'booking') return '/dashboard/bookings';
  return link;
}

export default function NotificationBell() {
  const navigate = useNavigate();
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      setLoading(true);
      const response = await api('/notifications');
      setItems(response?.data?.notifications || []);
      setUnread(Number(response?.data?.unreadCount || 0));
    } catch {
      /* non-blocking */
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const socket = getSocket(token);
    if (!socket) return undefined;
    socket.on('notification:new', load);
    return () => socket.off('notification:new', load);
  }, [token, load]);

  useEffect(() => {
    if (!open) return undefined;
    const onMouseDown = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [open]);

  async function openItem(item) {
    if (!item.isRead) {
      setItems((list) => list.map((n) => (n._id === item._id ? { ...n, isRead: true } : n)));
      setUnread((c) => Math.max(0, c - 1));
      api(`/notifications/${item._id}/read`, { method: 'PATCH' }).catch(() => {});
    }
    const link = normalizeLink(item);
    if (link) {
      setOpen(false);
      navigate(link);
    }
  }

  async function remove(item) {
    setItems((list) => list.filter((n) => n._id !== item._id));
    if (!item.isRead) setUnread((c) => Math.max(0, c - 1));
    api(`/notifications/${item._id}`, { method: 'DELETE' }).catch(() => {});
  }

  async function markAll() {
    setItems((list) => list.map((n) => ({ ...n, isRead: true })));
    setUnread(0);
    api('/notifications/read-all', { method: 'PATCH' }).catch(() => {});
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        className="btn btn-ghost btn-icon relative"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}
      >
        <Bell className="size-5" />
        {unread ? (
          <span className="absolute top-1 right-1 grid min-w-4.5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] leading-4.5 font-bold text-white ring-2 ring-white dark:ring-slate-950">
            {unread > 9 ? '9+' : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-2 w-[min(92vw,380px)] animate-slide-up overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <p className="font-semibold">Notifications</p>
            {unread ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={markAll}>
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            ) : null}
          </div>

          <div className="scrollbar-thin max-h-[420px] overflow-y-auto">
            {loading && !items.length ? (
              <div className="grid place-items-center py-10">
                <Spinner className="size-5 text-brand-600" />
              </div>
            ) : null}

            {!loading && !items.length ? (
              <div className="px-6 py-10 text-center">
                <Bell className="mx-auto size-8 text-slate-300 dark:text-slate-600" />
                <p className="mt-2 text-sm font-medium">You're all caught up</p>
                <p className="text-xs text-slate-500">Booking updates and messages will show up here.</p>
              </div>
            ) : null}

            <ul>
              {items.slice(0, 15).map((item) => {
                const Icon = TYPE_ICON[item.type] || Info;
                return (
                  <li key={item._id} className={cn('group flex gap-3 border-b border-slate-50 px-4 py-3 transition last:border-0 hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-slate-800/50', !item.isRead && 'bg-brand-50/50 dark:bg-brand-500/5')}>
                    <div className={cn('mt-0.5 grid size-8 shrink-0 place-items-center rounded-full', item.isRead ? 'bg-slate-100 text-slate-500 dark:bg-slate-800' : 'bg-brand-100 text-brand-600 dark:bg-brand-500/20 dark:text-brand-300')}>
                      <Icon className="size-4" />
                    </div>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => openItem(item)}>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                      <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{item.message}</p>
                      <p className="mt-1 text-xs text-slate-400">{timeAgo(item.createdAt)}</p>
                    </button>
                    <button
                      type="button"
                      className="h-fit rounded-lg p-1.5 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-slate-200 hover:text-rose-600 focus:opacity-100 dark:hover:bg-slate-700"
                      onClick={() => remove(item)}
                      aria-label="Delete notification"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
