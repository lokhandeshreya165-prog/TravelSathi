import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, Leaf, MapPin, Search, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import type { Destination } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthGateModal, Badge, Card, EmptyState, SkeletonCard } from '../components/ui/Common';

export const DiscoverPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [season, setSeason] = useState('');
  const [minSustainability, setMinSustainability] = useState('');
  const [gateOpen, setGateOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['destinations', q, category, season, minSustainability],
    queryFn: async () => {
      const params = new URLSearchParams({ page_size: '30' });
      if (q) params.set('q', q);
      if (category) params.set('category', category);
      if (season) params.set('season', season);
      if (minSustainability) params.set('min_sustainability', minSustainability);
      return (await api.get<{ items: Destination[]; total: number }>(`/destinations?${params.toString()}`)).data;
    },
  });

  const handleSave = async (d: Destination) => {
    if (!user) {
      setGateOpen(true);
      return;
    }
    try {
      await api.post('/users/me/saved', {
        place_type: 'destination',
        place_id: d.id,
        place_name: d.name,
      });
      showToast(`Saved ${d.name} to your bookmarks!`, 'success');
    } catch {
      showToast('Could not save destination.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge variant="sky">Destination Explorer</Badge>
          <h1 className="mt-2 font-display text-3xl font-bold text-navy">Explore Destinations</h1>
          <p className="text-sm text-navy-muted">
            Filter curated destinations by travel style, best season, daily cost, and eco-friendliness.
          </p>
        </div>
        <Link
          to="/recommendations"
          className="inline-flex items-center gap-1.5 rounded-2xl bg-coral px-4 py-2.5 text-sm font-bold text-white hover:bg-coral-dark"
        >
          <Sparkles className="h-4 w-4" /> Try ML Destination Finder
        </Link>
      </div>

      <Card className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-coral" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search city or state..."
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          <option value="Nature">Nature</option>
          <option value="Beaches">Beaches</option>
          <option value="Adventure">Adventure</option>
          <option value="Historical places">Historical places</option>
          <option value="Wildlife">Wildlife</option>
          <option value="Religious tourism">Religious tourism</option>
        </select>
        <select
          value={season}
          onChange={(e) => setSeason(e.target.value)}
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        >
          <option value="">All Seasons</option>
          <option value="Winter">Winter</option>
          <option value="Summer">Summer</option>
          <option value="Monsoon">Monsoon</option>
          <option value="Autumn">Autumn</option>
          <option value="Spring">Spring</option>
        </select>
        <select
          value={minSustainability}
          onChange={(e) => setMinSustainability(e.target.value)}
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        >
          <option value="">Any Eco Score</option>
          <option value="85">Eco Leaders (85+)</option>
          <option value="90">Top Eco Stays (90+)</option>
        </select>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : !data?.items.length ? (
        <EmptyState
          icon={<MapPin className="h-6 w-6" />}
          title="No matching destinations"
          description="Try broadening your category or seasonal filters."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((dest) => (
            <Card key={dest.id} className="overflow-hidden flex flex-col">
              <div className="relative h-48">
                <img src={dest.image_url} alt={dest.name} className="h-full w-full object-cover" />
                <div className="absolute top-3 left-3 flex gap-1.5">
                  <Badge variant="orange">{dest.category}</Badge>
                </div>
                <button
                  onClick={() => handleSave(dest)}
                  aria-label={`Save ${dest.name}`}
                  className="absolute top-3 right-3 rounded-full bg-white/95 p-2 text-coral shadow hover:scale-105 transition-transform"
                >
                  <Bookmark className="h-4 w-4" />
                </button>
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Link to={`/destinations/${dest.id}`} className="text-lg font-bold text-navy hover:text-coral">
                      {dest.name}
                    </Link>
                    <Badge variant="sky">
                      <Leaf className="h-3 w-3" /> {dest.sustainability_score}/100
                    </Badge>
                  </div>
                  <p className="text-xs text-navy-muted">
                    {dest.state} • Best: {dest.best_seasons.join(', ')}
                  </p>
                  <p className="text-sm text-navy-light line-clamp-3">{dest.description}</p>
                </div>
                <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                  <span className="text-sm font-bold text-navy">
                    ~₹{Math.round(dest.avg_daily_cost_inr).toLocaleString()}/day
                  </span>
                  <div className="flex gap-2">
                    <Link
                      to={`/destinations/${dest.id}`}
                      className="rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-skyBlue-soft"
                    >
                      Details
                    </Link>
                    <Link
                      to={`/planner?destination=${encodeURIComponent(dest.name)}`}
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
      )}

      <AuthGateModal open={gateOpen} onClose={() => setGateOpen(false)} featureLabel="Saving favourite destinations" />
    </div>
  );
};
