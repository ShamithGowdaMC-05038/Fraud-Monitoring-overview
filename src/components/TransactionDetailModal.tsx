import { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Info,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import type { AlertStatus, AnalyzedTransaction } from '../types/fraud';
import { formatCurrency, formatDateTime } from '../utils/analytics';
import { AlertStatusText, RiskLevelText } from './RiskLabel';

interface TransactionDetailModalProps {
  transaction: AnalyzedTransaction | null;
  onClose: () => void;
  onUpdateStatus: (transactionId: string, status: AlertStatus) => void;
}

export function TransactionDetailModal({
  transaction,
  onClose,
  onUpdateStatus,
}: TransactionDetailModalProps) {
  useEffect(() => {
    if (!transaction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [transaction, onClose]);

  if (!transaction) return null;

  const scoreColor =
    transaction.riskLevel === 'HIGH'
      ? 'text-red-400'
      : transaction.riskLevel === 'MEDIUM'
      ? 'text-amber-400'
      : 'text-emerald-400';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-detail-heading"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-slate-800 bg-[#0F172A] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Transaction Inspection</span>
              <span aria-hidden="true">·</span>
              <span>{transaction.transactionType}</span>
              {transaction.isFictionalDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-300">Fictional Demo Record</span>
                </>
              )}
            </div>
            <h2
              id="tx-detail-heading"
              className="mt-1 font-mono text-xl font-semibold text-white tabular-nums"
            >
              {transaction.transactionId}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction detail panel"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 text-slate-400 hover:border-slate-700 hover:bg-slate-800/70 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Top Score Summary Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-b border-slate-800 pb-6">
            <div>
              <p className="text-xs text-slate-400">Prototype Risk Score</p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className={`font-mono text-3xl font-semibold tabular-nums ${scoreColor}`}>
                  {transaction.riskScore}
                </span>
                <span className="font-mono text-xs text-slate-500">/ 100</span>
              </div>
              <div className="mt-1.5">
                <RiskLevelText level={transaction.riskLevel} />
              </div>
            </div>

            <div>
              <p className="text-xs text-slate-400">Transaction Amount</p>
              <p className="mt-1.5 font-mono text-2xl font-semibold text-white tabular-nums">
                {formatCurrency(transaction.amount)}
              </p>
              <p className="mt-1.5 text-xs text-slate-400">
                Rule: <span className="font-mono tabular-nums text-slate-200">{transaction.ruleScore}</span>
                {transaction.aiScore !== undefined && (
                  <>
                    {' · '}AI: <span className="font-mono tabular-nums text-slate-200">{transaction.aiScore}</span>
                  </>
                )}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-400">Review Status</p>
              <div className="mt-2">
                <AlertStatusText status={transaction.status} />
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Engine:{' '}
                <span className="text-slate-200">
                  {transaction.analysisSource === 'hybrid'
                    ? 'Rules + Gemini AI'
                    : transaction.analysisSource === 'synthetic-demo'
                    ? 'Synthetic Baseline'
                    : 'Rule Fallback'}
                </span>
              </p>
            </div>
          </div>

          {/* Responsible AI Prototype Notice */}
          <div className="flex items-start gap-3 rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs text-slate-300">
            <Info className="h-4 w-4 shrink-0 text-indigo-400 mt-0.5" aria-hidden="true" />
            <p className="leading-relaxed">
              Prototype risk categories (0–29 Low, 30–69 Medium, 70–100 High) highlight unusual
              patterns for analyst review — they are not verified probabilities of fraud and do not
              automatically block real transactions.
            </p>
          </div>

          {transaction.aiError && (
            <div className="flex items-start gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                AI analysis notice: {transaction.aiError} Explainable rule-based scoring has been retained.
              </p>
            </div>
          )}

          {/* Metadata Grid */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Transaction Metadata</h3>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm border-y border-slate-800 py-4">
              <div>
                <dt className="text-xs text-slate-400">Sender ID</dt>
                <dd className="mt-0.5 font-mono text-slate-100">{transaction.senderId}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Receiver ID</dt>
                <dd className="mt-0.5 font-mono text-slate-100">{transaction.receiverId}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Location</dt>
                <dd className="mt-0.5 text-slate-100">{transaction.location}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Date & Time</dt>
                <dd className="mt-0.5 font-mono text-slate-100 tabular-nums">
                  {formatDateTime(transaction.timestamp)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Device Information</dt>
                <dd className="mt-0.5 text-slate-100">{transaction.deviceInfo}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-400">Category</dt>
                <dd className="mt-0.5 text-slate-100">{transaction.category}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-400">Previous Transaction Context</dt>
                <dd className="mt-0.5 text-slate-200 leading-relaxed">
                  {transaction.previousTransactionInfo}
                </dd>
              </div>
            </dl>
          </div>

          {/* AI or Rule Fallback Explanation */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-2">
              {transaction.analysisSource === 'rule-based-fallback'
                ? 'Rule-Based Explanation (AI Fallback)'
                : 'AI-Generated Explanation'}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">{transaction.aiExplanation}</p>
          </div>

          {/* Suspicious Indicators */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-2.5">
              Suspicious Indicators & Rule Signals
            </h3>
            <ul className="space-y-2">
              {transaction.suspiciousIndicators.map((indicator, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm text-slate-300 leading-relaxed"
                >
                  <ShieldAlert
                    className={`h-4 w-4 shrink-0 mt-0.5 ${
                      transaction.riskLevel === 'HIGH'
                        ? 'text-red-400'
                        : transaction.riskLevel === 'MEDIUM'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{indicator}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Recommended Next Steps */}
          <div>
            <h3 className="text-sm font-semibold text-white mb-2.5">Recommended Next Steps</h3>
            <ol className="space-y-2 list-decimal list-inside text-sm text-slate-300 leading-relaxed">
              {transaction.recommendedSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="border-t border-slate-800 bg-[#0B1120] px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-400">Update Analyst Disposition</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateStatus(transaction.transactionId, 'Under Investigation')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  transaction.status === 'Under Investigation'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                Under Investigation
              </button>
              <button
                type="button"
                onClick={() => onUpdateStatus(transaction.transactionId, 'Reviewed')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  transaction.status === 'Reviewed'
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Reviewed
              </button>
              <button
                type="button"
                onClick={() => onUpdateStatus(transaction.transactionId, 'False Positive')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  transaction.status === 'False Positive'
                    ? 'bg-slate-600 text-white'
                    : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                False Positive
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
