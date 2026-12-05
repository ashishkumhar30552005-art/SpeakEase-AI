// Frequency-based favourite phrases (stored on the device so it also works offline).
import { QUICK } from './phrases.js';

const KEY = 'se_usage';
const REMOVED_KEY = 'se_usage_removed'; // phrases the person deleted from favourites

const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; } };
const save = (u) => localStorage.setItem(KEY, JSON.stringify(u));

const loadRemoved = () => { try { return JSON.parse(localStorage.getItem(REMOVED_KEY) || '[]'); } catch { return []; } };
const saveRemoved = (r) => localStorage.setItem(REMOVED_KEY, JSON.stringify(r));

export function recordUse(text) {
  const t = text.trim();
  if (!t) return;
  const u = load();
  u[t] = (u[t] || 0) + 1;
  save(u);
  const removed = loadRemoved();
  if (removed.includes(t)) saveRemoved(removed.filter((x) => x !== t)); // used again, so it can return
}

export function removeUse(text) {
  const u = load();
  delete u[text];
  save(u);
  const removed = loadRemoved();
  if (!removed.includes(text)) saveRemoved([...removed, text]);
}

export function topPhrases(n = 6) {
  const removed = loadRemoved();
  return Object.entries(load())
    .filter(([text]) => !removed.includes(text))
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([text, count]) => ({ text, count }));
}

export function suggest(query, n = 5) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const pool = load();
  QUICK.forEach((p) => { if (!(p.en in pool)) pool[p.en] = 0; });
  return Object.entries(pool)
    .filter(([t]) => t.toLowerCase() !== q && (t.toLowerCase().startsWith(q) || t.toLowerCase().includes(q)))
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length)
    .slice(0, n)
    .map(([text, count]) => ({ text, count }));
}

export function mergeServer(list) {
  const removed = loadRemoved();
  const u = load();
  list.forEach(({ text, count }) => {
    if (removed.includes(text)) return; // deleted on this device, so do not bring it back
    u[text] = Math.max(u[text] || 0, count);
  });
  save(u);
}