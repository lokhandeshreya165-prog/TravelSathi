import React, { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CloudRain,
  Leaf,
  LocateFixed,
  PhoneCall,
  ShieldAlert,
  Sun,
  Train,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Destination, Hotel, Trip } from '../types/api';
import { Badge, Card } from '../components/ui/Common';

export const SafetyPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [sharingActive, setSharingActive] = useState(false);
  const [nearby, setNearby] = useState<any>(null);
  const [contacts, setContacts] = useState<any[]>([]);
  const [guidelines, setGuidelines] = useState<any>(null);

  const [cName, setCName] = useState('');
  const [cRel, setCRel] = useState('Family');
  const [cPhone, setCPhone] = useState('');

  const [showSosConfirm, setShowSosConfirm] = useState(false);
  const [sosResponse, setSosResponse] = useState<any>(null);

  useEffect(() => {
    api.get('/safety/guidelines').then((res) => setGuidelines(res.data));
    if (user) {
      api.get('/safety/contacts').then((res) => setContacts(res.data));
    }
  }, [user]);

  const fetchNearby = async (lat: number, lon: number) => {
    const res = await api.get(`/safety/nearby?lat=${lat}&lon=${lon}`);
    setNearby(res.data);
  };

  const requestLocation = () => {
    if (!navigator.geolocation) {
      setCoords({ lat: 18.5204, lon: 73.8567 });
      fetchNearby(18.5204, 73.8567);
      showToast('Browser geolocation unavailable; loaded sample Pune coordinates.', 'info');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lon = Number(pos.coords.longitude.toFixed(5));
        setCoords({ lat, lon });
        setSharingActive(true);
        fetchNearby(lat, lon);
        showToast('Location permission granted and nearby services loaded.', 'success');
      },
      () => {
        setCoords({ lat: 15.2993, lon: 74.124 });
        fetchNearby(15.2993, 74.124);
        showToast('Location permission declined; loaded sample Goa reference coordinates.', 'info');
      }
    );
  };

  const stopSharing = () => {
    setSharingActive(false);
    setCoords(null);
    showToast('Location sharing stopped.', 'info');
  };

  const addContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return showToast('Sign in to save emergency contacts.', 'info');
    const res = await api.post('/safety/contacts', { name: cName, relation: cRel, phone: cPhone });
    setContacts((prev) => [...prev, res.data]);
    setCName('');
    setCPhone('');
    showToast('Trusted contact added.', 'success');
  };

  const deleteContact = async (id: number) => {
    await api.delete(`/safety/contacts/${id}`);
    setContacts((prev) => prev.filter((c) => c.id !== id));
  };

  const triggerSos = async () => {
    if (!user) return showToast('Please sign in to log an SOS alert.', 'info');
    const res = await api.post('/safety/sos', {
      latitude: coords?.lat,
      longitude: coords?.lon,
      confirmed: true,
    });
    setSosResponse(res.data);
    setShowSosConfirm(false);
    showToast('SOS alert logged. Remember to call 112 in an active emergency.', 'info');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge variant="danger">
            <ShieldAlert className="h-3.5 w-3.5" /> Safety & Emergency Assistance
          </Badge>
          <h1 className="mt-2 font-display text-3xl font-bold text-navy">Travel Safety & SOS</h1>
          <p className="text-sm text-navy-muted">
            Explicit-consent location tools, nearby medical/police stations, and verified official helplines.
          </p>
        </div>

        <button
          onClick={() => setShowSosConfirm(true)}
          className="rounded-2xl bg-coral-dark px-5 py-3 text-sm font-bold text-white shadow-lg hover:bg-red-700"
        >
          Emergency SOS Alert
        </button>
      </div>

      {sosResponse && (
        <Card className="p-5 border-coral bg-coral-soft space-y-2">
          <p className="font-bold text-navy">{sosResponse.honest_status_notice}</p>
          <p className="text-xs text-navy font-mono bg-white p-3 rounded-2xl border border-coral/30">
            {sosResponse.shareable_message}
          </p>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 p-6 space-y-4">
          <h2 className="font-bold text-lg text-navy flex items-center gap-2">
            <LocateFixed className="h-5 w-5 text-skyBlue" /> Geolocation & Nearby Aid
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={requestLocation}
              className="rounded-2xl bg-skyBlue px-4 py-2 text-xs font-bold text-white hover:bg-skyBlue-dark"
            >
              Allow Location & Find Nearby Aid
            </button>
            {sharingActive && (
              <button
                onClick={stopSharing}
                className="rounded-2xl border border-coral bg-coral-soft px-4 py-2 text-xs font-bold text-coral-dark"
              >
                Stop Location Sharing
              </button>
            )}
          </div>
          {coords && (
            <p className="text-xs text-skyBlue-dark font-semibold">
              Active coordinates: {coords.lat}, {coords.lon}
            </p>
          )}

          {nearby && (
            <div className="space-y-3 pt-2">
              <p className="text-[11px] text-navy-muted">Source: {nearby.hospitals.source}</p>
              {['hospitals', 'police_stations', 'pharmacies'].map((groupKey) => (
                <div key={groupKey} className="space-y-1">
                  <p className="text-xs font-bold uppercase text-navy">{groupKey.replace('_', ' ')}</p>
                  {nearby[groupKey].places.map((p: any, idx: number) => (
                    <div key={idx} className="rounded-2xl bg-warmWhite border border-stone-100 px-3 py-2 text-xs flex justify-between">
                      <span>{p.name}</span>
                      <span className="font-bold text-coral">{p.distance_km} km</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-6 p-6 space-y-5">
          <div>
            <h2 className="font-bold text-lg text-navy flex items-center gap-2">
              <PhoneCall className="h-5 w-5 text-coral" /> Official Indian Emergency Numbers
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {guidelines?.official_helplines_india?.map((h: any) => (
                <div key={h.number} className="rounded-2xl bg-warmOrange-soft/60 p-3 text-xs">
                  <p className="text-navy-muted">{h.label}</p>
                  <p className="text-base font-bold text-navy">{h.number}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-stone-200 space-y-3">
            <h3 className="font-bold text-sm text-navy">Your Trusted Emergency Contacts</h3>
            <form onSubmit={addContact} className="grid grid-cols-3 gap-2">
              <input
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Name"
                className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
              />
              <input
                required
                value={cRel}
                onChange={(e) => setCRel(e.target.value)}
                placeholder="Relation"
                className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
              />
              <input
                required
                value={cPhone}
                onChange={(e) => setCPhone(e.target.value)}
                placeholder="Phone"
                className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
              />
              <button type="submit" className="col-span-3 rounded-2xl bg-coral py-2 text-xs font-bold text-white">
                Add Trusted Contact
              </button>
            </form>
            <div className="space-y-2">
              {contacts.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-2xl border border-stone-200 px-3 py-2 text-xs">
                  <span>
                    <strong>{c.name}</strong> ({c.relation}) — {c.phone}
                  </span>
                  <button onClick={() => deleteContact(c.id)} className="text-navy-muted hover:text-coral-dark">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {showSosConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4">
          <Card className="max-w-md w-full p-6 space-y-4">
            <h3 className="font-bold text-lg text-coral-dark flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" /> Confirm SOS Action
            </h3>
            <p className="text-xs text-navy leading-relaxed">
              This action logs an SOS alert in your TravelSathi account and prepares an emergency message with your
              shared coordinates for your trusted contacts. <strong>It does not automatically call 112/police.</strong>{' '}
              For life-threatening emergencies, dial 112 directly.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowSosConfirm(false)}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={triggerSos}
                className="rounded-xl bg-coral-dark px-4 py-2 text-xs font-bold text-white"
              >
                Confirm & Log SOS
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export const WeatherPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [city, setCity] = useState(searchParams.get('city') || 'Goa');
  const [queryCity, setQueryCity] = useState(searchParams.get('city') || 'Goa');

  const { data, isLoading } = useQuery({
    queryKey: ['weather', queryCity],
    queryFn: async () => (await api.get(`/weather?city=${encodeURIComponent(queryCity)}`)).data,
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <Badge variant="sky">
          <Sun className="h-3.5 w-3.5" /> Weather-Adaptive Travel Intelligence
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy">Weather & Activity Advisor</h1>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          setQueryCity(city);
        }}
        className="flex gap-2"
      >
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Enter destination (e.g., Goa, Lonavala, Manali)"
          className="flex-1 rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-sm"
        />
        <button type="submit" className="rounded-2xl bg-skyBlue px-5 py-2.5 text-sm font-bold text-white">
          Check Weather
        </button>
      </form>

      {isLoading ? (
        <Card className="p-8 animate-pulse h-48">
          <div className="h-full w-full rounded-2xl bg-stone-100" />
        </Card>
      ) : (
        data && (
          <Card className="p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-bold text-navy">{data.location}</h2>
                <p className="text-xs text-navy-muted">
                  Source: {data.source} • Updated: {new Date(data.fetched_at).toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-coral">{data.temperature_c}°C</p>
                <p className="text-xs text-navy-muted">
                  {data.condition} • Rain: {data.rainfall_mm} mm
                </p>
              </div>
            </div>

            {data.alerts?.length > 0 && (
              <div className="rounded-2xl bg-warmOrange-soft border border-warmOrange/30 p-3 text-xs text-navy space-y-1">
                {data.alerts.map((a: string, i: number) => (
                  <p key={i} className="flex items-center gap-1.5">
                    <CloudRain className="h-4 w-4 shrink-0 text-warmOrange-dark" /> {a}
                  </p>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {data.forecast.map((f: any) => (
                <div key={f.day} className="rounded-2xl bg-skyBlue-soft/60 p-3 text-xs">
                  <p className="font-bold text-navy">{f.day}</p>
                  <p className="text-lg font-bold text-skyBlue-dark">{f.temp_c}°C</p>
                  <p className="text-navy-muted">{f.condition} • {f.rain_chance_pct}% rain</p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-stone-100 text-xs">
              <div>
                <p className="font-bold text-navy mb-1">Recommended Activities</p>
                <ul className="list-disc pl-4 space-y-1 text-navy-muted">
                  {data.activity_suggestions.map((s: string, i: number) => <li key={i}>{s}</li>)}
                </ul>
              </div>
              <div>
                <p className="font-bold text-navy mb-1">Indoor / Backup Alternatives</p>
                <ul className="list-disc pl-4 space-y-1 text-navy-muted">
                  {data.indoor_alternatives.map((s: string, i: number) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            </div>
          </Card>
        )
      )}
    </div>
  );
};

export const SustainabilityPage: React.FC = () => {
  const { data: dests } = useQuery({
    queryKey: ['eco-dests'],
    queryFn: async () => (await api.get<{ items: Destination[] }>('/destinations?min_sustainability=85&page_size=6')).data.items,
  });
  const { data: hotels } = useQuery({
    queryKey: ['eco-hotels'],
    queryFn: async () => (await api.get<Hotel[]>('/hotels?eco_only=true')).data,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-10">
      <div>
        <Badge variant="sky">
          <Leaf className="h-3.5 w-3.5" /> Transparent Responsible Tourism
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy">Sustainable Tourism Hub</h1>
        <p className="text-sm text-navy-muted max-w-2xl">
          TravelSathi scores destinations and stays transparently based on public rail/bus connectivity,
          eco-practices, and local ownership—without fabricating third-party certifications.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="p-5 space-y-2">
          <Train className="h-6 w-6 text-skyBlue" />
          <h3 className="font-bold text-navy">Low-Carbon Transit First</h3>
          <p className="text-xs text-navy-muted">
            Prefer overnight Indian Railways routes (e.g., Pune–Madgaon, Neral–Matheran toy train) and state electric buses.
          </p>
        </Card>
        <Card className="p-5 space-y-2">
          <Leaf className="h-6 w-6 text-coral" />
          <h3 className="font-bold text-navy">Plastic-Free Hill Trails</h3>
          <p className="text-xs text-navy-muted">
            Carry refillable steel bottles and pack out waste from sensitive Western Ghats and Himalayan zones.
          </p>
        </Card>
        <Card className="p-5 space-y-2">
          <ShieldAlert className="h-6 w-6 text-warmOrange" />
          <h3 className="font-bold text-navy">Support Local Micro-Economies</h3>
          <p className="text-xs text-navy-muted">
            Book community homestays, local naturalists, and artisanal kitchens directly in our Marketplace.
          </p>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-navy">Top Eco-Conscious Destinations</h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {dests?.map((d) => (
            <Card key={d.id} className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-navy">{d.name}</h3>
                <Badge variant="sky">{d.sustainability_score}/100</Badge>
              </div>
              <p className="text-xs text-navy-muted">{d.sustainability_notes}</p>
            </Card>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-navy">Eco-Friendly Stays (Sample Listings)</h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {hotels?.map((h) => (
            <Card key={h.id} className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-navy">{h.name}</h3>
                <Badge variant="sky">Eco {h.sustainability_score}/100</Badge>
              </div>
              <p className="text-xs text-navy-muted">{h.address}</p>
              <p className="text-xs text-navy-light">{h.sustainability_details}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
};

export const SharedItineraryPage: React.FC = () => {
  const { shareToken } = useParams();
  const { data: trip, isLoading, isError } = useQuery({
    queryKey: ['shared-trip', shareToken],
    queryFn: async () => (await api.get<Trip>(`/itineraries/shared/${shareToken}`)).data,
  });

  if (isLoading) return <div className="p-12 text-center text-sm">Loading shared itinerary...</div>;
  if (isError || !trip) return <div className="p-12 text-center text-sm text-coral-dark">Shared itinerary not found or private.</div>;

  const latest = trip.itineraries?.[0];
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <Card className="p-6 space-y-3">
        <Badge variant="coral">Shared TravelSathi Itinerary</Badge>
        <h1 className="font-display text-3xl font-bold text-navy">{trip.title}</h1>
        <p className="text-sm text-navy-muted">{latest?.summary}</p>
        <div className="space-y-3 pt-4">
          {latest?.activities.map((a) => (
            <div key={a.id} className="rounded-2xl bg-warmWhite border border-stone-200 p-3 text-xs">
              <strong>
                Day {a.day_number} • {a.time_label || a.time_slot.toUpperCase()} — {a.title}
              </strong>
              <p className="text-navy-muted mt-0.5">{a.description}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
