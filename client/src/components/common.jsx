import { LEVEL_LABEL, STATUS_LABEL } from '../format.js';

export function RiskBadge({ level, size = 'md' }) {
  const normLevel = (level || 'low').toLowerCase();
  return (
    <span className={`badge badge-${normLevel} badge-${size}`}>
      <span className="badge-dot" aria-hidden="true" />
      {LEVEL_LABEL[normLevel] ?? normLevel}
    </span>
  );
}

export function StatusBadge({ status }) {
  const normStatus = (status || 'cleared').toLowerCase();
  return (
    <span className={`status status-${normStatus}`}>
      <span className="status-dot" aria-hidden="true" />
      {STATUS_LABEL[normStatus] ?? normStatus}
    </span>
  );
}

export function StatCard({ label, value, hint, tone = 'neutral', icon, onClick, actionLabel }) {
  const isClickable = Boolean(onClick);
  return (
    <div
      className={`card stat stat-${tone} ${isClickable ? 'stat-interactive' : ''}`}
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={isClickable ? (e) => e.key === 'Enter' && onClick() : undefined}
    >
      <div className="stat-header">
        <span className="stat-label">{label}</span>
        {icon && <span className="stat-icon" aria-hidden="true">{icon}</span>}
      </div>
      <div className="stat-body">
        <strong className="stat-value">{value}</strong>
        {hint && <span className="stat-hint">{hint}</span>}
      </div>
      {isClickable && (
        <div className="stat-action">
          <span>{actionLabel || 'View filtered feed'}</span>
          <span className="stat-arrow" aria-hidden="true">→</span>
        </div>
      )}
    </div>
  );
}

// Circular gauge for a 0 to 100 risk score with glow.
export function ScoreRing({ score = 0, level = 'low' }) {
  const clampedScore = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clampedScore / 100) * circumference;

  return (
    <div
      className={`score-ring score-${level}`}
      role="img"
      aria-label={`Risk score ${clampedScore} out of 100, ${level} risk`}
    >
      <svg viewBox="0 0 120 120" width="140" height="140">
        <circle cx="60" cy="60" r={radius} className="ring-track" />
        <circle
          cx="60"
          cy="60"
          r={radius}
          className="ring-value"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 60 60)"
        />
      </svg>
      <div className="ring-center">
        <strong className="ring-number">{clampedScore}</strong>
        <span className="ring-max">/ 100</span>
        <span className="ring-tag">{LEVEL_LABEL[level] || level}</span>
      </div>
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty">
      <div className="empty-icon" aria-hidden="true">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <strong className="empty-title">{title}</strong>
      {children && <p className="empty-text">{children}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function Spinner({ size = 'md' }) {
  return (
    <div className={`spinner-container spinner-${size}`}>
      <span className="spinner" aria-label="Loading" />
    </div>
  );
}

/* Skeleton Loaders for instant perceived performance */
export function SkeletonStat() {
  return (
    <div className="card stat skeleton-card">
      <div className="skeleton-line skeleton-title" />
      <div className="skeleton-line skeleton-value" />
      <div className="skeleton-line skeleton-sub" />
    </div>
  );
}

export function SkeletonChart() {
  return (
    <div className="card skeleton-card">
      <div className="skeleton-line skeleton-title" style={{ width: '35%' }} />
      <div className="skeleton-rect" style={{ height: '180px', marginTop: '16px' }} />
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading dashboard data">
      <div className="page-header">
        <div style={{ width: '100%', maxWidth: '400px' }}>
          <div className="skeleton-line" style={{ width: '25%', height: '14px', marginBottom: '8px' }} />
          <div className="skeleton-line" style={{ width: '60%', height: '32px' }} />
        </div>
      </div>
      <section className="stats">
        <SkeletonStat />
        <SkeletonStat />
        <SkeletonStat />
        <SkeletonStat />
      </section>
      <section className="grid-2">
        <SkeletonChart />
        <SkeletonChart />
      </section>
    </div>
  );
}
