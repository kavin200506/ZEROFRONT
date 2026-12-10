import { Link, useLocation } from 'react-router-dom';
import { ShieldAlert, Users, LayoutDashboard, Shield, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useSocket } from '../../context/SocketContext.tsx';

export function Navbar() {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const location = useLocation();

  if (!user) return null;

  const navLinkClass = (path: string) =>
    `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
      location.pathname === path
        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
        : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
    }`;

  return (
    <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2 font-bold tracking-wider text-white">
            <ShieldAlert className="w-5 h-5 text-cyan-400" />
            <span>ZERO<span className="text-cyan-400">FRONT</span></span>
          </Link>

          <nav className="flex items-center gap-2">
            <Link to="/" className={navLinkClass('/')}>
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </Link>
            <Link to="/teams" className={navLinkClass('/teams')}>
              <Users className="w-4 h-4" />
              Teams
            </Link>
            {user.role === 'admin' && (
              <Link to="/admin" className={navLinkClass('/admin')}>
                <Shield className="w-4 h-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`text-xs px-2 py-0.5 rounded-full border ${
              connected
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            {connected ? 'Live Sync' : 'Connecting'}
          </span>

          <div className="text-right hidden sm:block">
            <div className="text-sm font-medium text-white">{user.username}</div>
            <div className="text-[11px] uppercase tracking-wider text-cyan-400">
              {user.role}
            </div>
          </div>

          <button
            onClick={() => void logout()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
