import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Volume2, X } from 'lucide-react';
import { sayText, stopSpeech } from '../../math/speech';
import { notify, setUi } from '../../store/uiStore';
import { semuaLembar } from '../scenes/laporan';
import { Btn } from './ui';

/** Full-screen show of all report pages: arrows, keys or taps go on. */
export const Presentasi: React.FC = () => {
  const [hal, setHal] = useState<Array<{ judul: string; ucap: string; src: string }> | null>(null);
  const [i, setI] = useState(0);
  const tutup = () => {
    stopSpeech();
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    setUi({ presentasi: false });
  };
  useEffect(() => {
    let ada = true;
    void document.documentElement.requestFullscreen?.().catch(() => {});
    void semuaLembar().then((l) => {
      if (!ada) return;
      if (!l.length) {
        notify('Catat dulu satu percobaan, ya.');
        return tutup();
      }
      setHal(l.map((p) => ({ judul: p.judul, ucap: p.ucap, src: p.c.toDataURL('image/jpeg', 0.92) })));
    });
    return () => void (ada = false);
  }, []); // eslint-disable-line
  const n = hal?.length ?? 0;
  const ke = (d: number) => {
    stopSpeech();
    setI((x) => Math.max(0, Math.min(n - 1, x + d)));
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') ke(1);
      else if (e.key === 'ArrowLeft') ke(-1);
      else if (e.key === 'Escape') tutup();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [n]); // eslint-disable-line
  return (
    <div role="dialog" aria-label="Mode Presentasi" className="paper-desk fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 p-4">
      {hal && (
        <div key={i} className="kertas pop-in relative" style={{ width: `min(94vw, calc((100vh - 116px) * ${1600 / 1130}))` }}>
          <span className="washi -top-3 left-1/2 -ml-[52px]" />
          <img src={hal[i].src} alt={hal[i].judul} className="block w-full rounded-[14px]" />
        </div>
      )}
      <div className="kertas flex items-center gap-1 p-1">
        <Btn title="Halaman sebelumnya" disabled={i === 0} className="!px-0" onClick={() => ke(-1)}><ChevronLeft className="h-6 w-6" /></Btn>
        <span className="min-w-[64px] text-center text-[16px] font-bold tabular-nums text-slate-800">{n ? `${i + 1} / ${n}` : '…'}</span>
        <Btn title="Halaman berikutnya" disabled={i >= n - 1} className="!px-0" onClick={() => ke(1)}><ChevronRight className="h-6 w-6" /></Btn>
        <span className="mx-1 h-8 w-px bg-slate-200" />
        <Btn title="Bacakan halaman ini" disabled={!hal} onClick={() => hal && sayText(hal[i].ucap)}><Volume2 className="h-5 w-5" />Bacakan</Btn>
        <Btn title="Tutup presentasi" onClick={tutup}><X className="h-5 w-5" />Tutup</Btn>
      </div>
    </div>
  );
};
