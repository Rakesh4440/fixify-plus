import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Eye, Heart, List, Pencil, PlusCircle, Star, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardHeader } from './DashboardLayout.jsx';
import ListingImage from '../../components/listings/ListingImage.jsx';
import { ConfirmDialog, EmptyState } from '../../components/ui/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { api } from '../../services/api.js';
import { capitalize, formatDate, priceLabel } from '../../lib/utils.js';
import PostListing from '../PostListing.jsx';

export default function MyListings() {
  const { canPostListings } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!canPostListings) return;
    api('/listings/mine')
      .then((data) => setItems(data.items || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [canPostListings]);

  if (!canPostListings) return <PostListing />;

  async function remove() {
    setDeleting(true);
    try {
      await api(`/listings/${toDelete._id}`, { method: 'DELETE' });
      setItems((list) => list.filter((l) => l._id !== toDelete._id));
      toast.success('Listing deleted');
      setToDelete(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <DashboardHeader
        title="My listings"
        description="Manage your services and rentals."
        actions={
          <Link to="/post" className="btn btn-primary">
            <PlusCircle className="size-4" /> New listing
          </Link>
        }
      />

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      ) : items.length ? (
        <div className="space-y-3">
          {items.map((item) => (
            <article key={item._id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <ListingImage listing={item} className="aspect-[16/10] w-full shrink-0 rounded-xl sm:size-20 sm:aspect-auto" iconClass="size-7" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/listing/${item._id}`} className="truncate font-semibold hover:text-brand-600">{item.title}</Link>
                  {item.isVerified ? (
                    <span className="badge badge-green"><BadgeCheck className="size-3" /> Verified</span>
                  ) : null}
                </div>
                <p className="mt-0.5 text-sm text-slate-500">
                  {capitalize(item.type)} · {capitalize(item.category)} · {priceLabel(item)} · Posted {formatDate(item.createdAt)}
                </p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><Eye className="size-3.5" /> {item.viewsCount || 0} views</span>
                  <span className="flex items-center gap-1"><Heart className="size-3.5" /> {item.favoritesCount || 0} saves</span>
                  <span className="flex items-center gap-1"><Star className="size-3.5" /> {item.reviewCount ? `${item.avgRating} (${item.reviewCount})` : 'No reviews'}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <Link to={`/listing/${item._id}/edit`} className="btn btn-secondary btn-sm">
                  <Pencil className="size-3.5" /> Edit
                </Link>
                <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => setToDelete(item)}>
                  <Trash2 className="size-3.5" /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={List}
          title="No listings yet"
          description="Create your first listing — AI can write the description for you."
          action={<Link to="/post" className="btn btn-primary"><PlusCircle className="size-4" /> Create listing</Link>}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={remove}
        loading={deleting}
        danger
        title="Delete listing?"
        description={`"${toDelete?.title}" will be permanently removed with its reviews. This cannot be undone.`}
        confirmLabel="Delete"
      />
    </>
  );
}
