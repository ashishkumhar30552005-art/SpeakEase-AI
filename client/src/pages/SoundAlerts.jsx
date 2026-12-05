import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { Btn, Card, ErrorNote, InfoNote, Page } from '../components/ui.jsx';
import { ml } from '../lib/api.js';
import { downsample, pcm16Base64 } from '../lib/audio.js';
import { vibrate } from '../lib/speech.js';

const INFO = {
  doorbell: ['🔔', 'Doorbell'], door_knock: ['🚪', 'Door knock'], alarm: ['⏰', 'Alarm'],
  siren: ['🚨', 'Siren'], baby_crying: ['👶', 'Baby crying']
};

export default function SoundAlerts() {
  const { settings, updateSettings } = useApp();
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');
  const [banner, setBanner] = useState(null);
  const [hist, setHist] = useState([]);
  const [top, setTop] = useState([]);
  const [level, setLevel] = useState(0);

  const ctxRef = useRef(null);
  const streamRef = useRef(null);
  const procRef = useRef(null);
  const busy = useRef(false);
  const lastAlert = useRef({});
  const bannerTimer = useRef(null);
  const setRef = useRef(settings);
  setRef.current = settings;

  const handleResult = (res) => {
    setTop(res.top || []);
    setLevel(res.rms || 0);
    const best = {};
    (res.alerts || []).forEach((a) => { if (!best[a.type] || a.score > best[a.type].score) best[a.type] = a; });
    const now = Date.now();
    const cooldown = setRef.current.soundCooldown * 1000;
    Object.entries(best).forEach(([type, a]) => {
      if (now - (lastAlert.current[type] || 0) < cooldown) return; // cooldown avoids repeated alerts
      lastAlert.current[type] = now;
      const entry = { type, score: a.score, source: a.source, time: new Date() };
      setBanner(entry);
      setHist((h) => [entry, ...h].slice(0, 15));
      if (setRef.current.vibration) vibrate();
      clearTimeout(bannerTimer.current);
      bannerTimer.current = setTimeout(() => setBanner(null), 6000);
    });
  };

  const send = async (f32, rate) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const pcm = downsample(f32, rate, 16000);
      const res = await ml.post('/sound/predict', { audio_b64: pcm16Base64(pcm), sensitivity: setRef.current.soundSensitivity });
      setErr('');
      handleResult(res);
    } catch (e) { setErr(e.message); } finally { busy.current = false; }
  };

  const start = async () => {
    setErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(4096, 1, 1);
      const state = { chunks: [], len: 0 };
      proc.onaudioprocess = (e) => {
        const d = new Float32Array(e.inputBuffer.getChannelData(0));
        state.chunks.push(d); state.len += d.length;
        if (state.len >= ctx.sampleRate) { // about 1 second of audio
          const merged = new Float32Array(state.len);
          let o = 0;
          state.chunks.forEach((c) => { merged.set(c, o); o += c.length; });
          state.chunks = []; state.len = 0;
          send(merged, ctx.sampleRate);
        }
      };
      src.connect(proc); proc.connect(ctx.destination);
      ctxRef.current = ctx; streamRef.current = stream; procRef.current = proc;
      setOn(true);
    } catch (e) {
      setErr(e.name === 'NotAllowedError' ? 'Microphone permission was denied.' : `Could not start microphone: ${e.message}`);
    }
  };

  const stop = () => {
    procRef.current?.disconnect();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    ctxRef.current?.close();
    procRef.current = null; streamRef.current = null; ctxRef.current = null;
    setOn(false);
  };
  useEffect(() => () => { stop(); clearTimeout(bannerTimer.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [icon, name] = banner ? INFO[banner.type] || ['🔊', banner.type] : [];

  return (
    <Page title="Sound alert assistant" subtitle="Listens for a doorbell, alarm, siren, door knock and baby crying, and warns you with a big visual alert and vibration.">
      {banner && (
        <div role="alert" aria-live="assertive" className="fixed inset-x-3 top-24 z-50 rounded-3xl bg-danger text-white p-6 text-center shadow-2xl animate-pulse">
          <p className="text-7xl" aria-hidden="true">{icon}</p>
          <p className="text-4xl font-extrabold">{name} detected</p>
          <p className="opacity-90">{(banner.score * 100).toFixed(0)}% · {banner.source}</p>
        </div>
      )}
      <InfoNote>Sound detection can make mistakes. Do not rely on it as your only safety alert. Audio is sent only to your own ML service and is not stored.</InfoNote>
      <ErrorNote msg={err} />
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          {on ? <Btn variant="danger" onClick={stop}>⏹ Stop listening</Btn> : <Btn onClick={start}>🎧 Start listening</Btn>}
          {on && <span className="px-3 py-2 rounded-lg bg-ok text-white font-semibold">Listening</span>}
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          <label className="block">Sensitivity: {Math.round(settings.soundSensitivity * 100)}%
            <input type="range" min="0" max="1" step="0.05" value={settings.soundSensitivity} onChange={(e) => updateSettings({ soundSensitivity: +e.target.value })} />
          </label>
          <label className="block">Cooldown: {settings.soundCooldown}s
            <input type="range" min="1" max="30" step="1" value={settings.soundCooldown} onChange={(e) => updateSettings({ soundCooldown: +e.target.value })} />
          </label>
        </div>
        {on && (
          <div aria-hidden="true">
            <p className="text-sm text-muted mb-1">Sound level</p>
            <div className="h-4 rounded-full border-2 border-line overflow-hidden"><div className="h-full bg-accent" style={{ width: `${Math.min(100, level * 600)}%` }} /></div>
          </div>
        )}
        {on && top.length > 0 && (
          <p className="text-sm text-muted">Model hears: {top.map((t) => `${t.label} ${(t.score * 100).toFixed(0)}%`).join(' · ')}</p>
        )}
      </Card>
      {hist.length > 0 && (
        <Card>
          <h2 className="text-xl font-bold mb-2">Recent alerts</h2>
          <ul className="space-y-1 text-lg">
            {hist.map((h, i) => <li key={i}>{(INFO[h.type] || ['🔊'])[0]} {(INFO[h.type] || [0, h.type])[1]} — {h.time.toLocaleTimeString()} ({(h.score * 100).toFixed(0)}%, {h.source})</li>)}
          </ul>
        </Card>
      )}
    </Page>
  );
}
