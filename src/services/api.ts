import type {
  AiAnalysisPayload,
  AiHealthStatus,
  AnalyzedTransaction,
  ChatMessage,
  DashboardStats,
  ReportFindings,
  RuleAnalysisResult,
  TransactionInput,
} from '../types/fraud';
import type { PatternFrequency } from '../utils/analytics';

export async function fetchAiHealth(): Promise<AiHealthStatus> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) {
      return { configured: false, model: 'gemini-4-hydrogen', status: 'unconfigured' };
    }
    return (await res.json()) as AiHealthStatus;
  } catch {
    return { configured: false, model: 'gemini-4-hydrogen', status: 'unconfigured' };
  }
}

export async function requestAiTransactionAnalysis(
  transaction: TransactionInput,
  ruleBaseline: RuleAnalysisResult
): Promise<{ payload: AiAnalysisPayload | null; error?: string }> {
  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaction, ruleBaseline }),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        payload: null,
        error: data?.error || `AI service returned HTTP ${res.status}.`,
      };
    }
    return { payload: data as AiAnalysisPayload };
  } catch (err) {
    return {
      payload: null,
      error:
        err instanceof Error
          ? `Network error contacting AI engine: ${err.message}`
          : 'Network error contacting AI engine.',
    };
  }
}

export async function requestAssistantReply(
  question: string,
  transactions: AnalyzedTransaction[],
  history: ChatMessage[]
): Promise<{ answer?: string; error?: string }> {
  try {
    const res = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, transactions, history }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data?.error || `Assistant returned HTTP ${res.status}.` };
    }
    return { answer: String(data.answer || '') };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? `Could not reach AI Assistant: ${err.message}`
          : 'Could not reach AI Assistant.',
    };
  }
}

export async function requestReportFindings(
  stats: DashboardStats,
  topPatterns: PatternFrequency[],
  flaggedTransactions: AnalyzedTransaction[]
): Promise<{ findings?: ReportFindings; error?: string }> {
  try {
    const res = await fetch('/api/report-findings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stats,
        topPatterns,
        flaggedTransactions: flaggedTransactions.slice(0, 12).map((t) => ({
          transactionId: t.transactionId,
          amount: t.amount,
          transactionType: t.transactionType,
          location: t.location,
          riskScore: t.riskScore,
          riskLevel: t.riskLevel,
          status: t.status,
          suspiciousIndicators: t.suspiciousIndicators.slice(0, 3),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data?.error || `Report service returned HTTP ${res.status}.` };
    }
    return { findings: data as ReportFindings };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? `Could not reach report service: ${err.message}`
          : 'Could not reach report service.',
    };
  }
}
