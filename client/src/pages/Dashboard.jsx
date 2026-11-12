import { useEffect, useState, useId } from 'react';
import { CreditCard, AlertTriangle, Clock, Target, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../api.js';
import { formatCompactINR, formatDay, formatINR, LEVEL_LABEL } from '../format.js';
import { EmptyState, SkeletonDashboard, StatCard } from '../components/common.jsx';

const LEVELS = ['low', 'medium', 'high', 'critical'];

function TimelineChart({ points }) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const chartId = useId();

  if (!points || points.length === 0) {
    return <p className="muted">No transaction data available for the last 14 days.</p>;
  }

  const maxVal = Math.max(1, ...points.map((p) => p.transactions));
  const yCeil = Math.ceil(maxVal * 1.15);
  const width = 800;
  const height = 220;
  const padBottom = 26;
  const padTop = 18;
  const plotHeight = height - padBottom - padTop;
  const step = width / Math.max(1, points.length - 1);

  const x = (i) => i * step;
  const y = (v) => height - padBottom - (v / yCeil) * plotHeight;

  const volCoords = points.map((p, i) => [x(i), y(p.transactions)]);
  const flagCoords = points.map((p, i) => [x(i), y(p.flagged)]);

  const lineVolStr = volCoords.map(([cx, cy]) => `${cx},${cy}`).join(' ');
  const areaVolStr = `${x(0)},${height - padBottom} ${lineVolStr} ${x(points.length - 1)},${height - padBottom}`;

  const lineFlagStr = flagCoords.map(([cx, cy]) => `${cx},${cy}`).join(' ');
  const areaFlagStr = `${x(0)},${height - padBottom} ${lineFlagStr} ${x(points.length - 1)},${height - padBottom}`;

  const activePoint = hoverIndex !== null ? points[hoverIndex] : null;

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clientX / rect.width));
    const idx = Math.round(ratio * (points.length - 1));
    setHoverIndex(idx);
  };

  return (
    <div className="timeline-container hero-chart">
      <div className="timeline-header">
        <div className="legend">
          <span className="legend-item">
            <i className="swatch swatch-volume" /> All Transactions
          </span>
          <span className="legend-item">
            <i className="swatch swatch-flag" /> Flagged for Review
          </span>
        </div>
        {activePoint && (
          <div className="timeline-tooltip-badge">
            <strong>{formatDay(activePoint.date)}:</strong> {activePoint.transactions} total ·{' '}
            <span className="text-danger">{activePoint.flagged} flagged</span>
          </div>
        )}
      </div>

      <div className="timeline-svg-wrap">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
          role="img"
          aria-label="Transactions and flagged anomalies over the last 14 days"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverIndex(null)}
        >
          <defs>
            <linearGradient id={`${chartId}-volGrad`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id={`${chartId}-flagGrad`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--danger)" stopOpacity="0.35" />
              <stop offset="100%" stopColor="var(--danger)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          <line x1="0" y1={y(0)} x2={width} y2={y(0)} className="chart-grid-line" />
          <line x1="0" y1={y(yCeil / 2)} x2={width} y2={y(yCeil / 2)} className="chart-grid-line" strokeDasharray="3 3" />
          <line x1="0" y1={y(yCeil)} x2={width} y2={y(yCeil)} className="chart-grid-line" strokeDasharray="3 3" />

          {/* Area Fills */}
          <polygon points={areaVolStr} fill={`url(#${chartId}-volGrad)`} />
          <polygon points={areaFlagStr} fill={`url(#${chartId}-flagGrad)`} />

          {/* Lines */}
          <polyline className="line-volume" points={lineVolStr} />
          <polyline className="line-flag" points={lineFlagStr} />

          {/* Points */}
          {points.map((p, i) => (
            <g key={p.date}>
              <circle cx={x(i)} cy={y(p.transactions)} r="3" className="dot-volume" />
              {p.flagged > 0 && <circle cx={x(i)} cy={y(p.flagged)} r="3.5" className="dot-flag" />}
            </g>
          ))}

          {/* Hover indicator guideline */}
          {hoverIndex !== null && (
            <g className="chart-hover-group">
              <line
                x1={x(hoverIndex)}
                y1={padTop}
                x2={x(hoverIndex)}
                y2={height - padBottom}
                className="chart-hover-line"
              />
              <circle
                cx={x(hoverIndex)}
                cy={y(points[hoverIndex].transactions)}
                r="5"
                className="chart-hover-dot dot-volume-active"
              />
              {points[hoverIndex].flagged > 0 && (
                <circle
                  cx={x(hoverIndex)}
                  cy={y(points[hoverIndex].flagged)}
                  r="6"
                  className="chart-hover-dot dot-flag-active"
                />
              )}
            </g>
          )}
        </svg>
      </div>

      <div className="timeline-axis">
        <span>{formatDay(points[0].date)}</span>
        <span className="muted-hint">Daily Activity & Detection Trend</span>
        <span>{formatDay(points[points.length - 1].date)}</span>
      </div>
    </div>
  );
}

export default function Dashboard({ onNavigate, onLoadDemo, aiConfig }) {
  const [summary, setSummary] = useState(null);
  const [briefing, setBriefing] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshingBriefing, setRefreshingBriefing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    // Load summary and briefing for ALL customers combined
    Promise.all([api.summary(''), api.briefing('')])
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
  }, []);

  const refreshBriefing = async () => {
    setRefreshingBriefing(true);
    try {
      const b = await api.briefing('');
      setBriefing(b);
    } catch {
      // Keep previous briefing on error
    } finally {
      setRefreshingBriefing(false);
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <EmptyState title="Unable to load dashboard">{error}</EmptyState>;

  const t = summary?.totals || {};
  if (!t.transactions || t.transactions === 0) {
    return (
      <EmptyState
        title="No transactions recorded"
        action={
          <button className="btn btn-primary" onClick={onLoadDemo}>
            Load Sample Data
          </button>
        }
      >
        Start by loading realistic sample data to see anomaly detection, review queues, and summaries in action.
      </EmptyState>
    );
  }

  const maxLevel = Math.max(1, ...LEVELS.map((l) => summary.byLevel[l] || 0));
  const maxSignal = Math.max(1, ...(summary.topSignals || []).map((s) => s.count));

  // Determine quiet AI attribution line
  const aiStatusLine = briefing?.source === 'llm'
    ? (aiConfig?.provider === 'anthropic'
        ? `Generated by Claude (${aiConfig.model})`
        : aiConfig?.provider === 'gemini'
        ? `Generated by Gemini (${aiConfig.model})`
        : `Generated by ${aiConfig?.model || 'AI'}`)
    : 'Rule-based summary';

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Overview</h1>
          <p className="page-subtitle">
            Monitoring payments across all accounts against individual 90-day spending habits.
          </p>
        </div>
      </header>

      {/* KPI Cards: Big numbers, clean actions */}
      <section className="stats" aria-label="Key metrics">
        <StatCard
          label="Total Monitored"
          value={t.transactions.toLocaleString('en-IN')}
          hint={`${formatCompactINR(t.volume)} total volume`}
          tone="neutral"
          icon={CreditCard}
          onClick={() => onNavigate && onNavigate('transactions', {})}
          actionLabel="View all"
        />
        <StatCard
          label="Flagged"
          value={t.flagged.toLocaleString('en-IN')}
          hint={`${t.flaggedRate}% flag rate`}
          tone="warn"
          icon={AlertTriangle}
          onClick={() => onNavigate && onNavigate('transactions', { flagged: 'true', level: '', status: '' })}
          actionLabel="View flagged"
        />
        <StatCard
          label="Awaiting Review"
          value={t.pendingReview}
          hint={t.pendingReview > 0 ? 'Pending analyst check' : 'Queue clear'}
          tone={t.pendingReview ? 'danger' : 'ok'}
          icon={Clock}
          onClick={() => onNavigate && onNavigate('transactions', { status: 'under_review', level: '', flagged: '' })}
          actionLabel="Open queue"
        />
        <StatCard
          label="Precision"
          value={t.precision === null ? '–' : `${t.precision}%`}
          hint={
            t.precision === null
              ? 'Review flags to measure'
              : `${t.confirmedFraud} confirmed fraud, ${t.legitimate} false alarms`
          }
          tone="ok"
          icon={Target}
          onClick={() => onNavigate && onNavigate('transactions', { status: 'confirmed_fraud', level: '', flagged: '' })}
          actionLabel="View confirmed"
        />
      </section>

      {/* Hero Section: 14-Day Activity & Detection Trend Chart */}
      <section className="card card-hero">
        <div className="card-head">
          <div>
            <h2>14-Day Detection Trend</h2>
            <span className="sub">Flagged anomalies compared with daily transaction volume</span>
          </div>
        </div>
        <TimelineChart points={summary.timeline} />
      </section>

      {/* Two-column layout: AI Briefing and Risk Distribution */}
      <section className="grid-2">
        {/* Executive AI Briefing */}
        <div className="card briefing-card">
          <div className="card-head">
            <div className="ai-briefing-title">
              <Sparkles size={18} className="text-brand" aria-hidden="true" />
              <h2>AI Risk Briefing</h2>
            </div>
            <button
              className="btn-icon"
              title="Refresh briefing"
              aria-label="Refresh briefing"
              onClick={refreshBriefing}
              disabled={refreshingBriefing}
            >
              <RotateCcw size={14} className={refreshingBriefing ? 'spinning' : ''} />
            </button>
          </div>

          <div className="briefing-body">
            {briefing?.text ? (
              briefing.text.split('\n').filter(Boolean).map((line, i) => (
                <div key={i} className="briefing-row">
                  <span className="bullet-dot" />
                  <p>{line.replace(/^-\s*/, '')}</p>
                </div>
              ))
            ) : (
              <p className="muted">No briefing generated yet.</p>
            )}
          </div>

          <div className="briefing-quiet-footer">
            <span>{aiStatusLine}</span>
          </div>
        </div>

        {/* Severity Distribution */}
        <div className="card">
          <div className="card-head">
            <h2>Risk Distribution</h2>
            <span className="sub">{t.transactions} transactions</span>
          </div>
          <ul className="bars" aria-label="Risk severity distribution">
            {LEVELS.map((level) => {
              const count = summary.byLevel[level] || 0;
              const pct = t.transactions ? Math.round((count / t.transactions) * 100) : 0;
              return (
                <li key={level} className="bar-row">
                  <div className="bar-label-group">
                    <span className={`badge badge-${level} badge-sm`}>{LEVEL_LABEL[level]}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className={`bar-fill fill-${level}`}
                      style={{ width: `${(count / maxLevel) * 100}%` }}
                    />
                  </div>
                  <div className="bar-val-group">
                    <strong className="bar-value">{count}</strong>
                    <span className="bar-pct">{pct}%</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Two-column layout: Dominant Signals & Capital Ledger */}
      <section className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>Common Fraud Signals</h2>
            <span className="sub">Most frequent patterns among flagged transactions</span>
          </div>
          {(!summary.topSignals || summary.topSignals.length === 0) ? (
            <p className="muted">No signals recorded yet.</p>
          ) : (
            <ul className="bars" aria-label="Top fraud signals">
              {summary.topSignals.map((s, idx) => (
                <li key={s.code} className="bar-row">
                  <span className="signal-rank">#{idx + 1}</span>
                  <div className="bar-label-group wide">
                    <span className="signal-name">{s.label}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill fill-signal"
                      style={{ width: `${(s.count / maxSignal) * 100}%` }}
                    />
                  </div>
                  <div className="bar-val-group">
                    <strong className="bar-value">{s.count}</strong>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Amount at Risk</h2>
            <span className="sub">Financial exposure across flagged payments</span>
          </div>
          <div className="exposure-stack">
            <div className="exposure-row">
              <span className="exposure-label">Flagged for verification</span>
              <strong className="exposure-val-warn">{formatINR(t.flaggedVolume)}</strong>
            </div>
            <div className="exposure-row">
              <span className="exposure-label">Confirmed fraud prevented</span>
              <strong className="exposure-val-danger">{formatINR(t.confirmedVolume ?? 0)}</strong>
            </div>
            <div className="exposure-row">
              <span className="exposure-label">Cleared normal spending</span>
              <strong className="exposure-val-ok">{formatINR((t.volume || 0) - (t.flaggedVolume || 0))}</strong>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
