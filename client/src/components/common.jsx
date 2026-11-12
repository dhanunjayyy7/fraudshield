import { ArrowRight, Inbox } from 'lucide-react';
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

export function MiniRiskBar({ score = 0, level = 'low' }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  return (
    <div className="mini-risk-wrap" title={`Risk score: ${clamped}/100 (${LEVEL_LABEL[level] || level})`}>
      <div className="mini-risk-track">
        <div
          className={`mini-risk-fill fill-${level}`}
          style={{ width: `${Math.max(clamped > 0 ? clamped : 4, 4)}%` }}
        />
      </div>
      <span className="mini-risk-val">{clamped}</span>
    </div>
  );
}

const AVATAR_THEMES = {
  'CUST-1001': { bg: 'rgba(6, 182, 212, 0.15)', text: '#06b6d4', border: 'rgba(6, 182, 212, 0.3)' },
  'CUST-1002': { bg: 'rgba(168, 85, 247, 0.15)', text: '#c084fc', border: 'rgba(168, 85, 247, 0.3)' },
  'CUST-1003': { bg: 'rgba(245, 158, 11, 0.15)', text: '#fbbf24', border: 'rgba(245, 158, 11, 0.3)' },
};

export function CustomerAvatar({ name = '', id = '', size = 'md' }) {
  const initials = name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'CU';

  const theme = AVATAR_THEMES[id] || {
    bg: 'rgba(255, 255, 255, 0.08)',
    text: 'var(--text)',
    border: 'var(--border)',
  };

  return (
    <span
      className={`cust-avatar cust-avatar-${size}`}
      style={{ backgroundColor: theme.bg, color: theme.text, borderColor: theme.border }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function StatCard({ label, value, hint, tone = 'neutral', icon: Icon, onClick, actionLabel }) {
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
        {Icon && <Icon className="stat-icon-lucide" size={18} aria-hidden="true" />}
      </div>
      <div className="stat-body">
        <strong className="stat-value">{value}</strong>
        {hint && <span className="stat-hint">{hint}</span>}
      </div>
      {isClickable && (
        <div className="stat-action">
          <span>{actionLabel || 'View filtered feed'}</span>
          <ArrowRight className="stat-arrow" size={14} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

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
      <svg viewBox="0 0 120 120" width="130" height="130">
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
        <Inbox size={36} strokeWidth={1.5} />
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
      <div className="skeleton-rect" style={{ height: '220px', marginTop: '16px' }} />
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading dashboard data">
      <div className="page-header">
        <div style={{ width: '100%', maxWidth: '380px' }}>
          <div className="skeleton-line" style={{ width: '40%', height: '28px', marginBottom: '8px' }} />
          <div className="skeleton-line" style={{ width: '80%', height: '14px' }} />
        </div>
      </div>
      <SkeletonChart />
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
