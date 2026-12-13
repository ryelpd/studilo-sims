import React from 'react';

interface State {
  hasError: boolean;
  errorMsg: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMsg: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMsg: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#eef3f8] p-6 text-center">
          <div className="frosted-hud max-w-md rounded-2xl p-6">
            <h2 className="text-lg font-bold text-slate-900">Terjadi Gangguan Render 3D</h2>
            <p className="mt-2 text-xs text-slate-600">{this.state.errorMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700"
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
