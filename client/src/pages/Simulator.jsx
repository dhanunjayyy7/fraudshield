import { useState } from 'react';
import { Zap, RotateCcw, Sparkles, ArrowRight } from 'lucide-react';
import { api } from '../api.js';
import { CATEGORY_LABEL, formatINR } from '../format.js';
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
    hint: 'Normal amount at a regular store. Should clear without any flag.',
    values: { merchant: 'BigBasket', category: 'groceries', amount: 640, channel: 'online', city: 'Hyderabad', country: 'IN', when: 'now' },
  },
  {
    id: 'crypto',
    name: '3 AM crypto purchase',
    hint: 'Middle of the night plus a high-risk category.',
    values: { merchant: 'CoinSwitch', category: 'crypto', amount: 45000, channel: 'online', city: 'Hyderabad', country: 'IN', when: 'night' },
  },
  {
    id: 'abroad',
    name: 'Card used abroad',
    hint: 'Dubai purchase minutes after domestic activity.',
    values: { merchant: 'Duty Free Dubai', category: 'shopping', amount: 18500, channel: 'pos', city: 'Dubai', country: 'AE', when: 'now' },
  },
  {
    id: 'wire',
    name: 'Round-figure wire',
    hint: 'Large round wire transfer (₹90,000) to a new recipient.',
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

export default function Simulator({ customers = [], onNavigate, aiConfig }) {
  const defaultUser = customers[0]?.id || 'CUST-1001';

  const [form, setForm] = useState({
    userId: defaultUser,
    merchant: '',
    category: 'shopping',
    amount: '',
    channel: 'online',
    city: '',
    country: 'IN',
    timestamp: '',
  });
  const [activeScenarioId, setActiveScenarioId] = useState(null);
  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedCustomer = customers.find((c) => c.id === form.userId) || customers[0];

  const update = (key) => (e) => {
    setActiveScenarioId(null);
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const applyScenario = (s) => {
    const { when, ...values } = s.values;
    setActiveScenarioId(s.id);
    setForm((prev) => ({
      ...prev,
      ...values,
      amount: String(values.amount),
      city: values.city || selectedCustomer?.homeCity || 'Hyderabad',
      timestamp: when === 'night' ? nightTimestamp() : '',
    }));
    setErrors({});
    setSubmitError('');
    setResult(null);
  };

  const resetForm = () => {
    setForm({
      userId: defaultUser,
      merchant: '',
      category: 'shopping',
      amount: '',
      channel: 'online',
      city: '',
      country: 'IN',
      timestamp: '',
    });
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
        userId: form.userId,
        merchant: form.merchant,
        category: form.category,
        amount: Number(form.amount),
        channel: form.channel,
        city: form.city || selectedCustomer?.homeCity || '',
        country: form.country || 'IN',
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

  const aiLabel = result?.transaction?.explanationSource === 'llm'
    ? (aiConfig?.provider === 'anthropic'
        ? `Claude (${aiConfig.model})`
        : aiConfig?.provider === 'gemini'
        ? `Gemini (${aiConfig.model})`
        : `AI (${aiConfig?.model || 'LLM'})`)
    : 'Rule-based';

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Transaction Simulator</h1>
          <p className="page-subtitle">
            Score test transactions against a selected customer's historical 90-day baseline to see how the engine evaluates them.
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
              {activeScenarioId === s.id && <span className="scenario-badge">Selected</span>}
            </div>
            <span>{s.hint}</span>
          </button>
        ))}
      </section>

      <div className="sim-layout">
        {/* Form Card */}
        <form className="card form" onSubmit={submit} noValidate>
          <div className="card-head">
            <h2>Transaction Details</h2>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={resetForm}
              title="Clear all fields"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>

          <div className="form-grid">
            {/* Customer Picker */}
            <label className="field full">
              <span>Customer Account</span>
              <select value={form.userId} onChange={update('userId')}>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.profile} ({c.homeCity})
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Merchant Name</span>
              <input
                value={form.merchant}
                onChange={update('merchant')}
                placeholder="e.g. Swiggy, Apple Store"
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
                placeholder="e.g. 1500"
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
              <span>Payment Channel</span>
              <select value={form.channel} onChange={update('channel')}>
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>{c.toUpperCase()}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>City</span>
              <input
                value={form.city}
                onChange={update('city')}
                placeholder={`e.g. ${selectedCustomer?.homeCity || 'Hyderabad'}`}
                maxLength={60}
              />
            </label>

            <label className="field">
              <span>Country Code</span>
              <input
                value={form.country}
                onChange={update('country')}
                placeholder="IN"
                maxLength={2}
              />
              {errors.country && <em className="form-error">{errors.country}</em>}
            </label>

            <label className="field full">
              <span>Date and Time (leave empty for current time)</span>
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
              <Zap size={15} />
              {busy ? 'Evaluating…' : 'Score Transaction'}
            </button>
            <span className="fine">Saved to activity feed upon evaluation.</span>
          </div>
        </form>

        {/* Live Evaluation Result Card */}
        <aside className="card result" aria-live="polite">
          {!result ? (
            <div className="result-empty">
              <strong>Ready to Score</strong>
              <p className="muted">
                Choose a scenario above or enter transaction details to evaluate risk against {selectedCustomer?.name || 'the customer'}'s 90-day baseline.
              </p>
            </div>
          ) : (
            <div className="result-content">
              <div className="result-top">
                <ScoreRing score={result.risk.score} level={result.risk.level} />
                <div className="result-status-block">
                  <p className="eyebrow">Result</p>
                  <h2 className={`decision decision-${result.risk.level}`}>
                    {result.risk.flagged ? 'Flagged for Review' : 'Approved'}
                  </h2>
                  <div className="result-badges-row">
                    <RiskBadge level={result.risk.level} />
                    <span className="result-amount-tag">{formatINR(result.transaction.amount)}</span>
                  </div>
                  {result.risk.mlAnomalyScore !== undefined && (
                    <div style={{ marginTop: '6px' }}>
                      <span className="meta-pill">ML Anomaly Score: {result.risk.mlAnomalyScore}/100</span>
                    </div>
                  )}
                </div>
              </div>

              <h3>Triggered Signals ({result.risk.reasons.length})</h3>
              {result.risk.reasons.length === 0 ? (
                <p className="muted small">
                  No risk signals fired. Transaction matches typical spending habits.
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
                      <Sparkles size={16} className="text-brand" aria-hidden="true" />
                      <strong>Analyst Note</strong>
                    </div>
                    <span className={`source-tag source-${result.transaction.explanationSource || 'rules'}`}>
                      {aiLabel}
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
                  View in Activity Feed <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
