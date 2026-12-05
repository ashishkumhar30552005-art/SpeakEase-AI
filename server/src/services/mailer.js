import nodemailer from 'nodemailer';

// Needs EMAIL_USER (Gmail address) and EMAIL_PASS (Gmail App Password) in server/.env
export const mailConfigured = () => !!(process.env.EMAIL_USER && process.env.EMAIL_PASS);

let transporter = null;
const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
  }
  return transporter;
};

// Stops user input (like name) from being treated as HTML
const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const page = (title, body) => `
<div style="font-family:Arial,sans-serif;background:#eff6ff;padding:24px">
  <div style="max-width:460px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #d3e0f5">
    <div style="background:#1e3a8a;color:#fff;padding:16px 20px;font-size:20px;font-weight:bold">SpeakEase AI</div>
    <div style="padding:22px;color:#0f1b33">
      <h2 style="margin:0 0 12px">${title}</h2>
      ${body}
    </div>
    <div style="background:#f4f8ff;color:#43536f;padding:12px 20px;font-size:12px">This is an automated email from SpeakEase AI. Please do not reply.</div>
  </div>
</div>`;

async function sendMail(to, subject, html, text) {
  if (!mailConfigured()) {
    // Development mode: no email account set up, so print the message in the server terminal
    console.log(`\n[DEV MAIL] To: ${to}\n[DEV MAIL] ${subject}\n[DEV MAIL] ${text}\n`);
    return;
  }
  await getTransporter().sendMail({
    from: `"SpeakEase AI" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
  });
}

export const sendOtpMail = (to, otp, purpose) => {
  const isReset = purpose === 'reset';
  const title = isReset ? 'Reset your password' : 'Verify your email';
  const subject = isReset
    ? 'Your SpeakEase AI password reset code'
    : 'Your SpeakEase AI verification code';

  const html = page(title, `
    <p>Your one-time code is:</p>
    <div style="font-size:28px;letter-spacing:6px;font-weight:bold;text-align:center;border:1px solid #1d4ed8;border-radius:10px;padding:14px;color:#1e3a8a">${otp}</div>
    <p style="color:#43536f;font-size:13px">This code expires in 10 minutes. If you did not ask for it, ignore this email.</p>`);

  const text = `${title}

Your SpeakEase AI one-time code is: ${otp}

This code expires in 10 minutes. If you did not ask for it, ignore this email.`;

  return sendMail(to, subject, html, text);
};

export const sendWelcomeMail = (to, name) => {
  const safeName = escapeHtml(name);
  const html = page(`Welcome, ${safeName}!`, `
    <p>Your SpeakEase AI account is ready. You can now use text to speech, live captions, gesture recognition, video calls and SOS.</p>
    <p style="color:#43536f;font-size:13px">Every voice deserves to be heard.</p>`);

  const text = `Welcome, ${name}!

Your SpeakEase AI account is ready. You can now use text to speech, live captions, gesture recognition, video calls and SOS.

Every voice deserves to be heard.`;

  return sendMail(to, 'Welcome to SpeakEase AI', html, text);
};