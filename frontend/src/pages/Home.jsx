import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  Briefcase,
  CalendarCheck,
  LocateFixed,
  MapPin,
  MessageSquare,
  Package,
  Search,
  SearchX,
  SlidersHorizontal,
  Sparkles,
  Star,
  WandSparkles,
  Wrench,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import ListingCard, { ListingCardSkeleton } from '../components/listings/ListingCard.jsx';
import { categoryIcon } from '../lib/categoryIcon.js';
import { EmptyState, SegmentedControl, Spinner } from '../components/ui/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';
import { getAIStatus, smartSearch } from '../services/ai.js';
import { capitalize, cn, formatINR } from '../lib/utils.js';

const EMPTY_FILTERS = { q: '', type: '', city: '', area: '', pincode: '', sort: 'newest', minPrice: '', maxPrice: '' };
const PAGE_SIZE = 12;

const AI_EXAMPLES = [
  'My kitchen sink is leaking, need someone today',
  'Cheap bike rental in Koramangala for the weekend',
  'Top rated electrician in Bengaluru under ₹500',
  'Deep cleaning for a 2BHK in HSR Layout'
];

const FALLBACK_CATEGORIES = ['plumber', 'electrician', 'cleaning', 'ac repair', 'cook', 'tutor', 'bike rental', 'camera rental'].map((name) => ({ name }));

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'rating', label: 'Top rated' },
  { value: 'popular', label: 'Most viewed' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' }
];

function Hero({ onSearch, onAISearch, aiLoading, aiEnabled, initialQuery }) {
  const [mode, setMode] = useState('search');
  const [q, setQ] = useState(initialQuery || '');
  const [city, setCity] = useState('');
  const [aiQuery, setAIQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [exampleIndex, setExampleIndex] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setExampleIndex((i) => (i + 1) % AI_EXAMPLES.length), 3500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (mode !== 'search' || q.trim().length < 2) {
      setSuggestions([]);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api('/listings/suggestions', { query: { q }, signal: controller.signal, token: null })
        .then((data) => setSuggestions(data.suggestions || []))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, mode]);

  function submit(e) {
    e.preventDefault();
    setSuggestions([]);
    if (mode === 'ai') onAISearch(aiQuery.trim());
    else onSearch({ q: q.trim(), city: city.trim() });
  }

  return (
    <section className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 size-[640px] -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl dark:bg-brand-500/15" />
      <div className="pointer-events-none absolute top-20 -right-40 size-96 rounded-full bg-fuchsia-400/20 blur-3xl dark:bg-fuchsia-500/10" />

      <div className="container-page relative pt-14 pb-16 sm:pt-20 sm:pb-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="badge badge-brand mx-auto px-3 py-1 ring-1 ring-brand-500/20">
            <Sparkles className="size-3.5" /> Now with Fixify AI — describe your problem, get the right pro
          </span>
          <h1 className="mt-6 text-4xl leading-[1.1] font-extrabold tracking-tight text-slate-900 sm:text-6xl dark:text-white">
            Trusted local help,{' '}
            <span className="bg-linear-to-r from-brand-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-brand-400 dark:via-violet-400 dark:to-fuchsia-400">
              one search away
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600 dark:text-slate-300">
            Book verified plumbers, electricians, cleaners and tutors — or rent bikes, cameras and tools from people nearby.
          </p>
        </div>

        <form onSubmit={submit} className="relative mx-auto mt-10 max-w-3xl">
          <div className="mb-3 flex justify-center">
            <SegmentedControl
              value={mode}
              onChange={setMode}
              options={[
                { value: 'search', label: 'Search', icon: Search },
                { value: 'ai', label: 'Ask AI', icon: WandSparkles }
              ]}
            />
          </div>

          <div
            className={cn(
              'card flex flex-col gap-2 p-2 shadow-xl shadow-slate-900/5 sm:flex-row sm:items-center dark:shadow-black/40',
              mode === 'ai' && 'ring-2 ring-violet-500/40'
            )}
          >
            {mode === 'search' ? (
              <>
                <div className="relative flex flex-1 items-center">
                  <Search className="pointer-events-none absolute left-4 size-5 text-slate-400" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="What do you need? e.g. plumber, bike, tutor"
                    className="w-full rounded-xl bg-transparent py-3 pr-3 pl-12 text-base outline-none placeholder:text-slate-400"
                    aria-label="Search listings"
                  />
                </div>
                <div className="hidden h-8 w-px bg-slate-200 sm:block dark:bg-slate-700" />
                <div className="relative flex items-center sm:w-48">
                  <MapPin className="pointer-events-none absolute left-4 size-5 text-slate-400 sm:left-3" />
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="w-full rounded-xl bg-transparent py-3 pr-3 pl-12 text-base outline-none placeholder:text-slate-400 sm:pl-10"
                    aria-label="City"
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-lg">
                  <Search className="size-4" /> Search
                </button>
              </>
            ) : (
              <>
                <div className="relative flex flex-1 items-center">
                  <Sparkles className="pointer-events-none absolute left-4 size-5 text-violet-500" />
                  <input
                    value={aiQuery}
                    onChange={(e) => setAIQuery(e.target.value)}
                    placeholder={AI_EXAMPLES[exampleIndex]}
                    className="w-full rounded-xl bg-transparent py-3 pr-3 pl-12 text-base outline-none placeholder:text-slate-400"
                    aria-label="Describe what you need"
                    autoFocus
                  />
                </div>
                <button type="submit" className="btn btn-ai btn-lg" disabled={aiLoading || aiQuery.trim().length < 2}>
                  {aiLoading ? <Spinner /> : <WandSparkles className="size-4" />} Find with AI
                </button>
              </>
            )}
          </div>

          {suggestions.length ? (
            <div className="absolute inset-x-2 z-20 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setQ(s);
                    setSuggestions([]);
                    onSearch({ q: s, city: city.trim() });
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Search className="size-4 text-slate-400" /> {s}
                </button>
              ))}
            </div>
          ) : null}

          {mode === 'ai' ? (
            <p className="mt-3 text-center text-xs text-slate-500">
              {aiEnabled ? 'Powered by Google Gemini — ' : 'Smart mode — '}
              we turn your sentence into the right filters. Try: “{AI_EXAMPLES[(exampleIndex + 1) % AI_EXAMPLES.length]}”
            </p>
          ) : null}
        </form>
      </div>
    </section>
  );
}

function StatsStrip() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    api('/listings/stats', { token: null }).then(setStats).catch(() => {});
  }, []);

  const items = [
    { label: 'Active listings', value: stats?.listings },
    { label: 'Local providers', value: stats?.providers },
    { label: 'Cities covered', value: stats?.cities },
    { label: 'Average rating', value: stats?.avgRating ? `${stats.avgRating} ★` : null }
  ];

  return (
    <div className="container-page -mt-4">
      <div className="card grid grid-cols-2 divide-slate-100 sm:grid-cols-4 sm:divide-x dark:divide-slate-800">
        {items.map((item) => (
          <div key={item.label} className="px-6 py-5 text-center">
            <p className="text-2xl font-extrabold tracking-tight tabular-nums">{item.value ?? '—'}</p>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function FeatureBand() {
  const features = [
    { icon: Bot, title: 'AI assistant', text: 'Describe a problem in plain words. Fixify AI suggests the right professional, safety tips and matching listings.' },
    { icon: WandSparkles, title: 'Natural-language search', text: '“Cheap bike for the weekend in Koramangala” becomes precise filters instantly.' },
    { icon: Star, title: 'Review summaries', text: 'AI condenses dozens of reviews into pros, cons and an overall sentiment.' },
    { icon: MessageSquare, title: 'Smart replies', text: 'One-tap reply suggestions in chat help providers respond faster and win more bookings.' }
  ];

  return (
    <section className="container-page mt-24">
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-slate-900 via-indigo-950 to-violet-950 px-6 py-14 text-white sm:px-12">
        <div className="bg-grid absolute inset-0 opacity-20" />
        <div className="absolute -top-24 -right-24 size-80 rounded-full bg-fuchsia-500/30 blur-3xl" />
        <div className="relative grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-center">
          <div>
            <span className="badge bg-white/10 text-violet-200 ring-1 ring-white/20">
              <Sparkles className="size-3.5" /> Fixify AI
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">An assistant that actually knows your neighbourhood</h2>
            <p className="mt-4 text-indigo-200">
              Built on Google Gemini with retrieval over live listings, so recommendations are always real providers you can book.
            </p>
            <button type="button" className="btn btn-lg mt-8 bg-white text-slate-900 hover:bg-indigo-50" onClick={() => window.dispatchEvent(new Event('assistant:open'))}>
              <Bot className="size-4" /> Try the assistant
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10 backdrop-blur">
                <div className="grid size-10 place-items-center rounded-xl bg-linear-to-br from-violet-500 to-fuchsia-500">
                  <f.icon className="size-5" />
                </div>
                <h3 className="mt-4 font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-indigo-200/90">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { icon: Search, title: 'Search or ask AI', text: 'Filter by city, area, price and rating — or just describe what you need.' },
    { icon: MessageSquare, title: 'Chat & compare', text: 'Message providers in real time, read reviews and check verified badges.' },
    { icon: CalendarCheck, title: 'Book & review', text: 'Request a slot, track it in your dashboard and leave a review after.' }
  ];
  return (
    <section className="container-page mt-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="section-title">How Fixify+ works</h2>
        <p className="mt-3 text-slate-500 dark:text-slate-400">From problem to solved in three simple steps.</p>
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {steps.map((step, index) => (
          <div key={step.title} className="card relative p-6">
            <span className="absolute top-6 right-6 text-5xl font-extrabold text-slate-100 dark:text-slate-800">{index + 1}</span>
            <div className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
              <step.icon className="size-6" />
            </div>
            <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{step.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function ProviderCTA() {
  const { canPostListings } = useAuth();
  return (
    <section className="container-page mt-24">
      <div className="card flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-10">
        <div className="flex gap-5">
          <div className="hidden size-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 sm:grid dark:bg-emerald-500/10 dark:text-emerald-300">
            <Briefcase className="size-7" />
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Offer a service or rent out your gear</h2>
            <p className="mt-2 max-w-xl text-slate-500 dark:text-slate-400">
              Create a listing in two minutes — our AI writes the description for you. Get booking requests, chat with customers and grow your reviews.
            </p>
          </div>
        </div>
        <Link to={canPostListings ? '/post' : '/register?role=provider'} className="btn btn-primary btn-lg shrink-0">
          {canPostListings ? 'Post a listing' : 'Become a provider'} <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}

export default function Home() {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState(() => ({ ...EMPTY_FILTERS, q: params.get('q') || '', type: params.get('type') || '' }));
  const [nearby, setNearby] = useState(null);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [showFilters, setShowFilters] = useState(false);
  const [aiLoading, setAILoading] = useState(false);
  const [aiInsight, setAIInsight] = useState(null);
  const [aiEnabled, setAIEnabled] = useState(false);
  const resultsRef = useRef(null);
  const sentinelRef = useRef(null);
  const requestRef = useRef(0);

  const fetchPage = useCallback(async (activeFilters, nextPage, near) => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError('');
    try {
      const data = await api('/listings', {
        query: { ...activeFilters, page: nextPage, limit: PAGE_SIZE, ...(near ? { nearLat: near.lat, nearLng: near.lng } : {}) }
      });
      if (requestId !== requestRef.current) return;
      setItems((current) => (nextPage === 1 ? data.items || [] : [...current, ...(data.items || [])]));
      setPage(nextPage);
      setPages(data.pages || 1);
      setTotal(data.total || 0);
    } catch (err) {
      if (requestId === requestRef.current) setError(err.message);
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPage(filters, 1, nearby);
    api('/listings/categories', { token: null })
      .then((data) => data.categories?.length && setCategories(data.categories))
      .catch(() => {});
    getAIStatus().then((s) => setAIEnabled(Boolean(s.enabled)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Infinite scroll
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loading && page < pages) fetchPage(filters, page + 1, nearby);
      },
      { rootMargin: '400px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [loading, page, pages, filters, nearby, fetchPage]);

  function apply(next, { scroll = true, keepInsight = false } = {}) {
    const merged = { ...filters, ...next };
    setFilters(merged);
    if (!keepInsight) setAIInsight(null);
    fetchPage(merged, 1, nearby);
    const urlParams = {};
    if (merged.q) urlParams.q = merged.q;
    if (merged.type) urlParams.type = merged.type;
    setParams(urlParams, { replace: true });
    if (scroll) resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function runAISearch(text) {
    if (!text) return;
    setAILoading(true);
    try {
      const result = await smartSearch(text);
      const next = { ...EMPTY_FILTERS, ...result.filters };
      setAIInsight({ query: text, explanation: result.explanation, filters: result.filters, ai: result.ai });
      setFilters(next);
      fetchPage(next, 1, nearby);
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAILoading(false);
    }
  }

  function toggleNearby() {
    if (nearby) {
      setNearby(null);
      fetchPage(filters, 1, null);
      return;
    }
    if (!navigator.geolocation) {
      toast.error('Location is not supported by your browser');
      return;
    }
    toast.loading('Finding listings near you…', { id: 'geo' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const near = { lat: position.coords.latitude, lng: position.coords.longitude };
        setNearby(near);
        fetchPage(filters, 1, near);
        toast.success('Sorted by distance from you', { id: 'geo' });
      },
      () => toast.error('Could not get your location. Check browser permissions.', { id: 'geo' }),
      { timeout: 10000 }
    );
  }

  const activeChips = [
    filters.q && { key: 'q', label: `“${filters.q}”` },
    filters.type && { key: 'type', label: capitalize(filters.type) },
    filters.city && { key: 'city', label: filters.city },
    filters.area && { key: 'area', label: filters.area },
    filters.pincode && { key: 'pincode', label: filters.pincode },
    filters.minPrice && { key: 'minPrice', label: `Min ${formatINR(filters.minPrice)}` },
    filters.maxPrice && { key: 'maxPrice', label: `Max ${formatINR(filters.maxPrice)}` }
  ].filter(Boolean);

  return (
    <>
      <Hero
        onSearch={({ q, city }) => apply({ q, city })}
        onAISearch={runAISearch}
        aiLoading={aiLoading}
        aiEnabled={aiEnabled}
        initialQuery={filters.q}
      />

      <StatsStrip />

      {/* Categories */}
      <section className="container-page mt-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">Popular categories</h2>
            <p className="mt-1 text-slate-500 dark:text-slate-400">Jump straight to what people book most.</p>
          </div>
        </div>
        <div className="mt-6 flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">
          {categories.map((category) => {
            const Icon = categoryIcon(category.name);
            const active = filters.q?.toLowerCase() === category.name.toLowerCase();
            return (
              <button
                key={category.name}
                type="button"
                onClick={() => apply({ q: active ? '' : category.name, type: '' })}
                className={cn(
                  'flex shrink-0 items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition',
                  active
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                )}
              >
                <Icon className="size-4.5" />
                {capitalize(category.name)}
                {category.count ? <span className="text-xs font-medium text-slate-400">{category.count}</span> : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* Results */}
      <section ref={resultsRef} className="container-page mt-14 scroll-mt-20">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="section-title">{filters.q ? `Results for “${filters.q}”` : 'Explore listings'}</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {loading && !items.length ? 'Loading…' : `${total} listing${total === 1 ? '' : 's'} found`}
              {nearby ? ' · sorted by distance' : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              value={filters.type}
              onChange={(type) => apply({ type }, { scroll: false })}
              options={[
                { value: '', label: 'All' },
                { value: 'service', label: 'Services', icon: Wrench },
                { value: 'rental', label: 'Rentals', icon: Package }
              ]}
            />
            <select
              className="input w-auto py-2"
              value={filters.sort}
              onChange={(e) => apply({ sort: e.target.value }, { scroll: false })}
              aria-label="Sort by"
              disabled={Boolean(nearby)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <button type="button" className={cn('btn', nearby ? 'btn-primary' : 'btn-secondary')} onClick={toggleNearby}>
              <LocateFixed className="size-4" /> {nearby ? 'Near me' : 'Nearby'}
            </button>
            <button type="button" className={cn('btn', showFilters ? 'btn-primary' : 'btn-secondary')} onClick={() => setShowFilters((v) => !v)}>
              <SlidersHorizontal className="size-4" /> Filters
            </button>
          </div>
        </div>

        {showFilters ? (
          <form
            className="card mt-4 grid animate-slide-up gap-4 p-4 sm:grid-cols-2 lg:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              apply(data, { scroll: false });
            }}
          >
            <div className="lg:col-span-1">
              <label className="label" htmlFor="f-city">City</label>
              <input id="f-city" name="city" className="input" defaultValue={filters.city} placeholder="Bengaluru" />
            </div>
            <div>
              <label className="label" htmlFor="f-area">Area</label>
              <input id="f-area" name="area" className="input" defaultValue={filters.area} placeholder="HSR Layout" />
            </div>
            <div>
              <label className="label" htmlFor="f-pin">Pincode</label>
              <input id="f-pin" name="pincode" className="input" defaultValue={filters.pincode} placeholder="560102" inputMode="numeric" />
            </div>
            <div>
              <label className="label" htmlFor="f-min">Min price (₹)</label>
              <input id="f-min" name="minPrice" type="number" min="0" className="input" defaultValue={filters.minPrice} />
            </div>
            <div>
              <label className="label" htmlFor="f-max">Max price (₹)</label>
              <input id="f-max" name="maxPrice" type="number" min="0" className="input" defaultValue={filters.maxPrice} />
            </div>
            <div className="flex items-end gap-2">
              <button type="submit" className="btn btn-primary flex-1">Apply</button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setShowFilters(false);
                  apply({ ...EMPTY_FILTERS }, { scroll: false });
                }}
              >
                Reset
              </button>
            </div>
          </form>
        ) : null}

        {aiInsight ? (
          <div className="mt-4 flex animate-slide-up flex-col gap-3 rounded-2xl border border-violet-200 bg-linear-to-r from-violet-50 to-fuchsia-50 p-4 sm:flex-row sm:items-center dark:border-violet-500/30 dark:from-violet-500/10 dark:to-fuchsia-500/10">
            <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-violet-600 to-fuchsia-600 text-white">
              <Sparkles className="size-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-violet-900 dark:text-violet-200">
                {aiInsight.explanation || `AI understood: “${aiInsight.query}”`}
              </p>
              <p className="text-xs text-violet-700/80 dark:text-violet-300/80">
                {aiInsight.ai ? 'Interpreted by Gemini' : 'Interpreted by smart keyword matching'} · filters applied below
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => apply({ ...EMPTY_FILTERS }, { scroll: false })}>
              <X className="size-3.5" /> Clear
            </button>
          </div>
        ) : null}

        {activeChips.length && !aiInsight ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => apply({ [chip.key]: '' }, { scroll: false })}
                className="badge badge-brand gap-1.5 py-1 pr-2 hover:bg-brand-100"
              >
                {chip.label} <X className="size-3" />
              </button>
            ))}
            <button type="button" className="text-xs font-semibold text-slate-500 hover:text-slate-800" onClick={() => apply({ ...EMPTY_FILTERS }, { scroll: false })}>
              Clear all
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}{' '}
            <button type="button" className="font-semibold underline" onClick={() => fetchPage(filters, 1, nearby)}>
              Retry
            </button>
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((item) => (
            <ListingCard key={item._id} item={item} />
          ))}
          {loading ? Array.from({ length: items.length ? 4 : 8 }).map((_, i) => <ListingCardSkeleton key={`s-${i}`} />) : null}
        </div>

        {!loading && !items.length && !error ? (
          <EmptyState
            className="mt-6"
            icon={SearchX}
            title="No listings match your search"
            description="Try a different keyword or city — or ask Fixify AI to help you figure out what you need."
            action={
              <div className="flex gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => apply({ ...EMPTY_FILTERS }, { scroll: false })}>
                  Clear filters
                </button>
                <button type="button" className="btn btn-ai" onClick={() => window.dispatchEvent(new Event('assistant:open'))}>
                  <Sparkles className="size-4" /> Ask AI
                </button>
              </div>
            }
          />
        ) : null}

        {page < pages ? <div ref={sentinelRef} className="h-10" /> : null}
        {!loading && items.length && page >= pages ? (
          <p className="mt-10 flex items-center justify-center gap-2 text-sm text-slate-400">
            <BadgeCheck className="size-4" /> You've seen all {total} listings
          </p>
        ) : null}
      </section>

      <FeatureBand />
      <HowItWorks />
      <ProviderCTA />
    </>
  );
}
