import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Users, Copy, LogOut } from 'lucide-react';
import type { TeamInfo } from '@zerofront/shared';
import { apiRequest } from '../api/http.ts';
import { useAuth } from '../context/AuthContext.tsx';

export function TeamsPage() {
  const { refreshMe } = useAuth();
  const [team, setTeam] = useState<TeamInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [teamName, setTeamName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadTeam = useCallback(async () => {
    try {
      const data = await apiRequest<{ team: TeamInfo | null }>('/api/teams/my');
      setTeam(data.team);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load team');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const data = await apiRequest<{ team: TeamInfo }>('/api/teams', {
        method: 'POST',
        body: JSON.stringify({ name: teamName })
      });
      setTeam(data.team);
      setTeamName('');
      await refreshMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create team');
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const data = await apiRequest<{ team: TeamInfo }>('/api/teams/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode })
      });
      setTeam(data.team);
      setInviteCode('');
      await refreshMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join team');
    }
  }

  async function handleLeave() {
    setError(null);
    try {
      await apiRequest('/api/teams/leave', { method: 'POST' });
      setTeam(null);
      await refreshMe();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to leave team');
    }
  }

  if (loading) {
    return <div className="p-8 text-slate-400">Loading team roster...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <h1 className="text-2xl font-bold text-white flex items-center gap-2">
        <Users className="w-6 h-6 text-cyan-400" />
        Team Management
      </h1>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      {team ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">{team.name}</h2>
              <p className="text-xs text-slate-400 mt-1">
                Share this invite code with teammates so they can join your roster.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm px-3 py-1.5 rounded-lg bg-slate-950 border border-cyan-500/40 text-cyan-300">
                {team.inviteCode}
              </span>
              <button
                type="button"
                onClick={() => void navigator.clipboard.writeText(team.inviteCode)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Copy invite code"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-medium text-slate-300 mb-2">
              Members ({team.members.length}/8)
            </h3>
            <ul className="divide-y divide-slate-800 bg-slate-950 rounded-lg border border-slate-800">
              {team.members.map((m) => (
                <li
                  key={m.id}
                  className="px-4 py-2.5 flex items-center justify-between text-sm"
                >
                  <span className="text-white">{m.username}</span>
                  {m.id === team.captainId && (
                    <span className="text-xs px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                      Captain
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            onClick={() => void handleLeave()}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-sm cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Leave Team
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <form
            onSubmit={handleCreate}
            className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold text-white">Create a Team</h2>
            <input
              type="text"
              required
              minLength={3}
              maxLength={32}
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Packet Phantoms"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold cursor-pointer"
            >
              Create Team
            </button>
          </form>

          <form
            onSubmit={handleJoin}
            className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-lg font-semibold text-white">Join via Invite Code</h2>
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="8-character code"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white uppercase tracking-widest"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold cursor-pointer"
            >
              Join Team
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
