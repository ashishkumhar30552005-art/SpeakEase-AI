import { useCallback, useEffect, useRef, useState } from 'react';

// Live speech-to-text captions using the browser's Web Speech API (Chrome / Edge / Safari).
export function useSpeechRecognition(lang = 'en-US', onFinal) {
  const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [lines, setLines] = useState([]);
  const [error, setError] = useState('');
  const recRef = useRef(null);
  const wantRef = useRef(false);
  const cbRef = useRef(onFinal);
  cbRef.current = onFinal;

  const start = useCallback(() => {
    if (!SR) return;
    setError('');
    wantRef.current = true;
    const rec = new SR();
    rec.lang = lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) {
          const t = r[0].transcript.trim();
          if (t) { setLines((l) => [...l, t]); cbRef.current?.(t); }
        } else live += r[0].transcript;
      }
      setInterim(live);
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        wantRef.current = false;
        setError('Microphone permission was denied.');
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') {
        setError(`Speech recognition error: ${e.error}`);
      }
    };
    rec.onend = () => {
      setInterim('');
      if (wantRef.current) { try { rec.start(); } catch { /* already started */ } } else setListening(false);
    };
    recRef.current = rec;
    try { rec.start(); setListening(true); } catch { /* ignore */ }
  }, [lang, SR]);

  const stop = useCallback(() => {
    wantRef.current = false;
    recRef.current?.stop();
    setListening(false);
  }, []);

  useEffect(() => { // language changed while listening: stop so the user restarts with the new language
    if (wantRef.current) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  useEffect(() => () => { wantRef.current = false; recRef.current?.abort?.(); }, []);

  return { supported: !!SR, listening, interim, lines, setLines, error, start, stop };
}
