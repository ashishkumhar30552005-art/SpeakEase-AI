import { Router } from 'express';
import Contact from '../models/Contact.js';
import SosLog from '../models/SosLog.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

// No real SMS is sent: status is "simulated" until an SMS provider
// (Twilio / MSG91 / Fast2SMS) is connected inside sendSms() below.
async function sendSms(/* phone, text */) {
  return { simulated: true };
}

router.post('/', async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    const contacts = await Contact.find({ user: req.userId });
    const { location } = req.body || {}; // optional, only if the user allowed location sharing
    const m = user.medical || {};
    let text = `EMERGENCY! ${user.name} (Deaf / non-speaking) needs help.`;
    if (location?.lat && location?.lng) {
      text += ` Location: https://maps.google.com/?q=${location.lat},${location.lng}`;
    }
    if (m.bloodGroup) text += ` Blood group: ${m.bloodGroup}.`;
    if (m.allergies) text += ` Allergies: ${m.allergies}.`;

    for (const c of contacts) await sendSms(c.phone, text);

    const log = await SosLog.create({
      user: req.userId,
      message: text,
      location: location?.lat ? { lat: location.lat, lng: location.lng, accuracy: location.accuracy } : undefined,
      recipients: contacts.map((c) => ({ name: c.name, phone: c.phone })),
      status: 'simulated'
    });
    res.status(201).json(log);
  } catch (e) { next(e); }
});

router.get('/', async (req, res, next) => {
  try { res.json(await SosLog.find({ user: req.userId }).sort({ createdAt: -1 }).limit(20)); } catch (e) { next(e); }
});

export default router;
