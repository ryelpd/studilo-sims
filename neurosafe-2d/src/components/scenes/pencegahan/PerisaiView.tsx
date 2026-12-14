import React, { useMemo, useRef, useState } from 'react';
import { useFrame, useWorldDrag } from '../../canvas/Stage';
import { ArtLayer, SheetItem, artMap, getManifest } from '../../canvas/art';
import { Card } from '../../canvas/Card';
import {
  PILLARS,
  PILLAR_IDS,
  deflectChance,
  exposureByPillar,
  levelWord,
  pillarById,
  riskById,
  rng,
  shieldReflection,
  shieldStrength,
  type Pillar,
  type PillarId,
  type RiskId,
} from '../../../science/pencegahan';
import { getPc, pushEvent, setLevel, setPc, usePc } from '../../../store/pencegahanStore';
import { WrapText } from './svgText';
import { COLOR_EXPOSURE, COLOR_PILLAR, RADAR_RINGS, radarPoint, radarPolygon } from './radar';

/* ============================================================================
 * Sub-Lab 4A — Peta Perisai Diri. Left: Sari inside the generated shield dome;
 * generated risk sprites fly in and are deflected or slip through depending on
 * the pillars. Right: radar (pillars vs risk exposure) + pillar tiles.
 * ========================================================================== */

const SHIELD_CARD = { x: 24, y: 24, w: 760, h: 952 };
const RADAR_CARD = { x: 808, y: 24, w: 768, h: 600 };
const TILES_CARD = { x: 808, y: 644, w: 768, h: 332 };
const ICONS = 'm4-ikon';

interface Sprite {
  key: number;
  risk: RiskId;
  deflect: boolean;
  /** unit direction from the dome centre toward the spawn point */
  dx: number;
  dy: number;
  start: [number, number];
  impact: [number, number];
  inner: [number, number];
  t: number;
  /** flight time to the dome */
  dur: number;
  spin: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const PerisaiView: React.FC = () => {
  const man = getManifest('m4-perisai');
  const levels = usePc((s) => s.levels);
  const active = usePc((s) => s.activeRisks);
  const running = usePc((s) => s.running);
  const selPillar = usePc((s) => s.selPillar);
  const selRisk = usePc((s) => s.selRisk);
  const strength = shieldStrength(levels);
  const exposure = useMemo(() => exposureByPillar(levels, active), [levels, active]);

  /* ----------------------------------------------- shield art & geometry */
  const a = useMemo(() => (man ? artMap(man, 84, 92, 640) : null), [man]);
  const dome = useMemo(() => {
    if (!a) return { cx: 404, cy: 560, rx: 300, ry: 380, chest: [404, 470] as [number, number] };
    const b = a.box(a.layer('kubah'));
    return { cx: b.x + b.width / 2, cy: b.y + b.height * 0.56, rx: b.width / 2 - 6, ry: b.height * 0.56 - 6, chest: [b.x + b.width / 2, b.y + b.height * 0.42] as [number, number] };
  }, [a]);

  /* ------------------------------------------------------- simulation */
  const sprites = useRef<Sprite[]>([]);
  const flashes = useRef<Array<{ key: number; x: number; y: number; t: number }>>([]);
  const gaps = useRef<Array<{ key: number; x: number; y: number; t: number; pillar: PillarId }>>([]);
  const spawnT = useRef(0.4);
  const pulse = useRef(0);
  const seq = useRef(1);
  const rand = useRef(rng(20261214));
  const [, setTick] = useState(0);
  const timeRef = useRef(0);

  const spawn = () => {
    const st = getPc();
    if (!st.activeRisks.length) return;
    const r = rand.current;
    const risk = st.activeRisks[Math.floor(r() * st.activeRisks.length)];
    const th = ((-200 + r() * 220) * Math.PI) / 180;
    const dx = Math.cos(th);
    const dy = Math.sin(th);
    // distance to the dome boundary along (dx, dy)
    const tb = 1 / Math.sqrt((dx / dome.rx) ** 2 + (dy / dome.ry) ** 2);
    // start inside the card, near its edge
    const lim = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const far = tb * 1.55;
    const start: [number, number] = [lim(dome.cx + dx * far, SHIELD_CARD.x + 50, SHIELD_CARD.x + SHIELD_CARD.w - 50), lim(dome.cy + dy * far, SHIELD_CARD.y + 120, SHIELD_CARD.y + SHIELD_CARD.h - 160)];
    const impact: [number, number] = [dome.cx + dx * tb, dome.cy + dy * tb];
    const inner: [number, number] = [lerp(impact[0], dome.chest[0], 0.55), lerp(impact[1], dome.chest[1], 0.55)];
    sprites.current.push({ key: seq.current++, risk, deflect: r() < deflectChance(risk, st.levels), dx, dy, start, impact, inner, t: 0, dur: 1.5 + r() * 0.5, spin: (r() - 0.5) * 40 });
  };

  useFrame((dt, t) => {
    timeRef.current = t;
    const st = getPc();
    if (st.running && st.activeRisks.length) {
      spawnT.current -= dt;
      if (spawnT.current <= 0 && sprites.current.length < 5) {
        spawn();
        spawnT.current = 0.9 + rand.current() * 0.6;
      }
    }
    const keep: Sprite[] = [];
    for (const s of sprites.current) {
      const was = s.t;
      s.t += dt;
      if (was < s.dur && s.t >= s.dur) {
        const r = riskById(s.risk);
        const guards = Object.entries(r.guards) as Array<[PillarId, number]>;
        const score = (p: PillarId, w: number) => w * st.levels[p];
        guards.sort((g1, g2) => score(g2[0], g2[1]) - score(g1[0], g1[1]));
        if (s.deflect) {
          flashes.current.push({ key: s.key, x: s.impact[0], y: s.impact[1], t: 0 });
          pulse.current = 1;
          pushEvent({ risk: s.risk, deflected: true, pillar: guards[0][0] });
        } else {
          const weakest = [...guards].sort((g1, g2) => st.levels[g1[0]] - st.levels[g2[0]])[0][0];
          gaps.current.push({ key: s.key, x: s.impact[0], y: s.impact[1], t: 0, pillar: weakest });
          pushEvent({ risk: s.risk, deflected: false, pillar: weakest });
        }
      }
      if (s.t < s.dur + 1.1) keep.push(s);
    }
    sprites.current = keep;
    flashes.current = flashes.current.filter((f) => (f.t += dt) < 0.6);
    gaps.current = gaps.current.filter((g) => (g.t += dt) < 1.8);
    pulse.current = Math.max(0, pulse.current - dt * 2.2);
    setTick((k) => (k + 1) % 1e6);
  });

  const t = timeRef.current;
  const flicker = strength < 0.35 ? 0.82 + 0.18 * Math.sin(t * 9) : 1;
  const domeOpacity = Math.min(1, (0.18 + 0.82 * strength) * flicker + pulse.current * 0.35);

  /* ----------------------------------------------------------- render */
  return (
    <g>
      {/* ------------------------------------------------ shield card */}
      <Card {...SHIELD_CARD} title="Peta Perisai Diri" subtitle="Faktor risiko datang; pilar yang kuat menangkisnya" accent="#0891b2" />
      <clipPath id="m4-shield-clip">
        <rect x={SHIELD_CARD.x} y={SHIELD_CARD.y + 100} width={SHIELD_CARD.w} height={SHIELD_CARD.h - 100} rx={28} />
      </clipPath>
      <g clipPath="url(#m4-shield-clip)">
        {a && <ArtLayer a={a} id="tanpa_kubah" />}
        {a && <ArtLayer a={a} id="kubah" opacity={domeOpacity} style={{ mixBlendMode: 'multiply' }} />}
        {/* gaps: where a risk slipped through */}
        {gaps.current.map((g) => {
          const k = g.t / 1.8;
          const lx = Math.min(SHIELD_CARD.x + SHIELD_CARD.w - 140, Math.max(SHIELD_CARD.x + 140, g.x));
          return (
            <g key={`g${g.key}`} opacity={1 - k} pointerEvents="none">
              <circle cx={g.x} cy={g.y} r={16 + 30 * k} fill="none" stroke={COLOR_EXPOSURE} strokeWidth={4} strokeDasharray="6 6" />
              <rect x={lx - 122} y={g.y - 66} width={244} height={34} rx={17} fill="#fff7ed" stroke={COLOR_EXPOSURE} strokeWidth={2} />
              <text x={lx} y={g.y - 49} textAnchor="middle" dominantBaseline="middle" fontSize={17} fontWeight={700} fill="#c2410c">
                celah: {pillarById(g.pillar).short}
              </text>
            </g>
          );
        })}
        {flashes.current.map((f) => {
          const k = f.t / 0.6;
          return <SheetItem key={`f${f.key}`} set="partikel" id="kilat_reseptor" cx={f.x} cy={f.y} size={60 + 90 * k} opacity={1 - k} pointerEvents="none" />;
        })}
        {sprites.current.map((s) => {
          let x: number;
          let y: number;
          let op = 1;
          let size = 92;
          if (s.t < s.dur) {
            const k = ease(Math.min(1, s.t / s.dur));
            x = lerp(s.start[0], s.impact[0], k);
            y = lerp(s.start[1], s.impact[1], k);
            op = Math.min(1, s.t * 3);
          } else if (s.deflect) {
            const k = (s.t - s.dur) / 1.1;
            // bounce back outward with a sideways kick
            x = s.impact[0] + (s.dx * 220 - s.dy * 90) * k;
            y = s.impact[1] + (s.dy * 220 + s.dx * 90) * k;
            op = 1 - k;
            size = 92 * (1 - 0.3 * k);
          } else {
            const k = ease(Math.min(1, (s.t - s.dur) / 1.1));
            x = lerp(s.impact[0], s.inner[0], k);
            y = lerp(s.impact[1], s.inner[1], k);
            op = 1 - k * 0.85;
            size = 92 * (1 - 0.35 * k);
          }
          const rot = s.spin * Math.sin(s.t * 2);
          const sel = selRisk === s.risk;
          return (
            <g
              key={s.key}
              transform={`rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`}
              opacity={op}
              style={{ cursor: 'pointer' }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setPc({ selRisk: s.risk });
              }}
            >
              {sel && <circle cx={x} cy={y} r={size * 0.62} fill="#fff" stroke="#0f172a" strokeWidth={3} strokeDasharray="5 5" />}
              <SheetItem set={ICONS} id={riskById(s.risk).icon} cx={x} cy={y} size={size} />
            </g>
          );
        })}
      </g>
      <g pointerEvents="none">
        <rect x={SHIELD_CARD.x + 30} y={SHIELD_CARD.y + SHIELD_CARD.h - 92} width={SHIELD_CARD.w - 60} height={70} rx={16} fill="#f0f9ff" stroke="#bae6fd" strokeWidth={2} />
        <WrapText x={SHIELD_CARD.x + 50} y={SHIELD_CARD.y + SHIELD_CARD.h - 80} width={SHIELD_CARD.w - 100} size={18} maxLines={2} fill="#0c4a6e" weight={600} text={shieldReflection(levels)} />
      </g>
      {!running && (
        <g pointerEvents="none">
          <rect x={SHIELD_CARD.x + SHIELD_CARD.w - 196} y={SHIELD_CARD.y + 30} width={166} height={38} rx={19} fill="#f1f5f9" />
          <text x={SHIELD_CARD.x + SHIELD_CARD.w - 113} y={SHIELD_CARD.y + 50} textAnchor="middle" dominantBaseline="middle" fontSize={17} fontWeight={700} fill="#475569">
            Simulasi dijeda
          </text>
        </g>
      )}

      {/* ------------------------------------------------- radar card */}
      <RadarCard exposure={exposure} />

      {/* ------------------------------------------------- pillar tiles */}
      <Card {...TILES_CARD} />
      {PILLARS.map((p, i) => (
        <PillarTile key={p.id} p={p} x={TILES_CARD.x + 16 + (i % 3) * 248} y={TILES_CARD.y + 16 + Math.floor(i / 3) * 154} value={levels[p.id]} selected={selPillar === p.id} />
      ))}
    </g>
  );
};

/* --------------------------------------------------------------- radar ---- */

const RadarCard: React.FC<{ exposure: Record<PillarId, number> }> = ({ exposure }) => {
  const levels = usePc((s) => s.levels);
  const selPillar = usePc((s) => s.selPillar);
  const { x, y, w, h } = RADAR_CARD;
  const cx = x + 236;
  const cy = y + 322;
  const R = 160;
  const ring = (f: number) => PILLAR_IDS.map((_, i) => radarPoint(cx, cy, R, i, f).join(',')).join(' ');
  const sp = pillarById(selPillar);
  const colX = x + 486;
  const colW = w - 486 - 26;
  return (
    <g>
      <Card x={x} y={y} w={w} h={h} title="Radar Pilar vs Paparan Risiko" accent={COLOR_PILLAR} />
      {RADAR_RINGS.map((f) => (
        <polygon key={f} points={ring(f)} fill={f === 1 ? '#f8fafc' : 'none'} stroke="#cbd5e1" strokeWidth={1.5} />
      ))}
      {PILLARS.map((p, i) => {
        const [ex, ey] = radarPoint(cx, cy, R, i, 1);
        return <line key={p.id} x1={cx} y1={cy} x2={ex} y2={ey} stroke={selPillar === p.id ? p.color : '#cbd5e1'} strokeWidth={selPillar === p.id ? 3 : 1.5} />;
      })}
      <polygon points={radarPolygon(cx, cy, R, exposure)} fill={COLOR_EXPOSURE} fillOpacity={0.2} stroke={COLOR_EXPOSURE} strokeWidth={3} strokeDasharray="8 6" style={{ transition: 'all 300ms' }} />
      <polygon points={radarPolygon(cx, cy, R, levels, 0.02)} fill={COLOR_PILLAR} fillOpacity={0.2} stroke={COLOR_PILLAR} strokeWidth={3.5} strokeLinejoin="round" />
      {PILLARS.map((p, i) => {
        const [px, py] = radarPoint(cx, cy, R, i, Math.max(0.02, levels[p.id]));
        const [ix, iy] = radarPoint(cx, cy, R, i, 1.3);
        const sel = selPillar === p.id;
        return (
          <g
            key={p.id}
            style={{ cursor: 'pointer' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              setPc({ selPillar: p.id });
            }}
          >
            <circle cx={px} cy={py} r={6} fill={COLOR_PILLAR} />
            <circle cx={ix} cy={iy} r={40} fill={sel ? '#fff' : '#ffffff'} stroke={sel ? p.color : '#e2e8f0'} strokeWidth={sel ? 4 : 2} />
            <SheetItem set={ICONS} id={p.icon} cx={ix} cy={iy} size={62} />
            <circle cx={ix + 30} cy={iy - 30} r={13} fill={p.color} />
            <text x={ix + 30} y={iy - 29} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={800} fill="#fff">
              {p.no}
            </text>
          </g>
        );
      })}
      {/* legend */}
      <g pointerEvents="none">
        <rect x={x + 26} y={y + h - 82} width={26} height={14} rx={4} fill={COLOR_PILLAR} fillOpacity={0.3} stroke={COLOR_PILLAR} strokeWidth={2.5} />
        <text x={x + 60} y={y + h - 74} dominantBaseline="middle" fontSize={17} fontWeight={600} fill="#334155">
          Kekuatan pilar
        </text>
        <rect x={x + 26} y={y + h - 50} width={26} height={14} rx={4} fill={COLOR_EXPOSURE} fillOpacity={0.25} stroke={COLOR_EXPOSURE} strokeWidth={2.5} strokeDasharray="5 3" />
        <text x={x + 60} y={y + h - 42} dominantBaseline="middle" fontSize={17} fontWeight={600} fill="#334155">
          Paparan risiko
        </text>
      </g>
      {/* selected pillar explanation */}
      <g pointerEvents="none">
        <rect x={colX - 14} y={y + 96} width={colW + 14} height={h - 120} rx={20} fill="#f8fafc" stroke="#e2e8f0" strokeWidth={2} />
        <SheetItem set={ICONS} id={sp.icon} cx={colX + 40} cy={y + 150} size={78} />
        <text x={colX + 92} y={y + 128} fontSize={16} fontWeight={800} fill={sp.color} dominantBaseline="hanging">
          PILAR {sp.no}
        </text>
        <text x={colX + 92} y={y + 152} fontSize={17} fontWeight={600} fill="#475569" dominantBaseline="hanging">
          {levelWord(levels[sp.id])}
        </text>
        <WrapText x={colX + 4} y={y + 202} width={colW - 16} size={19} weight={800} fill="#0f172a" maxLines={2} text={sp.name} />
        <WrapText x={colX + 4} y={y + 258} width={colW - 16} size={16} lineHeight={1.35} maxLines={7} text={sp.desc} />
        {sp.examples.slice(0, 3).map((ex, i) => (
          <g key={ex}>
            <circle cx={colX + 10} cy={y + 418 + i * 44 + 9} r={4} fill={sp.color} />
            <WrapText x={colX + 22} y={y + 418 + i * 44} width={colW - 34} size={15} maxLines={2} lineHeight={1.25} fill="#475569" weight={600} text={ex} />
          </g>
        ))}
      </g>
    </g>
  );
};

/* ----------------------------------------------------------- pillar tile ---- */

const TILE_W = 236;
const TILE_H = 142;

const PillarTile: React.FC<{ p: Pillar; x: number; y: number; value: number; selected: boolean }> = ({ p, x, y, value, selected }) => {
  const barX = x + 54;
  const barW = TILE_W - 108;
  const barY = y + 112;
  const drag = useWorldDrag((pt) => setLevel(p.id, (pt.x - barX) / barW));
  const select = (e: React.PointerEvent) => {
    e.stopPropagation();
    setPc({ selPillar: p.id });
  };
  const step = (d: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    setLevel(p.id, value + d);
  };
  return (
    <g>
      <rect x={x} y={y} width={TILE_W} height={TILE_H} rx={18} fill={selected ? '#ffffff' : '#f8fafc'} stroke={selected ? p.color : '#e2e8f0'} strokeWidth={selected ? 4 : 2} style={{ cursor: 'pointer' }} onPointerDown={select} />
      <g pointerEvents="none">
        <SheetItem set={ICONS} id={p.icon} cx={x + 46} cy={y + 50} size={70} />
        <WrapText x={x + 92} y={y + 18} width={TILE_W - 100} size={17} weight={800} fill="#0f172a" maxLines={2} lineHeight={1.2} text={`${p.no}. ${p.short}`} />
        <text x={x + 92} y={y + 66} fontSize={15} fontWeight={700} fill={p.color} dominantBaseline="hanging">
          {levelWord(value)}
        </text>
      </g>
      {/* − bar + */}
      <g style={{ cursor: 'pointer' }} onPointerDown={step(-0.1)}>
        <circle cx={x + 28} cy={barY} r={17} fill="#fff" stroke="#cbd5e1" strokeWidth={2} />
        <line x1={x + 21} y1={barY} x2={x + 35} y2={barY} stroke="#334155" strokeWidth={3} strokeLinecap="round" />
      </g>
      <g style={{ cursor: 'ew-resize' }} {...drag.handlers}>
        <rect x={barX - 6} y={barY - 18} width={barW + 12} height={36} fill="transparent" />
        <rect x={barX} y={barY - 7} width={barW} height={14} rx={7} fill="#e2e8f0" />
        <rect x={barX} y={barY - 7} width={Math.max(14, barW * value)} height={14} rx={7} fill={p.color} />
        <circle cx={barX + barW * value} cy={barY} r={drag.active ? 13 : 11} fill="#fff" stroke={p.color} strokeWidth={4} />
      </g>
      <g style={{ cursor: 'pointer' }} onPointerDown={step(0.1)}>
        <circle cx={x + TILE_W - 28} cy={barY} r={17} fill="#fff" stroke="#cbd5e1" strokeWidth={2} />
        <line x1={x + TILE_W - 35} y1={barY} x2={x + TILE_W - 21} y2={barY} stroke="#334155" strokeWidth={3} strokeLinecap="round" />
        <line x1={x + TILE_W - 28} y1={barY - 7} x2={x + TILE_W - 28} y2={barY + 7} stroke="#334155" strokeWidth={3} strokeLinecap="round" />
      </g>
    </g>
  );
};
