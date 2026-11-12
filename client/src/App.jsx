import { useEffect, useState } from 'react';
import { api } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Simulator from './pages/Simulator.jsx';

const NAV = [
  { id: 'dashboard', label: 'SOC Dashboard', icon: '◎' },
  { id: 'transactions', label: 'Activity Feed', icon: '≡' },
  { id: 'simulator', label: 'Live Simulator', icon: '◆' },
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [customers, setCustomers] = useState([]);
  const [userId, setUserId] = useState('');
  const [aiEnabled, setAiEnabled] = useState(false);
  const [aiConfig, setAiConfig] = useState({ enabled: false, provider: 'rules', model: 'deterministic-rules' });
  const [serverDown, setServerDown] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [transactionFilters, setTransactionFilters] = useState({ level: '', status: '' });

  // Dark mode as default for modern fintech security command center
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('fraudshield-theme') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('fraudshield-theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    api
      .health()
      .then((h) => {
        setAiEnabled(Boolean(h.aiEnabled));
        setAiConfig({
          enabled: Boolean(h.aiEnabled),
          provider: h.provider || 'rules',
          model: h.model || 'deterministic-rules',
        });
      })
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
      setToast({
        type: 'ok',
        text: `Loaded ${result.inserted} transactions (${result.flagged} flagged, ${result.confirmedFraud} confirmed fraud).`,
      });
      setDataVersion((v) => v + 1);
    } catch (err) {
      setToast({ type: 'error', text: err.message });
    } finally {
      setSeeding(false);
    }
  };

  const navigateTo = (targetPage, filters = {}) => {
    if (filters && Object.keys(filters).length > 0) {
      setTransactionFilters((prev) => ({ ...prev, ...filters }));
    }
    setPage(targetPage);
  };

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </div>
          <div className="brand-text">
            <strong>FraudShield</strong>
            <span>FINTECH SOC · AI COGNITION</span>
          </div>
        </div>

        <div className="sidebar-status-banner">
          <span className="live-dot" />
          <span>Real-time Transaction Guard</span>
        </div>

        <nav className="nav" aria-label="Main Navigation">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? 'active' : ''}`}
              onClick={() => setPage(item.id)}
              aria-current={page === item.id ? 'page' : undefined}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
              {item.id === 'transactions' && transactionFilters.status === 'under_review' && (
                <span className="nav-badge">Filtered</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="engine-status-box">
            <div className="engine-status-header">
              <span className="engine-label">AI Engine</span>
              <span className={`ai-pill ${aiConfig.enabled ? 'on' : ''}`}>
                <i aria-hidden="true" />
                {aiConfig.enabled
                  ? (aiConfig.provider === 'anthropic'
                      ? `Claude (${aiConfig.model})`
                      : aiConfig.provider === 'gemini'
                      ? `Gemini (${aiConfig.model})`
                      : `${aiConfig.model}`)
                  : 'Rules Fallback'}
              </span>
            </div>
            <p className="engine-note">
              Scoring is 100% auditable. The LLM synthesizes natural-language analyst briefings.
            </p>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <label className="field inline customer-selector-field">
              <span className="field-label">Active Customer:</span>
              <div className="select-wrap">
                <select
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  disabled={!customers.length}
                  className="customer-select"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.homeCity}) · {c.profile}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </div>

          <div className="topbar-right">
            <button
              className="btn btn-theme-toggle"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? '☀️ Light' : '🌙 Dark'}
            </button>

            <button
              className="btn btn-ghost seed-btn"
              onClick={loadDemo}
              disabled={seeding || serverDown}
            >
              <span className={seeding ? 'spinning' : ''} aria-hidden="true">↻</span>
              <span>{seeding ? 'Seeding Engine…' : 'Reset / Load Demo'}</span>
            </button>
          </div>
        </header>

        {serverDown && (
          <div className="banner banner-error">
            <span className="banner-icon">⚠️</span>
            <div>
              <strong>API Disconnected:</strong> Cannot reach backend server. Ensure it is started with{' '}
              <code>npm run dev</code> inside <code>/server</code> (Port 5000).
            </div>
          </div>
        )}

        <main className="content" key={`${page}-${userId}-${dataVersion}`}>
          {page === 'dashboard' && (
            <Dashboard
              userId={userId}
              customerName={customer?.name ?? ''}
              onNavigate={navigateTo}
              onLoadDemo={loadDemo}
              aiConfig={aiConfig}
            />
          )}
          {page === 'transactions' && (
            <Transactions
              userId={userId}
              initialFilters={transactionFilters}
              onFilterChange={setTransactionFilters}
              aiConfig={aiConfig}
            />
          )}
          {page === 'simulator' && (
            <Simulator
              userId={userId}
              customerName={customer?.name ?? 'this customer'}
              onNavigate={navigateTo}
              aiConfig={aiConfig}
            />
          )}
        </main>
      </div>

      {toast && (
        <div className={`toast toast-${toast.type}`} role="status">
          <span className="toast-icon">{toast.type === 'ok' ? '✓' : '✕'}</span>
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
