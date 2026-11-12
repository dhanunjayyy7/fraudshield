import { LEVEL_LABEL, STATUS_LABEL } from '../format.js';

export function RiskBadge({ level }) {
  return <span className={`badge badge-${level}`}>{LEVEL_LABEL[level] ?? level}</span>;
}

export function StatusBadge({ status }) {
  return <span className={`status status-${status}`}>{STATUS_LABEL[status] ?? status}</span>;
}

export function StatCard({ label, value, hint, tone = 'neutral' }) {
  return (
    <div className={`card stat stat-${tone}`}>
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {hint && <span className="stat-hint">{hint}</span>}
    </div>
  );
}

// Circular gauge for a 0 to 100 risk score.
export function ScoreRing({ score, level }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  return (
    <div className={`score-ring score-${level}`} role="img" aria-label={`Risk score ${score} out of 100, ${level} risk`}>
      <svg viewBox="0 0 120 120" width="150" height="150">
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
        <strong>{score}</strong>
        <span>/ 100</span>
      </div>
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}

export function Spinner() {
  return <span className="spinner" aria-label="Loading" />;
}
