import React, { useEffect, useRef } from 'react';
import { useVibra } from '../../store/VibraContext';
import {
  classifySoundSpectrum,
  computePendulum,
  computeRuler,
  computeSpring,
} from '../../physics/waveEngine';

interface LiveWaveformCanvasProps {
  mode: 'vibration' | 'oscilloscope';
}

export const LiveWaveformCanvas: React.FC<LiveWaveformCanvasProps> = ({ mode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const {
    vibrationObject,
    pendulumLength,
    pendulumMass,
    springK,
    rulerLengthCm,
    vibAmplitude,
    spectrumFreq,
    spectrumAmp,
    simTimeRef,
  } = useVibra();

  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Dark studio oscilloscope grid background
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = 1;
          for (let gx = 0; gx <= w; gx += 28) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, h);
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          const tNow = simTimeRef.current;

          if (mode === 'vibration') {
            const phys =
              vibrationObject === 'bandul'
                ? computePendulum(pendulumLength)
                : vibrationObject === 'pegas'
                  ? computeSpring(pendulumMass, springK)
                  : computeRuler(rulerLengthCm);

            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const windowSec = 4.0;
            for (let px = 0; px <= w; px += 2) {
              const tSample = tNow - ((w - px) / w) * windowSec;
              const yNorm = Math.cos(tSample * phys.angularFreq) * vibAmplitude;
              const py = h / 2 - yNorm * (h * 0.36);
              if (px === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // Current marker dot at right edge
            const currY = h / 2 - Math.cos(tNow * phys.angularFreq) * vibAmplitude * (h * 0.36);
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.arc(w - 4, currY, 4, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const info = classifySoundSpectrum(spectrumFreq);
            const strokeColor =
              info.zone === 'infrasonik' ? '#818cf8' : info.zone === 'audiosonik' ? '#34d399' : '#22d3ee';
            const cyclesAcross = 1.5 + Math.log10(Math.max(1, spectrumFreq)) * 2.8;

            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            for (let px = 0; px <= w; px += 2) {
              const u = px / w;
              const phase = u * cyclesAcross * Math.PI * 2 - tNow * 8;
              const yNorm = Math.sin(phase) * spectrumAmp;
              const py = h / 2 - yNorm * (h * 0.38);
              if (px === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
          }
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    mode,
    vibrationObject,
    pendulumLength,
    pendulumMass,
    springK,
    rulerLengthCm,
    vibAmplitude,
    spectrumFreq,
    spectrumAmp,
    simTimeRef,
  ]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300">
        <span>{mode === 'vibration' ? 'Grafik Simpangan y vs Waktu (t)' : 'Osiloskop (Frekuensi & Amplitudo)'}</span>
        <span className="font-mono-tech text-[10px] text-sky-400">LIVE</span>
      </div>
      <canvas ref={canvasRef} width={280} height={86} className="block h-[86px] w-full" />
    </div>
  );
};
