import { useEffect } from 'react';
import { LoaderCircle, Star, X } from 'lucide-react';
import { cn, imageUrl, initials } from '../../lib/utils.js';

export function Spinner({ className = 'size-4' }) {
  return <LoaderCircle className={cn('animate-spin', className)} aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-slate-500">
      <Spinner className="size-7 text-brand-600" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-slate-700', className)}>
      {Icon ? (
        <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
          <Icon className="size-6" />
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
      {description ? <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

const avatarSizes = { xs: 'size-6 text-[10px]', sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-14 text-lg', xl: 'size-20 text-2xl' };

export function Avatar({ name, src, size = 'md', className }) {
  const url = imageUrl(src);
  return url ? (
    <img src={url} alt={name || 'avatar'} className={cn('shrink-0 rounded-full object-cover ring-2 ring-white dark:ring-slate-900', avatarSizes[size], className)} />
  ) : (
    <div
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-linear-to-br from-brand-500 to-violet-600 font-semibold text-white ring-2 ring-white dark:ring-slate-900',
        avatarSizes[size],
        className
      )}
      aria-label={name}
    >
      {initials(name)}
    </div>
  );
}

export function RatingStars({ value = 0, size = 'size-4', className }) {
  const rounded = Math.round(value * 2) / 2;
  return (
    <div className={cn('flex items-center gap-0.5', className)} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cn(size, n <= rounded ? 'fill-amber-400 text-amber-400' : n - 0.5 === rounded ? 'fill-amber-400/50 text-amber-400' : 'fill-slate-200 text-slate-200 dark:fill-slate-700 dark:text-slate-700')}
        />
      ))}
    </div>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className="rounded-md p-0.5 transition hover:scale-110"
        >
          <Star className={cn('size-7', n <= value ? 'fill-amber-400 text-amber-400' : 'fill-transparent text-slate-300 dark:text-slate-600')} />
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'max-w-md' }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade-in bg-slate-950/50 backdrop-blur-sm" onClick={onClose} />
      <div className={cn('relative w-full animate-slide-up rounded-2xl bg-white shadow-2xl dark:bg-slate-900 dark:ring-1 dark:ring-slate-800', size)}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" className="btn btn-ghost btn-icon -mr-2" onClick={onClose} aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer ? <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3 dark:border-slate-800">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirm', danger, loading, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button type="button" className={cn('btn', danger ? 'btn-danger' : 'btn-primary')} onClick={onConfirm} disabled={loading}>
            {loading ? <Spinner /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600 dark:text-slate-300">{description}</p>
    </Modal>
  );
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
    violet: 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300',
    sky: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300'
  };
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
          {hint ? <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p> : null}
        </div>
        {Icon ? (
          <div className={cn('grid size-10 place-items-center rounded-xl', tones[tone])}>
            <Icon className="size-5" />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function SegmentedControl({ options, value, onChange, className }) {
  return (
    <div className={cn('inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800', className)} role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition',
            value === option.value
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          )}
        >
          {option.icon ? <option.icon className="size-4" /> : null}
          {option.label}
        </button>
      ))}
    </div>
  );
}

const statusTones = {
  pending: 'badge-amber',
  accepted: 'badge-sky',
  completed: 'badge-green',
  rejected: 'badge-rose',
  cancelled: 'badge-slate',
  paid: 'badge-green',
  unpaid: 'badge-slate',
  refunded: 'badge-violet',
  open: 'badge-amber',
  reviewed: 'badge-green',
  dismissed: 'badge-slate'
};

export function StatusBadge({ status }) {
  return <span className={cn('badge capitalize', statusTones[status] || 'badge-slate')}>{status}</span>;
}

export function RoleBadge({ role }) {
  const map = {
    admin: ['badge-rose', 'Admin'],
    provider: ['badge-violet', 'Provider'],
    community: ['badge-violet', 'Community'],
    user: ['badge-sky', 'Customer']
  };
  const [tone, label] = map[role] || ['badge-slate', role];
  return <span className={cn('badge', tone)}>{label}</span>;
}
