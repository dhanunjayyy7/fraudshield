import { useEffect, useState } from 'react';
import { api } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Simulator from './pages/Simulator.jsx';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '◎' },
  { id: 'transactions', label: 'Transactions', icon: '≡' },
  { id: 'simulator', label: 'Simulator', icon: '◆' },
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [customers, setCustomers] = useState([]);
  const [userId, setUserId] = useState('');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [serverDown, setServerDown] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState(null);
  const [dataVersion, setDataVersion] = useState(0);

  useEffect(() => {
    api
      .health()
      .then((h) => setAiEnabled(h.aiEnabled))
      .catch(() => setServerDown(true));
    api
      .customers()
      .then((list) => {
        setCustomers(list);
        setUserId(list[0]?.id ?? '');
      })
      .catch(() => setServerDown(true));
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const customer = customers.find((c) => c.id === userId);

  const loadDemo = async () => {
    setSeeding(true);
    try {
      const result = await api.seed();
      setToast({ type: 'ok', text: `Loaded ${result.inserted} transactions (${result.flagged} flagged).` });
      setDataVersion((v) => v + 1);
    } catch (err) {
      setToast({ type: 'error', text: err.message });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">FS</span>
          <div>
            <strong>FraudShield</strong>
            <span>AI risk monitoring</span>
          </div>
        </div>

        <nav className="nav" aria-label="Main">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
              aria-current={page === item.id ? 'page' : undefined}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <span className={`ai-pill ${aiEnabled ? 'on' : ''}`}>
            <i aria-hidden="true" />
            {aiEnabled ? 'LLM explanations on' : 'Rules-only mode'}
          </span>
          <p>Scoring is explainable by design. The LLM only writes the analyst notes.</p>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <label className="field inline">
            <span>Customer</span>
            <select value={userId} onChange={(e) => setUserId(e.target.value)} disabled={!customers.length}>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name} · {c.profile}</option>
              ))}
            </select>
          </label>
          <button className="btn btn-ghost" onClick={loadDemo} disabled={seeding || serverDown}>
            {seeding ? 'Loading demo…' : 'Load demo data'}
          </button>
        </header>

        {serverDown && (
          <div className="banner">
            Cannot reach the API. Start it with <code>npm run dev</code> in the server folder.
          </div>
        )}

        <main className="content" key={`${page}-${userId}-${dataVersion}`}>
          {page === 'dashboard' && <Dashboard userId={userId} customerName={customer?.name ?? ''} />}
          {page === 'transactions' && <Transactions userId={userId} />}
          {page === 'simulator' && <Simulator userId={userId} customerName={customer?.name ?? 'this customer'} />}
        </main>
      </div>

      {toast && (
        <div className={`toast toast-${toast.type}`} role="status">
          {toast.text}
        </div>
      )}
    </div>
  );
}
