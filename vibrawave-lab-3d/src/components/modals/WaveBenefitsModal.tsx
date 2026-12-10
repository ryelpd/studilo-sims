import React from 'react';
import { Radio, Waves, Activity, ScanLine, X } from 'lucide-react';
import { WAVE_APPLICATIONS } from '../../physics/waveEngine';
import { useVibra } from '../../store/VibraContext';

const ICONS = [Radio, Waves, ScanLine, Activity];

export const WaveBenefitsModal: React.FC = () => {
  const { showWaveBenefitsModal, setShowWaveBenefitsModal } = useVibra();
  if (!showWaveBenefitsModal) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm">
      <div className="frosted-hud w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <span className="inline-block rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
              TP 5 — Aplikasi Gelombang
            </span>
            <h2 className="mt-1 text-lg font-bold text-slate-900">Etalase Manfaat Gelombang dalam Kehidupan</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowWaveBenefitsModal(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Tutup Etalase Manfaat Gelombang"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
          {WAVE_APPLICATIONS.map((card, idx) => {
            const Icon = ICONS[idx % ICONS.length];
            return (
              <div
                key={card.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-sky-300 hover:bg-white"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-white"
                      style={{ backgroundColor: card.accentColor }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{card.title}</h3>
                      <p className="text-[11px] font-medium text-slate-500">{card.waveCategory}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-700">{card.description}</p>
                </div>
                <div className="mt-3 rounded-lg bg-slate-100 px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold text-slate-700">
                  Frekuensi: {card.frequencyRange}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
