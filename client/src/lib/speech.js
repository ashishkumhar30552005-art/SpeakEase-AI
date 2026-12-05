// Text-to-speech using the browser's Web Speech API (works offline with installed voices).
export function ttsSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speak(text, lang = 'en-US', rate = 1) {
  if (!ttsSupported() || !text?.trim()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = rate;
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang === lang) || voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
  if (voice) u.voice = voice;
  synth.speak(u);
  return true;
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
}

export function vibrate(pattern = [300, 150, 300, 150, 600]) {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
}
