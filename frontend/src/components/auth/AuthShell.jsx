import { useEffect, useState } from 'react';
import { CalendarCheck, Lock, MessageSquare, ShieldCheck, Sparkles } from 'lucide-react';
import Logo from '../layout/Logo.jsx';
import { api, buildApiUrl } from '../../services/api.js';
import { cn } from '../../lib/utils.js';

const features = [
  { icon: ShieldCheck, title: 'Verified local pros', text: 'Admin-verified providers and honest reviews.' },
  { icon: Sparkles, title: 'Fixify AI assistant', text: 'Describe a problem, get the right expert.' },
  { icon: CalendarCheck, title: 'Book in minutes', text: 'Request a slot and track it in your dashboard.' },
  { icon: MessageSquare, title: 'Real-time chat', text: 'Talk to providers instantly, with smart replies.' }
];

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-linear-to-br from-brand-700 via-indigo-700 to-violet-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grid absolute inset-0 opacity-30" />
        <div className="absolute -top-24 -right-24 size-96 rounded-full bg-fuchsia-500/30 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 size-96 rounded-full bg-sky-400/20 blur-3xl" />

        <div className="relative">
          <Logo light />
        </div>

        <div className="relative max-w-md">
          <h2 className="text-4xl leading-tight font-extrabold tracking-tight">Trusted local help, one search away.</h2>
          <p className="mt-4 text-indigo-100">Plumbers, electricians, cleaners, tutors and rentals — all in one place, with AI that helps you choose.</p>

          <ul className="mt-10 grid gap-5">
            {features.map((f) => (
              <li key={f.title} className="flex gap-4">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur">
                  <f.icon className="size-5" />
                </div>
                <div>
                  <p className="font-semibold">{f.title}</p>
                  <p className="text-sm text-indigo-100/80">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative rounded-2xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Lock className="size-4 text-indigo-200" /> Your account is protected
          </div>
          <p className="mt-2 text-sm text-indigo-100">
            Passwords are hashed with bcrypt, repeated failed sign-ins lock the account for 15 minutes, and you can sign out of every device
            from your profile.
          </p>
        </div>
      </aside>

      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md animate-slide-up">
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          {subtitle ? <p className="mt-2 text-slate-500 dark:text-slate-400">{subtitle}</p> : null}
          <div className="mt-8">{children}</div>
          {footer ? <div className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</div> : null}
        </div>
      </section>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  );
}

export function GoogleButton({ label = 'Continue with Google' }) {
  const [enabled, setEnabled] = useState(null);

  useEffect(() => {
    api('/auth/providers', { token: null })
      .then((data) => setEnabled(Boolean(data.google)))
      .catch(() => setEnabled(false));
  }, []);

  if (!enabled) return null;

  return (
    <>
      <div className="my-6 flex items-center gap-3 text-xs font-medium text-slate-400">
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" /> OR <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>
      <a href={buildApiUrl('/auth/google')} className={cn('btn btn-secondary w-full py-3')}>
        <GoogleIcon /> {label}
      </a>
    </>
  );
}
