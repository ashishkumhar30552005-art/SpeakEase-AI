import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../lib/api.js';

const DEFAULTS = {
  fontScale: 1, highContrast: false, language: 'en-US', vibration: true,
  lowBandwidth: false, soundSensitivity: 0.5, soundCooldown: 5
};

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

// pick(phrase) returns the Hindi or English text of a {en, hi} phrase according to the language setting
export function useLang() {
  const { settings } = useApp();
  const hi = settings.language.startsWith('hi');
  return { hi, lang: settings.language, pick: (p) => (hi ? p.hi : p.en) };
}

function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('se_settings') || '{}') }; } catch { return DEFAULTS; }
}

// A copy of the logged-in user is kept so the app still opens when offline or the server is down.
function loadUser() {
  try { return getToken() ? JSON.parse(localStorage.getItem('se_user') || 'null') : null; } catch { return null; }
}

export function AppProvider({ children }) {
  const [user, setUser] = useState(loadUser);
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState(loadSettings);

  // apply accessibility settings to the whole page
  useEffect(() => {
    document.documentElement.style.setProperty('--fs', settings.fontScale);
    document.documentElement.classList.toggle('hc', !!settings.highContrast);
    document.documentElement.lang = settings.language.slice(0, 2);
    localStorage.setItem('se_settings', JSON.stringify(settings));
  }, [settings]);

  // restore login
  useEffect(() => {
    if (!getToken()) { setReady(true); return; }
    api.get('/auth/me')
      .then(({ user: u }) => { setUser(u); setSettings((s) => ({ ...s, ...u.settings })); })
      .catch((e) => {
        // log out only when the server rejects the login, not when it is unreachable
        if ([401, 404].includes(e.status)) { setToken(null); setUser(null); }
      })
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (user) localStorage.setItem('se_user', JSON.stringify(user));
    else localStorage.removeItem('se_user'); // also clears saved medical details on logout
  }, [user]);

  const afterAuth = ({ token, user: u }) => {
    setToken(token);
    setUser(u);
    setSettings((s) => ({ ...s, ...u.settings }));
  };
  const login = async (email, password) => afterAuth(await api.post('/auth/login', { email, password }));
  const verifyRegister = async (email, otp) => afterAuth(await api.post('/auth/verify-otp', { email, otp }));
  const logout = () => { setToken(null); setUser(null); };

  const updateSettings = useCallback((patch) => {
    setSettings((s) => ({ ...s, ...patch }));
    if (getToken()) api.put('/profile', { settings: patch }).catch(() => {});
  }, []);

  const saveMedical = async (medical) => {
    const p = await api.put('/profile', { medical });
    setUser((u) => ({ ...u, medical: p.medical }));
  };

  return (
    <Ctx.Provider value={{ user, ready, settings, updateSettings, login, verifyRegister, logout, saveMedical }}>
      {children}
    </Ctx.Provider>
  );
}
