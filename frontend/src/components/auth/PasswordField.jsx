import { useState } from 'react';
import { Check, Eye, EyeOff, Lock, X } from 'lucide-react';
import { cn, passwordStrength } from '../../lib/utils.js';

export function PasswordInput({ id, value, onChange, placeholder = '••••••••', autoComplete = 'current-password', error, ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={cn('input pr-11 pl-10', error && 'input-error')}
        aria-invalid={Boolean(error)}
        {...rest}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

const barColors = ['bg-rose-500', 'bg-rose-500', 'bg-amber-500', 'bg-emerald-500', 'bg-emerald-600'];

export function PasswordStrength({ password }) {
  if (!password) return null;
  const { score, label, checks } = passwordStrength(password);
  const rules = [
    { ok: checks.length, text: 'At least 8 characters' },
    { ok: checks.letter, text: 'Contains a letter' },
    { ok: checks.number, text: 'Contains a number' },
    { ok: checks.mixed || checks.symbol, text: 'Upper & lower case or a symbol (recommended)' }
  ];

  return (
    <div className="mt-2.5 space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 gap-1">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={cn('h-1.5 flex-1 rounded-full transition-colors', i < score ? barColors[score] : 'bg-slate-200 dark:bg-slate-800')} />
          ))}
        </div>
        <span className="w-16 text-right text-xs font-semibold text-slate-500">{label}</span>
      </div>
      <ul className="grid gap-1 sm:grid-cols-2">
        {rules.map((rule) => (
          <li key={rule.text} className={cn('flex items-center gap-1.5 text-xs', rule.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400')}>
            {rule.ok ? <Check className="size-3.5" /> : <X className="size-3.5" />} {rule.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
