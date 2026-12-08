import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileText,
  Info,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type { AnalyzedTransaction, DashboardStats, ReportFindings } from '../types/fraud';
import {
  buildRiskDistribution,
  extractTopPatterns,
  formatCurrency,
  formatDateTime,
} from '../utils/analytics';
import { requestReportFindings } from '../services/api';
import { downloadInvestigationReportPdf } from '../utils/pdfExport';
import { AlertStatusText, RiskLevelText } from './RiskLabel';

interface ReportsViewProps {
  transactions: AnalyzedTransaction[];
  stats: DashboardStats;
  onSelectTransaction: (tx: AnalyzedTransaction) => void;
  onLoadDemoData: () => void;
}

function buildDeterministicFindings(
  stats: DashboardStats,
  flagged: AnalyzedTransaction[],
  topPatternLabels: string[]
): ReportFindings {
  const topTx = flagged[0];
  const executiveSummary =
    stats.totalTransactions === 0
      ? 'No transactions are currently loaded.'
      : `FraudShield AI analyzed ${stats.totalTransactions} financial transactions totaling ${formatCurrency(
          stats.totalVolumeUsd
        )}. Of these, ${stats.suspiciousTransactions} (${
          stats.suspiciousPercentage
        }%) were flagged for elevated risk (${stats.highRiskTransactions} High Risk, ${
          stats.mediumRiskTransactions
        } Medium Risk), while ${
          stats.safeTransactions
        } remained within Low Risk baselines. All scores represent prototype anomaly classifications requiring human review.`;

  const keyFindings: string[] = [];
  if (topTx) {
    keyFindings.push(
      `Highest-risk transaction is ${topTx.transactionId} (${formatCurrency(
        topTx.amount
      )}, ${topTx.transactionType} in ${topTx.location}) with a prototype risk score of ${
        topTx.riskScore
      }/100.`
    );
  }
  if (topPatternLabels.length > 0) {
    keyFindings.push(
      `Most frequent suspicious anomaly drivers include: ${topPatternLabels.slice(0, 3).join('; ')}.`
    );
  }
  keyFindings.push(
    `Suspicious transactions account for ${formatCurrency(
      stats.suspiciousVolumeUsd
    )} of total analyzed volume (${formatCurrency(stats.totalVolumeUsd)}).`
  );
  keyFindings.push(
    'Large routine corporate transfers matching historical baselines remained classified as LOW risk, demonstrating contextual scoring rather than blanket amount filtering.'
  );

  const suggestedInvestigationSteps = [
    'Prioritize all HIGH-risk alerts (score 70–100) for immediate out-of-band account holder verification.',
    'Review rapid-velocity transfer clusters from the same sender ID for potential account takeover or structuring.',
    'Audit unrecognized device fingerprints, VPN/Tor exit traffic, and cross-border impossible travel indicators.',
    'Update alert dispositions (Under Investigation, Reviewed, or False Positive) to maintain an audit trail for model calibration.',
  ];

  return {
    executiveSummary,
    keyFindings,
    suggestedInvestigationSteps,
    generatedBy: 'rule-summary',
    generatedAt: new Date().toISOString(),
  };
}

export function ReportsView({
  transactions,
  stats,
  onSelectTransaction,
  onLoadDemoData,
}: ReportsViewProps) {
  const [aiFindings, setAiFindings] = useState<ReportFindings | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const riskDistribution = useMemo(() => buildRiskDistribution(transactions), [transactions]);
  const topPatterns = useMemo(() => extractTopPatterns(transactions), [transactions]);
  const flaggedTransactions = useMemo(
    () =>
      transactions
        .filter((t) => t.riskLevel !== 'LOW')
        .sort((a, b) => b.riskScore - a.riskScore),
    [transactions]
  );

  const deterministicFindings = useMemo(
    () =>
      buildDeterministicFindings(
        stats,
        flaggedTransactions,
        topPatterns.map((p) => p.pattern)
      ),
    [stats, flaggedTransactions, topPatterns]
  );

  const activeFindings = aiFindings ?? deterministicFindings;

  const handleGenerateAiFindings = async () => {
    setIsGenerating(true);
    setAiError(null);
    try {
      const { findings, error } = await requestReportFindings(
        stats,
        topPatterns,
        flaggedTransactions
      );
      if (error || !findings) {
        setAiError(
          error ||
            'Could not reach Gemini AI for report synthesis; deterministic analytical summary remains active.'
        );
      } else {
        setAiFindings(findings);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownloadPdf = () => {
    downloadInvestigationReportPdf({
      stats,
      riskDistribution,
      topPatterns,
      flaggedTransactions,
      findings: activeFindings,
    });
  };

  if (transactions.length === 0) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#111827] px-8 py-16 text-center">
        <FileText className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold text-white">No Data for Investigation Report</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
          Load synthetic demo data or analyze transactions to compile and export a PDF investigation report.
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
          <h1 className="text-2xl font-semibold text-white">Investigation Reports</h1>
          <p className="mt-1 text-sm text-slate-400">
            Compile structured fraud monitoring summaries and export formatted PDF reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isGenerating}
            onClick={handleGenerateAiFindings}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-200 hover:border-indigo-500/60 hover:text-white disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Generating AI Findings…
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                Generate AI Findings
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download PDF Report
          </button>
        </div>
      </div>

      {aiError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
          <p>{aiError}</p>
        </div>
      )}

      {/* Report Document Surface */}
      <article className="rounded-xl border border-slate-800 bg-[#111827] divide-y divide-slate-800">
        {/* Document Masthead */}
        <div className="p-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs text-indigo-400 font-medium">
              FraudShield AI · Academic Prototype Report
            </p>
            <h2 className="mt-1 text-xl font-semibold text-white">
              Financial Fraud Risk Investigation Summary
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Prepared on {formatDateTime(activeFindings.generatedAt)} · Source:{' '}
              {activeFindings.generatedBy === 'gemini'
                ? 'Gemini AI Executive Synthesis'
                : 'Deterministic Rule Summary (click Generate AI Findings for Gemini synthesis)'}
            </p>
          </div>
          <div className="flex items-start gap-2 max-w-sm text-xs text-slate-400">
            <Info className="h-4 w-4 shrink-0 text-indigo-400 mt-0.5" aria-hidden="true" />
            <span>
              Flagged records represent suspicious anomaly indicators requiring human verification,
              not confirmed fraud.
            </span>
          </div>
        </div>

        {/* Summary Metrics & Risk Distribution */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <h3 className="text-sm font-semibold text-white mb-4">1. Portfolio Metrics</h3>
            <dl className="grid grid-cols-2 gap-4">
              <div className="border-t border-slate-800 pt-3">
                <dt className="text-xs text-slate-400">Total Transactions Analyzed</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold text-white tabular-nums">
                  {stats.totalTransactions}
                </dd>
              </div>
              <div className="border-t border-slate-800 pt-3">
                <dt className="text-xs text-slate-400">Suspicious Transactions</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold text-amber-400 tabular-nums">
                  {stats.suspiciousTransactions}{' '}
                  <span className="text-sm font-normal text-slate-400">
                    ({stats.suspiciousPercentage}%)
                  </span>
                </dd>
              </div>
              <div className="border-t border-slate-800 pt-3">
                <dt className="text-xs text-slate-400">High-Risk Alerts</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold text-red-400 tabular-nums">
                  {stats.highRiskTransactions}
                </dd>
              </div>
              <div className="border-t border-slate-800 pt-3">
                <dt className="text-xs text-slate-400">Safe / Low-Risk</dt>
                <dd className="mt-1 font-mono text-2xl font-semibold text-emerald-400 tabular-nums">
                  {stats.safeTransactions}
                </dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-4">2. Risk Distribution</h3>
            <div className="space-y-4">
              {riskDistribution.map((band) => (
                <div key={band.level}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-300">{band.name}</span>
                    <span className="font-mono text-slate-200 tabular-nums">
                      {band.count} ({band.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-sm bg-slate-800 overflow-hidden">
                    <div
                      className="h-full transition-all duration-200"
                      style={{ width: `${band.percentage}%`, backgroundColor: band.color }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Most Common Suspicious Patterns */}
        <div className="p-6">
          <h3 className="text-sm font-semibold text-white mb-4">
            3. Most Common Suspicious Patterns
          </h3>
          {topPatterns.length === 0 ? (
            <p className="text-sm text-slate-400">No suspicious patterns detected.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {topPatterns.map((item) => (
                <div
                  key={item.pattern}
                  className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-2.5 text-sm"
                >
                  <span className="text-slate-200">{item.pattern}</span>
                  <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                    {item.count} alert{item.count > 1 ? 's' : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* AI-Generated Findings & Suggested Steps */}
        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div>
            <h3 className="text-sm font-semibold text-white mb-3">
              4. {activeFindings.generatedBy === 'gemini' ? 'AI-Generated Findings' : 'Analytical Findings'}
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">
              {activeFindings.executiveSummary}
            </p>
            <ul className="space-y-2 text-sm text-slate-300 leading-relaxed">
              {activeFindings.keyFindings.map((finding, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="text-indigo-400 font-bold" aria-hidden="true">•</span>
                  <span>{finding}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">
              5. Suggested Investigation Steps
            </h3>
            <ol className="space-y-2.5 list-decimal list-inside text-sm text-slate-300 leading-relaxed">
              {activeFindings.suggestedInvestigationSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        </div>

        {/* Important Flagged Transactions */}
        <div className="p-6">
          <h3 className="text-sm font-semibold text-white mb-4">
            6. Important Flagged Transactions ({flaggedTransactions.length})
          </h3>
          {flaggedTransactions.length === 0 ? (
            <p className="text-sm text-slate-400">No flagged transactions in dataset.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-medium text-slate-400">
                    <th className="py-2.5 pr-4">Transaction ID</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Location</th>
                    <th className="py-2.5 px-3">Risk</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {flaggedTransactions.slice(0, 10).map((tx) => (
                    <tr key={tx.transactionId} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-4 font-mono text-slate-100 whitespace-nowrap">
                        {tx.transactionId}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-white tabular-nums whitespace-nowrap">
                        {formatCurrency(tx.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                        {tx.transactionType}
                      </td>
                      <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                        {tx.location}
                      </td>
                      <td className="py-2.5 px-3">
                        <RiskLevelText level={tx.riskLevel} score={tx.riskScore} />
                      </td>
                      <td className="py-2.5 px-3">
                        <AlertStatusText status={tx.status} />
                      </td>
                      <td className="py-2.5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onSelectTransaction(tx)}
                          className="text-indigo-400 hover:text-indigo-300 font-medium whitespace-nowrap"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
