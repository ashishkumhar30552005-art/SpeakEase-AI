import { useState } from 'react';
import { useApp, useLang } from '../context/AppContext.jsx';
import { Btn, Card, ErrorNote, Page } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { speak } from '../lib/speech.js';
import { toHindi } from '../lib/Hinglish.js';
import { improveHinglish } from '../lib/hinglishImprove.js';

const METHOD = {
  rules: 'Rule-based',
  't5+rules': 'Pretrained T5 model (rules as fallback)',
  'basic-fallback': 'Basic fallback (ML service offline)',
  'hinglish-rules': 'Hinglish (rule-based)'
};

const MODES = [['en', 'English'], ['hi', 'हिन्दी'], ['hinglish', 'Hinglish']];
const KEY = 'speakease-hinglish'; // same key as Speak page

const readSaved = () => {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

export default function Assistant() {
  const { settings, updateSettings } = useApp();
  const { lang } = useLang();
  const [text, setText] = useState('');
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [hinglishOn, setHinglishOn] = useState(readSaved);

  const isHindi = settings.language.startsWith('hi');
  const mode = !isHindi ? 'en' : hinglishOn ? 'hinglish' : 'hi';

  const chooseMode = (m) => {
    const on = m === 'hinglish';
    setHinglishOn(on);
    setRes(null);
    setErr('');
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage not available */ }
    updateSettings({ language: m === 'en' ? 'en-US' : 'hi-IN' });
  };

  const improve = async () => {
    setErr('');
    if (mode === 'hinglish') {
      setRes(improveHinglish(text));
      return;
    }
    setBusy(true);
    try { setRes(await api.post('/assistant/improve', { text })); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };

  const say = async () => {
    if (mode !== 'hinglish') { speak(res.improved, lang); return; }

    let words = res.improved;
    let voiceLang = 'hi-IN';
    try {
      words = await toHindi(res.improved);
    } catch {
      voiceLang = 'en-IN'; // read the Roman text in an Indian accent
    }
    speak(words, voiceLang);
  };

  const placeholder = { en: 'e.g. i need hlp', hi: 'यहाँ लिखिए...', hinglish: 'Jaise: mje pani chaiye' }[mode];

  return (
    <Page title="Message helper" subtitle="Type short or incorrect words (for example “water pls” or “pani chahiye”) and get a clear sentence.">
      <Card className="space-y-4">
        <div>
          <div className="inline-flex rounded-xl border-2 border-line overflow-hidden" role="group" aria-label="Language">
            {MODES.map(([value, label]) => (
              <button key={value} type="button" onClick={() => chooseMode(value)} disabled={busy} aria-pressed={mode === value}
                className={`px-4 py-2 font-semibold ${mode === value ? 'bg-accent text-accent-fg' : 'bg-card text-fg'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <label htmlFor="t" className="sr-only">Your words</label>
        <textarea id="t" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} style={{ fontSize: '1.4rem' }} />
        <ErrorNote msg={err} />
        <Btn onClick={improve} disabled={busy || !text.trim()}>{busy ? 'Improving...' : '✨ Improve message'}</Btn>
      </Card>

      {res && (
        <Card className="space-y-3">
          <p className="text-muted">Your text: {res.original}</p>
          <p className="text-3xl font-bold" aria-live="polite">{res.improved}</p>
          <p className="text-sm text-muted">Method: {METHOD[res.method] || res.method}</p>
          <div className="flex gap-3">
            <Btn onClick={say}>🔊 Speak</Btn>
            <Btn variant="ghost" onClick={() => setText(res.improved)}>Use this text</Btn>
          </div>
        </Card>
      )}
    </Page>
  );
}