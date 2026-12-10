import { useCallback, useEffect, useState } from 'react';
import { Shield } from 'lucide-react';
import type { AuthUser, BattleRoomSummary, ScenarioSummary } from '@zerofront/shared';
import { apiRequest } from '../api/http.ts';

interface AdminOverviewResponse {
  maxConcurrentRooms: number;
  activeProvisionedRooms: number;
  users: AuthUser[];
  rooms: BattleRoomSummary[];
  scenarios: ScenarioSummary[];
}

export function AdminPage() {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<AdminOverviewResponse>('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleScenario(sc: ScenarioSummary) {
    try {
      await apiRequest(`/api/scenarios/${sc.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled: !sc.isEnabled })
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update scenario');
    }
  }

  async function toggleBan(u: AuthUser) {
    try {
      await apiRequest(`/api/admin/users/${u.id}/ban`, {
        method: 'PATCH',
        body: JSON.stringify({ isBanned: !u.isBanned })
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user status');
    }
  }

  if (!data) {
    return (
      <div className="max-w-6xl mx-auto p-8 text-slate-400">
        {error ? (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300">
            {error}
          </div>
        ) : (
          'Loading admin console...'
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Shield className="w-6 h-6 text-cyan-400" />
          Admin Governance Console
        </h1>
        <div className="text-sm text-slate-300 bg-slate-900 border border-slate-800 px-4 py-2 rounded-lg">
          Capacity: {data.activeProvisionedRooms} / {data.maxConcurrentRooms} active ranges
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Scenarios</h2>
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {data.scenarios.map((sc) => (
            <div key={sc.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-medium text-white">{sc.title}</div>
                <div className="text-xs text-slate-400">{sc.slug}</div>
              </div>
              <button
                type="button"
                onClick={() => void toggleScenario(sc)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  sc.isEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                }`}
              >
                {sc.isEnabled ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Registered Operators</h2>
        <div className="bg-slate-900 border border-slate-800 rounded-xl divide-y divide-slate-800">
          {data.users.map((u) => (
            <div key={u.id} className="p-4 flex items-center justify-between gap-4 text-sm">
              <div>
                <span className="font-medium text-white">{u.username}</span>{' '}
                <span className="text-slate-400">({u.email})</span>
                <span className="ml-2 text-xs uppercase px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                  {u.role}
                </span>
              </div>
              {u.role !== 'admin' && (
                <button
                  type="button"
                  onClick={() => void toggleBan(u)}
                  className={`px-3 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    u.isBanned
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                  }`}
                >
                  {u.isBanned ? 'Unban' : 'Ban'}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
