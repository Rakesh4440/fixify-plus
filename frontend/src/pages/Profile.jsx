import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, KeyRound, LogOut, MonitorSmartphone, Save, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { PasswordInput, PasswordStrength } from '../components/auth/PasswordField.jsx';
import { Avatar, ConfirmDialog, RoleBadge, Spinner } from '../components/ui/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { formatDate, formatDateTime, passwordStrength, timeAgo } from '../lib/utils.js';

function Card({ icon, title, description, children }) {
  const Icon = icon;
  return (
    <section className="card p-6">
      <div className="flex items-start gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
          <Icon className="size-5" />
        </div>
        <div>
          <h2 className="font-semibold">{title}</h2>
          {description ? <p className="text-sm text-slate-500 dark:text-slate-400">{description}</p> : null}
        </div>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export default function Profile() {
  const { user, applySession, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState({ name: '', phone: '', city: '', bio: '', avatarUrl: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [savingPassword, setSavingPassword] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    if (user) {
      setProfile({
        name: user.name || '',
        phone: user.phone && user.phone !== '0000000000' ? user.phone : '',
        city: user.city || '',
        bio: user.bio || '',
        avatarUrl: user.avatarUrl || ''
      });
    }
  }, [user]);

  async function saveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const body = Object.fromEntries(Object.entries(profile).filter(([key, value]) => value !== '' || key === 'bio' || key === 'avatarUrl' || key === 'city'));
      const data = await api('/auth/me', { method: 'PATCH', body });
      applySession(data);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    setSavingPassword(true);
    try {
      const data = await api('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword }
      });
      applySession(data);
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPassword(false);
    }
  }

  async function becomeProvider() {
    setUpgrading(true);
    try {
      const data = await api('/auth/become-provider', { method: 'POST' });
      applySession(data);
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUpgrading(false);
    }
  }

  async function logoutEverywhere() {
    setLoggingOutAll(true);
    try {
      await api('/auth/logout-all', { method: 'POST' });
      navigate('/login', { replace: true });
      logout('Signed out from all devices.');
    } catch (err) {
      toast.error(err.message);
      setLoggingOutAll(false);
    }
  }

  const pwValid = passwordStrength(passwords.newPassword).valid && passwords.newPassword === passwords.confirm && (!user?.hasPassword || passwords.currentPassword);

  return (
    <div className="container-page max-w-4xl py-10">
      <div className="card flex flex-col items-center gap-5 p-6 text-center sm:flex-row sm:text-left">
        <Avatar name={user?.name} src={user?.avatarUrl} size="xl" />
        <div className="flex-1">
          <h1 className="text-2xl font-bold tracking-tight">{user?.name}</h1>
          <p className="text-slate-500">{user?.email}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-2 sm:justify-start">
            <RoleBadge role={user?.role} />
            {user?.googleLinked ? <span className="badge badge-slate">Google linked</span> : null}
            {user?.createdAt ? <span className="badge badge-slate">Member since {formatDate(user.createdAt)}</span> : null}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6">
        <Card icon={UserRound} title="Profile details" description="This is shown to customers and providers you interact with.">
          <form onSubmit={saveProfile} className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="p-name">Full name</label>
              <input id="p-name" className="input" value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} minLength={2} required />
            </div>
            <div>
              <label className="label" htmlFor="p-phone">Phone</label>
              <input id="p-phone" type="tel" className="input" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} placeholder="98765 43210" />
            </div>
            <div>
              <label className="label" htmlFor="p-city">City</label>
              <input id="p-city" className="input" value={profile.city} onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))} placeholder="Bengaluru" />
            </div>
            <div>
              <label className="label" htmlFor="p-avatar">Avatar URL</label>
              <input id="p-avatar" type="url" className="input" value={profile.avatarUrl} onChange={(e) => setProfile((p) => ({ ...p, avatarUrl: e.target.value }))} placeholder="https://…" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="p-bio">Bio</label>
              <textarea id="p-bio" rows={3} maxLength={300} className="input resize-none" value={profile.bio} onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))} placeholder="A line about you or your services" />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <button type="submit" className="btn btn-primary" disabled={savingProfile}>
                {savingProfile ? <Spinner /> : <Save className="size-4" />} Save changes
              </button>
            </div>
          </form>
        </Card>

        <Card icon={Briefcase} title="Account type" description="Your role controls what you can do on Fixify+.">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm">
              <p>
                You are signed in as <RoleBadge role={user?.role} />
              </p>
              <p className="mt-1 text-slate-500">
                {user?.role === 'user'
                  ? 'Customers can book services, chat, save and review listings.'
                  : user?.role === 'admin'
                    ? 'Admins can moderate users, listings, reviews and reports.'
                    : 'Providers can also post listings and manage booking requests.'}
              </p>
            </div>
            {user?.role === 'user' ? (
              <button type="button" className="btn btn-primary shrink-0" onClick={becomeProvider} disabled={upgrading}>
                {upgrading ? <Spinner /> : <Briefcase className="size-4" />} Become a provider
              </button>
            ) : null}
          </div>
        </Card>

        <Card icon={KeyRound} title={user?.hasPassword ? 'Change password' : 'Set a password'} description="Changing your password signs out all other devices.">
          <form onSubmit={changePassword} className="grid max-w-md gap-5">
            {user?.hasPassword ? (
              <div>
                <label className="label" htmlFor="pw-current">Current password</label>
                <PasswordInput id="pw-current" value={passwords.currentPassword} onChange={(e) => setPasswords((p) => ({ ...p, currentPassword: e.target.value }))} autoComplete="current-password" />
              </div>
            ) : (
              <p className="text-sm text-slate-500">You signed up with Google. Set a password to also sign in with email.</p>
            )}
            <div>
              <label className="label" htmlFor="pw-new">New password</label>
              <PasswordInput id="pw-new" value={passwords.newPassword} onChange={(e) => setPasswords((p) => ({ ...p, newPassword: e.target.value }))} autoComplete="new-password" />
              <PasswordStrength password={passwords.newPassword} />
            </div>
            <div>
              <label className="label" htmlFor="pw-confirm">Confirm new password</label>
              <PasswordInput id="pw-confirm" value={passwords.confirm} onChange={(e) => setPasswords((p) => ({ ...p, confirm: e.target.value }))} autoComplete="new-password" error={passwords.confirm && passwords.confirm !== passwords.newPassword} />
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={!pwValid || savingPassword}>
                {savingPassword ? <Spinner /> : <ShieldCheck className="size-4" />} Update password
              </button>
            </div>
          </form>
        </Card>

        <Card icon={MonitorSmartphone} title="Sessions" description="Manage where you're signed in.">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-slate-500">
              <p>Last sign-in: <span className="font-medium text-slate-700 dark:text-slate-300">{user?.lastLoginAt ? `${formatDateTime(user.lastLoginAt)} (${timeAgo(user.lastLoginAt)})` : '—'}</span></p>
              <p className="mt-1">Lost a device or shared a computer? Sign out everywhere instantly.</p>
            </div>
            <button type="button" className="btn btn-danger-soft shrink-0" onClick={() => setConfirmLogoutAll(true)}>
              <LogOut className="size-4" /> Sign out of all devices
            </button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmLogoutAll}
        onClose={() => setConfirmLogoutAll(false)}
        onConfirm={logoutEverywhere}
        loading={loggingOutAll}
        danger
        title="Sign out of all devices?"
        description="Every active session, including this one, will be signed out. You'll need to sign in again."
        confirmLabel="Sign out everywhere"
      />
    </div>
  );
}
