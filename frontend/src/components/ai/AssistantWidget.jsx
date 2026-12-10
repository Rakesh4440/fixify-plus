import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, RotateCcw, SendHorizontal, Siren, Sparkles, Star, X } from 'lucide-react';
import { askAssistant, getAIStatus } from '../../services/ai.js';
import { cn, priceLabel } from '../../lib/utils.js';
import ListingImage from '../listings/ListingImage.jsx';

const STORAGE_KEY = 'fixify-assistant';
const STARTERS = [
  'My kitchen tap is leaking 💧',
  'Rent a bike for the weekend 🏍️',
  'Find a deep cleaning service 🧽',
  'How much does AC servicing cost? ❄️'
];

const WELCOME = {
  role: 'assistant',
  content: "Hi! I'm Fixify AI 👋 Tell me what's going on — a leak, a power issue, something to rent — and I'll suggest the right expert and show matching listings.",
  welcome: true
};

function loadHistory() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    return Array.isArray(saved) && saved.length ? saved : [WELCOME];
  } catch {
    return [WELCOME];
  }
}

function MiniListing({ listing }) {
  return (
    <Link
      to={`/listing/${listing._id}`}
      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2 transition hover:border-brand-300 hover:shadow-sm dark:border-slate-700 dark:bg-slate-800"
    >
      <ListingImage listing={listing} className="size-12 shrink-0 rounded-lg" iconClass="size-5" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{listing.title}</p>
        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
          {[listing.area, listing.city].filter(Boolean).join(', ') || listing.category} · {priceLabel(listing)}
        </p>
      </div>
      {listing.reviewCount ? (
        <span className="flex items-center gap-0.5 text-xs font-semibold">
          <Star className="size-3 fill-amber-400 text-amber-400" /> {Number(listing.avgRating).toFixed(1)}
        </span>
      ) : null}
    </Link>
  );
}

export default function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(loadHistory);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [aiEnabled, setAIEnabled] = useState(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener('assistant:open', onOpen);
    return () => window.removeEventListener('assistant:open', onOpen);
  }, []);

  useEffect(() => {
    if (open && aiEnabled === null) getAIStatus().then((s) => setAIEnabled(Boolean(s.enabled)));
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open, aiEnabled]);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  async function send(text) {
    const content = String(text || input).trim();
    if (!content || loading) return;
    setInput('');

    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setLoading(true);

    try {
      const history = next.filter((m) => !m.welcome && !m.error).map(({ role, content: c }) => ({ role, content: c.slice(0, 1000) })).slice(-10);
      const result = await askAssistant(history);
      setMessages((list) => [
        ...list,
        {
          role: 'assistant',
          content: result.reply,
          listings: result.listings || [],
          followUps: result.followUps || [],
          urgency: result.urgency
        }
      ]);
    } catch (err) {
      setMessages((list) => [...list, { role: 'assistant', content: err.message || 'Something went wrong. Please try again.', error: true }]);
    } finally {
      setLoading(false);
    }
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-full bg-linear-to-r from-violet-600 via-indigo-600 to-fuchsia-600 py-3 pr-5 pl-4 font-semibold text-white shadow-xl shadow-violet-600/30 transition hover:scale-105 hover:brightness-110',
          open && 'pointer-events-none scale-90 opacity-0'
        )}
        aria-label="Open Fixify AI assistant"
      >
        <Sparkles className="size-5" />
        <span className="hidden sm:inline">Ask Fixify AI</span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex animate-slide-up flex-col overflow-hidden bg-white sm:inset-auto sm:right-5 sm:bottom-5 sm:h-[600px] sm:max-h-[calc(100vh-6rem)] sm:w-[400px] sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-2xl dark:bg-slate-900 dark:sm:border-slate-800">
          <header className="relative flex items-center gap-3 overflow-hidden bg-linear-to-r from-violet-600 via-indigo-600 to-fuchsia-600 px-4 py-3.5 text-white">
            <div className="absolute -top-10 -right-6 size-28 rounded-full bg-white/10" />
            <div className="relative grid size-10 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
              <Bot className="size-5" />
            </div>
            <div className="relative min-w-0 flex-1">
              <p className="font-semibold">Fixify AI</p>
              <p className="flex items-center gap-1.5 text-xs text-white/80">
                <span className="size-1.5 rounded-full bg-emerald-300" />
                {aiEnabled ? 'Powered by Google Gemini' : aiEnabled === false ? 'Smart mode (AI key not configured)' : 'Online'}
              </p>
            </div>
            <button
              type="button"
              className="relative rounded-lg p-2 text-white/80 hover:bg-white/15 hover:text-white"
              onClick={() => setMessages([WELCOME])}
              aria-label="Start a new conversation"
              title="New conversation"
            >
              <RotateCcw className="size-4" />
            </button>
            <button type="button" className="relative rounded-lg p-2 text-white/80 hover:bg-white/15 hover:text-white" onClick={() => setOpen(false)} aria-label="Close assistant">
              <X className="size-5" />
            </button>
          </header>

          <div ref={scrollRef} className="scrollbar-thin flex-1 space-y-4 overflow-y-auto bg-slate-50 px-4 py-4 dark:bg-slate-950/50">
            {messages.map((message, index) => (
              <div key={index} className={cn('flex animate-fade-in', message.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[88%] space-y-2')}>
                  <div
                    className={cn(
                      'rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap',
                      message.role === 'user'
                        ? 'rounded-br-md bg-brand-600 text-white'
                        : message.error
                          ? 'rounded-bl-md bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
                          : 'rounded-bl-md bg-white text-slate-800 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-800 dark:text-slate-100 dark:ring-slate-700'
                    )}
                  >
                    {message.urgency === 'high' ? (
                      <span className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                        <Siren className="size-3.5" /> Urgent
                      </span>
                    ) : null}
                    {message.content}
                  </div>
                  {message.listings?.length ? (
                    <div className="space-y-2">
                      {message.listings.map((listing) => (
                        <MiniListing key={listing._id} listing={listing} />
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ))}

            {loading ? (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-4 py-3.5 shadow-sm ring-1 ring-slate-200/70 dark:bg-slate-800 dark:ring-slate-700">
                  {[0, 150, 300].map((delay) => (
                    <span key={delay} className="size-2 animate-bounce rounded-full bg-violet-500" style={{ animationDelay: `${delay}ms` }} />
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            {!loading ? (
              <div className="mb-2 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
                {(messages.length <= 1 ? STARTERS : lastAssistant?.followUps || []).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => send(prompt)}
                    className="shrink-0 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-medium text-violet-700 transition hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="flex items-end gap-2"
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Describe your problem…"
                maxLength={1000}
                className="input max-h-32 min-h-11 resize-none"
              />
              <button type="submit" className="btn btn-ai btn-icon size-11 shrink-0" disabled={!input.trim() || loading} aria-label="Send">
                <SendHorizontal className="size-4.5" />
              </button>
            </form>
            <p className="mt-2 text-center text-[11px] text-slate-400">AI can make mistakes. Always confirm price and availability with the provider.</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
