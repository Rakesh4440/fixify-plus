import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils.js';

export default function Logo({ className, light = false }) {
  return (
    <Link to="/" className={cn('flex items-center gap-2.5', className)} aria-label="Fixify+ home">
      <img src="/favicon.svg" alt="" className="size-9 rounded-xl shadow-sm shadow-brand-600/30" />
      <span className={cn('text-lg font-extrabold tracking-tight', light ? 'text-white' : 'text-slate-900 dark:text-white')}>
        Fixify<span className="text-brand-500">+</span>
      </span>
    </Link>
  );
}
