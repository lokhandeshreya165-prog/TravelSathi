import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { AlertTriangle, Calculator, PlusCircle, Wallet } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Trip } from '../types/api';
import { AuthGateModal, Badge, Card } from '../components/ui/Common';

const CATEGORIES = [
  'Transportation',
  'Accommodation',
  'Food',
  'Tourist attractions',
  'Adventure activities',
  'Local transportation',
  'Shopping',
  'Miscellaneous expenses',
];

export const BudgetPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [destSlug, setDestSlug] = useState('goa');
  const [travellers, setTravellers] = useState(2);
  const [days, setDays] = useState(3);
  const [season, setSeason] = useState('Winter');
  const [transportType, setTransportType] = useState('train');
  const [accommodationCat, setAccommodationCat] = useState('midrange');
  const [prediction, setPrediction] = useState<any>(null);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<number | null>(null);
  const [tripBudget, setTripBudget] = useState<any>(null);
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState('Food');
  const [expAmount, setExpAmount] = useState(500);
  const [gateOpen, setGateOpen] = useState(false);

  useEffect(() => {
    if (user) {
      api.get<Trip[]>('/itineraries').then((res) => {
        setTrips(res.data);
        if (res.data.length > 0) setSelectedTripId(res.data[0].id);
      });
    }
  }, [user]);

  useEffect(() => {
    if (selectedTripId && user) {
      api.get(`/budget/trips/${selectedTripId}`).then((res) => setTripBudget(res.data));
    }
  }, [selectedTripId, user]);

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/budget/estimate', {
        destination_slug: destSlug,
        travellers,
        days,
        season,
        transport_type: transportType,
        accommodation_category: accommodationCat,
      });
      setPrediction(res.data);
    } catch {
      showToast('Prediction failed.', 'error');
    }
  };

  const handleAddActualExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return setGateOpen(true);
    if (!selectedTripId) return;
    try {
      await api.post('/expenses', {
        trip_id: selectedTripId,
        category: expCategory,
        title: expTitle,
        amount_inr: expAmount,
        is_estimated: false,
      });
      setExpTitle('');
      const res = await api.get(`/budget/trips/${selectedTripId}`);
      setTripBudget(res.data);
      showToast('Actual expense recorded.', 'success');
    } catch {
      showToast('Failed to add expense.', 'error');
    }
  };

  const chartData = prediction
    ? Object.entries(prediction.category_breakdown).map(([name, value]) => ({
        category: name.split(' ')[0],
        amount: value,
      }))
    : [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div>
        <Badge variant="orange">
          <Calculator className="h-3.5 w-3.5" /> Random Forest Regressor + Live Tracker
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy">Smart Budget Estimator</h1>
        <p className="text-sm text-navy-muted">
          Predict multi-factor trip costs across 8 categories and track actual vs. estimated expenses.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <Card className="lg:col-span-6 p-6 space-y-5">
          <h2 className="font-bold text-lg text-navy">ML Trip Cost Predictor</h2>
          <form onSubmit={handlePredict} className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Destination</label>
              <select
                value={destSlug}
                onChange={(e) => setDestSlug(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              >
                <option value="goa">Goa</option>
                <option value="lonavala">Lonavala</option>
                <option value="mahabaleshwar">Mahabaleshwar</option>
                <option value="matheran">Matheran</option>
                <option value="jaipur">Jaipur</option>
                <option value="udaipur">Udaipur</option>
                <option value="manali">Manali</option>
                <option value="munnar">Munnar</option>
                <option value="rishikesh">Rishikesh</option>
                <option value="leh-ladakh">Leh-Ladakh</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Season</label>
              <select
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              >
                <option>Winter</option>
                <option>Summer</option>
                <option>Monsoon</option>
                <option>Autumn</option>
                <option>Spring</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Travellers</label>
              <input
                type="number"
                min={1}
                value={travellers}
                onChange={(e) => setTravellers(Number(e.target.value))}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Days</label>
              <input
                type="number"
                min={1}
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Transport</label>
              <select
                value={transportType}
                onChange={(e) => setTransportType(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              >
                <option value="train">Train</option>
                <option value="bus">Bus</option>
                <option value="car">Car</option>
                <option value="flight">Flight</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Stay Tier</label>
              <select
                value={accommodationCat}
                onChange={(e) => setAccommodationCat(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              >
                <option value="budget">Budget</option>
                <option value="midrange">Midrange</option>
                <option value="luxury">Luxury</option>
              </select>
            </div>
            <button
              type="submit"
              className="col-span-2 rounded-2xl bg-coral py-2.5 text-sm font-bold text-white hover:bg-coral-dark"
            >
              Predict Estimated Cost
            </button>
          </form>

          {prediction && (
            <div className="space-y-4 pt-4 border-t border-stone-200">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-coral-soft p-3">
                  <p className="text-[11px] text-navy-muted">Total Predicted</p>
                  <p className="text-lg font-bold text-coral-dark">
                    ₹{Math.round(prediction.predicted_total_inr).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-2xl bg-skyBlue-soft p-3">
                  <p className="text-[11px] text-navy-muted">Per Person</p>
                  <p className="text-lg font-bold text-skyBlue-dark">
                    ₹{Math.round(prediction.per_person_inr).toLocaleString()}
                  </p>
                </div>
                <div className="rounded-2xl bg-warmOrange-soft p-3">
                  <p className="text-[11px] text-navy-muted">Per Day</p>
                  <p className="text-lg font-bold text-warmOrange-dark">
                    ₹{Math.round(prediction.daily_inr).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="amount" fill="#FF6B6B" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-[11px] text-navy-muted italic">{prediction.disclaimer}</p>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-lg text-navy flex items-center gap-2">
              <Wallet className="h-5 w-5 text-skyBlue" /> Actual vs. Estimated Tracker
            </h2>
            {trips.length > 0 && (
              <select
                value={selectedTripId ?? ''}
                onChange={(e) => setSelectedTripId(Number(e.target.value))}
                className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-1.5 text-xs"
              >
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!user ? (
            <div className="space-y-3">
              <p className="text-sm text-navy-muted">Personal expense tracking requires a TravelSathi account.</p>
              <button
                onClick={() => setGateOpen(true)}
                className="rounded-2xl bg-skyBlue px-4 py-2 text-xs font-bold text-white"
              >
                Sign In to Track Expenses
              </button>
            </div>
          ) : !tripBudget ? (
            <p className="text-sm text-navy-muted">Create a trip in AI Trip Planner first to track expenses.</p>
          ) : (
            <div className="space-y-4">
              {tripBudget.warnings?.map((w: string, i: number) => (
                <div key={i} className="flex items-center gap-2 rounded-2xl bg-warmOrange-soft border border-warmOrange/30 px-3 py-2 text-xs text-navy">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-warmOrange-dark" /> {w}
                </div>
              ))}

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl bg-warmWhite border border-stone-200 p-3">
                  <p className="text-[11px] text-navy-muted">Target Budget</p>
                  <p className="font-bold text-navy">₹{Math.round(tripBudget.target_budget_inr).toLocaleString()}</p>
                </div>
                <div className="rounded-2xl bg-coral-soft p-3">
                  <p className="text-[11px] text-navy-muted">Actual Spent</p>
                  <p className="font-bold text-coral-dark">₹{Math.round(tripBudget.total_actual_inr).toLocaleString()}</p>
                </div>
                <div className="rounded-2xl bg-skyBlue-soft p-3">
                  <p className="text-[11px] text-navy-muted">Remaining</p>
                  <p className="font-bold text-skyBlue-dark">
                    ₹{Math.round(tripBudget.remaining_budget_inr).toLocaleString()}
                  </p>
                </div>
              </div>

              <form onSubmit={handleAddActualExpense} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                <select
                  value={expCategory}
                  onChange={(e) => setExpCategory(e.target.value)}
                  className="rounded-2xl border border-stone-200 bg-warmWhite px-2 py-2 text-xs"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <input
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="Expense item"
                  className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  value={expAmount}
                  onChange={(e) => setExpAmount(Number(e.target.value))}
                  className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-2xl bg-coral px-3 py-2 text-xs font-bold text-white"
                >
                  <PlusCircle className="h-3.5 w-3.5" /> Log
                </button>
              </form>

              <div className="max-h-56 overflow-y-auto divide-y divide-stone-100">
                {tripBudget.expenses.map((e: any) => (
                  <div key={e.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-navy">{e.title}</span>{' '}
                      <span className="text-navy-muted">({e.category})</span>
                      {e.is_estimated && (
                        <Badge variant="neutral" className="ml-2">
                          Estimated
                        </Badge>
                      )}
                    </div>
                    <span className="font-bold text-navy">₹{Math.round(e.amount_inr).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      <AuthGateModal open={gateOpen} onClose={() => setGateOpen(false)} featureLabel="Personal expense tracking" />
    </div>
  );
};
