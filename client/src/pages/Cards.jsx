import { useEffect, useRef, useState } from 'react';
import { useApp, useLang } from '../context/AppContext.jsx';
import { Btn, Card, InfoNote, Page } from '../components/ui.jsx';
import { CARDS } from '../lib/phrases.js';
import { HINGLISH_CARDS } from '../lib/hinglishcards.js';
import { speak, stopSpeaking } from '../lib/speech.js';
import { toHindi } from '../lib/Hinglish.js';

const MODES = [['en', 'English'], ['hi', 'हिन्दी'], ['hinglish', 'Hinglish']];
const KEY = 'speakease-hinglish'; // same key as the Speak page

const readSaved = () => {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

export default function Cards() {
  const { settings, updateSettings } = useApp();
  const { lang, pick } = useLang();
  const cats = Object.keys(CARDS);
  const [cat, setCat] = useState(cats[0]);
  const [shown, setShown] = useState(null);
  const [hinglishOn, setHinglishOn] = useState(readSaved);
  const [text, setText] = useState('');
  const [rate, setRate] = useState(1);
  const [failed, setFailed] = useState(false);
  const speakId = useRef(0); // lets Stop cancel a message that is still being converted

  const isHindi = settings.language.startsWith('hi');
  const mode = !isHindi ? 'en' : hinglishOn ? 'hinglish' : 'hi';
  const placeholder = { en: 'Type here...', hi: 'यहाँ लिखिए...', hinglish: 'Jaise: mujhe doctor ke paas jana hai' }[mode];

  // leaving the page cancels a pending conversion
  useEffect(() => () => { speakId.current += 1; }, []);

  const stop = () => { speakId.current += 1; stopSpeaking(); };
  const clear = () => { setText(''); setFailed(false); };

  const chooseMode = (m) => {
    const on = m === 'hinglish';
    stop();
    setHinglishOn(on);
    setFailed(false);
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage not available */ }
    updateSettings({ language: m === 'en' ? 'en-US' : 'hi-IN' });
  };

  const sayTyped = async () => {
    if (!text.trim()) return;
    const id = ++speakId.current;
    setFailed(false);

    if (mode !== 'hinglish') { speak(text, lang, rate); return; }

    let words = text;
    let voiceLang = 'hi-IN';
    try {
      words = await toHindi(text);
    } catch {
      voiceLang = 'en-IN'; // read the Roman text in an Indian accent
      if (id === speakId.current) setFailed(true);
    }
    if (id === speakId.current) speak(words, voiceLang, rate);
  };

  const label = (p) => (mode === 'hinglish' ? HINGLISH_CARDS[p.en] || p.hi : pick(p));

  const onPick = (p) => {
    speakId.current += 1;
    setShown(p);
    // Hinglish: show Roman text, but speak the Hindi text so it sounds correct
    if (mode === 'hinglish') speak(p.hi, 'hi-IN', rate);
    else speak(pick(p), lang, rate);
  };

  return (
    <Page title="Daily-life phrase cards" subtitle="Type a message or tap a card to speak it. Cards also show in large text.">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="inline-flex rounded-xl border-2 border-line overflow-hidden" role="group" aria-label="Language">
            {MODES.map(([value, name]) => (
              <button key={value} type="button" onClick={() => chooseMode(value)} aria-pressed={mode === value}
                className={`px-4 py-2 font-semibold ${mode === value ? 'bg-accent text-accent-fg' : 'bg-card text-fg'}`}>
                {name}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 w-60">Speed
            <input type="range" min="0.6" max="1.4" step="0.1" value={rate} onChange={(e) => setRate(+e.target.value)} />
          </label>
        </div>

        <label htmlFor="card-msg" className="sr-only">Message to speak</label>
        <textarea
          id="card-msg" rows={4} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          style={{ fontSize: '1.5rem' }}
        />

        {mode === 'hinglish' && failed && (
          <InfoNote>Hindi mein badal nahi paya (internet check karein). Hinglish text hi bola jayega.</InfoNote>
        )}

        <div className="flex gap-3">
          <Btn onClick={sayTyped} disabled={!text.trim()} className="flex-1">🔊 Speak</Btn>
          <Btn variant="ghost" onClick={stop}>Stop</Btn>
          <Btn variant="ghost" onClick={clear}>Clear</Btn>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2" role="tablist">
        {cats.map((c) => (
          <button key={c} role="tab" aria-selected={c === cat} onClick={() => setCat(c)}
            className={`px-4 py-3 rounded-xl font-semibold ${c === cat ? 'bg-accent text-accent-fg' : 'border-2 border-line bg-card'}`}>{c}</button>
        ))}
      </div>

      {shown && (
        <Card className="text-center">
          <p className="text-4xl font-extrabold py-6" aria-live="polite">{label(shown)}</p>
          <Btn variant="ghost" onClick={() => setShown(null)}>Close</Btn>
        </Card>
      )}

         <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        {CARDS[cat].map((p) => (
          <button key={p.en} type="button" onClick={() => onPick(p)}
            className="min-h-[76px] rounded-2xl bg-card border-2 border-line p-3 text-lg font-semibold text-left hover:border-accent lift">
            {label(p)}
          </button>
        ))}
      </div>
    </Page>
  );
}