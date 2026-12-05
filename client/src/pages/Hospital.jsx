import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp, useLang } from '../context/AppContext.jsx';
import { Card, LangToggle, Page, PhraseGrid } from '../components/ui.jsx';
import MedicalCard from '../components/MedicalCard.jsx';
import { HOSPITAL } from '../lib/phrases.js';
import { speak } from '../lib/speech.js';

export default function Hospital() {
  const { user } = useApp();
  const { lang } = useLang();
  const [shown, setShown] = useState('');

  return (
    <Page title="Hospital mode" subtitle="Tap a phrase to show it in big text and speak it to the doctor or nurse.">
      <div className="flex flex-wrap gap-3 items-center">
        <LangToggle />
        <Link to="/sos" className="px-5 py-3 rounded-xl bg-danger text-white font-bold">🚨 Emergency SOS</Link>
      </div>
      {shown && <Card className="text-center"><p className="text-4xl font-extrabold py-6" aria-live="polite">{shown}</p></Card>}
      <PhraseGrid phrases={HOSPITAL} onPick={(t) => { setShown(t); speak(t, lang); }} />
      {user ? (
        <MedicalCard name={user.name} medical={user.medical} />
      ) : (
        <Card>
          <p className="text-lg"><Link to="/login" className="underline font-semibold">Login</Link> and fill in your medical card to show it here.</p>
        </Card>
      )}
    </Page>
  );
}
