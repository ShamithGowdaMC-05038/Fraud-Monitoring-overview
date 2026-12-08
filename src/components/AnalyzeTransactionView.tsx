import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Info,
  Loader2,
  ShieldAlert,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  AnalyzedTransaction,
  CsvParseResult,
  TransactionInput,
  TransactionType,
} from '../types/fraud';
import {
  TRANSACTION_TYPES,
  evaluateTransactionRules,
  mergeHybridAnalysis,
  validateTransactionInput,
} from '../utils/fraudEngine';
import { generateSampleCsv, parseTransactionsCsv } from '../utils/csvParser';
import { requestAiTransactionAnalysis } from '../services/api';
import { formatCurrency } from '../utils/analytics';
import { RiskLevelText } from './RiskLabel';

interface AnalyzeTransactionViewProps {
  existingTransactions: AnalyzedTransaction[];
  onAddTransactions: (newTxs: AnalyzedTransaction[]) => void;
  onSelectTransaction: (tx: AnalyzedTransaction) => void;
}

const INITIAL_FORM = {
  transactionId: '',
  amount: '',
  senderId: '',
  receiverId: '',
  transactionType: 'Card Purchase' as TransactionType,
  location: '',
  timestamp: new Date().toISOString().slice(0, 16),
  deviceInfo: '',
  previousTransactionInfo: '',
};

const PRESET_SCENARIOS: Array<{
  label: string;
  values: typeof INITIAL_FORM;
}> = [
  {
    label: 'High-Risk Offshore Wire',
    values: {
      transactionId: `TXN-2026-${Math.floor(7000 + Math.random() * 2000)}`,
      amount: '17400',
      senderId: 'ACC-44820',
      receiverId: 'EXT-OFFSHORE-882',
      transactionType: 'International Transfer',
      location: 'Lagos, Nigeria',
      timestamp: '2026-12-07T02:45',
      deviceInfo: 'Unrecognized Linux Browser · VPN Proxy',
      previousTransactionInfo:
        'Domestic only retail user based in Chicago; average spend $210; first international transfer',
    },
  },
  {
    label: 'Large Routine Corporate ACH',
    values: {
      transactionId: `TXN-2026-${Math.floor(7000 + Math.random() * 2000)}`,
      amount: '19200',
      senderId: 'ACC-CORP-9012',
      receiverId: 'SUPPLIER-APEX-MFG',
      transactionType: 'ACH Transfer',
      location: 'Boston, USA',
      timestamp: '2026-12-07T10:30',
      deviceInfo: 'Corporate MacBook Pro · Hardware MFA',
      previousTransactionInfo:
        'Recurring regular supplier invoice around $19,000 monthly; verified vendor; consistent with history',
    },
  },
  {
    label: 'Unfamiliar Device & Velocity',
    values: {
      transactionId: `TXN-2026-${Math.floor(7000 + Math.random() * 2000)}`,
      amount: '3850',
      senderId: 'ACC-61204',
      receiverId: 'CRYPTO-QUICK-44',
      transactionType: 'Crypto Exchange',
      location: 'Miami, USA',
      timestamp: '2026-12-07T23:15',
      deviceInfo: 'New Device · Android Chrome',
      previousTransactionInfo:
        'Usually in Seattle; average spend $340; multiple transactions within 10 min; never used crypto',
    },
  },
];

export function AnalyzeTransactionView({
  existingTransactions,
  onAddTransactions,
  onSelectTransaction,
}: AnalyzeTransactionViewProps) {
  const [activeTab, setActiveTab] = useState<'single' | 'csv'>('single');

  // Single Transaction Form State
  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [latestResult, setLatestResult] = useState<AnalyzedTransaction | null>(null);

  // CSV Batch Upload State
  const [csvFileName, setCsvFileName] = useState<string>('');
  const [csvResult, setCsvResult] = useState<CsvParseResult | null>(null);
  const [isBatchAnalyzing, setIsBatchAnalyzing] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  const [batchCompleted, setBatchCompleted] = useState<AnalyzedTransaction[]>([]);

  const handleFieldChange = (field: keyof typeof INITIAL_FORM, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const applyPreset = (presetIndex: number) => {
    const preset = PRESET_SCENARIOS[presetIndex];
    const uniqueSuffix = Math.floor(1000 + Math.random() * 8999);
    setForm({
      ...preset.values,
      transactionId: `TXN-2026-${uniqueSuffix}`,
    });
    setFieldErrors({});
  };

  const handleAnalyzeSingle = async (e: FormEvent) => {
    e.preventDefault();

    const parsedInput: Partial<TransactionInput> = {
      transactionId: form.transactionId.trim(),
      amount: form.amount.trim() === '' ? Number.NaN : Number(form.amount),
      senderId: form.senderId.trim(),
      receiverId: form.receiverId.trim(),
      transactionType: form.transactionType,
      location: form.location.trim(),
      timestamp: form.timestamp,
      deviceInfo: form.deviceInfo.trim(),
      previousTransactionInfo: form.previousTransactionInfo.trim(),
    };

    const errors = validateTransactionInput(parsedInput);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const validInput: TransactionInput = {
      transactionId: parsedInput.transactionId!,
      amount: Number(parsedInput.amount),
      senderId: parsedInput.senderId!,
      receiverId: parsedInput.receiverId!,
      transactionType: parsedInput.transactionType!,
      location: parsedInput.location!,
      timestamp: new Date(parsedInput.timestamp!).toISOString(),
      deviceInfo: parsedInput.deviceInfo!,
      previousTransactionInfo: parsedInput.previousTransactionInfo!,
    };

    setIsAnalyzing(true);
    setFieldErrors({});

    try {
      // Step 1: Deterministic explainable rule-based analysis
      const ruleResult = evaluateTransactionRules(validInput, existingTransactions);

      // Step 2: Server-side Gemini AI contextual analysis
      const { payload, error } = await requestAiTransactionAnalysis(validInput, ruleResult);

      // Step 3: Merge hybrid result (gracefully falls back to rule-based if AI fails)
      const analyzed = mergeHybridAnalysis(validInput, ruleResult, payload, error);

      setLatestResult(analyzed);
      onAddTransactions([analyzed]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDownloadSampleCsv = () => {
    const csvContent = generateSampleCsv();
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fraudshield-sample-transactions.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    setBatchCompleted([]);
    const text = await file.text();
    const parsed = parseTransactionsCsv(text);
    setCsvResult(parsed);
  };

  const handleAnalyzeCsvBatch = async () => {
    if (!csvResult || csvResult.validRows.length === 0) return;

    setIsBatchAnalyzing(true);
    setBatchCompleted([]);
    setBatchProgress({ done: 0, total: csvResult.validRows.length });

    const runningPool = [...existingTransactions];
    const results: AnalyzedTransaction[] = [];

    try {
      for (let i = 0; i < csvResult.validRows.length; i++) {
        const row = csvResult.validRows[i];
        const ruleResult = evaluateTransactionRules(row, runningPool);
        // Call Gemini AI for up to 10 rows directly so batch remains responsive; larger batches fall back cleanly to rules on rows > 10
        let analyzed: AnalyzedTransaction;
        if (i < 10) {
          const { payload, error } = await requestAiTransactionAnalysis(row, ruleResult);
          analyzed = mergeHybridAnalysis(row, ruleResult, payload, error);
        } else {
          analyzed = mergeHybridAnalysis(
            row,
            ruleResult,
            null,
            'Batch size > 10 rows: scored immediately with explainable rule-based engine.'
          );
        }
        results.push(analyzed);
        runningPool.unshift(analyzed);
        setBatchProgress({ done: i + 1, total: csvResult.validRows.length });
      }

      setBatchCompleted(results);
      onAddTransactions(results);
    } finally {
      setIsBatchAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">Transaction Analysis Engine</h1>
          <p className="mt-1 text-sm text-slate-400">
            Hybrid explainable anomaly scoring paired with Google Gemini contextual reasoning.
          </p>
        </div>

        {/* Mode Switcher */}
        <div
          role="tablist"
          aria-label="Analysis input mode"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#111827] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'single'}
            onClick={() => setActiveTab('single')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'single'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Single Transaction
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'csv'}
            onClick={() => setActiveTab('csv')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeTab === 'csv'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            CSV Batch Upload
          </button>
        </div>
      </div>

      {activeTab === 'single' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Form Column */}
          <section className="xl:col-span-7 rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
              <h2 className="text-sm font-semibold text-white">Transaction Details</h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400">Test presets:</span>
                {PRESET_SCENARIOS.map((preset, idx) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(idx)}
                    className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:border-indigo-500/60 hover:text-white transition-colors whitespace-nowrap"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleAnalyzeSingle} noValidate className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="tx-id" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Transaction ID
                  </label>
                  <input
                    id="tx-id"
                    type="text"
                    value={form.transactionId}
                    onChange={(e) => handleFieldChange('transactionId', e.target.value)}
                    placeholder="e.g. TXN-2026-9041"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  {fieldErrors.transactionId && (
                    <p className="mt-1 text-xs text-red-400" role="alert">
                      {fieldErrors.transactionId}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-amount" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Transaction Amount (USD)
                  </label>
                  <input
                    id="tx-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={form.amount}
                    onChange={(e) => handleFieldChange('amount', e.target.value)}
                    placeholder="e.g. 4250.00"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 tabular-nums focus:border-indigo-500 focus:outline-none"
                  />
                  {fieldErrors.amount && (
                    <p className="mt-1 text-xs text-red-400" role="alert">
                      {fieldErrors.amount}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-sender" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Sender ID
                  </label>
                  <input
                    id="tx-sender"
                    type="text"
                    value={form.senderId}
                    onChange={(e) => handleFieldChange('senderId', e.target.value)}
                    placeholder="e.g. ACC-44820"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  {fieldErrors.senderId && (
                    <p className="mt-1 text-xs text-red-400" role="alert">
                      {fieldErrors.senderId}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-receiver" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Receiver ID
                  </label>
                  <input
                    id="tx-receiver"
                    type="text"
                    value={form.receiverId}
                    onChange={(e) => handleFieldChange('receiverId', e.target.value)}
                    placeholder="e.g. EXT-OFFSHORE-882"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  {fieldErrors.receiverId && (
                    <p className="mt-1 text-xs text-red-400" role="alert">
                      {fieldErrors.receiverId}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-type" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Transaction Type
                  </label>
                  <select
                    id="tx-type"
                    value={form.transactionType}
                    onChange={(e) => handleFieldChange('transactionType', e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  >
                    {TRANSACTION_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.transactionType && (
                    <p className="mt-1 text-xs text-red-400" role="alert">
                      {fieldErrors.transactionType}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-location" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Transaction Location
                  </label>
                  <input
                    id="tx-location"
                    type="text"
                    value={form.location}
                    onChange={(e) => handleFieldChange('location', e.target.value)}
                    placeholder="e.g. Lagos, Nigeria or New York, USA"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  {fieldErrors.location && (
                    <p className="mt-1 text-xs text-red-400" role="alert">
                      {fieldErrors.location}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-time" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Transaction Date & Time
                  </label>
                  <input
                    id="tx-time"
                    type="datetime-local"
                    value={form.timestamp}
                    onChange={(e) => handleFieldChange('timestamp', e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 font-mono text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                  {fieldErrors.timestamp && (
                    <p className="mt-1 text-xs text-red-400" role="alert">
                      {fieldErrors.timestamp}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="tx-device" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Device Information
                  </label>
                  <input
                    id="tx-device"
                    type="text"
                    value={form.deviceInfo}
                    onChange={(e) => handleFieldChange('deviceInfo', e.target.value)}
                    placeholder="e.g. iPhone 16 Trusted or Unrecognized VPN Browser"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                  {fieldErrors.deviceInfo && (
                    <p className="mt-1 text-xs text-red-400" role="alert">
                      {fieldErrors.deviceInfo}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="tx-prev" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Previous Transaction Information & Account Baseline
                </label>
                <textarea
                  id="tx-prev"
                  rows={3}
                  value={form.previousTransactionInfo}
                  onChange={(e) => handleFieldChange('previousTransactionInfo', e.target.value)}
                  placeholder="Describe typical spend range, usual location, recurring vendors, or rapid recent transfers (e.g. 'Average spend $180 in Chicago; domestic only; never used crypto')."
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                {fieldErrors.previousTransactionInfo && (
                  <p className="mt-1 text-xs text-red-400" role="alert">
                    {fieldErrors.previousTransactionInfo}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-xs text-slate-400">
                  Do not enter real banking passwords, card PINs, or CVVs.
                </p>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setForm(INITIAL_FORM);
                      setFieldErrors({});
                    }}
                    className="rounded-lg border border-slate-700 px-4 py-2.5 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    Clear Form
                  </button>
                  <button
                    type="submit"
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Analyzing…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        Analyze Transaction
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* Analysis Result Column */}
          <section className="xl:col-span-5 rounded-xl border border-slate-800 bg-[#111827] p-6">
            <h2 className="text-sm font-semibold text-white pb-4 border-b border-slate-800">
              Analysis Output
            </h2>

            {isAnalyzing ? (
              <div className="py-16 text-center space-y-3">
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-indigo-400" aria-hidden="true" />
                <p className="text-sm font-medium text-white">Running Hybrid Fraud Analysis</p>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  Evaluating deterministic anomaly rules and requesting Gemini contextual reasoning…
                </p>
              </div>
            ) : !latestResult ? (
              <div className="py-12 text-center space-y-3">
                <ShieldAlert className="mx-auto h-9 w-9 text-slate-600" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-200">Ready for Transaction Evaluation</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Enter transaction attributes or select a test preset, then click{' '}
                  <span className="text-slate-200 font-medium">Analyze Transaction</span> to view
                  the hybrid risk score, suspicious indicators, AI explanation, and next steps.
                </p>
                <div className="pt-4 border-t border-slate-800/80 text-left space-y-1.5 text-xs text-slate-400">
                  <p className="font-medium text-slate-300">Prototype Risk Interpretation</p>
                  <p>
                    <span className="text-emerald-400 font-mono">0–29</span> Low Risk ·{' '}
                    <span className="text-amber-400 font-mono">30–69</span> Medium Risk ·{' '}
                    <span className="text-red-400 font-mono">70–100</span> High Risk
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-5" data-testid="analysis-result-panel">
                {/* Score Banner */}
                <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <p className="text-xs text-slate-400">Transaction ID</p>
                    <p className="font-mono text-base font-semibold text-white mt-0.5">
                      {latestResult.transactionId}
                    </p>
                    <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
                      {formatCurrency(latestResult.amount)} · {latestResult.transactionType}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-400">Fraud Risk Score</p>
                    <p
                      className={`font-mono text-3xl font-semibold tabular-nums mt-0.5 ${
                        latestResult.riskLevel === 'HIGH'
                          ? 'text-red-400'
                          : latestResult.riskLevel === 'MEDIUM'
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                      }`}
                    >
                      {latestResult.riskScore}
                      <span className="text-xs text-slate-500 font-normal"> / 100</span>
                    </p>
                    <div className="mt-1 flex justify-end">
                      <RiskLevelText level={latestResult.riskLevel} />
                    </div>
                  </div>
                </div>

                {/* Hybrid Breakdown */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    Rule Engine Score:{' '}
                    <strong className="font-mono text-slate-200 tabular-nums">
                      {latestResult.ruleScore}/100
                    </strong>
                  </span>
                  <span>
                    AI Assessment:{' '}
                    <strong className="font-mono text-slate-200 tabular-nums">
                      {latestResult.aiScore !== undefined ? `${latestResult.aiScore}/100` : 'Fallback'}
                    </strong>
                  </span>
                  <span>
                    Mode:{' '}
                    <strong className="text-slate-200">
                      {latestResult.analysisSource === 'hybrid' ? 'Hybrid (Rules + Gemini)' : 'Rule-Based Fallback'}
                    </strong>
                  </span>
                </div>

                {latestResult.aiError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-medium text-amber-100">AI Service Fallback Active</p>
                      <p className="mt-0.5 leading-relaxed">
                        {latestResult.aiError} Full explainable rule-based analysis has been retained.
                      </p>
                    </div>
                  </div>
                )}

                {/* Prototype Disclaimer */}
                <div className="flex items-start gap-2.5 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs text-slate-300">
                  <Info className="h-4 w-4 shrink-0 text-indigo-400 mt-0.5" aria-hidden="true" />
                  <span>
                    Prototype risk categories (0–29 Low, 30–69 Medium, 70–100 High) are not verified
                    probabilities of fraud. Flagged transactions require human review.
                  </span>
                </div>

                {/* AI or Rule Fallback Explanation */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-200 mb-1.5">
                    {latestResult.analysisSource === 'rule-based-fallback'
                      ? 'Rule-Based Explanation (AI Fallback)'
                      : 'AI-Generated Explanation'}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {latestResult.aiExplanation}
                  </p>
                </div>

                {/* Suspicious Indicators */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-200 mb-2">
                    Suspicious Indicators
                  </h3>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {latestResult.suspiciousIndicators.map((ind, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-relaxed">
                        <span className="text-indigo-400 font-bold" aria-hidden="true">•</span>
                        <span>{ind}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Recommended Next Steps */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-200 mb-2">
                    Recommended Next Steps
                  </h3>
                  <ol className="space-y-1.5 list-decimal list-inside text-xs text-slate-300 leading-relaxed">
                    {latestResult.recommendedSteps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Added to Dashboard & History
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectTransaction(latestResult)}
                    className="text-xs font-medium text-indigo-400 hover:text-indigo-300 whitespace-nowrap"
                  >
                    Open Full Inspection
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* CSV Batch Upload Tab */
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-800 bg-[#111827] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-white">Upload Transaction CSV</h2>
                <p className="text-xs text-slate-400 mt-1">
                  Required columns: transactionId, amount, senderId, receiverId, transactionType,
                  location, timestamp, deviceInfo, previousTransactionInfo.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleCsv}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:border-indigo-500/60 hover:text-white transition-colors whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Sample CSV
              </button>
            </div>

            <div className="mt-5">
              <label
                htmlFor="csv-upload-input"
                className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-[#0B1120] px-6 py-10 text-center cursor-pointer hover:border-indigo-500/70 transition-colors"
              >
                <Upload className="h-8 w-8 text-indigo-400" aria-hidden="true" />
                <span className="mt-3 text-sm font-medium text-white">
                  {csvFileName ? `Selected: ${csvFileName}` : 'Choose a CSV file to validate and preview'}
                </span>
                <span className="mt-1 text-xs text-slate-400">
                  Synthetic data only · Supports RFC 4180 quoted CSV files
                </span>
                <input
                  id="csv-upload-input"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFileSelected}
                  className="sr-only"
                />
              </label>
            </div>

            {/* Validation Issues */}
            {csvResult && csvResult.issues.length > 0 && (
              <div className="mt-5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                  <AlertTriangle className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span>
                    Found {csvResult.issues.length} validation issue{csvResult.issues.length > 1 ? 's' : ''}
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-xs text-amber-100/90 max-h-36 overflow-y-auto">
                  {csvResult.issues.map((issue, idx) => (
                    <li key={idx}>
                      Row {issue.rowNumber} ({issue.field}): {issue.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Valid Row Preview */}
            {csvResult && csvResult.validRows.length > 0 && (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Transaction Preview ({csvResult.validRows.length} valid row
                      {csvResult.validRows.length > 1 ? 's' : ''})
                    </h3>
                    <p className="text-xs text-slate-400">
                      Review validated rows before running hybrid fraud detection.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isBatchAnalyzing}
                    onClick={handleAnalyzeCsvBatch}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-60 transition-colors whitespace-nowrap"
                  >
                    {isBatchAnalyzing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        Analyzing {batchProgress?.done ?? 0}/{batchProgress?.total ?? 0}…
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Analyze {csvResult.validRows.length} Transactions
                      </>
                    )}
                  </button>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-800">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-900/60 text-xs text-slate-400">
                        <th className="py-2.5 px-4">Transaction ID</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Location</th>
                        <th className="py-2.5 px-4">Device</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 text-xs">
                      {csvResult.validRows.map((row) => (
                        <tr key={row.transactionId}>
                          <td className="py-2.5 px-4 font-mono text-slate-100 whitespace-nowrap">
                            {row.transactionId}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-white tabular-nums whitespace-nowrap">
                            {formatCurrency(row.amount)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                            {row.transactionType}
                          </td>
                          <td className="py-2.5 px-3 text-slate-300 whitespace-nowrap">
                            {row.location}
                          </td>
                          <td className="py-2.5 px-4 text-slate-400 truncate max-w-[240px]">
                            {row.deviceInfo}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Completed Batch Results */}
            {batchCompleted.length > 0 && (
              <div className="mt-6 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    Analyzed {batchCompleted.length} uploaded transactions and updated dashboard metrics.
                  </span>
                  <span className="font-mono text-xs text-emerald-200 tabular-nums">
                    {batchCompleted.filter((t) => t.riskLevel !== 'LOW').length} suspicious alerts generated
                  </span>
                </div>
                <div className="divide-y divide-emerald-500/20">
                  {batchCompleted.map((tx) => (
                    <div
                      key={tx.transactionId}
                      className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-white">{tx.transactionId}</span>
                        <span className="font-mono text-slate-200 tabular-nums">
                          {formatCurrency(tx.amount)}
                        </span>
                        <RiskLevelText level={tx.riskLevel} score={tx.riskScore} />
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectTransaction(tx)}
                        className="text-indigo-300 hover:text-white font-medium whitespace-nowrap"
                      >
                        Inspect Analysis
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
