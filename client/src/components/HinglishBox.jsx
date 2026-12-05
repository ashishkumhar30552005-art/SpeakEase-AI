import { useEffect, useState } from 'react';
import { Btn, Card, InfoNote } from './ui.jsx';

const cache = new Map();

// one Roman word -> Hindi word (needs internet)
async function convertWord(word) {
  const key = word.toLowerCase();
  if (cache.has(key)) return cache.get(key);
  const url = `https://inputtools.google.com/request?itc=hi-t-i0-und&num=1&text=${encodeURIComponent(key)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Conversion failed');
  const data = await res.json();
  const hindi = data?.[0] === 'SUCCESS' ? data[1]?.[0]?.[1]?.[0] : null;
  if (!hindi) throw new Error('Conversion failed');
  cache.set(key, hindi);
  return hindi;
}

// numbers, spaces and punctuation stay as they are
async function toHindi(text) {
  const parts = text.split(/([A-Za-z]+)/);
  const out = await Promise.all(parts.map((p) => (/^[A-Za-z]+$/.test(p) ? convertWord(p) : p)));
  return out.join('');
}

const QUICK = ['Mujhe madad chahiye', 'Mujhe paani chahiye', 'Aap kaise ho', 'Main bol nahi sakta, likh kar baat karta hoon'];

export default function HinglishBox() {
  const [text, setText] = useState('');
  const [hindi, setHindi] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const canSpeak = 'speechSynthesis' in window;

  useEffect(() => {
    if (canSpeak) window.speechSynthesis.getVoices(); // load voices early
  }, [canSpeak]);

  // live preview: convert 0.5 second after typing stops
  useEffect(() => {
    let cancelled = false;
    setHindi('');
    setFailed(false);
    if (!text.trim()) return undefined;
    const id = setTimeout(async () => {
      try {
        const result = await toHindi(text);
        if (!cancelled) setHindi(result);
      } catch {
        if (!cancelled) setFailed(true);
      }
    }, 500);
    return () => { cancelled = true; clearTimeout(id); };
  }, [text]);

  const speak = async () => {
    if (!text.trim() || !canSpeak) return;
    setBusy(true);
    let say = text;
    let lang = 'en-IN'; // fallback: read the Roman text in an Indian accent
    try {
      const converted = await toHindi(text);
      const voices = window.speechSynthesis.getVoices();
      const hasHindi = voices.some((v) => v.lang.toLowerCase().startsWith('hi'));
      if (hasHindi || !voices.length) { say = converted; lang = 'hi-IN'; }
    } catch {
      setFailed(true);
    }
    const u = new SpeechSynthesisUtterance(say);
    u.lang = lang;
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.replace('_', '-') === lang);
    if (voice) u.voice = voice;
    u.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setBusy(false);
  };

  return (
    <Card className="space-y-4">
      <label htmlFor="hinglish" className="block text-lg font-bold">Hinglish mein likhiye</label>
      <textarea
        id="hinglish" rows={4} value={text} onChange={(e) => setText(e.target.value)}
        placeholder="Jaise: mujhe doctor ke paas jana hai" className="w-full"
      />

      <div className="flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <button key={q} type="button" onClick={() => setText(q)}
            className="px-3 py-2 rounded-xl border-2 border-line font-semibold hover:border-accent">
            {q}
          </button>
        ))}
      </div>

      {hindi && (
        <p lang="hi" aria-live="polite" className="rounded-xl bg-bg border border-line p-4 text-2xl">{hindi}</p>
      )}
      {failed && (
        <InfoNote>Hindi mein badal nahi paya (internet check karein). Speak dabane par Hinglish text hi bola jayega.</InfoNote>
      )}

      <div className="flex flex-wrap gap-3">
        <Btn onClick={speak} disabled={!text.trim() || busy || !canSpeak}>{busy ? 'Please wait...' : '🔊 Speak'}</Btn>
        <Btn variant="danger" onClick={() => window.speechSynthesis?.cancel()}>⏹ Stop</Btn>
        <Btn variant="ghost" onClick={() => setText('')}>Clear</Btn>
      </div>
    </Card>
  );
}