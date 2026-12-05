import { useEffect, useRef, useState } from 'react';
import { useApp, useLang } from '../context/AppContext.jsx';
import { Btn, Card, InfoNote, Page, PhraseGrid } from '../components/ui.jsx';
import { speak, stopSpeaking, ttsSupported } from '../lib/speech.js';
import { QUICK } from '../lib/phrases.js';
import { mergeServer, recordUse, removeUse, suggest, topPhrases } from '../lib/usage.js';
import { api } from '../lib/api.js';
import { toHindi } from '../lib/Hinglish.js';
const MODES = [['en', 'English'], ['hi', 'हिन्दी'], ['hinglish', 'Hinglish']];
const KEY = 'speakease-hinglish';

// Hinglish text for the Quick phrases (key = the Hindi text of the phrase).
// Add a new line here for any phrase that still shows in Hindi.
const norm = (s) => s.normalize('NFC');
const HINGLISH_PHRASES = Object.fromEntries(Object.entries({
  'नमस्ते': 'Namaste',
  'हाँ': 'Haan',
  'नहीं': 'Nahi',
  'धन्यवाद': 'Dhanyavaad',
  'कृपया मेरी मदद करें': 'Kripya meri madad karein',
  'मुझे सुनाई नहीं देता': 'Mujhe sunai nahi deta',
  'कृपया इसे लिखकर बताइए': 'Kripya ise likhkar bataiye',
  'कृपया धीरे बोलिए': 'Kripya dheere boliye',
  'शौचालय कहाँ है?': 'Shauchalay kahan hai?',
  'मुझे पानी चाहिए': 'Mujhe paani chahiye',
  'कृपया मेरे परिवार को फ़ोन करें': 'Kripya mere parivar ko phone karein',
  'माफ़ कीजिए': 'Maaf kijiye'
}).map(([k, v]) => [norm(k), v]));

const hinglishOf = (p) => HINGLISH_PHRASES[norm(p.hi)] || p.hi;

const readSaved = () => {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

export default function Speak() {
  const { user, settings, updateSettings } = useApp();
  const { lang } = useLang();
  const [text, setText] = useState('');
  const [rate, setRate] = useState(1);
  const [favs, setFavs] = useState(topPhrases());
  const [hinglishOn, setHinglishOn] = useState(readSaved);
  const [preview, setPreview] = useState({ src: '', out: '' });
  const [failed, setFailed] = useState(false);
  const speakId = useRef(0); // lets Stop cancel a message that is still being converted

  const isHindi = settings.language.startsWith('hi');
  const mode = !isHindi ? 'en' : hinglishOn ? 'hinglish' : 'hi';

  const chooseMode = (m) => {
    const on = m === 'hinglish';
    setHinglishOn(on);
    setFailed(false);
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage not available */ }
    updateSettings({ language: m === 'en' ? 'en-US' : 'hi-IN' });
  };

  // merge favourites saved on the server (when logged in) into the local cache
  useEffect(() => {
    if (user) api.get('/phrases/top').then((l) => { mergeServer(l); setFavs(topPhrases()); }).catch(() => {});
  }, [user]);

  // Hinglish: show the Hindi text 0.5 second after typing stops
  useEffect(() => {
    setFailed(false);
    if (mode !== 'hinglish' || !text.trim()) return undefined;
    let cancelled = false;
    const id = setTimeout(async () => {
      try {
        const out = await toHindi(text);
        if (!cancelled) setPreview({ src: text, out });
      } catch {
        if (!cancelled) setFailed(true);
      }
    }, 500);
    return () => { cancelled = true; clearTimeout(id); };
  }, [text, mode]);

  // leaving the page cancels a pending conversion
  useEffect(() => () => { speakId.current += 1; }, []);

  const say = async (t) => {
    if (!t.trim()) return;
    const id = ++speakId.current;
    recordUse(t);
    setFavs(topPhrases());
    if (user) api.post('/phrases/use', { text: t }).catch(() => {});

    if (mode !== 'hinglish') { speak(t, lang, rate); return; }

    let words = t;
    let voiceLang = 'hi-IN';
    try {
      words = await toHindi(t);
    } catch {
      voiceLang = 'en-IN'; // read the Roman text in an Indian accent
      setFailed(true);
    }
    if (id === speakId.current) speak(words, voiceLang, rate);
  };

  const stop = () => { speakId.current += 1; stopSpeaking(); };
  const clear = () => { setText(''); setPreview({ src: '', out: '' }); };
  const removeFav = (t) => { removeUse(t); setFavs(topPhrases()); };

  const suggestions = suggest(text);
  const placeholder = { en: 'Type here...', hi: 'यहाँ लिखिए...', hinglish: 'Jaise: mujhe doctor ke paas jana hai' }[mode];

  return (
    <Page title="Speak" subtitle="Type a message or tap a phrase. Your device will say it out loud.">
      {!ttsSupported() && <InfoNote>Your browser does not support text-to-speech. Try Chrome, Edge or Safari.</InfoNote>}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 justify-between">
          <div className="inline-flex rounded-xl border-2 border-line overflow-hidden" role="group" aria-label="Language">
            {MODES.map(([value, label]) => (
              <button key={value} type="button" onClick={() => chooseMode(value)} aria-pressed={mode === value}
                className={`px-4 py-2 font-semibold ${mode === value ? 'bg-accent text-accent-fg' : 'bg-card text-fg'}`}>
                {label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 w-60">Speed
            <input type="range" min="0.6" max="1.4" step="0.1" value={rate} onChange={(e) => setRate(+e.target.value)} />
          </label>
        </div>

        <label htmlFor="msg" className="sr-only">Message to speak</label>
        <textarea
          id="msg" rows={4} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          style={{ fontSize: '1.5rem' }}
        />

        {mode === 'hinglish' && text.trim() && preview.src === text && (
          <p lang="hi" aria-live="polite" className="rounded-xl bg-bg border border-line p-4 text-2xl">{preview.out}</p>
        )}
        {mode === 'hinglish' && failed && (
          <InfoNote>Hindi mein badal nahi paya (internet check karein). Speak dabane par Hinglish text hi bola jayega.</InfoNote>
        )}

        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2" aria-label="Suggestions">
            {suggestions.map((s) => (
              <button key={s.text} onClick={() => setText(s.text)} className="px-3 py-2 rounded-full border-2 border-line font-medium">
                {s.text}{s.count > 0 && <span className="text-muted"> ·{s.count}</span>}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-3">
          <Btn onClick={() => say(text)} className="flex-1">🔊 Speak</Btn>
          <Btn variant="ghost" onClick={stop}>Stop</Btn>
          <Btn variant="ghost" onClick={clear}>Clear</Btn>
        </div>
      </Card>

      {favs.length > 0 && (
        <section>
          <h2 className="text-xl font-bold mb-2">Your favourites</h2>
          <div className="flex flex-wrap gap-2">
            {favs.map((f) => (
              <div key={f.text} className="inline-flex items-center rounded-xl bg-card border-2 border-accent overflow-hidden">
                <button onClick={() => say(f.text)} className="px-4 py-3 font-semibold">
                  {f.text} <span className="text-muted">×{f.count}</span>
                </button>
                <button onClick={() => removeFav(f.text)} aria-label={`Remove ${f.text} from favourites`} title="Remove"
                  className="px-3 py-3 font-bold text-muted hover:text-danger border-l-2 border-line">✕</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-xl font-bold mb-2">Quick phrases</h2>
        {mode === 'hinglish' ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {QUICK.map((p) => (
              <button key={p.en} type="button" onClick={() => say(hinglishOf(p))}
                className="min-h-[76px] rounded-2xl bg-card border-2 border-line p-3 text-lg font-semibold text-left hover:border-accent lift">
                {hinglishOf(p)}
              </button>
            ))}
          </div>
        ) : (
          <PhraseGrid phrases={QUICK} onPick={(t) => say(t)} />
        )}
      </section>
    </Page>
  );
}