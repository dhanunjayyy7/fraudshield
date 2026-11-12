import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { CATEGORY_LABEL, formatDateTime, formatINR, LEVEL_LABEL, STATUS_LABEL } from '../format.js';
import { EmptyState, RiskBadge, Spinner, StatusBadge } from '../components/common.jsx';

const LEVEL_OPTIONS = ['', 'low', 'medium', 'high', 'critical'];
const STATUS_OPTIONS = ['', 'under_review', 'cleared', 'confirmed_fraud', 'legitimate'];

const QUICK_FILTERS = [
  { id: 'all', label: 'All Transactions', filters: { level: '', status: '' } },
  { id: 'queue', label: '🚨 Awaiting Review', filters: { level: '', status: 'under_review' } },
  { id: 'critical', label: '🔥 Critical Risk', filters: { level: 'critical', status: '' } },
  { id: 'high', label: '⚠️ High Risk', filters: { level: 'high', status: '' } },
  { id: 'fraud', label: '🛑 Confirmed Fraud', filters: { level: '', status: 'confirmed_fraud' } },
];

const ANALYST_QUICK_NOTES = [
  'Customer confirmed transaction via phone/OTP.',
  'Confirmed card compromise. Card blocked and dispute filed.',
  'Known customer travel itinerary verified.',
  'Mule transfer pattern detected. Escalated to AML desk.',
];

function ReviewPanel({ tx, onReviewed, aiConfig }) {
  const [note, setNote] = useState(tx.reviewNote || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const decide = async (decision) => {
    setBusy(true);
    setError('');
    try {
      const updated = await api.review(tx._id, { decision, note });
      onReviewed(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="review-panel">
      {/* Left Column: AI Reasoning & Analyst Directive */}
      <div className="review-col-left">
        <div className="explain">
          <div className="explain-head">
            <div className="explain-title-row">
              <span className="sparkle-icon" aria-hidden="true">✨</span>
              <strong>AI Cognitive Analyst Note</strong>
            </div>
            <span className={`source-tag source-${tx.explanationSource || 'rules'}`}>
              {tx.explanationSource === 'llm'
                ? (aiConfig?.provider === 'anthropic'
                    ? `Claude (${aiConfig.model})`
                    : aiConfig?.provider === 'gemini'
                    ? `Gemini (${aiConfig.model})`
                    : `LLM (${aiConfig?.model || 'AI'})`)
                : 'Rule Heuristics'}
            </span>
          </div>
          <p className="explain-text">
            {tx.aiExplanation || 'No anomaly flags triggered. Transaction cleared baseline checks.'}
          </p>
        </div>

        <div className="tx-meta-summary">
          <div className="meta-pill"><strong>Channel:</strong> {tx.channel.toUpperCase()}</div>
          <div className="meta-pill"><strong>Location:</strong> {tx.city || 'Unknown'}{tx.country ? `, ${tx.country}` : ''}</div>
          <div className="meta-pill"><strong>Category:</strong> {CATEGORY_LABEL(tx.category)}</div>
          <div className="meta-pill"><strong>Score:</strong> {tx.riskScore}/100</div>
          {tx.mlAnomalyScore !== undefined && (
            <div className="meta-pill"><strong>ML Anomaly Index:</strong> {tx.mlAnomalyScore}/100</div>
          )}
        </div>
      </div>

      {/* Right Column: Contributing Signals */}
      <div className="review-col-right">
        <div className="reasons">
          <div className="reasons-head">
            <strong>Contributing Anomaly Signals</strong>
            <span className="sub">{tx.reasons.length} rule{tx.reasons.length === 1 ? '' : 's'} triggered</span>
          </div>
          {tx.reasons.length === 0 ? (
            <p className="muted small">No malicious or anomalous patterns detected.</p>
          ) : (
            <ul>
              {tx.reasons.map((r) => (
                <li key={r.code}>
                  <span className="reason-points">+{r.points}</span>
                  <div>
                    <span className="reason-label">{r.label}</span>
                    {r.detail && <span className="reason-detail">{r.detail}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Full Width Footer: Decision Workflow */}
      <div className="review-actions-full">
        {tx.status === 'under_review' ? (
          <div className="review-actions">
            <label className="field">
              <div className="field-head-row">
                <span>Analyst Resolution Note</span>
                <span className="sub">Select a preset or enter custom resolution:</span>
              </div>
              <div className="quick-notes-wrap">
                {ANALYST_QUICK_NOTES.map((presetNote) => (
                  <button
                    key={presetNote}
                    type="button"
                    className="preset-note-chip"
                    onClick={() => setNote(presetNote)}
                  >
                    {presetNote}
                  </button>
                ))}
              </div>
              <input
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Spoke with customer, confirmed Dubai terminal purchase."
              />
            </label>
            <div className="button-row">
              <button
                className="btn btn-ok"
                disabled={busy}
                onClick={() => decide('legitimate')}
              >
                ✓ Mark Legitimate (False Positive)
              </button>
              <button
                className="btn btn-danger"
                disabled={busy}
                onClick={() => decide('confirmed_fraud')}
              >
                ✕ Confirm Fraud & Enforce Block
              </button>
            </div>
            {error && <p className="form-error">{error}</p>}
          </div>
        ) : (
          <div className="review-completed-banner">
            <span className="status-indicator">✓ Case Resolved:</span>
            <span>Reviewed at {tx.reviewedAt ? formatDateTime(tx.reviewedAt) : ''}</span>
            {tx.reviewNote && <span className="completed-note">"{tx.reviewNote}"</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Transactions({ userId, initialFilters, onFilterChange, aiConfig }) {
  const [filters, setFilters] = useState(() => ({
    level: initialFilters?.level || '',
    status: initialFilters?.status || '',
  }));
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);

  // Sync external filters (e.g. from Dashboard click-throughs)
  useEffect(() => {
    if (initialFilters) {
      setFilters({
        level: initialFilters.level || '',
        status: initialFilters.status || '',
      });
      setPage(1);
    }
  }, [initialFilters]);

  const updateFilters = (newFilters) => {
    setFilters(newFilters);
    if (onFilterChange) onFilterChange(newFilters);
    setPage(1);
  };

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    api
      .transactions({ userId, page, limit: 15, ...filters })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [userId, page, filters]);

  useEffect(() => {
    load();
  }, [load]);

  const handleReviewed = (updated) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        items: prev.items.map((item) => (item._id === updated._id ? updated : item)),
      };
    });
  };

  // Instant client-side search filter across active page
  const filteredItems = useMemo(() => {
    if (!data?.items) return [];
    if (!searchQuery.trim()) return data.items;
    const q = searchQuery.toLowerCase().trim();
    return data.items.filter((tx) => {
      return (
        tx.merchant.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        (tx.city && tx.city.toLowerCase().includes(q)) ||
        (tx.country && tx.country.toLowerCase().includes(q)) ||
        String(tx.amount).includes(q)
      );
    });
  }, [data?.items, searchQuery]);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Real-Time Surveillance</p>
          <h1>Activity Feed & Triage</h1>
          <p className="muted">
            Inspect transactions, examine individual machine scoring signals, and review high-risk flags.
          </p>
        </div>
      </header>

      {/* Quick Filter Chips */}
      <div className="quick-filter-bar">
        {QUICK_FILTERS.map((qf) => {
          const isActive =
            filters.level === qf.filters.level && filters.status === qf.filters.status;
          return (
            <button
              key={qf.id}
              className={`chip ${isActive ? 'chip-active' : ''}`}
              onClick={() => updateFilters(qf.filters)}
            >
              {qf.label}
            </button>
          );
        })}
      </div>

      {/* Search & Dropdown Toolbar */}
      <div className="toolbar">
        <div className="search-wrap">
          <span className="search-icon" aria-hidden="true">🔍</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search merchant, city, category, amount..."
            className="search-input"
          />
          {searchQuery && (
            <button className="search-clear" onClick={() => setSearchQuery('')} aria-label="Clear search">
              ✕
            </button>
          )}
        </div>

        <label className="field inline">
          <span>Risk Level</span>
          <select
            value={filters.level}
            onChange={(e) => updateFilters({ ...filters, level: e.target.value })}
          >
            {LEVEL_OPTIONS.map((o) => (
              <option key={o} value={o}>{o ? LEVEL_LABEL[o] : 'All Risk Levels'}</option>
            ))}
          </select>
        </label>

        <label className="field inline">
          <span>Triage Status</span>
          <select
            value={filters.status}
            onChange={(e) => updateFilters({ ...filters, status: e.target.value })}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o} value={o}>{o ? STATUS_LABEL[o] : 'All Statuses'}</option>
            ))}
          </select>
        </label>

        {data && (
          <span className="muted toolbar-count">
            {filteredItems.length !== data.items.length
              ? `${filteredItems.length} matching (${data.total} total)`
              : `${data.total} transactions total`}
          </span>
        )}
      </div>

      {loading && !data && <div className="page-center"><Spinner /></div>}
      {error && <EmptyState title="Could not load transactions">{error}</EmptyState>}

      {data && filteredItems.length === 0 && !loading && (
        <EmptyState title="No transactions match these filters">
          {searchQuery ? `No results found for "${searchQuery}".` : 'Try clearing filters or selecting another customer.'}
        </EmptyState>
      )}

      {data && filteredItems.length > 0 && (
        <div className="card table-card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Merchant & Channel</th>
                  <th>Category</th>
                  <th className="num">Amount (INR)</th>
                  <th>Risk Score</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((tx) => {
                  const open = openId === tx._id;
                  return (
                    <Fragment key={tx._id}>
                      <tr
                        className={`row ${open ? 'row-open' : ''}`}
                        onClick={() => setOpenId(open ? null : tx._id)}
                        tabIndex={0}
                        onKeyDown={(e) => e.key === 'Enter' && setOpenId(open ? null : tx._id)}
                        aria-expanded={open}
                      >
                        <td data-label="Date">
                          <span className="tx-date">{formatDateTime(tx.timestamp)}</span>
                        </td>
                        <td data-label="Merchant">
                          <strong>{tx.merchant}</strong>
                          <span className="sub">
                            {tx.city || 'Online'}{tx.country && tx.country !== 'IN' ? `, ${tx.country}` : ''} · {tx.channel.toUpperCase()}
                          </span>
                        </td>
                        <td data-label="Category">
                          <span className="category-pill">{CATEGORY_LABEL(tx.category)}</span>
                        </td>
                        <td data-label="Amount" className="num">
                          <span className="tx-amount">{formatINR(tx.amount)}</span>
                        </td>
                        <td data-label="Risk">
                          <div className="score-cell">
                            <RiskBadge level={tx.riskLevel} />
                            <span className="sub font-mono">{tx.riskScore}/100</span>
                          </div>
                        </td>
                        <td data-label="Status">
                          <StatusBadge status={tx.status} />
                        </td>
                      </tr>
                      {open && (
                        <tr className="row-detail">
                          <td colSpan={6}>
                            <ReviewPanel tx={tx} onReviewed={handleReviewed} aiConfig={aiConfig} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pager">
            <button
              className="btn btn-ghost"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              ← Previous
            </button>
            <span className="muted">
              Page <strong>{data.page}</strong> of <strong>{data.pages}</strong>
            </span>
            <button
              className="btn btn-ghost"
              disabled={page >= data.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
