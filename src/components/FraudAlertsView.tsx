import { useState } from 'react';
import { CheckCircle2, Eye, ShieldAlert, XCircle } from 'lucide-react';
import type { AlertStatus, AnalyzedTransaction, RiskLevel } from '../types/fraud';
import { formatCurrency, formatDateTime } from '../utils/analytics';
import { AlertStatusText, RiskLevelText, RiskScoreMeter } from './RiskLabel';

interface FraudAlertsViewProps {
  transactions: AnalyzedTransaction[];
  onSelectTransaction: (tx: AnalyzedTransaction) => void;
  onUpdateStatus: (transactionId: string, status: AlertStatus) => void;
  onLoadDemoData: () => void;
}

type AlertFilter = 'ALL' | RiskLevel;

export function FraudAlertsView({
  transactions,
  onSelectTransaction,
  onUpdateStatus,
  onLoadDemoData,
}: FraudAlertsViewProps) {
  const [riskFilter, setRiskFilter] = useState<AlertFilter>('ALL');

  const counts = {
    ALL: transactions.length,
    HIGH: transactions.filter((t) => t.riskLevel === 'HIGH').length,
    MEDIUM: transactions.filter((t) => t.riskLevel === 'MEDIUM').length,
    LOW: transactions.filter((t) => t.riskLevel === 'LOW').length,
  };

  const filtered = transactions
    .filter((tx) => (riskFilter === 'ALL' ? true : tx.riskLevel === riskFilter))
    .sort((a, b) => b.riskScore - a.riskScore || new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  if (transactions.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#111827] px-8 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold text-white">No Fraud Alerts Available</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
          Load synthetic demo data or analyze transactions to review flagged risk alerts.
        </p>
        <button
          type="button"
          onClick={onLoadDemoData}
          className="mt-6 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 transition-colors"
        >
          Load Demo Data
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Fraud Alerts Queue</h1>
          <p className="mt-1 text-sm text-slate-400">
            Review risk classifications, inspect AI explanations, and record human analyst dispositions.
          </p>
        </div>

        {/* Filter Controls */}
        <div
          role="group"
          aria-label="Filter alerts by risk level"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#111827] p-1"
        >
          {(
            [
              { id: 'ALL', label: `All (${counts.ALL})` },
              { id: 'HIGH', label: `High Risk (${counts.HIGH})` },
              { id: 'MEDIUM', label: `Medium Risk (${counts.MEDIUM})` },
              { id: 'LOW', label: `Low Risk (${counts.LOW})` },
            ] as Array<{ id: AlertFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRiskFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                riskFilter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <section className="rounded-xl border border-slate-800 bg-[#111827]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                <th className="py-3.5 px-5">Transaction ID</th>
                <th className="py-3.5 px-4 text-right">Amount</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Date & Time</th>
                <th className="py-3.5 px-4">Risk Score</th>
                <th className="py-3.5 px-4">Risk Level</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-400">
                    No transactions match the selected risk filter.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr key={tx.transactionId} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectTransaction(tx)}
                        className="font-mono text-xs font-medium text-indigo-300 hover:text-indigo-200 hover:underline text-left"
                      >
                        {tx.transactionId}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-white tabular-nums whitespace-nowrap">
                      {formatCurrency(tx.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {tx.location}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                      {formatDateTime(tx.timestamp)}
                    </td>
                    <td className="py-3.5 px-4">
                      <RiskScoreMeter score={tx.riskScore} level={tx.riskLevel} />
                    </td>
                    <td className="py-3.5 px-4">
                      <RiskLevelText level={tx.riskLevel} />
                    </td>
                    <td className="py-3.5 px-4">
                      <AlertStatusText status={tx.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectTransaction(tx)}
                          className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/60 hover:text-white transition-colors"
                        >
                          View
                        </button>
                        <button
                          type="button"
                          title="Mark Under Investigation"
                          aria-label={`Mark ${tx.transactionId} Under Investigation`}
                          onClick={() => onUpdateStatus(tx.transactionId, 'Under Investigation')}
                          className={`rounded-md p-1.5 border transition-colors ${
                            tx.status === 'Under Investigation'
                              ? 'border-indigo-500 bg-indigo-600/20 text-indigo-300'
                              : 'border-slate-800 text-slate-400 hover:border-slate-700 hover:text-indigo-300'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Mark Reviewed"
                          aria-label={`Mark ${tx.transactionId} Reviewed`}
                          onClick={() => onUpdateStatus(tx.transactionId, 'Reviewed')}
                          className={`rounded-md p-1.5 border transition-colors ${
                            tx.status === 'Reviewed'
                              ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                              : 'border-slate-800 text-slate-400 hover:border-slate-700 hover:text-emerald-300'
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Mark False Positive"
                          aria-label={`Mark ${tx.transactionId} False Positive`}
                          onClick={() => onUpdateStatus(tx.transactionId, 'False Positive')}
                          className={`rounded-md p-1.5 border transition-colors ${
                            tx.status === 'False Positive'
                              ? 'border-slate-500 bg-slate-700/40 text-slate-200'
                              : 'border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                          }`}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
