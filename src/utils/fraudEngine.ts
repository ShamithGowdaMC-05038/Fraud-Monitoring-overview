import type {
  AiAnalysisPayload,
  AnalyzedTransaction,
  RiskLevel,
  RuleAnalysisResult,
  RuleSignal,
  TransactionCategory,
  TransactionInput,
  TransactionType,
} from '../types/fraud';

export const TRANSACTION_TYPES: TransactionType[] = [
  'Card Purchase',
  'Wire Transfer',
  'ACH Transfer',
  'P2P Transfer',
  'ATM Withdrawal',
  'Online Payment',
  'Crypto Exchange',
  'International Transfer',
];

export const RISK_THRESHOLDS = {
  LOW_MAX: 29,
  MEDIUM_MAX: 69,
} as const;

export function classifyRiskScore(score: number): RiskLevel {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  if (clamped >= 70) return 'HIGH';
  if (clamped >= 30) return 'MEDIUM';
  return 'LOW';
}

export function inferCategory(type: TransactionType, receiverId: string): TransactionCategory {
  const recv = receiverId.toLowerCase();
  if (type === 'Crypto Exchange' || recv.includes('crypto') || recv.includes('coin') || recv.includes('exchange')) {
    return 'Digital Assets';
  }
  if (type === 'ATM Withdrawal') return 'Cash & ATM';
  if (type === 'Wire Transfer' || type === 'International Transfer') {
    if (recv.includes('payroll') || recv.includes('corp') || recv.includes('supplier') || recv.includes('university')) {
      return 'Payroll & Corporate';
    }
    return 'Wire & Remittance';
  }
  if (type === 'ACH Transfer') {
    if (recv.includes('util') || recv.includes('electric') || recv.includes('rent') || recv.includes('mortgage')) {
      return 'Utilities & Bills';
    }
    return 'Payroll & Corporate';
  }
  if (recv.includes('air') || recv.includes('hotel') || recv.includes('flight') || recv.includes('travel')) {
    return 'Travel & Hospitality';
  }
  if (recv.includes('mart') || recv.includes('grocery') || recv.includes('cafe') || recv.includes('food') || recv.includes('coffee')) {
    return 'Dining & Grocery';
  }
  return 'Retail & Shopping';
}

/**
 * Extracts a typical baseline dollar amount mentioned in previousTransactionInfo
 * e.g. "Average spend $140", "Usually $80-$250", "Prior wire $12,000"
 */
function parseBaselineAmount(text: string): number | null {
  const matches = [...text.matchAll(/\$\s?([\d,]+(?:\.\d{1,2})?)/g)];
  if (matches.length === 0) return null;
  const nums = matches
    .map((m) => Number(m[1].replace(/,/g, '')))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return null;
  // Use the highest stated typical/historical figure so ranges like "$80-$250" use $250
  return Math.max(...nums);
}

/**
 * Checks whether the previousTransactionInfo indicates established recurring/expected large activity
 */
function hasVerifiedRoutineContext(text: string): boolean {
  const lower = text.toLowerCase();
  const routinePhrases = [
    'recurring',
    'monthly payroll',
    'regular supplier',
    'verified vendor',
    'scheduled',
    'consistent with history',
    'known recipient',
    'established corporate',
    'usual home',
    'regular invoice',
    'typical quarterly',
  ];
  return routinePhrases.some((phrase) => lower.includes(phrase));
}

/**
 * Checks if transaction occurs during high-risk overnight hours (01:00–04:59)
 */
function getTransactionHour(timestamp: string): number | null {
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.getHours();
}

/**
 * Counts how many prior transactions from the same sender occurred within 30 minutes
 */
function countRecentSenderBurst(
  tx: TransactionInput,
  existingTransactions: AnalyzedTransaction[]
): number {
  const currentMs = new Date(tx.timestamp).getTime();
  if (Number.isNaN(currentMs)) return 0;
  const thirtyMinutesMs = 30 * 60 * 1000;
  return existingTransactions.filter((other) => {
    if (other.transactionId === tx.transactionId) return false;
    if (other.senderId.trim().toLowerCase() !== tx.senderId.trim().toLowerCase()) return false;
    const otherMs = new Date(other.timestamp).getTime();
    if (Number.isNaN(otherMs)) return false;
    return Math.abs(currentMs - otherMs) <= thirtyMinutesMs;
  }).length;
}

/**
 * Explainable rule-based anomaly detection engine.
 * Deliberately avoids classifying every large transaction as fraud —
 * evaluates contextual deviations across amount vs. baseline, velocity,
 * location mismatch, device anomalies, timing, and channel shifts.
 */
export function evaluateTransactionRules(
  tx: TransactionInput,
  existingTransactions: AnalyzedTransaction[] = []
): RuleAnalysisResult {
  const signals: RuleSignal[] = [];
  const prevLower = tx.previousTransactionInfo.toLowerCase();
  const deviceLower = tx.deviceInfo.toLowerCase();
  const locLower = tx.location.toLowerCase();
  const isRoutine = hasVerifiedRoutineContext(tx.previousTransactionInfo);
  const baselineAmount = parseBaselineAmount(tx.previousTransactionInfo);

  // 1. Contextual Amount Deviation (not blind large-amount flagging)
  if (baselineAmount !== null && baselineAmount > 0) {
    const ratio = tx.amount / baselineAmount;
    if (ratio >= 8 && !isRoutine) {
      signals.push({
        code: 'AMOUNT_EXTREME_SPIKE',
        label: 'Extreme amount deviation from baseline',
        severity: 'high',
        points: 28,
        detail: `Amount ($${tx.amount.toLocaleString('en-US')}) is ${ratio.toFixed(1)}x higher than the account's documented typical activity (~$${baselineAmount.toLocaleString('en-US')}).`,
      });
    } else if (ratio >= 3.5 && !isRoutine) {
      signals.push({
        code: 'AMOUNT_MODERATE_SPIKE',
        label: 'Notable amount increase over historical average',
        severity: 'medium',
        points: 16,
        detail: `Amount ($${tx.amount.toLocaleString('en-US')}) is ${ratio.toFixed(1)}x above stated baseline (~$${baselineAmount.toLocaleString('en-US')}).`,
      });
    }
  } else if (tx.amount >= 15000 && !isRoutine) {
    // Only moderate caution when large amount has no supporting baseline context
    signals.push({
      code: 'LARGE_UNVERIFIED_AMOUNT',
      label: 'Large transaction without matching historical baseline',
      severity: 'medium',
      points: 18,
      detail: `Transaction value of $${tx.amount.toLocaleString('en-US')} exceeds $15,000 without established recurring history noted.`,
    });
  } else if (tx.amount >= 5000 && !isRoutine) {
    signals.push({
      code: 'ELEVATED_AMOUNT',
      label: 'Elevated transaction amount',
      severity: 'low',
      points: 8,
      detail: `Transaction of $${tx.amount.toLocaleString('en-US')} is above standard retail thresholds and warrants contextual review.`,
    });
  }

  // 2. Unfamiliar / Cross-Border / Impossible Travel Location
  const locationMismatchKeywords = [
    'unfamiliar',
    'first time',
    'never visited',
    'impossible travel',
    'minutes after',
    'hour after',
    'different country',
    'offshore',
    'usually in',
    'normally in',
    'home:',
    'based in',
  ];
  const hasLocationCue = locationMismatchKeywords.some((kw) => prevLower.includes(kw));
  const offshoreHighRiskRegions = ['nigeria', 'cayman', 'cyprus', 'panama', 'moscow', 'belarus', 'romania', 'ukraine', 'unknown', 'proxy'];
  const isCrossBorderMention =
    prevLower.includes('domestic only') ||
    prevLower.includes('us only') ||
    prevLower.includes('local only') ||
    (hasLocationCue && !locLower.includes('same') && !prevLower.includes(locLower.split(',')[0].trim()));

  if (prevLower.includes('impossible travel') || (prevLower.includes('minutes after') && hasLocationCue)) {
    signals.push({
      code: 'IMPOSSIBLE_TRAVEL',
      label: 'Geographically impossible travel velocity',
      severity: 'high',
      points: 28,
      detail: `Transaction in ${tx.location} conflicts chronologically with recent activity in a distant location.`,
    });
  } else if (isCrossBorderMention || (offshoreHighRiskRegions.some((r) => locLower.includes(r)) && !isRoutine)) {
    signals.push({
      code: 'UNFAMILIAR_LOCATION',
      label: 'Unfamiliar or unexpected geographic location',
      severity: 'high',
      points: 22,
      detail: `Activity originated from ${tx.location}, which diverges from the sender's typical geographic footprint.`,
    });
  }

  // 3. Unusual Device / Session Fingerprinting
  const highRiskDeviceTerms = [
    'unrecognized',
    'new device',
    'unknown device',
    'emulator',
    'headless',
    'tor',
    'vpn',
    'proxy',
    'rooted',
    'jailbroken',
    'spoofed',
    'first-time device',
    'untrusted',
  ];
  const matchedDeviceTerms = highRiskDeviceTerms.filter(
    (term) => deviceLower.includes(term) || prevLower.includes(term)
  );
  if (matchedDeviceTerms.length > 0) {
    const severeDevice = matchedDeviceTerms.some((t) =>
      ['emulator', 'headless', 'tor', 'vpn', 'proxy', 'rooted', 'spoofed'].includes(t)
    );
    signals.push({
      code: severeDevice ? 'ANOMALOUS_DEVICE_HIGH' : 'UNFAMILIAR_DEVICE',
      label: severeDevice
        ? 'High-risk device or anonymization indicator'
        : 'New or unrecognized device fingerprint',
      severity: severeDevice ? 'high' : 'medium',
      points: severeDevice ? 24 : 15,
      detail: `Device metadata ("${tx.deviceInfo}") flags ${matchedDeviceTerms.join(', ')} characteristics not matched to trusted history.`,
    });
  }

  // 4. Rapid Velocity / Multiple Transactions in Short Period
  const burstCount = countRecentSenderBurst(tx, existingTransactions);
  const velocityKeywords = [
    'multiple transactions',
    'rapid',
    'within 5 min',
    'within 10 min',
    'within 15 min',
    'within minutes',
    '3 transactions',
    '4 transactions',
    '5 transactions',
    'burst',
    'structuring',
    'split transactions',
    'consecutive',
  ];
  const hasVelocityText = velocityKeywords.some((kw) => prevLower.includes(kw));

  if (burstCount >= 2 || hasVelocityText) {
    signals.push({
      code: 'HIGH_VELOCITY_BURST',
      label: 'Multiple transactions within a short timeframe',
      severity: 'high',
      points: 24,
      detail:
        burstCount >= 2
          ? `Detected ${burstCount + 1} transactions from sender ${tx.senderId} within a 30-minute window.`
          : 'Transaction history indicates rapid successive transfers consistent with velocity or structuring patterns.',
    });
  } else if (burstCount === 1) {
    signals.push({
      code: 'RECENT_REPEAT_ACTIVITY',
      label: 'Repeated sender activity within 30 minutes',
      severity: 'low',
      points: 8,
      detail: `Sender ${tx.senderId} initiated another transaction within 30 minutes of this event.`,
    });
  }

  // 5. High-Risk Irreversible Channel Shift
  const highRiskChannels: TransactionType[] = ['Wire Transfer', 'Crypto Exchange', 'International Transfer'];
  const suddenChannelShift =
    prevLower.includes('never used crypto') ||
    prevLower.includes('no prior wire') ||
    prevLower.includes('first wire') ||
    prevLower.includes('first crypto') ||
    prevLower.includes('first international') ||
    prevLower.includes('usually card') ||
    prevLower.includes('only retail');

  if (highRiskChannels.includes(tx.transactionType) && (suddenChannelShift || (!isRoutine && signals.length > 0))) {
    signals.push({
      code: 'CHANNEL_BEHAVIOR_SHIFT',
      label: `Unusual shift to ${tx.transactionType.toLowerCase()} channel`,
      severity: suddenChannelShift ? 'medium' : 'low',
      points: suddenChannelShift ? 16 : 9,
      detail: `${tx.transactionType} carries higher irreversibility and diverges from the sender's typical payment channel.`,
    });
  }

  // 6. Late-Night / Off-Hours Anomaly (only adds risk if combined with other signals or high-risk channel)
  const hour = getTransactionHour(tx.timestamp);
  if (hour !== null && hour >= 1 && hour <= 4 && !isRoutine) {
    const addsStrongWeight = highRiskChannels.includes(tx.transactionType) || tx.amount >= 2000;
    if (addsStrongWeight) {
      signals.push({
        code: 'OFF_HOURS_ACTIVITY',
        label: 'Unusual late-night transaction timing',
        severity: 'low',
        points: 9,
        detail: `Initiated at ${String(hour).padStart(2, '0')}:xx local time, outside typical customer operating hours.`,
      });
    }
  }

  // 7. Mitigating factor: explicitly routine, known device & familiar location reduces score
  let rawScore = signals.reduce((sum, s) => sum + s.points, 0);
  if (isRoutine && signals.length === 0) {
    rawScore = Math.min(rawScore, 12);
  } else if (isRoutine) {
    rawScore = Math.max(0, rawScore - 15);
  }

  // Keep baseline noise realistic (4-14 for clean transactions so scores look authentic, never 0 unless trivial)
  if (signals.length === 0) {
    rawScore = tx.amount >= 5000 ? 14 : tx.amount >= 1000 ? 10 : 6;
  }

  const ruleScore = Math.max(0, Math.min(100, Math.round(rawScore)));
  const riskLevel = classifyRiskScore(ruleScore);

  const suspiciousIndicators =
    signals.length > 0
      ? signals.map((s) => `${s.label}: ${s.detail}`)
      : ['No significant rule-based anomalies detected across amount, location, device, or velocity baselines.'];

  const ruleExplanation =
    signals.length > 0
      ? `Rule-based anomaly analysis assigned a prototype risk score of ${ruleScore}/100 (${riskLevel}) based on ${signals.length} warning signal${signals.length > 1 ? 's' : ''}: ${signals.map((s) => s.label.toLowerCase()).join('; ')}. Flagged activity indicates unusual patterns requiring human verification, not confirmed fraud.`
      : `Rule-based anomaly analysis assigned a prototype risk score of ${ruleScore}/100 (LOW). Transaction amount, channel (${tx.transactionType}), location (${tx.location}), and device profile align with expected behavior without elevated anomaly indicators.`;

  const recommendedSteps = buildRecommendedSteps(riskLevel, signals);

  return {
    ruleScore,
    riskLevel,
    signals,
    suspiciousIndicators,
    ruleExplanation,
    recommendedSteps,
  };
}

function buildRecommendedSteps(riskLevel: RiskLevel, signals: RuleSignal[]): string[] {
  const codes = new Set(signals.map((s) => s.code));
  const steps: string[] = [];

  if (riskLevel === 'HIGH') {
    steps.push('Queue for immediate human fraud analyst review before settlement confirmation.');
    steps.push('Contact account holder via verified out-of-band phone channel to confirm authorization.');
  } else if (riskLevel === 'MEDIUM') {
    steps.push('Assign to secondary analyst review and compare against 90-day account behavioral profile.');
  } else {
    steps.push('Allow standard processing; retain transaction metadata in routine audit logs.');
  }

  if (codes.has('IMPOSSIBLE_TRAVEL') || codes.has('UNFAMILIAR_LOCATION')) {
    steps.push('Verify IP geolocation, travel notices, and recent login locations for sender account.');
  }
  if (codes.has('ANOMALOUS_DEVICE_HIGH') || codes.has('UNFAMILIAR_DEVICE')) {
    steps.push('Check device enrollment logs, MFA challenge history, and session fingerprint records.');
  }
  if (codes.has('HIGH_VELOCITY_BURST')) {
    steps.push('Inspect all correlated transactions from this sender over the past 24 hours for structuring or account takeover.');
  }
  if (codes.has('AMOUNT_EXTREME_SPIKE') || codes.has('LARGE_UNVERIFIED_AMOUNT')) {
    steps.push('Verify beneficiary identity and supporting invoice or transfer purpose documentation.');
  }

  return steps;
}

/**
 * Combines explainable rule-based scoring with Gemini AI output.
 * Rule score carries 55% weight and AI risk estimate carries 45% weight,
 * preventing an LLM from unilaterally overriding deterministic anomaly controls.
 */
export function mergeHybridAnalysis(
  input: TransactionInput,
  ruleResult: RuleAnalysisResult,
  aiPayload: AiAnalysisPayload | null,
  aiError?: string
): AnalyzedTransaction {
  const category = input.category ?? inferCategory(input.transactionType, input.receiverId);

  if (!aiPayload) {
    return {
      ...input,
      category,
      riskScore: ruleResult.ruleScore,
      ruleScore: ruleResult.ruleScore,
      riskLevel: ruleResult.riskLevel,
      status: ruleResult.riskLevel === 'LOW' ? 'Reviewed' : 'Open',
      suspiciousIndicators: ruleResult.suspiciousIndicators,
      ruleSignals: ruleResult.signals,
      aiExplanation: ruleResult.ruleExplanation,
      ruleExplanation: ruleResult.ruleExplanation,
      recommendedSteps: ruleResult.recommendedSteps,
      analysisSource: 'rule-based-fallback',
      aiError: aiError ?? 'AI analysis was unavailable; retained explainable rule-based scoring.',
      analyzedAt: new Date().toISOString(),
    };
  }

  const boundedAiScore = Math.max(0, Math.min(100, Math.round(aiPayload.aiRiskScore)));
  // Hybrid score blends deterministic rules (55%) and Gemini assessment (45%)
  const hybridScore = Math.max(
    0,
    Math.min(100, Math.round(ruleResult.ruleScore * 0.55 + boundedAiScore * 0.45))
  );
  const finalRiskLevel = classifyRiskScore(hybridScore);

  const combinedIndicators = Array.from(
    new Set([
      ...ruleResult.signals.map((s) => `${s.label}: ${s.detail}`),
      ...(aiPayload.suspiciousIndicators || []).filter(Boolean),
    ])
  );

  if (combinedIndicators.length === 0) {
    combinedIndicators.push(
      'No major suspicious anomalies identified across rule checks or AI pattern review.'
    );
  }

  const combinedSteps = Array.from(
    new Set([...(aiPayload.recommendedNextSteps || []), ...ruleResult.recommendedSteps])
  ).slice(0, 6);

  return {
    ...input,
    category,
    riskScore: hybridScore,
    ruleScore: ruleResult.ruleScore,
    aiScore: boundedAiScore,
    riskLevel: finalRiskLevel,
    status: finalRiskLevel === 'LOW' ? 'Reviewed' : 'Open',
    suspiciousIndicators: combinedIndicators,
    ruleSignals: ruleResult.signals,
    aiExplanation: aiPayload.explanation,
    ruleExplanation: ruleResult.ruleExplanation,
    recommendedSteps: combinedSteps,
    analysisSource: 'hybrid',
    analyzedAt: new Date().toISOString(),
  };
}

export function validateTransactionInput(input: Partial<TransactionInput>): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.transactionId || !input.transactionId.trim()) {
    errors.transactionId = 'Transaction ID is required (e.g., TXN-2026-9041).';
  }
  if (input.amount === undefined || input.amount === null || Number.isNaN(Number(input.amount)) || Number(input.amount) <= 0) {
    errors.amount = 'Enter a valid transaction amount greater than $0.';
  } else if (Number(input.amount) > 50_000_000) {
    errors.amount = 'Amount exceeds the $50,000,000 prototype simulation ceiling.';
  }
  if (!input.senderId || !input.senderId.trim()) {
    errors.senderId = 'Sender ID is required.';
  }
  if (!input.receiverId || !input.receiverId.trim()) {
    errors.receiverId = 'Receiver ID is required.';
  }
  if (!input.transactionType || !TRANSACTION_TYPES.includes(input.transactionType)) {
    errors.transactionType = 'Select a valid transaction type.';
  }
  if (!input.location || !input.location.trim()) {
    errors.location = 'Transaction location is required.';
  }
  if (!input.timestamp || Number.isNaN(new Date(input.timestamp).getTime())) {
    errors.timestamp = 'Provide a valid transaction date and time.';
  }
  if (!input.deviceInfo || !input.deviceInfo.trim()) {
    errors.deviceInfo = 'Device information is required.';
  }
  if (!input.previousTransactionInfo || !input.previousTransactionInfo.trim()) {
    errors.previousTransactionInfo = 'Enter prior transaction history context for anomaly comparison.';
  }

  return errors;
}
