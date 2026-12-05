import { useEffect, useRef, useState } from 'react';
import { useLang } from '../context/AppContext.jsx';
import { Btn, Card, ErrorNote, InfoNote, LangToggle, Page, PhraseGrid } from '../components/ui.jsx';
import { useSpeechRecognition } from '../lib/useSpeechRecognition.js';
import { CLASSROOM } from '../lib/phrases.js';
import { speak } from '../lib/speech.js';

export default function Classroom() {
  const { lang } = useLang();
  const { supported, listening, interim, lines, setLines, error, start, stop } = useSpeechRecognition(lang);
  const [reply, setReply] = useState('');
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [lines, interim]);

  return (
    <Page title="Classroom mode" subtitle="Captions of the teacher on top, your quick replies below.">
      {!supported && <InfoNote>Speech recognition needs Chrome or Edge.</InfoNote>}
      <ErrorNote msg={error} />
      <div className="flex flex-wrap gap-3 items-center">
        <LangToggle />
        {listening ? <Btn variant="danger" onClick={stop}>⏹ Stop</Btn> : <Btn onClick={start} disabled={!supported}>🎤 Start teacher captions</Btn>}
        <Btn variant="ghost" onClick={() => setLines([])}>Clear</Btn>
      </div>
      <Card className="h-[38vh] overflow-y-auto">
        <div aria-live="polite" className="text-3xl leading-snug space-y-2">
          {lines.length === 0 && !interim && <p className="text-muted text-xl">Teacher captions appear here.</p>}
          {lines.slice(-6).map((l, i) => <p key={i}>{l}</p>)}
          {interim && <p className="text-muted">{interim}</p>}
          <div ref={endRef} />
        </div>
      </Card>
      <h2 className="text-xl font-bold">Quick replies</h2>
      <PhraseGrid phrases={CLASSROOM} onPick={(t) => speak(t, lang)} />
      <Card className="space-y-3">
        <label htmlFor="r" className="font-semibold">Type your own question</label>
        <input id="r" value={reply} onChange={(e) => setReply(e.target.value)} />
        <Btn onClick={() => speak(reply, lang)}>🔊 Speak</Btn>
      </Card>
    </Page>
  );
}