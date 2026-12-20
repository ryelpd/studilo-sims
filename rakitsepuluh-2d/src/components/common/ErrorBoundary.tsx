import React from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches render errors anywhere below it so a single failing component shows a
 * recovery screen instead of unmounting the whole app to a blank page.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Simulasi mengalami galat:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="fixed inset-0 flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-lg space-y-3 text-center">
          <h1 className="text-lg font-bold text-slate-900">Simulasi mengalami kendala</h1>
          <p className="text-sm text-slate-600">
            Terjadi galat saat menampilkan simulasi. Coba lanjutkan, atau muat ulang halaman jika masalah berlanjut.
          </p>
          <pre className="text-left text-[11px] text-rose-700 bg-rose-50 rounded-lg p-2 overflow-auto max-h-32">
            {this.state.error.message}
          </pre>
          <div className="flex gap-2 justify-center">
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="px-4 py-2 rounded-xl text-sm font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Coba Lanjutkan
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
