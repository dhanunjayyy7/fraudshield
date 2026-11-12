import { Fragment, useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { CATEGORY_LABEL, formatDateTime, formatINR, LEVEL_LABEL, STATUS_LABEL } from '../format.js';
import { EmptyState, RiskBadge, Spinner, StatusBadge } from '../components/common.jsx';

const LEVEL_OPTIONS = ['', 'low', 'medium', 'high', 'critical'];
const STATUS_OPTIONS = ['', 'under_review', 'cleared', 'confirmed_fraud', 'legitimate'];

function ReviewPanel({ tx, onReviewed }) {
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
      <div className="explain">
        <div className="explain-head">
          <strong>AI analyst note</strong>
          <span className={`source-tag source-${tx.explanationSource || 'rules'}`}>
            {tx.explanationSource === 'llm' ? 'Written by AI' : 'Rule-based'}
          </span>
        </div>
        <p>{tx.aiExplanation || 'No explanation was generated for this transaction.'}</p>
      </div>

      <div className="reasons">
        <strong>Signals</strong>
        {tx.reasons.length === 0 ? (
          <p className="muted">No fraud signals fired.</p>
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

      {tx.status === 'under_review' ? (
        <div className="review-actions">
          <label className="field">
            <span>Analyst note (optional)</span>
            <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer confirmed by phone" />
          </label>
          <div className="button-row">
            <button className="btn btn-ok" disabled={busy} onClick={() => decide('legitimate')}>Mark legitimate</button>
            <button className="btn btn-danger" disabled={busy} onClick={() => decide('confirmed_fraud')}>Confirm fraud</button>
          </div>
          {error && <p className="form-error">{error}</p>}
        </div>
      ) : (
        <p className="fine">
          Reviewed {tx.reviewedAt ? formatDateTime(tx.reviewedAt) : ''}
          {tx.reviewNote ? ` · "${tx.reviewNote}"` : ''}
        </p>
      )}
    </div>
  );
}

export default function Transactions({ userId }) {
  const [filters, setFilters] = useState({ level: '', status: '' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);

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

  useEffect(() => {
    setPage(1);
  }, [userId, filters]);

  const handleReviewed = (updated) => {
    setData((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item._id === updated._id ? updated : item)),
    }));
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Transactions</p>
          <h1>Activity feed</h1>
          <p className="muted">Open a flagged transaction to see why it was flagged and make a decision.</p>
        </div>
      </header>

      <div className="toolbar">
        <label className="field inline">
          <span>Risk</span>
          <select value={filters.level} onChange={(e) => setFilters((f) => ({ ...f, level: e.target.value }))}>
            {LEVEL_OPTIONS.map((o) => (
              <option key={o} value={o}>{o ? LEVEL_LABEL[o] : 'All levels'}</option>
            ))}
          </select>
        </label>
        <label className="field inline">
          <span>Status</span>
          <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}>
            {STATUS_OPTIONS.map((o) => (
              <option key={o} value={o}>{o ? STATUS_LABEL[o] : 'All statuses'}</option>
            ))}
          </select>
        </label>
        {data && <span className="muted toolbar-count">{data.total} results</span>}
      </div>

      {loading && !data && <div className="page-center"><Spinner /></div>}
      {error && <EmptyState title="Could not load transactions">{error}</EmptyState>}

      {data && data.items.length === 0 && !loading && (
        <EmptyState title="No transactions match these filters" />
      )}

      {data && data.items.length > 0 && (
        <div className="card table-card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Merchant</th>
                  <th>Category</th>
                  <th className="num">Amount</th>
                  <th>Risk</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((tx) => {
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
                        <td data-label="Date">{formatDateTime(tx.timestamp)}</td>
                        <td data-label="Merchant">
                          <strong>{tx.merchant}</strong>
                          <span className="sub">{tx.city}{tx.country !== 'IN' ? `, ${tx.country}` : ''} · {tx.channel}</span>
                        </td>
                        <td data-label="Category">{CATEGORY_LABEL(tx.category)}</td>
                        <td data-label="Amount" className="num">{formatINR(tx.amount)}</td>
                        <td data-label="Risk">
                          <span className="score-cell">
                            <RiskBadge level={tx.riskLevel} />
                            <span className="sub">{tx.riskScore}/100</span>
                          </span>
                        </td>
                        <td data-label="Status"><StatusBadge status={tx.status} /></td>
                      </tr>
                      {open && (
                        <tr className="row-detail">
                          <td colSpan={6}>
                            <ReviewPanel tx={tx} onReviewed={handleReviewed} />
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
            <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <span className="muted">Page {data.page} of {data.pages}</span>
            <button className="btn btn-ghost" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      )}
    </div>
  );
}
