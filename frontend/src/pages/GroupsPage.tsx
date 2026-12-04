import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, Sparkles, Users, Vote } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Card, EmptyState } from '../components/ui/Common';

export const GroupsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [groups, setGroups] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [settlements, setSettlements] = useState<any>(null);

  const [newName, setNewName] = useState('');
  const [newDest, setNewDest] = useState('Goa');
  const [newBudget, setNewBudget] = useState(15000);
  const [joinCode, setJoinCode] = useState('');
  const [voteOption, setVoteOption] = useState('North Goa Beaches & Aguada');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState(1200);

  const loadGroups = async () => {
    if (!user) return;
    const res = await api.get('/groups');
    setGroups(res.data);
    if (res.data.length > 0) {
      const target = selected ? res.data.find((g: any) => g.id === selected.id) || res.data[0] : res.data[0];
      setSelected(target);
      const s = await api.get(`/groups/${target.id}/settlements`);
      setSettlements(s.data);
    }
  };

  useEffect(() => {
    loadGroups();
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/groups', {
        name: newName,
        destination_name: newDest,
        budget_inr: newBudget,
        interests: ['Beaches', 'Adventure', 'Food and culture'],
      });
      setNewName('');
      showToast(`Group created! Invite code: ${res.data.invite_code}`, 'success');
      await loadGroups();
    } catch {
      showToast('Could not create group.', 'error');
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/groups/join', { invite_code: joinCode });
      setJoinCode('');
      showToast('Joined group successfully!', 'success');
      await loadGroups();
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Invalid invite code.', 'error');
    }
  };

  const handleGenerateGroupPlan = async () => {
    if (!selected) return;
    const res = await api.post(`/groups/${selected.id}/generate-itinerary`);
    setSelected(res.data);
    showToast('Consensus group itinerary generated!', 'success');
  };

  const handleVote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const res = await api.post(`/groups/${selected.id}/vote`, {
      vote_type: 'itinerary',
      option_label: voteOption,
    });
    setSelected(res.data);
    showToast('Vote recorded!', 'success');
  };

  const handleAddGroupExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    await api.post('/expenses', {
      group_id: selected.id,
      category: 'Food',
      title: expTitle,
      amount_inr: expAmount,
      is_estimated: false,
    });
    setExpTitle('');
    const s = await api.get(`/groups/${selected.id}/settlements`);
    setSettlements(s.data);
    showToast('Shared expense added and settlements recalculated!', 'success');
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={<Users className="h-7 w-7" />}
          title="Join TravelSathi and unlock your personalized travel experience!"
          description="Sign in to create private travel groups, vote on plans, and settle shared expenses."
          action={
            <div className="flex gap-2">
              <Link to="/login" className="rounded-2xl bg-coral px-5 py-2.5 text-sm font-bold text-white">
                Sign In
              </Link>
              <Link to="/register" className="rounded-2xl bg-skyBlue px-5 py-2.5 text-sm font-bold text-white">
                Create Account
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Badge variant="sky">
          <Users className="h-3.5 w-3.5" /> Collaborative Planning & Split Settlements
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-bold text-navy">Smart Group Trip Planner</h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-5">
          <Card className="p-5 space-y-3">
            <h2 className="font-bold text-sm text-navy">Create Travel Group</h2>
            <form onSubmit={handleCreate} className="space-y-2.5">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Group name (e.g., Goa Squad)"
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={newDest}
                  onChange={(e) => setNewDest(e.target.value)}
                  placeholder="Destination"
                  className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newBudget}
                  onChange={(e) => setNewBudget(Number(e.target.value))}
                  className="rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                />
              </div>
              <button type="submit" className="w-full rounded-2xl bg-coral py-2 text-xs font-bold text-white hover:bg-coral-dark">
                <Plus className="inline h-3.5 w-3.5 mr-1" /> Create Group
              </button>
            </form>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="font-bold text-sm text-navy">Join via Invitation Code</h2>
            <form onSubmit={handleJoin} className="flex gap-2">
              <input
                required
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="e.g., GOASQUAD"
                className="flex-1 rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs uppercase"
              />
              <button type="submit" className="rounded-2xl bg-skyBlue px-4 py-2 text-xs font-bold text-white">
                Join
              </button>
            </form>
          </Card>

          <Card className="p-5 space-y-2">
            <h2 className="font-bold text-sm text-navy">My Groups</h2>
            {groups.map((g) => (
              <button
                key={g.id}
                onClick={async () => {
                  setSelected(g);
                  const s = await api.get(`/groups/${g.id}/settlements`);
                  setSettlements(s.data);
                }}
                className={`w-full text-left rounded-2xl p-3 text-xs border ${
                  selected?.id === g.id ? 'bg-skyBlue-soft border-skyBlue' : 'bg-warmWhite border-stone-200'
                }`}
              >
                <p className="font-bold text-navy">{g.name}</p>
                <p className="text-navy-muted">
                  {g.destination_name} • Code: <span className="font-mono font-bold">{g.invite_code}</span>
                </p>
              </button>
            ))}
          </Card>
        </div>

        <div className="lg:col-span-8 space-y-6">
          {selected ? (
            <>
              <Card className="p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-navy">{selected.name}</h2>
                    <p className="text-xs text-navy-muted">
                      Invite Code: <span className="font-mono font-bold text-coral">{selected.invite_code}</span> •{' '}
                      {selected.members.length} members
                    </p>
                  </div>
                  <button
                    onClick={handleGenerateGroupPlan}
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-coral px-4 py-2 text-xs font-bold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Generate Group Itinerary
                  </button>
                </div>

                <div className="rounded-2xl bg-warmWhite border border-stone-200 p-4 text-xs space-y-1">
                  <p>
                    <strong>Aggregated Common Interests:</strong>{' '}
                    {(selected.common_preferences?.top_interests || []).join(', ')}
                  </p>
                  <p>
                    <strong>Average Member Budget:</strong> ₹
                    {Math.round(selected.common_preferences?.avg_budget_inr || 0).toLocaleString()}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {selected.members.map((m: any) => (
                    <div key={m.user_id} className="rounded-2xl border border-stone-200 px-3 py-2 text-xs">
                      <span className="font-bold text-navy">{m.full_name}</span> ({m.role}) — Budget ₹
                      {Math.round(m.budget_inr).toLocaleString()}
                    </div>
                  ))}
                </div>

                {selected.generated_itinerary && (
                  <div className="pt-3 border-t border-stone-200 space-y-2">
                    <p className="text-xs font-bold text-navy">Consensus Group Itinerary</p>
                    <p className="text-xs text-navy-muted">{selected.generated_itinerary.summary}</p>
                  </div>
                )}
              </Card>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-sm text-navy flex items-center gap-1.5">
                  <Vote className="h-4 w-4 text-skyBlue" /> Destination & Itinerary Voting
                </h3>
                <form onSubmit={handleVote} className="flex gap-2">
                  <input
                    value={voteOption}
                    onChange={(e) => setVoteOption(e.target.value)}
                    className="flex-1 rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                  />
                  <button type="submit" className="rounded-2xl bg-skyBlue px-4 py-2 text-xs font-bold text-white">
                    Cast Vote
                  </button>
                </form>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(selected.vote_tally || {}).map(([label, count]: any) => (
                    <Badge key={label} variant="lavender">
                      <Check className="h-3 w-3" /> {label.replace('itinerary:', '')}: {count} vote(s)
                    </Badge>
                  ))}
                </div>
              </Card>

              {settlements && (
                <Card className="p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-navy">Shared Expenses & Split Settlements</h3>
                    <span className="text-xs font-bold text-coral">
                      Total Spend: ₹{Math.round(settlements.total_group_spend_inr).toLocaleString()}
                    </span>
                  </div>

                  <form onSubmit={handleAddGroupExpense} className="flex gap-2">
                    <input
                      required
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="Expense description (e.g., Ferry tickets)"
                      className="flex-1 rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      value={expAmount}
                      onChange={(e) => setExpAmount(Number(e.target.value))}
                      className="w-28 rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-xs"
                    />
                    <button type="submit" className="rounded-2xl bg-coral px-4 py-2 text-xs font-bold text-white">
                      Add Split
                    </button>
                  </form>

                  <div className="space-y-2">
                    {settlements.settlements.length === 0 ? (
                      <p className="text-xs text-navy-muted">All group balances are currently settled.</p>
                    ) : (
                      settlements.settlements.map((s: any, idx: number) => (
                        <div key={idx} className="rounded-2xl bg-skyBlue-soft border border-skyBlue/30 px-3 py-2 text-xs text-navy">
                          <strong>{s.from_name}</strong> owes <strong>{s.to_name}</strong>{' '}
                          <span className="font-bold">₹{Math.round(s.amount_inr).toLocaleString()}</span>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              )}
            </>
          ) : (
            <EmptyState title="Select or create a group" description="Use the left panel to start a collaborative trip." />
          )}
        </div>
      </div>
    </div>
  );
};
