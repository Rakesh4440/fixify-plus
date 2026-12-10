import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import ListingForm from '../components/listings/ListingForm.jsx';
import { EMPTY_LISTING } from '../lib/listingDefaults.js';
import { PageLoader } from '../components/ui/index.jsx';
import Forbidden from './Forbidden.jsx';
import { api } from '../services/api.js';

export default function EditListing() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [listing, setListing] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/listings/${id}`)
      .then(setListing)
      .catch((err) => setError(err.message));
  }, [id]);

  if (error) return <div className="container-page py-16 text-center text-rose-600">{error}</div>;
  if (!listing) return <PageLoader label="Loading listing…" />;
  if (!listing.permissions?.canEdit) return <Forbidden />;

  const initial = Object.fromEntries(Object.keys(EMPTY_LISTING).map((key) => [key, listing[key] ?? EMPTY_LISTING[key]]));

  async function save(fd) {
    try {
      await api(`/listings/${id}`, { method: 'PUT', body: fd });
      toast.success('Listing updated');
      navigate(`/listing/${id}`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="container-page py-10">
      <Link to={`/listing/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
        <ArrowLeft className="size-4" /> Back to listing
      </Link>
      <h1 className="mt-4 mb-8 text-3xl font-bold tracking-tight">Edit listing</h1>
      <ListingForm initial={initial} submitLabel="Save changes" onSubmit={save} />
    </div>
  );
}
