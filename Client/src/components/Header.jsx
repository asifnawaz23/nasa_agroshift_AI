import { useEffect, useState } from 'react';
import { getHealth } from '../services/api';

/*
  Dashboard top bar.
  Props:
    title       – current section name
    onMenuClick – opens the mobile sidebar
    onLogout    – logs the current user out
*/
export default function Header({ title, onMenuClick, onLogout }) {
  // GET /api/health/ -> is the backend reachable? (re-checked every 30 s)
  const [online, setOnline] = useState(null); // null = checking
  useEffect(() => {
    const check = () =>
      getHealth()
        .then(() => setOnline(true))
        .catch(() => setOnline(false));
    check();
    const id = setInterval(check, 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-4 h-16 px-4 sm:px-8 bg-white border-b border-slate-200">
      <div className="flex items-center gap-3 min-w-0">
        <button
          className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
          onClick={onMenuClick}
          aria-label="Open menu"
        >
          <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <nav className="flex items-center gap-2 text-sm min-w-0" aria-label="Breadcrumb">
          <span className="text-slate-400 hidden sm:inline">Dashboard</span>
          <span className="text-slate-300 hidden sm:inline">/</span>
          <span className="font-semibold text-slate-900 truncate">{title}</span>
        </nav>
      </div>

      <div className="flex items-center gap-3">
        {onLogout && (
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-semibold text-slate-700 rounded-lg hover:bg-slate-100 hover:text-red-700 transition"
            aria-label="Log out"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 5H5v14h5" />
              <path d="M14 8l4 4-4 4M18 12H9" />
            </svg>
            <span className="hidden sm:inline">Log out</span>
          </button>
        )}
        <div
          className={`hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-semibold ${
            online === false
              ? 'bg-red-50 border-red-200 text-red-700'
              : online
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-50 border-slate-200 text-slate-500'
          }`}
          title={online === false ? 'Server not reachable. The free server may be waking up: try again in a minute.' : undefined}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              online === false ? 'bg-red-500' : online ? 'dash-ping bg-emerald-500' : 'bg-slate-400'
            }`}
          />
          {online === false ? 'Server offline' : online ? 'Server online' : 'Connecting…'}
        </div>
      </div>
    </header>
  );
}
