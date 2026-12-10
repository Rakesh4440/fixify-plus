import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, CalendarDays, Check, CircleCheck, IndianRupee, Inbox, Phone, ShoppingBag, X } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardHeader } from './DashboardLayout.jsx';
import ListingImage from '../../components/listings/ListingImage.jsx';
import { Avatar, EmptyState, SegmentedControl, Spinner, StatusBadge } from '../../components/ui/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { callLink, formatDateTime, timeAgo } from '../../lib/utils.js';

// Mirrors the server-side transition rules (the server is the source of truth).
const ACTIONS = {
  provider: {
    pending: [
      { status: 'accepted', label: 'Accept', icon: Check, className: 'btn-success' },
      { status: 'rejected', label: 'Decline', icon: X, className: 'btn-danger-soft' }
    ],
    accepted: [
      { status: 'completed', label: 'Mark completed', icon: CircleCheck, className: 'btn-primary' },
      { status: 'cancelled', label: 'Cancel', icon: X, className: 'btn-ghost' }
    ]
  },
  customer: {
    pending: [{ status: 'cancelled', label: 'Cancel request', icon: X, className: 'btn-danger-soft' }],
    accepted: [{ status: 'cancelled', label: 'Cancel booking', icon: X, className: 'btn-danger-soft' }]
  }
};

const FILTERS = ['all', 'pending', 'accepted', 'completed', 'cancelled', 'rejected'];

export default function Bookings() {
  const { canPostListings } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState(canPostListings ? 'provider' : 'customer');
  const [filter, setFilter] = useState('all');
  const [busy, setBusy] = useState(null);

  const load = useCallback(() => {
    api('/bookings/mine')
      .then((data) => setBookings(data.bookings || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(load, [load]);

  async function update(booking, body) {
    setBusy(booking._id);
    try {
      const data = await api(`/bookings/${booking._id}/status`, { method: 'PATCH', body });
      setBookings((list) => list.map((b) => (b._id === booking._id ? { ...b, status: data.booking.status, paymentStatus: data.booking.paymentStatus } : b)));
      toast.success(body.status ? `Booking ${data.booking.status}` : 'Payment status updated');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  }

  const scoped = bookings.filter((b) => b.perspective === view);
  const visible = filter === 'all' ? scoped : scoped.filter((b) => b.status === filter);
  const counts = Object.fromEntries(FILTERS.map((f) => [f, f === 'all' ? scoped.length : scoped.filter((b) => b.status === f).length]));

  return (
    <>
      <DashboardHeader
        title="Bookings"
        description={view === 'provider' ? 'Requests customers sent for your listings.' : 'Services and rentals you have requested.'}
        actions={
          canPostListings ? (
            <SegmentedControl
              value={view}
              onChange={(v) => {
                setView(v);
                setFilter('all');
              }}
              options={[
                { value: 'provider', label: 'Received', icon: Inbox },
                { value: 'customer', label: 'My requests', icon: ShoppingBag }
              ]}
            />
          ) : null
        }
      />

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`badge shrink-0 cursor-pointer py-1.5 capitalize transition ${filter === f ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'badge-slate hover:bg-slate-200 dark:hover:bg-slate-700'}`}
          >
            {f} <span className="opacity-60">{counts[f]}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
      ) : visible.length ? (
        <div className="space-y-3">
          {visible.map((b) => {
            const other = view === 'provider' ? b.userId : b.providerId;
            const actions = ACTIONS[view]?.[b.status] || [];
            return (
              <article key={b._id} className="card p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <ListingImage listing={b.listingId || {}} className="hidden size-16 shrink-0 rounded-xl sm:grid" iconClass="size-6" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {b.listingId ? (
                        <Link to={`/listing/${b.listingId._id}`} className="font-semibold hover:text-brand-600">{b.listingId.title}</Link>
                      ) : (
                        <span className="font-semibold text-slate-400">Listing removed</span>
                      )}
                      <StatusBadge status={b.status} />
                      <StatusBadge status={b.paymentStatus === 'pending' ? 'unpaid' : b.paymentStatus} />
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
                      <CalendarDays className="size-4 text-slate-400" /> {formatDateTime(b.date)}
                      <span className="text-xs text-slate-400">· requested {timeAgo(b.createdAt)}</span>
                    </p>
                    {b.notes ? <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">“{b.notes}”</p> : null}
                    <div className="mt-3 flex items-center gap-2 text-sm">
                      <Avatar name={other?.name} src={other?.avatarUrl} size="xs" />
                      <span className="text-slate-500">{view === 'provider' ? 'Customer' : 'Provider'}:</span>
                      <span className="font-medium">{other?.name || 'Unknown'}</span>
                      {other?.phone && ['accepted', 'completed'].includes(b.status) ? (
                        <a href={callLink(other.phone)} className="ml-1 flex items-center gap-1 text-brand-600 hover:underline">
                          <Phone className="size-3.5" /> {other.phone}
                        </a>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-start gap-2 sm:flex-col sm:items-end">
                    {actions.map((action) => (
                      <button
                        key={action.status}
                        type="button"
                        className={`btn btn-sm ${action.className}`}
                        disabled={busy === b._id}
                        onClick={() => update(b, { status: action.status })}
                      >
                        {busy === b._id ? <Spinner className="size-3.5" /> : <action.icon className="size-3.5" />} {action.label}
                      </button>
                    ))}
                    {view === 'provider' && ['accepted', 'completed'].includes(b.status) && b.paymentStatus !== 'paid' ? (
                      <button type="button" className="btn btn-secondary btn-sm" disabled={busy === b._id} onClick={() => update(b, { paymentStatus: 'paid' })}>
                        <IndianRupee className="size-3.5" /> Mark paid
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState
          icon={CalendarCheck}
          title={filter === 'all' ? 'No bookings yet' : `No ${filter} bookings`}
          description={view === 'provider' ? 'When customers request your services, they will appear here.' : 'Find a service and send a booking request.'}
          action={view === 'customer' ? <Link to="/" className="btn btn-primary">Explore services</Link> : null}
        />
      )}
    </>
  );
}
