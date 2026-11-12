import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatCompactINR, formatDay, formatINR, LEVEL_LABEL } from '../format.js';
import { EmptyState, Spinner, StatCard } from '../components/common.jsx';

const LEVELS = ['low', 'medium', 'high', 'critical'];

function TimelineChart({ points }) {
  const max = Math.max(1, ...points.map((p) => p.transactions));
  const width = 640;
  const height = 180;
  const step = width / Math.max(1, points.length - 1);
  const x = (i) => i * step;
  const y = (v) => height - (v / max) * (height - 16) - 8;

  const line = points.map((p, i) => `${x(i)},${y(p.transactions)}`).join(' ');
  const flagLine = points.map((p, i) => `${x(i)},${y(p.flagged)}`).join(' ');

  return (
    <div className="timeline">
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Transactions and flagged transactions over the last 14 days">
        <polyline className="line-volume" points={line} />
        <polyline className="line-flag" points={flagLine} />
        {points.map((p, i) => (
          <circle key={p.date} cx={x(i)} cy={y(p.flagged)} r="3.5" className="dot-flag">
            <title>{`${formatDay(p.date)}: ${p.transactions} transactions, ${p.flagged} flagged`}</title>
          </circle>
        ))}
      </svg>
      <div className="timeline-axis">
        <span>{formatDay(points[0].date)}</span>
        <span>{formatDay(points[points.length - 1].date)}</span>
      </div>
      <div className="legend">
        <span><i className="swatch swatch-volume" /> Transactions</span>
        <span><i className="swatch swatch-flag" /> Flagged</span>
      </div>
    </div>
  );
}

export default function Dashboard({ userId, customerName }) {
  const [summary, setSummary] = useState(null);
  const [briefing, setBriefing] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    Promise.all([api.summary(userId), api.briefing(userId)])
      .then(([s, b]) => {
        if (cancelled) return;
        setSummary(s);
        setBriefing(b);
      })
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (loading) return <div className="page-center"><Spinner /></div>;
  if (error) return <EmptyState title="Could not load the dashboard">{error}</EmptyState>;

  const t = summary.totals;
  if (t.transactions === 0) {
    return (
      <EmptyState title="No transactions yet">
        Load the demo data from the top bar, or score a transaction in the Simulator.
      </EmptyState>
    );
  }

  const maxLevel = Math.max(1, ...LEVELS.map((l) => summary.byLevel[l]));
  const maxSignal = Math.max(1, ...summary.topSignals.map((s) => s.count));

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Risk overview</p>
          <h1>{customerName}</h1>
          <p className="muted">Every transaction is scored against this customer's own spending history.</p>
        </div>
      </header>

      <section className="stats">
        <StatCard label="Transactions" value={t.transactions.toLocaleString('en-IN')} hint={`${formatCompactINR(t.volume)} total volume`} />
        <StatCard
          label="Flagged"
          value={t.flagged.toLocaleString('en-IN')}
          hint={`${t.flaggedRate}% of all transactions`}
          tone="warn"
        />
        <StatCard label="Awaiting review" value={t.pendingReview} hint="Analyst queue" tone={t.pendingReview ? 'danger' : 'neutral'} />
        <StatCard
          label="Flag precision"
          value={t.precision === null ? '–' : `${t.precision}%`}
          hint={t.precision === null ? 'Review flags to measure' : `${t.confirmedFraud} confirmed fraud, ${t.legitimate} legitimate`}
          tone="ok"
        />
      </section>

      <section className="grid-2">
        <div className="card briefing">
          <div className="card-head">
            <h2>AI risk briefing</h2>
            <span className={`source-tag source-${briefing.source}`}>
              {briefing.source === 'llm' ? 'Written by AI' : 'Rule-based summary'}
            </span>
          </div>
          <div className="briefing-body">
            {briefing.text.split('\n').map((line, i) => (
              <p key={i}>{line.replace(/^-\s*/, '')}</p>
            ))}
          </div>
          <p className="fine">Generated {new Date(briefing.generatedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Risk distribution</h2>
          </div>
          <ul className="bars">
            {LEVELS.map((level) => (
              <li key={level}>
                <span className="bar-label">{LEVEL_LABEL[level]}</span>
                <div className="bar-track">
                  <div className={`bar-fill fill-${level}`} style={{ width: `${(summary.byLevel[level] / maxLevel) * 100}%` }} />
                </div>
                <span className="bar-value">{summary.byLevel[level]}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>Last 14 days</h2>
          </div>
          <TimelineChart points={summary.timeline} />
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Most common fraud signals</h2>
          </div>
          {summary.topSignals.length === 0 ? (
            <p className="muted">No signals recorded yet.</p>
          ) : (
            <ul className="bars">
              {summary.topSignals.map((s) => (
                <li key={s.code}>
                  <span className="bar-label wide">{s.label}</span>
                  <div className="bar-track">
                    <div className="bar-fill fill-signal" style={{ width: `${(s.count / maxSignal) * 100}%` }} />
                  </div>
                  <span className="bar-value">{s.count}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="fine">Each signal is an explainable rule, so every flag can be justified to an auditor.</p>
        </div>
      </section>

      <section className="card quiet">
        <h2>Amount at risk</h2>
        <p>
          <strong>{formatINR(t.flaggedVolume)}</strong> across flagged transactions.{' '}
          <strong>{formatINR(t.confirmedVolume ?? 0)}</strong> confirmed as fraud after review.
        </p>
      </section>
    </div>
  );
}
