const cache = new Map();

// one Roman word -> Hindi word (needs internet)
async function convertWord(word) {
  const key = word.toLowerCase();
  if (cache.has(key)) return cache.get(key);
  const url = `https://inputtools.google.com/request?itc=hi-t-i0-und&num=1&text=${encodeURIComponent(key)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error('Conversion failed');
  const data = await res.json();
  const hindi = data?.[0] === 'SUCCESS' ? data[1]?.[0]?.[1]?.[0] : null;
  if (!hindi) throw new Error('Conversion failed');
  cache.set(key, hindi);
  return hindi;
}

// Hindi letters, numbers, spaces and punctuation stay as they are
export async function toHindi(text) {
  const parts = text.split(/([A-Za-z]+)/);
  const out = await Promise.all(parts.map((p) => (/^[A-Za-z]+$/.test(p) ? convertWord(p) : p)));
  return out.join('');
}