import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, CheckSquare, Leaf, Mail, Star } from 'lucide-react';
import { api } from '../services/api';
import type { Hotel } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthGateModal, Badge, Card, EmptyState, SkeletonCard } from '../components/ui/Common';

export const HotelsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [q, setQ] = useState('');
  const [propertyType, setPropertyType] = useState('');
  const [ecoOnly, setEcoOnly] = useState(false);
  const [targetBudget, setTargetBudget] = useState('');
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [compareItems, setCompareItems] = useState<Hotel[] | null>(null);
  const [enquiryHotel, setEnquiryHotel] = useState<Hotel | null>(null);
  const [guests, setGuests] = useState(2);
  const [notes, setNotes] = useState('');
  const [gateOpen, setGateOpen] = useState(false);

  const { data: hotels, isLoading } = useQuery({
    queryKey: ['hotels', q, propertyType, ecoOnly, targetBudget],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (q) p.set('q', q);
      if (propertyType) p.set('property_type', propertyType);
      if (ecoOnly) p.set('eco_only', 'true');
      if (targetBudget) p.set('target_budget', targetBudget);
      return (await api.get<Hotel[]>(`/hotels?${p.toString()}`)).data;
    },
  });

  const toggleCompare = (id: number) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  };

  const runCompare = async () => {
    if (compareIds.length < 2) {
      showToast('Select at least 2 accommodations to compare.', 'info');
      return;
    }
    const res = await api.post<Hotel[]>('/hotels/compare', { hotel_ids: compareIds });
    setCompareItems(res.data);
  };

  const saveHotel = async (h: Hotel) => {
    if (!user) return setGateOpen(true);
    await api.post('/users/me/saved', { place_type: 'hotel', place_id: h.id, place_name: h.name });
    showToast(`Saved ${h.name}`, 'success');
  };

  const sendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !enquiryHotel) {
      setEnquiryHotel(null);
      return setGateOpen(true);
    }
    try {
      await api.post('/bookings', {
        hotel_id: enquiryHotel.id,
        guests,
        notes: notes || 'Enquiry sent via TravelSathi stay finder.',
      });
      showToast('Booking enquiry sent! Track owner response in your dashboard.', 'success');
      setEnquiryHotel(null);
      setNotes('');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Enquiry failed.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Badge variant="sky">Hotels, Homestays & Guest Houses</Badge>
          <h1 className="mt-2 font-display text-3xl font-bold text-navy">Stays & AI Accommodation Finder</h1>
          <p className="text-sm text-navy-muted">
            Filter stays, compare facilities side-by-side, and send verified enquiries without fake instant confirmations.
          </p>
        </div>
        {compareIds.length >= 2 && (
          <button
            onClick={runCompare}
            className="inline-flex items-center gap-2 rounded-2xl bg-coral px-4 py-2 text-sm font-bold text-white"
          >
            <CheckSquare className="h-4 w-4" /> Compare Selected ({compareIds.length})
          </button>
        )}
      </div>

      <Card className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-4 items-center">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search stay or city..."
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        />
        <select
          value={propertyType}
          onChange={(e) => setPropertyType(e.target.value)}
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        >
          <option value="">All Property Types</option>
          <option value="Hotel">Hotel</option>
          <option value="Homestay">Homestay</option>
          <option value="Guest House">Guest House</option>
        </select>
        <input
          type="number"
          value={targetBudget}
          onChange={(e) => setTargetBudget(e.target.value)}
          placeholder="Target nightly budget ₹ (AI rank)"
          className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
        />
        <label className="inline-flex items-center gap-2 text-sm font-semibold text-navy cursor-pointer">
          <input type="checkbox" checked={ecoOnly} onChange={(e) => setEcoOnly(e.target.checked)} />
          Eco-friendly stays only
        </label>
      </Card>

      {compareItems && (
        <Card className="p-6 space-y-4 border-skyBlue/40 bg-skyBlue-soft/40">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-navy">Side-by-Side Stay Comparison</h2>
            <button onClick={() => setCompareItems(null)} className="text-xs font-bold text-coral-dark">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {compareItems.map((c) => (
              <div key={c.id} className="rounded-2xl bg-white p-4 border border-stone-200 space-y-2 text-xs">
                <p className="font-bold text-navy text-sm">{c.name}</p>
                <p>Type: {c.property_type}</p>
                <p>Price: ₹{Math.round(c.price_per_night_inr).toLocaleString()}/night</p>
                <p>Rating: {c.rating}/5</p>
                <p>Eco Score: {c.sustainability_score}/100</p>
                <p className="text-navy-muted">Amenities: {c.amenities.join(', ')}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : !hotels?.length ? (
        <EmptyState title="No accommodations matched" description="Adjust your price or eco filter." />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {hotels.map((h) => (
            <Card key={h.id} className="overflow-hidden flex flex-col">
              <img src={h.image_url} alt={h.name} className="h-44 w-full object-cover" />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="orange">{h.property_type}</Badge>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-warmOrange-dark">
                      <Star className="h-3.5 w-3.5 fill-warmOrange text-warmOrange" /> {h.rating}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-navy">{h.name}</h3>
                  <p className="text-xs text-navy-muted">{h.address}</p>
                  <p className="text-xs text-navy-light">{h.sustainability_details}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {h.amenities.slice(0, 4).map((a) => (
                      <span key={a} className="rounded-lg bg-warmWhite border border-stone-200 px-2 py-0.5 text-[10px] text-navy">
                        {a}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-stone-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-navy">
                      ₹{Math.round(h.price_per_night_inr).toLocaleString()}
                      <span className="text-xs font-normal text-navy-muted">/night</span>
                    </span>
                    <Badge variant="sky">
                      <Leaf className="h-3 w-3" /> {h.sustainability_score}/100
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => (user ? setEnquiryHotel(h) : setGateOpen(true))}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-coral py-2 text-xs font-bold text-white hover:bg-coral-dark"
                    >
                      <Mail className="h-3.5 w-3.5" /> Send Enquiry
                    </button>
                    <button
                      onClick={() => toggleCompare(h.id)}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                        compareIds.includes(h.id) ? 'bg-skyBlue-soft border-skyBlue text-skyBlue-dark' : 'border-stone-200'
                      }`}
                    >
                      Compare
                    </button>
                    <button
                      onClick={() => saveHotel(h)}
                      aria-label={`Save ${h.name}`}
                      className="rounded-xl border border-stone-200 p-2 text-coral hover:bg-coral-soft"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {enquiryHotel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4">
          <Card className="max-w-md w-full p-6 space-y-4">
            <h3 className="font-bold text-lg text-navy">Enquire: {enquiryHotel.name}</h3>
            <p className="text-xs text-navy-muted">
              Configured demo rooms: {enquiryHotel.available_rooms}. Enquiries are sent directly to the property owner;
              reservations are not confirmed until accepted.
            </p>
            <form onSubmit={sendEnquiry} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-navy-muted mb-1">Guests</label>
                <input
                  type="number"
                  min={1}
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-navy-muted mb-1">Message / Preferred Dates</label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferred check-in dates or room questions..."
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEnquiryHotel(null)}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-coral px-4 py-2 text-xs font-bold text-white"
                >
                  Submit Enquiry
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <AuthGateModal open={gateOpen} onClose={() => setGateOpen(false)} featureLabel="Saving stays & sending booking enquiries" />
    </div>
  );
};
