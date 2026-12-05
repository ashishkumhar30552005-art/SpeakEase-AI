import { useLocation } from 'react-router-dom';
import { useApp, useLang } from '../context/AppContext.jsx';

const VARIANTS = {
  primary: 'grad shadow-md hover:shadow-lg',
  danger: 'bg-danger text-white shadow-md',
  ok: 'bg-ok text-white shadow-md',
  ghost: 'bg-card text-fg border-2 border-line hover:border-accent'
};

export function Btn({ variant = 'primary', className = '', ...props }) {
  return (
    <button
      className={`min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-base sm:text-lg transition hover:brightness-110 active:scale-95 disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function Card({ className = '', children }) {
  return <section className={`card bg-card border border-line rounded-2xl p-5 sm:p-6 ${className}`}>{children}</section>;
}

// icon shown on the right of the page banner (picked from the page address)
const ICONS = {
  '/speak': '🔊', '/captions': '💬', '/gestures': '✋', '/call': '🎥', '/sound': '🔔', '/sos': '🚨',
  '/cards': '🗂️', '/hospital': '🏥', '/classroom': '🎓', '/assistant': '✍️', '/medical': '🩺', '/settings': '⚙️'
};

export function Page({ title, subtitle, icon, children }) {
  const { pathname } = useLocation();
  const ic = icon || ICONS[pathname];
  const isSos = pathname === '/sos';
  return (
    <div className="w-full px-4 lg:px-8 py-6 space-y-6">
      <header className={`page-hero ${isSos ? 'bg-danger text-white' : 'grad'} rounded-3xl px-6 py-7 sm:px-9 sm:py-9 shadow-lg`}>
        <div className="relative z-10 flex items-center justify-between gap-6">
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-widest uppercase opacity-80">SpeakEase AI</p>
            <h1 className="mt-1 text-2xl sm:text-4xl font-extrabold leading-tight">{title}</h1>
            {subtitle && <p className="mt-2 max-w-2xl text-base sm:text-lg opacity-90">{subtitle}</p>}
          </div>
          {ic && (
            <div className="hidden sm:grid place-items-center w-20 h-20 rounded-3xl bg-white/15 text-5xl shrink-0" aria-hidden="true">{ic}</div>
          )}
        </div>
      </header>
      {children}
    </div>
  );
}

export function ErrorNote({ msg }) {
  return msg ? <p role="alert" className="rounded-xl border-2 border-danger text-danger p-3 font-medium">{msg}</p> : null;
}

export function InfoNote({ children }) {
  return <p className="rounded-xl border-2 border-line bg-bg text-muted p-3">{children}</p>;
}

export function PhraseGrid({ phrases, onPick }) {
  const { pick } = useLang();
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {phrases.map((p) => (
        <button
          key={p.en}
          onClick={() => onPick(pick(p), p)}
          className="min-h-[76px] rounded-2xl bg-card border-2 border-line p-3 text-lg font-semibold text-left hover:border-accent lift"
        >
          {pick(p)}
        </button>
      ))}
    </div>
  );
}

export function LangToggle() {
  const { settings, updateSettings } = useApp();
  return (
    <div className="inline-flex rounded-xl border-2 border-line overflow-hidden" role="group" aria-label="Language">
      {[['en-US', 'English'], ['hi-IN', 'हिन्दी']].map(([code, label]) => (
        <button
          key={code}
          onClick={() => updateSettings({ language: code })}
          aria-pressed={settings.language === code}
          className={`px-4 py-2 font-semibold ${settings.language === code ? 'bg-accent text-accent-fg' : 'bg-card text-fg'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}