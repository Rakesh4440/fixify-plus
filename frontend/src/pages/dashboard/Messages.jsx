import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare } from 'lucide-react';
import { DashboardHeader } from './DashboardLayout.jsx';
import ChatThread from '../../components/chat/ChatThread.jsx';
import { Avatar, EmptyState, Spinner } from '../../components/ui/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { getSocket } from '../../services/socket.js';
import { cn, timeAgo } from '../../lib/utils.js';

export default function Messages() {
  const { user, token } = useAuth();
  const [params, setParams] = useSearchParams();
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    return api('/conversations')
      .then((data) => setConversations(data.conversations || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Refresh previews / unread counts when new messages arrive.
  useEffect(() => {
    const socket = getSocket(token);
    if (!socket) return undefined;
    socket.on('message:new', load);
    return () => socket.off('message:new', load);
  }, [token, load]);

  const selectedId = useMemo(() => {
    const byId = params.get('c');
    if (byId) return byId;
    const sender = params.get('sender'); // legacy /chat/:senderId links
    if (sender) return conversations.find((c) => c.participants?.some((p) => String(p._id) === sender))?._id || null;
    return null;
  }, [params, conversations]);

  const selected = conversations.find((c) => c._id === selectedId);
  const otherOf = (c) => c.participants?.find((p) => String(p._id) !== String(user?.id));

  function select(id) {
    setParams({ c: id });
    setConversations((list) => list.map((c) => (c._id === id ? { ...c, unreadCount: 0 } : c)));
  }

  return (
    <>
      <DashboardHeader title="Messages" description="Chat in real time with customers and providers." />

      {loading ? (
        <div className="card grid h-[560px] place-items-center">
          <Spinner className="size-6 text-brand-600" />
        </div>
      ) : !conversations.length ? (
        <EmptyState icon={MessageSquare} title="No conversations yet" description="Open any listing and tap “Start chat” to message the provider." action={<Link to="/" className="btn btn-primary">Explore listings</Link>} />
      ) : (
        <div className="card grid h-[calc(100vh-14rem)] min-h-[480px] overflow-hidden md:grid-cols-[300px_minmax(0,1fr)]">
          <ul className={cn('scrollbar-thin overflow-y-auto border-r border-slate-100 dark:border-slate-800', selected && 'hidden md:block')}>
            {conversations.map((c) => {
              const other = otherOf(c);
              const active = c._id === selectedId;
              return (
                <li key={c._id}>
                  <button
                    type="button"
                    onClick={() => select(c._id)}
                    className={cn(
                      'flex w-full items-center gap-3 border-b border-slate-50 px-4 py-3.5 text-left transition dark:border-slate-800/60',
                      active ? 'bg-brand-50 dark:bg-brand-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    )}
                  >
                    <Avatar name={other?.name} src={other?.avatarUrl} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold">{other?.name || 'User'}</p>
                        <span className="shrink-0 text-[11px] text-slate-400">{timeAgo(c.lastMessageAt)}</span>
                      </div>
                      <p className="truncate text-xs font-medium text-brand-600 dark:text-brand-400">{c.listingId?.title || 'Listing'}</p>
                      <div className="flex items-center justify-between gap-2">
                        <p className={cn('truncate text-xs', c.unreadCount ? 'font-semibold text-slate-800 dark:text-slate-100' : 'text-slate-500')}>{c.lastMessage || 'No messages yet'}</p>
                        {c.unreadCount ? <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-600 text-[10px] font-bold text-white">{c.unreadCount}</span> : null}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className={cn('flex min-h-0 flex-col', !selected && 'hidden md:flex')}>
            {selected ? (
              <>
                <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                  <button type="button" className="btn btn-ghost btn-icon md:hidden" onClick={() => setParams({})} aria-label="Back to conversations">
                    <ArrowLeft className="size-4" />
                  </button>
                  <Avatar name={otherOf(selected)?.name} src={otherOf(selected)?.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{otherOf(selected)?.name}</p>
                    {selected.listingId ? (
                      <Link to={`/listing/${selected.listingId._id}`} className="truncate text-xs text-brand-600 hover:underline dark:text-brand-400">
                        {selected.listingId.title}
                      </Link>
                    ) : null}
                  </div>
                </div>
                <ChatThread key={selected._id} conversationId={selected._id} className="flex-1" />
              </>
            ) : (
              <div className="grid flex-1 place-items-center p-6 text-center">
                <div>
                  <MessageSquare className="mx-auto size-10 text-slate-300 dark:text-slate-600" />
                  <p className="mt-3 font-semibold">Select a conversation</p>
                  <p className="text-sm text-slate-500">Choose a chat from the list to start messaging.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
