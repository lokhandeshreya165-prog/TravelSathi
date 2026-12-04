import React, { useState } from 'react';
import { Bot, Clock, MapPin, Navigation, Send, ShieldCheck, Utensils, X } from 'lucide-react';
import type { ItineraryActivity } from '../../types/api';
import { api } from '../../services/api';
import { Badge, Card } from '../ui/Common';

const QUICK_AI_QUESTIONS = [
  'Why should I visit this place?',
  'What activities are available?',
  'Is it suitable for children?',
  'How can I reach it?',
  'How much time should I spend?',
];

export const AttractionDetailModal: React.FC<{
  activity: ItineraryActivity | null;
  onClose: () => void;
}> = ({ activity, onClose }) => {
  if (!activity) return null;
  const det = activity.details_json || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
      <Card className="max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 sm:p-8 relative space-y-5">
        <button
          onClick={onClose}
          aria-label="Close attraction details"
          className="sticky top-0 float-right rounded-full bg-stone-100 p-2 text-navy hover:bg-coral-soft hover:text-coral-dark"
        >
          <X className="h-4 w-4" />
        </button>

        {det.image_url && (
          <img
            src={det.image_url}
            alt={activity.title}
            className="h-56 w-full rounded-2xl object-cover"
          />
        )}

        <div className="space-y-1">
          <div className="flex flex-wrap gap-2">
            <Badge variant="coral">{activity.time_label || activity.time_slot.toUpperCase()}</Badge>
            <Badge variant="sky">{det.recommended_duration || '1.5 hours'}</Badge>
          </div>
          <h2 className="font-display text-2xl font-bold text-navy pt-1">{activity.title}</h2>
          <p className="text-xs font-semibold text-skyBlue-dark flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5" /> {activity.location_name}
          </p>
        </div>

        <p className="text-sm text-navy-light leading-relaxed">{activity.description}</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div className="rounded-2xl bg-warmWhite border border-stone-200 p-4 space-y-1.5">
            <p className="font-bold text-navy">Why Visit & Historical Importance</p>
            <p className="text-navy-muted">{det.why_visit}</p>
            {det.historical_importance && <p className="text-navy-light pt-1">{det.historical_importance}</p>}
          </div>

          <div className="rounded-2xl bg-skyBlue-soft/50 border border-skyBlue/25 p-4 space-y-1.5">
            <p className="font-bold text-navy">Timings, Fees & Access</p>
            <p><strong>Best Time:</strong> {det.best_visiting_time || 'Morning / Late Afternoon'}</p>
            <p><strong>Opening Hours:</strong> {activity.opening_hours_note || 'Verify locally'}</p>
            <p><strong>Entry Fees:</strong> {det.entry_fee_note || 'Estimated / Verify locally'}</p>
            <p><strong>Accessibility:</strong> {det.accessibility_info || 'Standard access'}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
          <div>
            <p className="font-bold text-navy mb-1.5">Main Highlights & Activities</p>
            <ul className="list-disc pl-4 space-y-1 text-navy-muted">
              {(det.main_highlights || []).map((h, i) => <li key={`h-${i}`}>{h}</li>)}
              {(det.activities || []).map((a, i) => <li key={`a-${i}`}>{a}</li>)}
            </ul>
          </div>
          <div>
            <p className="font-bold text-navy mb-1.5">How to Reach & Nearby Stops</p>
            <p className="text-navy-muted mb-1">
              From previous stop: ~{activity.distance_km} km ({activity.travel_time_mins} mins est.)
            </p>
            <ul className="list-disc pl-4 space-y-1 text-navy-muted">
              {(det.transportation_options || []).map((t, i) => <li key={i}>{t}</li>)}
            </ul>
            {det.nearby_attractions && det.nearby_attractions.length > 0 && (
              <p className="mt-2 text-navy">
                <strong>Nearby:</strong> {det.nearby_attractions.join(', ')}
              </p>
            )}
          </div>
        </div>

        {det.nearby_restaurants && det.nearby_restaurants.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-stone-100">
            <p className="text-xs font-bold text-navy flex items-center gap-1.5">
              <Utensils className="h-3.5 w-3.5 text-warmOrange" /> Nearby Dining Recommendations (Sample / Verify Locally)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {det.nearby_restaurants.map((r, i) => (
                <div key={i} className="rounded-2xl bg-warmOrange-soft/50 border border-warmOrange/25 p-3 text-xs">
                  <p className="font-bold text-navy">{r.name}</p>
                  <p className="text-navy-muted">{r.cuisine} • {r.price_range}</p>
                  <p className="text-[11px] text-navy-light mt-1">Dishes: {r.popular_dishes.join(', ')}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {det.travel_tips && det.travel_tips.length > 0 && (
          <div className="rounded-2xl bg-lavender-soft/60 border border-lavender/30 p-4 text-xs space-y-1">
            <p className="font-bold text-navy flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-lavender-dark" /> Local Travel Tips
            </p>
            <ul className="list-disc pl-4 text-navy-muted space-y-0.5">
              {det.travel_tips.map((t, i) => <li key={i}>{t}</li>)}
            </ul>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          {det.google_maps_url && (
            <a
              href={det.google_maps_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-skyBlue px-4 py-2 text-xs font-bold text-white"
            >
              <Navigation className="h-3.5 w-3.5" /> Open in Google Maps
            </a>
          )}
          <button onClick={onClose} className="rounded-2xl bg-navy px-4 py-2 text-xs font-bold text-white">
            Close
          </button>
        </div>
      </Card>
    </div>
  );
};

export const AskPlaceModal: React.FC<{
  itineraryId: number;
  activity: ItineraryActivity | null;
  destinationName: string;
  onClose: () => void;
}> = ({ itineraryId, activity, destinationName, onClose }) => {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!activity) return null;

  const ask = async (q: string) => {
    if (!q.trim()) return;
    setLoading(true);
    setQuestion(q);
    try {
      if (itineraryId > 0) {
        const res = await api.post(`/itineraries/${itineraryId}/activities/${activity.id}/ask`, { question: q });
        setAnswer(res.data.answer);
      } else {
        // Guest preview fallback answer from local details
        const det = activity.details_json || {};
        setAnswer(
          `${activity.title} (${destinationName}): ${det.why_visit || activity.description} ` +
            `Recommended duration: ${det.recommended_duration || '1.5 hours'}. ` +
            `Sign in to unlock live conversational AI follow-ups.`
        );
      }
    } catch {
      setAnswer('Unable to reach AI guide right now. Please verify details in the Know More drawer.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/60 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
      <Card className="max-w-lg w-full p-6 space-y-4 relative">
        <button
          onClick={onClose}
          aria-label="Close Ask AI modal"
          className="absolute right-4 top-4 rounded-full p-1.5 text-navy-muted hover:bg-stone-100"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <div className="rounded-2xl bg-lavender-soft p-2.5 text-lavender-dark">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-bold text-navy">Ask AI About {activity.title}</h3>
            <p className="text-xs text-navy-muted">{activity.location_name}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_AI_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => ask(q)}
              className="rounded-full border border-stone-200 bg-warmWhite px-3 py-1 text-[11px] font-semibold text-navy hover:bg-skyBlue-soft"
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a specific question about this attraction..."
            className="flex-1 rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-2xl bg-coral px-4 py-2 text-xs font-bold text-white"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>

        {loading && (
          <div className="flex items-center gap-2 text-xs text-navy-muted">
            <Clock className="h-3.5 w-3.5 animate-spin" /> Consulting TravelSathi local guide...
          </div>
        )}

        {answer && (
          <div className="rounded-2xl bg-skyBlue-soft/60 border border-skyBlue/25 p-4 text-xs text-navy whitespace-pre-line leading-relaxed">
            {answer}
          </div>
        )}
      </Card>
    </div>
  );
};
