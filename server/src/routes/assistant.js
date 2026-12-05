import { Router } from 'express';

const router = Router();

// Very small fallback used only if the Python ML service is offline.
function basicFix(text) {
  let t = text.trim().replace(/\s+/g, ' ');
  t = t.replace(/\bi\b/g, 'I');
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (!/[.!?]$/.test(t)) t += '.';
  return t;
}

// The text model runs on OUR server (ml-service), so user text is never sent to outside services.
router.post('/improve', async (req, res) => {
  const text = (req.body?.text || '').toString().slice(0, 500);
  if (!text.trim()) return res.status(400).json({ error: 'text required' });
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const r = await fetch(`${process.env.ML_URL || 'http://127.0.0.1:8000'}/assistant/improve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!r.ok) throw new Error('ML service error');
    res.json(await r.json());
  } catch {
    res.json({ original: text, improved: basicFix(text), method: 'basic-fallback' });
  }
});

export default router;
