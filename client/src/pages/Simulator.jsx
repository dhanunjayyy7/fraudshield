import { useState } from 'react';
import { api } from '../api.js';
import { CATEGORY_LABEL, LEVEL_LABEL, formatINR } from '../format.js';
import { RiskBadge, ScoreRing } from '../components/common.jsx';

const CATEGORIES = [
  'groceries', 'dining', 'travel', 'shopping', 'utilities', 'entertainment', 'fuel', 'healthcare',
  'transfer', 'crypto', 'gambling', 'wire_transfer', 'cash_advance', 'other',
];
const CHANNELS = ['pos', 'online', 'atm', 'upi', 'transfer'];

const SCENARIOS = [
  {
    id: 'grocery',
    name: 'Everyday grocery run',
    hint: 'Routine amount & domestic vendor. Should clear baseline without flags.',
    values: { merchant: 'BigBasket', category: 'groceries', amount: 640, channel: 'online', city: 'Hyderabad', country: 'IN', when: 'now' },
  },
  {
    id: 'crypto',
    name: '3 AM crypto purchase',
    hint: 'Critical hour (02:40 IST) combined with inherently risky crypto category.',
    values: { merchant: 'CoinSwitch', category: 'crypto', amount: 45000, channel: 'online', city: 'Hyderabad', country: 'IN', when: 'night' },
  },
  {
    id: 'abroad',
    name: 'Card used abroad',
    hint: 'Impossible cross-border swipe (Dubai) shortly after domestic activity.',
    values: { merchant: 'Duty Free Dubai', category: 'shopping', amount: 18500, channel: 'pos', city: 'Dubai', country: 'AE', when: 'now' },
  },
  {
    id: 'wire',
    name: 'Round-figure wire',
    hint: 'High-value round wire (₹90,000) to an unverified beneficiary (mule vector).',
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

const INITIAL_FORM = {
  merchant: '',
  category: 'shopping',
  amount: '',
  channel: 'online',
  city: '',
  country: 'IN',
  timestamp: '',
};

export default function Simulator({ userId, customerName, onNavigate, aiConfig }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [activeScenarioId, setActiveScenarioId] = useState(null);
  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (key) => (e) => {
    setActiveScenarioId(null);
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const applyScenario = (s) => {
    const { when, ...values } = s.values;
    setActiveScenarioId(s.id);
    setForm({
      ...values,
      amount: String(values.amount),
      timestamp: when === 'night' ? nightTimestamp() : '',
    });
    setErrors({});
    setSubmitError('');
    setResult(null);
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setActiveScenarioId(null);
    setResult(null);
    setErrors({});
    setSubmitError('');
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
          <p className="eyebrow">Real-Time Threat Simulation</p>
          <h1>Interactive Transaction Scoring</h1>
          <p className="muted">
            Test arbitrary transaction vectors against <strong>{customerName}</strong>'s 90-day baseline to observe real-time risk classification and signal decomposition.
          </p>
        </div>
      </header>

      {/* Preset Scenario Cards */}
      <section className="scenarios" aria-label="Demo scenarios">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`scenario ${activeScenarioId === s.id ? 'scenario-active' : ''}`}
            onClick={() => applyScenario(s)}
          >
            <div className="scenario-title-row">
              <strong>{s.name}</strong>
              {activeScenarioId === s.id && <span className="scenario-badge">Active</span>}
            </div>
            <span>{s.hint}</span>
          </button>
        ))}
      </section>

      <div className="sim-layout">
        {/* Form Card */}
        <form className="card form" onSubmit={submit} noValidate>
          <div className="card-head">
            <h2>Transaction Parameters</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={resetForm}
              title="Reset fields to empty"
            >
              Reset Form
            </button>
          </div>

          <div className="form-grid">
            <label className="field">
              <span>Merchant Name</span>
              <input
                value={form.merchant}
                onChange={update('merchant')}
                placeholder="e.g. Swiggy, Apple Store, CoinDCX"
                maxLength={80}
                required
              />
              {errors.merchant && <em className="form-error">{errors.merchant}</em>}
            </label>

            <label className="field">
              <span>Amount (INR ₹)</span>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={update('amount')}
                placeholder="e.g. 5000"
                required
              />
              {errors.amount && <em className="form-error">{errors.amount}</em>}
            </label>

            <label className="field">
              <span>Category</span>
              <select value={form.category} onChange={update('category')}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CATEGORY_LABEL(c)}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Channel</span>
              <select value={form.channel} onChange={update('channel')}>
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>{c.toUpperCase()}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Terminal City</span>
              <input
                value={form.city}
                onChange={update('city')}
                placeholder="e.g. Hyderabad, Mumbai, Dubai"
                maxLength={60}
              />
            </label>

            <label className="field">
              <span>Country Code (ISO 2-letter)</span>
              <input
                value={form.country}
                onChange={update('country')}
                placeholder="IN"
                maxLength={2}
              />
              {errors.country && <em className="form-error">{errors.country}</em>}
            </label>

            <label className="field full">
              <span>Transaction Timestamp (Optional: leave blank for Current Time)</span>
              <input
                type="datetime-local"
                value={form.timestamp}
                onChange={update('timestamp')}
              />
            </label>
          </div>

          {submitError && <p className="form-error">{submitError}</p>}

          <div className="button-row">
            <button
              className="btn btn-primary"
              type="submit"
              disabled={busy || !form.merchant || !form.amount}
            >
              {busy ? 'Scoring Vector…' : '⚡ Score Transaction Live'}
            </button>
            <span className="fine">Evaluated against customer's prior 90-day history.</span>
          </div>
        </form>

        {/* Live Evaluation Result Card */}
        <aside className="card result" aria-live="polite">
          {!result ? (
            <div className="result-empty">
              <span className="result-empty-icon" aria-hidden="true">🎯</span>
              <strong>Awaiting Simulation Payload</strong>
              <p className="muted">
                Choose a preset scenario above or manually fill parameters to see the 0–100 risk score, contributing signals, and AI analyst briefing.
              </p>
            </div>
          ) : (
            <div className="result-content">
              <div className="result-top">
                <ScoreRing score={result.risk.score} level={result.risk.level} />
                <div className="result-status-block">
                  <p className="eyebrow">Engine Classification</p>
                  <h2 className={`decision decision-${result.risk.level}`}>
                    {result.risk.flagged ? 'Held for Review' : 'Auto-Approved'}
                  </h2>
                  <div className="result-badges-row">
                    <RiskBadge level={result.risk.level} />
                    <span className="result-amount-tag">{formatINR(result.transaction.amount)}</span>
                    {result.risk.mlAnomalyScore !== undefined && (
                      <span className="meta-pill"><strong>ML Anomaly:</strong> {result.risk.mlAnomalyScore}/100</span>
                    )}
                  </div>
                  <p className="result-verdict-note">
                    {result.risk.flagged
                      ? 'Score exceeded threshold (≥40). Dispatched to analyst triage queue.'
                      : 'Score within acceptable tolerance. Frictionless settlement permitted.'}
                  </p>
                </div>
              </div>

              <h3>Signal Breakdown ({result.risk.reasons.length})</h3>
              {result.risk.reasons.length === 0 ? (
                <p className="muted small">
                  No anomaly flags triggered. Transaction aligns with historical spending distribution.
                </p>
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
                    <div className="explain-title-row">
                      <span className="sparkle-icon" aria-hidden="true">✨</span>
                      <strong>AI Cognitive Analyst Note</strong>
                    </div>
                    <span className={`source-tag source-${result.transaction.explanationSource || 'rules'}`}>
                      {result.transaction.explanationSource === 'llm'
                        ? (aiConfig?.provider === 'anthropic'
                            ? `Claude (${aiConfig.model})`
                            : aiConfig?.provider === 'gemini'
                            ? `Gemini (${aiConfig.model})`
                            : `LLM (${aiConfig?.model || 'AI'})`)
                        : 'Rule Heuristics'}
                    </span>
                  </div>
                  <p className="explain-text">{result.transaction.aiExplanation}</p>
                </div>
              )}

              <div className="result-footer-actions">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onNavigate && onNavigate('transactions', {})}
                >
                  Inspect in Activity Feed →
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
