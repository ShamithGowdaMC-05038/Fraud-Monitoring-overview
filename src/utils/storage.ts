import type {
  AlertStatus,
  AnalyzedTransaction,
  NavSection,
  RiskLevel,
  TransactionCategory,
  TransactionType,
} from '../types/fraud';
import { TRANSACTION_TYPES, classifyRiskScore, inferCategory } from './fraudEngine';

export const VALID_NAV_SECTIONS: readonly NavSection[] = [
  'dashboard',
  'analyze',
  'alerts',
  'history',
  'assistant',
  'reports',
  'settings',
] as const;

const VALID_ALERT_STATUSES: readonly AlertStatus[] = [
  'Open',
  'Under Investigation',
  'Reviewed',
  'False Positive',
] as const;

const VALID_RISK_LEVELS: readonly RiskLevel[] = ['LOW', 'MEDIUM', 'HIGH'] as const;

/**
 * Parses a GitHub Pages-safe hash route (e.g. "#/alerts", "#alerts", "#/history")
 * into a validated NavSection, defaulting safely to 'dashboard'.
 */
export function parseHashRoute(hash: string): NavSection {
  const cleaned = hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
  if ((VALID_NAV_SECTIONS as readonly string[]).includes(cleaned)) {
    return cleaned as NavSection;
  }
  return 'dashboard';
}

export function formatHashRoute(section: NavSection): string {
  return `#/${section}`;
}

/**
 * Validates and normalizes persisted transaction records from localStorage
 * so partial/corrupted stored JSON can never crash the dashboard at runtime.
 */
export function sanitizeStoredTransactions(raw: unknown): AnalyzedTransaction[] | null {
  if (!Array.isArray(raw)) return null;

  const valid: AnalyzedTransaction[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;

    const transactionId = typeof rec.transactionId === 'string' ? rec.transactionId.trim() : '';
    const amount = Number(rec.amount);
    if (!transactionId || !Number.isFinite(amount) || amount <= 0) continue;

    const rawType = typeof rec.transactionType === 'string' ? rec.transactionType : '';
    const transactionType: TransactionType = TRANSACTION_TYPES.includes(rawType as TransactionType)
      ? (rawType as TransactionType)
      : 'Card Purchase';

    const senderId = typeof rec.senderId === 'string' && rec.senderId.trim() ? rec.senderId : 'UNKNOWN-SENDER';
    const receiverId = typeof rec.receiverId === 'string' && rec.receiverId.trim() ? rec.receiverId : 'UNKNOWN-RECEIVER';
    const location = typeof rec.location === 'string' && rec.location.trim() ? rec.location : 'Unknown Location';
    const timestamp =
      typeof rec.timestamp === 'string' && !Number.isNaN(new Date(rec.timestamp).getTime())
        ? rec.timestamp
        : new Date().toISOString();

    const riskScore = Math.max(0, Math.min(100, Math.round(Number(rec.riskScore) || 0)));
    const ruleScore = Math.max(0, Math.min(100, Math.round(Number(rec.ruleScore ?? riskScore) || 0)));
    const riskLevel: RiskLevel = (VALID_RISK_LEVELS as readonly string[]).includes(String(rec.riskLevel))
      ? (rec.riskLevel as RiskLevel)
      : classifyRiskScore(riskScore);

    const status: AlertStatus = (VALID_ALERT_STATUSES as readonly string[]).includes(String(rec.status))
      ? (rec.status as AlertStatus)
      : riskLevel === 'LOW'
      ? 'Reviewed'
      : 'Open';

    const category: TransactionCategory =
      typeof rec.category === 'string' && rec.category.trim()
        ? (rec.category as TransactionCategory)
        : inferCategory(transactionType, receiverId);

    const suspiciousIndicators = Array.isArray(rec.suspiciousIndicators)
      ? rec.suspiciousIndicators.map(String)
      : [];
    const ruleSignals = Array.isArray(rec.ruleSignals)
      ? rec.ruleSignals.filter(
          (s): s is AnalyzedTransaction['ruleSignals'][number] =>
            Boolean(s && typeof s === 'object' && 'label' in s && 'detail' in s)
        )
      : [];
    const recommendedSteps = Array.isArray(rec.recommendedSteps)
      ? rec.recommendedSteps.map(String)
      : ['Review transaction details manually.'];

    valid.push({
      transactionId,
      amount,
      senderId,
      receiverId,
      transactionType,
      category,
      location,
      timestamp,
      deviceInfo: typeof rec.deviceInfo === 'string' ? rec.deviceInfo : 'Unknown Device',
      previousTransactionInfo:
        typeof rec.previousTransactionInfo === 'string' ? rec.previousTransactionInfo : '',
      riskScore,
      ruleScore,
      aiScore: typeof rec.aiScore === 'number' && Number.isFinite(rec.aiScore) ? rec.aiScore : undefined,
      riskLevel,
      status,
      suspiciousIndicators,
      ruleSignals,
      aiExplanation:
        typeof rec.aiExplanation === 'string'
          ? rec.aiExplanation
          : typeof rec.ruleExplanation === 'string'
          ? rec.ruleExplanation
          : 'No explanation available.',
      ruleExplanation:
        typeof rec.ruleExplanation === 'string' ? rec.ruleExplanation : 'Rule baseline summary.',
      recommendedSteps,
      analysisSource:
        rec.analysisSource === 'hybrid' ||
        rec.analysisSource === 'rule-based-fallback' ||
        rec.analysisSource === 'synthetic-demo'
          ? rec.analysisSource
          : 'rule-based-fallback',
      aiError: typeof rec.aiError === 'string' ? rec.aiError : undefined,
      isFictionalDemo: Boolean(rec.isFictionalDemo),
      analyzedAt: typeof rec.analyzedAt === 'string' ? rec.analyzedAt : timestamp,
    });
  }

  return valid;
}
