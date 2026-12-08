import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Bot,
  FileBarChart2,
  History,
  LayoutDashboard,
  Menu,
  ScanSearch,
  Settings,
  Shield,
  X,
} from 'lucide-react';
import type {
  AiHealthStatus,
  AlertStatus,
  AnalyzedTransaction,
  NavSection,
} from './types/fraud';
import { createSyntheticDemoTransactions } from './data/syntheticTransactions';
import { computeDashboardStats } from './utils/analytics';
import {
  formatHashRoute,
  parseHashRoute,
  sanitizeStoredTransactions,
} from './utils/storage';
import { fetchAiHealth } from './services/api';
import { DashboardView } from './components/DashboardView';
import { AnalyzeTransactionView } from './components/AnalyzeTransactionView';
import { FraudAlertsView } from './components/FraudAlertsView';
import { TransactionHistoryView } from './components/TransactionHistoryView';
import { AiAssistantView } from './components/AiAssistantView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { TransactionDetailModal } from './components/TransactionDetailModal';

const STORAGE_KEY = 'fraudshield_transactions_v1';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'analyze', label: 'Analyze Transaction', icon: ScanSearch },
  { id: 'alerts', label: 'Fraud Alerts', icon: BellRing },
  { id: 'history', label: 'Transaction History', icon: History },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'reports', label: 'Investigation Reports', icon: FileBarChart2 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function loadInitialTransactions(): AnalyzedTransaction[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      const sanitized = sanitizeStoredTransactions(parsed);
      if (sanitized !== null) {
        return sanitized;
      }
      console.warn('[FraudShield AI] Stored transaction payload had invalid format; restoring synthetic demo set.');
    }
  } catch (err) {
    console.warn('[FraudShield AI] Could not read transactions from localStorage; restoring synthetic demo set:', err);
  }
  return createSyntheticDemoTransactions();
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>(() =>
    parseHashRoute(window.location.hash)
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [transactions, setTransactions] = useState<AnalyzedTransaction[]>(loadInitialTransactions);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [aiHealth, setAiHealth] = useState<AiHealthStatus>({
    configured: false,
    model: 'gemini-4-hydrogen',
    status: 'unconfigured',
  });

  // Sync navigation state with URL hash for GitHub Pages refresh & direct-link compatibility
  useEffect(() => {
    const onHashChange = () => {
      setActiveNav(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persist transaction state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    } catch (err) {
      console.warn('[FraudShield AI] Failed to persist transactions to localStorage:', err);
    }
  }, [transactions]);

  const refreshHealth = useCallback(async () => {
    const status = await fetchAiHealth();
    setAiHealth(status);
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const stats = useMemo(() => computeDashboardStats(transactions), [transactions]);

  const selectedTransaction = useMemo(
    () => transactions.find((t) => t.transactionId === selectedTxId) ?? null,
    [transactions, selectedTxId]
  );

  const handleAddTransactions = useCallback((newTxs: AnalyzedTransaction[]) => {
    setTransactions((prev) => {
      const existingIds = new Set(newTxs.map((t) => t.transactionId));
      const kept = prev.filter((t) => !existingIds.has(t.transactionId));
      return [...newTxs, ...kept].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    });
  }, []);

  const handleUpdateAlertStatus = useCallback(
    (transactionId: string, status: AlertStatus) => {
      setTransactions((prev) =>
        prev.map((tx) =>
          tx.transactionId === transactionId ? { ...tx, status } : tx
        )
      );
    },
    []
  );

  const handleLoadDemoData = useCallback(() => {
    const demo = createSyntheticDemoTransactions();
    setTransactions(demo);
    setSelectedTxId(null);
  }, []);

  const handleClearDemoData = useCallback(() => {
    setTransactions([]);
    setSelectedTxId(null);
  }, []);

  const handleNavigate = (section: NavSection) => {
    setActiveNav(section);
    setMobileMenuOpen(false);
    const nextHash = formatHashRoute(section);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeNav) ?? NAV_ITEMS[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#0F172A] border-r border-slate-800">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Shield className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base font-bold text-white leading-tight truncate">
              FraudShield AI
            </p>
            <p className="text-[11px] text-slate-400 truncate">Detect. Analyze. Protect.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'alerts' && stats.suspiciousTransactions > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive ? 'text-indigo-100' : 'text-amber-400'
                  }`}
                >
                  {stats.suspiciousTransactions}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Academic Prototype Note */}
      <div className="border-t border-slate-800 px-5 py-4">
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Academic prototype · Fictional synthetic data by default · Flagged alerts require human
          review.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 fixed inset-y-0 left-0 z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/80"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top Context Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-800 bg-[#0B1120]/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0 truncate">
              <span className="hidden sm:inline text-slate-500">FraudShield AI</span>
              <span className="hidden sm:inline text-slate-600" aria-hidden="true">/</span>
              <span className="font-medium text-slate-100 truncate">{activeNavMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline text-xs text-slate-400 whitespace-nowrap">
              AI for Finance Prototype
            </span>
            <button
              type="button"
              onClick={handleLoadDemoData}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/60 hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Load Demo Data
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {activeNav === 'dashboard' && (
            <DashboardView
              transactions={transactions}
              stats={stats}
              onSelectTransaction={(tx) => setSelectedTxId(tx.transactionId)}
              onNavigate={handleNavigate}
              onLoadDemoData={handleLoadDemoData}
            />
          )}

          {activeNav === 'analyze' && (
            <AnalyzeTransactionView
              existingTransactions={transactions}
              onAddTransactions={handleAddTransactions}
              onSelectTransaction={(tx) => setSelectedTxId(tx.transactionId)}
            />
          )}

          {activeNav === 'alerts' && (
            <FraudAlertsView
              transactions={transactions}
              onSelectTransaction={(tx) => setSelectedTxId(tx.transactionId)}
              onUpdateStatus={handleUpdateAlertStatus}
              onLoadDemoData={handleLoadDemoData}
            />
          )}

          {activeNav === 'history' && (
            <TransactionHistoryView
              transactions={transactions}
              onSelectTransaction={(tx) => setSelectedTxId(tx.transactionId)}
              onLoadDemoData={handleLoadDemoData}
            />
          )}

          {activeNav === 'assistant' && <AiAssistantView transactions={transactions} />}

          {activeNav === 'reports' && (
            <ReportsView
              transactions={transactions}
              stats={stats}
              onSelectTransaction={(tx) => setSelectedTxId(tx.transactionId)}
              onLoadDemoData={handleLoadDemoData}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              aiHealth={aiHealth}
              transactionCount={transactions.length}
              onLoadDemoData={handleLoadDemoData}
              onClearDemoData={handleClearDemoData}
              onRefreshHealth={() => void refreshHealth()}
            />
          )}
        </main>
      </div>

      {/* Transaction Detail Inspection Drawer */}
      <TransactionDetailModal
        transaction={selectedTransaction}
        onClose={() => setSelectedTxId(null)}
        onUpdateStatus={handleUpdateAlertStatus}
      />
    </div>
  );
}
