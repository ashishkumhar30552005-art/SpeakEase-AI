import { useCallback, useEffect, useRef, useState } from 'react';
import { useLang } from '../context/AppContext.jsx';
import { Btn, Card, ErrorNote, InfoNote, Page } from '../components/ui.jsx';
import { api, ml } from '../lib/api.js';
import { useSpeechRecognition } from '../lib/useSpeechRecognition.js';
import { IDLE_LABEL, VOCAB_PACKS } from '../lib/vocab.js';
import { speak } from '../lib/speech.js';
import { getLandmarker, flattenHands } from '../lib/handLandmarker.js';
import { numberPredict } from '../lib/numbers.js';
import ModelDashboard from '../components/ModelDashboard.jsx';

const CONNECTIONS = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const COLORS = ['#22d3ee', '#a3e635'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TABS = [['recognize', 'Recognize'], ['collect', 'Collect samples'], ['train', 'Train & evaluate']];

export default function Gestures() {
  const { lang } = useLang();
  const [tab, setTab] = useState('recognize');
  const [camOn, setCamOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [live, setLive] = useState(null);
  const [handCount, setHandCount] = useState(0);
  const [words, setWords] = useState([]);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [numMode, setNumMode] = useState(false);
  const [stats, setStats] = useState(null);
  const [label, setLabel] = useState('HELLO');
  const [customLabel, setCustomLabel] = useState('');
  const [handsNeeded, setHandsNeeded] = useState(1);
  const [personal, setPersonal] = useState(false);
  const [recState, setRecState] = useState('');
  const [msg, setMsg] = useState('');
  const [metrics, setMetrics] = useState(null);
  const [training, setTraining] = useState(false);
  const [sentenceOut, setSentenceOut] = useState(null);
  const [packSel, setPackSel] = useState({ [IDLE_LABEL]: 1 }); // label -> hands used
  const [rounds, setRounds] = useState(3);
  const [guide, setGuide] = useState('');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [running, setRunning] = useState(false);
  const [notes, setNotes] = useState(() => { try { return JSON.parse(localStorage.getItem('se_gesture_notes') || '{}'); } catch { return {}; } });
  const cancelRef = useRef(false);
  const stt = useSpeechRecognition(lang);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const lmRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(0);
  const lastHands = useRef([]); // array of hands (0, 1 or 2), 63 numbers each
  const lastTime = useRef(-1);
  const hist = useRef([]);
  const inflight = useRef(false);
  const lastAdded = useRef({ label: '' });

  const draw = (hands) => {
    const v = videoRef.current; const c = canvasRef.current;
    if (!v || !c) return;
    c.width = v.videoWidth; c.height = v.videoHeight;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    (hands || []).forEach((hand, hi) => {
      ctx.lineWidth = 3; ctx.strokeStyle = COLORS[hi % 2];
      CONNECTIONS.forEach(([a, b]) => {
        ctx.beginPath(); ctx.moveTo(hand[a].x * c.width, hand[a].y * c.height); ctx.lineTo(hand[b].x * c.width, hand[b].y * c.height); ctx.stroke();
      });
      ctx.fillStyle = '#f43f5e';
      hand.forEach((p) => { ctx.beginPath(); ctx.arc(p.x * c.width, p.y * c.height, 4, 0, 7); ctx.fill(); });
    });
  };

  const startCamera = async () => {
    setErr(''); setLoading(true);
    try {
      lmRef.current = await getLandmarker();
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      const v = videoRef.current;
      v.srcObject = stream;
      await v.play();
      setCamOn(true);
      const loop = () => {
        const vid = videoRef.current;
        if (vid && lmRef.current && vid.readyState >= 2 && vid.currentTime !== lastTime.current) {
          lastTime.current = vid.currentTime;
          const res = lmRef.current.detectForVideo(vid, performance.now());
          draw(res.landmarks);
          lastHands.current = flattenHands(res);
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      loop();
    } catch (e) {
      setErr(e.name === 'NotAllowedError'
        ? 'Camera permission was denied.'
        : `Could not start the camera or hand model: ${e.message}. (Internet is needed the first time to load the MediaPipe model.)`);
    } finally { setLoading(false); }
  };

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    lastHands.current = [];
    setCamOn(false);
    setHandCount(0);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  // show how many hands the camera sees
  useEffect(() => {
    if (!camOn) return undefined;
    const id = setInterval(() => setHandCount(lastHands.current.length), 300);
    return () => clearInterval(id);
  }, [camOn]);

  // Recognition: ask the ML service about 5 times per second, smooth over several frames
  useEffect(() => {
    if (!camOn || tab !== 'recognize') return undefined;
    const id = setInterval(async () => {
      const hands = lastHands.current;
      if (!hands.length) { hist.current = []; lastAdded.current.label = ''; setLive(null); return; }
      if (inflight.current) return;
      inflight.current = true;
      try {
        const r = numMode ? numberPredict(hands) : await ml.post('/gesture/predict', { hands });
        setErr('');
        setLive(r);
        const h = hist.current;
        h.push(r.accepted ? r.label : null);
        if (h.length > 8) h.shift();
        const counts = {};
        h.forEach((l) => { if (l) counts[l] = (counts[l] || 0) + 1; });
        const [best, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [null, 0];
        if (best && n >= 5 && lastAdded.current.label !== best) { // stable for 5 of the last 8 frames
          lastAdded.current.label = best;
          if (best !== IDLE_LABEL) { // NOTHING = resting hand, never becomes a word
            setWords((w) => [...w, best]);
            if (autoSpeak) speak(best, 'en-US');
          }
        }
      } catch (e) { setErr(e.message); } finally { inflight.current = false; }
    }, 200);
    return () => clearInterval(id);
  }, [camOn, tab, autoSpeak, numMode]);

  const loadStats = useCallback(() => {
    ml.get('/gesture/stats').then(setStats).catch(() => {});
    ml.get('/gesture/metrics').then((m) => setMetrics(m && m.labels ? m : null)).catch(() => {});
  }, []);
  useEffect(loadStats, [loadStats]);

  const labelOptions = Array.from(new Set([...(stats?.defaults || []), ...Object.keys(stats?.stats || {})]));
  const effLabel = (customLabel.trim() || label).toUpperCase();

  const record = async () => {
    if (!camOn) { setMsg('Start the camera first.'); return; }
    setMsg('');
    setRecState('Get ready... hold the gesture');
    await sleep(2000);
    setRecState('Recording...');
    const buf = [];
    const t0 = Date.now();
    while (Date.now() - t0 < 4000) {
      const hs = lastHands.current;
      if (hs.length === handsNeeded) buf.push(hs.map((h) => [...h])); // only frames with the right number of hands
      await sleep(100);
    }
    setRecState('');
    if (buf.length < 8) {
      setMsg(`Not enough frames with exactly ${handsNeeded} hand${handsNeeded > 1 ? 's' : ''} visible. Try again with better light and both hands fully in view.`);
      return;
    }
    try {
      const r = await ml.post('/gesture/samples', { label: effLabel, samples: buf, personal });
      setMsg(`Saved ${r.saved} samples for ${effLabel} (${handsNeeded} hand${handsNeeded > 1 ? 's' : ''})${personal ? ', personal calibration' : ''}.`);
      setCustomLabel('');
      loadStats();
    } catch (e) { setErr(e.message); }
  };

  const setNote = (lab, text) => {
    const n = { ...notes, [lab]: text };
    setNotes(n);
    localStorage.setItem('se_gesture_notes', JSON.stringify(n));
  };
  const togglePack = (lab) => setPackSel((s) => { const n = { ...s }; if (lab in n) delete n[lab]; else n[lab] = 1; return n; });
  const addAll = (labels) => setPackSel((s) => { const n = { ...s }; labels.forEach((l) => { if (!(l in n)) n[l] = 1; }); return n; });

  // capture frames that contain exactly `n` hands for `ms` milliseconds
  const grab = async (n, ms) => {
    const buf = [];
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const hs = lastHands.current;
      if (hs.length === n) buf.push(hs.map((h) => [...h]));
      await sleep(100);
    }
    return buf;
  };

  const runGuided = async () => {
    if (!camOn) { setMsg('Start the camera first.'); return; }
    const list = Object.entries(packSel);
    if (!list.length) { setMsg('Tick at least one word.'); return; }
    cancelRef.current = false;
    setRunning(true); setMsg(''); setErr('');
    const total = list.length * rounds;
    let done = 0; let failed = 0; let saved = 0;
    setProgress({ done: 0, total });
    outer: for (const [lab, hands] of list) {
      for (let r = 1; r <= rounds; r++) {
        if (cancelRef.current) break outer;
        const hint = notes[lab] ? ` (${notes[lab]})` : '';
        setGuide(`Get ready: ${lab}${hint} — ${hands} hand${hands > 1 ? 's' : ''}, round ${r}/${rounds}`);
        await sleep(2500);
        if (cancelRef.current) break outer;
        setGuide(`HOLD: ${lab} — recording...`);
        const buf = await grab(hands, 3500);
        if (buf.length >= 8) {
          try { const res = await ml.post('/gesture/samples', { label: lab, samples: buf, personal }); saved += res.saved; } catch (e) { setErr(e.message); break outer; }
        } else failed += 1;
        done += 1;
        setProgress({ done, total });
        await sleep(700);
      }
    }
    setRunning(false); setGuide('');
    setMsg(`${cancelRef.current ? 'Stopped. ' : 'Finished. '}Saved ${saved} samples${failed ? `; ${failed} round(s) skipped because the hand(s) were not visible` : ''}. Now open “Train & evaluate”.`);
    loadStats();
  };

  const makeSentence = async () => {
    setErr('');
    try {
      const r = await api.post('/assistant/improve', { text: words.join(' ').toLowerCase() });
      setSentenceOut(r);
      speak(r.improved, lang);
    } catch (e) { setErr(e.message); }
  };

  const train = async () => {
    setErr(''); setTraining(true);
    try { setMetrics(await ml.post('/gesture/train')); loadStats(); } catch (e) { setErr(e.message); } finally { setTraining(false); }
  };

  const sentence = words.join(' ');

  return (
    <Page title="Gesture to speech" subtitle="Show a trained gesture (one hand or both hands) to the webcam. It becomes text and speech.">
      <ErrorNote msg={err} />
      <Card className="space-y-3">
        <div className="relative max-w-xl mx-auto">
          <video ref={videoRef} playsInline muted className="mirror w-full rounded-xl bg-black aspect-[4/3]" />
          <canvas ref={canvasRef} className="mirror absolute inset-0 w-full h-full pointer-events-none" />
          {camOn && <p className="absolute top-2 left-2 bg-black/70 text-white text-sm px-2 py-1 rounded">✋ Hands: {handCount}</p>}
        </div>
        <div className="flex justify-center">
          {camOn ? <Btn variant="danger" onClick={stopCamera}>Stop camera</Btn>
            : <Btn onClick={startCamera} disabled={loading}>{loading ? 'Loading hand model...' : '📷 Start camera'}</Btn>}
        </div>
        <p className="text-center text-muted text-sm">Video is processed in your browser. Only hand-landmark numbers (no images) are sent to the ML service.</p>
      </Card>

      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map(([k, t]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`px-4 py-3 rounded-xl font-semibold ${tab === k ? 'bg-accent text-accent-fg' : 'border-2 border-line bg-card'}`}>{t}</button>
        ))}
      </div>

      {tab === 'recognize' && (
        <Card className="space-y-4">
          {live?.source?.startsWith('heuristic') && (
            <InfoNote>No trained model yet, so simple demo rules (first hand only) are used. For real machine learning with one or two hands, use “Collect samples” and then “Train &amp; evaluate”.</InfoNote>
          )}
          <div className="text-center min-h-[110px]" aria-live="polite">
            {live?.label ? (
              <>
                <p className={`text-5xl font-extrabold ${live.accepted ? '' : 'text-muted'}`}>{live.label}</p>
                <p className="text-muted">Confidence {(live.confidence * 100).toFixed(0)}% — {live.accepted ? 'accepted' : 'too low, not shown'} · {live.n_hands} hand{live.n_hands > 1 ? 's' : ''} · {live.source}</p>
              </>
            ) : <p className="text-muted text-xl pt-6">{camOn ? 'Show your hand(s) to the camera...' : 'Start the camera to begin.'}</p>}
          </div>
          <div>
            <p className="font-semibold mb-1">Sentence</p>
            <p className="text-3xl font-bold min-h-[3rem] border-2 border-line rounded-xl p-3">{sentence || '—'}</p>
          </div>
          <label className="flex items-center gap-2 text-lg">
            <input type="checkbox" className="!w-5 !h-5" checked={numMode} onChange={(e) => { setNumMode(e.target.checked); hist.current = []; lastAdded.current.label = ''; }} /> Numbers mode (show 0–10 with your fingers, one or both hands)
          </label>
          <label className="flex items-center gap-2 text-lg">
            <input type="checkbox" className="!w-5 !h-5" checked={autoSpeak} onChange={(e) => setAutoSpeak(e.target.checked)} /> Speak each word automatically
          </label>
          <div className="flex flex-wrap gap-3">
            <Btn onClick={() => speak(sentence, 'en-US')} disabled={!sentence}>🔊 Speak words</Btn>
            <Btn onClick={makeSentence} disabled={!words.length}>✨ Make a sentence &amp; speak</Btn>
            <Btn variant="ghost" onClick={() => setWords((w) => w.slice(0, -1))}>⌫ Undo</Btn>
            <Btn variant="ghost" onClick={() => { setWords([]); lastAdded.current.label = ''; }}>Clear</Btn>
          </div>
        </Card>
      )}

      {tab === 'recognize' && (
        <>
          {sentenceOut && (
            <Card className="space-y-1">
              <p className="text-muted text-sm">Your words: {sentenceOut.original}</p>
              <p className="text-3xl font-bold" aria-live="polite">{sentenceOut.improved}</p>
            </Card>
          )}
          <Card className="space-y-3">
            <h2 className="text-xl font-bold">👂 Other person&apos;s speech (live captions)</h2>
            <p className="text-muted">Conversation mode: you gesture, the other person speaks. Whatever they say appears here as text.</p>
            {!stt.supported && <InfoNote>Captions need Chrome or Edge.</InfoNote>}
            <ErrorNote msg={stt.error} />
            <div className="flex gap-3">
              {stt.listening ? <Btn variant="danger" onClick={stt.stop}>⏹ Stop captions</Btn> : <Btn onClick={stt.start} disabled={!stt.supported}>🎤 Start captions</Btn>}
              <Btn variant="ghost" onClick={() => stt.setLines([])}>Clear</Btn>
            </div>
            <div className="min-h-[5rem] text-2xl leading-snug space-y-1" aria-live="polite">
              {stt.lines.slice(-4).map((l, i) => <p key={i}>{l}</p>)}
              {stt.interim && <p className="text-muted">{stt.interim}</p>}
            </div>
          </Card>
        </>
      )}

      {tab === 'collect' && (
        <Card className="space-y-4">
          <p>Choose the gesture and how many hands it uses. Hold it steadily and press record: after 2 seconds the app captures about 40 samples. Record each gesture 3–5 times (move your hands slightly). Need at least 10 samples per gesture.</p>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="lab" className="font-semibold">Gesture</label>
              <select id="lab" value={label} onChange={(e) => setLabel(e.target.value)}>
                {(labelOptions.length ? labelOptions : ['HELLO']).map((l) => <option key={l}>{l}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="cl" className="font-semibold">…or a new gesture name</label>
              <input id="cl" value={customLabel} onChange={(e) => setCustomLabel(e.target.value)} placeholder="e.g. WATER" />
            </div>
            <div>
              <label htmlFor="hn" className="font-semibold">Hands used</label>
              <select id="hn" value={handsNeeded} onChange={(e) => setHandsNeeded(+e.target.value)}>
                <option value={1}>1 hand</option>
                <option value={2}>2 hands (both visible)</option>
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-lg">
            <input type="checkbox" className="!w-5 !h-5" checked={personal} onChange={(e) => setPersonal(e.target.checked)} />
            Personal calibration (your own hands; counted with more weight when training)
          </label>
          {camOn && <p className="font-semibold">Camera sees {handCount} hand{handCount === 1 ? '' : 's'} now{handCount !== handsNeeded ? ` — need ${handsNeeded} for this gesture` : ' ✓'}</p>}
          <Btn onClick={record} disabled={!!recState}>{recState || `⏺ Record “${effLabel}” (${handsNeeded} hand${handsNeeded > 1 ? 's' : ''})`}</Btn>
          {msg && <p className="font-semibold">{msg}</p>}
          {stats && (
            <table className="w-full text-left">
              <thead><tr><th>Gesture</th><th>Samples</th><th>2-hand</th><th>Personal</th></tr></thead>
              <tbody>
                {Object.entries(stats.stats).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v.total}</td><td>{v.two_hand ?? 0}</td><td>{v.personal}</td></tr>)}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {tab === 'collect' && (
        <Card className="space-y-4">
          <h2 className="text-xl font-bold">Guided recording: conversation vocabulary</h2>
          <p>
            The model only recognizes words you record. Tick the words you need, decide <b>one clearly different hand shape</b> for each
            (1 or 2 hands), write it under “My gesture” so you remember it, then press Start. The app asks for each word one by one.
            Include <b>{IDLE_LABEL}</b> (relaxed hand) so the model does not guess words when you are not signing.
          </p>
          {Object.entries(VOCAB_PACKS).map(([cat, labels]) => (
            <div key={cat}>
              <p className="font-semibold mb-1">{cat} <button className="underline text-sm ml-2" onClick={() => addAll(labels)}>select all</button></p>
              <div className="flex flex-wrap gap-2">
                {labels.map((l) => (
                  <button key={l} aria-pressed={l in packSel} onClick={() => togglePack(l)}
                    className={`px-3 py-2 rounded-full font-semibold ${l in packSel ? 'bg-accent text-accent-fg' : 'border-2 border-line bg-card'}`}>{l}</button>
                ))}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-2 items-center">
            <button aria-pressed={IDLE_LABEL in packSel} onClick={() => togglePack(IDLE_LABEL)}
              className={`px-3 py-2 rounded-full font-semibold ${IDLE_LABEL in packSel ? 'bg-accent text-accent-fg' : 'border-2 border-line bg-card'}`}>{IDLE_LABEL}</button>
            <button className="underline text-sm" onClick={() => setPackSel({})}>clear selection</button>
          </div>

          {Object.keys(packSel).length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead><tr><th>Word</th><th>Hands</th><th>My gesture (note)</th></tr></thead>
                <tbody>
                  {Object.entries(packSel).map(([lab, h]) => (
                    <tr key={lab}>
                      <td className="pr-3 font-semibold">{lab}</td>
                      <td className="pr-3">
                        <select aria-label={`Hands for ${lab}`} value={h} onChange={(e) => setPackSel((s) => ({ ...s, [lab]: +e.target.value }))}>
                          <option value={1}>1</option><option value={2}>2</option>
                        </select>
                      </td>
                      <td><input aria-label={`Note for ${lab}`} value={notes[lab] || ''} onChange={(e) => setNote(lab, e.target.value)} placeholder="e.g. fist near mouth" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-3 items-end">
            <div>
              <label htmlFor="rounds" className="font-semibold">Repeats per word</label>
              <select id="rounds" value={rounds} onChange={(e) => setRounds(+e.target.value)}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <p className="text-muted">About {Math.ceil((Object.keys(packSel).length * rounds * 6.8) / 60)} minutes · uses the “Personal calibration” box above</p>
          </div>

          {running ? (
            <div className="space-y-3">
              <p className="text-3xl font-extrabold" aria-live="polite">{guide}</p>
              <div className="h-4 rounded-full border-2 border-line overflow-hidden" aria-hidden="true">
                <div className="h-full bg-accent" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
              </div>
              <p className="text-muted">{progress.done} / {progress.total} recordings done</p>
              <Btn variant="danger" onClick={() => { cancelRef.current = true; }}>Stop</Btn>
            </div>
          ) : (
            <Btn onClick={runGuided} disabled={!camOn || !Object.keys(packSel).length}>▶ Start guided recording</Btn>
          )}
          {!camOn && <InfoNote>Start the camera first (top of this page).</InfoNote>}
        </Card>
      )}

      {tab === 'train' && (
        <Card className="space-y-4">
          <p>Trains a Random Forest and an SVM on your samples (80% train / 20% test) and keeps the better one. One-hand and two-hand gestures are trained together.</p>
          <Btn onClick={train} disabled={training}>{training ? 'Training...' : '🧠 Train model now'}</Btn>
          {metrics && (
            <div className="space-y-4">
              <p className="font-bold">Best model: {metrics.best_model} · train {metrics.n_train} / test {metrics.n_test}{metrics.n_two_hand_samples != null && ` · two-hand samples: ${metrics.n_two_hand_samples}`}</p>
              <table className="w-full text-left">
                <thead><tr><th>Model</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1</th></tr></thead>
                <tbody>
                  {Object.entries(metrics.scores).map(([k, s]) => (
                    <tr key={k}><td>{k}</td><td>{s.accuracy.toFixed(3)}</td><td>{s.precision.toFixed(3)}</td><td>{s.recall.toFixed(3)}</td><td>{s.f1.toFixed(3)}</td></tr>
                  ))}
                </tbody>
              </table>
              <div className="overflow-x-auto">
                <p className="font-semibold">Confusion matrix (rows = actual, columns = predicted)</p>
                <table className="text-center border border-line">
                  <thead><tr><th />{metrics.labels.map((l) => <th key={l} className="px-3">{l}</th>)}</tr></thead>
                  <tbody>
                    {metrics.confusion_matrix.map((row, i) => (
                      <tr key={i}><th className="text-left pr-3">{metrics.labels[i]}</th>{row.map((v, j) => <td key={j} className={`border border-line p-2 ${i === j ? 'font-bold' : ''}`}>{v}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-sm text-muted">{metrics.note}</p>
            </div>
          )}
        </Card>
      )}
      <ModelDashboard />
    </Page>
  );
}