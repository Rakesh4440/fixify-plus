import { useEffect, useRef, useState } from 'react';
import { MessageCircle, SendHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api.js';
import { getSocket } from '../../services/socket.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { cn } from '../../lib/utils.js';
import SmartReplies from '../ai/SmartReplies.jsx';
import { Spinner } from '../ui/index.jsx';

function formatTime(date) {
  return new Date(date).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function dayLabel(date) {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Real-time conversation view. Messages are sent through the REST API (reliable,
 * validated) and the server pushes them to both participants over Socket.io.
 */
export default function ChatThread({ conversationId, className, emptyHint = 'Say hello 👋 Ask about availability, pricing or timing.', onMessage }) {
  const { user, token } = useAuth();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const scrollRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingEmit = useRef(0);

  useEffect(() => {
    if (!conversationId) return undefined;
    let active = true;
    setLoading(true);
    api(`/conversations/${conversationId}/messages`)
      .then((data) => active && setMessages(data.messages || []))
      .catch((err) => toast.error(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [conversationId]);

  useEffect(() => {
    const socket = getSocket(token);
    if (!socket || !conversationId) return undefined;

    const onMessage = (incoming) => {
      if (String(incoming.conversationId) !== String(conversationId)) return;
      setTyping(false);
      setMessages((list) => (list.some((m) => m._id === incoming._id) ? list : [...list, incoming]));
      if (String(incoming.senderId) !== String(user?.id)) {
        // Mark as read since the thread is open.
        api(`/conversations/${conversationId}/messages`).catch(() => {});
      }
    };
    const onTyping = (payload) => {
      if (String(payload.conversationId) !== String(conversationId)) return;
      setTyping(true);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 2500);
    };

    socket.on('message:new', onMessage);
    socket.on('chat:typing', onTyping);
    return () => {
      socket.off('message:new', onMessage);
      socket.off('chat:typing', onTyping);
      clearTimeout(typingTimer.current);
    };
  }, [conversationId, token, user?.id]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  function emitTyping() {
    const now = Date.now();
    if (now - lastTypingEmit.current < 1500) return;
    lastTypingEmit.current = now;
    getSocket(token)?.emit('chat:typing', { conversationId });
  }

  async function send(e) {
    e?.preventDefault();
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    setText('');
    try {
      const data = await api(`/conversations/${conversationId}/messages`, { method: 'POST', body: { text: content } });
      setMessages((list) => (list.some((m) => m._id === data.message._id) ? list : [...list, data.message]));
      onMessage?.(data.message);
    } catch (err) {
      setText(content);
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  }

  let lastDay = '';

  return (
    <div className={cn('flex min-h-0 flex-col', className)}>
      <div ref={scrollRef} className="scrollbar-thin min-h-0 flex-1 space-y-1.5 overflow-y-auto px-4 py-4">
        {loading ? (
          <div className="grid h-full place-items-center">
            <Spinner className="size-5 text-brand-600" />
          </div>
        ) : null}

        {!loading && !messages.length ? (
          <div className="grid h-full place-items-center text-center">
            <div>
              <MessageCircle className="mx-auto size-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 max-w-60 text-sm text-slate-500">{emptyHint}</p>
            </div>
          </div>
        ) : null}

        {messages.map((message) => {
          const own = String(message.senderId) === String(user?.id);
          const day = dayLabel(message.createdAt);
          const showDay = day !== lastDay;
          lastDay = day;
          return (
            <div key={message._id}>
              {showDay ? (
                <div className="my-3 flex justify-center">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-medium text-slate-500 dark:bg-slate-800">{day}</span>
                </div>
              ) : null}
              <div className={cn('flex', own ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-xs',
                    own ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                  )}
                >
                  <p className="break-words whitespace-pre-wrap">{message.text}</p>
                  <p className={cn('mt-0.5 text-right text-[10px]', own ? 'text-white/70' : 'text-slate-400')}>{formatTime(message.createdAt)}</p>
                </div>
              </div>
            </div>
          );
        })}

        {typing ? (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-slate-100 px-3.5 py-3 dark:bg-slate-800">
              {[0, 150, 300].map((delay) => (
                <span key={delay} className="size-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${delay}ms` }} />
              ))}
            </div>
          </div>
        ) : null}
      </div>

      <div className="space-y-2 border-t border-slate-100 p-3 dark:border-slate-800">
        <SmartReplies conversationId={conversationId} refreshKey={messages.length} onPick={(reply) => setText(reply)} />
        <form onSubmit={send} className="flex gap-2">
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              emitTyping();
            }}
            placeholder="Type a message…"
            maxLength={2000}
            className="input"
            aria-label="Message"
          />
          <button type="submit" className="btn btn-primary btn-icon shrink-0" disabled={!text.trim() || sending} aria-label="Send message">
            {sending ? <Spinner /> : <SendHorizontal className="size-4.5" />}
          </button>
        </form>
      </div>
    </div>
  );
}
