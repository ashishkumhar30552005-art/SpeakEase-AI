import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';

const GROUPS = [
  ['Main', [['/', '🏠', 'Home'], ['/speak', '🔊', 'Speak'], ['/captions', '💬', 'Captions'], ['/gestures', '✋', 'Gestures'], ['/call', '🎥', 'Video call']]],
  ['Tools', [['/cards', '🗂️', 'Phrase cards'], ['/classroom', '🎓', 'Classroom'], ['/assistant', '✍️', 'Message helper']]],
  ['Account', [['/settings', '⚙️', 'Settings']]]
];

function SideNav({ onNavigate }) {
  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
      {GROUPS.map(([group, links]) => (
        <div key={group}>
          <p className="px-3 mb-1.5 text-[0.68rem] font-bold tracking-widest uppercase text-muted opacity-70">{group}</p>
          <div className="space-y-0.5">
            {links.map(([to, icon, label]) => (
              <NavLink
                key={to} to={to} end={to === '/'} onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-xl text-[0.92rem] font-semibold transition ${
                    isActive ? 'grad shadow-md' : 'text-fg hover:bg-bg'}`}
              >
                <span className="w-7 h-7 grid place-items-center rounded-lg bg-black/5 text-base" aria-hidden="true">{icon}</span>{label}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

export default function Layout() {
  const { user, logout } = useApp();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  const first = (user.name || '').split(' ')[0];

  useEffect(() => { setOpen(false); }, [pathname]);

  return (
    <div className="min-h-screen w-full lg:flex">
      <a href="#main" className="skip-link">Skip to content</a>

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 h-screen sticky top-0 bg-card border-r border-line">
        <Link to="/" className="flex items-center gap-3 px-5 h-16 border-b border-line">
          <img src="/icon.svg" alt="" className="w-9 h-9" />
          <span className="text-xl font-extrabold text-accent leading-none">SpeakEase<span className="block text-[0.6rem] font-bold tracking-[0.2em] text-muted mt-1">AI COMMUNICATION</span></span>
        </Link>
        <SideNav />
        <div className="m-3 p-3 rounded-2xl bg-bg border border-line flex items-center gap-3">
          <span className="grad w-10 h-10 rounded-full grid place-items-center font-bold shrink-0" aria-hidden="true">{user.name?.[0]?.toUpperCase()}</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold truncate leading-tight">{user.name}</p>
            <p className="text-xs text-muted truncate">{user.email}</p>
          </div>
          <button onClick={logout} aria-label="Logout" title="Logout" className="text-lg px-2 py-1 rounded-lg hover:bg-card">⏻</button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-72 max-w-[85%] bg-card flex flex-col h-full shadow-xl">
            <div className="flex items-center justify-between px-5 h-16 border-b border-line">
              <span className="text-lg font-extrabold text-accent">SpeakEase AI</span>
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="text-2xl px-2">✕</button>
            </div>
            <SideNav onNavigate={() => setOpen(false)} />
            <button onClick={logout} className="m-3 px-4 py-2 rounded-xl border-2 border-line font-semibold">Logout</button>
          </div>
          <button className="flex-1 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <header className="bg-card border-b border-line sticky top-0 z-40 h-16 px-4 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setOpen(true)} aria-label="Open menu" className="lg:hidden text-2xl px-2 py-1 rounded-lg border border-line">☰</button>
            <div className="min-w-0">
              <p className="font-bold truncate leading-tight">{greet}, {first} 👋</p>
              <p className="text-xs text-muted hidden sm:block">{today}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className={`hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full border border-line font-semibold ${online ? 'text-ok' : 'text-danger'}`}>
              <span className={`w-2 h-2 rounded-full ${online ? 'bg-ok' : 'bg-danger'}`} />{online ? 'Online' : 'Offline'}
            </span>
          </div>
        </header>
        <main id="main" className="flex-1 w-full"><Outlet /></main>
        <footer className="w-full px-4 lg:px-8 py-5 border-t border-line text-xs text-muted">
          <span className="font-bold text-accent">SpeakEase AI</span> is a prototype. It recognizes only the gestures it was trained on.
        </footer>
      </div>
    </div>
  );
}