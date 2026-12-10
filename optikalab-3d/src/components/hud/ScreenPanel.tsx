import React, { useEffect, useRef } from 'react';
import { MonitorUp } from 'lucide-react';
import type { ScreenCaptureResult } from '../../physics/lensSystem';
import { useOptics } from '../../store/OpticsContext';
import { SCREEN_FRAMES } from '../three/ImageScreen3D';
import { drawScreenPicture, type ScreenPicture } from '../three/screenImage';

const fmt = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');

interface Props {
  capture: ScreenCaptureResult;
  picture: ScreenPicture;
  shape: 'full' | 'lower';
  /** Screen position shown on the slider (cm). */
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  /** What the slider measures, e.g. "Jarak layar dari lensa". */
  valueLabel: string;
  /** Distance from the last lens/mirror to the screen (the measured s'), cm. */
  measuredSPrimeCm: number;
  opticName: string;
}

/** Toggle, slider, a preview of what the screen shows, and what it means. */
export const ScreenPanel: React.FC<Props> = ({
  capture,
  picture,
  shape,
  value,
  min,
  max,
  onChange,
  valueLabel,
  measuredSPrimeCm,
  opticName,
}) => {
  const { screenEnabled, setScreenEnabled } = useOptics();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frame = SCREEN_FRAMES[shape];

  useEffect(() => {
    if (canvasRef.current && screenEnabled) drawScreenPicture(canvasRef.current, frame, picture, true);
  }, [frame, picture, screenEnabled]);

  let message: React.ReactNode;
  let tone = 'bg-slate-50 border-slate-200 text-slate-700';
  switch (capture.status) {
    case 'tajam':
      tone = 'bg-emerald-50 border-emerald-300 text-emerald-900';
      message = (
        <>
          <strong>Bayangan nyata TAJAM di layar.</strong> Jarak layar dari {opticName} = s' ={' '}
          <span className="font-mono-tech font-bold">{fmt(measuredSPrimeCm)} cm</span>. Catat ke tabel!
        </>
      );
      break;
    case 'kabur':
      tone = 'bg-amber-50 border-amber-300 text-amber-900';
      message = (
        <>
          <strong>Bayangan masih kabur.</strong> Geser layar {capture.offsetCm > 0 ? 'mendekati' : 'menjauhi'}{' '}
          {opticName} sampai bayangan tajam.
        </>
      );
      break;
    case 'maya':
      tone = 'bg-sky-50 border-sky-300 text-sky-900';
      message = (
        <>
          <strong>Bayangan MAYA tidak dapat ditangkap layar.</strong> Di mana pun layar diletakkan, hanya tampak cahaya
          samar. Bayangan maya hanya terlihat dengan melihat langsung ke {opticName}.
        </>
      );
      break;
    case 'tak-hingga':
      message = (
        <>
          <strong>Sinar keluar sejajar</strong> (benda di titik fokus): bayangan di tak terhingga, layar hanya terang
          merata.
        </>
      );
      break;
    case 'tidak-ada':
      message = <>Tidak ada lensa di antara benda dan layar.</>;
      break;
    default:
      message = <>Letakkan layar di belakang {opticName}.</>;
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
      <label className="flex items-center justify-between cursor-pointer">
        <span className="flex items-center gap-1.5 font-bold text-slate-800">
          <MonitorUp className="w-3.5 h-3.5 text-violet-600" />
          Layar Penangkap Bayangan
        </span>
        <input
          type="checkbox"
          checked={screenEnabled}
          onChange={(e) => setScreenEnabled(e.target.checked)}
          className="w-4 h-4 accent-violet-600 cursor-pointer"
        />
      </label>

      {screenEnabled && (
        <>
          <label className="block space-y-1">
            <div className="flex justify-between font-semibold">
              <span>{valueLabel}</span>
              <span className="font-mono-tech font-bold">{fmt(value)} cm</span>
            </div>
            <input
              type="range"
              min={min}
              max={max}
              step={0.5}
              value={value}
              onChange={(e) => onChange(Number(e.target.value))}
              className="w-full accent-violet-600 cursor-pointer"
            />
          </label>

          <div className="flex gap-2.5 items-start">
            <canvas
              ref={canvasRef}
              width={120}
              height={Math.round((120 * frame.heightCm) / frame.widthCm)}
              className="w-[68px] rounded-md border border-slate-300 shrink-0 bg-[#e9e6df]"
              aria-label="Tampilan layar"
            />
            <div className={`rounded-lg border p-2 text-[11px] leading-snug flex-1 ${tone}`}>{message}</div>
          </div>
          <p className="text-[10px] text-slate-500">Tip: seret layar langsung di meja 3D.</p>
        </>
      )}
    </div>
  );
};
