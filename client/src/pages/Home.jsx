import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import { Card } from '../components/ui.jsx';

// [path, icon, title, description, icon background]
const FEATURES = [
  ['/speak', '🔊', 'Speak (Text to speech)', 'Type or tap a quick phrase and let the device speak for you. English, Hindi and Hinglish.', 'bg-blue-100'],
  ['/captions', '💬', 'Live captions', 'Turns what people say around you into large text on screen.', 'bg-sky-100'],
  ['/gestures', '✋', 'Gesture to speech', 'Webcam hand gestures (HELLO, YES, NO, HELP, THANK YOU) become text and speech.', 'bg-amber-100'],
  ['/call', '🎥', 'Video call', 'Two-person video call with chat, live captions and spoken messages.', 'bg-pink-100'],
  ['/cards', '🗂️', 'Phrase cards', 'Ready-made phrases for shopping, travel, restaurant, bank and home.', 'bg-orange-100'],
  ['/classroom', '🎓', 'Classroom mode', 'Teacher captions plus quick replies like “Please repeat”.', 'bg-indigo-100'],
  ['/assistant', '✍️', 'Message helper', 'Turns short or incorrect words into a clear sentence.', 'bg-cyan-100'],
  ['/settings', '⚙️', 'Accessibility settings', 'Text size, high contrast, language, vibration and low-bandwidth.', 'bg-slate-100']
];

const STORIES = [
  ['/images/voice.svg', 'Illustration of sound waves with the words I need water', 'Your words, out loud',
    'Type, tap a phrase or use a trained hand gesture. SpeakEase says it for you, so conversations at shops, college or home feel easier.',
    '/speak', 'Try Speak']
];

const STEPS = [
  ['1', 'Pick a tool', 'Choose what you need: speaking, captions, gestures or a video call.'],
  ['2', 'Allow access', 'Give camera or microphone permission only when a tool needs it.'],
  ['3', 'Communicate', 'Talk with large text, clear speech and simple buttons.']
];

export default function Home() {
  const { user } = useApp();
  return (
    <div className="w-full px-4 lg:px-8 py-6 space-y-10">
      <section className="grad rounded-3xl p-6 sm:p-10 grid md:grid-cols-2 items-center gap-6 min-h-[300px]">
        <div>
          <p className="font-semibold">Welcome, {user.name} 👋</p>
          <h1 className="mt-2 text-3xl lg:text-4xl font-extrabold leading-tight">Talk freely, in your own way.</h1>
          <p className="mt-3 text-base lg:text-lg">A communication platform for Deaf and non-speaking people. Runs in your browser, no extra hardware.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/speak" className="px-6 py-3 rounded-full bg-card text-accent font-bold shadow-lg">🔊 Start speaking</Link>
            <a href="#features" className="px-6 py-3 rounded-full border-2 border-current font-bold">Explore features</a>
          </div>
        </div>
        <img src="/images/hero.svg" alt="Two people talking with speech bubbles saying Hello and Namaste" className="float w-full max-h-[260px] object-contain mx-auto" />
      </section>

      <section id="features" className="scroll-mt-40">
        <h2 className="text-2xl sm:text-3xl font-extrabold">Everything you need to <span className="text-accent">connect</span></h2>
        <p className="text-muted mt-1 mb-5">Tap any card to open the tool.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5 auto-rows-fr">
          {FEATURES.map(([to, icon, title, text, tint]) => (
            <Link key={to} to={to} className="block">
              <Card className="lift h-full min-h-[210px] flex flex-col hover:border-accent">
                <div className={`w-14 h-14 rounded-2xl grid place-items-center text-2xl mb-3 ${tint}`} aria-hidden="true">{icon}</div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="text-muted mt-1 text-[0.95rem] flex-1">{text}</p>
                <p className="text-accent font-semibold mt-3">Open →</p>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      {STORIES.map(([img, alt, title, text, to, cta], i) => (
        <section key={title} className="grid md:grid-cols-2 items-center gap-8 bg-card border border-line rounded-3xl p-6 sm:p-8">
          <img src={img} alt={alt} className={`w-full max-h-[260px] object-contain mx-auto ${i % 2 ? 'md:order-2' : ''}`} />
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">{title}</h2>
            <p className="text-muted text-base lg:text-lg mt-3">{text}</p>
            <Link to={to} className="grad inline-block mt-5 px-6 py-3 rounded-full font-bold">{cta} →</Link>
          </div>
        </section>
      ))}

      <section>
        <h2 className="text-2xl sm:text-3xl font-extrabold mb-5">How it works</h2>
        <ol className="grid md:grid-cols-3 gap-5 auto-rows-fr">
          {STEPS.map(([n, title, text]) => (
            <li key={n}>
              <Card className="h-full text-center">
                <span className="grad w-12 h-12 mx-auto rounded-full grid place-items-center text-xl font-bold">{n}</span>
                <h3 className="text-xl font-bold mt-3">{title}</h3>
                <p className="text-muted mt-1">{text}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}