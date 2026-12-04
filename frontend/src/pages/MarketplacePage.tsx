import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Leaf, MapPin, Star, Store } from 'lucide-react';
import { api } from '../services/api';
import type { Business } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthGateModal, Badge, Card, EmptyState, SkeletonCard } from '../components/ui/Common';

const BIZ_CATEGORIES = [
  'Hotels',
  'Homestays',
  'Restaurants',
  'Tour guides',
  'Adventure activity providers',
  'Local transportation',
  'Travel agencies',
  'Cultural experiences',
];

export const MarketplacePage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [selectedBiz, setSelectedBiz] = useState<Business | null>(null);
  const [serviceId, setServiceId] = useState<number | undefined>();
  const [guests, setGuests] = useState(2);
  const [notes, setNotes] = useState('');
  const [gateOpen, setGateOpen] = useState(false);

  const { data: businesses, isLoading } = useQuery({
    queryKey: ['businesses', category, location],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (category) p.set('category', category);
      if (location) p.set('location', location);
      return (await api.get<Business[]>(`/businesses?${p.toString()}`)).data;
    },
  });

  const sendBookingEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedBiz) {
      setSelectedBiz(null);
      return setGateOpen(true);
    }
    try {
      await api.post('/bookings', {
        business_id: selectedBiz.id,
        service_id: serviceId,
        guests,
        notes: notes || 'Enquiry from TravelSathi Local Marketplace.',
      });
      showToast('Enquiry sent to business owner!', 'success');
      setSelectedBiz(null);
      setNotes('');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Enquiry failed.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Badge variant="orange">
          <Store className="h-3.5 w-3.5" /> Local Business Marketplace
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy">Local Experiences & Verified Partners</h1>
        <p className="text-sm text-navy-muted">
          Connect with local guides, restaurants, adventure operators, and cultural hosts.
        </p>
      </div>

      <Card className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        >
          <option value="">All 8 Business Categories</option>
          {BIZ_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Filter by location (e.g., Goa, Lonavala)"
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        />
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : !businesses?.length ? (
        <EmptyState title="No local businesses found" description="Try another category or location." />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {businesses.map((b) => (
            <Card key={b.id} className="overflow-hidden flex flex-col">
              <img
                src={b.photos?.[0] || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80'}
                alt={b.name}
                className="h-40 w-full object-cover"
              />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="sky">{b.category}</Badge>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-warmOrange-dark">
                      <Star className="h-3.5 w-3.5 fill-warmOrange text-warmOrange" /> {b.rating}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-navy">{b.name}</h3>
                  <p className="text-xs text-skyBlue-dark font-medium flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {b.location_name}
                  </p>
                  <p className="text-sm text-navy-muted">{b.description}</p>
                  {b.eco_friendly && (
                    <Badge variant="lavender">
                      <Leaf className="h-3 w-3" /> Eco-Conscious Partner
                    </Badge>
                  )}
                </div>

                <div className="space-y-2 pt-3 border-t border-stone-100">
                  {b.services.map((s) => (
                    <div key={s.id} className="rounded-2xl bg-warmWhite border border-stone-100 p-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-navy">{s.title}</p>
                        <p className="text-navy-muted">{s.duration_label}</p>
                      </div>
                      <button
                        onClick={() => {
                          if (!user) return setGateOpen(true);
                          setSelectedBiz(b);
                          setServiceId(s.id);
                        }}
                        className="rounded-xl bg-coral px-3 py-1.5 text-white font-bold"
                      >
                        ₹{Math.round(s.price_inr)} • Enquire
                      </button>
                    </div>
                  ))}
                  {b.services.length === 0 && (
                    <button
                      onClick={() => {
                        if (!user) return setGateOpen(true);
                        setSelectedBiz(b);
                        setServiceId(undefined);
                      }}
                      className="w-full rounded-xl bg-coral py-2 text-xs font-bold text-white"
                    >
                      Contact Business
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {selectedBiz && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4">
          <Card className="max-w-md w-full p-6 space-y-4">
            <h3 className="font-bold text-lg text-navy">Enquire: {selectedBiz.name}</h3>
            <form onSubmit={sendBookingEnquiry} className="space-y-3">
              <input
                type="number"
                min={1}
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
                placeholder="Guests"
              />
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred dates or questions..."
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBiz(null)}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button type="submit" className="rounded-xl bg-coral px-4 py-2 text-xs font-bold text-white">
                  Send Enquiry
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <AuthGateModal open={gateOpen} onClose={() => setGateOpen(false)} featureLabel="Booking local experiences" />
    </div>
  );
};
