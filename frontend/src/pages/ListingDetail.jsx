import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  Clock,
  Eye,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Share2,
  Star,
  Tag,
  Trash2,
  Wrench
} from 'lucide-react';
import { toast } from 'sonner';
import ListingImage from '../components/listings/ListingImage.jsx';
import BookingPanel from '../components/listings/BookingPanel.jsx';
import ChatThread from '../components/chat/ChatThread.jsx';
import ReviewSummary from '../components/ai/ReviewSummary.jsx';
import { Avatar, ConfirmDialog, EmptyState, Modal, PageLoader, RatingStars, RoleBadge, Spinner, StarInput } from '../components/ui/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { callLink, capitalize, cn, formatDate, timeAgo, whatsappLink } from '../lib/utils.js';

function ReviewsSection({ listing, onChange }) {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();
  const mine = listing.reviews.find((r) => String(r.user?._id || r.user) === String(user?.id));
  const [rating, setRating] = useState(mine?.rating || 0);
  const [comment, setComment] = useState(mine?.comment || '');
  const [saving, setSaving] = useState(false);

  const visible = listing.reviews.filter((r) => !r.isHidden);
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: visible.filter((r) => r.rating === star).length
  }));

  async function submit(e) {
    e.preventDefault();
    if (!rating) {
      toast.error('Pick a star rating first');
      return;
    }
    setSaving(true);
    try {
      await api(`/listings/${listing._id}/reviews`, { method: 'POST', body: { rating, comment } });
      toast.success(mine ? 'Review updated' : 'Thanks for your review!');
      onChange();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(review) {
    try {
      await api(`/listings/${listing._id}/reviews/${review._id}`, { method: 'DELETE' });
      toast.success('Review removed');
      if (review === mine) {
        setRating(0);
        setComment('');
      }
      onChange();
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <section className="card p-6">
      <h2 className="text-lg font-semibold">Reviews</h2>

      <div className="mt-5 grid gap-6 sm:grid-cols-[180px_1fr]">
        <div className="text-center sm:text-left">
          <p className="text-5xl font-extrabold tracking-tight">{listing.reviewCount ? listing.avgRating.toFixed(1) : '—'}</p>
          <RatingStars value={listing.avgRating} className="mt-2 justify-center sm:justify-start" />
          <p className="mt-1 text-sm text-slate-500">{listing.reviewCount} review{listing.reviewCount === 1 ? '' : 's'}</p>
        </div>
        <div className="space-y-1.5">
          {distribution.map(({ star, count }) => (
            <div key={star} className="flex items-center gap-3 text-sm">
              <span className="w-6 text-slate-500">{star}★</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${visible.length ? (count / visible.length) * 100 : 0}%` }} />
              </div>
              <span className="w-6 text-right text-slate-500 tabular-nums">{count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <ReviewSummary listingId={listing._id} reviewCount={listing.reviewCount} />
      </div>

      {listing.permissions?.canReview ? (
        <form onSubmit={submit} className="mt-6 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800/50">
          <p className="text-sm font-semibold">{mine ? 'Update your review' : 'Rate your experience'}</p>
          <div className="mt-2">
            <StarInput value={rating} onChange={setRating} />
          </div>
          <textarea
            rows={3}
            className="input mt-3 resize-none"
            placeholder="What went well? What could be better?"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
          />
          <div className="mt-3 flex justify-end">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? <Spinner /> : null} {mine ? 'Update review' : 'Post review'}
            </button>
          </div>
        </form>
      ) : !isAuthenticated ? (
        <p className="mt-6 text-sm text-slate-500">
          <Link to="/login" state={{ from: location }} className="font-semibold text-brand-600">Sign in</Link> to leave a review.
        </p>
      ) : null}

      <ul className="mt-6 divide-y divide-slate-100 dark:divide-slate-800">
        {listing.reviews.length ? (
          listing.reviews.map((review) => {
            const isMine = String(review.user?._id || review.user) === String(user?.id);
            return (
              <li key={review._id} className={cn('py-4', review.isHidden && 'opacity-50')}>
                <div className="flex items-start gap-3">
                  <Avatar name={review.user?.name || 'User'} src={review.user?.avatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold">{review.user?.name || 'Fixify user'}</p>
                      <RatingStars value={review.rating} size="size-3.5" />
                      <span className="text-xs text-slate-400">{timeAgo(review.updatedAt || review.createdAt)}</span>
                      {review.isHidden ? <span className="badge badge-slate">Hidden by moderator</span> : null}
                    </div>
                    {review.comment ? <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{review.comment}</p> : null}
                  </div>
                  {isMine || isAdmin ? (
                    <button type="button" className="btn btn-ghost btn-sm text-slate-400 hover:text-rose-600" onClick={() => remove(review)} aria-label="Delete review">
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })
        ) : (
          <li className="py-6 text-center text-sm text-slate-500">No reviews yet — be the first after your booking.</li>
        )}
      </ul>
    </section>
  );
}

function ChatCard({ listing }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [conversationId, setConversationId] = useState(null);
  const [opening, setOpening] = useState(false);

  async function open() {
    setOpening(true);
    try {
      const data = await api('/conversations', { method: 'POST', body: { listingId: listing._id } });
      setConversationId(data.conversation._id);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setOpening(false);
    }
  }

  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-slate-100 p-4 dark:border-slate-800">
        <Avatar name={listing.postedBy?.name} src={listing.postedBy?.avatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">Chat with {listing.postedBy?.name?.split(' ')[0] || 'provider'}</p>
          <p className="text-xs text-slate-500">Real-time chat · no need to share your number</p>
        </div>
      </div>
      {conversationId ? (
        <ChatThread conversationId={conversationId} className="h-96" />
      ) : (
        <div className="p-4">
          {isAuthenticated ? (
            <button type="button" className="btn btn-secondary w-full" onClick={open} disabled={opening}>
              {opening ? <Spinner /> : <MessageCircle className="size-4" />} Start chat
            </button>
          ) : (
            <Link to="/login" state={{ from: location }} className="btn btn-secondary w-full">
              <MessageCircle className="size-4" /> Sign in to chat
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

export default function ListingDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');
  const [favoriteBusy, setFavoriteBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [report, setReport] = useState({ reason: '', details: '' });
  const [reporting, setReporting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setListing(await api(`/listings/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    setListing(null);
    setError('');
    load();
  }, [load]);

  useEffect(() => {
    if (listing?.title) document.title = `${listing.title} · Fixify+`;
    return () => {
      document.title = 'Fixify+ — Trusted local services & rentals';
    };
  }, [listing?.title]);

  if (error) {
    return (
      <div className="container-page py-16">
        <EmptyState icon={Package} title="Listing unavailable" description={error} action={<Link to="/" className="btn btn-primary">Back to explore</Link>} />
      </div>
    );
  }
  if (!listing) return <PageLoader label="Loading listing…" />;

  const { canEdit, canBook } = listing.permissions || {};
  const owner = listing.postedBy || {};

  async function toggleFavorite() {
    if (!isAuthenticated) {
      toast('Sign in to save listings');
      return;
    }
    setFavoriteBusy(true);
    try {
      const data = await api(`/auth/favorites/${listing._id}`, { method: 'POST' });
      setListing((l) => ({ ...l, isFavorite: data.isFavorite, favoritesCount: Math.max(0, (l.favoritesCount || 0) + (data.isFavorite ? 1 : -1)) }));
      toast.success(data.isFavorite ? 'Saved to your list' : 'Removed from saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setFavoriteBusy(false);
    }
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: listing.title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied to clipboard');
      }
    } catch {
      /* cancelled */
    }
  }

  async function submitReport(e) {
    e.preventDefault();
    setReporting(true);
    try {
      const data = await api(`/listings/${listing._id}/report`, { method: 'POST', body: report });
      toast.success(data.message);
      setReportOpen(false);
      setReport({ reason: '', details: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setReporting(false);
    }
  }

  async function deleteListing() {
    setDeleting(true);
    try {
      await api(`/listings/${listing._id}`, { method: 'DELETE' });
      toast.success('Listing deleted');
      navigate('/dashboard/listings');
    } catch (err) {
      toast.error(err.message);
      setDeleting(false);
    }
  }

  const details = [
    { icon: listing.type === 'rental' ? Package : Wrench, label: 'Type', value: capitalize(listing.type) },
    { icon: Tag, label: 'Category', value: capitalize(listing.category) },
    listing.serviceType && { icon: Wrench, label: 'Service type', value: capitalize(listing.serviceType) },
    listing.availability && { icon: Clock, label: 'Availability', value: listing.availability },
    listing.rentalDurationUnit && { icon: CalendarDays, label: 'Rented per', value: capitalize(listing.rentalDurationUnit) },
    listing.itemCondition && { icon: BadgeCheck, label: 'Condition', value: listing.itemCondition },
    (listing.area || listing.city) && {
      icon: MapPin,
      label: 'Location',
      value: [listing.area, listing.city, listing.state, listing.pincode].filter(Boolean).join(', ')
    }
  ].filter(Boolean);

  return (
    <div className="container-page py-8">
      <nav className="flex items-center gap-1.5 text-sm text-slate-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-brand-600">Explore</Link>
        <ChevronRight className="size-4" />
        <Link to={`/?q=${encodeURIComponent(listing.category)}`} className="hover:text-brand-600">{capitalize(listing.category)}</Link>
        <ChevronRight className="size-4" />
        <span className="truncate text-slate-700 dark:text-slate-300">{listing.title}</span>
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <div className="card overflow-hidden">
            <ListingImage listing={listing} className="aspect-[16/9] w-full" iconClass="size-20" />
          </div>

          <section className="card p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn('badge', listing.type === 'rental' ? 'badge-amber' : 'badge-brand')}>{listing.type === 'rental' ? 'Rental' : 'Service'}</span>
              {listing.isVerified ? (
                <span className="badge badge-green"><BadgeCheck className="size-3.5" /> Verified provider</span>
              ) : null}
              {listing.isCommunityPosted ? <span className="badge badge-violet">Community recommended</span> : null}
            </div>

            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{listing.title}</h1>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={toggleFavorite} disabled={favoriteBusy} className="btn btn-secondary btn-icon" aria-label="Save">
                  <Heart className={cn('size-4.5', listing.isFavorite && 'fill-rose-500 text-rose-500')} />
                </button>
                <button type="button" onClick={share} className="btn btn-secondary btn-icon" aria-label="Share">
                  <Share2 className="size-4.5" />
                </button>
                {isAuthenticated && !canEdit ? (
                  <button type="button" onClick={() => setReportOpen(true)} className="btn btn-secondary btn-icon" aria-label="Report listing">
                    <Flag className="size-4.5" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Star className="size-4 fill-amber-400 text-amber-400" />
                <span className="font-semibold text-slate-800 dark:text-slate-200">{listing.reviewCount ? listing.avgRating.toFixed(1) : 'New'}</span>
                {listing.reviewCount ? `(${listing.reviewCount} reviews)` : ''}
              </span>
              {listing.city ? (
                <span className="flex items-center gap-1.5"><MapPin className="size-4" /> {[listing.area, listing.city].filter(Boolean).join(', ')}</span>
              ) : null}
              <span className="flex items-center gap-1.5"><Eye className="size-4" /> {listing.viewsCount || 0} views</span>
              <span className="flex items-center gap-1.5"><Heart className="size-4" /> {listing.favoritesCount || 0} saves</span>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:flex">
              <a className="btn btn-success btn-lg" href={whatsappLink(listing.contactNumber, listing.title)} target="_blank" rel="noreferrer">
                <MessageCircle className="size-4" /> WhatsApp
              </a>
              <a className="btn btn-secondary btn-lg" href={callLink(listing.contactNumber)}>
                <Phone className="size-4" /> Call {listing.contactNumber}
              </a>
            </div>

            {listing.description ? (
              <div className="mt-8">
                <h2 className="text-lg font-semibold">About this {listing.type}</h2>
                <p className="mt-3 leading-relaxed whitespace-pre-line text-slate-600 dark:text-slate-300">{listing.description}</p>
              </div>
            ) : null}

            <dl className="mt-8 grid gap-4 sm:grid-cols-2">
              {details.map((detail) => (
                <div key={detail.label} className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
                  <detail.icon className="mt-0.5 size-4.5 text-brand-600 dark:text-brand-400" />
                  <div>
                    <dt className="text-xs font-medium text-slate-500">{detail.label}</dt>
                    <dd className="text-sm font-semibold">{detail.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>

          <ReviewsSection listing={listing} onChange={load} />
        </div>

        <aside className="space-y-6">
          {canEdit ? (
            <section className="card p-5">
              <p className="text-sm font-semibold">Manage your listing</p>
              <p className="mt-1 text-xs text-slate-500">Visible only to the owner and admins.</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link to={`/listing/${listing._id}/edit`} className="btn btn-secondary">
                  <Pencil className="size-4" /> Edit
                </Link>
                <button type="button" className="btn btn-danger-soft" onClick={() => setConfirmDelete(true)}>
                  <Trash2 className="size-4" /> Delete
                </button>
              </div>
              <Link to="/dashboard/bookings" className="btn btn-ghost btn-sm mt-2 w-full">View booking requests</Link>
            </section>
          ) : null}

          {canBook ? <BookingPanel listing={listing} /> : null}

          <section className="card p-5">
            <div className="flex items-center gap-3">
              <Avatar name={owner.name} src={owner.avatarUrl} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{owner.name || 'Fixify provider'}</p>
                <div className="mt-1 flex items-center gap-2">
                  <RoleBadge role={owner.role} />
                  {owner.createdAt ? <span className="text-xs text-slate-500">Since {formatDate(owner.createdAt)}</span> : null}
                </div>
              </div>
            </div>
            {owner.bio ? <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">{owner.bio}</p> : null}
          </section>

          {canBook ? <ChatCard listing={listing} /> : null}
        </aside>
      </div>

      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report this listing"
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setReportOpen(false)}>Cancel</button>
            <button type="submit" form="report-form" className="btn btn-danger" disabled={reporting || report.reason.length < 3}>
              {reporting ? <Spinner /> : <Flag className="size-4" />} Submit report
            </button>
          </>
        }
      >
        <form id="report-form" onSubmit={submitReport} className="space-y-4">
          <div>
            <label className="label" htmlFor="report-reason">Reason</label>
            <select id="report-reason" className="input" value={report.reason} onChange={(e) => setReport((r) => ({ ...r, reason: e.target.value }))} required>
              <option value="">Select a reason</option>
              <option>Spam or misleading</option>
              <option>Fake contact details</option>
              <option>Inappropriate content</option>
              <option>Scam or fraud</option>
              <option>Wrong category or location</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="report-details">Details (optional)</label>
            <textarea id="report-details" rows={3} className="input resize-none" value={report.details} onChange={(e) => setReport((r) => ({ ...r, details: e.target.value }))} maxLength={1000} />
          </div>
          <p className="text-xs text-slate-500">Reports are anonymous and reviewed by our moderators.</p>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={deleteListing}
        loading={deleting}
        danger
        title="Delete this listing?"
        description="This permanently removes the listing, its reviews and its saved count. This cannot be undone."
        confirmLabel="Delete listing"
      />
    </div>
  );
}
