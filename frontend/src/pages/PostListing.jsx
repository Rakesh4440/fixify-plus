import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeIndianRupee, Briefcase, CalendarCheck, MessageSquare } from 'lucide-react';
import { toast } from 'sonner';
import ListingForm from '../components/listings/ListingForm.jsx';
import { Spinner } from '../components/ui/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

function BecomeProvider() {
  const { applySession } = useAuth();
  const [loading, setLoading] = useState(false);

  async function upgrade() {
    setLoading(true);
    try {
      const data = await api('/auth/become-provider', { method: 'POST' });
      applySession(data);
      toast.success('You are now a provider! Create your first listing below.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  const perks = [
    { icon: BadgeIndianRupee, title: 'Earn from your skills', text: 'List services or rent out things you own.' },
    { icon: CalendarCheck, title: 'Manage bookings', text: 'Accept, reject and complete requests in one dashboard.' },
    { icon: MessageSquare, title: 'Chat with customers', text: 'Real-time messaging with AI reply suggestions.' }
  ];

  return (
    <div className="container-page max-w-3xl py-16">
      <div className="card overflow-hidden">
        <div className="bg-linear-to-br from-brand-600 to-violet-700 px-8 py-10 text-white">
          <Briefcase className="size-10" />
          <h1 className="mt-4 text-3xl font-bold tracking-tight">Become a provider</h1>
          <p className="mt-2 text-indigo-100">Your account is a customer account. Switch to a provider account to post services and rentals.</p>
        </div>
        <div className="grid gap-6 p-8 sm:grid-cols-3">
          {perks.map((perk) => (
            <div key={perk.title}>
              <perk.icon className="size-6 text-brand-600" />
              <p className="mt-3 font-semibold">{perk.title}</p>
              <p className="mt-1 text-sm text-slate-500">{perk.text}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center gap-2 border-t border-slate-100 p-6 dark:border-slate-800">
          <button type="button" className="btn btn-primary btn-lg" onClick={upgrade} disabled={loading}>
            {loading ? <Spinner /> : null} Upgrade to provider — it's free
          </button>
          <p className="text-xs text-slate-500">You can still book services as a customer.</p>
        </div>
      </div>
    </div>
  );
}

export default function PostListing() {
  const { canPostListings } = useAuth();
  const navigate = useNavigate();

  if (!canPostListings) return <BecomeProvider />;

  async function create(fd) {
    try {
      const listing = await api('/listings', { method: 'POST', body: fd });
      toast.success('Your listing is live! 🎉');
      navigate(`/listing/${listing._id}`);
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <div className="container-page py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Create a listing</h1>
        <p className="mt-2 text-slate-500 dark:text-slate-400">Takes about 2 minutes. Let AI write the description if you like.</p>
      </div>
      <ListingForm onSubmit={create} />
    </div>
  );
}
