import React from 'react';
import { ZoomIn } from 'lucide-react';
import { useLab } from '../../store/LabContext';
import type { ModuleId } from '../../types/lab';

interface BioZoomDockProps {
  contextualActions?: React.ReactNode;
}

const SCALE_STOPS: { label: string; mag: string; value: number; module: ModuleId }[] = [
  { label: 'Organisme', mag: '1×', value: 5, module: 'hierarchy' },
  { label: 'Sistem', mag: '10×', value: 25, module: 'organ' },
  { label: 'Organ', mag: '100×', value: 45, module: 'organ' },
  { label: 'Jaringan', mag: '1.000×', value: 68, module: 'tissue' },
  { label: 'Sel', mag: '10.000×', value: 94, module: 'cell' },
];

function formatMagnification(val: number): string {
  // Exponential interpolation from 1x (val=0) to 10,000x (val=100)
  const exp = (val / 100) * 4;
  const mag = Math.round(Math.pow(10, exp));
  if (mag >= 1000) return `${mag.toLocaleString('id-ID')}×`;
  return `${mag}×`;
}

export const BioZoomDock: React.FC<BioZoomDockProps> = ({ contextualActions }) => {
  const { bioZoomValue, setBioZoomValue, setActiveModule, hudHidden } = useLab();

  if (hudHidden) return null;

  return (
    <div
      data-no-pan="true"
      className="pointer-events-auto fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 max-w-[95vw]"
    >
      {contextualActions && (
        <div className="flex flex-wrap items-center justify-center gap-1.5">{contextualActions}</div>
      )}

      <div className="frosted-hud rounded-2xl sm:rounded-full px-3.5 sm:px-5 py-2.5 flex flex-col sm:flex-row items-center gap-2.5 sm:gap-4 w-full sm:w-auto">
        <div className="flex items-center gap-2 shrink-0">
          <span className="w-7 h-7 rounded-full bg-slate-900 text-white flex items-center justify-center">
            <ZoomIn className="w-3.5 h-3.5" />
          </span>
          <div className="leading-tight">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Bio-Zoom
            </div>
            <div className="font-mono-tech text-xs font-bold text-slate-900 min-w-[60px]">
              {formatMagnification(bioZoomValue)}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1 w-[260px] sm:w-[320px]">
          <input
            type="range"
            min={0}
            max={100}
            value={bioZoomValue}
            aria-label="Bio-Zoom Slider"
            onChange={(e) => setBioZoomValue(Number(e.target.value))}
            className="w-full h-1.5 accent-emerald-600 cursor-pointer rounded-lg bg-slate-200"
          />
          <div className="flex justify-between text-[10px] font-semibold text-slate-500">
            {SCALE_STOPS.map((stop) => {
              const isNear = Math.abs(bioZoomValue - stop.value) < 13;
              return (
                <button
                  key={stop.label}
                  type="button"
                  onClick={() => {
                    setActiveModule(stop.module);
                    setBioZoomValue(stop.value);
                  }}
                  className={`transition-colors cursor-pointer px-1 rounded ${
                    isNear ? 'text-emerald-700 font-bold' : 'hover:text-slate-800'
                  }`}
                >
                  {stop.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
