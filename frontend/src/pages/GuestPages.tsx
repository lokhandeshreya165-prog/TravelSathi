import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bookmark,
  Building2,
  Compass,
  Gem,
  Mail,
  MapPin,
  Search,
  Sparkles,
  Star,
  Store,
  Users,
  Wallet,
} from 'lucide-react';
import { api } from '../services/api';
import type { Business, Destination, HiddenGem, Hotel } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthGateModal, Badge, Card, SkeletonCard } from '../components/ui/Common';

export const ExploreGuestPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [gateFeature, setGateFeature] = useState<string | null>(null);

  const { data: dests, isLoading: loadingDests } = useQuery({
    queryKey: ['guest-destinations', search, category],
    queryFn: async () => {
      const p = new URLSearchParams({ page_size: '12' });
      if (search) p.set('q', search);
      if (category) p.set('category', category);
      return (await api.get<{ items: Destination[] }>(`/destinations?${p.toString()}`)).data.items;
    },
  });

  const { data: gems } = useQuery({
    queryKey: ['guest-gems'],
    queryFn: async () => (await api.get<HiddenGem[]>('/hidden-gems')).data.slice(0, 3),
  });

  const { data: hotels } = useQuery({
    queryKey: ['guest-hotels'],
    queryFn: async () => (await api.get<Hotel[]>('/hotels')).data.slice(0, 3),
  });

  const { data: businesses } = useQuery({
    queryKey: ['guest-biz'],
    queryFn: async () => (await api.get<Business[]>('/businesses')).data.slice(0, 3),
  });

  const { data: samplesData } = useQuery({
    queryKey: ['guest-sample-itineraries'],
    queryFn: async () => (await api.get<{ samples: any[] }>('/trip-planner/samples')).data.samples,
  });

  const handleRestricted = async (featureName: string, actionIfAuthed?: () => Promise<void>) => {
    if (!user) {
      setGateFeature(featureName);
      return;
    }
    if (actionIfAuthed) await actionIfAuthed();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-14">
      {/* Guest Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-skyBlue-soft via-warmWhite to-coral-soft border border-stone-200/80 p-6 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <Badge variant="sky">Public Guest Dashboard • No Sign-In Needed</Badge>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-navy">
            Explore India Before You Sign Up
          </h1>
          <p className="text-sm text-navy-muted">
            Search destinations, inspect attraction guides, browse hotels & local experiences, and preview
            sample AI itineraries freely. Sign in anytime to save favourites or customize your personal trips.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/planner"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-coral-dark"
          >
            <Sparkles className="h-4 w-4" /> Try AI Trip Planner
          </Link>
          {!user && (
            <button
              onClick={() => setGateFeature('Personal Dashboard & Trip Saving')}
              className="rounded-2xl bg-white border border-stone-200 px-4 py-2.5 text-sm font-bold text-navy hover:bg-stone-50"
            >
              My Dashboard
            </button>
          )}
        </div>
      </div>

      {/* Search & Category Filter */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-coral" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tourist places, states, or vibes (e.g., Goa, beaches, forts)..."
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-3 py-2 text-sm focus:border-coral focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['', 'Beaches', 'Nature', 'Adventure', 'Historical places', 'Wildlife'].map((cat) => (
            <button
              key={cat || 'all'}
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                category === cat
                  ? 'bg-coral text-white border-coral'
                  : 'bg-white text-navy border-stone-200 hover:bg-coral-soft/50'
              }`}
            >
              {cat || 'All'}
            </button>
          ))}
        </div>
      </Card>

      {/* Destinations Grid */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-bold text-navy flex items-center gap-2">
            <Compass className="h-6 w-6 text-coral" /> Destinations
          </h2>
          <Link to="/discover" className="text-xs font-bold text-skyBlue-dark hover:underline">
            Advanced filters →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {loadingDests
            ? Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)
            : dests?.map((d) => (
                <Card key={d.id} className="overflow-hidden flex flex-col">
                  <div className="relative h-44">
                    <img src={d.image_url} alt={d.name} className="h-full w-full object-cover" />
                    <button
                      onClick={() =>
                        handleRestricted('Saving favourite destinations', async () => {
                          await api.post('/users/me/saved', {
                            place_type: 'destination',
                            place_id: d.id,
                            place_name: d.name,
                          });
                          showToast(`Saved ${d.name}!`, 'success');
                        })
                      }
                      aria-label={`Save ${d.name}`}
                      className="absolute top-3 right-3 rounded-full bg-white/95 p-2 text-coral shadow hover:scale-105 transition-transform"
                    >
                      <Bookmark className="h-4 w-4" />
                    </button>
                    <div className="absolute top-3 left-3">
                      <Badge variant="orange">{d.category}</Badge>
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="text-lg font-bold text-navy">{d.name}</h3>
                      <p className="text-xs text-skyBlue-dark font-medium">{d.state} • Best: {d.best_seasons.join(', ')}</p>
                      <p className="mt-2 text-xs text-navy-muted line-clamp-2">{d.description}</p>
                    </div>
                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-navy">~₹{Math.round(d.avg_daily_cost_inr).toLocaleString()}/day</span>
                      <div className="flex gap-2">
                        <Link
                          to={`/destinations/${d.id}`}
                          className="rounded-xl bg-skyBlue-soft px-3 py-1.5 text-xs font-bold text-skyBlue-dark hover:bg-skyBlue hover:text-white"
                        >
                          Details
                        </Link>
                        <Link
                          to={`/planner?destination=${encodeURIComponent(d.name)}`}
                          className="rounded-xl bg-coral px-3 py-1.5 text-xs font-bold text-white hover:bg-coral-dark"
                        >
                          Plan Trip
                        </Link>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
        </div>
      </section>

      {/* Sample Detailed Itineraries */}
      <section className="space-y-5">
        <div>
          <Badge variant="lavender">Sample AI Itineraries</Badge>
          <h2 className="mt-1 font-display text-2xl font-bold text-navy">Preview Detailed Trip Plans</h2>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {samplesData?.map((sample, idx) => (
            <Card key={idx} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="coral">{sample.days} Day(s)</Badge>
                <span className="text-xs font-bold text-navy">₹{sample.total_budget_inr.toLocaleString()}</span>
              </div>
              <h3 className="font-bold text-lg text-navy">{sample.title}</h3>
              <p className="text-xs text-navy-muted line-clamp-3">{sample.itinerary.summary}</p>
              <div className="space-y-1 pt-2 border-t border-stone-100 text-xs text-navy-light">
                {sample.itinerary.activities.slice(0, 3).map((a: any, aIdx: number) => (
                  <p key={aIdx} className="truncate">
                    • <strong>{a.time_label}</strong> {a.title}
                  </p>
                ))}
              </div>
              <div className="pt-2 flex gap-2">
                <Link
                  to={`/planner?origin=${encodeURIComponent(sample.starting_location)}&destination=${encodeURIComponent(
                    sample.destination_name
                  )}&budget=${sample.total_budget_inr}&days=${sample.days}`}
                  className="flex-1 text-center rounded-xl bg-skyBlue py-2 text-xs font-bold text-white hover:bg-skyBlue-dark"
                >
                  Open Full Guide
                </Link>
                <button
                  onClick={() => handleRestricted('Saving & customizing personal itineraries')}
                  className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-semibold text-navy hover:bg-warmWhite"
                >
                  Save
                </button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Hidden Gems, Hotels & Local Businesses Preview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-navy flex items-center gap-1.5">
              <Gem className="h-4 w-4 text-lavender-dark" /> Hidden Gems
            </h3>
            <Link to="/hidden-gems" className="text-xs font-bold text-coral">See all</Link>
          </div>
          {gems?.map((g) => (
            <div key={g.id} className="rounded-2xl bg-warmWhite border border-stone-100 p-3 text-xs">
              <p className="font-bold text-navy">{g.name}</p>
              <p className="text-navy-muted">{g.location_name}</p>
            </div>
          ))}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-navy flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-skyBlue" /> Browse Hotels
            </h3>
            <Link to="/hotels" className="text-xs font-bold text-coral">See all</Link>
          </div>
          {hotels?.map((h) => (
            <div key={h.id} className="rounded-2xl bg-warmWhite border border-stone-100 p-3 text-xs flex justify-between items-center">
              <div>
                <p className="font-bold text-navy">{h.name}</p>
                <p className="text-navy-muted">{h.property_type} • ₹{Math.round(h.price_per_night_inr)}/night</p>
              </div>
              <span className="inline-flex items-center gap-0.5 font-bold text-warmOrange-dark">
                <Star className="h-3 w-3 fill-warmOrange" /> {h.rating}
              </span>
            </div>
          ))}
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-navy flex items-center gap-1.5">
              <Store className="h-4 w-4 text-warmOrange" /> Local Businesses
            </h3>
            <Link to="/marketplace" className="text-xs font-bold text-coral">See all</Link>
          </div>
          {businesses?.map((b) => (
            <div key={b.id} className="rounded-2xl bg-warmWhite border border-stone-100 p-3 text-xs">
              <p className="font-bold text-navy">{b.name}</p>
              <p className="text-navy-muted">{b.category} • {b.location_name}</p>
            </div>
          ))}
        </Card>
      </div>

      {/* Member-Only Actions Strip */}
      <Card className="p-6 bg-warmOrange-soft/60 border-warmOrange/30 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-bold text-navy">Unlock Personal Tools Anytime</h3>
          <p className="text-xs text-navy-muted">
            Sign in to save trips, track personal expenses, or organize collaborative group plans.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleRestricted('Personal Expense Tracking')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-navy border border-stone-200"
          >
            <Wallet className="h-3.5 w-3.5 text-warmOrange" /> Track Expenses
          </button>
          <button
            onClick={() => handleRestricted('Group Trip Creation')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-navy border border-stone-200"
          >
            <Users className="h-3.5 w-3.5 text-skyBlue" /> Create Group Trip
          </button>
        </div>
      </Card>

      <AuthGateModal
        open={Boolean(gateFeature)}
        onClose={() => setGateFeature(null)}
        featureLabel={gateFeature || undefined}
      />
    </div>
  );
};

export const DestinationDetailPage: React.FC = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const [gateOpen, setGateOpen] = useState(false);

  const { data: dest, isLoading } = useQuery({
    queryKey: ['destination-detail', id],
    queryFn: async () => (await api.get<Destination>(`/destinations/${id}`)).data,
  });

  const { data: weather } = useQuery({
    queryKey: ['dest-weather', dest?.name],
    enabled: Boolean(dest?.name),
    queryFn: async () => (await api.get(`/weather?city=${encodeURIComponent(dest!.name)}`)).data,
  });

  if (isLoading) return <div className="mx-auto max-w-5xl p-8"><SkeletonCard /></div>;
  if (!dest) return <div className="p-12 text-center text-sm text-coral-dark">Destination not found.</div>;

  const handleSave = async () => {
    if (!user) return setGateOpen(true);
    await api.post('/users/me/saved', { place_type: 'destination', place_id: dest.id, place_name: dest.name });
    showToast(`Saved ${dest.name}!`, 'success');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="relative h-72 sm:h-96 overflow-hidden rounded-3xl shadow-lg">
        <img src={dest.image_url} alt={dest.name} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/25 to-transparent" />
        <div className="absolute bottom-6 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
          <div>
            <Badge variant="orange">{dest.category}</Badge>
            <h1 className="mt-2 font-display text-4xl font-bold text-white">{dest.name}</h1>
            <p className="text-sm text-stone-200">{dest.state}, {dest.country} • Best Seasons: {dest.best_seasons.join(', ')}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={handleSave} className="rounded-2xl bg-white px-4 py-2.5 text-xs font-bold text-navy">
              <Bookmark className="inline h-3.5 w-3.5 mr-1 text-coral" /> Save Place
            </button>
            <Link
              to={`/planner?destination=${encodeURIComponent(dest.name)}`}
              className="rounded-2xl bg-coral px-5 py-2.5 text-xs font-bold text-white hover:bg-coral-dark"
            >
              Plan AI Itinerary
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2 p-6 space-y-4">
          <h2 className="font-display text-xl font-bold text-navy">About {dest.name}</h2>
          <p className="text-sm text-navy-light leading-relaxed">{dest.description}</p>
          <div className="flex flex-wrap gap-2">
            {dest.interests.map((i) => <Badge key={i} variant="sky">{i}</Badge>)}
          </div>
          <p className="text-xs text-navy-muted pt-2 border-t border-stone-100">{dest.sustainability_notes}</p>
        </Card>

        <Card className="p-6 space-y-3">
          <h3 className="font-bold text-navy">Quick Facts & Weather</h3>
          <p className="text-sm font-bold text-coral">Est. Avg Cost: ₹{Math.round(dest.avg_daily_cost_inr).toLocaleString()} / day</p>
          {weather && (
            <div className="rounded-2xl bg-skyBlue-soft p-4 text-xs space-y-1">
              <p className="font-bold text-navy">{weather.temperature_c}°C — {weather.condition}</p>
              <p className="text-navy-muted">{weather.source}</p>
            </div>
          )}
        </Card>
      </div>

      {dest.attractions && dest.attractions.length > 0 && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-bold text-navy">Key Attractions in {dest.name}</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {dest.attractions.map((a) => (
              <Card key={a.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-navy">{a.name}</h3>
                  <Badge variant="lavender">{a.category}</Badge>
                </div>
                <p className="text-xs text-navy-muted">{a.description}</p>
                <p className="text-[11px] text-skyBlue-dark font-medium">
                  Hours: {a.opening_hours || 'Verify locally'} • Est. Entry: ₹{Math.round(a.estimated_entry_fee_inr)}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      <AuthGateModal open={gateOpen} onClose={() => setGateOpen(false)} featureLabel="Saving destinations" />
    </div>
  );
};

export const AboutUsPage: React.FC = () => (
  <div className="mx-auto max-w-5xl px-4 py-12 space-y-8">
    <div className="space-y-3">
      <Badge variant="coral">About TravelSathi</Badge>
      <h1 className="font-display text-4xl font-bold text-navy">Reimagining Smart, Joyful & Responsible Travel</h1>
      <p className="text-base text-navy-muted leading-relaxed">
        TravelSathi blends Generative AI, Scikit-learn machine learning, geospatial insights, and local community
        partnerships to help travellers move beyond generic checklists into deeply informative, realistic trips.
      </p>
    </div>
    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
      <Card className="p-6 space-y-2">
        <h3 className="font-bold text-lg text-navy">Local Guide Quality</h3>
        <p className="text-sm text-navy-muted">Every itinerary explains why a place matters, how long to stay, what to eat nearby, and practical travel tips.</p>
      </Card>
      <Card className="p-6 space-y-2">
        <h3 className="font-bold text-lg text-navy">Honest Transparency</h3>
        <p className="text-sm text-navy-muted">We clearly distinguish verified facts from estimated fees, schedules, and sample marketplace data.</p>
      </Card>
      <Card className="p-6 space-y-2">
        <h3 className="font-bold text-lg text-navy">Community & Safety First</h3>
        <p className="text-sm text-navy-muted">Supporting local homestays, verified hidden gems, weather awareness, and emergency preparedness.</p>
      </Card>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    showToast('Thank you! Your message has been noted by the TravelSathi demo support desk.', 'success');
    setName('');
    setEmail('');
    setMsg('');
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 space-y-6">
      <Badge variant="sky">Get in Touch</Badge>
      <h1 className="font-display text-3xl font-bold text-navy">Contact TravelSathi</h1>
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm text-navy-muted">
          <Mail className="h-4 w-4 text-coral" /> support@travelsathi.demo
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your Name"
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-4 py-2.5 text-sm"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-4 py-2.5 text-sm"
          />
          <textarea
            required
            rows={4}
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
            placeholder="Questions about partnerships, hidden gems, or trip feedback..."
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-4 py-2.5 text-sm"
          />
          <button type="submit" className="rounded-2xl bg-coral px-6 py-2.5 text-sm font-bold text-white hover:bg-coral-dark">
            Send Message
          </button>
        </form>
      </Card>
    </div>
  );
};
