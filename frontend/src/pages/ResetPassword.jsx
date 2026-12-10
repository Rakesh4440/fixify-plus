import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import AuthShell from '../components/auth/AuthShell.jsx';
import { PasswordInput, PasswordStrength } from '../components/auth/PasswordField.jsx';
import { Spinner } from '../components/ui/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { passwordStrength } from '../lib/utils.js';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const { applySession } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const valid = passwordStrength(password).valid && password === confirm;

  async function onSubmit(e) {
    e.preventDefault();
    if (!valid) return;
    setError('');
    setLoading(true);
    try {
      const data = await api('/auth/reset-password', { method: 'POST', body: { token, password }, token: null });
      applySession(data);
      toast.success('Password updated — you are now signed in.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <AuthShell title="Invalid reset link" subtitle="This link is missing its security token.">
        <Link to="/forgot-password" className="btn btn-primary w-full">Request a new link</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" subtitle="For your security, all other devices will be signed out.">
      {error ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>
            {error} <Link to="/forgot-password" className="font-semibold underline">Request a new link</Link>
          </span>
        </div>
      ) : null}
      <form onSubmit={onSubmit} className="space-y-5">
        <div>
          <label htmlFor="password" className="label">New password</label>
          <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" autoFocus />
          <PasswordStrength password={password} />
        </div>
        <div>
          <label htmlFor="confirm" className="label">Confirm new password</label>
          <PasswordInput id="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" error={confirm && confirm !== password} />
          {confirm && confirm !== password ? <p className="field-error">Passwords do not match</p> : null}
        </div>
        <button type="submit" className="btn btn-primary btn-lg w-full" disabled={!valid || loading}>
          {loading ? <Spinner /> : null} Update password
        </button>
      </form>
    </AuthShell>
  );
}
