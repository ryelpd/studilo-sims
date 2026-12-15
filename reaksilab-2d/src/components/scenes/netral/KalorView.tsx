import React, { useId, useMemo, useRef, useState } from 'react';
import { ArtLayer, ArtMask, SheetItem, artMap, getManifest } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { Vessel, vesselGeom } from '../../kit/Vessel';
import { BenchShadow, LabBackdrop, StandItem, Tape } from '../../kit/LabBench';
import { DONE_T, T0, THERMO, deltaT, fmt, progressAt, tempAt, type ThermoId, type ThermoSide } from '../../../science/netral';
import { dropReagent, getNetral, logThermo, setCup, setNetral, useNetral, type Cup } from '../../../store/netralStore';
import { useUi } from '../../../store/uiStore';
import { BenchPill, ColorTag, Particle, PropRect, ShelfStock, SvgEqLines, SvgEquation, innerOf, propRect, useWorldPointer, type Kind, type Rect } from './common';

/* ============================================================================
 * Sub-Lab 3B — Komparator Eksoterm & Endoterm (Sistem vs Lingkungan), on the
 * shared lab bench. Two calorimeters stand on the worktop (eksoterm left,
 * endoterm right) with their thermometers through the lid and the solid
 * reagent in a watch glass beside each. A dashed boundary inside each cup
 * separates the SISTEM (the reacting / dissolving particles) from the
 * LINGKUNGAN (water, glass, thermometer); heat arrows cross it outward
 * (eksoterm, red) or inward (endoterm, blue). Energy-level diagrams hang on
 * whiteboards above each station, the temperature–time chart runs on the
 * data-logger monitor in the middle, the heat-flow read-outs (hand pictograms)
 * sit on the cabinet strip. Everything follows the same progress p(t).
 * ========================================================================== */

const CAL_W = 340;
const T_MAX_CHART = 30;
const HOT = '#dc2626';
const COLD = '#0284c7';
const sideColor = (s: ThermoSide) => (s === 'exo' ? HOT : COLD);
const CUP_BOTTOM = 846; // glass bottom of both calorimeters (front row)

interface Station {
  cup: number; // cx of the calorimeter glass
  dish: number; // cx of the reagent dish
  board: Rect;
  pill: Rect;
}
const ST: Record<ThermoSide, Station> = {
  exo: { cup: 196, dish: 436, board: { x: 14, y: 296, w: 540, h: 202 }, pill: { x: 20, y: 884, w: 572, h: 104 } },
  endo: { cup: 1404, dish: 1164, board: { x: 1046, y: 296, w: 540, h: 202 }, pill: { x: 1008, y: 884, w: 572, h: 104 } },
};
const MON = propRect('monitor', 800, 704, 500);
const SCREEN = innerOf('monitor', MON);
const MID_PILL: Rect = { x: 608, y: 884, w: 384, h: 104 };

/* ------------------------------------------------------------ thermometer */

const TH_T0Y = 821; // canvas y of 0 °C
const TH_T50Y = 209; // canvas y of 50 °C
const Thermometer: React.FC<{ cx: number; bottom: number; height: number; T: number; color: string }> = ({ cx, bottom, height, T, color }) => {
  const m = getManifest('m3-termometer');
  const uid = useId().replace(/:/g, '');
  if (!m) return null;
  const kaca = m.layers.find((l) => l.id === 'kaca')!;
  const s = height / kaca.bbox[3];
  const x0 = cx - 300 * s;
  const y0 = bottom - (kaca.bbox[1] + kaca.bbox[3]) * s;
  const a = artMap(m, x0, y0, m.width * s);
  const yT = (t: number) => a.y(TH_T0Y - (Math.max(-4, Math.min(52, t)) / 50) * (TH_T0Y - TH_T50Y));
  const top = yT(T);
  return (
    <g pointerEvents="none">
      <defs>
        <ArtMask a={a} id="rongga" maskId={`th-${uid}`} />
      </defs>
      <ArtLayer a={a} id="kaca" />
      <g mask={`url(#th-${uid})`}>
        <rect x={a.x(230)} y={top} width={140 * a.s} height={a.y(1010) - top} fill={color} />
      </g>
      {[0, 10, 20, 30, 40, 50].map((v) => (
        <g key={v}>
          <line x1={a.x(262)} x2={a.x(286)} y1={yT(v)} y2={yT(v)} stroke="#0f172a" strokeWidth={1.6} />
          <text x={a.x(258)} y={yT(v) + 5} textAnchor="end" fontSize={14} fontWeight={700} fill="#334155" stroke="#ffffff" strokeWidth={3} style={{ paintOrder: 'stroke' }}>
            {v}
          </text>
        </g>
      ))}
    </g>
  );
};

/* ------------------------------------------- whiteboard: energy diagram */

const BoardDiagram: React.FC<{ side: ThermoSide; p: number; cup: Cup }> = ({ side, p, cup }) => {
  const r = THERMO[cup.reagent];
  const exo = side === 'exo';
  const col = sideColor(side);
  const board = ST[side].board;
  const ib = innerOf('papan_lebar', board);
  const started = cup.phase !== 'siap';
  const twoLine = r.reactants.length > 1;
  // left column: station title + equation; right column: the diagram
  const lx = ib.x + 16;
  const dx = ib.x + 236;
  const dw = ib.x + ib.w - 10 - dx;
  const hi = ib.y + 46;
  const lo = ib.y + ib.h - 30;
  const yR = exo ? hi : lo;
  const yP = exo ? lo : hi;
  const rx0 = dx + 28;
  const rx1 = dx + 98;
  const px0 = dx + dw - 130;
  const px1 = dx + dw - 6;
  const ax = (rx1 + px0) / 2 - 4;
  const yNow = yR + (yP - yR) * p;
  return (
    <g onClick={() => setNetral({ selected: 'energi' })} style={{ cursor: 'pointer' }}>
      <PropRect set="m3-papan" id="papan_lebar" r={board} />
      {/* station title */}
      <rect x={lx} y={ib.y + 12} width={8} height={26} rx={4} fill={col} />
      <text x={lx + 16} y={ib.y + 33} fontSize={21} fontWeight={900} fill={col}>
        {exo ? 'EKSOTERM' : 'ENDOTERM'}
      </text>
      <g transform={`translate(${lx} ${ib.y + 46})`}>
        <rect width={196} height={30} rx={9} fill={col} />
        <text x={98} y={21} textAnchor="middle" fontSize={15} fontWeight={800} fill="#ffffff">
          ΔH {exo ? '< 0' : '> 0'} · {exo ? 'suhu naik' : 'suhu turun'}
        </text>
      </g>
      {twoLine ? (
        <SvgEqLines reactants={r.reactants} products={r.products} x={lx} y={ib.y + 102} size={15} lh={1.2} per={2} fill="#1e3a8a" />
      ) : (
        <SvgEquation reactants={r.reactants} products={r.products} x={lx} y={ib.y + 104} size={15} anchor="start" fill="#1e3a8a" />
      )}
      <text x={lx} y={ib.y + (twoLine ? 146 : 128)} fontSize={14} fontWeight={700} fill={col}>
        {exo ? 'energi turun → kalor dilepas' : 'energi naik → kalor diserap'}
      </text>
      {/* diagram */}
      <line x1={dx + 8} x2={dx + 8} y1={ib.y + ib.h - 6} y2={ib.y + 14} stroke="#0f172a" strokeWidth={2.5} markerEnd="url(#m3-arrow-dark)" />
      <text transform={`rotate(-90 ${dx - 2} ${ib.y + ib.h / 2})`} x={dx - 2} y={ib.y + ib.h / 2} textAnchor="middle" fontSize={14} fontWeight={700} fill="#334155">
        Energi (H)
      </text>
      <path d={`M${rx1} ${yR} L${px0} ${yP}`} stroke="#94a3b8" strokeWidth={2} strokeDasharray="6 6" fill="none" />
      <line x1={rx0} x2={rx1} y1={yR} y2={yR} stroke="#0f172a" strokeWidth={5} strokeLinecap="round" />
      <text x={dx + 16} y={yR - 9} fontSize={14} fontWeight={800} fill="#0f172a">
        {r.levelR}
      </text>
      <text x={(rx0 + rx1) / 2} y={yR + 19} textAnchor="middle" fontSize={14} fontWeight={700} fill="#64748b">
        sebelum
      </text>
      <line x1={px0} x2={px1} y1={yP} y2={yP} stroke={col} strokeWidth={5} strokeLinecap="round" opacity={started ? 0.35 + 0.65 * p : 0.3} />
      <text x={ib.x + ib.w - 6} y={yP - 9} textAnchor="end" fontSize={14} fontWeight={800} fill={col} opacity={started ? 0.4 + 0.6 * p : 0.45}>
        {r.levelP}
      </text>
      <text x={(px0 + px1) / 2} y={yP + 19} textAnchor="middle" fontSize={14} fontWeight={700} fill="#64748b">
        sesudah
      </text>
      {/* ΔH arrow grows with progress */}
      {started && p > 0.02 && (
        <g>
          <line x1={ax} x2={ax} y1={yR} y2={yNow} stroke={col} strokeWidth={5} markerEnd={`url(#m3-arrow-${side})`} />
          <text x={ax + 10} y={(yR + yP) / 2 - 16} fontSize={15} fontWeight={800} fill={col} stroke="#ffffff" strokeWidth={4} style={{ paintOrder: 'stroke' }}>
            ΔH {exo ? '< 0' : '> 0'}
          </text>
          <text x={ax + 10} y={(yR + yP) / 2 + 2} fontSize={14} fontWeight={700} fill={col} stroke="#ffffff" strokeWidth={4} style={{ paintOrder: 'stroke' }}>
            {fmt(r.dH, 1)} kJ/mol
          </text>
        </g>
      )}
      {/* state marker */}
      <circle cx={rx1 + (px0 - rx1) * p} cy={yNow} r={8} fill={started ? col : '#cbd5e1'} stroke="#0f172a" strokeWidth={2} />
    </g>
  );
};

/* -------------------------------------------------------------- the cup */

interface Pt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
}

const ITEM: Record<string, string> = { naoh: 'naoh', nh4no3: 'nh4no3', urea: 'urea' };
const DISH_SIZE = 150;

const CupStation: React.FC<{ side: ThermoSide }> = ({ side }) => {
  const cup = useNetral((s) => s[side]);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const st = ST[side];
  const r = THERMO[cup.reagent];
  const exo = side === 'exo';
  const col = sideColor(side);
  const p = cup.phase === 'bereaksi' || cup.phase === 'selesai' ? progressAt(cup.t) : 0;
  const T = cup.phase === 'siap' || cup.phase === 'jatuh' ? T0 : tempAt(r, cup.mass, cup.t);
  const rate = cup.phase === 'bereaksi' || cup.phase === 'selesai' ? Math.exp(-cup.t / 2.6) : 0; // d p / dt (normalised)
  const H = (CAL_W * 1200) / 900;
  const ox = st.cup - (451 / 900) * CAL_W;
  const oy = CUP_BOTTOM - (1013 / 1200) * H;
  const g = useMemo(() => vesselGeom('kalorimeter', ox, oy, CAL_W)!, [ox, oy]);
  const neutral = cup.reagent === 'netralisasi';
  const level = neutral ? (cup.phase === 'siap' || cup.phase === 'jatuh' ? 0.4 : 0.76) : 0.72;
  const surf = g.surface(level);
  const cav = g.cav;
  const sys = { x: cav.x + cav.w * 0.38, y: cav.y + cav.h * 0.64, r: 58 };
  const [holeX] = g.a.p([554, 261]);
  const thBottom = cav.y + cav.h - 20;
  const thH = 310;
  const thTop = thBottom - thH;
  const kaca = g.a.box(g.a.layer('kaca'));
  const toWorld = useWorldPointer();

  // particles (water outside the boundary, ions inside)
  const water = useRef<Pt[]>([]);
  const ions = useRef<Pt[]>([]);
  const fall = useRef<{ from: { x: number; y: number } } | null>(null);
  const [tick, setTick] = useState(0);
  if (water.current.length === 0) {
    for (let i = 0; i < 14; i++) {
      let px = 0;
      let py = 0;
      do {
        px = cav.x + 16 + Math.random() * (cav.w - 32);
        py = surf + 16 + Math.random() * (cav.y + cav.h - surf - 30);
      } while (Math.hypot(px - sys.x, py - sys.y) < sys.r + 14);
      water.current.push({ x: px, y: py, vx: 0, vy: 0, rot: Math.random() * 360 });
    }
    for (let i = 0; i < 12; i++) ions.current.push({ x: sys.x + (Math.random() - 0.5) * 40, y: sys.y + 30, vx: 0, vy: 0, rot: Math.random() * 360 });
  }
  useFrame((dt, t) => {
    const speed = 14 + 70 * Math.max(0, (T - 5) / 40);
    for (const w of water.current) {
      w.vx += (Math.random() - 0.5) * speed * 8 * dt;
      w.vy += (Math.random() - 0.5) * speed * 8 * dt;
      w.vx *= Math.exp(-dt * 2);
      w.vy *= Math.exp(-dt * 2);
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.rot += dt * speed * 0.8;
      w.x = Math.max(cav.x + 13, Math.min(cav.x + cav.w - 13, w.x));
      w.y = Math.max(surf + 13, Math.min(cav.y + cav.h - 13, w.y));
      const d = Math.hypot(w.x - sys.x, w.y - sys.y);
      if (d < sys.r + 13) {
        w.x = sys.x + ((w.x - sys.x) / (d || 1)) * (sys.r + 13);
        w.y = sys.y + ((w.y - sys.y) / (d || 1)) * (sys.r + 13);
      }
    }
    // ions spread from the solid at the bottom of the system circle as p grows
    ions.current.forEach((q, i) => {
      const free = i < Math.round(p * ions.current.length);
      if (free) {
        q.vx += (Math.random() - 0.5) * 300 * dt;
        q.vy += (Math.random() - 0.5) * 300 * dt;
      }
      q.vx *= Math.exp(-dt * 2.5);
      q.vy *= Math.exp(-dt * 2.5);
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.rot += dt * 40;
      const d = Math.hypot(q.x - sys.x, q.y - sys.y);
      const lim = sys.r - 11;
      if (d > lim) {
        q.x = sys.x + ((q.x - sys.x) / d) * lim;
        q.y = sys.y + ((q.y - sys.y) / d) * lim;
      }
      if (!free) {
        q.x += (sys.x + ((i % 4) - 1.5) * 12 - q.x) * Math.min(1, dt * 4);
        q.y += (sys.y + sys.r - 20 - Math.floor(i / 4) * 9 - q.y) * Math.min(1, dt * 4);
      }
    });
    setTick(t);
  });

  // --- drag the reagent into the cup ---------------------------------------
  const dishH = neutral ? 0 : DISH_SIZE * 0.58;
  const tray = { x: st.dish, y: CUP_BOTTOM + 2 - dishH / 2 };
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const dragId = useRef<number | null>(null);
  const overCup = (q: { x: number; y: number }) => q.x > kaca.x - 20 && q.x < kaca.x + kaca.width + 20 && q.y > kaca.y - 90 && q.y < cav.y + cav.h;
  const handlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (cup.phase !== 'siap') return;
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      dragId.current = e.pointerId;
      setDrag(toWorld(e));
      setNetral({ selected: side === 'exo' ? 'cup-exo' : 'cup-endo' });
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (dragId.current !== e.pointerId) return;
      setDrag(toWorld(e));
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (dragId.current !== e.pointerId) return;
      dragId.current = null;
      if (drag && overCup(drag)) {
        fall.current = { from: drag };
        dropReagent(side);
      }
      setDrag(null);
    },
  };

  const lifted = cup.phase === 'jatuh' ? Math.sin(Math.min(1, cup.fall / 0.9) * Math.PI) : 0;
  const tutup = g.a.layer('tutup');
  const tb = g.a.box(tutup);
  const from = fall.current?.from ?? { x: tray.x, y: tray.y - 40 };
  const fp = Math.min(1, cup.fall / 0.9);
  const frost = !exo && p > 0 ? Math.min(1, Math.max(0, (T0 - T) / 10)) : 0;
  const glow = Math.min(1, Math.abs(T - T0) / 17);
  const nArrows = 8;
  const arrowsOn = cup.phase === 'bereaksi' || (cup.phase === 'selesai' && rate > 0.02);
  const solidLeft = cup.phase === 'siap' ? 0 : 1 - p;
  const ionKinds: Kind[] = cup.reagent === 'naoh' ? ['Na', 'OH'] : cup.reagent === 'nh4no3' ? ['NH4', 'NO3'] : cup.reagent === 'urea' ? ['UREA', 'UREA'] : ['H2O', 'Na', 'H2O', 'Cl'];
  const itemId = ITEM[cup.reagent];
  const selectCup = () => setNetral({ selected: side === 'exo' ? 'cup-exo' : 'cup-endo' });
  const bx = drag?.x ?? tray.x;
  const BEAKER_W = 120;
  const beakerDy = (BEAKER_W * 1200 * 0.834) / 900; // top of the beaker art → glass bottom
  const by = drag ? drag.y - 70 : CUP_BOTTOM - beakerDy;
  const thTag = { x: holeX + 24, y: thTop + 2 };

  return (
    <g>
      {/* warm / cool glow behind the cup */}
      <defs>
        <radialGradient id={`glow-${side}`}>
          <stop offset="0%" stopColor={exo ? '#fb923c' : '#7dd3fc'} stopOpacity={0.7} />
          <stop offset="100%" stopColor={exo ? '#fb923c' : '#7dd3fc'} stopOpacity={0} />
        </radialGradient>
      </defs>
      {glow > 0.02 && <ellipse cx={cav.x + cav.w / 2} cy={cav.y + cav.h * 0.55} rx={cav.w * 0.95} ry={cav.h * 0.85} fill={`url(#glow-${side})`} opacity={glow} pointerEvents="none" />}
      <BenchShadow cx={kaca.x + kaca.width / 2} y={CUP_BOTTOM + 2} w={kaca.width * 1.02} />

      {/* calorimeter (lid drawn separately so it can lift) */}
      <g onClick={selectCup} style={{ cursor: 'pointer' }}>
        <Vessel kind="kalorimeter" x={ox} y={oy} w={CAL_W} level={level} color={neutral ? '#e0f2fe' : '#dbeafe'} opacity={0.6} frost={frost}>
          {/* undissolved solid in the system */}
          {!micro &&
            cup.phase !== 'siap' &&
            cup.phase !== 'jatuh' &&
            !neutral &&
            [0, 1, 2, 3, 4].map((i) => (
              <SheetItem key={i} set="m3-alat" id={cup.reagent === 'naoh' ? 'pelet' : 'tablet'} cx={sys.x - 24 + i * 12} cy={sys.y + sys.r - 15 - (i % 2) * 6} size={Math.max(0.1, 20 * solidLeft)} opacity={cup.reagent === 'naoh' ? 1 : 0.85} />
            ))}
          {/* Lensa Molekul: water (lingkungan) speeds up / slows down with T; ions in the system */}
          {micro && water.current.map((w, i) => <Particle key={`w${i}`} kind="H2O" x={w.x} y={w.y} r={10} rot={w.rot} />)}
          {micro &&
            cup.phase !== 'siap' &&
            ions.current.map((q, i) => <Particle key={`i${i}`} kind={ionKinds[i % ionKinds.length]} x={q.x} y={q.y} r={9} rot={q.rot} opacity={cup.phase === 'jatuh' ? 0 : 1} />)}
        </Vessel>
        <g transform={`translate(${-lifted * 30} ${-lifted * 70}) rotate(${-lifted * 14} ${tb.x} ${tb.y + tb.height})`}>
          <ArtLayer a={g.a} id="tutup" />
        </g>
      </g>

      {/* falling solid / pouring base */}
      {cup.phase === 'jatuh' &&
        (neutral ? (
          <g>
            <line x1={from.x + (cav.x + cav.w * 0.4 - from.x) * Math.min(1, fp * 2)} x2={cav.x + cav.w * 0.4} y1={from.y + (cav.y - 30 - from.y) * Math.min(1, fp * 2)} y2={surf} stroke="#bae6fd" strokeWidth={8} strokeLinecap="round" opacity={0.9} />
          </g>
        ) : (
          [0, 1, 2, 3, 4, 5].map((i) => {
            const k = Math.max(0, Math.min(1, fp * 1.15 - i * 0.03));
            // over the rim: quadratic path through a point above the open cup
            const tx = sys.x + (i - 2.5) * 9;
            const ty = surf + 10;
            const cx = (from.x + tx) / 2;
            const cy = Math.min(from.y, tb.y) - 120;
            const xx = (1 - k) * (1 - k) * from.x + 2 * (1 - k) * k * cx + k * k * tx;
            const yy = (1 - k) * (1 - k) * from.y + 2 * (1 - k) * k * cy + k * k * ty;
            return <SheetItem key={i} set="m3-alat" id={cup.reagent === 'naoh' ? 'pelet' : 'tablet'} cx={xx} cy={yy} size={16} />;
          })
        ))}

      {/* the boundary: SISTEM vs LINGKUNGAN */}
      <g pointerEvents="none">
        <circle cx={sys.x} cy={sys.y} r={sys.r} fill={exo ? '#fee2e2' : '#e0f2fe'} fillOpacity={micro ? 0.25 : 0.35} stroke="#0f172a" strokeWidth={3} strokeDasharray="10 7" />
        <rect x={sys.x - 42} y={sys.y - sys.r - 14} width={84} height={26} rx={8} fill="#0f172a" />
        <text x={sys.x} y={sys.y - sys.r + 5} textAnchor="middle" fontSize={15} fontWeight={800} fill="#ffffff">
          SISTEM
        </text>
        <rect x={cav.x + 6} y={cav.y + cav.h - 30} width={112} height={24} rx={7} fill="#ffffff" fillOpacity={0.88} stroke="#94a3b8" strokeWidth={1.2} />
        <text x={cav.x + 62} y={cav.y + cav.h - 13} textAnchor="middle" fontSize={14} fontWeight={800} fill="#334155">
          LINGKUNGAN
        </text>
      </g>

      {/* heat arrows crossing the boundary */}
      {arrowsOn &&
        Array.from({ length: nArrows }, (_, i) => {
          const ang = (i / nArrows) * Math.PI * 2 + 0.2;
          const phase = (tick * 0.9 + i * 0.37) % 1;
          const r0 = exo ? sys.r - 8 + phase * 62 : sys.r + 56 - phase * 62;
          const len = 30;
          const r1 = exo ? r0 + len : r0 - len;
          const c = Math.cos(ang);
          const s = Math.sin(ang);
          const op = Math.min(1, 0.25 + rate * 1.6) * Math.sin(phase * Math.PI);
          return (
            <line key={i} x1={sys.x + c * r0} y1={sys.y + s * r0} x2={sys.x + c * r1} y2={sys.y + s * r1} stroke={col} strokeWidth={6} strokeLinecap="round" markerEnd={`url(#m3-arrow-${side})`} opacity={op} pointerEvents="none" />
          );
        })}
      {/* heat shimmer (exo) */}
      {exo &&
        glow > 0.15 &&
        [0, 1, 2].map((i) => {
          const xx = cav.x + 30 + i * 40;
          const ph = (tick * 0.6 + i * 0.33) % 1;
          const yy = tb.y - 10 - ph * 60;
          return <path key={i} d={`M${xx} ${yy + 40} q 10 -10 0 -20 q -10 -10 0 -20`} fill="none" stroke="#f97316" strokeWidth={4} strokeLinecap="round" opacity={glow * Math.sin(ph * Math.PI)} pointerEvents="none" />;
        })}

      {/* thermometer through the lid + its read-out tag */}
      <Thermometer cx={holeX} bottom={thBottom} height={thH} T={T} color="#ef4444" />
      <g onClick={selectCup} style={{ cursor: 'pointer' }}>
        <line x1={holeX + 6} x2={thTag.x} y1={thTop + 14} y2={thTag.y + 20} stroke="#0f172a" strokeWidth={2} />
        <rect x={thTag.x} y={thTag.y} width={128} height={44} rx={11} fill="#0f172a" />
        <text x={thTag.x + 64} y={thTag.y + 31} textAnchor="middle" fontSize={25} fontWeight={800} fill={Math.abs(T - T0) < 0.05 ? '#e2e8f0' : exo ? '#fca5a5' : '#7dd3fc'} className="font-mono-tech">
          {fmt(T, 1)} °C
        </text>
      </g>
      {colorLabels && <ColorTag x={exo ? thTag.x : holeX - 22} y={thTag.y + 66} anchor={exo ? 'start' : 'end'} color="#ef4444" text="cairan: merah" />}
      {colorLabels && <ColorTag x={kaca.x + kaca.width / 2} y={CUP_BOTTOM + 22} anchor="middle" color={col} text={exo ? 'merah = kalor keluar' : 'biru = kalor masuk'} />}

      {/* reagent on the bench: watch glass (solid) or beaker (NaOH solution) */}
      <g>
        {cup.phase === 'siap' ? (
          <>
            {!drag && <BenchShadow cx={tray.x} y={CUP_BOTTOM + 2} w={neutral ? 96 : DISH_SIZE * 0.9} />}
            {neutral ? (
              <g style={{ cursor: drag ? 'grabbing' : 'grab', touchAction: 'none' }} {...handlers}>
                <Vessel kind="gelas-kimia" x={bx - BEAKER_W / 2} y={by} w={BEAKER_W} level={0.5} color="#e0f2fe" opacity={0.6} />
                <rect x={bx - BEAKER_W / 2} y={by + 20} width={BEAKER_W} height={140} fill="transparent" />
              </g>
            ) : (
              <g style={{ cursor: drag ? 'grabbing' : 'grab', touchAction: 'none' }} {...handlers}>
                <rect x={(drag?.x ?? tray.x) - DISH_SIZE / 2} y={(drag?.y ?? tray.y) - 50} width={DISH_SIZE} height={100} fill="transparent" />
                <SheetItem set="m3-alat" id={itemId} cx={drag?.x ?? tray.x} cy={drag?.y ?? tray.y} size={drag ? DISH_SIZE * 0.8 : DISH_SIZE} />
              </g>
            )}
            {!drag && <Tape cx={tray.x} y={CUP_BOTTOM + 6} text={neutral ? 'NaOH 2,5 M · 50 mL' : `${fmt(cup.mass, 1)} g ${shortF(cup.reagent)}`} w={neutral ? 168 : 132} />}
          </>
        ) : neutral ? (
          <Vessel kind="gelas-kimia" x={tray.x - BEAKER_W / 2} y={CUP_BOTTOM - beakerDy} w={BEAKER_W} level={0} color="#e0f2fe" opacity={0.6} />
        ) : (
          <g pointerEvents="none">
            <BenchShadow cx={tray.x} y={CUP_BOTTOM + 2} w={DISH_SIZE * 0.85} />
            <StandItem set="alat" id="kaca_arloji" cx={tray.x} bottom={CUP_BOTTOM + 4} size={DISH_SIZE * 0.92} />
          </g>
        )}
      </g>
    </g>
  );
};

const shortF = (id: ThermoId) => (id === 'naoh' ? 'NaOH' : id === 'nh4no3' ? 'NH₄NO₃' : id === 'urea' ? 'urea' : '');

/* ------------------------------------------ cabinet strip: heat-flow pill */

const FlowPill: React.FC<{ side: ThermoSide }> = ({ side }) => {
  const c = useNetral((s) => s[side]);
  const isExo = side === 'exo';
  const r = THERMO[c.reagent];
  const pr = ST[side].pill;
  const active = c.phase !== 'siap';
  const T = active && c.phase !== 'jatuh' ? tempAt(r, c.mass, c.t) : T0;
  const p = c.phase === 'bereaksi' || c.phase === 'selesai' ? progressAt(c.t) : 0;
  const dT = deltaT(r, c.mass);
  const colr = sideColor(side);
  const state =
    c.phase === 'siap'
      ? `Seret ${c.reagent === 'netralisasi' ? 'gelas NaOH' : 'zat padat'} ke kalorimeter`
      : c.phase === 'jatuh'
        ? 'Menambahkan…'
        : c.phase === 'selesai'
          ? 'Reaksi selesai'
          : `Bereaksi… ${Math.round(p * 100)}%`;
  return (
    <BenchPill r={pr} accent={colr} onClick={() => setNetral({ selected: isExo ? 'cup-exo' : 'cup-endo' })}>
      <g opacity={active ? 1 : 0.6}>
        <SheetItem set="m3-alat" id={isExo ? 'tangan_panas' : 'tangan_dingin'} cx={pr.x + 52} cy={pr.y + pr.h / 2} size={88} />
      </g>
      <text x={pr.x + 106} y={pr.y + 26} fontSize={17} fontWeight={800} fill={colr}>
        {isExo ? 'Kalor: Sistem → Lingkungan' : 'Kalor: Lingkungan → Sistem'}
      </text>
      <text x={pr.x + pr.w - 16} y={pr.y + 26} textAnchor="end" fontSize={14} fontWeight={800} fill="#475569">
        {state}
      </text>
      <text x={pr.x + 106} y={pr.y + 50} fontSize={15} fontWeight={600} fill="#334155">
        {isExo ? 'Sistem melepas kalor ke air & gelas → gelas terasa panas.' : 'Sistem menyerap kalor dari air & gelas → gelas dingin, berembun.'}
      </text>
      <text x={pr.x + 106} y={pr.y + 76} fontSize={16} fontWeight={800} fill="#0f172a">
        {fmt(T0, 1)} °C → {fmt(T, 1)} °C
        {c.phase === 'bereaksi' || c.phase === 'selesai' ? `  ·  ΔT = ${dT > 0 ? '+' : '−'}${fmt(Math.abs(T - T0), 1)} °C` : ''}
      </text>
      {(c.phase === 'bereaksi' || c.phase === 'selesai') && (
        <text x={pr.x + 106} y={pr.y + 96} fontSize={14} fontWeight={600} fill="#64748b">
          q = m·c·ΔT = {fmt(Math.abs((T - T0) * 100 * 4.18) / 1000, 2)} kJ {isExo ? 'dilepas' : 'diserap'}
        </text>
      )}
    </BenchPill>
  );
};

/* ------------------------------------ monitor: temperature–time chart */

const TempChart: React.FC<{ x: number; y: number; w: number; h: number }> = ({ x, y, w, h }) => {
  const exo = useNetral((s) => s.exo);
  const endo = useNetral((s) => s.endo);
  const toWorld = useWorldPointer();
  const [hover, setHover] = useState<number | null>(null);
  const px0 = x + 48;
  const px1 = x + w - 14;
  const py0 = y + 64;
  const py1 = y + h - 40;
  const X = (t: number) => px0 + (t / T_MAX_CHART) * (px1 - px0);
  const Y = (T: number) => py1 - (T / 50) * (py1 - py0);
  const series = (c: Cup) => {
    if (c.phase === 'siap' || c.phase === 'jatuh') return null;
    const r = THERMO[c.reagent];
    const tEnd = Math.min(T_MAX_CHART, c.t);
    const pts: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const t = (tEnd * i) / 120;
      pts.push(`${i ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(tempAt(r, c.mass, t)).toFixed(1)}`);
    }
    return { d: pts.join(' '), end: [X(tEnd), Y(tempAt(r, c.mass, tEnd))] as const, tEnd };
  };
  const se = series(exo);
  const sn = series(endo);
  const valAt = (c: Cup, t: number) => (c.phase === 'siap' || c.phase === 'jatuh' || t > c.t ? null : tempAt(THERMO[c.reagent], c.mass, t));
  return (
    <g onClick={() => setNetral({ selected: 'grafik' })}>
      {/* screen: data-logger app */}
      <rect x={x} y={y} width={w} height={h} fill="#f8fbff" />
      <rect x={x} y={y} width={w} height={30} fill="#0f172a" />
      <circle cx={x + 16} cy={y + 15} r={5} fill="#22c55e" />
      <text x={x + 28} y={y + 21} fontSize={15} fontWeight={800} fill="#ffffff">
        Grafik Suhu–Waktu
      </text>
      <text x={x + w - 10} y={y + 21} textAnchor="end" fontSize={14} fontWeight={600} fill="#cbd5e1">
        suhu air = lingkungan
      </text>
      {/* legend */}
      <g transform={`translate(${x + 14} ${y + 47})`}>
        <line x1={0} x2={22} y1={-4} y2={-4} stroke={HOT} strokeWidth={4} />
        <text x={28} y={1} fontSize={14} fontWeight={700} fill="#0f172a">
          Eksoterm ({THERMO[exo.reagent].label.replace('Pelarutan ', '').replace('Netralisasi ', '')})
        </text>
        <line x1={w / 2} x2={w / 2 + 22} y1={-4} y2={-4} stroke={COLD} strokeWidth={4} />
        <text x={w / 2 + 28} y={1} fontSize={14} fontWeight={700} fill="#0f172a">
          Endoterm ({THERMO[endo.reagent].label.replace('Pelarutan ', '').replace(' CO(NH₂)₂(s)', '')})
        </text>
      </g>
      {[0, 10, 20, 30, 40, 50].map((v) => (
        <g key={v}>
          <line x1={px0} x2={px1} y1={Y(v)} y2={Y(v)} stroke="#e2e8f0" strokeWidth={1} />
          <text x={px0 - 8} y={Y(v) + 5} textAnchor="end" fontSize={14} fontWeight={600} fill="#475569">
            {v}
          </text>
        </g>
      ))}
      {[0, 5, 10, 15, 20, 25, 30].map((v) => (
        <text key={v} x={X(v)} y={py1 + 17} textAnchor="middle" fontSize={14} fontWeight={600} fill="#475569">
          {v}
        </text>
      ))}
      <line x1={px0} x2={px1} y1={py1} y2={py1} stroke="#0f172a" strokeWidth={2} />
      <line x1={px0} x2={px0} y1={py0} y2={py1} stroke="#0f172a" strokeWidth={2} />
      <text x={(px0 + px1) / 2} y={py1 + 35} textAnchor="middle" fontSize={15} fontWeight={700} fill="#334155">
        Waktu (s)
      </text>
      <text transform={`rotate(-90 ${x + 16} ${(py0 + py1) / 2})`} x={x + 16} y={(py0 + py1) / 2} textAnchor="middle" fontSize={15} fontWeight={700} fill="#334155">
        Suhu (°C)
      </text>
      <line x1={px0} x2={px1} y1={Y(T0)} y2={Y(T0)} stroke="#64748b" strokeWidth={1.5} strokeDasharray="6 6" />
      <text x={px1 - 4} y={Y(T0) - 6} textAnchor="end" fontSize={14} fontWeight={700} fill="#64748b">
        suhu awal 25 °C
      </text>
      {se && <path d={se.d} fill="none" stroke={HOT} strokeWidth={3} />}
      {sn && <path d={sn.d} fill="none" stroke={COLD} strokeWidth={3} />}
      {se && <circle cx={se.end[0]} cy={se.end[1]} r={6} fill={HOT} />}
      {sn && <circle cx={sn.end[0]} cy={sn.end[1]} r={6} fill={COLD} />}
      {!se && !sn && (
        <text x={(px0 + px1) / 2} y={py0 + 30} textAnchor="middle" fontSize={15} fontWeight={600} fill="#94a3b8">
          Seret zat ke kalorimeter untuk mulai merekam
        </text>
      )}
      <rect
        x={px0}
        y={py0}
        width={px1 - px0}
        height={py1 - py0}
        fill="transparent"
        onPointerMove={(e) => {
          const q = toWorld(e);
          setHover(Math.max(0, Math.min(T_MAX_CHART, ((q.x - px0) / (px1 - px0)) * T_MAX_CHART)));
        }}
        onPointerLeave={() => setHover(null)}
      />
      {hover !== null && (
        <g pointerEvents="none">
          <line x1={X(hover)} x2={X(hover)} y1={py0} y2={py1} stroke="#7c3aed" strokeWidth={1.5} />
          <g transform={`translate(${X(hover) > (px0 + px1) / 2 ? X(hover) - 196 : X(hover) + 10} ${py0 + 4})`}>
            <rect width={186} height={70} rx={8} fill="#ffffff" stroke="#7c3aed" strokeWidth={2} />
            <text x={10} y={20} fontSize={14} fontWeight={700} fill="#4c1d95">
              t = {fmt(hover, 1)} s
            </text>
            <text x={10} y={41} fontSize={14} fontWeight={700} fill={HOT}>
              Eksoterm: {valAt(exo, hover) === null ? '–' : `${fmt(valAt(exo, hover)!, 1)} °C`}
            </text>
            <text x={10} y={61} fontSize={14} fontWeight={700} fill={COLD}>
              Endoterm: {valAt(endo, hover) === null ? '–' : `${fmt(valAt(endo, hover)!, 1)} °C`}
            </text>
          </g>
        </g>
      )}
    </g>
  );
};

/* ---------------------------------------------------------------- view */

const Runner: React.FC = () => {
  useFrame((dt) => {
    const s = getNetral();
    for (const side of ['exo', 'endo'] as const) {
      const c = s[side];
      if (c.phase === 'jatuh') {
        const fall = c.fall + dt;
        if (fall >= 0.9) setCup(side, { phase: 'bereaksi', fall: 0.9, t: 0 });
        else setCup(side, { fall });
      } else if (c.phase === 'bereaksi') {
        const t = c.t + dt;
        if (t >= DONE_T) {
          setCup(side, { phase: 'selesai', t });
          logThermo(side);
        } else setCup(side, { t });
      } else if (c.phase === 'selesai' && c.t < T_MAX_CHART) setCup(side, { t: Math.min(T_MAX_CHART, c.t + dt) });
    }
  });
  return null;
};

/** stock on the wall shelf (the reagent in use in each cup is highlighted) */
const STOCK: Array<{ set: string; id: string; cx: number; size: number; label: string; r?: ThermoId }> = [
  { set: 'm3-rak', id: 'toples', cx: 130, size: 98, label: 'NaOH padat', r: 'naoh' },
  { set: 'm3-rak', id: 'botol_reagen', cx: 262, size: 108, label: 'HCl 2,5 M', r: 'netralisasi' },
  { set: 'm3-rak', id: 'botol_reagen', cx: 394, size: 108, label: 'NaOH 2,5 M', r: 'netralisasi' },
  { set: 'm3-rak', id: 'botol_semprot', cx: 526, size: 108, label: 'Air suling' },
  { set: 'lab-alat', id: 'kotak_sarung', cx: 800, size: 96, label: 'Sarung tangan' },
  { set: 'm3-rak', id: 'toples', cx: 1206, size: 98, label: 'NH₄NO₃ padat', r: 'nh4no3' },
  { set: 'm3-rak', id: 'karung', cx: 1338, size: 104, label: 'Pupuk urea', r: 'urea' },
  { set: 'alat', id: 'stopwatch', cx: 1470, size: 92, label: 'Stopwatch' },
];

const Shelf: React.FC = () => {
  const exo = useNetral((s) => s.exo.reagent);
  const endo = useNetral((s) => s.endo.reagent);
  return (
    <g>
      {STOCK.map((s, i) => (
        <ShelfStock key={i} set={s.set} id={s.id} cx={s.cx} size={s.size} label={s.label} tw={s.label.length > 11 ? 132 : 118} on={!!s.r && (s.r === exo || s.r === endo)} />
      ))}
    </g>
  );
};

const Boards: React.FC = () => {
  const exo = useNetral((s) => s.exo);
  const endo = useNetral((s) => s.endo);
  const pOf = (c: Cup) => (c.phase === 'bereaksi' || c.phase === 'selesai' ? progressAt(c.t) : 0);
  return (
    <g>
      <BoardDiagram side="exo" p={pOf(exo)} cup={exo} />
      <BoardDiagram side="endo" p={pOf(endo)} cup={endo} />
    </g>
  );
};

export const KalorView: React.FC = () => (
  <g>
    <defs>
      <marker id="m3-arrow-exo" viewBox="0 0 10 10" refX={5} refY={5} markerWidth={3.2} markerHeight={3.2} orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill={HOT} />
      </marker>
      <marker id="m3-arrow-endo" viewBox="0 0 10 10" refX={5} refY={5} markerWidth={3.2} markerHeight={3.2} orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill={COLD} />
      </marker>
      <marker id="m3-arrow-dark" viewBox="0 0 10 10" refX={5} refY={5} markerWidth={4} markerHeight={4} orient="auto-start-reverse">
        <path d="M0 0 L10 5 L0 10 z" fill="#0f172a" />
      </marker>
    </defs>
    <Runner />
    <LabBackdrop />
    <Shelf />
    <Boards />
    {/* data-logger monitor (back of the bench, centre) */}
    <g>
      <ellipse cx={MON.x + MON.w / 2} cy={MON.y + MON.h - 2} rx={MON.w * 0.2} ry={7} fill="#0f172a" opacity={0.1} pointerEvents="none" />
      <PropRect id="monitor" r={MON} />
      <TempChart x={SCREEN.x} y={SCREEN.y} w={SCREEN.w} h={SCREEN.h} />
    </g>
    <StandItem set="lab-alat" id="tisu" cx={800} bottom={852} size={104} />
    <CupStation side="exo" />
    <CupStation side="endo" />
    <FlowPill side="exo" />
    <FlowPill side="endo" />
    <BenchPill r={MID_PILL} accent="#0f172a" title="Sistem vs Lingkungan">
      <text x={MID_PILL.x + 18} y={MID_PILL.y + 52} fontSize={15} fontWeight={600} fill="#334155">
        <tspan fontWeight={800}>Sistem</tspan> = zat yang larut / bereaksi
      </text>
      <text x={MID_PILL.x + 18} y={MID_PILL.y + 74} fontSize={15} fontWeight={600} fill="#334155">
        (di dalam garis putus-putus)
      </text>
      <text x={MID_PILL.x + 18} y={MID_PILL.y + 96} fontSize={15} fontWeight={600} fill="#334155">
        <tspan fontWeight={800}>Lingkungan</tspan> = air, gelas, termometer
      </text>
    </BenchPill>
  </g>
);
