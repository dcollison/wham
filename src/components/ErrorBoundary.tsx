import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { STORAGE_KEYS } from '../lib/storage';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public handleClearCacheAndReload = () => {
    try {
      const keysToPreserve: string[] = [
        'wham_safety_snapshots_v1',
        STORAGE_KEYS.LOCAL_SNAPSHOTS,
        STORAGE_KEYS.SNAPSHOTS_META
      ];
      const preserved: Record<string, string> = {};
      for (const k of keysToPreserve) {
        const val = localStorage.getItem(k);
        if (val) preserved[k] = val;
      }
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('wham_') && !keysToPreserve.includes(k)) {
          localStorage.removeItem(k);
        }
      });
      for (const [k, val] of Object.entries(preserved)) {
        localStorage.setItem(k, val);
      }
    } catch (e) {
      console.warn('Failed to clear cache in ErrorBoundary:', e);
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-carbon text-slate-100 flex flex-col items-center justify-center p-6 pt-safe pb-safe text-center select-none"
        >
          <div className="w-full max-w-sm bg-surface border border-white/[0.08] rounded-3xl p-5 shadow-2xl flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-rose-950/80 border border-rose-800/80 text-rose-400 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="font-mono text-base font-bold text-white">
                {this.props.fallbackTitle || 'Something went wrong'}
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                An unexpected error occurred while rendering this screen.
              </p>
              {this.state.error?.message && (
                <p className="text-[11px] font-mono text-rose-300 bg-rose-950/40 p-2.5 rounded-lg border border-rose-900/60 mt-2 break-all text-left">
                  {this.state.error.message}
                </p>
              )}
            </div>

            <div className="w-full flex flex-col gap-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 active-press transition-colors shadow"
              >
                <RotateCcw className="w-4 h-4 stroke-[2.5]" />
                <span>Reload App</span>
              </button>
              <button
                type="button"
                onClick={this.handleClearCacheAndReload}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-surface-elevated hover:bg-surface-high text-slate-200 border border-white/[0.08] font-semibold text-xs flex items-center justify-center gap-2 active-press transition-colors"
              >
                <span>Clear Cache &amp; Reload</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
