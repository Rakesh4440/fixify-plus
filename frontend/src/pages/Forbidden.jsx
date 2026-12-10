import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { ROLE_LABELS } from '../lib/utils.js';

export default function Forbidden({ requiredRoles }) {
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16 text-center">
      <div className="max-w-md">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">
          <ShieldAlert className="size-7" />
        </div>
        <p className="mt-6 text-sm font-semibold text-rose-600">403 · Access denied</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">You don't have access to this page</h1>
        <p className="mt-3 text-slate-500 dark:text-slate-400">
          {requiredRoles?.length
            ? `This area is only available to: ${requiredRoles.map((r) => ROLE_LABELS[r] || r).join(', ')}.`
            : 'Your account does not have permission to view this page.'}
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link to="/" className="btn btn-secondary">Go home</Link>
          <Link to="/dashboard" className="btn btn-primary">Open dashboard</Link>
        </div>
      </div>
    </div>
  );
}
