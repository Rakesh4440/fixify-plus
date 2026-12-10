import { Suspense, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarCheck, Heart, LayoutDashboard, List, MessageSquare, Shield } from 'lucide-react';
import { Avatar, PageLoader, RoleBadge } from '../../components/ui/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { cn } from '../../lib/utils.js';

export default function DashboardLayout() {
  const { user, isAdmin, canPostListings } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  // Support old links like /dashboard?tab=bookings
  useEffect(() => {
    const tab = params.get('tab');
    if (!tab) return;
    const rest = new URLSearchParams(params);
    rest.delete('tab');
    const qs = rest.toString();
    navigate(`/dashboard/${tab === 'overview' ? '' : tab}${qs ? `?${qs}` : ''}`, { replace: true });
  }, [params, navigate]);

  const items = [
    { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/dashboard/listings', label: canPostListings ? 'My listings' : 'Sell / offer', icon: List },
    { to: '/dashboard/bookings', label: 'Bookings', icon: CalendarCheck },
    { to: '/dashboard/messages', label: 'Messages', icon: MessageSquare },
    { to: '/dashboard/saved', label: 'Saved', icon: Heart },
    ...(isAdmin ? [{ to: '/dashboard/admin', label: 'Admin console', icon: Shield }] : [])
  ];

  return (
    <div className="container-page py-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <div className="card hidden items-center gap-3 p-4 lg:flex">
            <Avatar name={user?.name} src={user?.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <RoleBadge role={user?.role} />
            </div>
          </div>
          <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:mt-4 lg:flex-col lg:px-0" aria-label="Dashboard">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition',
                    isActive
                      ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white'
                  )
                }
              >
                <item.icon className="size-4.5" /> {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

export function DashboardHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description ? <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 gap-2">{actions}</div> : null}
    </div>
  );
}
