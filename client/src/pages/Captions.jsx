import { useEffect, useRef, useState } from 'react';
import { useApp, useLang } from '../context/AppContext.jsx';
import { Btn, Card, ErrorNote, InfoNote, LangToggle, Page } from '../components/ui.jsx';
import { useSpeechRecognition } from '../lib/useSpeechRecognition.js';

export default function Captions() {
  const { lang } = useLang();
  const { settings } = useApp();
  const { supported, listening, interim, lines, setLines, error, start, stop } = useSpeechRecognition(lang);
  const [copied, setCopied] = useState(false);
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [lines, interim]);

  const words = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const copy = () => {
    navigator.clipboard?.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Page title="Live captions" subtitle="Place the device near the speaker. Speech is converted to large, easy-to-read text.">
      {!supported && <InfoNote>Speech recognition is not supported in this browser. Please use Chrome or Edge.</InfoNote>}
      <ErrorNote msg={error} />

      {/* control bar */}
      <Card className="!p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3 items-center">
          <LangToggle />
          {listening ? <Btn variant="danger" onClick={stop}>⏹ Stop captions</Btn> : <Btn onClick={start} disabled={!supported}>🎤 Start captions</Btn>}
          <Btn variant="ghost" onClick={() => setLines([])}>Clear</Btn>
          <Btn variant="ghost" onClick={copy}>{copied ? '✔ Copied' : 'Copy'}</Btn>
        </div>
        <span className={`flex items-center gap-2 px-4 py-2 rounded-full font-semibold border-2 ${listening ? 'border-ok text-ok' : 'border-line text-muted'}`}>
          <span className={`w-2.5 h-2.5 rounded-full ${listening ? 'bg-ok animate-pulse' : 'bg-muted opacity-50'}`} />
          {listening ? 'Listening...' : 'Not listening'}
        </span>
      </Card>

      <div className="grid lg:grid-cols-3 gap-5">
        {/* caption screen */}
        <Card className="lg:col-span-2 min-h-[50vh] max-h-[65vh] overflow-y-auto">
          <div aria-live="polite" style={{ fontSize: `${1.6 * (settings.fontScale > 1.2 ? 1.1 : 1)}rem` }} className="space-y-3 leading-snug">
            {lines.length === 0 && !interim && <p className="text-muted">{listening ? 'Listening...' : 'Captions will appear here.'}</p>}
            {lines.map((l, i) => <p key={i}>{l}</p>)}
            {interim && <p className="text-muted">{interim}</p>}
            <div ref={endRef} />
          </div>
        </Card>

        {/* side panel */}
        <div className="space-y-5">
          <Card>
            <p className="text-xs font-bold tracking-widest uppercase text-muted">This session</p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-xl bg-bg border border-line p-3">
                <p className="text-3xl font-extrabold text-accent">{lines.length}</p>
                <p className="text-xs text-muted">Sentences</p>
              </div>
              <div className="rounded-xl bg-bg border border-line p-3">
                <p className="text-3xl font-extrabold text-accent">{words}</p>
                <p className="text-xs text-muted">Words</p>
              </div>
            </div>
          </Card>
          <Card>
            <p className="text-xs font-bold tracking-widest uppercase text-muted">Tips for best results</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li> Keep the device close to the speaker.</li>
              <li> Reduce background noise.</li>
              <li> Choose English or हिन्दी above.</li>
              <li> Increase text size in Settings.</li>
            </ul>
          </Card>
        </div>
      </div>
    </Page>
  );
}