import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertOctagon, RotateCcw, Shield } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

const STORAGE_KEY = 'fraudshield_transactions_v1';

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[FraudShield AI] Unhandled React rendering error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetDataAndReload = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.warn('[FraudShield AI] Could not clear localStorage during recovery:', err);
    }
    window.location.hash = '#/dashboard';
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#111827] p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-white">FraudShield AI</p>
              <p className="text-xs text-slate-400">Detect. Analyze. Protect.</p>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-5">
            <div className="flex items-center gap-2 text-red-400">
              <AlertOctagon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <h1 className="text-lg font-semibold text-white">
                Something went wrong while rendering
              </h1>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              FraudShield AI encountered an unexpected runtime error. You can reload the page or
              reset locally saved browser data to restore the default synthetic demo dataset.
            </p>
            {this.state.errorMessage && (
              <p className="mt-3 rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 font-mono text-xs text-red-300 break-words">
                {this.state.errorMessage}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-500 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reload Application
            </button>
            <button
              type="button"
              onClick={this.handleResetDataAndReload}
              className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
            >
              Reset Local Data & Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
