import { Router } from 'express';
import Contact from '../models/Contact.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try { res.json(await Contact.find({ user: req.userId }).sort({ createdAt: 1 })); } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, phone, relation } = req.body || {};
    if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required' });
    if ((await Contact.countDocuments({ user: req.userId })) >= 5) {
      return res.status(400).json({ error: 'Maximum 5 trusted contacts' });
    }
    res.status(201).json(await Contact.create({ user: req.userId, name, phone, relation }));
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await Contact.deleteOne({ _id: req.params.id, user: req.userId });
    res.json({ ok: true });
  } catch (e) { next(e); }
});

export default router;
