import React, { useEffect } from 'react';
import { Sparkles, Square } from 'lucide-react';
import { getIstimewa, setIstimewa, stopAnim, useIstimewa } from '../../../store/istimewaStore';

/* Floating banners above the dock: shape-change announcements and the
 * running symmetry animation status. */

const TONE = {
  info: '!border-sky-200 text-sky-900',
  good: '!border-green-300 text-green-900',
  bad: '!border-rose-300 text-rose-900',
} as const;

export const AnnounceBanner: React.FC<{ freeW: number }> = ({ freeW }) => {
  const a = useIstimewa((s) => s.announce);
  useEffect(() => {
    if (!a) return;
    const id = a.id;
    const t = setTimeout(() => {
      if (getIstimewa().announce?.id === id) setIstimewa({ announce: null });
    }, 4200);
    return () => clearTimeout(t);
  }, [a]);
  if (!a) return null;
  return (
    <div className="pointer-events-none absolute bottom-[92px] flex justify-center" style={{ left: 16, width: freeW - 32 }}>
      <div className="frosted-hud flex max-w-full items-center gap-2 rounded-2xl !border-2 !border-amber-300 px-4 py-2.5 text-sm font-semibold text-amber-900">
        <Sparkles className="h-4 w-4 shrink-0 text-amber-500" />
        {a.text}
      </div>
    </div>
  );
};

export const AnimBanner: React.FC<{ freeW: number; title: string; detail: string; tone: keyof typeof TONE }> = ({ freeW, title, detail, tone }) => (
  <div className="pointer-events-none absolute bottom-[92px] flex justify-center" style={{ left: 16, width: freeW - 32 }}>
    <div className={`frosted-hud pointer-events-auto flex max-w-full items-center gap-3 rounded-2xl !border-2 px-4 py-2 ${TONE[tone]}`}>
      <div className="min-w-0">
        <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">{title}</div>
        <div className="text-sm font-semibold">{detail}</div>
      </div>
      <button
        type="button"
        onClick={stopAnim}
        title="Hentikan animasi"
        className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-900/5 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-900/10"
      >
        <Square className="h-3 w-3" /> Stop
      </button>
    </div>
  </div>
);
