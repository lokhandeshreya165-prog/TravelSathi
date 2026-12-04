import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cpu, Leaf, MapPin, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import type { RecommendationItem } from '../types/api';
import { useToast } from '../context/ToastContext';
import { Badge, Card } from '../components/ui/Common';

const INTERESTS = [
  'Nature',
  'Adventure',
  'Beaches',
  'Historical places',
  'Food and culture',
  'Wildlife',
  'Religious tourism',
  'Shopping',
  'Family tourism',
];

export const RecommendationsPage: React.FC = () => {
  const { showToast } = useToast();
  const [originCity, setOriginCity] = useState('Pune');
  const [budget, setBudget] = useState(8000);
  const [duration, setDuration] = useState(2);
  const [travellers, setTravellers] = useState(2);
  const [season, setSeason] = useState('Winter');
  const [interests, setInterests] = useState<string[]>(['Nature', 'Adventure']);
  const [loading, setLoading] = useState(false);
  const [modelName, setModelName] = useState('');
  const [results, setResults] = useState<RecommendationItem[]>([]);

  const toggle = (i: string) =>
    setInterests((prev) => (prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i]));

  const runModel = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/recommendations/destinations', {
        origin_city: originCity,
        budget_inr: budget,
        duration_days: duration,
        travellers,
        season,
        interests: interests.length ? interests : ['Nature'],
        top_k: 5,
      });
      setModelName(res.data.model);
      setResults(res.data.recommendations);
    } catch {
      showToast('Could not fetch ML recommendations.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Badge variant="sky">
          <Cpu className="h-3.5 w-3.5" /> Scikit-Learn TF-IDF + Cosine Similarity
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy">
          ML Destination Recommendation Engine
        </h1>
        <p className="text-sm text-navy-muted">
          Content-based machine learning ranks destinations using your interests, budget, trip duration,
          distance from origin, popularity, and seasonal suitability.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={runModel} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Origin City</label>
              <input
                value={originCity}
                onChange={(e) => setOriginCity(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Budget (₹)</label>
              <input
                type="number"
                min={1500}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Duration (Days)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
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
              <label className="block text-xs font-bold text-navy-muted mb-1">Season</label>
              <select
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              >
                <option>Winter</option>
                <option>Monsoon</option>
                <option>Summer</option>
                <option>Autumn</option>
                <option>Spring</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {INTERESTS.map((i) => (
              <button
                type="button"
                key={i}
                onClick={() => toggle(i)}
                className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                  interests.includes(i)
                    ? 'bg-coral text-white border-coral'
                    : 'bg-warmWhite text-navy border-stone-200 hover:bg-coral-soft'
                }`}
              >
                {i}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-2xl bg-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-coral-dark"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? 'Running ML Ranking...' : 'Find Best Destinations'}
          </button>
        </form>
      </Card>

      {results.length > 0 && (
        <div className="space-y-4">
          <p className="text-xs font-semibold text-navy-muted">Model: {modelName}</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {results.map((rec, idx) => (
              <Card key={rec.slug} className="p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-coral">#{idx + 1} Match</span>
                    <h3 className="text-xl font-bold text-navy">
                      {rec.name}, <span className="text-sm font-normal text-navy-muted">{rec.state}</span>
                    </h3>
                  </div>
                  <Badge variant="orange">{Math.round(rec.match_score * 100)}% Fit</Badge>
                </div>

                <p className="text-sm text-navy-light">{rec.explanation}</p>

                <div className="flex flex-wrap gap-3 text-xs text-navy-muted pt-2 border-t border-stone-100">
                  <span>Cosine Sim: {rec.cosine_similarity}</span>
                  {rec.distance_km !== undefined && rec.distance_km !== null && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-skyBlue" /> {Math.round(rec.distance_km)} km
                    </span>
                  )}
                  <span>Est. ₹{Math.round(rec.estimated_cost_inr).toLocaleString()}</span>
                  <span className="inline-flex items-center gap-1 text-skyBlue-dark">
                    <Leaf className="h-3.5 w-3.5" /> Eco {rec.sustainability_score}/100
                  </span>
                </div>

                <Link
                  to={`/planner?origin=${encodeURIComponent(originCity)}&destination=${encodeURIComponent(
                    rec.name
                  )}&budget=${budget}&days=${duration}`}
                  className="inline-block text-xs font-bold text-coral hover:underline"
                >
                  Generate AI Itinerary for {rec.name} →
                </Link>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
