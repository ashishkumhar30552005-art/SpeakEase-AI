import { useApp } from '../context/AppContext.jsx';
import { Card, LangToggle, Page } from '../components/ui.jsx';

function Row({ label, hint, children }) {
  return (
    <div className="py-4 border-b border-line last:border-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-bold text-lg">{label}</p>{hint && <p className="text-muted text-sm">{hint}</p>}</div>
        <div className="w-full sm:w-72">{children}</div>
      </div>
    </div>
  );
}

const Toggle = ({ value, onChange, label }) => (
  <button
    role="switch" aria-checked={value} aria-label={label} onClick={() => onChange(!value)}
    className={`px-5 py-3 rounded-xl font-bold min-w-[110px] ${value ? 'bg-accent text-accent-fg' : 'border-2 border-line bg-card'}`}
  >
    {value ? 'ON' : 'OFF'}
  </button>
);

export default function Settings() {
  const { settings: s, updateSettings: set } = useApp();
  return (
    <Page title="Accessibility settings" subtitle="Saved on this device, and on your account when logged in.">
      <Card>
        <Row label="Text size" hint={`${Math.round(s.fontScale * 100)}%`}>
          <input type="range" min="0.9" max="1.6" step="0.1" value={s.fontScale} onChange={(e) => set({ fontScale: +e.target.value })} aria-label="Text size" />
        </Row>
        <Row label="High contrast"><Toggle label="High contrast" value={s.highContrast} onChange={(v) => set({ highContrast: v })} /></Row>
        <Row label="Language"><LangToggle /></Row>
        <Row label="Vibration alerts" hint="Phones only"><Toggle label="Vibration" value={s.vibration} onChange={(v) => set({ vibration: v })} /></Row>
        <Row label="Low-bandwidth call mode" hint="Small low-frame-rate video for weak networks"><Toggle label="Low bandwidth" value={s.lowBandwidth} onChange={(v) => set({ lowBandwidth: v })} /></Row>
        <Row label="Sound alert sensitivity" hint={`${Math.round(s.soundSensitivity * 100)}% (higher = more alerts, more false alarms)`}>
          <input type="range" min="0" max="1" step="0.05" value={s.soundSensitivity} onChange={(e) => set({ soundSensitivity: +e.target.value })} aria-label="Sound sensitivity" />
        </Row>
        <Row label="Sound alert cooldown" hint={`${s.soundCooldown} seconds between repeated alerts of the same sound`}>
          <input type="range" min="1" max="30" step="1" value={s.soundCooldown} onChange={(e) => set({ soundCooldown: +e.target.value })} aria-label="Sound cooldown" />
        </Row>
      </Card>
    </Page>
  );
}
