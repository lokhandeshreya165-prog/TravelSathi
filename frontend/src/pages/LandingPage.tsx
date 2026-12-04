import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Sparkles,
  MapPin,
  Compass,
  Star,
  ArrowRight,
  Calendar,
  Users,
  Wallet,
  Building2,
  Bot,
  Gem,
  Store,
  Sun,
} from 'lucide-react';
import { api } from '../services/api';
import type { Destination, HiddenGem } from '../types/api';
import { Badge, Card, SkeletonCard } from '../components/ui/Common';

const FEATURED_SLUGS = [
  'goa',
  'manali',
  'lonavala',
  'mahabaleshwar',
  'jaipur',
  'kerala',
  'kashmir',
  'rishikesh',
];

const SAMPLE_TESTIMONIALS = [
  {
    name: 'Ananya Kulkarni',
    trip: 'Pune to Goa • 3 Days',
    quote:
      'The detailed morning-to-evening plan with exact travel times, local cafe stops, and Fort Aguada tips felt like travelling with a real local friend!',
  },
  {
    name: 'Siddharth Rao',
    trip: 'Family Trip to Mahabaleshwar',
    quote:
      'Exploring destinations and sample itineraries before even signing up made planning effortless for our family of four.',
  },
  {
    name: 'Priya Menon',
    trip: 'Kerala Backwaters & Munnar',
    quote:
      'Budget warnings and hidden gem suggestions helped us discover peaceful spots without overspending.',
  },
];

const WHY_CHOOSE_ITEMS = [
  {
    icon: <Sparkles className="h-6 w-6 text-coral" />,
    bg: 'bg-coral-soft',
    title: 'AI Trip Planner',
    desc: 'Local-guide level day-wise schedules with attraction insights, timings, routes, and dining picks.',
    to: '/planner',
  },
  {
    icon: <Wallet className="h-6 w-6 text-warmOrange-dark" />,
    bg: 'bg-warmOrange-soft',
    title: 'Smart Budget Estimator',
    desc: 'ML-powered multi-factor cost forecasts across 7+ travel categories with daily spending clarity.',
    to: '/budget',
  },
  {
    icon: <Building2 className="h-6 w-6 text-skyBlue-dark" />,
    bg: 'bg-skyBlue-soft',
    title: 'Hotel Recommendations',
    desc: 'Browse hotels, homestays, and eco-lodges with side-by-side comparison and direct owner enquiries.',
    to: '/hotels',
  },
  {
    icon: <Bot className="h-6 w-6 text-lavender-dark" />,
    bg: 'bg-lavender-soft',
    title: 'AI Travel Assistant',
    desc: 'Ask natural questions backed by a verified tourism knowledge base and safety advisories.',
    to: '/assistant',
  },
  {
    icon: <Gem className="h-6 w-6 text-coral-dark" />,
    bg: 'bg-coral-soft',
    title: 'Hidden Gems Discovery',
    desc: 'Uncover lesser-known coves, forest waterfalls, and scenic plateaus curated by travellers.',
    to: '/hidden-gems',
  },
  {
    icon: <Store className="h-6 w-6 text-skyBlue-dark" />,
    bg: 'bg-skyBlue-soft',
    title: 'Local Business Marketplace',
    desc: 'Connect directly with verified local tour guides, adventure operators, and regional kitchens.',
    to: '/marketplace',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [origin, setOrigin] = useState('Pune');
  const [destination, setDestination] = useState('Goa');
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 9);
    return d.toISOString().split('T')[0];
  });
  const [travellers, setTravellers] = useState('2');

  const { data: allDestinations, isLoading: loadingDest } = useQuery({
    queryKey: ['landing-destinations-all'],
    queryFn: async () => (await api.get<{ items: Destination[] }>('/destinations?page_size=30')).data.items,
  });

  const { data: gemsData, isLoading: loadingGems } = useQuery({
    queryKey: ['landing-gems'],
    queryFn: async () => (await api.get<HiddenGem[]>('/hidden-gems')).data.slice(0, 3),
  });

  const popularDestinations = React.useMemo(() => {
    if (!allDestinations) return [];
    const bySlug = new Map(allDestinations.map((d) => [d.slug.toLowerCase(), d]));
    const picked: Destination[] = [];
    for (const s of FEATURED_SLUGS) {
      const match = bySlug.get(s);
      if (match) picked.push(match);
    }
    if (picked.length < 8) {
      for (const d of allDestinations) {
        if (!picked.some((p) => p.id === d.id)) picked.push(d);
        if (picked.length >= 8) break;
      }
    }
    return picked;
  }, [allDestinations]);

  const handlePlanTrip = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      origin,
      destination,
      startDate,
      endDate,
      travellers,
    });
    navigate(`/planner?${params.toString()}`);
  };

  return (
    <div className="space-y-20 pb-12 bg-warmWhite">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy text-white">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-45"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1800&q=80')",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-navy/85 via-navy/65 to-coral/35" />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-3xl space-y-5"
          >
            <Badge variant="orange" className="bg-warmOrange text-white border-none shadow-sm">
              <Sun className="h-3.5 w-3.5" /> Explore Freely • Plan with AI
            </Badge>
            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl leading-tight">
              Your Next Adventure <span className="text-warmOrange">Starts Here!</span>
            </h1>
            <p className="text-base sm:text-lg text-stone-100 leading-relaxed max-w-2xl">
              Discover beautiful destinations, create unforgettable memories and explore the world
              with your intelligent AI travel companion.
            </p>
          </motion.div>

          {/* Hero Search & Action Bar */}
          <form
            onSubmit={handlePlanTrip}
            className="mt-10 rounded-3xl bg-white p-4 sm:p-6 text-navy shadow-2xl border border-stone-200/80"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6 items-end">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-navy-muted mb-1">
                  Starting Location
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-coral" />
                  <input
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="e.g., Pune"
                    className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-3 py-2 text-sm focus:border-coral focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-navy-muted mb-1">
                  Destination
                </label>
                <div className="relative">
                  <Compass className="absolute left-3 top-2.5 h-4 w-4 text-skyBlue" />
                  <input
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="e.g., Goa"
                    className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-3 py-2 text-sm focus:border-skyBlue focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-navy-muted mb-1">
                  Start Date
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-warmOrange" />
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-2 py-2 text-xs focus:border-warmOrange focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-navy-muted mb-1">
                  End Date
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-2.5 h-4 w-4 text-warmOrange" />
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-2 py-2 text-xs focus:border-warmOrange focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-navy-muted mb-1">
                  Travellers
                </label>
                <div className="relative">
                  <Users className="absolute left-3 top-2.5 h-4 w-4 text-lavender-dark" />
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={travellers}
                    onChange={(e) => setTravellers(e.target.value)}
                    className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-3 py-2 text-sm focus:border-lavender focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Link
                  to="/explore"
                  className="flex-1 inline-flex h-[38px] items-center justify-center rounded-2xl border-2 border-skyBlue bg-skyBlue-soft px-3 text-xs font-bold text-skyBlue-dark hover:bg-skyBlue hover:text-white transition-colors"
                >
                  Explore
                </Link>
                <button
                  type="submit"
                  className="flex-1 inline-flex h-[38px] items-center justify-center gap-1 rounded-2xl bg-coral px-3 text-xs font-bold text-white hover:bg-coral-dark transition-colors shadow-sm"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Plan My Trip
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Popular Destinations (8 Iconic Spots) */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <Badge variant="coral">Top Picks Across India</Badge>
            <h2 className="mt-2 font-display text-3xl font-bold text-navy">Popular Destinations</h2>
            <p className="mt-1 text-sm text-navy-muted">
              Browse sun-kissed beaches, Himalayan valleys, royal palaces, and misty Western Ghats—no sign-in required.
            </p>
          </div>
          <Link
            to="/discover"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-coral hover:text-coral-dark"
          >
            View all destinations <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {loadingDest
            ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
            : popularDestinations.map((dest) => (
                <Card
                  key={dest.id}
                  className="overflow-hidden flex flex-col hover:-translate-y-1 transition-transform duration-200"
                >
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={dest.image_url}
                      alt={dest.name}
                      className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                    />
                    <div className="absolute top-3 left-3">
                      <Badge variant="orange">{dest.category}</Badge>
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-navy">{dest.name}</h3>
                      <p className="text-xs font-medium text-skyBlue-dark flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3.5 w-3.5" /> {dest.state}, {dest.country}
                      </p>
                      <p className="mt-2 text-xs text-navy-muted line-clamp-2 leading-relaxed">
                        {dest.description}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] uppercase font-semibold text-navy-muted">Est. Budget</p>
                        <p className="text-sm font-bold text-navy">
                          ₹{Math.round(dest.avg_daily_cost_inr).toLocaleString()}/day
                        </p>
                      </div>
                      <Link
                        to={`/destinations/${dest.id}`}
                        className="rounded-xl bg-skyBlue px-3.5 py-1.5 text-xs font-bold text-white hover:bg-skyBlue-dark transition-colors"
                      >
                        Explore
                      </Link>
                    </div>
                  </div>
                </Card>
              ))}
        </div>
      </section>

      {/* Hidden Gems Section */}
      <section className="bg-lavender-soft/60 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <Badge variant="lavender">Offbeat & Lesser-Known</Badge>
              <h2 className="mt-2 font-display text-3xl font-bold text-navy">Hidden Gems Waiting to Be Found</h2>
              <p className="mt-1 text-sm text-navy-muted">
                Serene coves, forest plunges, and boulder sunsets curated with community local knowledge.
              </p>
            </div>
            <Link
              to="/hidden-gems"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-lavender-dark hover:underline"
            >
              Discover all hidden gems <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {loadingGems
              ? Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)
              : gemsData?.map((gem) => (
                  <Card key={gem.id} className="overflow-hidden">
                    <img
                      src={gem.image_url || 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80'}
                      alt={gem.name}
                      className="h-44 w-full object-cover"
                    />
                    <div className="p-5 space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="coral">{gem.category}</Badge>
                        {gem.is_demo && <span className="text-[11px] text-navy-muted">Sample</span>}
                      </div>
                      <h3 className="text-lg font-bold text-navy">{gem.name}</h3>
                      <p className="text-xs font-medium text-skyBlue-dark flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" /> {gem.location_name}
                      </p>
                      <p className="text-xs text-navy-muted line-clamp-2">{gem.description}</p>
                    </div>
                  </Card>
                ))}
          </div>
        </div>
      </section>

      {/* Why Choose TravelSathi */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <Badge variant="sky">Smart Travel Ecosystem</Badge>
          <h2 className="mt-2 font-display text-3xl font-bold text-navy">Why Choose TravelSathi?</h2>
          <p className="mt-2 text-sm text-navy-muted">
            Everything you need to discover, budget, plan, and experience authentic journeys in one cheerful platform.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_CHOOSE_ITEMS.map((item) => (
            <Link key={item.title} to={item.to}>
              <Card className="p-6 h-full hover:border-coral/40 transition-colors space-y-3">
                <div className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl ${item.bg}`}>
                  {item.icon}
                </div>
                <h3 className="text-lg font-bold text-navy">{item.title}</h3>
                <p className="text-sm text-navy-muted leading-relaxed">{item.desc}</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-skyBlue-soft/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <Badge variant="coral">Simple 3-Step Flow</Badge>
            <h2 className="mt-2 font-display text-3xl font-bold text-navy">How TravelSathi Works</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                num: '01',
                color: 'bg-coral',
                title: 'Step 1: Enter your travel preferences',
                desc: 'Pick your origin, destination, dates, budget, group size, and favorite interests.',
              },
              {
                num: '02',
                color: 'bg-warmOrange',
                title: 'Step 2: Get your personalized AI travel plan',
                desc: 'Receive a rich day-wise itinerary with attraction histories, routes, restaurants, and daily costs.',
              },
              {
                num: '03',
                color: 'bg-skyBlue',
                title: 'Step 3: Explore and enjoy your journey',
                desc: 'Customize stops, download your PDF guide, collaborate with friends, and travel safely.',
              },
            ].map((s) => (
              <Card key={s.num} className="p-6 space-y-3">
                <span className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${s.color} text-sm font-bold text-white`}>
                  {s.num}
                </span>
                <h3 className="text-lg font-bold text-navy">{s.title}</h3>
                <p className="text-sm text-navy-muted leading-relaxed">{s.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Travel Inspiration + Testimonials + CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-16">
        <div>
          <div className="text-center max-w-xl mx-auto mb-10">
            <Badge variant="neutral">Sample / Demo Traveller Stories</Badge>
            <h2 className="mt-2 font-display text-3xl font-bold text-navy">Loved by Curious Explorers</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {SAMPLE_TESTIMONIALS.map((t) => (
              <Card key={t.name} className="p-6 space-y-4">
                <div className="flex items-center gap-1 text-warmOrange">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star key={idx} className="h-4 w-4 fill-warmOrange" />
                  ))}
                </div>
                <p className="text-sm text-navy-light leading-relaxed">“{t.quote}”</p>
                <div className="pt-2 border-t border-stone-100">
                  <p className="text-sm font-bold text-navy">{t.name}</p>
                  <p className="text-xs text-navy-muted">{t.trip} (Sample Testimonial)</p>
                </div>
              </Card>
            ))}
          </div>
        </div>

        <div className="rounded-3xl bg-coral p-8 sm:p-12 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-3xl font-bold text-white">
              Ready to Explore Without Limits?
            </h2>
            <p className="text-sm sm:text-base text-white/90">
              Jump straight into the Guest Explore Dashboard or sign up free to save your AI-generated itineraries.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/explore"
              className="rounded-2xl bg-white px-5 py-3 text-sm font-bold text-coral hover:bg-warmWhite transition-colors"
            >
              Explore as Guest
            </Link>
            <Link
              to="/register"
              className="rounded-2xl bg-navy px-5 py-3 text-sm font-bold text-white hover:bg-navy-light transition-colors"
            >
              Create Free Account
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
