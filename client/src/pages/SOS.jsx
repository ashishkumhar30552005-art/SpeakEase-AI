import { useCallback, useEffect, useState } from 'react';
import { useApp, useLang } from '../context/AppContext.jsx';
import { Btn, Card, ErrorNote, Page } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { speak, vibrate } from '../lib/speech.js';

function Inner() {
  const { settings } = useApp();
  const { lang } = useLang();
  const [contacts, setContacts] = useState([]);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', relation: '' });
  const [shareLoc, setShareLoc] = useState(false);
  const [count, setCount] = useState(null);
  const [last, setLast] = useState(null);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    api.get('/contacts').then(setContacts).catch((e) => setErr(e.message));
    api.get('/sos').then(setHistory).catch(() => {});
  }, []);
  useEffect(load, [load]);

  const addContact = async (e) => {
    e.preventDefault(); setErr('');
    try { await api.post('/contacts', form); setForm({ name: '', phone: '', relation: '' }); load(); } catch (ex) { setErr(ex.message); }
  };
  const removeContact = async (id) => { await api.del(`/contacts/${id}`); load(); };

  const fire = useCallback(async () => {
    setErr('');
    let location;
    if (shareLoc && navigator.geolocation) { // only if the person ticked the permission box
      location = await new Promise((res) => navigator.geolocation.getCurrentPosition(
        (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
        () => res(undefined), { timeout: 8000, enableHighAccuracy: true }));
    }
    try {
      setLast(await api.post('/sos', { location }));
      if (settings.vibration) vibrate([500, 200, 500]);
      speak('Emergency. I need help. Please call my family.', lang);
      load();
    } catch (ex) { setErr(ex.message); }
  }, [shareLoc, settings.vibration, lang, load]);

  // 3 second countdown so SOS cannot be triggered by accident
  useEffect(() => {
    if (count === null) return undefined;
    if (count === 0) { setCount(null); fire(); return undefined; }
    const t = setTimeout(() => setCount(count - 1), 1000);
    return () => clearTimeout(t);
  }, [count, fire]);

  return (
    <Page title="Emergency SOS" subtitle="Alerts your trusted contacts. Location is shared only if you allow it.">
      <Card className="text-center space-y-4">
        <label className="flex items-center justify-center gap-3 text-lg">
          <input type="checkbox" className="!w-6 !h-6" checked={shareLoc} onChange={(e) => setShareLoc(e.target.checked)} />
          Share my location with contacts
        </label>
        {count === null ? (
          <button onClick={() => setCount(3)} className="w-full min-h-[140px] rounded-3xl bg-danger text-white text-5xl font-extrabold">🚨 SOS</button>
        ) : (
          <div className="space-y-3">
            <p className="text-6xl font-extrabold text-danger" aria-live="assertive">Sending in {count}...</p>
            <Btn variant="ghost" onClick={() => setCount(null)}>Cancel</Btn>
          </div>
        )}
        <ErrorNote msg={err} />
      </Card>

      {last && (
        <Card className="space-y-2 border-danger">
          <p className="font-bold text-danger text-xl">SIMULATED — no real SMS was sent</p>
          <p className="text-muted">Connect an SMS service (Twilio, MSG91, ...) in <code>server/src/routes/sos.js</code> to send real messages.</p>
          <p className="text-lg">{last.message}</p>
          <p>Would be sent to: {last.recipients.length ? last.recipients.map((r) => `${r.name} (${r.phone})`).join(', ') : 'nobody — add trusted contacts below'}</p>
        </Card>
      )}

      <Card className="space-y-4">
        <h2 className="text-xl font-bold">Trusted contacts (max 5)</h2>
        {contacts.map((c) => (
          <div key={c._id} className="flex items-center justify-between gap-3 border-b border-line pb-2">
            <p className="text-lg"><b>{c.name}</b> {c.relation && `(${c.relation})`} — {c.phone}</p>
            <Btn variant="ghost" onClick={() => removeContact(c._id)} aria-label={`Remove ${c.name}`}>Remove</Btn>
          </div>
        ))}
        <form onSubmit={addContact} className="grid sm:grid-cols-4 gap-3">
          <input required placeholder="Name" aria-label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input required placeholder="Phone" aria-label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input placeholder="Relation" aria-label="Relation" value={form.relation} onChange={(e) => setForm({ ...form, relation: e.target.value })} />
          <Btn type="submit">Add</Btn>
        </form>
      </Card>

      {history.length > 0 && (
        <Card>
          <h2 className="text-xl font-bold mb-2">Recent SOS records</h2>
          <ul className="space-y-1 text-muted">
            {history.slice(0, 5).map((h) => <li key={h._id}>{new Date(h.createdAt).toLocaleString()} — {h.status}</li>)}
          </ul>
        </Card>
      )}
    </Page>
  );
}

export default function SOS() {
  return <Inner />;
}
