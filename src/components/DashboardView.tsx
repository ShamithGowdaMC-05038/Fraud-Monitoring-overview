import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Database, FileSearch } from 'lucide-react';
import type { AnalyzedTransaction, DashboardStats, NavSection } from '../types/fraud';
import {
  buildCategoryBreakdown,
  buildRiskDistribution,
  buildTimeSeries,
  formatCurrency,
  formatDateTime,
} from '../utils/analytics';
import { AlertStatusText, RiskLevelText, RiskScoreMeter } from './RiskLabel';

interface DashboardViewProps {
  transactions: AnalyzedTransaction[];
  stats: DashboardStats;
  onSelectTransaction: (tx: AnalyzedTransaction) => void;
  onNavigate: (section: NavSection) => void;
  onLoadDemoData: () => void;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#0F172A',
  border: '1px solid #1E293B',
  borderRadius: '8px',
  color: '#F1F5F9',
  fontSize: '12px',
};

export function DashboardView({
  transactions,
  stats,
  onSelectTransaction,
  onNavigate,
  onLoadDemoData,
}: DashboardViewProps) {
  if (transactions.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#111827] px-8 py-16 text-center">
        <Database className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold text-white">No Transactions Loaded</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-400 leading-relaxed">
          Load the 32 fictional synthetic demo transactions to populate analytics and fraud alerts,
          or analyze a custom transaction or CSV file.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onLoadDemoData}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors whitespace-nowrap"
          >
            Load Demo Data
          </button>
          <button
            type="button"
            onClick={() => onNavigate('analyze')}
            className="rounded-lg border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Analyze Transaction
          </button>
        </div>
      </div>
    );
  }

  const timeSeries = buildTimeSeries(transactions);
  const riskDistribution = buildRiskDistribution(transactions);
  const categoryData = buildCategoryBreakdown(transactions);
  const recentAlerts = transactions
    .filter((t) => t.riskLevel !== 'LOW')
    .sort((a, b) => b.riskScore - a.riskScore || new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6);

  const hasSyntheticRows = transactions.some((t) => t.isFictionalDemo);

  return (
    <div className="space-y-6">
      {/* Subtle Academic Dataset Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Fraud Monitoring Overview</h1>
          <p className="mt-1 text-sm text-slate-400">
            Live portfolio risk telemetry across {stats.totalTransactions} analyzed transactions
            {hasSyntheticRows ? ' · Includes clearly labeled fictional synthetic demo data' : ''}.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('analyze')}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
            Analyze Transaction
          </button>
        </div>
      </div>

      {/* 5-Column KPI Strip */}
      <section aria-label="Key fraud detection metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs text-slate-400">Total Analyzed</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-white tabular-nums" data-testid="kpi-total">
            {stats.totalTransactions}
          </p>
          <p className="mt-2 text-xs text-slate-400 font-mono tabular-nums">
            {formatCurrency(stats.totalVolumeUsd)} volume
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs text-slate-400">Suspicious Alerts</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-amber-400 tabular-nums" data-testid="kpi-suspicious">
            {stats.suspiciousTransactions}
          </p>
          <p className="mt-2 text-xs text-slate-400 font-mono tabular-nums">
            {formatCurrency(stats.suspiciousVolumeUsd)} flagged
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs text-slate-400">High-Risk Alerts</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-red-400 tabular-nums" data-testid="kpi-high">
            {stats.highRiskTransactions}
          </p>
          <p className="mt-2 text-xs text-slate-400">Score 70–100 · Review</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs text-slate-400">Safe Transactions</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-400 tabular-nums" data-testid="kpi-safe">
            {stats.safeTransactions}
          </p>
          <p className="mt-2 text-xs text-slate-400">Score 0–29 · Nominal</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs text-slate-400">Suspicious Rate</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-indigo-400 tabular-nums" data-testid="kpi-rate">
            {stats.suspiciousPercentage}%
          </p>
          <p className="mt-2 text-xs text-slate-400">Prototype flag ratio</p>
        </div>
      </section>

      {/* Primary Charts Row: Volume Over Time + Fraudulent vs Legitimate */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Transaction Volume Over Time</h2>
              <p className="text-xs text-slate-400 mt-0.5">Daily analyzed dollar volume (USD)</p>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {timeSeries.length} active days
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeries} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="volumeFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="#64748B"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(value: unknown) => [formatCurrency(Number(value)), 'Volume']}
                />
                <Area
                  type="monotone"
                  dataKey="totalVolume"
                  stroke="#6366F1"
                  strokeWidth={2}
                  fill="url(#volumeFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Suspicious vs. Legitimate Transactions</h2>
              <p className="text-xs text-slate-400 mt-0.5">Daily transaction count split by risk state</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={timeSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#94A3B8' }} />
                <Bar dataKey="legitimateCount" name="Legitimate (Low)" stackId="a" fill="#22C55E" radius={[0, 0, 2, 2]} />
                <Bar dataKey="suspiciousCount" name="Suspicious (Med/High)" stackId="a" fill="#EF4444" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Secondary Charts Row: Risk Distribution + Transaction Categories + Suspicious Activity Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-sm font-semibold text-white">Fraud Risk Distribution</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-3">Prototype bands (not fraud probability)</p>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={riskDistribution}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                >
                  {riskDistribution.map((entry) => (
                    <Cell key={entry.level} fill={entry.color} stroke="#111827" strokeWidth={2} />
                  ))}
                </Pie>
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-3">
            {riskDistribution.map((item) => (
              <div key={item.level} className="flex items-center justify-between text-xs">
                <span className="text-slate-300">{item.name}</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {item.count} ({item.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-sm font-semibold text-white">Transaction Categories</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-3">Total vs. flagged activity per category</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData.slice(0, 6)}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 6, bottom: 0 }}
              >
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="category"
                  stroke="#94A3B8"
                  fontSize={11}
                  width={116}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Bar dataKey="legitimate" name="Safe" stackId="cat" fill="#3B82F6" />
                <Bar dataKey="suspicious" name="Suspicious" stackId="cat" fill="#F59E0B" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-sm font-semibold text-white">Suspicious Activity Trends</h2>
          <p className="text-xs text-slate-400 mt-0.5 mb-3">Daily average prototype risk score</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={timeSeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" stroke="#64748B" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748B" fontSize={11} domain={[0, 100]} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(value: unknown) => [`${value} / 100`, 'Avg Risk Score']}
                />
                <Line
                  type="monotone"
                  dataKey="avgRiskScore"
                  name="Avg Risk Score"
                  stroke="#A855F7"
                  strokeWidth={2.2}
                  dot={{ r: 3, fill: '#A855F7', strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Recent Fraud Alerts Table */}
      <section className="rounded-xl border border-slate-800 bg-[#111827]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent High-Priority Fraud Alerts</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Suspicious patterns requiring human analyst review
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('alerts')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors whitespace-nowrap"
          >
            View All Alerts
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentAlerts.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-400">
            No medium or high-risk alerts currently flagged.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                  <th className="py-3 px-5">Transaction ID</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Risk Score</th>
                  <th className="py-3 px-4">Classification</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-sm">
                {recentAlerts.map((tx) => (
                  <tr
                    key={tx.transactionId}
                    className="hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-5 font-mono text-xs text-slate-100 whitespace-nowrap">
                      {tx.transactionId}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {tx.location}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                      {formatDateTime(tx.timestamp)}
                    </td>
                    <td className="py-3 px-4">
                      <RiskScoreMeter score={tx.riskScore} level={tx.riskLevel} />
                    </td>
                    <td className="py-3 px-4">
                      <RiskLevelText level={tx.riskLevel} />
                    </td>
                    <td className="py-3 px-4">
                      <AlertStatusText status={tx.status} />
                    </td>
                    <td className="py-3 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectTransaction(tx)}
                        className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/60 hover:text-white transition-colors whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
