import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';

const STATS = [['AI', 'Gesture model'], ['12', 'Tools'], ['0–10', 'Number signs'], ['EN · हिन्दी', 'Languages'], ['24/7', 'In browser'], ['FREE', 'No hardware']];

const STEPS = [
  ['01', '📝', 'Create account', 'Register once with your name, email and password.'],
  ['02', '🎯', 'Pick a tool', 'Speak, captions, gestures, video call, SOS and more.'],
  ['03', '📷', 'Allow access', 'Camera or microphone only when a tool needs it.'],
  ['04', '💬', 'Communicate', 'Large text, clear speech and simple buttons.']
];

const FEATURES = [
  ['🔊', 'Text to speech', 'Type or tap a phrase and the device speaks for you in English or Hindi.'],
  ['✋', 'Gesture to speech', 'Webcam hand gestures and finger numbers (0–10) become text and speech.'],
  ['💬', 'Live captions', 'What people say around you appears as large readable text.'],
  ['🎥', 'Video call', 'Two-person call with chat, captions and spoken messages.'],
  ['🔔', 'Sound alerts', 'Doorbell, alarm, siren and baby-cry detection with visual alerts.'],
  ['🚨', 'Emergency SOS', 'Notify trusted contacts with permission-based location sharing.']
];

const PORTALS = [
  ['👂', 'Deaf / Hard of hearing', 'text-sky-300', ['Live captions of speech', 'Sound alerts with vibration', 'Video call with captions', 'Classroom mode']],
  ['🗣️', 'Non-speaking', 'text-blue-300', ['Type and speak instantly', 'Gesture to speech', 'Ready-made phrase cards', 'Hospital mode']],
  ['👨‍👩‍👧', 'Family & helpers', 'text-cyan-300', ['Medical card for emergencies', 'SOS to trusted contacts', 'Message helper', 'Accessibility settings']]
];

const box = { background: '#0a1733', border: '1px solid #14264d' };

export default function Landing() {
  const { user } = useApp();
  return (
    <div className="min-h-screen w-full text-white" style={{ background: '#040b1c' }}>
      {/* top bar */}
      <header className="sticky top-0 z-40 backdrop-blur" style={{ background: 'rgba(4,11,28,0.85)', borderBottom: '1px solid #14264d' }}>
        <div className="w-full px-4 lg:px-10 h-16 flex items-center justify-between">
          <Link to="/welcome" className="text-xl font-extrabold tracking-wide">SPEAK<span style={{ color: '#38bdf8' }}>EASE</span></Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-300">
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#portals" className="hover:text-white">Who it&apos;s for</a>
          </nav>
          {user
            ? <Link to="/" className="px-5 py-2 rounded-full font-bold text-sm text-slate-900" style={{ background: '#38bdf8' }}>Open app</Link>
            : <Link to="/login" className="px-5 py-2 rounded-full font-bold text-sm text-slate-900" style={{ background: '#38bdf8' }}>Login / Register</Link>}
        </div>
      </header>

      {/* hero */}
      <section className="w-full px-4 lg:px-10 py-12 lg:py-20 grid lg:grid-cols-2 gap-10 items-center">
        <div>
          <span className="inline-block text-xs font-bold px-3 py-1 rounded-full" style={{ ...box, color: '#38bdf8' }}>✦ AI-POWERED COMMUNICATION</span>
          <h1 className="mt-5 font-extrabold uppercase leading-[0.95] tracking-tight text-5xl sm:text-6xl lg:text-7xl">
            Har<br />
            <span style={{ color: '#38bdf8' }}>Aawaz Ko</span><br />
            <span style={{ WebkitTextStroke: '2px #38bdf8', color: 'transparent' }}>Mile</span><br />
            Pehchaan
          </h1>
          <p className="mt-6 max-w-lg text-slate-300">
            Speak, caption, gesture and call, all in your browser. Made for Deaf and non-speaking people, with AI that understands your hand signs and numbers.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={user ? '/' : '/register'} className="px-6 py-3 rounded-full font-bold text-slate-900" style={{ background: '#38bdf8' }}>
              {user ? 'Open dashboard →' : 'Get started free'}
            </Link>
            <a href="#how" className="px-6 py-3 rounded-full font-bold" style={box}>How it works →</a>
          </div>
        </div>

        {/* live preview panel */}
        <div className="rounded-3xl p-5 w-full max-w-xl lg:ml-auto" style={box}>
          <div className="flex items-center justify-between mb-4">
            <p className="font-semibold">Live Preview</p>
            <span className="text-xs font-bold px-2 py-1 rounded-full" style={{ background: '#0c2a4d', color: '#38bdf8' }}>● Live</span>
          </div>
          {[['✋', 'Gesture: HELLO', 'Said aloud: “Hello”'], ['🔢', 'Fingers: 3', 'Shown as: 3'], ['💬', 'Heard: “How are you?”', 'Large caption on screen']].map(([i, a, b]) => (
            <div key={a} className="flex items-center gap-3 rounded-2xl p-3 mb-3" style={{ background: '#0d1d40' }}>
              <span className="text-2xl">{i}</span>
              <div><p className="font-semibold text-sm">{a}</p><p className="text-xs text-slate-400">{b}</p></div>
            </div>
          ))}
          <div className="rounded-2xl p-3 flex items-center gap-3" style={{ background: '#0c2a4d' }}>
            <span className="text-2xl">🤖</span>
            <p className="text-sm"><b style={{ color: '#38bdf8' }}>SpeakEase AI</b> turned your words into a clear sentence and spoke it.</p>
          </div>
        </div>
      </section>

      {/* stats strip */}
      <section style={{ background: '#071230', borderTop: '1px solid #14264d', borderBottom: '1px solid #14264d' }}>
        <div className="w-full px-4 lg:px-10 py-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6 text-center">
          {STATS.map(([big, small]) => (
            <div key={small}>
              <p className="text-3xl font-extrabold" style={{ color: '#38bdf8' }}>{big}</p>
              <p className="text-xs uppercase tracking-widest text-slate-400 mt-1">{small}</p>
            </div>
          ))}
        </div>
      </section>

      {/* steps */}
      <section id="how" className="w-full px-4 lg:px-10 py-16 scroll-mt-20">
        <p className="text-xs font-bold tracking-widest" style={{ color: '#38bdf8' }}>PROCESS</p>
        <h2 className="mt-2 text-4xl sm:text-5xl font-extrabold uppercase leading-none">In 4 steps<br />you are talking.</h2>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-5 auto-rows-fr">
          {STEPS.map(([n, icon, t, d]) => (
            <div key={n} className="rounded-2xl p-5" style={box}>
              <p className="text-4xl font-extrabold" style={{ color: '#14305f' }}>{n}</p>
              <p className="text-2xl mt-2">{icon}</p>
              <p className="font-bold mt-2">{t}</p>
              <p className="text-sm text-slate-400 mt-1">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* features */}
      <section id="features" className="w-full px-4 lg:px-10 pb-16 scroll-mt-20">
        <p className="text-xs font-bold tracking-widest" style={{ color: '#38bdf8' }}>FEATURES</p>
        <h2 className="mt-2 text-4xl sm:text-5xl font-extrabold uppercase leading-none">Why SpeakEase?</h2>
        <p className="text-slate-400 mt-3">A complete toolbox for everyday conversations, learning and emergencies.</p>
        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-5 auto-rows-fr">
          {FEATURES.map(([icon, t, d]) => (
            <div key={t} className="rounded-2xl p-6" style={box}>
              <p className="text-3xl">{icon}</p>
              <p className="font-bold mt-3">{t}</p>
              <p className="text-sm text-slate-400 mt-1">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* who it is for */}
      <section id="portals" className="w-full px-4 lg:px-10 pb-16 scroll-mt-20">
        <p className="text-xs font-bold tracking-widest" style={{ color: '#38bdf8' }}>WHO IT&apos;S FOR</p>
        <h2 className="mt-2 text-4xl sm:text-5xl font-extrabold uppercase leading-none">Made for<br />every voice.</h2>
        <div className="mt-8 grid md:grid-cols-3 gap-5 auto-rows-fr">
          {PORTALS.map(([icon, t, color, list]) => (
            <div key={t} className="rounded-2xl p-6 flex flex-col" style={box}>
              <p className="text-3xl">{icon}</p>
              <p className={`font-extrabold uppercase mt-2 ${color}`}>{t}</p>
              <ul className="mt-3 space-y-1 text-sm text-slate-300 flex-1">
                {list.map((x) => <li key={x}>› {x}</li>)}
              </ul>
              <Link to={user ? '/' : '/register'} className="mt-5 self-start px-4 py-2 rounded-full text-xs font-bold" style={{ background: '#0c2a4d', color: '#38bdf8' }}>
                {user ? 'OPEN APP →' : 'REGISTER →'}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* call to action */}
      <section className="w-full px-4 lg:px-10 pb-20 text-center">
        <h2 className="text-5xl sm:text-6xl font-extrabold uppercase leading-none">Now <span style={{ color: '#38bdf8' }}>speak</span><br />freely.</h2>
        <p className="text-slate-400 mt-4">Free account. Works in your browser. No extra hardware.</p>
        <div className="mt-6 flex justify-center gap-3 flex-wrap">
          <Link to={user ? '/' : '/register'} className="px-6 py-3 rounded-full font-bold text-slate-900" style={{ background: '#38bdf8' }}>Get started</Link>
          <Link to="/login" className="px-6 py-3 rounded-full font-bold" style={box}>Login →</Link>
        </div>
      </section>

      <footer className="w-full px-4 lg:px-10 py-6 text-xs text-slate-500 flex flex-wrap justify-between gap-2" style={{ borderTop: '1px solid #14264d' }}>
        <span className="font-bold text-slate-300">SPEAK<span style={{ color: '#38bdf8' }}>EASE</span></span>
        <span>© 2026 SpeakEase AI · A communication prototype for Deaf and non-speaking people</span>
        <span>React · Node.js · MediaPipe · ML</span>
      </footer>
    </div>
  );
}