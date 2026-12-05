import { Router } from 'express';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const u = await User.findById(req.userId);
    res.json({ name: u.name, settings: u.settings, medical: u.medical });
  } catch (e) { next(e); }
});

router.put('/', async (req, res, next) => {
  try {
    const u = await User.findById(req.userId);
    const { name, settings, medical } = req.body || {};
    if (name) u.name = name;
    if (settings) Object.assign(u.settings, settings);
    if (medical) Object.assign(u.medical, medical);
    await u.save();
    res.json({ name: u.name, settings: u.settings, medical: u.medical });
  } catch (e) { next(e); }
});

export default router;
