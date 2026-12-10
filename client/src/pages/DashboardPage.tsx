import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Swords, Plus, DoorOpen, Cpu } from 'lucide-react';
import type {
  BattleRoomSummary,
  RoomMode,
  ScenarioSummary,
  TeamSide
} from '@zerofront/shared';
import { apiRequest } from '../api/http.ts';

export function DashboardPage() {
  const navigate = useNavigate();
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>([]);
  const [rooms, setRooms] = useState<BattleRoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [scenarioId, setScenarioId] = useState('');
  const [mode, setMode] = useState<RoomMode>('team_vs_team');
  const [createSide, setCreateSide] = useState<TeamSide>('red');

  const [joinCode, setJoinCode] = useState('');
  const [joinSide, setJoinSide] = useState<TeamSide>('blue');

  const loadData = useCallback(async () => {
    try {
      const [scRes, rmRes] = await Promise.all([
        apiRequest<{ scenarios: ScenarioSummary[] }>('/api/scenarios'),
        apiRequest<{ rooms: BattleRoomSummary[] }>('/api/rooms')
      ]);
      setScenarios(scRes.scenarios);
      setRooms(rmRes.rooms);
      if (scRes.scenarios.length > 0) {
        setScenarioId((prev) => prev || scRes.scenarios[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateRoom(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const data = await apiRequest<{ room: BattleRoomSummary }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          title,
          scenarioId,
          mode,
          side: mode === 'solo_blue_bot' ? 'blue' : createSide
        })
      });
      navigate(`/rooms/${data.room.id}/lobby`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create room');
    }
  }

  async function handleJoinRoom(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const data = await apiRequest<{ room: BattleRoomSummary }>('/api/rooms/join', {
        method: 'POST',
        body: JSON.stringify({
          roomCode: joinCode,
          side: joinSide
        })
      });
      navigate(`/rooms/${data.room.id}/lobby`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join room');
    }
  }

  if (loading) {
    return <div className="p-8 text-slate-400">Loading cyber range lobby...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Battle Command Lobby</h1>
          <p className="text-sm text-slate-400">
            Launch an isolated Red-vs-Blue cyber range or join an existing match.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleCreateRoom}
          className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-lg font-semibold text-white">
            <Plus className="w-5 h-5 text-cyan-400" />
            Create Battle Room
          </div>

          <div>
            <label className="block text-sm text-slate-300 mb-1">Room Title</label>
            <input
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Friday Night GlassGate Skirmish"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-slate-300 mb-1">Scenario</label>
              <select
                value={scenarioId}
                onChange={(e) => setScenarioId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              >
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.difficulty})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Match Mode</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as RoomMode)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              >
                <option value="team_vs_team">Team vs Team (Live)</option>
                <option value="solo_blue_bot">Solo Blue vs Attack Bot</option>
              </select>
            </div>
          </div>

          {mode === 'team_vs_team' && (
            <div>
              <label className="block text-sm text-slate-300 mb-1">Your Starting Side</label>
              <div className="flex gap-3">
                {(['red', 'blue'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setCreateSide(side)}
                    className={`flex-1 py-2 rounded-lg border text-sm font-medium uppercase cursor-pointer ${
                      createSide === side
                        ? side === 'red'
                          ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                          : 'bg-sky-500/20 border-sky-500 text-sky-300'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                    }`}
                  >
                    {side} Team
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold cursor-pointer"
          >
            Create Room Lobby
          </button>
        </form>

        <form
          onSubmit={handleJoinRoom}
          className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-lg font-semibold text-white">
              <DoorOpen className="w-5 h-5 text-emerald-400" />
              Join Existing Room by Code
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Room Code</label>
              <input
                type="text"
                required
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ZF49K2"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white uppercase tracking-widest"
              />
            </div>

            <div>
              <label className="block text-sm text-slate-300 mb-1">Join Side</label>
              <div className="flex gap-3">
                {(['red', 'blue'] as const).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setJoinSide(side)}
                    className={`flex-1 py-2 rounded-lg border text-sm font-medium uppercase cursor-pointer ${
                      joinSide === side
                        ? side === 'red'
                          ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                          : 'bg-sky-500/20 border-sky-500 text-sky-300'
                        : 'bg-slate-950 border-slate-700 text-slate-400'
                    }`}
                  >
                    {side} Team
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold cursor-pointer"
          >
            Join Battle Room
          </button>
        </form>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Swords className="w-5 h-5 text-cyan-400" />
          Open Lobbies & Your Rooms
        </h2>
        {rooms.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-slate-400 text-sm">
            No battle rooms yet. Create one above to get started.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-800 text-cyan-300">
                      {room.roomCode}
                    </span>
                    <span className="text-xs uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                      {room.status}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white">{room.title}</h3>
                  <p className="text-xs text-slate-400 mt-1">{room.scenarioTitle}</p>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Red: {room.participants.filter((p) => p.side === 'red').length} |
                    Blue: {room.participants.filter((p) => p.side === 'blue').length}
                  </span>
                  <Link
                    to={`/rooms/${room.id}/lobby`}
                    className="text-cyan-400 hover:underline font-medium"
                  >
                    Open Lobby →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white flex items-center gap-2">
          <Cpu className="w-5 h-5 text-cyan-400" />
          Available Cyber Range Scenarios
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {scenarios.map((sc) => (
            <div
              key={sc.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-2"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-white">{sc.title}</h3>
                <span className="text-xs uppercase px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                  {sc.difficulty} · {sc.defaultDurationMinutes}m
                </span>
              </div>
              <p className="text-sm text-slate-400">{sc.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
