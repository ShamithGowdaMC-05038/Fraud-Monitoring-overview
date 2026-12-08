import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Database,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { AiHealthStatus } from '../types/fraud';

interface SettingsViewProps {
  aiHealth: AiHealthStatus;
  transactionCount: number;
  onLoadDemoData: () => void;
  onClearDemoData: () => void;
  onRefreshHealth: () => void;
}

export function SettingsView({
  aiHealth,
  transactionCount,
  onLoadDemoData,
  onClearDemoData,
  onRefreshHealth,
}: SettingsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleLoadDemo = () => {
    onLoadDemoData();
    setConfirmClear(false);
    setFeedback('Loaded 32 fictional synthetic demo transactions.');
  };

  const handleClearData = () => {
    onClearDemoData();
    setConfirmClear(false);
    setFeedback('All stored transaction records have been cleared.');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800/80 pb-4">
        <h1 className="text-2xl font-semibold text-white">Settings & Project Documentation</h1>
        <p className="mt-1 text-sm text-slate-400">
          System configuration, risk methodology, data management, and academic project overview.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-xs text-indigo-200"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-indigo-300 hover:text-white font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Row 1: Application Info + AI Analysis Engine Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-white">Application Information</h2>
          </div>

          <dl className="divide-y divide-slate-800/80 text-sm">
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Application Name</dt>
              <dd className="font-medium text-white">FraudShield AI</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Tagline</dt>
              <dd className="text-slate-200">Detect. Analyze. Protect.</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Academic Subject</dt>
              <dd className="text-slate-200">AI for Finance — College Prototype</dd>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-4">
              <dt className="text-slate-400">Architecture</dt>
              <dd className="text-slate-200">Hybrid Rule Engine + Server-Side Gemini API</dd>
            </div>
          </dl>

          <p className="text-xs text-slate-400 leading-relaxed pt-1">
            Responsible AI Safeguard: This academic prototype uses fictional synthetic data by
            default, never requests banking passwords, card PINs, or CVVs, and never automatically
            blocks real financial transactions.
          </p>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">AI Analysis Status</h2>
            <button
              type="button"
              onClick={onRefreshHealth}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:text-white transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Check Status
            </button>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-400">Gemini Server Proxy</span>
              {aiHealth.configured ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Configured & Ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-medium text-amber-400">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Rule-Based Fallback Mode
                </span>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-400">Server Model</span>
              <span className="font-mono text-xs text-slate-200">{aiHealth.model}</span>
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="text-slate-400">Key Protection</span>
              <span className="text-xs text-slate-300">Server-side environment only</span>
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            Every transaction is evaluated by both our explainable rule-based anomaly detector and
            the Gemini API. If the AI service is temporarily unreachable, the system displays a
            graceful notice and retains full rule-based scoring and explanations.
          </p>
        </section>
      </div>

      {/* Row 2: Risk Classification Explanation + Data Management */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">Risk Classification Guide</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            FraudShield AI assigns a composite score from 0 to 100 blending deterministic anomaly
            rules (55%) with Gemini contextual assessment (45%). These bands are{' '}
            <strong className="text-slate-200">
              prototype risk categories, not verified statistical probabilities of fraud
            </strong>
            .
          </p>

          <div className="divide-y divide-slate-800/80 text-sm">
            <div className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-emerald-400">Low Risk (0–29)</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Activity matches expected amount, device, location, and channel baselines.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-300 whitespace-nowrap">Nominal</span>
            </div>
            <div className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-amber-400">Medium Risk (30–69)</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Moderate anomalies such as a new device or unusual spend jump; assign for secondary
                  analyst check.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-300 whitespace-nowrap">Review</span>
            </div>
            <div className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-red-400">High Risk (70–100)</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Multiple severe warning signs (e.g., impossible travel, VPN/emulator, rapid burst,
                  extreme deviation). Requires urgent human verification.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-300 whitespace-nowrap">Priority</span>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-indigo-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-white">Data Management</h2>
          </div>

          <p className="text-sm text-slate-300">
            Currently storing{' '}
            <strong className="font-mono text-white tabular-nums">{transactionCount}</strong>{' '}
            transaction records locally in your browser session.
          </p>
          <p className="text-xs text-slate-400 leading-relaxed">
            Use Load Demo Data to restore the 32 fictional synthetic transactions for live academic
            presentations without uploading real customer banking information.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleLoadDemo}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors whitespace-nowrap"
            >
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
              Load Demo Data
            </button>

            {!confirmClear ? (
              <button
                type="button"
                disabled={transactionCount === 0}
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2.5 text-xs font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Demo Data
              </button>
            ) : (
              <div className="inline-flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearData}
                  className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-500 whitespace-nowrap"
                >
                  Confirm Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:text-white whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* College Project Presentation: About Project Section */}
      <section
        id="about-project"
        className="rounded-xl border border-slate-800 bg-[#111827] p-6 space-y-6"
      >
        <div className="flex items-center gap-2.5 border-b border-slate-800 pb-4">
          <BookOpen className="h-5 w-5 text-indigo-400" aria-hidden="true" />
          <div>
            <p className="text-xs text-indigo-400 font-medium">About Project · AI for Finance</p>
            <h2 className="text-lg font-semibold text-white">
              AI-Powered Fraud Detection System
            </h2>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-white">Problem Statement</h3>
          <p className="text-sm text-slate-300 leading-relaxed max-w-4xl">
            Financial institutions process a large number of transactions, making it difficult to
            manually identify every unusual activity. This project demonstrates how AI can help
            identify suspicious financial transaction patterns.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          <div className="border-t border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-white mb-2.5">Objectives</h3>
            <ol className="space-y-1.5 list-decimal list-inside text-sm text-slate-300">
              <li>Analyze financial transactions.</li>
              <li>Identify unusual transaction patterns.</li>
              <li>Calculate fraud risk scores.</li>
              <li>Generate AI-powered explanations.</li>
              <li>Help users investigate suspicious activities.</li>
            </ol>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-white mb-2.5">How AI Is Used</h3>
            <ul className="space-y-1.5 text-sm text-slate-300">
              <li>• Gemini AI analyzes transaction information.</li>
              <li>• Anomaly detection identifies unusual patterns.</li>
              <li>• Risk scoring classifies transaction risk.</li>
              <li>• Natural language generation explains suspicious activity.</li>
            </ul>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <h3 className="text-sm font-semibold text-white mb-2.5">Benefits</h3>
            <ul className="space-y-1.5 text-sm text-slate-300">
              <li>• Faster transaction monitoring.</li>
              <li>• Early identification of unusual activity.</li>
              <li>• Reduced manual analysis.</li>
              <li>• Better investigation support.</li>
              <li>• Improved financial security awareness.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
