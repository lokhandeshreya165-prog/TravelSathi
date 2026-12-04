import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, Compass, MapPin, PlusCircle } from 'lucide-react';
import { api } from '../services/api';
import type { HiddenGem } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthGateModal, Badge, Card, EmptyState, SkeletonCard } from '../components/ui/Common';

export const HiddenGemsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [showSubmit, setShowSubmit] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);

  const [name, setName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [gemCategory, setGemCategory] = useState('Nature');
  const [description, setDescription] = useState('');
  const [bestTime, setBestTime] = useState('');

  const { data: gems, isLoading, refetch } = useQuery({
    queryKey: ['hidden-gems', q, category],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (q) p.set('q', q);
      if (category) p.set('category', category);
      return (await api.get<HiddenGem[]>(`/hidden-gems?${p.toString()}`)).data;
    },
  });

  const handleSubmitGem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return setGateOpen(true);
    try {
      await api.post('/hidden-gems', {
        name,
        location_name: locationName,
        category: gemCategory,
        description,
        best_time_to_visit: bestTime || 'Morning / Post-Monsoon',
      });
      showToast('Submitted! It will appear publicly once verified by an administrator.', 'success');
      setShowSubmit(false);
      setName('');
      setLocationName('');
      setDescription('');
      refetch();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Submission failed.', 'error');
    }
  };

  const handleSave = async (g: HiddenGem) => {
    if (!user) return setGateOpen(true);
    await api.post('/users/me/saved', { place_type: 'hidden_gem', place_id: g.id, place_name: g.name });
    showToast(`Bookmarked ${g.name}!`, 'success');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge variant="lavender">Community Curated • Admin Verified</Badge>
          <h1 className="mt-2 font-display text-3xl font-bold text-navy">Discover Hidden Gems</h1>
          <p className="text-sm text-navy-muted">
            Offbeat trails, secret coves, and local heritage viewpoints vetted before publication.
          </p>
        </div>
        <button
          onClick={() => (user ? setShowSubmit((v) => !v) : setGateOpen(true))}
          className="inline-flex items-center gap-2 rounded-2xl bg-coral px-4 py-2.5 text-sm font-bold text-white hover:bg-coral-dark"
        >
          <PlusCircle className="h-4 w-4" /> Submit a Hidden Gem
        </button>
      </div>

      {showSubmit && (
        <Card className="p-6 border-lavender/40 bg-lavender-soft/40">
          <h2 className="font-bold text-lg text-navy mb-4">Submit New Hidden Gem (Pending Admin Review)</h2>
          <form onSubmit={handleSubmitGem} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Place name (e.g., Kaas Secret Ridge)"
              className="rounded-2xl border border-stone-200 bg-white px-3 py-2 text-sm"
            />
            <input
              required
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="Location (e.g., Satara, Maharashtra)"
              className="rounded-2xl border border-stone-200 bg-white px-3 py-2 text-sm"
            />
            <select
              value={gemCategory}
              onChange={(e) => setGemCategory(e.target.value)}
              className="rounded-2xl border border-stone-200 bg-white px-3 py-2 text-sm"
            >
              <option>Nature</option>
              <option>Beaches</option>
              <option>Adventure</option>
              <option>Historical places</option>
              <option>Food and culture</option>
            </select>
            <input
              value={bestTime}
              onChange={(e) => setBestTime(e.target.value)}
              placeholder="Best time to visit"
              className="rounded-2xl border border-stone-200 bg-white px-3 py-2 text-sm"
            />
            <textarea
              required
              minLength={15}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what makes this spot special and how to reach it responsibly..."
              className="sm:col-span-2 rounded-2xl border border-stone-200 bg-white px-3 py-2 text-sm"
            />
            <div className="sm:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSubmit(false)}
                className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button type="submit" className="rounded-xl bg-coral px-5 py-2 text-xs font-bold text-white">
                Submit for Verification
              </button>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search hidden gem or region..."
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          <option>Nature</option>
          <option>Beaches</option>
          <option>Adventure</option>
        </select>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : !gems?.length ? (
        <EmptyState icon={<Compass className="h-6 w-6" />} title="No hidden gems found" description="Try clearing filters or submit a new hidden spot." />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {gems.map((g) => (
            <Card key={g.id} className="overflow-hidden flex flex-col">
              <img
                src={g.image_url || 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80'}
                alt={g.name}
                className="h-44 w-full object-cover"
              />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="lavender">{g.category}</Badge>
                    <button onClick={() => handleSave(g)} aria-label={`Bookmark ${g.name}`} className="text-coral hover:scale-110 transition-transform">
                      <Bookmark className="h-4 w-4" />
                    </button>
                  </div>
                  <h3 className="text-lg font-bold text-navy">{g.name}</h3>
                  <p className="text-xs text-skyBlue-dark font-medium flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {g.location_name}
                  </p>
                  <p className="text-sm text-navy-muted">{g.description}</p>
                </div>
                {g.best_time_to_visit && (
                  <p className="text-xs text-navy-muted pt-2 border-t border-stone-100">
                    Best time: {g.best_time_to_visit}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <AuthGateModal open={gateOpen} onClose={() => setGateOpen(false)} featureLabel="Bookmarking & submitting hidden gems" />
    </div>
  );
};
