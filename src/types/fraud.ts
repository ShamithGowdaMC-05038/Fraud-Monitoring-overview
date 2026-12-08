export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type AlertStatus =
  | 'Open'
  | 'Under Investigation'
  | 'Reviewed'
  | 'False Positive';

export type TransactionType =
  | 'Card Purchase'
  | 'Wire Transfer'
  | 'ACH Transfer'
  | 'P2P Transfer'
  | 'ATM Withdrawal'
  | 'Online Payment'
  | 'Crypto Exchange'
  | 'International Transfer';

export type TransactionCategory =
  | 'Retail & Shopping'
  | 'Wire & Remittance'
  | 'Travel & Hospitality'
  | 'Utilities & Bills'
  | 'Payroll & Corporate'
  | 'Digital Assets'
  | 'Dining & Grocery'
  | 'Cash & ATM';

export interface TransactionInput {
  transactionId: string;
  amount: number;
  senderId: string;
  receiverId: string;
  transactionType: TransactionType;
  category?: TransactionCategory;
  location: string;
  timestamp: string; // ISO string or YYYY-MM-DDTHH:mm
  deviceInfo: string;
  previousTransactionInfo: string;
}

export interface RuleSignal {
  code: string;
  label: string;
  severity: 'low' | 'medium' | 'high';
  points: number;
  detail: string;
}

export interface RuleAnalysisResult {
  ruleScore: number;
  riskLevel: RiskLevel;
  signals: RuleSignal[];
  suspiciousIndicators: string[];
  ruleExplanation: string;
  recommendedSteps: string[];
}

export interface AiAnalysisPayload {
  aiRiskScore: number;
  riskClassification: RiskLevel;
  suspiciousIndicators: string[];
  explanation: string;
  recommendedNextSteps: string[];
  modelUsed: string;
}

export interface AnalyzedTransaction extends TransactionInput {
  category: TransactionCategory;
  riskScore: number; // 0-100 hybrid prototype score
  ruleScore: number;
  aiScore?: number;
  riskLevel: RiskLevel;
  status: AlertStatus;
  suspiciousIndicators: string[];
  ruleSignals: RuleSignal[];
  aiExplanation: string;
  ruleExplanation: string;
  recommendedSteps: string[];
  analysisSource: 'hybrid' | 'rule-based-fallback' | 'synthetic-demo';
  aiError?: string;
  isFictionalDemo?: boolean;
  analyzedAt: string;
}

export interface DashboardStats {
  totalTransactions: number;
  suspiciousTransactions: number;
  highRiskTransactions: number;
  mediumRiskTransactions: number;
  safeTransactions: number;
  suspiciousPercentage: number;
  totalVolumeUsd: number;
  suspiciousVolumeUsd: number;
}

export interface CsvValidationIssue {
  rowNumber: number;
  field: string;
  message: string;
}

export interface CsvParseResult {
  validRows: TransactionInput[];
  issues: CsvValidationIssue[];
  totalRowsRead: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isError?: boolean;
}

export interface ReportFindings {
  executiveSummary: string;
  keyFindings: string[];
  suggestedInvestigationSteps: string[];
  generatedBy: 'gemini' | 'rule-summary';
  generatedAt: string;
  error?: string;
}

export interface AiHealthStatus {
  configured: boolean;
  model: string;
  status: 'ready' | 'unconfigured';
}

export type NavSection =
  | 'dashboard'
  | 'analyze'
  | 'alerts'
  | 'history'
  | 'assistant'
  | 'reports'
  | 'settings';
