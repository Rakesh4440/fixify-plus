import { Link } from 'react-router-dom';
import { ShieldCheck, Sparkles, Zap } from 'lucide-react';
import Logo from './Logo.jsx';

export default function Footer() {
  return (
    <footer className="mt-24 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Find trusted neighbourhood professionals and rentals, book in minutes, and chat in real time with AI-powered help along the way.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="badge badge-green"><ShieldCheck className="size-3.5" /> Verified providers</span>
            <span className="badge badge-violet"><Sparkles className="size-3.5" /> AI assistant</span>
            <span className="badge badge-sky"><Zap className="size-3.5" /> Real-time chat</span>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold">Explore</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
            <li><Link className="hover:text-brand-600" to="/">Browse listings</Link></li>
            <li><Link className="hover:text-brand-600" to="/?type=service">Services</Link></li>
            <li><Link className="hover:text-brand-600" to="/?type=rental">Rentals</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold">For providers</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
            <li><Link className="hover:text-brand-600" to="/register?role=provider">Become a provider</Link></li>
            <li><Link className="hover:text-brand-600" to="/post">Post a listing</Link></li>
            <li><Link className="hover:text-brand-600" to="/dashboard/bookings">Manage bookings</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold">Account</h4>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
            <li><Link className="hover:text-brand-600" to="/login">Sign in</Link></li>
            <li><Link className="hover:text-brand-600" to="/register">Create account</Link></li>
            <li><Link className="hover:text-brand-600" to="/forgot-password">Reset password</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 dark:border-slate-800">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} Fixify+. Built with React, Node.js, MongoDB & Gemini AI.</p>
          <p>Made for local communities in India 🇮🇳</p>
        </div>
      </div>
    </footer>
  );
}
