const pt = (h, i) => [h[i * 3], h[i * 3 + 1]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const FINGERS = [[8, 6], [12, 10], [16, 14], [20, 18]]; // [tip, pip]

export function fingersUp(hand) {
  const wrist = pt(hand, 0);
  let n = 0;
  FINGERS.forEach(([tip, pip]) => { if (dist(wrist, pt(hand, tip)) > dist(wrist, pt(hand, pip)) * 1.1) n += 1; });
  if (dist(pt(hand, 4), pt(hand, 17)) > dist(pt(hand, 3), pt(hand, 17)) * 1.1) n += 1; // thumb
  return n;
}

export function numberPredict(hands) {
  const total = hands.slice(0, 2).reduce((sum, h) => sum + fingersUp(h), 0);
  return { label: String(total), confidence: 1, accepted: true, source: 'finger-count', n_hands: Math.min(hands.length, 2) };
}