import type {
  AnalyzedTransaction,
  DashboardStats,
  RiskLevel,
  TransactionType,
} from '../types/fraud';

export function computeDashboardStats(transactions: AnalyzedTransaction[]): DashboardStats {
  const totalTransactions = transactions.length;
  const highRiskTransactions = transactions.filter((t) => t.riskLevel === 'HIGH').length;
  const mediumRiskTransactions = transactions.filter((t) => t.riskLevel === 'MEDIUM').length;
  const safeTransactions = transactions.filter((t) => t.riskLevel === 'LOW').length;
  const suspiciousTransactions = highRiskTransactions + mediumRiskTransactions;
  const suspiciousPercentage =
    totalTransactions > 0 ? Number(((suspiciousTransactions / totalTransactions) * 100).toFixed(1)) : 0;

  const totalVolumeUsd = transactions.reduce((sum, t) => sum + t.amount, 0);
  const suspiciousVolumeUsd = transactions
    .filter((t) => t.riskLevel !== 'LOW')
    .reduce((sum, t) => sum + t.amount, 0);

  return {
    totalTransactions,
    suspiciousTransactions,
    highRiskTransactions,
    mediumRiskTransactions,
    safeTransactions,
    suspiciousPercentage,
    totalVolumeUsd,
    suspiciousVolumeUsd,
  };
}

export interface DailySeriesPoint {
  dateKey: string;
  label: string;
  totalVolume: number;
  totalCount: number;
  legitimateCount: number;
  suspiciousCount: number;
  highRiskCount: number;
  avgRiskScore: number;
}

export function buildTimeSeries(transactions: AnalyzedTransaction[]): DailySeriesPoint[] {
  const map = new Map<
    string,
    {
      totalVolume: number;
      totalCount: number;
      legitimateCount: number;
      suspiciousCount: number;
      highRiskCount: number;
      riskScoreSum: number;
    }
  >();

  for (const tx of transactions) {
    const d = new Date(tx.timestamp);
    if (Number.isNaN(d.getTime())) continue;
    const dateKey = d.toISOString().slice(0, 10);
    const entry = map.get(dateKey) ?? {
      totalVolume: 0,
      totalCount: 0,
      legitimateCount: 0,
      suspiciousCount: 0,
      highRiskCount: 0,
      riskScoreSum: 0,
    };

    entry.totalVolume += tx.amount;
    entry.totalCount += 1;
    if (tx.riskLevel === 'LOW') {
      entry.legitimateCount += 1;
    } else {
      entry.suspiciousCount += 1;
    }
    if (tx.riskLevel === 'HIGH') {
      entry.highRiskCount += 1;
    }
    entry.riskScoreSum += tx.riskScore;
    map.set(dateKey, entry);
  }

  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, v]) => {
      const dt = new Date(`${dateKey}T12:00:00Z`);
      const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      return {
        dateKey,
        label,
        totalVolume: Math.round(v.totalVolume),
        totalCount: v.totalCount,
        legitimateCount: v.legitimateCount,
        suspiciousCount: v.suspiciousCount,
        highRiskCount: v.highRiskCount,
        avgRiskScore: v.totalCount > 0 ? Math.round(v.riskScoreSum / v.totalCount) : 0,
      };
    });
}

export interface RiskDistributionItem {
  name: string;
  level: RiskLevel;
  count: number;
  percentage: number;
  color: string;
}

export function buildRiskDistribution(transactions: AnalyzedTransaction[]): RiskDistributionItem[] {
  const total = transactions.length || 1;
  const low = transactions.filter((t) => t.riskLevel === 'LOW').length;
  const medium = transactions.filter((t) => t.riskLevel === 'MEDIUM').length;
  const high = transactions.filter((t) => t.riskLevel === 'HIGH').length;

  return [
    {
      name: 'Low Risk (0–29)',
      level: 'LOW',
      count: low,
      percentage: Math.round((low / total) * 100),
      color: '#22C55E',
    },
    {
      name: 'Medium Risk (30–69)',
      level: 'MEDIUM',
      count: medium,
      percentage: Math.round((medium / total) * 100),
      color: '#F59E0B',
    },
    {
      name: 'High Risk (70–100)',
      level: 'HIGH',
      count: high,
      percentage: Math.round((high / total) * 100),
      color: '#EF4444',
    },
  ];
}

export interface CategoryBreakdownItem {
  category: string;
  total: number;
  legitimate: number;
  suspicious: number;
  volume: number;
}

export function buildCategoryBreakdown(transactions: AnalyzedTransaction[]): CategoryBreakdownItem[] {
  const map = new Map<string, CategoryBreakdownItem>();

  for (const tx of transactions) {
    const entry = map.get(tx.category) ?? {
      category: tx.category,
      total: 0,
      legitimate: 0,
      suspicious: 0,
      volume: 0,
    };
    entry.total += 1;
    entry.volume += tx.amount;
    if (tx.riskLevel === 'LOW') {
      entry.legitimate += 1;
    } else {
      entry.suspicious += 1;
    }
    map.set(tx.category, entry);
  }

  return [...map.values()].sort((a, b) => b.total - a.total);
}

export interface PatternFrequency {
  pattern: string;
  count: number;
  severity: 'low' | 'medium' | 'high';
}

export function extractTopPatterns(transactions: AnalyzedTransaction[]): PatternFrequency[] {
  const map = new Map<string, { count: number; severity: 'low' | 'medium' | 'high' }>();

  for (const tx of transactions) {
    if (tx.riskLevel === 'LOW') continue;
    for (const signal of tx.ruleSignals) {
      const existing = map.get(signal.label);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(signal.label, { count: 1, severity: signal.severity });
      }
    }
  }

  return [...map.entries()]
    .map(([pattern, data]) => ({ pattern, count: data.count, severity: data.severity }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
}

export interface HistoryQuery {
  search: string;
  transactionType: 'ALL' | TransactionType;
  riskLevel: 'ALL' | RiskLevel;
  sortBy: 'date' | 'amount' | 'riskScore';
  sortDir: 'asc' | 'desc';
}

export function filterAndSortTransactions(
  transactions: AnalyzedTransaction[],
  query: HistoryQuery
): AnalyzedTransaction[] {
  const searchLower = query.search.trim().toLowerCase();

  const filtered = transactions.filter((tx) => {
    if (query.transactionType !== 'ALL' && tx.transactionType !== query.transactionType) {
      return false;
    }
    if (query.riskLevel !== 'ALL' && tx.riskLevel !== query.riskLevel) {
      return false;
    }
    if (searchLower) {
      const haystack = `${tx.transactionId} ${tx.senderId} ${tx.receiverId} ${tx.location} ${tx.transactionType}`.toLowerCase();
      if (!haystack.includes(searchLower)) return false;
    }
    return true;
  });

  const dir = query.sortDir === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    if (query.sortBy === 'amount') {
      return (a.amount - b.amount) * dir;
    }
    if (query.sortBy === 'riskScore') {
      return (a.riskScore - b.riskScore) * dir;
    }
    const timeA = new Date(a.timestamp).getTime();
    const timeB = new Date(b.timestamp).getTime();
    return (timeA - timeB) * dir;
  });
}

export function formatCurrency(amount: number): string {
  const isWholeLarge = Math.abs(amount) >= 1000 && Math.abs(amount - Math.round(amount)) < 0.005;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: isWholeLarge ? 0 : 2,
    maximumFractionDigits: isWholeLarge ? 0 : 2,
  }).format(amount);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
