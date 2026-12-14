import React, { useRef } from 'react';
import { Eraser, Ruler as RulerIcon, X } from 'lucide-react';
import { Pt, add, dir, dist, fmtNum, heading, rad, scale, sub } from '../../math/geom';
import { ToolState, getGeo, setGeo, setTools, useGeo } from '../../store/geoStore';
import { usePlane } from './PlaneCanvas';
import { Tag, useGraphDrag } from './geoParts';

/* ============================================================================
 * Virtual instruments: precision ruler, transparent protractor and digital
 * compass. Rendered by every module (SVG layer) when toggled on in the HUD.
 * ========================================================================== */

const TOOL = '#7c3aed';
const SNAP = 0.1;

const snapAngle = (a: number, step = 1) => Math.round(a / step) * step;
const norm360 = (a: number) => ((a % 360) + 360) % 360;

/* -------------------------------------------------------------------- ruler */

const Ruler: React.FC = () => {
  const map = usePlane();
  const A = useGeo((s) => s.tools.rulerA);
  const B = useGeo((s) => s.tools.rulerB);
  const endA = useGraphDrag((p) => setTools({ rulerA: p }), SNAP);
  const endB = useGraphDrag((p) => setTools({ rulerB: p }), SNAP);
  // body drag moves both ends
  const grab = useRef<{ off: Pt } | null>(null);
  const body = useGraphDrag((p) => {
    if (!grab.current) grab.current = { off: sub(p, A) };
    const a = sub(p, grab.current.off);
    setTools({ rulerA: a, rulerB: add(a, sub(B, A)) });
  }, SNAP);

  const L = dist(A, B);
  const ang = heading(A, B);
  const a = map.toPx(A.x, A.y), b = map.toPx(B.x, B.y);
  const ppu = map.ppu;
  const width = Math.max(28, Math.min(44, ppu * 1.1));
  const total = Math.max(L + 1, 2);
  // ruler strip from 0.5 before A to 0.5 after B, lying on the right side of A→B
  const ticks: React.ReactNode[] = [];
  for (let i = 0; i <= Math.floor(total * 10); i++) {
    const t = i / 10;
    if (t > L + 0.5) break;
    const x = t * ppu;
    const big = i % 10 === 0;
    const half = i % 5 === 0;
    if (!big && ppu < 30) continue;
    ticks.push(<line key={i} x1={x} y1={0} x2={x} y2={big ? 12 : half ? 8 : 5} stroke="#334155" strokeWidth={big ? 1.3 : 0.8} />);
    if (big && (ppu >= 22 || i % 50 === 0))
      ticks.push(
        <text key={`t${i}`} x={x} y={24} fontSize={10} fontWeight={600} fill="#334155" textAnchor="middle">
          {i / 10}
        </text>,
      );
  }
  return (
    <g>
      <g transform={`translate(${a[0]} ${a[1]}) rotate(${-ang})`}>
        <g {...body.handlers} onPointerUp={(e) => { grab.current = null; body.handlers.onPointerUp(e); }} style={{ cursor: body.active ? 'grabbing' : 'move', touchAction: 'none' }}>
          <rect x={-0.5 * ppu} y={0} width={(L + 1) * ppu} height={width} rx={4} fill="#fef9c3" fillOpacity={0.78} stroke="#ca8a04" strokeWidth={1.2} />
        </g>
        <g pointerEvents="none">{ticks}</g>
        <line x1={0} y1={-0.5} x2={L * ppu} y2={-0.5} stroke={TOOL} strokeWidth={2.4} pointerEvents="none" />
      </g>
      {[
        { p: a, h: endA },
        { p: b, h: endB },
      ].map(({ p, h }, i) => (
        <g key={i} {...h.handlers} style={{ cursor: h.active ? 'grabbing' : 'grab', touchAction: 'none' }}>
          <circle cx={p[0]} cy={p[1]} r={16} fill="transparent" />
          <circle cx={p[0]} cy={p[1]} r={6} fill="#fff" stroke={TOOL} strokeWidth={2.4} />
        </g>
      ))}
      <Tag x={(a[0] + b[0]) / 2 - Math.sin(rad(ang)) * 18} y={(a[1] + b[1]) / 2 - Math.cos(rad(ang)) * 18} text={`${fmtNum(L)} cm`} color={TOOL} />
    </g>
  );
};

/* --------------------------------------------------------------- protractor */

const Protractor: React.FC = () => {
  const map = usePlane();
  const C = useGeo((s) => s.tools.protractorC);
  const rot = useGeo((s) => s.tools.protractorRot);
  const arm = useGeo((s) => s.tools.protractorArm);
  const R = 4.2; // graph units
  const move = useGraphDrag((p) => setTools({ protractorC: p }), SNAP);
  const turn = useGraphDrag((p) => setTools({ protractorRot: snapAngle(heading(C, p), 1) }), 0);
  const point = useGraphDrag((p) => {
    const a = norm360(heading(C, p) - rot);
    setTools({ protractorArm: snapAngle(a > 270 ? 0 : Math.min(180, a), 1) });
  }, 0);
  const c = map.toPx(C.x, C.y);
  const r = R * map.ppu;
  const ticks: React.ReactNode[] = [];
  for (let d = 0; d <= 180; d += 5) {
    const big = d % 10 === 0;
    const u = [Math.cos(rad(d)), -Math.sin(rad(d))];
    const r0 = r - (d % 30 === 0 ? 14 : big ? 10 : 6);
    ticks.push(<line key={d} x1={u[0] * r0} y1={u[1] * r0} x2={u[0] * r} y2={u[1] * r} stroke="#334155" strokeWidth={d % 30 === 0 ? 1.3 : 0.8} />);
    if (d % 30 === 0 && r > 90)
      ticks.push(
        <text key={`t${d}`} x={u[0] * (r - 26)} y={u[1] * (r - 26) + 4} fontSize={10} fontWeight={600} fill="#334155" textAnchor="middle">
          {d}
        </text>,
      );
  }
  const baseEnd = map.toPx(...(Object.values(add(C, scale(dir(rot), R + 0.6))) as [number, number]));
  const armEnd = map.toPx(...(Object.values(add(C, scale(dir(rot + arm), R + 0.6))) as [number, number]));
  return (
    <g>
      <g transform={`translate(${c[0]} ${c[1]}) rotate(${-rot})`}>
        <g {...move.handlers} style={{ cursor: move.active ? 'grabbing' : 'move', touchAction: 'none' }}>
          <path d={`M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z`} fill="#e0f2fe" fillOpacity={0.55} stroke="#0284c7" strokeWidth={1.2} />
        </g>
        <g pointerEvents="none">
          {ticks}
          <path d={`M0 0L${Math.cos(rad(arm)) * r * 0.42} ${-Math.sin(rad(arm)) * r * 0.42}A${r * 0.42} ${r * 0.42} 0 0 1 ${r * 0.42} 0Z`} fill={TOOL} fillOpacity={0.16} />
          <circle cx={0} cy={0} r={3} fill="#0284c7" />
        </g>
      </g>
      <line x1={c[0]} y1={c[1]} x2={baseEnd[0]} y2={baseEnd[1]} stroke="#0284c7" strokeWidth={1.6} pointerEvents="none" />
      <line x1={c[0]} y1={c[1]} x2={armEnd[0]} y2={armEnd[1]} stroke={TOOL} strokeWidth={2.2} pointerEvents="none" />
      <g {...turn.handlers} style={{ cursor: 'alias', touchAction: 'none' }}>
        <circle cx={baseEnd[0]} cy={baseEnd[1]} r={14} fill="transparent" />
        <circle cx={baseEnd[0]} cy={baseEnd[1]} r={6} fill="#fff" stroke="#0284c7" strokeWidth={2.2} />
      </g>
      <g {...point.handlers} style={{ cursor: 'grab', touchAction: 'none' }}>
        <circle cx={armEnd[0]} cy={armEnd[1]} r={14} fill="transparent" />
        <circle cx={armEnd[0]} cy={armEnd[1]} r={6} fill={TOOL} stroke="#fff" strokeWidth={2} />
      </g>
      <Tag x={c[0]} y={c[1] + 18} text={`${fmtNum(arm)}°`} color={TOOL} />
    </g>
  );
};

/* ------------------------------------------------------------------ compass */

const Compass: React.FC = () => {
  const map = usePlane();
  const C = useGeo((s) => s.tools.compassC);
  const r = useGeo((s) => s.tools.compassR);
  const arcs = useGeo((s) => s.tools.arcs);
  const sweep = useRef<{ from: number; last: number; acc: number } | null>(null);
  const [pencilAng, setPencilAng] = React.useState(-30);
  const [live, setLive] = React.useState<{ from: number; to: number } | null>(null);

  const needle = useGraphDrag((p) => setTools({ compassC: p }), SNAP);
  const knob = useGraphDrag((p) => setTools({ compassR: Math.max(0.3, Math.round(dist(C, p) * 2 * 10) / 10) }), 0);
  const pencil = useGraphDrag((p) => {
    const a = heading(C, p);
    if (!sweep.current) sweep.current = { from: pencilAng, last: pencilAng, acc: 0 };
    let d = a - sweep.current.last;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    sweep.current.acc = Math.max(-359, Math.min(359, sweep.current.acc + d));
    sweep.current.last = a;
    setPencilAng(a);
    setLive({ from: sweep.current.from, to: sweep.current.from + sweep.current.acc });
  }, 0);

  const endSweep = (e: React.PointerEvent) => {
    pencil.handlers.onPointerUp(e);
    const s = sweep.current;
    sweep.current = null;
    setLive(null);
    if (s && Math.abs(s.acc) > 4) {
      const from = Math.min(s.from, s.from + s.acc), to = Math.max(s.from, s.from + s.acc);
      setTools({ arcs: [...arcs, { c: C, r, from, to }].slice(-12) });
    }
  };

  const arcPath = (c: Pt, rr: number, from: number, to: number) => {
    const n = Math.max(6, Math.ceil(Math.abs(to - from) / 3));
    const pts = Array.from({ length: n + 1 }, (_, i) => {
      const q = add(c, scale(dir(from + ((to - from) * i) / n), rr));
      return map.toPx(q.x, q.y).join(' ');
    });
    return `M${pts.join('L')}`;
  };

  const c = map.toPx(C.x, C.y);
  const P = add(C, scale(dir(pencilAng), r));
  const p = map.toPx(P.x, P.y);
  const M = add(C, scale(dir(pencilAng), r / 2));
  const m = map.toPx(M.x, M.y);
  // hinge drawn above the legs
  const nrm = [-(p[1] - c[1]), p[0] - c[0]];
  const nl = Math.hypot(nrm[0], nrm[1]) || 1;
  const up = nrm[1] < 0 ? 1 : -1;
  const hinge = [m[0] + (nrm[0] / nl) * up * Math.max(40, Math.min(90, r * map.ppu * 0.6)), m[1] + (nrm[1] / nl) * up * Math.max(40, Math.min(90, r * map.ppu * 0.6))];

  return (
    <g>
      {arcs.map((a, i) => (
        <path key={i} d={arcPath(a.c, a.r, a.from, a.to)} fill="none" stroke={TOOL} strokeWidth={1.8} opacity={0.85} pointerEvents="none" />
      ))}
      {live && <path d={arcPath(C, r, live.from, live.to)} fill="none" stroke={TOOL} strokeWidth={2.2} pointerEvents="none" />}
      <circle cx={c[0]} cy={c[1]} r={r * map.ppu} fill="none" stroke={TOOL} strokeWidth={1} strokeDasharray="3 6" opacity={0.35} pointerEvents="none" />
      {/* legs */}
      <path d={`M${c[0]} ${c[1]}L${hinge[0]} ${hinge[1]}L${p[0]} ${p[1]}`} fill="none" stroke="#475569" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" />
      <circle cx={hinge[0]} cy={hinge[1]} r={6} fill="#334155" pointerEvents="none" />
      <line x1={c[0]} y1={c[1]} x2={p[0]} y2={p[1]} stroke={TOOL} strokeWidth={1.2} strokeDasharray="4 4" pointerEvents="none" />
      <g {...needle.handlers} style={{ cursor: needle.active ? 'grabbing' : 'move', touchAction: 'none' }}>
        <circle cx={c[0]} cy={c[1]} r={16} fill="transparent" />
        <path d={`M${c[0]} ${c[1]}l-5 -12h10z`} fill="#334155" />
        <circle cx={c[0]} cy={c[1]} r={3.5} fill={TOOL} />
      </g>
      <g {...knob.handlers} style={{ cursor: 'ew-resize', touchAction: 'none' }}>
        <circle cx={m[0]} cy={m[1]} r={14} fill="transparent" />
        <rect x={m[0] - 7} y={m[1] - 7} width={14} height={14} rx={4} fill="#fff" stroke={TOOL} strokeWidth={2} />
      </g>
      <g {...pencil.handlers} onPointerUp={endSweep} onPointerCancel={endSweep} style={{ cursor: 'crosshair', touchAction: 'none' }}>
        <circle cx={p[0]} cy={p[1]} r={16} fill="transparent" />
        <path d={`M${p[0]} ${p[1]}l-4 -11h8z`} fill="#f59e0b" stroke="#92400e" strokeWidth={1} />
        <circle cx={p[0]} cy={p[1]} r={2.6} fill="#0f172a" />
      </g>
      <Tag x={hinge[0]} y={hinge[1] - 18} text={`r = ${fmtNum(r)} cm`} color={TOOL} />
    </g>
  );
};

/** SVG layer with whichever instruments are on. */
export const DrawingTools: React.FC = () => {
  const t = useGeo((s) => s.tools);
  return (
    <g>
      {t.compass && <Compass />}
      {t.protractor && <Protractor />}
      {t.ruler && <Ruler />}
    </g>
  );
};

/** Floating readout card (bottom-left) with instrument helpers. */
export const ToolCard: React.FC = () => {
  const t = useGeo((s) => s.tools);
  const showHud = useGeo((s) => s.showHud);
  if (!showHud || !(t.ruler || t.protractor || t.compass)) return null;
  const L = dist(t.rulerA, t.rulerB);
  return (
    <div data-hud className="frosted-hud fixed bottom-24 left-4 z-20 w-56 rounded-2xl p-3 text-[12px] text-slate-700 sm:left-6">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wide text-violet-700">Alat Lukis & Ukur</span>
        <button type="button" title="Tutup semua alat" className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100" onClick={() => setTools({ ruler: false, protractor: false, compass: false })}>
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      {t.ruler && (
        <div className="flex items-center justify-between py-0.5">
          <span>Penggaris</span>
          <b className="tabular-nums">{fmtNum(L)} cm</b>
        </div>
      )}
      {t.protractor && (
        <div className="flex items-center justify-between py-0.5">
          <span>Busur derajat</span>
          <b className="tabular-nums">{fmtNum(t.protractorArm)}°</b>
        </div>
      )}
      {t.compass && (
        <>
          <div className="flex items-center justify-between py-0.5">
            <span>Jari-jari jangka</span>
            <b className="tabular-nums">{fmtNum(t.compassR)} cm</b>
          </div>
          <div className="mt-1.5 flex gap-1.5">
            {t.ruler && (
              <button type="button" onClick={() => setTools({ compassR: Math.round(L * 10) / 10 })} className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-violet-50 px-2 py-1 font-semibold text-violet-700 hover:bg-violet-100">
                <RulerIcon className="h-3.5 w-3.5" /> r = penggaris
              </button>
            )}
            <button type="button" onClick={() => setTools({ arcs: [] })} className="flex items-center justify-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-semibold text-slate-600 hover:bg-slate-200" title="Hapus busur jangka">
              <Eraser className="h-3.5 w-3.5" /> Hapus
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-snug text-slate-500">Seret jarum untuk memindah, kotak tengah untuk jari-jari, ujung pensil untuk melukis busur.</p>
        </>
      )}
      {t.protractor && !t.compass && <p className="mt-1 text-[11px] leading-snug text-slate-500">Seret titik biru untuk memutar busur, titik ungu untuk mengukur sudut.</p>}
    </div>
  );
};

/** Graph point at a fraction of the free drawing area (fx across, fy down). */
function viewPoint(fx: number, fy: number): Pt {
  const { view, plane } = getGeo();
  const ppu = plane.freeW / view.spanX;
  const sx = plane.freeW * fx, sy = plane.h * fy;
  const round = (v: number) => Math.round(v * 2) / 2;
  return { x: round(view.cx + (sx - plane.freeW / 2) / ppu), y: round(view.cy - (sy - plane.h / 2) / ppu) };
}

/** Toggle helper used by the HUD: a tool switched on appears inside the current view. */
export function toggleTool(k: 'ruler' | 'protractor' | 'compass') {
  setGeo((s) => {
    const on = !s.tools[k];
    const patch: Partial<ToolState> = { [k]: on };
    if (on && k === 'ruler') {
      const a = viewPoint(0.3, 0.8);
      patch.rulerA = a;
      patch.rulerB = { x: a.x + 6, y: a.y };
    }
    if (on && k === 'protractor') patch.protractorC = viewPoint(0.5, 0.72);
    if (on && k === 'compass') patch.compassC = viewPoint(0.72, 0.62);
    return { tools: { ...s.tools, ...patch } };
  });
}
