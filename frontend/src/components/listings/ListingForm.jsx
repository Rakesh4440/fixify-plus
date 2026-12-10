import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, LocateFixed, Package, Sparkles, Wand2, Wrench, X } from 'lucide-react';
import { toast } from 'sonner';
import ListingImage from './ListingImage.jsx';
import { SegmentedControl, Spinner } from '../ui/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { writeListing } from '../../services/ai.js';
import { cn, ensurePlus91, imageUrl, priceLabel } from '../../lib/utils.js';
import { EMPTY_LISTING } from '../../lib/listingDefaults.js';


const CATEGORY_SUGGESTIONS = {
  service: ['plumber', 'electrician', 'cleaning', 'carpenter', 'painter', 'ac repair', 'appliance repair', 'pest control', 'cook', 'tutor', 'movers', 'mechanic'],
  rental: ['bike rental', 'car rental', 'camera rental', 'tools rental', 'event rental', 'furniture rental']
};

function validate(form) {
  const errors = {};
  if (form.title.trim().length < 3) errors.title = 'Add a clear title (3+ characters)';
  if (form.category.trim().length < 2) errors.category = 'Choose or type a category';
  if (!/^\+?\d{10,15}$/.test(form.contactNumber.replace(/[\s-]/g, ''))) errors.contactNumber = 'Enter a valid phone number';
  if (form.price !== '' && Number(form.price) < 0) errors.price = 'Price cannot be negative';
  if (form.pincode && !/^\d{6}$/.test(form.pincode)) errors.pincode = 'Pincode should be 6 digits';
  return errors;
}

function Section({ title, description, children }) {
  return (
    <section className="card p-6">
      <h2 className="text-base font-semibold">{title}</h2>
      {description ? <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p> : null}
      <div className="mt-5 grid gap-5">{children}</div>
    </section>
  );
}

export default function ListingForm({ initial = EMPTY_LISTING, submitLabel = 'Publish listing', onSubmit }) {
  const { user, isAdmin } = useAuth();
  const [form, setForm] = useState(() => ({
    ...EMPTY_LISTING,
    ...initial,
    contactNumber: initial.contactNumber || (user?.phone && user.phone !== '0000000000' ? ensurePlus91(user.phone) : '')
  }));
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(imageUrl(initial.photoPath));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAIBusy] = useState(false);
  const [aiResult, setAIResult] = useState(null);
  const [keywords, setKeywords] = useState('');
  const errors = useMemo(() => validate(form), [form]);

  useEffect(() => () => photo && URL.revokeObjectURL(preview), [photo, preview]);

  const update = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const err = (field) => touched && errors[field];

  function pickPhoto(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5 MB');
      return;
    }
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  }

  function detectLocation() {
    navigator.geolocation?.getCurrentPosition(
      (pos) => {
        update('latitude', pos.coords.latitude.toFixed(5));
        update('longitude', pos.coords.longitude.toFixed(5));
        toast.success('Location added — your listing will appear in "Nearby" searches');
      },
      () => toast.error('Could not access your location')
    );
  }

  async function generateWithAI() {
    if (!form.title.trim() && !form.category.trim()) {
      toast.error('Add a title or category first so the AI knows what to write about.');
      return;
    }
    setAIBusy(true);
    try {
      const result = await writeListing({
        title: form.title,
        category: form.category,
        type: form.type,
        keywords,
        city: form.city,
        ...(form.price !== '' ? { price: Number(form.price) } : {})
      });
      setAIResult(result);
      update('description', result.description);
      if (!form.title.trim() && result.title) update('title', result.title);
      toast.success(result.ai ? 'Description written by Gemini ✨' : 'Description drafted (AI key not configured, used a template)');
    } catch (error) {
      toast.error(error.message);
    } finally {
      setAIBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setTouched(true);
    if (Object.keys(errors).length) {
      toast.error('Please fix the highlighted fields');
      return;
    }

    const fd = new FormData();
    const payload = { ...form, contactNumber: ensurePlus91(form.contactNumber) };
    const skip = new Set(['photoPath']);
    if (!isAdmin) skip.add('isVerified');
    if (payload.type === 'service') ['rentalDurationUnit', 'itemCondition'].forEach((k) => skip.add(k));
    Object.entries(payload).forEach(([key, value]) => {
      if (skip.has(key) || value === undefined || value === null) return;
      fd.append(key, typeof value === 'boolean' ? String(value) : value);
    });
    if (photo) fd.append('photo', photo);

    setSaving(true);
    try {
      await onSubmit(fd);
    } finally {
      setSaving(false);
    }
  }

  const suggestions = CATEGORY_SUGGESTIONS[form.type] || [];

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" noValidate>
      <div className="space-y-6">
        <Section title="Basics" description="What are you offering?">
          <SegmentedControl
            value={form.type}
            onChange={(type) => update('type', type)}
            options={[
              { value: 'service', label: 'Service', icon: Wrench },
              { value: 'rental', label: 'Rental', icon: Package }
            ]}
          />

          <div>
            <label htmlFor="title" className="label">Title</label>
            <input
              id="title"
              className={cn('input', err('title') && 'input-error')}
              placeholder={form.type === 'rental' ? 'e.g. Royal Enfield Classic 350 for rent' : 'e.g. Emergency plumber — leaks, taps & drains'}
              value={form.title}
              onChange={(e) => update('title', e.target.value)}
              maxLength={120}
            />
            {err('title') ? <p className="field-error">{errors.title}</p> : null}
          </div>

          <div>
            <label htmlFor="category" className="label">Category</label>
            <input
              id="category"
              className={cn('input', err('category') && 'input-error')}
              placeholder="Type or pick below"
              value={form.category}
              onChange={(e) => update('category', e.target.value)}
              maxLength={60}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {suggestions.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => update('category', c)}
                  className={cn('badge cursor-pointer py-1 transition', form.category === c ? 'badge-brand ring-1 ring-brand-400' : 'badge-slate hover:bg-slate-200 dark:hover:bg-slate-700')}
                >
                  {c}
                </button>
              ))}
            </div>
            {err('category') ? <p className="field-error">{errors.category}</p> : null}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="price" className="label">Price (₹)</label>
              <input id="price" type="number" min="0" className={cn('input', err('price') && 'input-error')} placeholder="e.g. 499" value={form.price ?? ''} onChange={(e) => update('price', e.target.value)} />
              {err('price') ? <p className="field-error">{errors.price}</p> : <p className="hint">{form.type === 'rental' ? 'Price per rental period' : 'Starting price / visiting charge'}</p>}
            </div>
            {form.type === 'rental' ? (
              <div>
                <label htmlFor="unit" className="label">Rented per</label>
                <select id="unit" className="input" value={form.rentalDurationUnit || 'day'} onChange={(e) => update('rentalDurationUnit', e.target.value)}>
                  <option value="hour">Hour</option>
                  <option value="day">Day</option>
                  <option value="week">Week</option>
                  <option value="month">Month</option>
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="serviceType" className="label">Service type</label>
                <input id="serviceType" className="input" placeholder="e.g. repair, installation, monthly" value={form.serviceType || ''} onChange={(e) => update('serviceType', e.target.value)} />
              </div>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="availability" className="label">Availability</label>
              <input id="availability" className="input" placeholder="e.g. Mon–Sat, 9 AM – 7 PM" value={form.availability || ''} onChange={(e) => update('availability', e.target.value)} />
            </div>
            {form.type === 'rental' ? (
              <div>
                <label htmlFor="condition" className="label">Condition</label>
                <select id="condition" className="input" value={form.itemCondition || ''} onChange={(e) => update('itemCondition', e.target.value)}>
                  <option value="">Select</option>
                  <option>Like new</option>
                  <option>Excellent</option>
                  <option>Good</option>
                  <option>Fair</option>
                </select>
              </div>
            ) : null}
          </div>
        </Section>

        <Section title="Description" description="Tell customers what's included, your experience and how to book.">
          <div className="rounded-2xl border border-violet-200 bg-linear-to-r from-violet-50 to-fuchsia-50 p-4 dark:border-violet-500/30 dark:from-violet-500/10 dark:to-fuchsia-500/10">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label htmlFor="keywords" className="flex items-center gap-1.5 text-sm font-semibold text-violet-800 dark:text-violet-200">
                  <Sparkles className="size-4" /> Write it with AI
                </label>
                <input
                  id="keywords"
                  className="input mt-2 bg-white/80"
                  placeholder="Optional notes: 8 yrs experience, same-day visits, spare parts included…"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  maxLength={500}
                />
              </div>
              <button type="button" className="btn btn-ai" onClick={generateWithAI} disabled={aiBusy}>
                {aiBusy ? <Spinner /> : <Wand2 className="size-4" />} {form.description ? 'Rewrite' : 'Generate'}
              </button>
            </div>
            {aiResult?.tags?.length || aiResult?.priceHint ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {aiResult.tags?.map((tag) => (
                  <span key={tag} className="badge bg-white/70 text-violet-700 dark:bg-slate-900/50 dark:text-violet-300">#{tag}</span>
                ))}
                {aiResult.priceHint ? <span className="text-violet-700 dark:text-violet-300">Typical price: {aiResult.priceHint}</span> : null}
              </div>
            ) : null}
          </div>

          <textarea
            id="description"
            rows={7}
            className="input resize-y"
            placeholder="Describe your service or item…"
            value={form.description || ''}
            onChange={(e) => update('description', e.target.value)}
            maxLength={2000}
          />
          <p className="-mt-3 text-right text-xs text-slate-400">{(form.description || '').length}/2000</p>
        </Section>

        <Section title="Location & contact" description="Customers search by city and area — and nearby using coordinates.">
          <div>
            <label htmlFor="contact" className="label">Contact number (WhatsApp & calls)</label>
            <input
              id="contact"
              type="tel"
              className={cn('input', err('contactNumber') && 'input-error')}
              placeholder="+91 98765 43210"
              value={form.contactNumber}
              onChange={(e) => update('contactNumber', e.target.value)}
              onBlur={(e) => e.target.value && update('contactNumber', ensurePlus91(e.target.value))}
            />
            {err('contactNumber') ? <p className="field-error">{errors.contactNumber}</p> : null}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="city" className="label">City</label>
              <input id="city" className="input" placeholder="Bengaluru" value={form.city || ''} onChange={(e) => update('city', e.target.value)} />
            </div>
            <div>
              <label htmlFor="area" className="label">Area / locality</label>
              <input id="area" className="input" placeholder="HSR Layout" value={form.area || ''} onChange={(e) => update('area', e.target.value)} />
            </div>
            <div>
              <label htmlFor="state" className="label">State</label>
              <input id="state" className="input" placeholder="Karnataka" value={form.state || ''} onChange={(e) => update('state', e.target.value)} />
            </div>
            <div>
              <label htmlFor="pincode" className="label">Pincode</label>
              <input id="pincode" inputMode="numeric" className={cn('input', err('pincode') && 'input-error')} placeholder="560102" value={form.pincode || ''} onChange={(e) => update('pincode', e.target.value)} />
              {err('pincode') ? <p className="field-error">{errors.pincode}</p> : null}
            </div>
          </div>
          <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center dark:bg-slate-800/50">
            <div className="flex-1 text-sm">
              <p className="font-semibold">Map coordinates</p>
              <p className="text-slate-500">{form.latitude && form.longitude ? `${form.latitude}, ${form.longitude}` : 'Optional — enables distance sorting for customers nearby.'}</p>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={detectLocation}>
              <LocateFixed className="size-3.5" /> Use my location
            </button>
          </div>
        </Section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-20 lg:self-start">
        <section className="card p-5">
          <p className="text-sm font-semibold">Photo</p>
          <label className="mt-3 block cursor-pointer overflow-hidden rounded-xl border-2 border-dashed border-slate-300 transition hover:border-brand-400 dark:border-slate-700">
            {preview ? (
              <div className="relative">
                <img src={preview} alt="Preview" className="aspect-[4/3] w-full object-cover" />
                <button
                  type="button"
                  className="absolute top-2 right-2 rounded-full bg-slate-900/70 p-1.5 text-white"
                  onClick={(e) => {
                    e.preventDefault();
                    setPhoto(null);
                    setPreview('');
                  }}
                  aria-label="Remove photo"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <div className="grid aspect-[4/3] place-items-center text-center">
                <div>
                  <ImagePlus className="mx-auto size-8 text-slate-400" />
                  <p className="mt-2 text-sm font-medium">Upload a photo</p>
                  <p className="text-xs text-slate-500">JPG, PNG or WEBP · max 5 MB</p>
                </div>
              </div>
            )}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pickPhoto} />
          </label>
        </section>

        <section className="card overflow-hidden">
          <p className="px-5 pt-4 text-xs font-semibold tracking-wide text-slate-500 uppercase">Live preview</p>
          <div className="p-5">
            <div className="overflow-hidden rounded-xl ring-1 ring-slate-200 dark:ring-slate-800">
              {preview ? <img src={preview} alt="" className="aspect-[16/10] w-full object-cover" /> : <ListingImage listing={form} className="aspect-[16/10] w-full" iconClass="size-10" />}
              <div className="p-3">
                <p className="text-xs text-slate-500">{form.category || 'Category'}</p>
                <p className="line-clamp-2 font-semibold">{form.title || 'Your listing title'}</p>
                <p className="mt-1 text-sm font-bold">{priceLabel({ ...form, price: form.price === '' ? undefined : Number(form.price) })}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="card space-y-3 p-5">
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-brand-600" checked={Boolean(form.isCommunityPosted)} onChange={(e) => update('isCommunityPosted', e.target.checked)} />
            <span>
              <span className="font-semibold">Community recommendation</span>
              <span className="block text-slate-500">I'm listing a provider I personally recommend.</span>
            </span>
          </label>
          {isAdmin ? (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-0.5 size-4 accent-brand-600" checked={Boolean(form.isVerified)} onChange={(e) => update('isVerified', e.target.checked)} />
              <span>
                <span className="font-semibold">Verified (admin)</span>
                <span className="block text-slate-500">Show the verified badge on this listing.</span>
              </span>
            </label>
          ) : null}
          <button type="submit" className="btn btn-primary btn-lg w-full" disabled={saving}>
            {saving ? <Spinner /> : null} {submitLabel}
          </button>
        </section>
      </aside>
    </form>
  );
}
