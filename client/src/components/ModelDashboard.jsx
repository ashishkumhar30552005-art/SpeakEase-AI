import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';

const ML_URL = 'http://localhost:8000/gesture/metrics';
const METRICS = [
  ['accuracy', 'Accuracy', '#c6f432'],
  ['precision', 'Precision', '#a78bfa'],
  ['recall', 'Recall', '#7c3aed'],
  ['f1', 'F1 score', '#38bdf8']
];
const SERIES = [['precision', 'Precision', '#a78bfa'], ['recall', 'Recall', '#7c3aed'], ['f1-score', 'F1', '#38bdf8']];

const pct = (v) => (Number.isFinite(v) ? `${(v * 100).toFixed(1)}%` : '--');
const box = { background: '#1a1a1e', borderRadius: 20, padding: 20 };
const muted = { color: '#a1a1aa' };

// try the app server first, then the ML server directly
async function loadMetrics() {
  try {
    const d = await api.get('/gesture/metrics');
    if (d?.scores) return d;
  } catch { /* try the ML server below */ }
  const res = await fetch(ML_URL);
  if (!res.ok) throw new Error('Metrics not available');
  const d = await res.json();
  if (!d?.scores) throw new Error('Model is not trained yet');
  return d;
}

function Legend() {
  return (
    <div className="flex gap-4 text-sm" style={muted}>
      {SERIES.map(([key, label, color]) => (
        <span key={key} className="flex items-center gap-1.5">
          <span style={{ width: 12, height: 12, borderRadius: 3, background: color }} />{label}
        </span>
      ))}
    </div>
  );
}

export default function ModelDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [model, setModel] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      const d = await loadMetrics();
      setData(d);
      setModel(d.best_model);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { refresh(); }, []);

  const wrap = { background: '#050507', color: '#fff', borderRadius: 28, padding: 20 };

  if (!data) {
    return (
      <section style={wrap}>
        <p>{error ? `Metrics load nahi hue: ${error}` : 'Loading model metrics...'}</p>
        {error && <button onClick={refresh} className="mt-3 px-4 py-2 rounded-full font-semibold" style={{ background: '#fff', color: '#000' }}>Retry</button>}
      </section>
    );
  }

  const score = data.scores[model] || data.scores[data.best_model];
  const labels = data.labels;
  const isBest = model === data.best_model; // report and matrix belong to the best model

  return (
    <section style={wrap} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold" style={{ color: '#fff' }}>Model performance</h2>
          <p className="text-sm" style={muted}>
            Best model: {data.best_model} · Train samples: {data.n_train} · Test samples: {data.n_test}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.keys(data.scores).map((m) => (
            <button key={m} onClick={() => setModel(m)} aria-pressed={model === m} className="px-4 py-2 rounded-full text-sm font-semibold"
              style={{ background: model === m ? '#fff' : '#1a1a1e', color: model === m ? '#000' : '#a1a1aa' }}>{m}</button>
          ))}
          <button onClick={refresh} disabled={busy} className="px-4 py-2 rounded-full text-sm font-semibold disabled:opacity-50"
            style={{ background: '#c6f432', color: '#000' }}>{busy ? 'Loading...' : '↻ Refresh'}</button>
        </div>
      </div>

      {error && <p style={{ color: '#fca5a5' }}>Refresh nahi hua: {error}</p>}

      {/* 4 score cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {METRICS.map(([key, label, color]) => (
          <div key={key} style={box}>
            <p className="text-sm" style={muted}>{label}</p>
            <p className="text-3xl sm:text-4xl font-bold mt-1">{pct(score[key])}</p>
            <div className="mt-4" style={{ height: 8, borderRadius: 99, background: '#2e2e35' }}>
              <div style={{ height: 8, borderRadius: 99, width: `${(score[key] || 0) * 100}%`, background: color }} />
            </div>
          </div>
        ))}
      </div>

      {!isBest && (
        <p className="text-sm" style={muted}>Neeche ke graphs sirf {data.best_model} ke hain.</p>
      )}

      {/* per gesture bar graph */}
      <div style={box}>
        <div className="flex flex-wrap justify-between gap-3 mb-4">
          <h3 className="text-lg font-semibold" style={{ color: '#fff' }}>Har gesture ka score ({data.best_model})</h3>
          <Legend />
        </div>
        <div className="overflow-x-auto">
          <div className="flex items-end gap-3" style={{ minWidth: labels.length * 64 }}>
            {labels.map((l) => {
              const r = data.report[l] || {};
              return (
                <div key={l} className="flex-1 text-center">
                  <div className="flex items-end justify-center gap-1" style={{ height: 180, borderBottom: '1px solid #3f3f46' }}>
                    {SERIES.map(([key, name, color]) => (
                      <div key={key} title={`${l} ${name}: ${pct(r[key])}`}
                        style={{ width: 12, height: `${(r[key] || 0) * 100}%`, background: color, borderRadius: '6px 6px 0 0' }} />
                    ))}
                  </div>
                  <p className="text-xs font-semibold mt-2">{l}</p>
                  <p className="text-xs" style={muted}>{r.support ?? 0} test</p>
                </div>
              );
            })}
          </div>
        </div>
        <p className="text-xs mt-3" style={muted}>Y-axis 0% se 100% tak hai.</p>
      </div>

      {/* confusion matrix heatmap */}
      <div style={box}>
        <h3 className="text-lg font-semibold" style={{ color: '#fff' }}>Confusion matrix ({data.best_model})</h3>
        <p className="text-sm mb-3" style={muted}>Row = gesture, Column = model </p>
        <div className="overflow-x-auto">
          <table style={{ borderCollapse: 'separate', borderSpacing: 4, width: '100%', minWidth: 520 }}>
            <thead>
              <tr>
                <th />
                {labels.map((l) => <th key={l} className="text-xs font-medium p-1" style={muted}>{l}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.confusion_matrix.map((row, i) => {
                const total = row.reduce((a, b) => a + b, 0) || 1;
                return (
                  <tr key={labels[i]}>
                    <th className="text-xs font-medium text-right pr-2" style={muted}>{labels[i]}</th>
                    {row.map((v, j) => (
                      <td key={labels[j]} title={`Asli: ${labels[i]}, Model: ${labels[j]}, Count: ${v}`} className="text-center text-sm font-semibold"
                        style={{ height: 36, borderRadius: 8, background: v ? `rgba(124, 58, 237, ${0.35 + 0.65 * (v / total)})` : '#26213a' }}>
                        {v}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {data.note && <p className="text-sm" style={{ color: '#fde68a' }}>⚠ {data.note}</p>}
    </section>
  );
}