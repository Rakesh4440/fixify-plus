import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { suggestReplies } from '../../services/ai.js';
import { Spinner } from '../ui/index.jsx';

/** "✨ Suggest replies" button + reply chips for a chat conversation. */
export default function SmartReplies({ conversationId, onPick, refreshKey }) {
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => setReplies([]), [conversationId, refreshKey]);

  async function load() {
    setLoading(true);
    try {
      const data = await suggestReplies(conversationId);
      setReplies(data.replies || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!conversationId) return null;

  return (
    <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {!replies.length ? (
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700 transition hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300"
        >
          {loading ? <Spinner className="size-3.5" /> : <Sparkles className="size-3.5" />} Suggest replies
        </button>
      ) : (
        replies.map((reply) => (
          <button
            key={reply}
            type="button"
            onClick={() => {
              onPick(reply);
              setReplies([]);
            }}
            className="shrink-0 rounded-full border border-violet-200 bg-white px-3 py-1.5 text-xs font-medium text-violet-700 transition hover:bg-violet-50 dark:border-violet-500/30 dark:bg-slate-800 dark:text-violet-300"
          >
            {reply}
          </button>
        ))
      )}
    </div>
  );
}
