import React from 'react';
import { ArrowRight, ChartLine, Image } from 'lucide-react';
import { useModel, setStage, type MasalahDerived, type StageView } from '../../../store/modelStore';
import { useLinear } from '../../../store/linearStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { COLORS } from '../../canvas/planeParts';
import { ART_H, ART_W, artState, fracStr } from './artModel';
import { ArtDefs } from './artKit';
import { KoperasiArt } from './KoperasiArt';
import { ParkirArt } from './ParkirArt';
import { TiketArt } from './TiketArt';
import { TekaArt } from './TekaArt';

/* ============================================================================
 * HTML overlay of the Modul 3 canvas: the story illustration (fades over the
 * graph), the Ilustrasi / Grafik toggle and small graph-view helpers.
 * ========================================================================== */

/**
 * Safe drawing box in the free area: below the top pill + toggle, above the
 * dock — and above the inspector when it is a bottom sheet (portrait tablets).
 */
export function stageBox(freeW: number, w: number, h: number, inspectorOpen = true) {
  const top = 124;
  const sheet = w <= 840 && h > w; // mirrors PlaneCanvas / index.css bottom-sheet rule
  const bottom = sheet ? h - 74 - (inspectorOpen ? 0.4 * h : 52) - 14 : h - 88;
  const left = 20;
  const right = (freeW < w ? freeW : w) - 20;
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
}

const Illustration: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  const params = useModel((s) => s.params);
  const art = artState(d);
  switch (d.id) {
    case 'koperasi':
      return <KoperasiArt d={d} art={art} p={params.koperasi} />;
    case 'parkir':
      return <ParkirArt d={d} art={art} p={params.parkir} />;
    case 'tiket':
      return <TiketArt d={d} art={art} p={params.tiket} />;
    case 'teka':
      return <TekaArt d={d} art={art} p={params.teka} />;
  }
};

const DOT_PAPER = 'radial-gradient(circle, #cbd5e1 1.1px, transparent 1.3px) 0 0 / 24px 24px, #f8fafc';

const Toggle: React.FC<{ stage: StageView }> = ({ stage }) => {
  const opt = (id: StageView, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      onClick={() => setStage(id)}
      aria-pressed={stage === id}
      className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
        stage === id ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
      }`}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <div data-hud className="frosted-hud pointer-events-auto flex items-center gap-1 rounded-2xl p-1">
      {opt('ilustrasi', 'Ilustrasi', <Image className="h-3.5 w-3.5" />)}
      {opt('grafik', 'Grafik', <ChartLine className="h-3.5 w-3.5" />)}
    </div>
  );
};

/** What x and y mean, shown next to the toggle in the graph view. */
const AxisLegend: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  if (!d.varCheck.ok) return null;
  const q = (id: string | null) => d.model.options.find((o) => o.id === id);
  const qx = q(d.progress.vars.x);
  const qy = q(d.progress.vars.y);
  return (
    <div className="frosted-hud pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-2xl px-3 py-1.5 text-[12px] text-slate-700">
      <span>
        <b className="font-serif italic" style={{ color: COLORS.eq1 }}>x</b> = {qx?.label}
      </span>
      <span>
        <b className="font-serif italic" style={{ color: COLORS.eq2 }}>y</b> = {qy?.label}
      </span>
    </div>
  );
};

export const StoryOverlay: React.FC<{ d: MasalahDerived; stage: StageView }> = ({ d, stage }) => {
  const map = usePlane();
  const inspectorOpen = useLinear((s) => s.inspectorOpen && s.showHud);
  const box = stageBox(map.freeW, map.w, map.h, inspectorOpen);
  const show = stage === 'ilustrasi';
  const hasLines = d.rowGood[0] || d.rowGood[1];
  const sol = d.analysis?.solution;
  return (
    <>
      <div
        className="absolute inset-0 transition-[opacity,transform] duration-500 ease-out"
        style={{ background: DOT_PAPER, opacity: show ? 1 : 0, transform: show ? 'scale(1)' : 'scale(1.015)', visibility: show ? 'visible' : 'hidden', transitionProperty: 'opacity, transform, visibility' }}
        aria-hidden={!show}
      >
        <svg
          className="absolute"
          style={{ left: box.x, top: box.y, fontFamily: 'var(--font-sans)' }}
          width={box.w}
          height={box.h}
          viewBox={`0 0 ${ART_W} ${ART_H}`}
          role="img"
          aria-label={`Ilustrasi cerita: ${d.model.title}`}
        >
          <ArtDefs />
          <Illustration d={d} />
        </svg>
      </div>

      <div className="absolute left-4 top-[76px] flex max-w-[calc(100%-2rem)] items-start gap-2 sm:left-6" style={{ maxWidth: map.freeW - 40 }}>
        <Toggle stage={stage} />
        {!show && <AxisLegend d={d} />}
      </div>

      {!show && !hasLines && (
        <div className="absolute flex justify-center" style={{ left: 0, width: map.freeW, top: map.h / 2 - 40 }}>
          <div className="frosted-hud max-w-sm rounded-2xl px-4 py-3 text-center text-[13px] leading-snug text-slate-600">
            Garis akan muncul di sini setelah persamaanmu benar di <b>Langkah 2 · Rakit 2 Persamaan</b>.
          </div>
        </div>
      )}

      {!show && d.solved && sol && d.report && (
        <div className="absolute flex justify-center" style={{ left: 0, width: map.freeW, bottom: 84 }}>
          <button
            type="button"
            data-hud
            onClick={() => setStage('ilustrasi')}
            className="frosted-hud pointer-events-auto flex items-center gap-2 rounded-2xl px-4 py-2 text-[13px] font-semibold text-slate-800 hover:bg-white"
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: COLORS.solution }} />
            <span>
              <i className="font-serif" style={{ color: COLORS.eq1 }}>x</i> = {fracStr(sol.x)}, <i className="font-serif" style={{ color: COLORS.eq2 }}>y</i> = {fracStr(sol.y)}
            </span>
            <span className="text-slate-400">·</span>
            Lihat artinya di ilustrasi <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
