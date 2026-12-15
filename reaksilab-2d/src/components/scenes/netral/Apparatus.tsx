import React, { useId, useMemo, useRef, useState } from 'react';
import { ArtLayer, ArtMask, SheetItem, sheetAspect } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { Vessel, vesselGeom } from '../../kit/Vessel';
import { bromothymol } from '../../../science/ph';
import { BURET_ML, PRESETS, flaskColor, flaskVolume, fmt, maxDoseOf, phAt, residue, type PresetId } from '../../../science/netral';
import { addBase, getNetral, queueDose, setNetral, useNetral } from '../../../store/netralStore';
import { useUi } from '../../../store/uiStore';
import { BenchShadow, Tape } from '../../kit/LabBench';
import { ColorTag, PropRect, propRect, useWorldPointer } from './common';

/* ============================================================================
 * 3A apparatus: statif + buret (NaOH) above an erlenmeyer (HCl + bromtimol
 * biru) with a pH electrode wired to a digital pH meter. The burette tap
 * (`keran` layer) turns by drag; dock buttons queue +1 / +0,1 mL. Drops fall,
 * the flask swirls and a local plume of indicator colour fades out.
 * Presets swap the burette for a solid reagent that is dragged into the flask.
 * ========================================================================== */

/* Everything stands on the shared lab bench (LabBench): the stand's base plate
 * and the white tile sit on the worktop, the flask bottom is at FLOOR. */
const DY = 67;
export const BURET = { x: 202, y: 28 + DY, w: 300 };
const ML0 = 255; // canvas y of the 0 mL mark
const ML50 = 957; // canvas y of the 50 mL mark
const TIP = [450, 1472]; // canvas point of the drip tip
const HUB = [532, 1274]; // stopcock hub
export const FLASK = { x: 230, y: 442 + DY, w: 250 };
export const FLOOR = 723 + DY;
/** LCD face of `ph_meja` (art px of the 616 × 480 sprite): top-left corner, top edge and left edge vectors */
const LCD_ART = { o: [212, 102], u: [247, 41], v: [-56, 87], W: 616, H: 480 };
/** SVG matrix mapping a local 100 × 60 box onto the meter's tilted screen */
function lcdMatrix(r: { x: number; y: number; w: number; h: number }): string {
  const sx = r.w / LCD_ART.W;
  const sy = r.h / LCD_ART.H;
  const a = (LCD_ART.u[0] * sx) / 100;
  const b = (LCD_ART.u[1] * sy) / 100;
  const c = (LCD_ART.v[0] * sx) / 60;
  const d = (LCD_ART.v[1] * sy) / 60;
  return `matrix(${a} ${b} ${c} ${d} ${r.x + LCD_ART.o[0] * sx} ${r.y + LCD_ART.o[1] * sy})`;
}
/** benchtop pH meter (sheet m3-meja `ph_meja`), front row */
const METER = { cx: 572, bottom: 850, w: 220 };
/** preset reagent, front row left of the flask */
const REAGENT = { cx: 122, bottom: 850, size: 176 };
const PROBE = { x: 372, bottom: 690 + DY, size: 200 };
/** white tile under the flask */
const TILE = { cx: 355, bottom: FLOOR + 16, w: 300, h: 58 };
const MAX_FLOW = 1.2; // mL/s at a fully open tap
const DROP_ML = 0.05;

const REAGENT_ITEM: Record<Exclude<PresetId, 'lab'>, string> = { dolomit: 'dolomit', antasida: 'antasida', pasta: 'pasta_gigi' };

interface Drop {
  x: number;
  y: number;
  vy: number;
  kind: 'tetes' | 'butir' | 'tablet' | 'pasta';
  r: number;
}
interface Plume {
  x: number;
  y: number;
  age: number;
  color: string;
}

/** Burette with liquid, a vector scale and the turnable tap. */
const Burette: React.FC<{ used: number; tap: number; onTapDown: (e: React.PointerEvent) => void; onTapMove: (e: React.PointerEvent) => void; onTapUp: (e: React.PointerEvent) => void; colorLabels: boolean }> = ({
  used,
  tap,
  onTapDown,
  onTapMove,
  onTapUp,
  colorLabels,
}) => {
  const g = useMemo(() => vesselGeom('buret', BURET.x, BURET.y, BURET.w)!, []);
  const uid = useId().replace(/:/g, '');
  const { a, cav } = g;
  const surfY = a.y(ML0 + (Math.min(BURET_ML, used) / BURET_ML) * (ML50 - ML0));
  const keran = a.layer('keran');
  const kb = a.box(keran);
  const angle = 90 - 90 * tap; // 90° = closed (handle across the tube), 0° = open
  const [hx, hy] = a.p(HUB);
  const tubeR = cav.x + cav.w + 8;
  return (
    <g>
      <defs>
        <ArtMask a={a} id="rongga" maskId={`bur-cav-${uid}`} />
        <filter id={`sil-${uid}`}>
          <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" />
          <feMorphology operator="dilate" radius={1.5} />
        </filter>
        <mask id={`bur-kaca-${uid}`} maskUnits="userSpaceOnUse" x={a.x(0)} y={a.y(0)} width={a.m.width * a.s} height={a.m.height * a.s}>
          <rect x={a.x(0)} y={a.y(0)} width={a.m.width * a.s} height={a.m.height * a.s} fill="#ffffff" />
          <image href={a.href(keran)} {...kb} preserveAspectRatio="none" filter={`url(#sil-${uid})`} />
        </mask>
      </defs>
      <g mask={`url(#bur-cav-${uid})`}>
        <rect x={cav.x - 4} y={surfY} width={cav.w + 8} height={cav.y + cav.h - surfY + 4} fill="#cfe3f7" opacity={0.95} />
        <rect x={cav.x - 4} y={surfY - 1.5} width={cav.w + 8} height={4} fill="#93c5fd" />
      </g>
      <ArtLayer a={a} id="kaca" mask={`url(#bur-kaca-${uid})`} />
      {/* scale numbers (mL, read from the top) */}
      {[0, 10, 20, 30, 40, 50].map((v) => {
        const yy = a.y(ML0 + (v / BURET_ML) * (ML50 - ML0));
        return (
          <g key={v} pointerEvents="none">
            <line x1={cav.x - 16} x2={cav.x - 4} y1={yy} y2={yy} stroke="#0f172a" strokeWidth={2} />
            <text x={cav.x - 20} y={yy + 6} textAnchor="end" fontSize={17} fontWeight={700} fill="#334155">
              {v}
            </text>
          </g>
        );
      })}
      {/* meniscus reading */}
      <g pointerEvents="none">
        <line x1={tubeR} x2={tubeR + 26} y1={surfY} y2={surfY} stroke="#2563eb" strokeWidth={2} />
        <rect x={tubeR + 26} y={surfY - 17} width={118} height={34} rx={9} fill="#2563eb" />
        <text x={tubeR + 85} y={surfY + 7} textAnchor="middle" fontSize={18} fontWeight={800} fill="#ffffff">
          {fmt(used, 2)} mL
        </text>
      </g>
      {colorLabels && <ColorTag x={cav.x - 24} y={a.y(1130)} anchor="end" color="#dbeafe" text="NaOH: tak berwarna" />}
      {/* the tap */}
      <g transform={`rotate(${angle} ${hx} ${hy})`} style={{ cursor: 'grab' }} onPointerDown={onTapDown} onPointerMove={onTapMove} onPointerUp={onTapUp} onPointerCancel={onTapUp}>
        <ArtLayer a={a} id="keran" />
        <rect x={kb.x - 10} y={kb.y - 10} width={kb.width + 20} height={kb.height + 20} fill="transparent" />
      </g>
      <g pointerEvents="none">
        <rect x={cav.x - 190} y={hy - 18} width={tap > 0 ? 172 : 140} height={36} rx={10} fill={tap > 0 ? '#16a34a' : '#ffffff'} stroke={tap > 0 ? '#16a34a' : '#cbd5e1'} strokeWidth={2} />
        <text x={cav.x - 178} y={hy + 7} fontSize={17} fontWeight={800} fill={tap > 0 ? '#ffffff' : '#334155'}>
          {tap > 0 ? `Keran buka ${Math.round(tap * 100)}%` : 'Keran tertutup'}
        </text>
      </g>
    </g>
  );
};

export const Apparatus: React.FC = () => {
  const preset = useNetral((s) => s.preset);
  const lab = useNetral((s) => s.lab);
  const added = useNetral((s) => s.added);
  const tap = useNetral((s) => s.tap);
  const colorLabels = useUi((s) => s.colorLabels);
  const P = PRESETS[preset];
  const isLab = preset === 'lab';
  const ph = phAt(preset, added, lab);
  const col = flaskColor(preset, ph);
  const vol = flaskVolume(preset, added, lab);
  const level = isLab ? 0.17 + (vol / 100) * 0.55 : 0.42;
  const fg = useMemo(() => vesselGeom('erlenmeyer', FLASK.x, FLASK.y, FLASK.w)!, []);
  const surfY = fg.surface(level);
  const bg = useMemo(() => vesselGeom('buret', BURET.x, BURET.y, BURET.w)!, []);
  const [tipX, tipY] = bg.a.p(TIP);
  const toWorld = useWorldPointer();

  // --- animation state ------------------------------------------------------
  const drops = useRef<Drop[]>([]);
  const plumes = useRef<Plume[]>([]);
  const acc = useRef(0);
  const swirl = useRef({ amp: 0, t: 0 });
  const fizz = useRef(0);
  const [, force] = useState(0);

  useFrame((dt) => {
    const s = getNetral();
    const P2 = PRESETS[s.preset];
    const lab2 = s.preset === 'lab';
    let dose = 0;
    if (lab2 && s.tap > 0) dose += s.tap * MAX_FLOW * dt;
    if (s.pending > 0) {
      const rate = lab2 ? 1.0 : P2.steps[0] / 1.4;
      const d = Math.min(s.pending, rate * dt);
      dose += d;
      setNetral({ pending: Math.max(0, s.pending - d) });
    }
    if (dose > 0) {
      const max = maxDoseOf(s.preset, s.lab);
      if (s.added >= max - 1e-9) setNetral({ tap: 0, pending: 0 });
      else {
        addBase(dose);
        acc.current += dose;
        swirl.current.amp = Math.min(3, swirl.current.amp + dose * (lab2 ? 2.5 : 3));
        // visual drops / grains
        const unit = lab2 ? DROP_ML : P2.steps[0] / 8;
        let n = 0;
        while (acc.current >= unit && n++ < 6) {
          acc.current -= unit;
          if (lab2) drops.current.push({ x: tipX + (Math.random() - 0.5) * 1.5, y: tipY, vy: 60, kind: 'tetes', r: 4.2 });
          else {
            const kind = s.preset === 'antasida' ? (Math.random() < 0.25 ? 'tablet' : 'butir') : s.preset === 'pasta' ? 'pasta' : 'butir';
            drops.current.push({ x: FLASK.x + FLASK.w / 2 + (Math.random() - 0.5) * 30, y: FLASK.y + 30, vy: 40, kind, r: kind === 'tablet' ? 13 : 3 + Math.random() * 3 });
          }
        }
        if (!lab2 && phAt(s.preset, s.added, s.lab) < 7) fizz.current = Math.min(1, fizz.current + dose * 4);
      }
    }
    // drops fall and land
    const surf = fg.surface(lab2 ? 0.17 + (flaskVolume(s.preset, s.added, s.lab) / 100) * 0.55 : 0.42);
    for (const d of drops.current) {
      d.vy += 1500 * dt;
      d.y += d.vy * dt;
    }
    const landed = drops.current.filter((d) => d.y >= surf);
    if (landed.length) {
      drops.current = drops.current.filter((d) => d.y < surf);
      const localPh = phAt(s.preset, s.added + (lab2 ? 1.2 : P2.steps[0] * 0.6), s.lab);
      for (const d of landed.slice(0, 3)) {
        if (plumes.current.length < 14) plumes.current.push({ x: d.x, y: surf + 6, age: 0, color: lab2 ? bromothymol(localPh).hex : flaskColor(s.preset, localPh).hex });
      }
    }
    for (const p of plumes.current) p.age += dt;
    plumes.current = plumes.current.filter((p) => p.age < 1.8);
    swirl.current.t += dt;
    swirl.current.amp *= Math.exp(-dt * 1.4);
    fizz.current *= Math.exp(-dt * 0.8);
    force((k) => (k + 1) % 1e6);
  });

  // --- tap drag -------------------------------------------------------------
  const tapDrag = useRef<{ id: number; x: number; y: number; tap0: number; moved: boolean } | null>(null);
  const onTapDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = toWorld(e);
    tapDrag.current = { id: e.pointerId, x: p.x, y: p.y, tap0: getNetral().tap, moved: false };
    setNetral({ selected: 'buret' });
  };
  const onTapMove = (e: React.PointerEvent) => {
    const d = tapDrag.current;
    if (!d || d.id !== e.pointerId) return;
    const p = toWorld(e);
    const delta = (p.x - d.x + (d.y - p.y)) / 90;
    if (Math.abs(delta) > 0.04) d.moved = true;
    if (d.moved) setNetral({ tap: Math.max(0, Math.min(1, d.tap0 + delta)) });
  };
  const onTapUp = (e: React.PointerEvent) => {
    const d = tapDrag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved) setNetral({ tap: d.tap0 > 0 ? 0 : 0.25 });
    tapDrag.current = null;
  };

  // --- reagent drag (presets) ----------------------------------------------
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const dragId = useRef<number | null>(null);
  const overFlask = (p: { x: number; y: number }) => p.x > FLASK.x - 20 && p.x < FLASK.x + FLASK.w + 20 && p.y > FLASK.y - 140 && p.y < FLOOR;
  const reagentHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      dragId.current = e.pointerId;
      setDrag(toWorld(e));
      setNetral({ selected: 'reagen' });
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (dragId.current !== e.pointerId) return;
      setDrag(toWorld(e));
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (dragId.current !== e.pointerId) return;
      dragId.current = null;
      if (drag && overFlask(drag)) queueDose(P.steps[0]);
      setDrag(null);
    },
  };

  // --- render ---------------------------------------------------------------
  const sw = swirl.current;
  const rot = sw.amp * Math.sin(sw.t * 2 * Math.PI * 1.3);
  const fcx = FLASK.x + FLASK.w / 2;
  const res = residue(preset, added);
  const probeH = PROBE.size;
  const probeW = probeH / sheetAspect('m3-alat', 'elektroda');
  const probeCx = PROBE.x;
  const probeCy = PROBE.bottom - probeH / 2;
  const meter = propRect('ph_meja', METER.cx, METER.bottom, METER.w);
  const item = isLab ? null : REAGENT_ITEM[preset as Exclude<PresetId, 'lab'>];
  const itemH = item ? REAGENT.size * Math.min(1, sheetAspect('m3-alat', item)) : 0;
  const home = { x: REAGENT.cx, y: REAGENT.bottom - itemH / 2 };
  const rpos = drag ?? home;
  const highlight = drag && overFlask(drag);
  const plug = { x: meter.x + meter.w * 0.24, y: meter.y + meter.h * 0.2 };

  return (
    <g>
      {/* stand (base plate on the worktop) + burette */}
      {isLab && (
        <g onClick={() => setNetral({ selected: 'buret' })} style={{ cursor: 'pointer' }}>
          <BenchShadow cx={255} y={FLOOR + 36} w={400} />
          <SheetItem set="alat" id="statif" cx={249} cy={FLOOR - 0.952 * 700 + 350} size={700} />
          <Burette used={added} tap={tap} onTapDown={onTapDown} onTapMove={onTapMove} onTapUp={onTapUp} colorLabels={colorLabels} />
          <Tape cx={BURET.x + 236} y={BURET.y + 4} text={`NaOH ${fmt(lab.baseM, 2)} M`} w={132} />
        </g>
      )}
      {/* white tile: makes the indicator colour change easy to see */}
      {!isLab && <BenchShadow cx={TILE.cx} y={TILE.bottom + 2} w={TILE.w * 0.95} />}
      <PropRect id="ubin" r={{ x: TILE.cx - TILE.w / 2, y: TILE.bottom - TILE.h, w: TILE.w, h: TILE.h }} />
      {/* stream at high flow */}
      {isLab && tap > 0.45 && <line x1={tipX} x2={tipX} y1={tipY} y2={surfY} stroke="#bfdbfe" strokeWidth={2.2 + tap * 2} opacity={0.85} />}
      {/* flask (swirls about its base) */}
      <g transform={`rotate(${rot} ${fcx} ${FLOOR})`} onClick={() => setNetral({ selected: 'labu' })} style={{ cursor: 'pointer' }}>
        <Vessel
          kind="erlenmeyer"
          x={FLASK.x}
          y={FLASK.y}
          w={FLASK.w}
          level={level}
          color={col.hex}
          opacity={0.8}
          cloudy={preset === 'dolomit' ? 0.35 : preset === 'pasta' ? 0.25 : 0}
          precipitate={res > 0 ? { amount: Math.min(1, 0.25 + res / P.eqDose), color: preset === 'dolomit' ? '#e7e0cf' : '#f1f5f9' } : undefined}
          bubbles={fizz.current > 0.05 && (preset === 'dolomit' || preset === 'pasta') ? fizz.current * 14 : 0}
          behind={<SheetItem set="m3-alat" id="elektroda" cx={probeCx} cy={probeCy} size={probeH} />}
        >
          {plumes.current.map((p, i) => (
            <ellipse key={i} cx={p.x} cy={p.y + p.age * 30} rx={10 + p.age * 55} ry={6 + p.age * 26} fill={p.color} opacity={Math.max(0, 0.85 * (1 - p.age / 1.8))} />
          ))}
          {drops.current.map((d, i) =>
            d.kind === 'tetes' ? (
              <path key={i} d={`M${d.x} ${d.y - d.r * 2.2} Q${d.x + d.r} ${d.y - d.r * 0.2} ${d.x} ${d.y + d.r} Q${d.x - d.r} ${d.y - d.r * 0.2} ${d.x} ${d.y - d.r * 2.2}Z`} fill="#bfdbfe" stroke="#3b82f6" strokeWidth={1} />
            ) : d.kind === 'tablet' ? (
              <SheetItem key={i} set="m3-alat" id="tablet" cx={d.x} cy={d.y} size={d.r * 2} />
            ) : (
              <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={d.kind === 'pasta' ? '#d1fae5' : '#f8fafc'} stroke="#94a3b8" strokeWidth={1} />
            ),
          )}
        </Vessel>
        <Tape cx={fcx} y={FLASK.y + FLASK.w * 0.36} text={isLab ? 'HCl' : 'sampel'} w={isLab ? 58 : 76} />
      </g>
      {colorLabels && <ColorTag x={fcx} y={FLOOR + 46} anchor="middle" color={col.hex} text={`Bromtimol: ${col.name}`} />}
      {/* benchtop pH meter + electrode cable */}
      <path
        d={`M${probeCx + probeW * 0.12} ${probeCy - probeH / 2 + 6} C ${probeCx + 50} ${probeCy - probeH / 2 - 50}, ${plug.x - 10} ${plug.y - 110}, ${plug.x} ${plug.y}`}
        fill="none"
        stroke="#1e293b"
        strokeWidth={4}
        strokeLinecap="round"
      />
      <g onClick={() => setNetral({ selected: 'phmeter' })} style={{ cursor: 'pointer' }}>
        <BenchShadow cx={METER.cx} y={METER.bottom} w={METER.w * 0.9} />
        <PropRect id="ph_meja" r={meter} />
        {/* read-out drawn on the LCD's own tilted plane: local 100 × 60 box → the screen quad measured on the art */}
        <g transform={lcdMatrix(meter)} pointerEvents="none">
          <text x={7} y={17} fontSize={15} fontWeight={800} fill="#14532d" opacity={0.75}>
            pH
          </text>
          <text x={91} y={50} textAnchor="end" fontSize={34} fontWeight={800} fill="#0f172a" className="font-mono-tech">
            {fmt(ph, 1)}
          </text>
        </g>
      </g>
      {/* preset reagent (drag into the flask) */}
      {item && (
        <g>
          {!drag && <BenchShadow cx={REAGENT.cx} y={REAGENT.bottom} w={REAGENT.size * 0.8} />}
          {highlight && <ellipse cx={fcx} cy={FLASK.y + 40} rx={80} ry={28} fill="#22c55e" opacity={0.25} />}
          <g style={{ cursor: drag ? 'grabbing' : 'grab' }} {...reagentHandlers}>
            <SheetItem set="m3-alat" id={item} cx={rpos.x} cy={rpos.y} size={drag ? REAGENT.size * 0.7 : REAGENT.size} opacity={drag ? 0.9 : 1} />
          </g>
          {!drag && <Tape cx={REAGENT.cx} y={REAGENT.bottom + 2} text={P.reagent.replace(' (basa lemah)', '')} w={Math.max(110, P.reagent.replace(' (basa lemah)', '').length * 9 + 24)} />}
        </g>
      )}
    </g>
  );
};
