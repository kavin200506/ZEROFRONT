import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Copy, Shield, Swords } from 'lucide-react';
import type { BattleRoomSummary } from '@zerofront/shared';
import { apiRequest } from '../api/http.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useSocket } from '../context/SocketContext.tsx';

export function LobbyPage() {
  const { roomId } = useParams<{ roomId: string }>();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [room, setRoom] = useState<BattleRoomSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadRoom = useCallback(async () => {
    if (!roomId) return;
    try {
      const data = await apiRequest<{ room: BattleRoomSummary }>(
        `/api/rooms/${roomId}`
      );
      setRoom(data.room);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load room');
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    void loadRoom();
  }, [loadRoom]);

  useEffect(() => {
    if (!socket || !roomId) return;

    socket.emit('room:join', { roomId }, (ack) => {
      if (!ack.ok && ack.error) {
        setError(ack.error);
      }
    });

    const handleState = (updated: BattleRoomSummary) => {
      if (updated.id === roomId) {
        setRoom(updated);
      }
    };

    socket.on('room:state', handleState);
    return () => {
      socket.off('room:state', handleState);
      socket.emit('room:leave', { roomId });
    };
  }, [socket, roomId]);

  async function handleToggleReady() {
    if (!room || !user) return;
    const me = room.participants.find((p) => p.userId === user.id);
    if (!me) return;
    try {
      const data = await apiRequest<{ room: BattleRoomSummary }>(
        `/api/rooms/${room.id}/ready`,
        {
          method: 'PATCH',
          body: JSON.stringify({ isReady: !me.isReady })
        }
      );
      setRoom(data.room);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update ready state');
    }
  }

  if (loading) {
    return <div className="p-8 text-slate-400">Loading battle lobby...</div>;
  }

  if (!room) {
    return (
      <div className="max-w-3xl mx-auto p-8 space-y-4">
        <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300">
          {error ?? 'Room not found'}
        </div>
        <Link to="/" className="text-cyan-400 hover:underline text-sm">
          ← Back to Dashboard
        </Link>
      </div>
    );
  }

  const me = room.participants.find((p) => p.userId === user?.id);
  const redPlayers = room.participants.filter((p) => p.side === 'red');
  const bluePlayers = room.participants.filter((p) => p.side === 'blue');

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-xl p-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-mono text-xs px-2.5 py-1 rounded bg-cyan-500/15 border border-cyan-500/30 text-cyan-300">
              CODE: {room.roomCode}
            </span>
            <button
              type="button"
              onClick={() => void navigator.clipboard.writeText(room.roomCode)}
              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Copy room code"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
              {room.status}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white">{room.title}</h1>
          <p className="text-sm text-slate-400">
            Scenario: {room.scenarioTitle} · Duration: {room.durationMinutes} min · Mode:{' '}
            {room.mode === 'solo_blue_bot' ? 'Solo Blue vs Bot' : 'Team vs Team'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {me && (
            <button
              type="button"
              onClick={() => void handleToggleReady()}
              className={`px-4 py-2.5 rounded-lg font-semibold text-sm cursor-pointer transition ${
                me.isReady
                  ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                  : 'bg-slate-800 text-white border border-slate-600 hover:bg-slate-700'
              }`}
            >
              {me.isReady ? 'Ready ✓ (Click to Unready)' : 'Mark Ready'}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900 border border-rose-500/30 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-rose-300 flex items-center gap-2">
            <Swords className="w-5 h-5" />
            Red Team (Offensive)
          </h2>
          {room.mode === 'solo_blue_bot' ? (
            <div className="p-4 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-300">
              Automated Scripted Attack Bot (Scenario 1)
            </div>
          ) : redPlayers.length === 0 ? (
            <p className="text-sm text-slate-500">Waiting for Red Team operators...</p>
          ) : (
            <ul className="space-y-2">
              {redPlayers.map((p) => (
                <li
                  key={p.userId}
                  className="px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-sm"
                >
                  <span className="text-white">{p.username}</span>
                  {p.isReady ? (
                    <span className="flex items-center gap-1 text-emerald-400 text-xs">
                      <CheckCircle2 className="w-4 h-4" /> Ready
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-slate-500 text-xs">
                      <Clock className="w-4 h-4" /> Waiting
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-slate-900 border border-sky-500/30 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-semibold text-sky-300 flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Blue Team (SOC Defense)
          </h2>
          {bluePlayers.length === 0 ? (
            <p className="text-sm text-slate-500">Waiting for Blue Team defenders...</p>
          ) : (
            <ul className="space-y-2">
              {bluePlayers.map((p) => (
                <li
                  key={p.userId}
                  className="px-4 py-2.5 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between text-sm"
                >
                  <span className="text-white">{p.username}</span>
                  {p.isReady ? (
                    <span className="flex items-center gap-1 text-emerald-400 text-xs">
                      <CheckCircle2 className="w-4 h-4" /> Ready
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-slate-500 text-xs">
                      <Clock className="w-4 h-4" /> Waiting
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 text-sm text-slate-400">
        Milestone 1 Lobby Sync active: participant joins and ready-status toggles stream
        in real time over authenticated Socket.IO channels. Docker range provisioning
        (`POST /api/rooms/:roomId/start`) and browser terminals arrive in Milestone 2.
      </div>
    </div>
  );
}
