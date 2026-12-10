import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowRight, Briefcase, CircleCheck, Mail, Phone, ShoppingBag, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import AuthShell, { GoogleButton } from '../components/auth/AuthShell.jsx';
import { PasswordInput, PasswordStrength } from '../components/auth/PasswordField.jsx';
import { Spinner } from '../components/ui/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { cn, passwordStrength } from '../lib/utils.js';

const ROLE_OPTIONS = [
  { value: 'user', title: 'I need help', text: 'Book services, rent items, chat & review', icon: ShoppingBag },
  { value: 'provider', title: 'I offer services', text: 'List services or rentals and get bookings', icon: Briefcase }
];

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = 'Enter your full name';
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Enter a valid email address';
  if (!/^\+?\d{10,15}$/.test(form.phone.replace(/[\s-]/g, ''))) errors.phone = 'Enter a valid 10-digit phone number';
  if (!passwordStrength(form.password).valid) errors.password = 'Use 8+ characters with letters and numbers';
  if (form.confirm !== form.password) errors.confirm = 'Passwords do not match';
  return errors;
}

export default function Register() {
  const { register } = useAuth();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    role: params.get('role') === 'provider' ? 'provider' : 'user',
    name: '',
    email: '',
    phone: '',
    password: '',
    confirm: ''
  });
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const errors = { ...validate(form), ...serverErrors };
  const showError = (field) => (touched[field] || touched.submit) && errors[field];

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
    setServerErrors((e) => ({ ...e, [field]: undefined }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setTouched((t) => ({ ...t, submit: true }));
    setFormError('');
    if (Object.keys(validate(form)).length) return;

    setLoading(true);
    try {
      const { confirm: _confirm, ...payload } = form;
      const user = await register({ ...payload, email: payload.email.trim(), name: payload.name.trim() });
      toast.success(`Welcome to Fixify+, ${user?.name?.split(' ')[0]}!`, {
        description: user?.role === 'provider' ? 'Post your first listing to start getting bookings.' : 'Find trusted help near you.'
      });
    } catch (err) {
      if (err.errors?.length) setServerErrors(err.fieldErrors);
      setFormError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const field = (name) => ({
    id: name,
    value: form[name],
    onChange: (e) => update(name, e.target.value),
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
    'aria-invalid': Boolean(showError(name))
  });

  return (
    <AuthShell
      title="Create your account"
      subtitle="Book trusted local help, or start offering your own services and rentals."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400">
            Sign in
          </Link>
        </>
      }
    >
      {formError ? (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" /> {formError}
        </div>
      ) : null}

      <form onSubmit={onSubmit} className="space-y-5" noValidate>
        <fieldset>
          <legend className="label">I want to</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLE_OPTIONS.map((option) => {
              const active = form.role === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => update('role', option.value)}
                  aria-pressed={active}
                  className={cn(
                    'relative rounded-2xl border-2 p-4 text-left transition',
                    active
                      ? 'border-brand-500 bg-brand-50/60 ring-4 ring-brand-500/10 dark:bg-brand-500/10'
                      : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                  )}
                >
                  {active ? <CircleCheck className="absolute top-3 right-3 size-4.5 text-brand-600" /> : null}
                  <option.icon className={cn('size-5', active ? 'text-brand-600' : 'text-slate-400')} />
                  <p className="mt-2 text-sm font-semibold">{option.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{option.text}</p>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="name" className="label">Full name</label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
            <input className={cn('input pl-10', showError('name') && 'input-error')} placeholder="Priya Nair" autoComplete="name" {...field('name')} />
          </div>
          {showError('name') ? <p className="field-error">{errors.name}</p> : null}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input type="email" className={cn('input pl-10', showError('email') && 'input-error')} placeholder="you@example.com" autoComplete="email" {...field('email')} />
            </div>
            {showError('email') ? <p className="field-error">{errors.email}</p> : null}
          </div>
          <div>
            <label htmlFor="phone" className="label">Phone</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
              <input type="tel" className={cn('input pl-10', showError('phone') && 'input-error')} placeholder="98765 43210" autoComplete="tel" {...field('phone')} />
            </div>
            {showError('phone') ? <p className="field-error">{errors.phone}</p> : null}
          </div>
        </div>

        <div>
          <label htmlFor="password" className="label">Password</label>
          <PasswordInput autoComplete="new-password" placeholder="Create a strong password" error={showError('password')} {...field('password')} />
          <PasswordStrength password={form.password} />
        </div>

        <div>
          <label htmlFor="confirm" className="label">Confirm password</label>
          <PasswordInput autoComplete="new-password" placeholder="Re-enter password" error={showError('confirm')} {...field('confirm')} />
          {showError('confirm') ? <p className="field-error">{errors.confirm}</p> : null}
        </div>

        <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading}>
          {loading ? <Spinner /> : null}
          {loading ? 'Creating account…' : 'Create account'}
          {!loading ? <ArrowRight className="size-4" /> : null}
        </button>

        <p className="text-center text-xs text-slate-500">
          Your password is hashed with bcrypt and never stored in plain text.
        </p>
      </form>

      <GoogleButton label="Sign up with Google" />
    </AuthShell>
  );
}
