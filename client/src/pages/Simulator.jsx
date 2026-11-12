import { useState } from 'react';
import { api } from '../api.js';
import { CATEGORY_LABEL, LEVEL_LABEL } from '../format.js';
import { RiskBadge, ScoreRing } from '../components/common.jsx';

const CATEGORIES = [
  'groceries', 'dining', 'travel', 'shopping', 'utilities', 'entertainment', 'fuel', 'healthcare',
  'transfer', 'crypto', 'gambling', 'wire_transfer', 'cash_advance', 'other',
];
const CHANNELS = ['pos', 'online', 'atm', 'upi', 'transfer'];

// Scenarios that show the engine's signals at work. Each one fills the form in a single click.
const SCENARIOS = [
  {
    name: 'Everyday grocery run',
    hint: 'Looks normal. Expect no flag.',
    values: { merchant: 'BigBasket', category: 'groceries', amount: 640, channel: 'online', city: 'Hyderabad', country: 'IN', when: 'now' },
  },
  {
    name: '3 AM crypto purchase',
    hint: 'Unusual hour plus a high-risk category.',
    values: { merchant: 'CoinSwitch', category: 'crypto', amount: 45000, channel: 'online', city: 'Hyderabad', country: 'IN', when: 'night' },
  },
  {
    name: 'Card used abroad',
    hint: 'Foreign merchant in another country, a large amount.',
    values: { merchant: 'Duty Free Dubai', category: 'shopping', amount: 18500, channel: 'pos', city: 'Dubai', country: 'AE', when: 'now' },
  },
  {
    name: 'Round-figure wire',
    hint: 'Large round transfer to a new payee.',
    values: { merchant: 'Unverified Payee', category: 'wire_transfer', amount: 90000, channel: 'transfer', city: 'Hyderabad', country: 'IN', when: 'now' },
  },
];

const toLocalInput = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const nightTimestamp = () => {
  const d = new Date();
  d.setHours(2, 40, 0, 0);
  if (d > new Date()) d.setDate(d.getDate() - 1);
  return toLocalInput(d);
};

export default function Simulator({ userId, customerName }) {
  const [form, setForm] = useState(() => ({
    merchant: '', category: 'shopping', amount: '', channel: 'online', city: '', country: 'IN', timestamp: '',
  }));
  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const applyScenario = (s) => {
    const { when, ...values } = s.values;
    setForm((f) => ({
      ...f,
      ...values,
      amount: String(values.amount),
      timestamp: when === 'night' ? nightTimestamp() : '',
    }));
    setErrors({});
    setSubmitError('');
    setResult(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setSubmitError('');
    try {
      const body = {
        userId,
        merchant: form.merchant,
        category: form.category,
        amount: Number(form.amount),
        channel: form.channel,
        city: form.city,
        country: form.country,
      };
      if (form.timestamp) body.timestamp = new Date(form.timestamp).toISOString();
      const data = await api.scoreTransaction(body);
      setResult(data);
    } catch (err) {
      setSubmitError(err.message);
      setResult(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Simulator</p>
          <h1>Score a transaction live</h1>
          <p className="muted">
            Submit a transaction for {customerName}. The engine scores it against that customer's last 90 days of activity.
          </p>
        </div>
      </header>

      <section className="scenarios" aria-label="Demo scenarios">
        {SCENARIOS.map((s) => (
          <button key={s.name} type="button" className="scenario" onClick={() => applyScenario(s)}>
            <strong>{s.name}</strong>
            <span>{s.hint}</span>
          </button>
        ))}
      </section>

      <div className="sim-layout">
        <form className="card form" onSubmit={submit} noValidate>
          <div className="form-grid">
            <label className="field">
              <span>Merchant</span>
              <input value={form.merchant} onChange={update('merchant')} placeholder="e.g. Swiggy" maxLength={80} required />
              {errors.merchant && <em className="form-error">{errors.merchant}</em>}
            </label>
            <label className="field">
              <span>Amount (₹)</span>
              <input type="number" min="0.01" step="0.01" value={form.amount} onChange={update('amount')} placeholder="0" required />
              {errors.amount && <em className="form-error">{errors.amount}</em>}
            </label>
            <label className="field">
              <span>Category</span>
              <select value={form.category} onChange={update('category')}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL(c)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Channel</span>
              <select value={form.channel} onChange={update('channel')}>
                {CHANNELS.map((c) => <option key={c} value={c}>{c.toUpperCase()}</option>)}
              </select>
            </label>
            <label className="field">
              <span>City</span>
              <input value={form.city} onChange={update('city')} placeholder="e.g. Hyderabad" maxLength={60} />
            </label>
            <label className="field">
              <span>Country code</span>
              <input value={form.country} onChange={update('country')} placeholder="IN" maxLength={2} />
              {errors.country && <em className="form-error">{errors.country}</em>}
            </label>
            <label className="field full">
              <span>Date and time (leave empty for now)</span>
              <input type="datetime-local" value={form.timestamp} onChange={update('timestamp')} />
            </label>
          </div>
          {submitError && <p className="form-error">{submitError}</p>}
          <div className="button-row">
            <button className="btn btn-primary" type="submit" disabled={busy || !form.merchant || !form.amount}>
              {busy ? 'Scoring…' : 'Score transaction'}
            </button>
            <span className="fine">Changes are saved to the transaction feed.</span>
          </div>
        </form>

        <aside className="card result" aria-live="polite">
          {!result && (
            <div className="result-empty">
              <p>Your result appears here.</p>
              <p className="muted">Try a scenario on the left, or enter your own transaction.</p>
            </div>
          )}
          {result && (
            <>
              <div className="result-top">
                <ScoreRing score={result.risk.score} level={result.risk.level} />
                <div>
                  <p className="eyebrow">Decision</p>
                  <h2 className={`decision decision-${result.risk.level}`}>
                    {result.risk.flagged ? 'Sent to review' : 'Approved'}
                  </h2>
                  <RiskBadge level={result.risk.level} />
                  <p className="muted small">{LEVEL_LABEL[result.risk.level]} risk</p>
                </div>
              </div>

              <h3>Why</h3>
              {result.risk.reasons.length === 0 ? (
                <p className="muted">No fraud signals fired. This looks like normal activity for this customer.</p>
              ) : (
                <ul className="reasons-list">
                  {result.risk.reasons.map((r) => (
                    <li key={r.code}>
                      <span className="reason-points">+{r.points}</span>
                      <div>
                        <span className="reason-label">{r.label}</span>
                        <span className="reason-detail">{r.detail}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {result.transaction.aiExplanation && (
                <div className="explain">
                  <div className="explain-head">
                    <strong>AI analyst note</strong>
                    <span className={`source-tag source-${result.transaction.explanationSource}`}>
                      {result.transaction.explanationSource === 'llm' ? 'Written by AI' : 'Rule-based'}
                    </span>
                  </div>
                  <p>{result.transaction.aiExplanation}</p>
                </div>
              )}
              <p className="fine">Saved to the transaction feed. You can review it from there.</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
