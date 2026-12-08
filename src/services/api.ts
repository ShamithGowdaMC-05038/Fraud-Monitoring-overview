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

/**
 * Resolves the API endpoint URL. Supports optional VITE_API_BASE_URL when the
 * static frontend is hosted on GitHub Pages and the Express backend is hosted separately.
 */
function resolveApiUrl(path: string): string {
  const configuredBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
  return configuredBase ? `${configuredBase}${path}` : path;
}

/**
 * Safely parses JSON from an HTTP response without crashing on HTML 404/fallback pages
 * returned by static hosts such as GitHub Pages when no Express backend is attached.
 */
async function safeReadJson(res: Response): Promise<{ ok: boolean; data: Record<string, unknown> | null }> {
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return { ok: false, data: null };
  }
  try {
    const parsed = (await res.json()) as Record<string, unknown>;
    return { ok: true, data: parsed };
  } catch (err) {
    console.warn('[FraudShield AI] Failed to parse JSON response from API:', err);
    return { ok: false, data: null };
  }
}

const STATIC_HOST_NOTICE =
  'AI backend endpoint is unavailable on this static hosting deployment. Configure VITE_API_BASE_URL to connect a server-side Gemini proxy, or continue using the built-in explainable rule-based analyzer.';

export async function fetchAiHealth(): Promise<AiHealthStatus> {
  try {
    const res = await fetch(resolveApiUrl('/api/health'));
    if (!res.ok) {
      return { configured: false, model: 'gemini-4-hydrogen', status: 'unconfigured' };
    }
    const { ok, data } = await safeReadJson(res);
    if (!ok || !data || typeof data.configured !== 'boolean') {
      return { configured: false, model: 'gemini-4-hydrogen', status: 'unconfigured' };
    }
    return {
      configured: data.configured,
      model: typeof data.model === 'string' ? data.model : 'gemini-4-hydrogen',
      status: data.configured ? 'ready' : 'unconfigured',
    };
  } catch (err) {
    console.warn('[FraudShield AI] Health check could not reach /api/health:', err);
    return { configured: false, model: 'gemini-4-hydrogen', status: 'unconfigured' };
  }
}

export async function requestAiTransactionAnalysis(
  transaction: TransactionInput,
  ruleBaseline: RuleAnalysisResult
): Promise<{ payload: AiAnalysisPayload | null; error?: string }> {
  try {
    const res = await fetch(resolveApiUrl('/api/analyze'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transaction, ruleBaseline }),
    });
    const { ok, data } = await safeReadJson(res);
    if (!ok || !data) {
      return {
        payload: null,
        error: STATIC_HOST_NOTICE,
      };
    }
    if (!res.ok) {
      return {
        payload: null,
        error:
          typeof data.error === 'string' && data.error
            ? data.error
            : `AI service returned HTTP ${res.status}.`,
      };
    }
    return { payload: data as unknown as AiAnalysisPayload };
  } catch (err) {
    console.warn('[FraudShield AI] Transaction analysis API request failed:', err);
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
    const res = await fetch(resolveApiUrl('/api/assistant'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, transactions, history }),
    });
    const { ok, data } = await safeReadJson(res);
    if (!ok || !data) {
      return { error: STATIC_HOST_NOTICE };
    }
    if (!res.ok) {
      return {
        error:
          typeof data.error === 'string' && data.error
            ? data.error
            : `Assistant returned HTTP ${res.status}.`,
      };
    }
    return { answer: String(data.answer || '') };
  } catch (err) {
    console.warn('[FraudShield AI] Assistant API request failed:', err);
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
    const res = await fetch(resolveApiUrl('/api/report-findings'), {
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
    const { ok, data } = await safeReadJson(res);
    if (!ok || !data) {
      return { error: STATIC_HOST_NOTICE };
    }
    if (!res.ok) {
      return {
        error:
          typeof data.error === 'string' && data.error
            ? data.error
            : `Report service returned HTTP ${res.status}.`,
      };
    }
    return { findings: data as unknown as ReportFindings };
  } catch (err) {
    console.warn('[FraudShield AI] Report findings API request failed:', err);
    return {
      error:
        err instanceof Error
          ? `Could not reach report service: ${err.message}`
          : 'Could not reach report service.',
    };
  }
}
