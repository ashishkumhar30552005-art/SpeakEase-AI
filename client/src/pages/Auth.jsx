import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { api } from '../lib/api.js';
import { Btn, ErrorNote, InfoNote } from '../components/ui.jsx';

const TYPES = [['deaf', 'Deaf / Hard of hearing'], ['nonspeaking', 'Non-speaking'], ['family', 'Family or helper']];
const PHONE_RE = /^[6-9]\d{9}$/;

// views: login | form (register step 1) | otp (register step 2) | forgot | reset
function AuthForm({ mode }) {
  const { user, login, verifyRegister } = useApp();
  const { state } = useLocation();
  const [view, setView] = useState(mode === 'register' ? 'form' : 'login');
  const [f, setF] = useState({ name: '', email: '', phone: '', address: '', userType: 'deaf', password: '' });
  const [otp, setOtp] = useState('');
  const [newPw, setNewPw] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [wait, setWait] = useState(0); // seconds before "Resend OTP" works
  const isReg = mode === 'register';
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  // after a successful login (or if already logged in) open the project page
  if (user) return <Navigate to={state?.from || '/'} replace />;

  const run = async (fn) => {
    setErr(''); setInfo(''); setBusy(true);
    try { await fn(); } catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  const sentText = (r) => (r.devMode
    ? 'Email is not set up on the server (development mode). The OTP is printed in the server terminal.'
    : `OTP sent to ${f.email}. Please check your inbox (and spam).`);

  const doLogin = (e) => { e.preventDefault(); run(() => login(f.email, f.password)); };

  const sendOtp = (e) => {
    if (e) e.preventDefault();
    if (!PHONE_RE.test(f.phone)) { setErr('Invalid phone number! Must be 10 digits starting with 6-9.'); return; }
    run(async () => {
      const r = await api.post('/auth/send-otp', f);
      setView('otp'); setOtp(''); setWait(30); setInfo(sentText(r));
    });
  };
  const verify = (e) => { e.preventDefault(); run(() => verifyRegister(f.email, otp.trim())); };

  const sendReset = (e) => {
    if (e) e.preventDefault();
    run(async () => {
      const r = await api.post('/auth/forgot', { email: f.email });
      setView('reset'); setOtp(''); setNewPw(''); setWait(30); setInfo(sentText(r));
    });
  };
  const doReset = (e) => {
    e.preventDefault();
    run(async () => {
      await api.post('/auth/reset', { email: f.email, otp: otp.trim(), password: newPw });
      setView('login'); setF({ ...f, password: '' }); setOtp(''); setNewPw('');
      setInfo('Password changed. Please login with your new password.');
    });
  };

  const go = (v) => { setView(v); setErr(''); setInfo(''); };
  const tab = (to, label, active) => (
    <Link to={to} state={state} aria-current={active ? 'page' : undefined}
      className={`flex-1 text-center py-2.5 rounded-xl font-semibold ${active ? 'grad shadow' : 'text-muted'}`}>{label}</Link>
  );
  const pwInput = (id, value, onChange, auto) => (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} autoComplete={auto} placeholder="At least 6 characters" required minLength={6}
        value={value} onChange={onChange} style={{ paddingRight: '4.5rem' }} />
      <button type="button" onClick={() => setShow(!show)} aria-pressed={show}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-accent">{show ? 'Hide' : 'Show'}</button>
    </div>
  );
  const resend = (fn) => (
    <button type="button" onClick={fn} disabled={wait > 0 || busy} className="text-accent font-semibold disabled:opacity-50">
      {wait > 0 ? `Resend OTP in ${wait}s` : 'Resend OTP'}
    </button>
  );

  const titles = {
    login: ['Welcome back 👋', 'Login to continue to SpeakEase.'],
    form: ['Create your account', 'Step 1 of 2: your details. We will email you an OTP.'],
    otp: ['✉️ Verify your email', 'Step 2 of 2: enter the 6-digit OTP.'],
    forgot: ['Forgot password?', 'Enter your registered email to get an OTP.'],
    reset: ['Set a new password', 'Enter the OTP from your email and a new password.']
  };
  const showTabs = view === 'login' || view === 'form';

  return (
    <main
      className="min-h-screen w-full grid place-items-center p-4"
      style={{ background: 'linear-gradient(135deg, #0b1f5c 0%, #1d4ed8 55%, #0ea5e9 100%)' }}
    >
      <div className="w-full max-w-md">
        <Link to="/welcome" className="inline-block mb-3 text-white/90 hover:text-white font-semibold">← Back to home</Link>
        <div className="bg-card text-fg rounded-3xl shadow-2xl p-6 sm:p-8">
          <div className="text-center mb-5">
            <div className="text-4xl" aria-hidden="true">💙</div>
            <p className="text-2xl font-extrabold text-accent">SpeakEase AI</p>
            <p className="text-muted text-sm">AI-Powered Communication Companion</p>
          </div>

          {showTabs && (
            <div className="flex gap-1 p-1 rounded-2xl border border-line mb-6">
              {tab('/login', 'Login', view === 'login')}
              {tab('/register', 'Register', view === 'form')}
            </div>
          )}

          <h1 className="text-xl sm:text-2xl font-extrabold">{titles[view][0]}</h1>
          <p className="text-muted mt-1 mb-5">{titles[view][1]}</p>
          {info && <div className="mb-4"><InfoNote>{info}</InfoNote></div>}

          {view === 'login' && (
            <form onSubmit={doLogin} className="space-y-4">
              <div><label htmlFor="email" className="font-semibold">Email</label>
                <input id="email" type="email" autoComplete="email" placeholder="you@example.com" required value={f.email} onChange={set('email')} /></div>
              <div><label htmlFor="pw" className="font-semibold">Password</label>
                {pwInput('pw', f.password, set('password'), 'current-password')}
                <div className="text-right mt-1">
                  <button type="button" onClick={() => go('forgot')} className="text-sm font-semibold text-accent">Forgot password?</button>
                </div>
              </div>
              <ErrorNote msg={err} />
              <Btn type="submit" disabled={busy} className="w-full">{busy ? 'Please wait...' : 'Login →'}</Btn>
            </form>
          )}

          {view === 'form' && (
            <form onSubmit={sendOtp} className="space-y-4">
              <div><label htmlFor="name" className="font-semibold">Full name</label>
                <input id="name" autoComplete="name" placeholder="Your full name" required value={f.name} onChange={set('name')} /></div>
              <div><label htmlFor="email" className="font-semibold">Email</label>
                <input id="email" type="email" autoComplete="email" placeholder="Your real email (Gmail, Yahoo etc.)" required value={f.email} onChange={set('email')} /></div>
              <div><label htmlFor="phone" className="font-semibold">Phone</label>
                <input id="phone" type="tel" inputMode="numeric" maxLength={10} autoComplete="tel" placeholder="10-digit Indian mobile number" required
                  value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} />
                <p className="text-xs text-muted mt-1">Example: 9876543210 (starts with 6, 7, 8 or 9)</p></div>
              <div><label htmlFor="address" className="font-semibold">Address</label>
                <input id="address" autoComplete="street-address" placeholder="Your address (optional)" value={f.address} onChange={set('address')} /></div>
              <div><label htmlFor="utype" className="font-semibold">Register as</label>
                <select id="utype" value={f.userType} onChange={set('userType')}>
                  {TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                </select></div>
              <div><label htmlFor="pw" className="font-semibold">Password</label>
                {pwInput('pw', f.password, set('password'), 'new-password')}</div>
              <ErrorNote msg={err} />
              <Btn type="submit" disabled={busy} className="w-full">{busy ? 'Checking...' : '📧 Send OTP to verify email'}</Btn>
            </form>
          )}

          {view === 'otp' && (
            <form onSubmit={verify} className="space-y-4">
              <div><label htmlFor="otp" className="font-semibold">OTP code</label>
                <input id="otp" inputMode="numeric" maxLength={6} autoComplete="one-time-code" placeholder="Enter 6-digit OTP" required
                  value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  style={{ textAlign: 'center', letterSpacing: '0.4em', fontSize: '1.4rem' }} /></div>
              <ErrorNote msg={err} />
              <Btn type="submit" disabled={busy || otp.length !== 6} className="w-full">{busy ? 'Please wait...' : '✔ Verify & Create Account'}</Btn>
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => go('form')} className="font-semibold text-muted">← Go back</button>
                {resend(sendOtp)}
              </div>
            </form>
          )}

          {view === 'forgot' && (
            <form onSubmit={sendReset} className="space-y-4">
              <div><label htmlFor="email" className="font-semibold">Email</label>
                <input id="email" type="email" autoComplete="email" placeholder="you@example.com" required value={f.email} onChange={set('email')} /></div>
              <ErrorNote msg={err} />
              <Btn type="submit" disabled={busy} className="w-full">{busy ? 'Please wait...' : 'Send OTP'}</Btn>
              <button type="button" onClick={() => go('login')} className="text-sm font-semibold text-muted">← Back to login</button>
            </form>
          )}

          {view === 'reset' && (
            <form onSubmit={doReset} className="space-y-4">
              <div><label htmlFor="otp" className="font-semibold">OTP code</label>
                <input id="otp" inputMode="numeric" maxLength={6} placeholder="Enter 6-digit OTP" required
                  value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  style={{ textAlign: 'center', letterSpacing: '0.4em', fontSize: '1.4rem' }} /></div>
              <div><label htmlFor="npw" className="font-semibold">New password</label>
                {pwInput('npw', newPw, (e) => setNewPw(e.target.value), 'new-password')}</div>
              <ErrorNote msg={err} />
              <Btn type="submit" disabled={busy || otp.length !== 6} className="w-full">{busy ? 'Please wait...' : 'Change password'}</Btn>
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => go('login')} className="font-semibold text-muted">← Back to login</button>
                {resend(sendReset)}
              </div>
            </form>
          )}

          {showTabs && (
            <p className="mt-5 text-center">
              {isReg || view === 'form'
                ? <>Already have an account? <Link state={state} className="underline font-semibold text-accent" to="/login">Login</Link></>
                : <>New here? <Link state={state} className="underline font-semibold text-accent" to="/register">Create account</Link></>}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

// key resets the form when switching between the two tabs
export const Login = () => <AuthForm key="login" mode="login" />;
export const Register = () => <AuthForm key="register" mode="register" />;