import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Sparkles, CheckCircle2, XCircle, Search, User, X, Filter } from 'lucide-react';
import { api } from '../api.js';
import { CATEGORY_LABEL, formatCompactINR, formatDateTime, formatINR, LEVEL_LABEL, STATUS_LABEL } from '../format.js';
import { CustomerAvatar, EmptyState, MiniRiskBar, RiskBadge, Spinner, StatusBadge } from '../components/common.jsx';

const LEVEL_OPTIONS = ['', 'low', 'medium', 'high', 'critical'];
const STATUS_OPTIONS = ['', 'under_review', 'cleared', 'confirmed_fraud', 'legitimate'];

const QUICK_FILTERS = [
  { id: 'all', label: 'All', filters: { level: '', status: '', flagged: '' } },
  { id: 'flagged', label: 'Flagged (≥40)', filters: { level: '', status: '', flagged: 'true' } },
  { id: 'queue', label: 'Awaiting Review', filters: { level: '', status: 'under_review', flagged: '' } },
  { id: 'critical', label: 'Critical Risk', filters: { level: 'critical', status: '', flagged: '' } },
  { id: 'high', label: 'High Risk', filters: { level: 'high', status: '', flagged: '' } },
  { id: 'fraud', label: 'Confirmed Fraud', filters: { level: '', status: 'confirmed_fraud', flagged: '' } },
];

const ANALYST_QUICK_NOTES = [
  'Customer confirmed transaction via phone or SMS.',
  'Confirmed compromised card. Card blocked and dispute filed.',
  'Travel itinerary verified with customer.',
  'Unusual transfer pattern. Escalated for verification.',
];

function CustomerProfileModal({ customer, onClose, onFilterCustomer }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .summary(customer.id)
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [customer.id]);

  const t = summary?.totals || {};

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="cust-profile-head">
            <CustomerAvatar name={customer.name} id={customer.id} size="lg" />
            <div>
              <h3>{customer.name}</h3>
              <p className="sub">{customer.profile} · Home: {customer.homeCity}</p>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Close profile">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <h4>90-Day Spending Profile</h4>
          {loading ? (
            <div className="page-center" style={{ minHeight: '140px' }}><Spinner /></div>
          ) : (
            <>
              <div className="profile-stat-grid">
                <div className="profile-stat-box">
                  <span className="profile-stat-label">Total Transactions</span>
                  <strong>{t.transactions ?? '–'}</strong>
                </div>
                <div className="profile-stat-box">
                  <span className="profile-stat-label">Total Volume</span>
                  <strong>{formatCompactINR(t.volume)}</strong>
                </div>
                <div className="profile-stat-box">
                  <span className="profile-stat-label">Flagged</span>
                  <strong className="text-warn">{t.flagged ?? 0} ({t.flaggedRate ?? 0}%)</strong>
                </div>
                <div className="profile-stat-box">
                  <span className="profile-stat-label">Precision</span>
                  <strong>{t.precision === null ? '–' : `${t.precision}%`}</strong>
                </div>
              </div>

              {summary?.topSignals && summary.topSignals.length > 0 && (
                <div style={{ marginTop: '16px' }}>
                  <span className="profile-stat-label" style={{ display: 'block', marginBottom: '8px' }}>
                    Frequent Flag Signals
                  </span>
                  <ul className="profile-signals-list">
                    {summary.topSignals.map((s) => (
                      <li key={s.code} className="profile-signal-item">
                        <span>{s.label}</span>
                        <span className="badge badge-sm badge-medium">{s.count}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button
            className="btn btn-primary"
            onClick={() => {
              onFilterCustomer(customer.id);
              onClose();
            }}
          >
            <Filter size={14} />
            Filter Feed to {customer.name}
          </button>
        </div>
      </div>
    </div>
  );
}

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

  const aiLabel = tx.explanationSource === 'llm'
    ? (aiConfig?.provider === 'anthropic'
        ? `Claude (${aiConfig.model})`
        : aiConfig?.provider === 'gemini'
        ? `Gemini (${aiConfig.model})`
        : `AI (${aiConfig?.model || 'LLM'})`)
    : 'Rule-based';

  return (
    <div className="review-panel">
      {/* Left: AI explanation and context */}
      <div className="review-col-left">
        <div className="explain">
          <div className="explain-head">
            <div className="explain-title-row">
              <Sparkles size={16} className="text-brand" aria-hidden="true" />
              <strong>Analyst Note</strong>
            </div>
            <span className={`source-tag source-${tx.explanationSource || 'rules'}`}>
              {aiLabel}
            </span>
          </div>
          <p className="explain-text">
            {tx.aiExplanation || 'No flags triggered. Transaction cleared baseline checks.'}
          </p>
        </div>

        <div className="tx-meta-summary">
          <div className="meta-pill"><strong>Channel:</strong> {tx.channel.toUpperCase()}</div>
          <div className="meta-pill"><strong>Location:</strong> {tx.city || 'Online'}{tx.country ? `, ${tx.country}` : ''}</div>
          <div className="meta-pill"><strong>Category:</strong> {CATEGORY_LABEL(tx.category)}</div>
          <div className="meta-pill"><strong>Risk Score:</strong> {tx.riskScore}/100</div>
          {tx.mlAnomalyScore !== undefined && (
            <div className="meta-pill"><strong>ML Anomaly Score:</strong> {tx.mlAnomalyScore}/100</div>
          )}
        </div>
      </div>

      {/* Right: Signals fired */}
      <div className="review-col-right">
        <div className="reasons">
          <div className="reasons-head">
            <strong>Contributing Signals</strong>
            <span className="sub">{tx.reasons.length} signal{tx.reasons.length === 1 ? '' : 's'}</span>
          </div>
          {tx.reasons.length === 0 ? (
            <p className="muted small">No risk signals triggered.</p>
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

      {/* Full width action bar */}
      <div className="review-actions-full">
        {tx.status === 'under_review' ? (
          <div className="review-actions">
            <label className="field">
              <div className="field-head-row">
                <span>Analyst Resolution Note</span>
                <span className="sub">Select a note or type your own:</span>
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
                placeholder="e.g. Verified with customer over phone."
              />
            </label>
            <div className="button-row">
              <button
                className="btn btn-ok"
                disabled={busy}
                onClick={() => decide('legitimate')}
              >
                <CheckCircle2 size={16} />
                Mark Legitimate
              </button>
              <button
                className="btn btn-danger"
                disabled={busy}
                onClick={() => decide('confirmed_fraud')}
              >
                <XCircle size={16} />
                Confirm Fraud
              </button>
            </div>
            {error && <p className="form-error">{error}</p>}
          </div>
        ) : (
          <div className="review-completed-banner">
            <span className="status-indicator">Case resolved:</span>
            <span>Reviewed {tx.reviewedAt ? formatDateTime(tx.reviewedAt) : ''}</span>
            {tx.reviewNote && <span className="completed-note">"{tx.reviewNote}"</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Transactions({ customers = [], initialFilters, onFilterChange, aiConfig }) {
  const [filters, setFilters] = useState(() => ({
    userId: initialFilters?.userId || '',
    level: initialFilters?.level || '',
    status: initialFilters?.status || '',
    flagged: initialFilters?.flagged || '',
  }));
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);
  const [activeProfileCustomer, setActiveProfileCustomer] = useState(null);

  // Map customer IDs to objects
  const customerMap = useMemo(() => {
    return new Map(customers.map((c) => [c.id, c]));
  }, [customers]);

  useEffect(() => {
    if (initialFilters) {
      setFilters({
        userId: initialFilters.userId || '',
        level: initialFilters.level || '',
        status: initialFilters.status || '',
        flagged: initialFilters.flagged || '',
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
      .transactions({ page, limit: 15, ...filters })
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [page, filters]);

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

  const filteredItems = useMemo(() => {
    if (!data?.items) return [];
    if (!searchQuery.trim()) return data.items;
    const q = searchQuery.toLowerCase().trim();
    return data.items.filter((tx) => {
      const cust = customerMap.get(tx.userId);
      const custName = cust ? cust.name.toLowerCase() : '';
      return (
        custName.includes(q) ||
        tx.merchant.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q) ||
        (tx.city && tx.city.toLowerCase().includes(q)) ||
        (tx.country && tx.country.toLowerCase().includes(q)) ||
        String(tx.amount).includes(q)
      );
    });
  }, [data?.items, searchQuery, customerMap]);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Activity Feed</h1>
          <p className="page-subtitle">
            All customer transactions monitored in real time with explainable anomaly scores.
          </p>
        </div>
      </header>

      {/* Quick filter chips */}
      <div className="quick-filter-bar">
        {QUICK_FILTERS.map((qf) => {
          const isActive =
            filters.level === qf.filters.level &&
            filters.status === qf.filters.status &&
            filters.flagged === qf.filters.flagged;
          return (
            <button
              key={qf.id}
              className={`chip ${isActive ? 'chip-active' : ''}`}
              onClick={() => updateFilters({ ...filters, ...qf.filters })}
            >
              {qf.label}
            </button>
          );
        })}
      </div>

      {/* Search & customer filter toolbar */}
      <div className="toolbar">
        <div className="search-wrap">
          <Search size={15} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by customer, merchant, city, amount…"
            className="search-input"
          />
          {searchQuery && (
            <button className="search-clear" onClick={() => setSearchQuery('')} aria-label="Clear search">
              <X size={14} />
            </button>
          )}
        </div>

        {/* Customer Filter */}
        <label className="field inline">
          <span>Customer</span>
          <select
            value={filters.userId}
            onChange={(e) => updateFilters({ ...filters, userId: e.target.value })}
          >
            <option value="">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field inline">
          <span>Risk</span>
          <select
            value={filters.level}
            onChange={(e) => updateFilters({ ...filters, level: e.target.value, flagged: '' })}
          >
            {LEVEL_OPTIONS.map((o) => (
              <option key={o} value={o}>{o ? LEVEL_LABEL[o] : 'All Risk'}</option>
            ))}
          </select>
        </label>

        <label className="field inline">
          <span>Status</span>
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
            {data.total} transaction{data.total === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {loading && !data && <div className="page-center"><Spinner /></div>}
      {error && <EmptyState title="Could not load transactions">{error}</EmptyState>}

      {data && filteredItems.length === 0 && !loading && (
        <EmptyState title="No transactions match these filters">
          {searchQuery ? `No results found for "${searchQuery}".` : 'Try clearing filters to see all activity.'}
        </EmptyState>
      )}

      {data && filteredItems.length > 0 && (
        <div className="card table-card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Customer</th>
                  <th>Merchant & Channel</th>
                  <th>Category</th>
                  <th className="num">Amount</th>
                  <th>Risk Score</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((tx) => {
                  const open = openId === tx._id;
                  const customer = customerMap.get(tx.userId) || {
                    id: tx.userId,
                    name: tx.userId,
                    homeCity: tx.city || 'India',
                    profile: 'Customer',
                  };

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
                        <td
                          data-label="Customer"
                          className="cust-cell"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveProfileCustomer(customer);
                          }}
                          title={`Click to view ${customer.name}'s spending profile`}
                        >
                          <div className="cust-pill">
                            <CustomerAvatar name={customer.name} id={customer.id} size="sm" />
                            <div className="cust-info">
                              <span className="cust-name">{customer.name}</span>
                              <span className="cust-city">{customer.homeCity}</span>
                            </div>
                          </div>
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
                            {tx.riskScore > 0 ? (
                              <MiniRiskBar score={tx.riskScore} level={tx.riskLevel} />
                            ) : (
                              <MiniRiskBar score={0} level="low" />
                            )}
                          </div>
                        </td>
                        <td data-label="Status">
                          <StatusBadge status={tx.status} />
                        </td>
                      </tr>
                      {open && (
                        <tr className="row-detail">
                          <td colSpan={7}>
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
              Previous
            </button>
            <span className="muted">
              Page <strong>{data.page}</strong> of <strong>{data.pages}</strong>
            </span>
            <button
              className="btn btn-ghost"
              disabled={page >= data.pages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Customer Profile Modal */}
      {activeProfileCustomer && (
        <CustomerProfileModal
          customer={activeProfileCustomer}
          onClose={() => setActiveProfileCustomer(null)}
          onFilterCustomer={(userId) => updateFilters({ ...filters, userId })}
        />
      )}
    </div>
  );
}
