import { useEffect, useState } from 'react';
import { Shield, LayoutDashboard, ListFilter, PlayCircle, Sun, Moon, RotateCcw } from 'lucide-react';
import { api } from './api.js';
import Dashboard from './pages/Dashboard.jsx';
import Transactions from './pages/Transactions.jsx';
import Simulator from './pages/Simulator.jsx';

const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'transactions', label: 'Activity Feed', icon: ListFilter },
  { id: 'simulator', label: 'Live Simulator', icon: PlayCircle },
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [customers, setCustomers] = useState([]);
  const [aiConfig, setAiConfig] = useState({ enabled: false, provider: 'rules', model: 'deterministic-rules' });
  const [serverDown, setServerDown] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState(null);
  const [dataVersion, setDataVersion] = useState(0);
  const [transactionFilters, setTransactionFilters] = useState({ level: '', status: '', flagged: '', userId: '' });

  // Light/Dark Theme state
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
      })
      .catch(() => setServerDown(true));
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true';

  const loadDemo = async () => {
    setSeeding(true);
    try {
      const result = await api.seed();
      setToast({
        type: 'ok',
        text: `Loaded ${result.inserted} transactions (${result.flagged} flagged).`,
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
            <Shield size={20} strokeWidth={2.2} />
          </div>
          <span className="brand-title">FraudShield</span>
        </div>

        <nav className="nav" aria-label="Main Navigation">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${page === item.id ? 'active' : ''}`}
                onClick={() => setPage(item.id)}
                aria-current={page === item.id ? 'page' : undefined}
              >
                <Icon size={18} className="nav-icon" aria-hidden="true" />
                <span className="nav-label">{item.label}</span>
                {item.id === 'transactions' && (transactionFilters.status || transactionFilters.flagged) && (
                  <span className="nav-badge">Filtered</span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <span className="topbar-title">Transaction Monitoring</span>
          </div>

          <div className="topbar-right">
            {isDemoMode && (
              <button
                className="btn btn-ghost seed-btn"
                onClick={loadDemo}
                disabled={seeding || serverDown}
                title="Reset database to initial demo state"
              >
                <RotateCcw size={14} className={seeding ? 'spinning' : ''} aria-hidden="true" />
                <span>{seeding ? 'Resetting…' : 'Reset Demo'}</span>
              </button>
            )}

            <button
              className="btn btn-theme-toggle"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <>
                  <Sun size={15} aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon size={15} aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </header>

        {serverDown && (
          <div className="banner banner-error">
            <strong>Server unreachable:</strong> Could not connect to API on port 5000. Start it with <code>npm run dev</code> inside <code>/server</code>.
          </div>
        )}

        <main className="content" key={`${page}-${dataVersion}`}>
          {page === 'dashboard' && (
            <Dashboard
              onNavigate={navigateTo}
              onLoadDemo={loadDemo}
              aiConfig={aiConfig}
            />
          )}
          {page === 'transactions' && (
            <Transactions
              customers={customers}
              initialFilters={transactionFilters}
              onFilterChange={setTransactionFilters}
              aiConfig={aiConfig}
            />
          )}
          {page === 'simulator' && (
            <Simulator
              customers={customers}
              onNavigate={navigateTo}
              aiConfig={aiConfig}
            />
          )}
        </main>
      </div>

      {toast && (
        <div className={`toast toast-${toast.type}`} role="status">
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
