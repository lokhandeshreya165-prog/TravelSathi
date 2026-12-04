import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import {
  Bell,
  Bookmark,
  CheckCircle2,
  ClipboardList,
  Compass,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Trash2,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Business, RecommendationItem, Trip } from '../types/api';
import { Badge, Card } from '../components/ui/Common';

export const TouristDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const { data: trips } = useQuery({
    queryKey: ['my-trips'],
    queryFn: async () => (await api.get<Trip[]>('/itineraries')).data,
  });
  const { data: saved, refetch: refetchSaved } = useQuery({
    queryKey: ['my-saved'],
    queryFn: async () => (await api.get<any[]>('/users/me/saved')).data,
  });
  const { data: bookings } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: async () => (await api.get<any[]>('/bookings')).data,
  });
  const { data: notifications } = useQuery({
    queryKey: ['my-notifications'],
    queryFn: async () => (await api.get<any[]>('/notifications')).data,
  });
  const { data: weather } = useQuery({
    queryKey: ['dashboard-weather', user?.profile?.city],
    queryFn: async () => (await api.get(`/weather?city=${encodeURIComponent(user?.profile?.city || 'Goa')}`)).data,
  });
  const { data: mlRecs } = useQuery({
    queryKey: ['dashboard-ml-recs', user?.id],
    queryFn: async () =>
      (
        await api.post<{ recommendations: RecommendationItem[] }>('/recommendations/destinations', {
          origin_city: user?.profile?.city || 'Pune',
          budget_inr: 12000,
          duration_days: 3,
          travellers: 2,
          interests: user?.preferences?.interests?.length ? user.preferences.interests : ['Nature', 'Beaches'],
          season: 'Winter',
          top_k: 3,
        })
      ).data.recommendations,
  });

  const removeSaved = async (id: number) => {
    await api.delete(`/users/me/saved/${id}`);
    showToast('Removed bookmark.', 'info');
    refetchSaved();
  };

  const totalTripBudget = trips?.reduce((acc, t) => acc + t.total_budget_inr, 0) || 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      {/* Welcome Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-coral-soft via-warmWhite to-skyBlue-soft border border-stone-200/80 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <Badge variant="coral">Personalized Tourist Dashboard</Badge>
          <h1 className="font-display text-3xl font-bold text-navy">
            Welcome back, {user?.full_name}!
          </h1>
          <p className="text-sm text-navy-muted">
            Your saved trips, personalized recommendations, budget overview, and live weather snapshot.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/planner"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-coral px-4 py-2.5 text-xs font-bold text-white hover:bg-coral-dark"
          >
            <Sparkles className="h-4 w-4" /> AI Trip Planner
          </Link>
          <Link
            to="/groups"
            className="rounded-2xl bg-skyBlue px-4 py-2.5 text-xs font-bold text-white hover:bg-skyBlue-dark"
          >
            Group Trips
          </Link>
          <Link
            to="/profile"
            className="rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-xs font-bold text-navy"
          >
            Edit Preferences
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="p-5">
          <p className="text-xs font-semibold text-navy-muted">My Trips</p>
          <p className="text-2xl font-bold text-coral mt-1">{trips?.length ?? 0}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-navy-muted">Saved Places</p>
          <p className="text-2xl font-bold text-skyBlue-dark mt-1">{saved?.length ?? 0}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-navy-muted">Planned Budgets Total</p>
          <p className="text-2xl font-bold text-warmOrange-dark mt-1">
            ₹{Math.round(totalTripBudget).toLocaleString()}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold text-navy-muted">Weather ({weather?.location || 'Goa'})</p>
          <p className="text-lg font-bold text-navy mt-1 flex items-center gap-1.5">
            <Sun className="h-4 w-4 text-warmOrange" />
            {weather ? `${weather.temperature_c}°C` : '—'}
          </p>
          <p className="text-[11px] text-navy-muted truncate">{weather?.condition}</p>
        </Card>
      </div>

      {/* Recommended Destinations */}
      {mlRecs && mlRecs.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-navy flex items-center gap-2">
              <Compass className="h-5 w-5 text-coral" /> Recommended Destinations For You
            </h2>
            <Link to="/recommendations" className="text-xs font-bold text-skyBlue-dark hover:underline">
              Customize ML Finder →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {mlRecs.map((rec) => (
              <Card key={rec.slug} className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-navy">{rec.name}</h3>
                  <Badge variant="orange">{Math.round(rec.match_score * 100)}% Fit</Badge>
                </div>
                <p className="text-xs text-navy-muted">{rec.explanation}</p>
                <Link
                  to={`/planner?destination=${encodeURIComponent(rec.name)}`}
                  className="inline-block text-xs font-bold text-coral hover:underline pt-1"
                >
                  Generate AI Itinerary →
                </Link>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-navy flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-coral" /> My Trips
            </h2>
            <Link to="/budget" className="text-xs font-bold text-skyBlue-dark hover:underline flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5" /> Budget Overview
            </Link>
          </div>
          {trips?.length ? (
            trips.map((t) => (
              <div key={t.id} className="rounded-2xl bg-warmWhite border border-stone-100 p-3.5 flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold text-navy">{t.title}</p>
                  <p className="text-navy-muted">
                    {t.start_date} to {t.end_date} • Target ₹{Math.round(t.total_budget_inr).toLocaleString()}
                  </p>
                </div>
                <Link to="/planner" className="rounded-xl bg-coral-soft px-3 py-1.5 font-bold text-coral-dark">
                  Open
                </Link>
              </div>
            ))
          ) : (
            <p className="text-xs text-navy-muted">No saved trips yet. Launch the AI Trip Planner to create one!</p>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-bold text-navy flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-skyBlue" /> Saved Places
          </h2>
          {saved?.length ? (
            saved.map((s) => (
              <div key={s.id} className="rounded-2xl bg-warmWhite border border-stone-100 p-3.5 flex justify-between items-center text-xs">
                <span>
                  <strong className="text-navy">{s.place_name}</strong>{' '}
                  <Badge variant="lavender" className="ml-1">{s.place_type}</Badge>
                </span>
                <button onClick={() => removeSaved(s.id)} className="text-navy-muted hover:text-coral-dark">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          ) : (
            <p className="text-xs text-navy-muted">Bookmark destinations or stays to view them here.</p>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-bold text-navy">Recent Activities & Enquiries</h2>
          {bookings?.length ? (
            bookings.map((b) => (
              <div key={b.id} className="rounded-2xl border border-stone-100 bg-warmWhite p-3.5 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-bold text-navy">Enquiry #{b.id}</span>
                  <Badge variant="orange">{b.status}</Badge>
                </div>
                <p className="text-navy-muted">{b.owner_response_note}</p>
              </div>
            ))
          ) : (
            <p className="text-xs text-navy-muted">No recent booking enquiries yet.</p>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-bold text-navy flex items-center gap-2">
            <Bell className="h-4 w-4 text-warmOrange" /> Travel Recommendations & Alerts
          </h2>
          {notifications?.length ? (
            notifications.map((n) => (
              <div key={n.id} className="rounded-2xl bg-skyBlue-soft/50 border border-skyBlue/20 p-3.5 text-xs">
                <p className="font-bold text-navy">{n.title}</p>
                <p className="text-navy-muted">{n.message}</p>
              </div>
            ))
          ) : (
            <p className="text-xs text-navy-muted">You are all caught up!</p>
          )}
        </Card>
      </div>
    </div>
  );
};

export const BusinessDashboard: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Tour guides');
  const [locationName, setLocationName] = useState('Goa');
  const [description, setDescription] = useState('');

  const { data: myBusinesses, refetch } = useQuery({
    queryKey: ['my-businesses'],
    queryFn: async () => (await api.get<Business[]>('/businesses/mine')).data,
  });
  const { data: bookings, refetch: refetchBookings } = useQuery({
    queryKey: ['biz-bookings'],
    queryFn: async () => (await api.get<any[]>('/bookings')).data,
  });

  const handleRegisterBiz = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/businesses', {
        name,
        category,
        location_name: locationName,
        description,
        contact_email: user?.email || 'owner@travelsathi.demo',
        eco_friendly: true,
      });
      setName('');
      setDescription('');
      showToast('Business submitted! Pending admin approval.', 'success');
      refetch();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Registration failed.', 'error');
    }
  };

  const updateStatus = async (bookingId: number, statusValue: 'CONFIRMED' | 'CANCELLED') => {
    await api.patch(`/bookings/${bookingId}/status`, {
      status: statusValue,
      owner_response_note: `Updated to ${statusValue} by provider.`,
    });
    showToast(`Enquiry #${bookingId} marked ${statusValue}.`, 'success');
    refetchBookings();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Badge variant="orange">
          <Store className="h-3.5 w-3.5" /> Business Owner Portal
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy">Manage Listings & Enquiries</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 p-6 space-y-4">
          <h2 className="font-bold text-lg text-navy">Register New Local Business</h2>
          <form onSubmit={handleRegisterBiz} className="space-y-3">
            <input
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Business name"
              className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
            >
              <option>Tour guides</option>
              <option>Hotels</option>
              <option>Homestays</option>
              <option>Restaurants</option>
              <option>Adventure activity providers</option>
              <option>Local transportation</option>
              <option>Travel agencies</option>
              <option>Cultural experiences</option>
            </select>
            <input
              required
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="City / Locality"
              className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
            />
            <textarea
              required
              minLength={15}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your offerings and local expertise..."
              className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
            />
            <button type="submit" className="w-full rounded-2xl bg-coral py-2.5 text-sm font-bold text-white hover:bg-coral-dark">
              Submit Business Listing
            </button>
          </form>
        </Card>

        <div className="lg:col-span-7 space-y-6">
          <Card className="p-6 space-y-3">
            <h2 className="font-bold text-lg text-navy">My Businesses</h2>
            {myBusinesses?.map((b) => (
              <div key={b.id} className="rounded-2xl bg-warmWhite border border-stone-100 p-4 flex justify-between items-center text-xs">
                <div>
                  <p className="font-bold text-navy text-sm">{b.name}</p>
                  <p className="text-navy-muted">
                    {b.category} • {b.location_name}
                  </p>
                </div>
                <Badge variant={b.status === 'APPROVED' ? 'sky' : 'orange'}>{b.status}</Badge>
              </div>
            ))}
          </Card>

          <Card className="p-6 space-y-3">
            <h2 className="font-bold text-lg text-navy">Incoming Booking Enquiries</h2>
            {bookings?.length ? (
              bookings.map((b) => (
                <div key={b.id} className="rounded-2xl border border-stone-200 p-4 text-xs space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-navy">
                      Enquiry #{b.id} ({b.guests} guests) — Est. ₹{Math.round(b.estimated_amount_inr)}
                    </span>
                    <Badge variant="neutral">{b.status}</Badge>
                  </div>
                  <p className="text-navy-muted">{b.notes}</p>
                  {b.status !== 'CONFIRMED' && b.status !== 'CANCELLED' && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => updateStatus(b.id, 'CONFIRMED')}
                        className="rounded-xl bg-skyBlue px-3 py-1 text-white font-bold"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => updateStatus(b.id, 'CANCELLED')}
                        className="rounded-xl border border-coral/40 bg-coral-soft px-3 py-1 text-coral-dark font-bold"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <p className="text-xs text-navy-muted">No enquiries yet.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC = () => {
  const { showToast } = useToast();

  const { data: analytics, refetch: refetchAnalytics } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => (await api.get('/admin/analytics')).data,
  });
  const { data: approvals, refetch: refetchApprovals } = useQuery({
    queryKey: ['admin-approvals'],
    queryFn: async () => (await api.get('/admin/approvals')).data,
  });
  const { data: usersList, refetch: refetchUsers } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => (await api.get<any[]>('/admin/users')).data,
  });
  const { data: logs } = useQuery({
    queryKey: ['admin-logs'],
    queryFn: async () => (await api.get<any[]>('/admin/audit-logs')).data,
  });

  const verifyBiz = async (id: number, statusValue: 'APPROVED' | 'REJECTED') => {
    await api.patch(`/admin/businesses/${id}/verify?status_value=${statusValue}`);
    showToast(`Business #${id} ${statusValue}.`, 'success');
    refetchApprovals();
    refetchAnalytics();
  };

  const verifyGem = async (id: number, statusValue: 'APPROVED' | 'REJECTED') => {
    await api.patch(`/admin/hidden-gems/${id}/verify?status_value=${statusValue}`);
    showToast(`Hidden Gem #${id} ${statusValue}.`, 'success');
    refetchApprovals();
    refetchAnalytics();
  };

  const toggleUser = async (id: number, currentActive: boolean) => {
    try {
      await api.patch(`/admin/users/${id}/status?is_active=${!currentActive}`);
      showToast('User status updated.', 'info');
      refetchUsers();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Could not update user.', 'error');
    }
  };

  const kpis = analytics?.kpis || {};

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Badge variant="lavender">
          <ShieldCheck className="h-3.5 w-3.5" /> Admin Governance Console
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy">Platform Analytics & Moderation</h1>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {[
          { label: 'Total Users', value: kpis.total_users },
          { label: 'Destinations', value: kpis.total_destinations },
          { label: 'Hotels', value: kpis.total_hotels },
          { label: 'AI Trips', value: kpis.total_trips },
          { label: 'Pending Approvals', value: (kpis.pending_business_approvals || 0) + (kpis.pending_destination_approvals || 0) },
        ].map((item) => (
          <Card key={item.label} className="p-4">
            <p className="text-xs text-navy-muted">{item.label}</p>
            <p className="text-2xl font-bold text-navy">{item.value ?? '—'}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 p-6 space-y-4">
          <h2 className="font-bold text-navy">Destination Categories Distribution</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.destination_categories || []}>
                <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#54A0FF" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-6 p-6 space-y-4">
          <h2 className="font-bold text-navy">Pending Verification Queues</h2>
          <div className="space-y-3 max-h-56 overflow-y-auto">
            {approvals?.pending_businesses?.map((b: any) => (
              <div key={`b-${b.id}`} className="rounded-2xl bg-warmWhite border border-stone-200 p-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-navy">Business: {b.name}</p>
                  <p className="text-navy-muted">
                    {b.category} • {b.location_name}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => verifyBiz(b.id, 'APPROVED')} className="text-skyBlue-dark">
                    <CheckCircle2 className="h-5 w-5" />
                  </button>
                  <button onClick={() => verifyBiz(b.id, 'REJECTED')} className="text-coral-dark">
                    <XCircle className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ))}
            {approvals?.pending_hidden_gems?.map((g: any) => (
              <div key={`g-${g.id}`} className="rounded-2xl bg-warmOrange-soft p-3 flex items-center justify-between text-xs">
                <div>
                  <p className="font-bold text-navy">Hidden Gem: {g.name}</p>
                  <p className="text-navy-muted">{g.location_name}</p>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => verifyGem(g.id, 'APPROVED')} className="text-skyBlue-dark">
                    <CheckCircle2 className="h-5 w-5" />
                  </button>
                  <button onClick={() => verifyGem(g.id, 'REJECTED')} className="text-coral-dark">
                    <XCircle className="h-5 w-5" />
                  </button>
                </div>
              </div>
            ))}
            {!approvals?.pending_businesses?.length && !approvals?.pending_hidden_gems?.length && (
              <p className="text-xs text-navy-muted">All moderation queues are clear.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6 space-y-3">
          <h2 className="font-bold text-navy flex items-center gap-2">
            <Users className="h-4 w-4 text-skyBlue" /> User Accounts
          </h2>
          <div className="max-h-64 overflow-y-auto divide-y divide-stone-100 text-xs">
            {usersList?.map((u) => (
              <div key={u.id} className="py-2 flex items-center justify-between">
                <div>
                  <p className="font-bold text-navy">{u.full_name}</p>
                  <p className="text-navy-muted">
                    {u.email} • {u.role}
                  </p>
                </div>
                <button
                  onClick={() => toggleUser(u.id, u.is_active)}
                  className={`rounded-xl px-2.5 py-1 font-bold ${
                    u.is_active ? 'bg-skyBlue-soft text-skyBlue-dark' : 'bg-coral-soft text-coral-dark'
                  }`}
                >
                  {u.is_active ? 'Active' : 'Suspended'}
                </button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-bold text-navy">Recent Security & Moderation Audit Logs</h2>
          <div className="max-h-64 overflow-y-auto space-y-2 text-xs">
            {logs?.map((l) => (
              <div key={l.id} className="rounded-xl bg-warmWhite border border-stone-200 px-3 py-2">
                <span className="font-bold text-navy">{l.action}</span> ({l.resource_type}) —{' '}
                <span className="text-navy-muted">{new Date(l.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
