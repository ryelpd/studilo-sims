import React from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-screen w-screen items-center justify-center bg-[#d8d5d0] p-6">
          <div className="frosted-hud max-w-md space-y-3 p-6 text-center">
            <h2 className="text-xl font-bold text-slate-900">Terjadi Kendala Tampilan 3D</h2>
            <p className="text-xs text-slate-600">{this.state.error.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
            >
              Muat Ulang Simulasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
