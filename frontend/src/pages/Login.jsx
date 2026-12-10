import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Mail } from 'lucide-react';
import { toast } from 'sonner';
import AuthShell, { GoogleButton } from '../components/auth/AuthShell.jsx';
import { PasswordInput } from '../components/auth/PasswordField.jsx';
import { Spinner } from '../components/ui/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { cn } from '../lib/utils.js';

const OAUTH_ERRORS = {
  google: 'Google sign-in failed. Please try again.',
  'google-not-configured': 'Google sign-in is not available right now.',
  suspended: 'This account has been suspended. Contact support.'
};

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'user@fixify.local', password: 'User@1234' },
  { label: 'Provider', email: 'provider@fixify.local', password: 'Provider@1234' }
];

export default function Login() {
  const { login } = useAuth();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const code = params.get('error');
    if (code) setError(OAUTH_ERRORS[code] || 'Sign-in failed. Please try again.');
  }, [params]);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user?.name?.split(' ')[0] || 'there'}!`);
      // <GuestOnly> redirects to the page the user originally wanted.
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to book services, chat with providers and manage your listings."
      footer={
        <>
          New to Fixify+?{' '}
          <Link to="/register" className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400">
            Create an account
          </Link>
        </>
      }
    >
      {error ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {error}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <input
              id="email"
              type="email"
              className="input pl-10"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoFocus
              required
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="text-sm font-medium text-slate-700 dark:text-slate-300">Password</label>
            <Link to="/forgot-password" className="text-sm font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400">
              Forgot password?
            </Link>
          </div>
          <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>

        <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading || !email || !password}>
          {loading ? <Spinner /> : null}
          {loading ? 'Signing in…' : 'Sign in'}
          {!loading ? <ArrowRight className="size-4" /> : null}
        </button>
      </form>

      <GoogleButton />

      {import.meta.env.VITE_SHOW_DEMO_LOGIN === 'true' ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 p-4 dark:border-slate-700">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Try a demo account</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.label}
                type="button"
                className={cn('btn btn-secondary btn-sm')}
                onClick={() => {
                  setEmail(account.email);
                  setPassword(account.password);
                }}
              >
                {account.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </AuthShell>
  );
}
