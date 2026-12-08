import { AlertOctagon, AlertTriangle, CheckCircle2, Clock, Eye, ShieldCheck, XCircle } from 'lucide-react';
import type { AlertStatus, RiskLevel } from '../types/fraud';

export function RiskLevelText({ level, score }: { level: RiskLevel; score?: number }) {
  if (level === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 whitespace-nowrap">
        <AlertOctagon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>High Risk</span>
        {score !== undefined && (
          <span className="font-mono tabular-nums text-red-300/90">({score})</span>
        )}
      </span>
    );
  }
  if (level === 'MEDIUM') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 whitespace-nowrap">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Medium Risk</span>
        {score !== undefined && (
          <span className="font-mono tabular-nums text-amber-300/90">({score})</span>
        )}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 whitespace-nowrap">
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Low Risk</span>
      {score !== undefined && (
        <span className="font-mono tabular-nums text-emerald-300/90">({score})</span>
      )}
    </span>
  );
}

export function AlertStatusText({ status }: { status: AlertStatus }) {
  switch (status) {
    case 'Under Investigation':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-300 whitespace-nowrap">
          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Under Investigation</span>
        </span>
      );
    case 'Reviewed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Reviewed</span>
        </span>
      );
    case 'False Positive':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>False Positive</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Open</span>
        </span>
      );
  }
}

export function RiskScoreMeter({ score, level }: { score: number; level: RiskLevel }) {
  const barColor =
    level === 'HIGH'
      ? 'bg-red-500'
      : level === 'MEDIUM'
      ? 'bg-amber-500'
      : 'bg-emerald-500';
  const textColor =
    level === 'HIGH'
      ? 'text-red-400'
      : level === 'MEDIUM'
      ? 'text-amber-400'
      : 'text-emerald-400';

  return (
    <div className="flex items-center gap-2.5 min-w-[92px]">
      <span className={`font-mono text-xs font-semibold tabular-nums w-7 text-right ${textColor}`}>
        {score}
      </span>
      <div className="h-1.5 flex-1 rounded-sm bg-slate-800 overflow-hidden">
        <div
          className={`h-full ${barColor} transition-all duration-200`}
          style={{ width: `${Math.max(4, Math.min(100, score))}%` }}
        />
      </div>
    </div>
  );
}
