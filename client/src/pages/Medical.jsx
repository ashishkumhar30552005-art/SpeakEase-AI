import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import MedicalCard from '../components/MedicalCard.jsx';
import { Btn, Card, ErrorNote, Page } from '../components/ui.jsx';

const FIELDS = [
  ['fullName', 'Full name', 'input'], ['bloodGroup', 'Blood group (e.g. B+)', 'input'],
  ['allergies', 'Allergies', 'textarea'], ['conditions', 'Medical conditions', 'textarea'],
  ['medications', 'Medicines you take', 'textarea'], ['communicationNeeds', 'How should people communicate with you?', 'textarea'],
  ['emergencyNote', 'Other emergency note', 'textarea']
];

function Inner() {
  const { user, saveMedical } = useApp();
  const [m, setM] = useState(user.medical || {});
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => setM(user.medical || {}), [user]);

  const save = async () => {
    setErr(''); setMsg('');
    try { await saveMedical(m); setMsg('Saved.'); } catch (e) { setErr(e.message); }
  };

  return (
    <Page title="Emergency medical card" subtitle="Show this card in large text to doctors or helpers.">
      <div className="grid md:grid-cols-2 gap-5">
        <Card className="space-y-3 no-print">
          {FIELDS.map(([k, label, type]) => (
            <div key={k}>
              <label htmlFor={k} className="font-semibold">{label}</label>
              {type === 'input'
                ? <input id={k} value={m[k] || ''} onChange={(e) => setM({ ...m, [k]: e.target.value })} />
                : <textarea id={k} rows={2} value={m[k] || ''} onChange={(e) => setM({ ...m, [k]: e.target.value })} />}
            </div>
          ))}
          <ErrorNote msg={err} />
          {msg && <p className="text-ok font-semibold">{msg}</p>}
          <div className="flex gap-3">
            <Btn onClick={save}>Save</Btn>
            <Btn variant="ghost" onClick={() => window.print()}>Print</Btn>
          </div>
        </Card>
        <MedicalCard name={user.name} medical={m} />
      </div>
    </Page>
  );
}

export default function Medical() {
  return <Inner />;
}
