import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import User from '../models/User.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { checkEmail, PHONE_RE } from '../utils/emailCheck.js';
import { sendOtpMail, sendWelcomeMail, mailConfigured } from '../services/mailer.js';

const router = Router();
const USER_TYPES = ['deaf', 'nonspeaking', 'family'];
const publicUser = (u) => ({
  id: u._id, name: u.name, email: u.email, phone: u.phone, address: u.address, userType: u.userType,
  settings: u.settings, medical: u.medical
});

// ---- OTP store (kept in server memory, expires after 10 minutes) ----
const OTP_TTL = 10 * 60 * 1000;
const RESEND_GAP = 30 * 1000;
const MAX_TRIES = 5;
const otpStore = new Map(); // key -> { otp, expires, sentAt, tries, data }
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of otpStore) if (v.expires < now) otpStore.delete(k);
}, 60 * 1000).unref();

function issueOtp(key, data) {
  const prev = otpStore.get(key);
  if (prev && Date.now() - prev.sentAt < RESEND_GAP) {
    const e = new Error('Please wait 30 seconds before asking for a new OTP.');
    e.status = 429;
    throw e;
  }
  const otp = String(crypto.randomInt(100000, 1000000)); // 6 digits
  otpStore.set(key, { otp, expires: Date.now() + OTP_TTL, sentAt: Date.now(), tries: 0, data });
  return otp;
}

function checkOtp(key, given) {
  const rec = otpStore.get(key);
  if (!rec || rec.expires < Date.now()) { otpStore.delete(key); return { error: 'OTP expired. Please request a new one.' }; }
  rec.tries += 1;
  if (rec.tries > MAX_TRIES) { otpStore.delete(key); return { error: 'Too many wrong attempts. Please request a new OTP.' }; }
  if (String(given || '').trim() !== rec.otp) return { error: 'Wrong OTP. Please try again.' };
  otpStore.delete(key);
  return { data: rec.data };
}

const fail = (res, e, next) => (e.status ? res.status(e.status).json({ error: e.message }) : next(e));
const clean = (v) => String(v || '').trim();

// ---- Register step 1: validate everything and email a 6-digit OTP ----
router.post('/send-otp', async (req, res, next) => {
  try {
    const name = clean(req.body?.name);
    const email = clean(req.body?.email).toLowerCase();
    const phone = clean(req.body?.phone);
    const address = clean(req.body?.address).slice(0, 200);
    const userType = USER_TYPES.includes(req.body?.userType) ? req.body.userType : 'deaf';
    const password = String(req.body?.password || '');

    if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    if (!PHONE_RE.test(phone)) return res.status(400).json({ error: 'Invalid phone number! Must be 10 digits starting with 6-9.' });

    const emailError = await checkEmail(email);
    if (emailError) return res.status(400).json({ error: emailError });
    if (await User.findOne({ email })) return res.status(409).json({ error: 'This email is already registered.' });
    if (await User.findOne({ phone })) return res.status(409).json({ error: 'This phone number is already registered.' });

    const otp = issueOtp(`reg:${email}`, { name, email, phone, address, userType, password: await bcrypt.hash(password, 10) });
    try { await sendOtpMail(email, otp, 'register'); } catch (mailErr) {
      otpStore.delete(`reg:${email}`);
      console.error('Email error:', mailErr.message);
      return res.status(502).json({ error: 'Could not send the OTP email. Check EMAIL_USER and EMAIL_PASS in server/.env.' });
    }
    res.json({ ok: true, devMode: !mailConfigured() });
  } catch (e) { fail(res, e, next); }
});

// ---- Register step 2: check the OTP, create the account, log in ----
router.post('/verify-otp', async (req, res, next) => {
  try {
    const email = clean(req.body?.email).toLowerCase();
    const r = checkOtp(`reg:${email}`, req.body?.otp);
    if (r.error) return res.status(400).json({ error: r.error });
    if (await User.findOne({ email })) return res.status(409).json({ error: 'This email is already registered.' });
    const user = await User.create(r.data);
    sendWelcomeMail(user.email, user.name).catch((e) => console.error('Welcome email failed:', e.message));
    res.status(201).json({ token: signToken(user._id), user: publicUser(user) });
  } catch (e) { fail(res, e, next); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const user = await User.findOne({ email: (email || '').toLowerCase().trim() });
    if (!user || !(await bcrypt.compare(password || '', user.password))) {
      return res.status(401).json({ error: 'Invalid credentials. Wrong email or password.' });
    }
    res.json({ token: signToken(user._id), user: publicUser(user) });
  } catch (e) { next(e); }
});

// ---- Forgot password: OTP to email, then set a new password ----
router.post('/forgot', async (req, res, next) => {
  try {
    const email = clean(req.body?.email).toLowerCase();
    const user = await User.findOne({ email });
    if (user) {
      const otp = issueOtp(`reset:${email}`, {});
      await sendOtpMail(email, otp, 'reset');
    }
    res.json({ ok: true, devMode: !mailConfigured() }); // same answer whether or not the email exists
  } catch (e) { fail(res, e, next); }
});

router.post('/reset', async (req, res, next) => {
  try {
    const email = clean(req.body?.email).toLowerCase();
    const password = String(req.body?.password || '');
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    const r = checkOtp(`reset:${email}`, req.body?.otp);
    if (r.error) return res.status(400).json({ error: r.error });
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.password = await bcrypt.hash(password, 10);
    await user.save();
    res.json({ ok: true });
  } catch (e) { fail(res, e, next); }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user: publicUser(user) });
  } catch (e) { next(e); }
});

export default router;