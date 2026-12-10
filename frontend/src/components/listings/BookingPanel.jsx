import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarCheck, CircleCheck, Clock, LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { priceLabel } from '../../lib/utils.js';
import { Spinner } from '../ui/index.jsx';

function minDateTime() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function BookingPanel({ listing }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [booked, setBooked] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await api('/bookings', { method: 'POST', body: { listingId: listing._id, date: new Date(date).toISOString(), notes } });
      setBooked(true);
      toast.success('Booking request sent!', { description: 'The provider will confirm shortly. Track it in your dashboard.' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card p-5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-2xl font-extrabold tracking-tight">{priceLabel(listing)}</p>
        {listing.availability ? (
          <span className="flex items-center gap-1 text-xs text-slate-500">
            <Clock className="size-3.5" /> {listing.availability}
          </span>
        ) : null}
      </div>

      {booked ? (
        <div className="mt-5 rounded-xl bg-emerald-50 p-4 text-center dark:bg-emerald-500/10">
          <CircleCheck className="mx-auto size-8 text-emerald-600" />
          <p className="mt-2 font-semibold text-emerald-800 dark:text-emerald-300">Request sent</p>
          <p className="text-sm text-emerald-700/80 dark:text-emerald-300/80">We'll notify you when the provider responds.</p>
          <Link to="/dashboard/bookings" className="btn btn-secondary btn-sm mt-3">View my bookings</Link>
        </div>
      ) : !isAuthenticated ? (
        <div className="mt-5">
          <p className="text-sm text-slate-500">Sign in to request a booking and chat with the provider.</p>
          <Link to="/login" state={{ from: location }} className="btn btn-primary mt-3 w-full">
            <LogIn className="size-4" /> Sign in to book
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-5 space-y-3">
          <div>
            <label htmlFor="booking-date" className="label">Preferred date & time</label>
            <input id="booking-date" type="datetime-local" className="input" min={minDateTime()} value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="booking-notes" className="label">Notes for the provider</label>
            <textarea
              id="booking-notes"
              rows={3}
              className="input resize-none"
              placeholder="Address, problem details, special requests…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-lg w-full" disabled={loading || !date}>
            {loading ? <Spinner /> : <CalendarCheck className="size-4" />} Request booking
          </button>
          <p className="text-center text-xs text-slate-500">No payment now — confirm details with the provider first.</p>
        </form>
      )}
    </section>
  );
}
