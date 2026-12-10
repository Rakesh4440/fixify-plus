import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, Eye, Heart, Hourglass, List, MessageSquare, PlusCircle, Search, Sparkles, Star } from 'lucide-react';
import { DashboardHeader } from './DashboardLayout.jsx';
import { BarList } from '../../components/charts/Charts.jsx';
import ListingImage from '../../components/listings/ListingImage.jsx';
import { EmptyState, StatCard, StatusBadge } from '../../components/ui/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { formatDateTime } from '../../lib/utils.js';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Overview() {
  const { user, canPostListings } = useAuth();
  const [data, setData] = useState({ bookings: [], listings: [], conversations: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api('/bookings/mine').catch(() => ({ bookings: [] })),
      canPostListings ? api('/listings/mine').catch(() => ({ items: [] })) : Promise.resolve({ items: [] }),
      api('/conversations').catch(() => ({ conversations: [] }))
    ]).then(([b, l, c]) => {
      if (!active) return;
      setData({ bookings: b.bookings || [], listings: l.items || [], conversations: c.conversations || [] });
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [canPostListings]);

  const { bookings, listings, conversations } = data;
  const asCustomer = bookings.filter((b) => b.perspective === 'customer');
  const asProvider = bookings.filter((b) => b.perspective === 'provider');
  const unread = conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const upcoming = asCustomer.filter((b) => b.status === 'accepted' && new Date(b.date) > new Date()).length;
  const totalViews = listings.reduce((sum, l) => sum + (l.viewsCount || 0), 0);
  const rated = listings.filter((l) => l.reviewCount);
  const avgRating = rated.length ? (rated.reduce((s, l) => s + l.avgRating * l.reviewCount, 0) / rated.reduce((s, l) => s + l.reviewCount, 0)).toFixed(1) : '—';
  const pending = asProvider.filter((b) => b.status === 'pending').length;

  const stats = canPostListings
    ? [
        { icon: List, label: 'Active listings', value: listings.length, tone: 'brand' },
        { icon: Eye, label: 'Total views', value: totalViews.toLocaleString('en-IN'), tone: 'sky' },
        { icon: Star, label: 'Average rating', value: avgRating, hint: `${rated.reduce((s, l) => s + l.reviewCount, 0)} reviews`, tone: 'amber' },
        { icon: Hourglass, label: 'Pending requests', value: pending, hint: pending ? 'Respond quickly to win bookings' : 'All caught up', tone: pending ? 'rose' : 'green' }
      ]
    : [
        { icon: CalendarCheck, label: 'Bookings made', value: asCustomer.length, tone: 'brand' },
        { icon: Sparkles, label: 'Upcoming', value: upcoming, tone: 'green' },
        { icon: Heart, label: 'Saved listings', value: user?.favorites?.length || 0, tone: 'rose' },
        { icon: MessageSquare, label: 'Unread messages', value: unread, tone: 'sky' }
      ];

  const recent = bookings.slice(0, 5);

  return (
    <>
      <DashboardHeader
        title={`${greeting()}, ${user?.name?.split(' ')[0] || 'there'} 👋`}
        description={canPostListings ? "Here's how your listings are performing." : "Here's what's happening with your bookings."}
        actions={
          canPostListings ? (
            <Link to="/post" className="btn btn-primary">
              <PlusCircle className="size-4" /> New listing
            </Link>
          ) : (
            <Link to="/" className="btn btn-primary">
              <Search className="size-4" /> Find services
            </Link>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s) =>
          loading ? <div key={s.label} className="skeleton h-28 rounded-2xl" /> : <StatCard key={s.label} {...s} />
        )}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className="card">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="text-sm font-semibold">Recent bookings</h2>
            <Link to="/dashboard/bookings" className="flex items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700 dark:text-brand-400">
              View all <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {recent.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {recent.map((b) => (
                <li key={b._id} className="flex items-center gap-3 px-5 py-3.5">
                  <ListingImage listing={b.listingId || {}} className="size-11 shrink-0 rounded-xl" iconClass="size-5" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{b.listingId?.title || 'Deleted listing'}</p>
                    <p className="truncate text-xs text-slate-500">
                      {b.perspective === 'provider' ? `From ${b.userId?.name || 'customer'}` : `With ${b.providerId?.name || 'provider'}`} · {formatDateTime(b.date)}
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-5">
              <EmptyState
                icon={CalendarCheck}
                title={loading ? 'Loading…' : 'No bookings yet'}
                description={canPostListings ? 'Requests from customers will appear here.' : 'Book a service and track it here.'}
              />
            </div>
          )}
        </section>

        {canPostListings ? (
          <BarList
            title="Views by listing"
            subtitle="Your 6 most viewed listings, all time"
            labelHeader="Listing"
            valueLabel="Views"
            emptyText="Post a listing to see how it performs."
            data={[...listings]
              .sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0))
              .slice(0, 6)
              .map((l) => ({ key: l._id, label: l.title, value: l.viewsCount || 0 }))}
          />
        ) : (
          <section className="card relative overflow-hidden p-6">
            <div className="absolute -top-12 -right-12 size-40 rounded-full bg-violet-500/10" />
            <Sparkles className="size-8 text-violet-600" />
            <h2 className="mt-4 text-lg font-semibold">Not sure who to call?</h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Describe the problem to Fixify AI and get the right kind of expert, safety tips and matching providers near you.
            </p>
            <button type="button" className="btn btn-ai mt-5" onClick={() => window.dispatchEvent(new Event('assistant:open'))}>
              <Sparkles className="size-4" /> Ask Fixify AI
            </button>
          </section>
        )}
      </div>
    </>
  );
}
