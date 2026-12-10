import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardHeader } from './DashboardLayout.jsx';
import ListingCard, { ListingCardSkeleton } from '../../components/listings/ListingCard.jsx';
import { EmptyState } from '../../components/ui/index.jsx';
import { api } from '../../services/api.js';

export default function Saved() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/listings/saved')
      .then((data) => setItems(data.items || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <DashboardHeader title="Saved listings" description="Services and rentals you bookmarked for later." />
      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <ListingCardSkeleton key={i} />
          ))}
        </div>
      ) : items.length ? (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <ListingCard
              key={item._id}
              item={item}
              onFavoriteChange={(id, isFavorite) => !isFavorite && setItems((list) => list.filter((l) => l._id !== id))}
            />
          ))}
        </div>
      ) : (
        <EmptyState icon={Heart} title="Nothing saved yet" description="Tap the heart on any listing to save it here." action={<Link to="/" className="btn btn-primary">Explore listings</Link>} />
      )}
    </>
  );
}
