import { useEffect, useRef, useState } from 'react';
import { getLandmarker, flattenHands } from './handLandmarker.js';
import { ml } from './api.js';
import { IDLE_LABEL } from './vocab.js';

// Watches a <video> element, recognizes gestures (one or two hands) and calls onWord(label)
// once per stable gesture. Used by the video call page.
export function useHandGestures({ videoRef, enabled, onWord }) {
  const [live, setLive] = useState(null);
  const [error, setError] = useState('');
  const cbRef = useRef(onWord);
  cbRef.current = onWord;

  useEffect(() => {
    if (!enabled) { setLive(null); return undefined; }
    let stopped = false;
    let raf = 0;
    let lastVideoTime = -1;
    let lastRun = 0;
    let inflight = false;
    let hands = [];
    const hist = [];
    let lastLabel = '';
    setError('');

    getLandmarker().then((lm) => {
      const loop = () => {
        if (stopped) return;
        const v = videoRef.current;
        const now = performance.now();
        if (v && v.readyState >= 2 && v.currentTime !== lastVideoTime && now - lastRun > 60) {
          lastVideoTime = v.currentTime; lastRun = now;
          hands = flattenHands(lm.detectForVideo(v, now));
        }
        raf = requestAnimationFrame(loop);
      };
      loop();
    }).catch((e) => setError(`Hand model could not load: ${e.message}`));

    const id = setInterval(async () => {
      if (!hands.length) { hist.length = 0; lastLabel = ''; setLive(null); return; }
      if (inflight) return;
      inflight = true;
      try {
        const r = await ml.post('/gesture/predict', { hands });
        setError('');
        setLive(r);
        hist.push(r.accepted ? r.label : null);
        if (hist.length > 8) hist.shift();
        const counts = {};
        hist.forEach((l) => { if (l) counts[l] = (counts[l] || 0) + 1; });
        const [best, n] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || [null, 0];
        if (best && n >= 5 && best !== lastLabel) { lastLabel = best; if (best !== IDLE_LABEL) cbRef.current?.(best); }
      } catch (e) { setError(e.message); } finally { inflight = false; }
    }, 250);

    return () => { stopped = true; cancelAnimationFrame(raf); clearInterval(id); };
  }, [enabled, videoRef]);

  return { live, error };
}
