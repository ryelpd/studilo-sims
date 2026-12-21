import React, { useRef } from 'react';
import { Eraser, PencilLine, X } from 'lucide-react';
import { FingerPad } from '../../kit/FingerPad';
import { useStage } from '../../canvas/Stage';
import { clearPad, currentStory, markWrote, openPad, toggleGuide, useCerita } from '../../../store/ceritaStore';
import { countNow } from '../../../math/cerita';
import { PIC, SENT } from './layout';

/* ============================================================================
 * The shared finger pad for "Tulis Hasil". A thin wrapper also records the
 * strokes (pad-relative 0…1, like the pad itself) so the story card PNG can
 * draw what the child wrote. One pad id for the inspector and the stage
 * overlay, so both show the same writing.
 * ========================================================================== */

type Pt = [number, number];
export const ink: { key: string; strokes: Pt[][] } = { key: '', strokes: [] };

export const padKeyOf = (padKey: number, storyId: string) => `${padKey}-${storyId}`;

export const CeritaPad: React.FC<{ className?: string }> = ({ className = '' }) => {
  const box = useRef<HTMLDivElement>(null);
  const active = useRef<number | null>(null);
  const padKey = useCerita((s) => s.padKey);
  const guide = useCerita((s) => s.guide);
  const sign = useCerita((s) => s.sign);
  const moved = useCerita((s) => s.moved);
  useCerita((s) => s.pick[s.scene]);
  const story = currentStory();
  const key = padKeyOf(padKey, story.id);
  if (ink.key !== key) {
    ink.key = key;
    ink.strokes = [];
  }
  const pos = (e: React.PointerEvent): Pt => {
    const r = box.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  const end = (e: React.PointerEvent) => {
    if (active.current === e.pointerId) active.current = null;
  };
  return (
    <div
      ref={box}
      className={`relative ${className}`}
      onPointerDownCapture={(e) => {
        if (active.current !== null) return;
        active.current = e.pointerId;
        ink.strokes.push([pos(e)]);
        markWrote();
      }}
      onPointerMoveCapture={(e) => {
        if (active.current !== e.pointerId) return;
        ink.strokes[ink.strokes.length - 1]?.push(pos(e));
      }}
      onPointerUpCapture={end}
      onPointerCancelCapture={end}
    >
      <FingerPad id="cerita" guide={String(countNow(story, sign, moved))} showGuide={guide} clearKey={key} className="h-full w-full rounded-xl" />
    </div>
  );
};

export const GuideToggle: React.FC = () => {
  const guide = useCerita((s) => s.guide);
  return (
    <label className="flex min-h-16 cursor-pointer items-center gap-2 px-1 text-[15px] font-semibold text-slate-700">
      <input type="checkbox" checked={guide} onChange={toggleGuide} className="h-6 w-6 accent-[var(--mod)]" />
      Garis bantu
    </label>
  );
};

/** Big finger pad laid over the picture and the sentence strip (step 3, "Tulis"). */
export const PadOverlay: React.FC = () => {
  const open = useCerita((s) => s.padOpen);
  const map = useStage();
  if (!open) return null;
  const [x0, y0] = map.toScreen(PIC.x, PIC.y);
  const [x1, y1] = map.toScreen(PIC.x + PIC.w, SENT.y + SENT.h);
  const w = Math.min(620, x1 - x0 - 24);
  const h = Math.max(300, y1 - y0 - 16);
  return (
    <div data-hud className="pointer-events-auto absolute flex flex-col rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl" style={{ left: (x0 + x1) / 2 - w / 2, top: y0 + 8, width: w, height: h }}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-hand flex items-center gap-2 text-[24px] font-bold text-slate-900">
          <PencilLine className="h-6 w-6" style={{ color: 'var(--mod)' }} />
          <span className="hl">Papan Tulis Jari</span>
        </h3>
        <button type="button" aria-label="Tutup papan" onClick={() => openPad(false)} className="flex h-16 w-16 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100">
          <X className="h-7 w-7" />
        </button>
      </div>
      {h > 420 && <p className="mb-1 text-[15px] font-semibold text-slate-600">Tulis hasilnya dengan jarimu.</p>}
      <CeritaPad className="min-h-0 flex-1 rounded-xl border-2 border-slate-200 bg-white" />
      <div className="mt-2 flex items-center justify-between gap-2">
        <GuideToggle />
        <div className="flex gap-2">
          <button type="button" onClick={clearPad} className="inline-flex min-h-16 items-center gap-2 rounded-xl px-4 text-[16px] font-bold text-slate-700 hover:bg-slate-100">
            <Eraser className="h-5 w-5" /> Hapus
          </button>
          <button type="button" onClick={() => openPad(false)} className="inline-flex min-h-16 items-center gap-2 rounded-xl px-5 text-[16px] font-bold text-white" style={{ background: 'var(--mod)' }}>
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
