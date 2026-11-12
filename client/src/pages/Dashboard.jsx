import { useEffect, useState, useId } from 'react';
import { api } from '../api.js';
import { formatCompactINR, formatDay, formatINR, LEVEL_LABEL } from '../format.js';
import { EmptyState, SkeletonDashboard, StatCard } from '../components/common.jsx';

const LEVELS = ['low', 'medium', 'high', 'critical'];

function TimelineChart({ points }) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const chartId = useId();

  if (!points || points.length === 0) {
    return <p className="muted">No activity data for the selected period.</p>;
  }

  const maxVal = Math.max(1, ...points.map((p) => p.transactions));
  // Round up max for nice grid ceiling
  const yCeil = Math.ceil(maxVal * 1.15);
  const width = 640;
  const height = 190;
  const padBottom = 24;
  const padTop = 16;
  const plotHeight = height - padBottom - padTop;
  const step = width / Math.max(1, points.length - 1);

  const x = (i) => i * step;
  const y = (v) => height - padBottom - (v / yCeil) * plotHeight;

  // Build smooth or crisp polyline coords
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
    <div className="timeline-container">
      <div className="timeline-header">
        <div className="legend">
          <span className="legend-item">
            <i className="swatch swatch-volume" /> Total Transactions
          </span>
          <span className="legend-item">
            <i className="swatch swatch-flag" /> Anomaly Flags
          </span>
        </div>
        {activePoint && (
          <div className="timeline-tooltip-badge">
            <strong>{formatDay(activePoint.date)}:</strong> {activePoint.transactions} txs ·{' '}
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
              <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.38" />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id={`${chartId}-flagGrad`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--danger)" stopOpacity="0.45" />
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
        <span className="muted-hint">14-Day Rolling Detection Trend</span>
        <span>{formatDay(points[points.length - 1].date)}</span>
      </div>
    </div>
  );
}

export default function Dashboard({ userId, customerName, onNavigate, onLoadDemo, aiConfig }) {
  const [summary, setSummary] = useState(null);
  const [briefing, setBriefing] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshingBriefing, setRefreshingBriefing] = useState(false);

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

  const refreshBriefing = async () => {
    setRefreshingBriefing(true);
    try {
      const b = await api.briefing(userId);
      setBriefing(b);
    } catch {
      // Keep previous briefing on error
    } finally {
      setRefreshingBriefing(false);
    }
  };

  if (loading) return <SkeletonDashboard />;
  if (error) return <EmptyState title="Could not load the dashboard">{error}</EmptyState>;

  const t = summary?.totals || {};
  if (!t.transactions || t.transactions === 0) {
    return (
      <EmptyState
        title="No transactions yet"
        action={
          <button className="btn btn-primary" onClick={onLoadDemo}>
            Initialize Realistic Demo Data
          </button>
        }
      >
        Load the verified sample dataset to inspect multi-factor anomaly scoring, the review queue, and AI briefings.
      </EmptyState>
    );
  }

  const maxLevel = Math.max(1, ...LEVELS.map((l) => summary.byLevel[l] || 0));
  const maxSignal = Math.max(1, ...(summary.topSignals || []).map((s) => s.count));

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-title-group">
          <div className="soc-live-pill">
            <span className="live-pulse" />
            <span className="soc-title">SOC LIVE MONITOR</span>
            <span className="soc-sep">/</span>
            <span className="soc-engine">90-Day Behavioral Engine</span>
          </div>
          <h1>{customerName}</h1>
          <p className="page-subtitle">
            Personalized anomaly scoring comparing real-time spend vectors to this profile's 90-day baseline.
          </p>
        </div>
      </header>

      {/* Primary KPI Row - All interactive with direct navigation */}
      <section className="stats" aria-label="Key risk metrics">
        <StatCard
          label="Total Scored"
          value={t.transactions.toLocaleString('en-IN')}
          hint={`${formatCompactINR(t.volume)} total transaction volume`}
          tone="neutral"
          icon="💳"
          onClick={() => onNavigate && onNavigate('transactions', {})}
          actionLabel="View all transactions"
        />
        <StatCard
          label="Flagged Anomalies"
          value={t.flagged.toLocaleString('en-IN')}
          hint={`${t.flaggedRate}% anomaly detection rate`}
          tone="warn"
          icon="⚠️"
          onClick={() => onNavigate && onNavigate('transactions', { level: 'high' })}
          actionLabel="View high-risk flags"
        />
        <StatCard
          label="Awaiting Review"
          value={t.pendingReview}
          hint={t.pendingReview > 0 ? 'Urgent analyst triage required' : 'Review queue clear'}
          tone={t.pendingReview ? 'danger' : 'ok'}
          icon="🚨"
          onClick={() => onNavigate && onNavigate('transactions', { status: 'under_review' })}
          actionLabel="Open analyst queue"
        />
        <StatCard
          label="Detection Precision"
          value={t.precision === null ? '–' : `${t.precision}%`}
          hint={
            t.precision === null
              ? 'Triage flags to calculate precision'
              : `${t.confirmedFraud} confirmed fraud, ${t.legitimate} false alarms`
          }
          tone="ok"
          icon="🎯"
          onClick={() => onNavigate && onNavigate('transactions', { status: 'confirmed_fraud' })}
          actionLabel="View confirmed fraud"
        />
      </section>

      {/* Main Grid: AI Intelligence Briefing & Risk Distribution */}
      <section className="grid-2">
        {/* Executive AI Briefing */}
        <div className="card briefing-card">
          <div className="card-head">
            <div className="ai-briefing-title">
              <span className="ai-spark-icon" aria-hidden="true">✨</span>
              <div>
                <h2>AI Executive Risk Briefing</h2>
                <span className="ai-briefing-meta">Continuous telemetry synthesis</span>
              </div>
            </div>
            <div className="card-head-actions">
              <span className={`source-tag source-${briefing?.source || 'rules'}`}>
                {briefing?.source === 'llm'
                  ? (aiConfig?.provider === 'anthropic'
                      ? `Claude (${aiConfig.model})`
                      : aiConfig?.provider === 'gemini'
                      ? `Gemini (${aiConfig.model})`
                      : `LLM (${aiConfig?.model || 'AI'})`)
                  : 'Deterministic Rule Engine'}
              </span>
              <button
                className="btn-icon"
                title="Regenerate intelligence briefing"
                aria-label="Refresh briefing"
                onClick={refreshBriefing}
                disabled={refreshingBriefing}
              >
                <span className={refreshingBriefing ? 'spinning' : ''}>↻</span>
              </button>
            </div>
          </div>

          <div className="briefing-body">
            {briefing?.text ? (
              briefing.text.split('\n').filter(Boolean).map((line, i) => {
                const cleaned = line.replace(/^-\s*/, '');
                const icons = ['📊', '🚨', '🛡️'];
                return (
                  <div key={i} className="briefing-item">
                    <span className="briefing-icon" aria-hidden="true">{icons[i % icons.length]}</span>
                    <p>{cleaned}</p>
                  </div>
                );
              })
            ) : (
              <p className="muted">No briefing generated yet.</p>
            )}
          </div>

          <div className="card-footer">
            <span className="timestamp">
              Synthesized at {new Date(briefing?.generatedAt || Date.now()).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </span>
            <span className="audit-note">Auditable & Non-Hallucinatory</span>
          </div>
        </div>

        {/* Risk Distribution Breakdown */}
        <div className="card">
          <div className="card-head">
            <h2>Severity Distribution</h2>
            <span className="sub">{t.transactions} transactions classified</span>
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
          <div className="card-footer">
            <span className="fine">Threshold: Score ≥ 40 triggers mandatory SOC review.</span>
          </div>
        </div>
      </section>

      {/* Secondary Grid: 14-Day Timeline & Most Common Fraud Signals */}
      <section className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>14-Day Threat Telemetry</h2>
            <span className="sub">Flag velocity vs. total volume</span>
          </div>
          <TimelineChart points={summary.timeline} />
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Dominant Anomaly Signals</h2>
            <span className="sub">Top explainable rules triggered</span>
          </div>
          {(!summary.topSignals || summary.topSignals.length === 0) ? (
            <p className="muted">No fraud signals recorded in this dataset.</p>
          ) : (
            <ul className="bars" aria-label="Top fraud signals">
              {summary.topSignals.map((s, idx) => (
                <li key={s.code} className="bar-row">
                  <span className="signal-rank">#{idx + 1}</span>
                  <div className="bar-label-group wide">
                    <span className="signal-name">{s.label}</span>
                    <span className="signal-code">{s.code}</span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill fill-signal"
                      style={{ width: `${(s.count / maxSignal) * 100}%` }}
                    />
                  </div>
                  <div className="bar-val-group">
                    <strong className="bar-value">{s.count}</strong>
                    <span className="signal-points">+{s.points} pts</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="card-footer">
            <span className="fine">Deterministic signals protect against AI black-box audit failure.</span>
          </div>
        </div>
      </section>

      {/* Financial Exposure Ledger */}
      <section className="card exposure-card">
        <div className="card-head">
          <div>
            <h2>Capital Risk Exposure & Recovery</h2>
            <span className="sub">Real-time monetary breakdown across this customer</span>
          </div>
          <span className="exposure-badge">Verified INR Ledger</span>
        </div>
        <div className="exposure-grid">
          <div className="exposure-item exposure-flagged">
            <span className="exposure-label">Total Flagged Volume</span>
            <strong className="exposure-value">{formatINR(t.flaggedVolume)}</strong>
            <span className="exposure-hint">Held or escalated for verification</span>
          </div>
          <div className="exposure-divider" />
          <div className="exposure-item exposure-confirmed">
            <span className="exposure-label">Confirmed Fraud Prevented</span>
            <strong className="exposure-value">{formatINR(t.confirmedVolume ?? 0)}</strong>
            <span className="exposure-hint">Direct capital loss prevented</span>
          </div>
          <div className="exposure-divider" />
          <div className="exposure-item exposure-cleared">
            <span className="exposure-label">Normal Cleared Spend</span>
            <strong className="exposure-value">{formatINR((t.volume || 0) - (t.flaggedVolume || 0))}</strong>
            <span className="exposure-hint">Frictionless customer approvals</span>
          </div>
        </div>
      </section>
    </div>
  );
}
