import { Router } from 'express';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// Record that a phrase was spoken (frequency-based favourites).
router.post('/use', async (req, res, next) => {
  try {
    const text = (req.body?.text || '').trim().slice(0, 200);
    if (!text) return res.status(400).json({ error: 'text required' });
    const u = await User.findById(req.userId);
    const item = u.phraseUsage.find((p) => p.text.toLowerCase() === text.toLowerCase());
    if (item) { item.count += 1; item.last = new Date(); } else u.phraseUsage.push({ text, count: 1, last: new Date() });
    if (u.phraseUsage.length > 200) {
      u.phraseUsage.sort((a, b) => b.count - a.count);
      u.phraseUsage = u.phraseUsage.slice(0, 200);
    }
    await u.save();
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Most used phrases (all of them, used to merge into the local cache).
router.get('/top', async (req, res, next) => {
  try {
    const u = await User.findById(req.userId);
    res.json([...u.phraseUsage].sort((a, b) => b.count - a.count).slice(0, 50).map((p) => ({ text: p.text, count: p.count })));
  } catch (e) { next(e); }
});

export default router;
