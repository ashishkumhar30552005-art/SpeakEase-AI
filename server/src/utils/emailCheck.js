import dns from 'node:dns/promises';

// Temporary / disposable email services that are not allowed
const BLOCKED = new Set([
  'tempmail.com', 'temp-mail.org', 'mailinator.com', 'yopmail.com', 'guerrillamail.com', '10minutemail.com',
  'throwawaymail.com', 'trashmail.com', 'getnada.com', 'sharklasers.com', 'dispostable.com', 'fakeinbox.com',
  'maildrop.cc', 'mintemail.com', 'mohmal.com', 'tempinbox.com', 'emailondeck.com', 'spamgourmet.com',
  'mytemp.email', 'tempr.email', 'burnermail.io', 'discard.email', 'mailnesia.com', 'moakt.com',
  'tmail.ws', 'tempail.com', 'minuteinbox.com', 'inboxkitten.com', 'spambox.us', 'trbvm.com'
]);

// Well-known providers are accepted without a DNS lookup (also works when the PC has no internet)
const TRUSTED = new Set(['gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.in', 'outlook.com', 'hotmail.com', 'live.com', 'icloud.com', 'rediffmail.com', 'proton.me', 'protonmail.com']);

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^[6-9]\d{9}$/; // Indian mobile: 10 digits, starts with 6-9

// Returns an error message, or null when the email looks real
export async function checkEmail(email) {
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address.';
  const domain = email.split('@')[1].toLowerCase();
  if (BLOCKED.has(domain)) return `${domain} is a temporary/fake email service!`;
  if (TRUSTED.has(domain)) return null;
  try {
    const mx = await dns.resolveMx(domain); // does this domain have a mail server?
    if (!mx.length) return `${domain} cannot receive emails.`;
  } catch (e) {
    if (e.code === 'ENOTFOUND' || e.code === 'ENODATA') return `${domain} is not a real email domain.`;
    // any other DNS problem (for example no internet) is not the user's fault, so do not block
  }
  return null;
}