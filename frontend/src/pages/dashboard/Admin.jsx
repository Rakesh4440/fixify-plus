import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Ban,
  CalendarCheck,
  CircleCheck,
  Flag,
  LayoutDashboard,
  List,
  MessageSquareWarning,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UserCheck,
  Users
} from 'lucide-react';
import { toast } from 'sonner';
import { DashboardHeader } from './DashboardLayout.jsx';
import { BarList, ColumnChart } from '../../components/charts/Charts.jsx';
import { Avatar, ConfirmDialog, EmptyState, RoleBadge, SegmentedControl, Spinner, StatCard, StatusBadge } from '../../components/ui/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { capitalize, cn, formatDate, timeAgo } from '../../lib/utils.js';

function AdminOverview() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api('/admin/stats').then(setStats).catch((err) => toast.error(err.message));
  }, []);

  if (!stats) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="skeleton h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  const { totals } = stats;
  const signups = (stats.signups || []).map((d) => {
    const date = new Date(`${d.date}T00:00:00`);
    return {
      key: d.date,
      label: date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
      short: date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      value: d.count
    };
  });

  const breakdown = (title, map, labels = {}) => (
    <section className="card p-5">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-4 space-y-2.5">
        {Object.entries(map || {}).length ? (
          Object.entries(map).map(([key, value]) => (
            <li key={key} className="flex items-center justify-between text-sm">
              <span className="text-slate-600 capitalize dark:text-slate-300">{labels[key] || key}</span>
              <span className="font-semibold tabular-nums">{value}</span>
            </li>
          ))
        ) : (
          <li className="text-sm text-slate-500">No data</li>
        )}
      </ul>
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={Users} label="Users" value={totals.users} tone="brand" />
        <StatCard icon={List} label="Listings" value={totals.listings} tone="violet" />
        <StatCard icon={CalendarCheck} label="Bookings" value={totals.bookings} tone="green" />
        <StatCard icon={Flag} label="Open reports" value={totals.openReports} tone={totals.openReports ? 'rose' : 'sky'} hint={`${totals.reviews} reviews in total`} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <ColumnChart title="New signups per day" subtitle="Last 14 days" data={signups} valueLabel="Signups" labelHeader="Day" />
        <BarList
          title="Listings by category"
          subtitle="Top 6 categories"
          labelHeader="Category"
          valueLabel="Listings"
          data={(stats.topCategories || []).map((c) => ({ key: c.name, label: capitalize(c.name || 'uncategorised'), value: c.count }))}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {breakdown('Users by role', stats.usersByRole, { user: 'Customers', provider: 'Providers', admin: 'Admins', community: 'Community' })}
        {breakdown('Listings by type', stats.listingsByType, { service: 'Services', rental: 'Rentals' })}
        {breakdown('Bookings by status', stats.bookingsByStatus)}
      </div>
    </div>
  );
}

function AdminUsers() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    api('/admin/users', { query: { q, role } })
      .then((data) => setUsers(data.users || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [q, role]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function patch(target, body, message) {
    setBusy(target._id);
    try {
      const data = await api(`/admin/users/${target._id}`, { method: 'PATCH', body });
      setUsers((list) => list.map((u) => (u._id === target._id ? { ...u, role: data.user.role, isActive: data.user.isActive } : u)));
      toast.success(message);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy(toDelete._id);
    try {
      const data = await api(`/admin/users/${toDelete._id}`, { method: 'DELETE' });
      setUsers((list) => list.filter((u) => u._id !== toDelete._id));
      toast.success(`User deleted${data.removedListings ? ` with ${data.removedListings} listing(s)` : ''}`);
      setToDelete(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row dark:border-slate-800">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-10" placeholder="Search by name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input sm:w-44" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Filter by role">
          <option value="">All roles</option>
          <option value="user">Customers</option>
          <option value="provider">Providers</option>
          <option value="community">Community</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>User</th>
              <th>Role</th>
              <th>Status</th>
              <th>Joined</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && !users.length ? (
              <tr>
                <td colSpan={5} className="py-10 text-center">
                  <Spinner className="mx-auto size-5 text-brand-600" />
                </td>
              </tr>
            ) : null}
            {users.map((u) => {
              const isMe = String(u._id) === String(me?.id);
              return (
                <tr key={u._id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{u.name} {isMe ? <span className="text-xs font-normal text-slate-400">(you)</span> : null}</p>
                        <p className="truncate text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td>
                    {isMe ? (
                      <RoleBadge role={u.role} />
                    ) : (
                      <select
                        className="input w-36 py-1.5 text-xs"
                        value={u.role}
                        disabled={busy === u._id}
                        onChange={(e) => patch(u, { role: e.target.value }, `Role changed to ${e.target.value}`)}
                        aria-label={`Role for ${u.name}`}
                      >
                        <option value="user">Customer</option>
                        <option value="provider">Provider</option>
                        <option value="community">Community</option>
                        <option value="admin">Admin</option>
                      </select>
                    )}
                  </td>
                  <td>
                    <span className={cn('badge', u.isActive === false ? 'badge-rose' : 'badge-green')}>{u.isActive === false ? 'Suspended' : 'Active'}</span>
                    {u.lastLoginAt ? <p className="mt-1 text-[11px] text-slate-400">Seen {timeAgo(u.lastLoginAt)}</p> : null}
                  </td>
                  <td className="text-slate-500">{formatDate(u.createdAt)}</td>
                  <td>
                    {!isMe ? (
                      <div className="flex justify-end gap-1.5">
                        {u.isActive === false ? (
                          <button type="button" className="btn btn-secondary btn-sm" disabled={busy === u._id} onClick={() => patch(u, { isActive: true }, 'User reactivated')}>
                            <UserCheck className="size-3.5" /> Reactivate
                          </button>
                        ) : (
                          <button type="button" className="btn btn-secondary btn-sm" disabled={busy === u._id} onClick={() => patch(u, { isActive: false }, 'User suspended and signed out')}>
                            <Ban className="size-3.5" /> Suspend
                          </button>
                        )}
                        <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => setToDelete(u)} aria-label={`Delete ${u.name}`}>
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!loading && !users.length ? <p className="py-10 text-center text-sm text-slate-500">No users match.</p> : null}
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        loading={busy === toDelete?._id}
        danger
        title={`Delete ${toDelete?.name}?`}
        description="This permanently deletes the account, all of their listings and bookings. This cannot be undone."
        confirmLabel="Delete user"
      />
    </section>
  );
}

function AdminListings() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    api('/admin/listings')
      .then((data) => setListings(data.listings || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function toggleVerify(listing) {
    setBusy(listing._id);
    try {
      const data = await api(`/admin/listings/${listing._id}/verify`, { method: 'PATCH', body: { isVerified: !listing.isVerified } });
      setListings((list) => list.map((l) => (l._id === listing._id ? { ...l, isVerified: data.listing.isVerified } : l)));
      toast.success(data.listing.isVerified ? 'Listing verified' : 'Verification removed');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy(toDelete._id);
    try {
      await api(`/admin/listings/${toDelete._id}`, { method: 'DELETE' });
      setListings((list) => list.filter((l) => l._id !== toDelete._id));
      toast.success('Listing removed and owner notified');
      setToDelete(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              <th>Listing</th>
              <th>Owner</th>
              <th>Reports</th>
              <th>Views</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="py-10 text-center">
                  <Spinner className="mx-auto size-5 text-brand-600" />
                </td>
              </tr>
            ) : null}
            {listings.map((l) => (
              <tr key={l._id}>
                <td>
                  <Link to={`/listing/${l._id}`} className="font-semibold hover:text-brand-600">{l.title}</Link>
                  <p className="text-xs text-slate-500">{capitalize(l.type)} · {capitalize(l.category)}{l.city ? ` · ${l.city}` : ''}</p>
                </td>
                <td>
                  <p className="text-sm">{l.postedBy?.name || '—'}</p>
                  <p className="text-xs text-slate-500">{l.postedBy?.email}</p>
                </td>
                <td>{l.reportsCount ? <span className="badge badge-rose">{l.reportsCount}</span> : <span className="text-slate-400">0</span>}</td>
                <td className="tabular-nums">{l.viewsCount || 0}</td>
                <td>
                  <div className="flex justify-end gap-1.5">
                    <button type="button" className={cn('btn btn-sm', l.isVerified ? 'btn-success' : 'btn-secondary')} disabled={busy === l._id} onClick={() => toggleVerify(l)}>
                      <BadgeCheck className="size-3.5" /> {l.isVerified ? 'Verified' : 'Verify'}
                    </button>
                    <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => setToDelete(l)} aria-label={`Delete ${l.title}`}>
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        loading={busy === toDelete?._id}
        danger
        title="Remove this listing?"
        description={`"${toDelete?.title}" will be deleted and the owner notified. This cannot be undone.`}
        confirmLabel="Remove listing"
      />
    </section>
  );
}

function AdminReports() {
  const [reports, setReports] = useState([]);
  const [status, setStatus] = useState('open');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api('/admin/reports', { query: { status } })
      .then((data) => setReports(data.reports || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [status]);

  async function resolve(report, next) {
    try {
      await api(`/admin/reports/${report._id}`, { method: 'PATCH', body: { status: next } });
      setReports((list) => list.filter((r) => r._id !== report._id));
      toast.success(`Report ${next}`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="space-y-4">
      <SegmentedControl
        value={status}
        onChange={setStatus}
        options={[
          { value: 'open', label: 'Open' },
          { value: 'reviewed', label: 'Reviewed' },
          { value: 'dismissed', label: 'Dismissed' }
        ]}
      />
      {loading ? (
        <div className="skeleton h-32 rounded-2xl" />
      ) : reports.length ? (
        reports.map((r) => (
          <article key={r._id} className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/10">
              <Flag className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold">{r.reason}</p>
                <StatusBadge status={r.status} />
              </div>
              <p className="mt-1 text-sm text-slate-500">
                On{' '}
                {r.listingId ? (
                  <Link to={`/listing/${r.listingId._id}`} className="font-medium text-brand-600 hover:underline">{r.listingId.title}</Link>
                ) : (
                  'a deleted listing'
                )}{' '}
                · by {r.reporterId?.name || 'unknown'} · {timeAgo(r.createdAt)}
              </p>
              {r.details ? <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/60">{r.details}</p> : null}
            </div>
            {r.status === 'open' ? (
              <div className="flex gap-2">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => resolve(r, 'reviewed')}>
                  <CircleCheck className="size-3.5" /> Resolve
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => resolve(r, 'dismissed')}>
                  Dismiss
                </button>
              </div>
            ) : null}
          </article>
        ))
      ) : (
        <EmptyState icon={ShieldCheck} title={`No ${status} reports`} description="The community is behaving nicely 🎉" />
      )}
    </div>
  );
}

function AdminReviews() {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/admin/listings')
      .then((data) => setListings(data.listings || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  const reviews = listings
    .flatMap((listing) => (listing.reviews || []).map((review) => ({ listing, review })))
    .sort((a, b) => new Date(b.review.createdAt) - new Date(a.review.createdAt));

  async function toggle({ listing, review }) {
    try {
      await api(`/admin/reviews/${listing._id}/${review._id}`, { method: 'PATCH', body: { isHidden: !review.isHidden } });
      setListings((list) =>
        list.map((l) =>
          l._id === listing._id ? { ...l, reviews: l.reviews.map((r) => (r._id === review._id ? { ...r, isHidden: !r.isHidden } : r)) } : l
        )
      );
      toast.success(review.isHidden ? 'Review restored' : 'Review hidden');
    } catch (err) {
      toast.error(err.message);
    }
  }

  if (loading) return <div className="skeleton h-40 rounded-2xl" />;
  if (!reviews.length) return <EmptyState icon={Star} title="No reviews yet" />;

  return (
    <section className="card divide-y divide-slate-100 dark:divide-slate-800">
      {reviews.slice(0, 50).map(({ listing, review }) => (
        <div key={review._id} className={cn('flex items-start gap-4 p-4', review.isHidden && 'opacity-60')}>
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <span className="font-semibold">{review.user?.name || 'User'}</span> rated{' '}
              <Link to={`/listing/${listing._id}`} className="font-medium text-brand-600 hover:underline">{listing.title}</Link>{' '}
              <span className="font-semibold text-amber-600">{review.rating}★</span>
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{review.comment || <em className="text-slate-400">No comment</em>}</p>
            <p className="mt-1 text-xs text-slate-400">{timeAgo(review.createdAt)}</p>
          </div>
          <button type="button" className={cn('btn btn-sm', review.isHidden ? 'btn-secondary' : 'btn-danger-soft')} onClick={() => toggle({ listing, review })}>
            {review.isHidden ? 'Unhide' : 'Hide'}
          </button>
        </div>
      ))}
    </section>
  );
}

const TABS = [
  { value: 'overview', label: 'Overview', icon: LayoutDashboard },
  { value: 'users', label: 'Users', icon: Users },
  { value: 'listings', label: 'Listings', icon: List },
  { value: 'reports', label: 'Reports', icon: Flag },
  { value: 'reviews', label: 'Reviews', icon: MessageSquareWarning }
];

export default function Admin() {
  const [tab, setTab] = useState('overview');
  return (
    <>
      <DashboardHeader title="Admin console" description="Moderate users, listings, reviews and reports." />
      <div className="mb-6 overflow-x-auto pb-1 [scrollbar-width:none]">
        <SegmentedControl value={tab} onChange={setTab} options={TABS} />
      </div>
      {tab === 'overview' ? <AdminOverview /> : null}
      {tab === 'users' ? <AdminUsers /> : null}
      {tab === 'listings' ? <AdminListings /> : null}
      {tab === 'reports' ? <AdminReports /> : null}
      {tab === 'reviews' ? <AdminReviews /> : null}
    </>
  );
}
