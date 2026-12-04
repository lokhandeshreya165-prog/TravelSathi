import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bot,
  Clock,
  Compass,
  Download,
  Info,
  MapPin,
  Navigation,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Utensils,
  Wallet,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { ItineraryActivity, RestaurantRecommendation, Trip } from '../types/api';
import { AuthGateModal, Badge, Card, EmptyState } from '../components/ui/Common';
import { AskPlaceModal, AttractionDetailModal } from '../components/planner/PlannerModals';

const INTEREST_OPTIONS = [
  'Adventure',
  'Nature',
  'Beaches',
  'Historical places',
  'Religious places',
  'Wildlife',
  'Food and culture',
  'Shopping',
  'Photography',
  'Family activities',
];

const TRAVEL_TYPES = ['Solo', 'Family', 'Friends', 'Couple', 'Adventure', 'Budget', 'Luxury'];

const RESTAURANT_FILTERS = [
  'All',
  'Budget-friendly',
  'Family restaurants',
  'Local food',
  'Vegetarian',
  'Premium restaurants',
];

function defaultDate(offsetDays: number) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

export const TripPlannerPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const initialDays = Number(searchParams.get('days') || '3');
  const [startingLocation, setStartingLocation] = useState(searchParams.get('origin') || 'Pune');
  const [destination, setDestination] = useState(searchParams.get('destination') || 'Goa');
  const [startDate, setStartDate] = useState(searchParams.get('startDate') || defaultDate(7));
  const [endDate, setEndDate] = useState(
    searchParams.get('endDate') || defaultDate(7 + Math.max(0, initialDays - 1))
  );
  const [travellers, setTravellers] = useState(Number(searchParams.get('travellers') || '2'));
  const [budget, setBudget] = useState(Number(searchParams.get('budget') || '15000'));
  const [interests, setInterests] = useState<string[]>(['Beaches', 'Adventure', 'Food and culture']);
  const [travelType, setTravelType] = useState('Friends');
  const [transport, setTransport] = useState('train');
  const [accommodation, setAccommodation] = useState('midrange');

  const [generating, setGenerating] = useState(false);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [savedTrips, setSavedTrips] = useState<Trip[]>([]);
  const [activeTab, setActiveTab] = useState<string>('day-1');
  const [restFilter, setRestFilter] = useState<string>('All');
  const [showAltPlan, setShowAltPlan] = useState(false);

  // Modals & Interactive State
  const [knowMoreAct, setKnowMoreAct] = useState<ItineraryActivity | null>(null);
  const [askAct, setAskAct] = useState<ItineraryActivity | null>(null);
  const [gateFeature, setGateFeature] = useState<string | null>(null);
  const [editingBudget, setEditingBudget] = useState(false);
  const [newBudgetInput, setNewBudgetInput] = useState(budget);

  // Custom Activity Form
  const [newActDay, setNewActDay] = useState(1);
  const [newActSlot, setNewActSlot] = useState<'morning' | 'afternoon' | 'evening'>('evening');
  const [newActTime, setNewActTime] = useState('06:30 PM');
  const [newActTitle, setNewActTitle] = useState('');
  const [newActLoc, setNewActLoc] = useState('');
  const [newActCost, setNewActCost] = useState(300);
  const [replaceDest, setReplaceDest] = useState('');

  useEffect(() => {
    if (user) {
      api
        .get<Trip[]>('/itineraries')
        .then((res) => {
          setSavedTrips(res.data);
          if (res.data.length > 0 && !activeTrip) {
            setActiveTrip(res.data[0]);
            setNewBudgetInput(res.data[0].total_budget_inr);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const toggleInterest = (item: string) => {
    setInterests((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (endDate < startDate) {
      showToast('End date must be on or after start date.', 'error');
      return;
    }
    setGenerating(true);
    try {
      const payload = {
        starting_location: startingLocation,
        destination,
        start_date: startDate,
        end_date: endDate,
        travellers,
        total_budget_inr: budget,
        interests: interests.length ? interests : ['Nature', 'Food and culture'],
        travel_type: travelType,
        transportation_preference: transport,
        accommodation_preference: accommodation,
        save_trip: Boolean(user),
      };
      if (user) {
        const res = await api.post<Trip>('/trip-planner/generate', payload);
        setActiveTrip(res.data);
        setSavedTrips((prev) => [res.data, ...prev]);
        setNewBudgetInput(res.data.total_budget_inr);
        setActiveTab('day-1');
        showToast('Detailed AI travel plan generated and saved!', 'success');
      } else {
        const res = await api.post<Trip>('/trip-planner/preview', payload);
        setActiveTrip(res.data);
        setNewBudgetInput(res.data.total_budget_inr);
        setActiveTab('day-1');
        showToast('Preview generated! Sign in anytime to save or export PDF.', 'info');
      }
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Failed to generate itinerary.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const latestItinerary = activeTrip?.itineraries?.slice().sort((a, b) => b.version - a.version)[0];
  const detailedPlan = latestItinerary?.detailed_plan_json || {};
  const dayMetas = detailedPlan.days || [];

  const groupedDays = useMemo(() => {
    const map: Record<number, ItineraryActivity[]> = {};
    (latestItinerary?.activities || []).forEach((act) => {
      if (!map[act.day_number]) map[act.day_number] = [];
      map[act.day_number].push(act);
    });
    return map;
  }, [latestItinerary]);

  const dayCount = useMemo(() => {
    if (dayMetas.length > 0) return dayMetas.length;
    const keys = Object.keys(groupedDays).map(Number);
    return keys.length ? Math.max(...keys) : 1;
  }, [dayMetas, groupedDays]);

  const requireAuth = (feature: string): boolean => {
    if (!user || activeTrip?.preview_only) {
      setGateFeature(feature);
      return false;
    }
    return true;
  };

  const refreshActiveTrip = async () => {
    if (!activeTrip || activeTrip.preview_only) return;
    const updated = await api.get<Trip>(`/itineraries/${activeTrip.id}`);
    setActiveTrip(updated.data);
  };

  const handleRegenerateDay = async (dayNumber: number) => {
    if (!requireAuth('Regenerating a day in your saved itinerary') || !activeTrip) return;
    setGenerating(true);
    try {
      const res = await api.post<Trip>(`/itineraries/${activeTrip.id}/regenerate-day`, {
        day_number: dayNumber,
      });
      setActiveTrip(res.data);
      showToast(`Day ${dayNumber} refreshed!`, 'success');
    } catch {
      showToast('Could not regenerate day.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleReplaceActivity = async (activityId: number) => {
    if (!requireAuth('Replacing an attraction') || !latestItinerary) return;
    try {
      await api.post(`/itineraries/${latestItinerary.id}/activities/${activityId}/replace`, {});
      await refreshActiveTrip();
      showToast('Attraction replaced with a suitable alternative!', 'success');
    } catch {
      showToast('Could not replace attraction.', 'error');
    }
  };

  const handleMoveActivity = async (dayNumber: number, index: number, direction: -1 | 1) => {
    if (!requireAuth('Reordering itinerary stops') || !latestItinerary) return;
    const dayActs = [...(groupedDays[dayNumber] || [])];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= dayActs.length) return;
    [dayActs[index], dayActs[targetIdx]] = [dayActs[targetIdx], dayActs[index]];

    const allIds: number[] = [];
    Object.keys(groupedDays)
      .map(Number)
      .sort((a, b) => a - b)
      .forEach((d) => {
        const arr = d === dayNumber ? dayActs : groupedDays[d];
        arr.forEach((a) => allIds.push(a.id));
      });

    await api.post(`/itineraries/${latestItinerary.id}/activities/reorder`, { activity_ids: allIds });
    await refreshActiveTrip();
    showToast('Visiting order updated.', 'info');
  };

  const handleAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth('Adding custom activities or restaurants') || !latestItinerary || !activeTrip) return;
    try {
      await api.post(`/itineraries/${latestItinerary.id}/activities`, {
        day_number: newActDay,
        time_slot: newActSlot,
        time_label: newActTime,
        title: newActTitle,
        description: `Custom activity added to ${activeTrip.destination_name} itinerary.`,
        location_name: newActLoc || activeTrip.destination_name,
        estimated_cost_inr: newActCost,
        travel_time_mins: 20,
        distance_km: 3.5,
      });
      await refreshActiveTrip();
      setNewActTitle('');
      setNewActLoc('');
      showToast('Activity added to itinerary!', 'success');
    } catch {
      showToast('Could not add activity.', 'error');
    }
  };

  const handleDeleteActivity = async (activityId: number) => {
    if (!requireAuth('Removing activities') || !latestItinerary) return;
    try {
      await api.delete(`/itineraries/${latestItinerary.id}/activities/${activityId}`);
      await refreshActiveTrip();
      showToast('Activity removed.', 'info');
    } catch {
      showToast('Could not remove activity.', 'error');
    }
  };

  const handleUpdateBudget = async () => {
    if (!requireAuth('Modifying trip budget') || !activeTrip) return;
    const res = await api.patch<Trip>(`/itineraries/${activeTrip.id}/budget`, {
      total_budget_inr: newBudgetInput,
    });
    setActiveTrip(res.data);
    setEditingBudget(false);
    showToast('Trip budget updated.', 'success');
  };

  const handleRegenerateAll = async () => {
    if (!requireAuth('Replacing destination & regenerating trip') || !activeTrip) return;
    setGenerating(true);
    try {
      const q = replaceDest.trim() ? `?new_destination=${encodeURIComponent(replaceDest.trim())}` : '';
      const res = await api.post<Trip>(`/itineraries/${activeTrip.id}/regenerate${q}`);
      setActiveTrip(res.data);
      setReplaceDest('');
      setActiveTab('day-1');
      showToast('Itinerary regenerated!', 'success');
    } catch {
      showToast('Regeneration failed.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!requireAuth('Downloading PDF itinerary') || !activeTrip) return;
    try {
      const res = await api.get(`/itineraries/${activeTrip.id}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `TravelSathi_${activeTrip.destination_name}_Plan.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      showToast('PDF itinerary downloaded!', 'success');
    } catch {
      showToast('PDF export failed.', 'error');
    }
  };

  const handleShare = async () => {
    if (!requireAuth('Sharing saved itineraries') || !activeTrip) return;
    try {
      const res = await api.post(`/itineraries/${activeTrip.id}/share?is_public=true`);
      const shareUrl = `${window.location.origin}/shared/${res.data.share_token}`;
      await navigator.clipboard?.writeText(shareUrl).catch(() => {});
      showToast(`Shareable link copied: ${shareUrl}`, 'success');
    } catch {
      showToast('Could not enable sharing.', 'error');
    }
  };

  const restaurants: RestaurantRecommendation[] = detailedPlan.restaurants || [];
  const filteredRestaurants = restaurants.filter(
    (r) => restFilter === 'All' || (r.category_tags || []).includes(restFilter)
  );

  const budgetChartData = latestItinerary
    ? Object.entries(latestItinerary.cost_breakdown_json || {}).map(([name, val]) => ({
        name: name.split(' ')[0],
        amount: val,
      }))
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Badge variant="coral">
          <Sparkles className="h-3.5 w-3.5" /> Experienced Local Guide AI Engine
        </Badge>
        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-navy">
          Advanced AI Smart Trip Planner
        </h1>
        <p className="text-sm text-navy-muted">
          Generate detailed day-by-day guides with attraction histories, travel durations, dining picks, routes, and budgets.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Input Form */}
        <Card className="lg:col-span-4 p-6 space-y-5 h-fit">
          <h2 className="font-bold text-lg text-navy">Customize Your Journey</h2>
          <form onSubmit={handleGenerate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-navy-muted mb-1">Starting Location</label>
                <input
                  value={startingLocation}
                  onChange={(e) => setStartingLocation(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-navy-muted mb-1">Destination</label>
                <input
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-navy-muted mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-navy-muted mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-navy-muted mb-1">Travellers</label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  value={travellers}
                  onChange={(e) => setTravellers(Number(e.target.value))}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-navy-muted mb-1">Total Budget (₹)</label>
                <input
                  type="number"
                  min={1000}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-navy-muted mb-1">Travel Type</label>
                <select
                  value={travelType}
                  onChange={(e) => setTravelType(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-2 py-2 text-xs"
                >
                  {TRAVEL_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-navy-muted mb-1">Transport</label>
                <select
                  value={transport}
                  onChange={(e) => setTransport(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-2 py-2 text-xs"
                >
                  <option value="train">Train</option>
                  <option value="bus">Bus</option>
                  <option value="car">Car</option>
                  <option value="flight">Flight</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-navy-muted mb-1">Stay</label>
                <select
                  value={accommodation}
                  onChange={(e) => setAccommodation(e.target.value)}
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-2 py-2 text-xs"
                >
                  <option value="budget">Budget</option>
                  <option value="midrange">Midrange</option>
                  <option value="luxury">Luxury</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-navy-muted mb-2">Travel Interests</label>
              <div className="flex flex-wrap gap-1.5">
                {INTEREST_OPTIONS.map((item) => {
                  const active = interests.includes(item);
                  return (
                    <button
                      type="button"
                      key={item}
                      onClick={() => toggleInterest(item)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-skyBlue text-white border-skyBlue'
                          : 'bg-warmWhite text-navy border-stone-200 hover:bg-skyBlue-soft'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-sm font-bold text-white hover:bg-coral-dark disabled:opacity-60 shadow-sm"
            >
              <Sparkles className="h-4 w-4" />
              {generating ? 'Crafting Detailed Travel Guide...' : 'Generate AI Itinerary'}
            </button>
          </form>

          {savedTrips.length > 0 && (
            <div className="pt-4 border-t border-stone-200 space-y-2">
              <p className="text-xs font-bold text-navy-muted uppercase">Saved Trips</p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {savedTrips.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      setActiveTrip(t);
                      setNewBudgetInput(t.total_budget_inr);
                      setActiveTab('day-1');
                    }}
                    className={`w-full text-left rounded-2xl px-3 py-2 text-xs font-semibold border ${
                      activeTrip?.id === t.id
                        ? 'bg-coral-soft border-coral/40 text-coral-dark'
                        : 'bg-warmWhite border-stone-200 text-navy hover:bg-skyBlue-soft/50'
                    }`}
                  >
                    {t.title} • {t.start_date}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Right Detailed Presentation */}
        <div className="lg:col-span-8 space-y-6">
          {!activeTrip || !latestItinerary ? (
            <EmptyState
              icon={<Compass className="h-7 w-7" />}
              title="Ready to Craft Your Detailed Itinerary"
              description="Enter your starting city, destination, dates, and interests on the left to generate a local-guide travel plan."
            />
          ) : (
            <>
              {/* Hero Summary Card */}
              <Card className="p-6 space-y-4 bg-gradient-to-br from-white via-warmWhite to-skyBlue-soft/35">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="orange">{activeTrip.travel_type}</Badge>
                      <Badge variant="lavender">{latestItinerary.ai_provider_used}</Badge>
                      {activeTrip.preview_only && <Badge variant="coral">Guest Preview</Badge>}
                    </div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-navy pt-1">
                      YOUR PERSONALIZED {activeTrip.destination_name.toUpperCase()} TRAVEL PLAN
                    </h2>
                    <p className="text-sm font-bold text-coral">
                      {dayCount} {dayCount === 1 ? 'Day' : 'Days'} | {activeTrip.travellers} Travellers | ₹
                      {Math.round(activeTrip.total_budget_inr).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <button
                      onClick={handleDownloadPdf}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-navy px-3.5 py-2 text-xs font-bold text-white hover:bg-navy-light"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </button>
                    <button
                      onClick={handleShare}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-skyBlue px-3.5 py-2 text-xs font-bold text-white hover:bg-skyBlue-dark"
                    >
                      <Share2 className="h-3.5 w-3.5" /> Share
                    </button>
                    {activeTrip.preview_only && (
                      <button
                        onClick={() => setGateFeature('Saving your custom AI itinerary')}
                        className="rounded-2xl bg-coral px-3.5 py-2 text-xs font-bold text-white"
                      >
                        Save Plan
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-sm text-navy-light leading-relaxed">{latestItinerary.summary}</p>

                {/* Replace Destination Bar */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    value={replaceDest}
                    onChange={(e) => setReplaceDest(e.target.value)}
                    placeholder="Want a different spot? Type new destination (e.g., Gokarna)"
                    className="flex-1 rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-xs"
                  />
                  <button
                    onClick={handleRegenerateAll}
                    disabled={generating}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-warmOrange px-4 py-2 text-xs font-bold text-white hover:bg-warmOrange-dark"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Regenerate Trip
                  </button>
                </div>
              </Card>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap gap-1.5 border-b border-stone-200 pb-3">
                <button
                  onClick={() => setActiveTab('overview')}
                  className={`rounded-2xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    activeTab === 'overview' ? 'bg-coral text-white' : 'bg-white text-navy border border-stone-200'
                  }`}
                >
                  Overview
                </button>
                {Array.from({ length: dayCount }, (_, i) => i + 1).map((d) => (
                  <button
                    key={d}
                    onClick={() => setActiveTab(`day-${d}`)}
                    className={`rounded-2xl px-3.5 py-2 text-xs font-bold transition-colors ${
                      activeTab === `day-${d}` ? 'bg-coral text-white' : 'bg-white text-navy border border-stone-200'
                    }`}
                  >
                    Day {d}
                  </button>
                ))}
                {[
                  { id: 'attractions', label: 'Attractions' },
                  { id: 'restaurants', label: 'Restaurants' },
                  { id: 'route', label: 'Route Map' },
                  { id: 'budget', label: 'Budget' },
                  { id: 'tips', label: 'Travel Tips' },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={`rounded-2xl px-3.5 py-2 text-xs font-bold transition-colors ${
                      activeTab === t.id ? 'bg-skyBlue text-white' : 'bg-white text-navy border border-stone-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* TAB: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <Card className="p-6 space-y-3">
                    <h3 className="font-bold text-lg text-navy">Route & Pacing Overview</h3>
                    <p className="text-sm text-navy-muted">{latestItinerary.route_overview}</p>
                    <p className="text-xs italic text-navy-muted">{latestItinerary.is_estimate_disclaimer}</p>
                  </Card>

                  {detailedPlan.hidden_gems_and_experiences && detailedPlan.hidden_gems_and_experiences.length > 0 && (
                    <Card className="p-6 space-y-3">
                      <h3 className="font-bold text-lg text-navy">Recommended Hidden Gems & Local Experiences</h3>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {detailedPlan.hidden_gems_and_experiences.map((g, idx) => (
                          <div key={idx} className="rounded-2xl bg-lavender-soft/60 border border-lavender/30 p-4 text-xs space-y-1">
                            <p className="font-bold text-navy">{g.name}</p>
                            <p className="text-skyBlue-dark">{g.location} • Best: {g.best_time}</p>
                            <p className="text-navy-muted">{g.why_special}</p>
                            <p className="text-[11px] text-navy-light">Est. Cost: {g.estimated_cost} | Precaution: {g.safety_precautions}</p>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}

                  {detailedPlan.alternative_plan && detailedPlan.alternative_plan.length > 0 && (
                    <Card className="p-6 space-y-2 bg-warmOrange-soft/50 border-warmOrange/30">
                      <h3 className="font-bold text-sm text-navy">Weather & Closure Backup Plan</h3>
                      <ul className="list-disc pl-4 text-xs text-navy-light space-y-1">
                        {detailedPlan.alternative_plan.map((alt, idx) => <li key={idx}>{alt}</li>)}
                      </ul>
                    </Card>
                  )}
                </div>
              )}

              {/* TAB: DAY N TIMELINE */}
              {activeTab.startsWith('day-') && (() => {
                const dayNum = Number(activeTab.replace('day-', ''));
                const dayActs = groupedDays[dayNum] || [];
                const dayMeta = dayMetas.find((m) => m.day_number === dayNum);
                return (
                  <div className="space-y-5">
                    <Card className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-skyBlue-soft/45 border-skyBlue/25">
                      <div>
                        <p className="text-xs font-bold text-skyBlue-dark">
                          DAY {dayNum} {dayMeta?.date ? `• ${dayMeta.date}` : ''}
                        </p>
                        <h3 className="font-display text-xl font-bold text-navy">
                          {dayMeta?.day_title || `Explore ${activeTrip.destination_name}`}
                        </h3>
                        {dayMeta?.overview && <p className="text-xs text-navy-muted mt-1">{dayMeta.overview}</p>}
                        {dayMeta?.visiting_sequence && (
                          <p className="text-[11px] font-semibold text-coral-dark mt-2">
                            Sequence: {dayMeta.visiting_sequence.join(' → ')}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 shrink-0">
                        <button
                          onClick={() => handleRegenerateDay(dayNum)}
                          disabled={generating}
                          className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-warmOrange px-3.5 py-2 text-xs font-bold text-white hover:bg-warmOrange-dark"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Regenerate Day {dayNum}
                        </button>
                        <button
                          onClick={() => setShowAltPlan((v) => !v)}
                          className="rounded-2xl border border-stone-200 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-navy"
                        >
                          {showAltPlan ? 'Hide Backup Plan' : 'Alternative Plan'}
                        </button>
                      </div>
                    </Card>

                    {showAltPlan && detailedPlan.alternative_plan && (
                      <Card className="p-4 bg-warmOrange-soft/60 border-warmOrange/30 text-xs text-navy space-y-1">
                        <p className="font-bold">Alternative Plan (If weather or closures affect today):</p>
                        <ul className="list-disc pl-4 space-y-1">
                          {detailedPlan.alternative_plan.map((item, i) => <li key={i}>{item}</li>)}
                        </ul>
                      </Card>
                    )}

                    {/* Timeline Cards */}
                    <div className="space-y-4">
                      {dayActs.map((act, idx) => {
                        const det = act.details_json || {};
                        return (
                          <Card key={act.id} className="overflow-hidden">
                            <div className="grid grid-cols-1 md:grid-cols-12">
                              {det.image_url && (
                                <div className="md:col-span-4 h-48 md:h-auto">
                                  <img src={det.image_url} alt={act.title} className="h-full w-full object-cover" />
                                </div>
                              )}
                              <div className={`${det.image_url ? 'md:col-span-8' : 'md:col-span-12'} p-5 space-y-3`}>
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Badge variant="coral">{act.time_label || act.time_slot.toUpperCase()}</Badge>
                                      <span className="text-xs font-semibold text-skyBlue-dark flex items-center gap-1">
                                        <MapPin className="h-3.5 w-3.5" /> {act.location_name}
                                      </span>
                                    </div>
                                    <h4 className="mt-1.5 font-display text-lg font-bold text-navy">{act.title}</h4>
                                  </div>

                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => handleMoveActivity(dayNum, idx, -1)}
                                      title="Move earlier"
                                      className="rounded-lg p-1 text-navy-muted hover:bg-stone-100"
                                    >
                                      <ArrowUp className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleMoveActivity(dayNum, idx, 1)}
                                      title="Move later"
                                      className="rounded-lg p-1 text-navy-muted hover:bg-stone-100"
                                    >
                                      <ArrowDown className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteActivity(act.id)}
                                      aria-label={`Remove ${act.title}`}
                                      className="rounded-lg p-1 text-navy-muted hover:bg-coral-soft hover:text-coral-dark"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>

                                <p className="text-xs text-navy-light leading-relaxed">{act.description}</p>

                                {det.why_visit && (
                                  <p className="text-xs text-navy bg-warmWhite rounded-xl px-3 py-2 border border-stone-100">
                                    <strong>Why visit:</strong> {det.why_visit}
                                  </p>
                                )}

                                <div className="flex flex-wrap gap-3 text-[11px] font-medium text-navy-muted">
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5 text-warmOrange" />
                                    Duration: {det.recommended_duration || '1.5 hours'}
                                  </span>
                                  <span>Est. Expense: ₹{Math.round(act.estimated_cost_inr).toLocaleString()}</span>
                                  <span>
                                    Travel: ~{act.travel_time_mins} mins ({act.distance_km} km)
                                  </span>
                                </div>

                                <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-100">
                                  <button
                                    onClick={() => setKnowMoreAct(act)}
                                    className="inline-flex items-center gap-1 rounded-xl bg-skyBlue-soft px-3 py-1.5 text-xs font-bold text-skyBlue-dark hover:bg-skyBlue hover:text-white transition-colors"
                                  >
                                    <Info className="h-3.5 w-3.5" /> Know More
                                  </button>
                                  {det.google_maps_url && (
                                    <a
                                      href={det.google_maps_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-navy hover:bg-warmWhite"
                                    >
                                      <Navigation className="h-3.5 w-3.5 text-coral" /> View Map
                                    </a>
                                  )}
                                  <button
                                    onClick={() => setAskAct(act)}
                                    className="inline-flex items-center gap-1 rounded-xl bg-lavender-soft px-3 py-1.5 text-xs font-bold text-lavender-dark hover:bg-lavender hover:text-white transition-colors"
                                  >
                                    <Bot className="h-3.5 w-3.5" /> Ask AI
                                  </button>
                                  <button
                                    onClick={() => handleReplaceActivity(act.id)}
                                    className="inline-flex items-center gap-1 rounded-xl bg-warmOrange-soft px-3 py-1.5 text-xs font-bold text-warmOrange-dark hover:bg-warmOrange hover:text-white transition-colors"
                                  >
                                    <RefreshCw className="h-3.5 w-3.5" /> Replace Place
                                  </button>
                                </div>
                              </div>
                            </div>
                          </Card>
                        );
                      })}
                    </div>

                    {/* Add Custom Activity / Restaurant */}
                    <Card className="p-5">
                      <h4 className="font-bold text-xs text-navy mb-3 flex items-center gap-1.5">
                        <Plus className="h-4 w-4 text-coral" /> Add Activity or Restaurant to Day {dayNum}
                      </h4>
                      <form onSubmit={handleAddActivity} className="grid grid-cols-1 gap-2 sm:grid-cols-6">
                        <select
                          value={newActSlot}
                          onChange={(e) => setNewActSlot(e.target.value as any)}
                          className="rounded-xl border border-stone-200 bg-warmWhite px-2.5 py-2 text-xs"
                        >
                          <option value="morning">Morning</option>
                          <option value="afternoon">Afternoon</option>
                          <option value="evening">Evening</option>
                        </select>
                        <input
                          value={newActTime}
                          onChange={(e) => setNewActTime(e.target.value)}
                          placeholder="06:30 PM"
                          className="rounded-xl border border-stone-200 bg-warmWhite px-2.5 py-2 text-xs"
                        />
                        <input
                          required
                          value={newActTitle}
                          onChange={(e) => {
                            setNewActDay(dayNum);
                            setNewActTitle(e.target.value);
                          }}
                          placeholder="Place or restaurant name"
                          className="sm:col-span-2 rounded-xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          value={newActCost}
                          onChange={(e) => setNewActCost(Number(e.target.value))}
                          placeholder="Cost ₹"
                          className="rounded-xl border border-stone-200 bg-warmWhite px-2.5 py-2 text-xs"
                        />
                        <button
                          type="submit"
                          className="rounded-xl bg-coral px-3 py-2 text-xs font-bold text-white hover:bg-coral-dark"
                        >
                          Add
                        </button>
                      </form>
                    </Card>
                  </div>
                );
              })()}

              {/* TAB: ATTRACTIONS */}
              {activeTab === 'attractions' && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {latestItinerary.activities.map((act) => (
                    <Card key={act.id} className="p-5 space-y-2.5">
                      {act.details_json?.image_url && (
                        <img src={act.details_json.image_url} alt={act.title} className="h-36 w-full rounded-2xl object-cover" />
                      )}
                      <div className="flex items-center justify-between">
                        <Badge variant="coral">Day {act.day_number}</Badge>
                        <span className="text-xs font-semibold text-navy-muted">{act.details_json?.recommended_duration || '1.5 hrs'}</span>
                      </div>
                      <h4 className="font-bold text-navy">{act.title}</h4>
                      <p className="text-xs text-navy-muted line-clamp-2">{act.description}</p>
                      <button
                        onClick={() => setKnowMoreAct(act)}
                        className="text-xs font-bold text-skyBlue-dark hover:underline"
                      >
                        View 19-Point Attraction Guide →
                      </button>
                    </Card>
                  ))}
                </div>
              )}

              {/* TAB: RESTAURANTS */}
              {activeTab === 'restaurants' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-1.5">
                    {RESTAURANT_FILTERS.map((f) => (
                      <button
                        key={f}
                        onClick={() => setRestFilter(f)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold border ${
                          restFilter === f ? 'bg-warmOrange text-white border-warmOrange' : 'bg-white text-navy border-stone-200'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  {filteredRestaurants.length === 0 ? (
                    <EmptyState
                      icon={<Utensils className="h-6 w-6" />}
                      title="No restaurants match that filter"
                      description="Select 'All' to view all nearby dining suggestions (clearly labelled sample / verify locally)."
                    />
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {filteredRestaurants.map((r, idx) => (
                        <Card key={idx} className="p-5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <h4 className="font-bold text-navy">{r.name}</h4>
                            {r.vegetarian_options && <Badge variant="sky">Veg Options</Badge>}
                          </div>
                          <p className="text-xs text-warmOrange-dark font-semibold">
                            {r.cuisine} • {r.price_range} • ~{r.distance_km} km
                          </p>
                          <p className="text-xs text-navy-muted">Popular dishes: {r.popular_dishes.join(', ')}</p>
                          <p className="text-[11px] text-navy-muted italic">{r.rating_note}</p>
                          {r.google_maps_url && (
                            <a
                              href={r.google_maps_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-bold text-skyBlue-dark hover:underline"
                            >
                              <Navigation className="h-3 w-3" /> Navigate on Google Maps
                            </a>
                          )}
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB: ROUTE MAP */}
              {activeTab === 'route' && (
                <Card className="p-6 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-lg text-navy">Complete Travel Sequence & Route Map</h3>
                    <Badge variant="sky">Estimated Geo Distances</Badge>
                  </div>

                  {/* Interactive Visual Route Sequence */}
                  <div className="rounded-2xl bg-skyBlue-soft/45 border border-skyBlue/25 p-4 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-xl bg-navy px-3 py-1.5 font-bold text-white">Hotel / Origin</span>
                    {latestItinerary.activities.map((a) => (
                      <React.Fragment key={a.id}>
                        <span className="text-coral font-bold">→</span>
                        <span className="rounded-xl bg-white border border-stone-200 px-3 py-1.5 font-semibold text-navy">
                          {a.title}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>

                  <div className="space-y-3">
                    {(detailedPlan.route_segments || []).map((seg, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl bg-warmWhite border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <Badge variant="orange" className="mb-1">Day {seg.day_number}</Badge>
                          <p className="font-bold text-navy">
                            {seg.from_place} → {seg.to_place}
                          </p>
                          <p className="text-navy-muted mt-0.5">
                            Est. {seg.distance_km} km • ~{seg.estimated_duration_mins} mins • Suggested: {seg.suggested_transport}
                          </p>
                        </div>
                        <a
                          href={seg.google_maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-xl bg-skyBlue px-3.5 py-2 font-bold text-white shrink-0"
                        >
                          <Navigation className="h-3.5 w-3.5" /> Google Maps
                        </a>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* TAB: BUDGET */}
              {activeTab === 'budget' && (
                <Card className="p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-lg text-navy flex items-center gap-2">
                        <Wallet className="h-5 w-5 text-coral" /> Smart Budget Breakdown
                      </h3>
                      <p className="text-xs text-navy-muted">
                        All expenses are illustrative estimates calibrated to {activeTrip.travellers} traveller(s).
                      </p>
                    </div>
                    <button
                      onClick={() => setEditingBudget((v) => !v)}
                      className="rounded-2xl border border-stone-200 bg-warmWhite px-3.5 py-2 text-xs font-bold text-navy"
                    >
                      Modify Target Budget
                    </button>
                  </div>

                  {editingBudget && (
                    <div className="flex gap-2 items-center bg-warmOrange-soft/50 p-3 rounded-2xl">
                      <input
                        type="number"
                        min={1000}
                        value={newBudgetInput}
                        onChange={(e) => setNewBudgetInput(Number(e.target.value))}
                        className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm"
                      />
                      <button
                        onClick={handleUpdateBudget}
                        className="rounded-xl bg-coral px-4 py-1.5 text-xs font-bold text-white"
                      >
                        Save Budget
                      </button>
                    </div>
                  )}

                  {detailedPlan.budget_summary?.warnings?.map((w, i) => (
                    <div key={i} className="flex items-center gap-2 rounded-2xl bg-warmOrange-soft border border-warmOrange/40 px-4 py-2.5 text-xs text-navy">
                      <AlertTriangle className="h-4 w-4 text-warmOrange-dark shrink-0" /> {w}
                    </div>
                  ))}

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-center">
                    <div className="rounded-2xl bg-coral-soft p-3.5">
                      <p className="text-[11px] text-navy-muted">Estimated Trip Total</p>
                      <p className="text-lg font-bold text-coral-dark">
                        ₹{Math.round(latestItinerary.estimated_total_cost_inr).toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-skyBlue-soft p-3.5">
                      <p className="text-[11px] text-navy-muted">Per Person</p>
                      <p className="text-lg font-bold text-skyBlue-dark">
                        ₹{Math.round(latestItinerary.estimated_total_cost_inr / Math.max(1, activeTrip.travellers)).toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-warmOrange-soft p-3.5">
                      <p className="text-[11px] text-navy-muted">Target Budget</p>
                      <p className="text-lg font-bold text-warmOrange-dark">
                        ₹{Math.round(activeTrip.total_budget_inr).toLocaleString()}
                      </p>
                    </div>
                    <div className="rounded-2xl bg-lavender-soft p-3.5">
                      <p className="text-[11px] text-navy-muted">Remaining Buffer</p>
                      <p className="text-lg font-bold text-lavender-dark">
                        ₹{Math.round(activeTrip.total_budget_inr - latestItinerary.estimated_total_cost_inr).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={budgetChartData}>
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="amount" fill="#FF6B6B" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {dayMetas.map((dm) => (
                      <div key={dm.day_number} className="rounded-2xl bg-warmWhite border border-stone-200 p-4 text-xs space-y-1">
                        <div className="flex justify-between font-bold text-navy border-b border-stone-200 pb-1">
                          <span>DAY {dm.day_number}</span>
                          <span className="text-coral">Total: ₹{Math.round(dm.daily_budget?.total || 0).toLocaleString()}</span>
                        </div>
                        {Object.entries(dm.daily_budget || {})
                          .filter(([k]) => k !== 'total')
                          .map(([cat, amt]) => (
                            <div key={cat} className="flex justify-between text-navy-muted">
                              <span>{cat}</span>
                              <span>₹{Math.round(amt).toLocaleString()}</span>
                            </div>
                          ))}
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {/* TAB: TRAVEL TIPS */}
              {activeTab === 'tips' && (
                <Card className="p-6 space-y-5">
                  <h3 className="font-bold text-lg text-navy flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-skyBlue" /> Practical Travel Tips & Safety
                  </h3>
                  <ul className="list-disc pl-5 space-y-2 text-sm text-navy-light">
                    {(detailedPlan.travel_tips || ['Carry reusable water bottles and confirm opening hours locally.']).map(
                      (t, i) => <li key={i}>{t}</li>
                    )}
                  </ul>
                  <div className="rounded-2xl bg-coral-soft border border-coral/25 p-4 text-xs text-navy">
                    <strong>Verified Indian Emergency Helplines:</strong> National Emergency: 112 • Police: 100 •
                    Ambulance: 108 • Tourist Helpline: 1800-11-1363
                  </div>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      <AttractionDetailModal activity={knowMoreAct} onClose={() => setKnowMoreAct(null)} />
      <AskPlaceModal
        itineraryId={latestItinerary?.id || 0}
        activity={askAct}
        destinationName={activeTrip?.destination_name || destination}
        onClose={() => setAskAct(null)}
      />
      <AuthGateModal
        open={Boolean(gateFeature)}
        onClose={() => setGateFeature(null)}
        featureLabel={gateFeature || undefined}
      />
    </div>
  );
};
