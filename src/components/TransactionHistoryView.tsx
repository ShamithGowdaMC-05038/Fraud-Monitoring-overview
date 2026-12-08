import { useState } from 'react';
import { ArrowUpDown, History, Search } from 'lucide-react';
import type { AnalyzedTransaction, RiskLevel, TransactionType } from '../types/fraud';
import {
  filterAndSortTransactions,
  formatCurrency,
  formatDateTime,
  type HistoryQuery,
} from '../utils/analytics';
import { TRANSACTION_TYPES } from '../utils/fraudEngine';
import { AlertStatusText, RiskLevelText, RiskScoreMeter } from './RiskLabel';

interface TransactionHistoryViewProps {
  transactions: AnalyzedTransaction[];
  onSelectTransaction: (tx: AnalyzedTransaction) => void;
  onLoadDemoData: () => void;
}

export function TransactionHistoryView({
  transactions,
  onSelectTransaction,
  onLoadDemoData,
}: TransactionHistoryViewProps) {
  const [query, setQuery] = useState<HistoryQuery>({
    search: '',
    transactionType: 'ALL',
    riskLevel: 'ALL',
    sortBy: 'date',
    sortDir: 'desc',
  });

  if (transactions.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#111827] px-8 py-16 text-center">
        <History className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold text-white">Transaction History Is Empty</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
          Load the 32 fictional synthetic transactions or analyze a new transaction to populate this ledger.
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

  const results = filterAndSortTransactions(transactions, query);

  const toggleSort = (field: HistoryQuery['sortBy']) => {
    setQuery((prev) => ({
      ...prev,
      sortBy: field,
      sortDir: prev.sortBy === field && prev.sortDir === 'desc' ? 'asc' : 'desc',
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Transaction History</h1>
          <p className="mt-1 text-sm text-slate-400">
            Search, filter, and sort analyzed records · Showing{' '}
            <span className="font-mono text-slate-200 tabular-nums">{results.length}</span> of{' '}
            <span className="font-mono text-slate-200 tabular-nums">{transactions.length}</span>{' '}
            transactions.
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <section
        aria-label="Search and filter transaction history"
        className="rounded-xl border border-slate-800 bg-[#111827] p-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <label htmlFor="history-search" className="sr-only">
              Search by transaction ID, account, or location
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="history-search"
              type="search"
              value={query.search}
              onChange={(e) => setQuery((p) => ({ ...p, search: e.target.value }))}
              placeholder="Search by Transaction ID, Sender, Receiver, or Location…"
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] pl-10 pr-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="history-type-filter" className="sr-only">
              Filter by transaction type
            </label>
            <select
              id="history-type-filter"
              value={query.transactionType}
              onChange={(e) =>
                setQuery((p) => ({
                  ...p,
                  transactionType: e.target.value as 'ALL' | TransactionType,
                }))
              }
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Transaction Types</option>
              {TRANSACTION_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="history-risk-filter" className="sr-only">
              Filter by risk level
            </label>
            <select
              id="history-risk-filter"
              value={query.riskLevel}
              onChange={(e) =>
                setQuery((p) => ({ ...p, riskLevel: e.target.value as 'ALL' | RiskLevel }))
              }
              className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="ALL">All Risk Levels</option>
              <option value="HIGH">High Risk</option>
              <option value="MEDIUM">Medium Risk</option>
              <option value="LOW">Low Risk</option>
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleSort('amount')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                query.sortBy === 'amount'
                  ? 'border-indigo-500 bg-indigo-600/20 text-indigo-200'
                  : 'border-slate-700 bg-[#0B1120] text-slate-300 hover:text-white'
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              Amount
            </button>
            <button
              type="button"
              onClick={() => toggleSort('date')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                query.sortBy === 'date'
                  ? 'border-indigo-500 bg-indigo-600/20 text-indigo-200'
                  : 'border-slate-700 bg-[#0B1120] text-slate-300 hover:text-white'
              }`}
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              Date
            </button>
          </div>
        </div>
      </section>

      {/* Ledger Table */}
      <section className="rounded-xl border border-slate-800 bg-[#111827]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                <th className="py-3.5 px-5">Transaction ID</th>
                <th className="py-3.5 px-4">Type</th>
                <th className="py-3.5 px-4">Sender / Receiver</th>
                <th className="py-3.5 px-4 text-right">Amount</th>
                <th className="py-3.5 px-4">Location</th>
                <th className="py-3.5 px-4">Date & Time</th>
                <th className="py-3.5 px-4">Risk Score</th>
                <th className="py-3.5 px-4">Risk Level</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-sm">
              {results.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-sm text-slate-400">
                    No transactions match your search or filter criteria.
                  </td>
                </tr>
              ) : (
                results.map((tx) => (
                  <tr key={tx.transactionId} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-5 whitespace-nowrap">
                      <span className="font-mono text-xs font-medium text-slate-100">
                        {tx.transactionId}
                      </span>
                      {tx.isFictionalDemo && (
                        <span className="block text-[11px] text-slate-500">Fictional sample</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-300 whitespace-nowrap">
                      {tx.transactionType}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                      <span className="text-slate-200">{tx.senderId}</span>
                      <span className="mx-1.5 text-slate-600">→</span>
                      <span>{tx.receiverId}</span>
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
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectTransaction(tx)}
                        className="rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500/60 hover:text-white transition-colors"
                      >
                        Inspect
                      </button>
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
