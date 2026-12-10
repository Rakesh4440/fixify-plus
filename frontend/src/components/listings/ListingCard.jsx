import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BadgeCheck, Eye, Heart, MapPin, MessageCircle, Navigation, Phone, Star } from 'lucide-react';
import { toast } from 'sonner';
import ListingImage from './ListingImage.jsx';
import { Avatar } from '../ui/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { callLink, capitalize, cn, locationLabel, priceLabel, whatsappLink } from '../../lib/utils.js';

export default function ListingCard({ item, onFavoriteChange }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [favorite, setFavorite] = useState(Boolean(item.isFavorite));
  const [busy, setBusy] = useState(false);

  const rating = item.avgRating ?? 0;
  const reviewCount = item.reviewCount ?? item.reviews?.length ?? 0;
  const location = locationLabel(item);
  const wa = whatsappLink(item.contactNumber, item.title);
  const tel = callLink(item.contactNumber);

  async function toggleFavorite(e) {
    e.preventDefault();
    if (!isAuthenticated) {
      toast('Sign in to save listings', { action: { label: 'Sign in', onClick: () => navigate('/login') } });
      return;
    }
    setBusy(true);
    const next = !favorite;
    setFavorite(next);
    try {
      await api(`/auth/favorites/${item._id}`, { method: 'POST' });
      onFavoriteChange?.(item._id, next);
    } catch (err) {
      setFavorite(!next);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="group card card-hover flex flex-col overflow-hidden">
      <Link to={`/listing/${item._id}`} className="relative block aspect-[16/10] overflow-hidden">
        <ListingImage listing={item} className="size-full transition duration-500 group-hover:scale-105" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          <span className={cn('badge backdrop-blur', item.type === 'rental' ? 'bg-amber-400/90 text-amber-950' : 'bg-white/90 text-slate-800')}>
            {item.type === 'rental' ? 'Rental' : 'Service'}
          </span>
          {item.isVerified ? (
            <span className="badge bg-emerald-500/90 text-white backdrop-blur">
              <BadgeCheck className="size-3.5" /> Verified
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={toggleFavorite}
          disabled={busy}
          aria-label={favorite ? 'Remove from saved' : 'Save listing'}
          className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-white/90 text-slate-700 shadow-sm backdrop-blur transition hover:scale-110 dark:bg-slate-900/80 dark:text-slate-200"
        >
          <Heart className={cn('size-4.5', favorite && 'fill-rose-500 text-rose-500')} />
        </button>
        {Number.isFinite(item.distanceKm) ? (
          <span className="badge absolute bottom-3 left-3 bg-slate-900/80 text-white backdrop-blur">
            <Navigation className="size-3" /> {item.distanceKm.toFixed(1)} km away
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span className="truncate">{capitalize(item.category)}</span>
          <span className="flex shrink-0 items-center gap-1">
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            {reviewCount ? (
              <>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{rating.toFixed(1)}</span>
                <span>({reviewCount})</span>
              </>
            ) : (
              <span>New</span>
            )}
          </span>
        </div>

        <Link to={`/listing/${item._id}`} className="mt-1.5 line-clamp-2 text-base leading-snug font-semibold text-slate-900 hover:text-brand-600 dark:text-white dark:hover:text-brand-300">
          {item.title}
        </Link>

        {location ? (
          <p className="mt-1.5 flex items-center gap-1 truncate text-sm text-slate-500 dark:text-slate-400">
            <MapPin className="size-3.5 shrink-0" /> {location}
          </p>
        ) : null}

        <div className="mt-3 flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-slate-900 dark:text-white">{priceLabel(item)}</p>
          {item.viewsCount ? (
            <span className="flex items-center gap-1 text-xs text-slate-400">
              <Eye className="size-3.5" /> {item.viewsCount}
            </span>
          ) : null}
        </div>

        {item.provider?.name ? (
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <Avatar name={item.provider.name} src={item.provider.avatarUrl} size="xs" />
            <span className="truncate">by {item.provider.name}</span>
          </div>
        ) : null}

        <div className="mt-auto grid grid-cols-3 gap-2 pt-4">
          <a className="btn btn-success btn-sm" href={wa || undefined} target="_blank" rel="noreferrer" aria-disabled={!wa}>
            <MessageCircle className="size-3.5" /> WhatsApp
          </a>
          <a className="btn btn-secondary btn-sm" href={tel || undefined}>
            <Phone className="size-3.5" /> Call
          </a>
          <Link className="btn btn-primary btn-sm" to={`/listing/${item._id}`}>
            View
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden="true">
      <div className="skeleton aspect-[16/10] rounded-none" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-3 w-1/3" />
        <div className="skeleton h-4 w-4/5" />
        <div className="skeleton h-3 w-1/2" />
        <div className="grid grid-cols-3 gap-2 pt-2">
          <div className="skeleton h-8" />
          <div className="skeleton h-8" />
          <div className="skeleton h-8" />
        </div>
      </div>
    </div>
  );
}
