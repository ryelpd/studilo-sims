import React, { useState } from 'react';
import { Stage, useFrame, useWorldDrag } from '../canvas/Stage';
import { IllustrationCard, Pill, textWidth } from '../canvas/parts';
import { BUBBLE, LayeredBody, NOSTRIL_S, ORGAN_PIN, airPointW, diaPointW, lungPointW, ribPointW } from './anatomi/layeredBody';
import { ANIM_TITLE, ORGAN_ANIMS } from './anatomi/organAnims';
import { ORGANS, ORGAN_BY_ID, type OrganId } from '../../data/organs';
import { getAnatomi, setAnatomi, useAnatomi } from '../../store/anatomiStore';
import { breathState, fmt, fmtSigned, type BreathMode, type Phase } from '../../math/breath';

/* ============================================================================
 * Modul 1 — Anatomi & Mekanisme Pernapasan.
 * World 1700 × 1000: layered Nano Banana 3 figure on the left (x ≈ 300…970),
 * label column at the far left, detail / gauges on the right (x ≥ 1000).
 * ========================================================================== */

const WORLD = { w: 1700, h: 1000 };
const RIGHT_X = 1000;
const RIGHT_W = 680;
const LABEL_X0 = 12;

export const AnatomiScene: React.FC = () => {
  const sub = useAnatomi((s) => s.sub);
  return sub === 'organ' ? <OrganView /> : <MekanismeView />;
};

/* ------------------------------------------------------------------------ */
/* 1A — Organ explorer                                                      */
/* ------------------------------------------------------------------------ */

const LABEL_Y: Record<OrganId, number> = {
  hidung: 150,
  faring: 250,
  laring: 360,
  trakea: 460,
  bronkus: 570,
  pleura: 690,
  alveolus: 0,
};

const OrganView: React.FC = () => {
  const organ = useAnatomi((s) => s.organ);
  const labels = useAnatomi((s) => s.labels);
  const airflow = useAnatomi((s) => s.airflow);
  const ribsVisible = useAnatomi((s) => s.ribsVisible);
  const [t, setT] = useState(0);
  const [hovered, setHovered] = useState<OrganId | null>(null);
  useFrame((_, time) => setT(time));

  // gentle idle breathing so the figure feels alive
  const b = (1 - Math.cos((t / 5) * Math.PI * 2)) / 2;
  const pick = (id: OrganId) => setAnatomi({ organ: getAnatomi().organ === id ? null : id });
  const sel = organ ? ORGAN_BY_ID[organ] : null;
  const Anim = organ ? ORGAN_ANIMS[organ] : null;

  return (
    <Stage world={WORLD}>
      <LayeredBody rib={0.3 * b} dia={0.3 * b} ribs={ribsVisible ? 0.85 : 0} selected={organ} hovered={hovered} onPick={pick} onHover={setHovered} bubble />
      {airflow && <AirParticles t={t} />}
      {labels &&
        ORGANS.map((o) => {
          const active = organ === o.id || hovered === o.id;
          const dim = organ && organ !== o.id ? 0.45 : 1;
          if (o.id === 'alveolus') {
            return (
              <g key={o.id} opacity={dim} style={{ cursor: 'pointer' }} onClick={() => pick(o.id)}>
                <Badge x={BUBBLE.x + BUBBLE.r * 0.72} y={BUBBLE.y - BUBBLE.r * 0.72} n={o.no} color={o.color} />
                <Pill x={BUBBLE.x} y={BUBBLE.y + BUBBLE.r + 30} text={o.name} color={o.color} filled={active} size={22} />
              </g>
            );
          }
          const ly = LABEL_Y[o.id];
          const text = o.name.replace(' (Batang Tenggorokan)', '');
          const pillX = LABEL_X0 + 40;
          const right = pillX + textWidth(text, 22) + 22 * 1.3;
          const pin = ORGAN_PIN[o.id];
          return (
            <g key={o.id} opacity={dim} style={{ cursor: 'pointer' }} onClick={() => pick(o.id)} onPointerEnter={() => setHovered(o.id)} onPointerLeave={() => setHovered(null)}>
              <line x1={pin[0]} y1={pin[1]} x2={right} y2={ly} stroke={o.color} strokeWidth={2.5} strokeDasharray={active ? undefined : '7 6'} pointerEvents="none" />
              <rect x={LABEL_X0} y={ly - 22} width={right - LABEL_X0} height={44} fill="transparent" />
              <Pill x={pillX} y={ly} text={text} color={o.color} filled={active} size={22} anchor="start" />
              <Badge x={LABEL_X0 + 18} y={ly} n={o.no} color={o.color} />
              <Badge x={pin[0]} y={pin[1]} n={o.no} color={o.color} small />
            </g>
          );
        })}

      {/* right side: overview list or zoomed detail */}
      {sel && Anim ? (
        <g>
          <Badge x={RIGHT_X + 26} y={62} n={sel.no} color={sel.color} big />
          <text x={RIGHT_X + 66} y={74} fontSize={32} fontWeight={800} fill="#0f172a">
            {sel.name}
          </text>
          <g style={{ cursor: 'pointer' }} onClick={() => setAnatomi({ organ: null })}>
            <circle cx={RIGHT_X + RIGHT_W - 22} cy={62} r={22} fill="#fff" stroke="#cbd5e1" strokeWidth={2} />
            <path d={`M ${RIGHT_X + RIGHT_W - 30} 54 l 16 16 m 0 -16 l -16 16`} stroke="#475569" strokeWidth={3} strokeLinecap="round" />
          </g>
          <IllustrationCard id={sel.image} x={RIGHT_X} y={100} w={RIGHT_W} h={510} />
          <Pill x={RIGHT_X + 20} y={588} text="Perbesaran 2D" color="#475569" size={16} anchor="start" />
          <rect x={RIGHT_X} y={632} width={RIGHT_W} height={352} rx={18} fill="#fff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
          <text x={RIGHT_X + 22} y={664} fontSize={20} fontWeight={800} fill={sel.color}>
            ▶ {ANIM_TITLE[sel.id]}
          </text>
          <clipPath id="anim-clip">
            <rect x={RIGHT_X} y={676} width={RIGHT_W} height={304} rx={18} />
          </clipPath>
          <g clipPath="url(#anim-clip)">
            <g transform={`translate(${RIGHT_X} 678)`}>
              <Anim t={t} />
            </g>
          </g>
        </g>
      ) : (
        <Overview onPick={pick} />
      )}
    </Stage>
  );
};

const Badge: React.FC<{ x: number; y: number; n: number; color: string; small?: boolean; big?: boolean }> = ({ x, y, n, color, small, big }) => {
  const r = small ? 13 : big ? 24 : 18;
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={r} fill={color} stroke="#fff" strokeWidth={3} filter="url(#soft-shadow)" />
      <text x={x} y={y + r * 0.38} fontSize={r * 1.05} fontWeight={800} fill="#fff" textAnchor="middle">
        {n}
      </text>
    </g>
  );
};

const Overview: React.FC<{ onPick: (id: OrganId) => void }> = ({ onPick }) => (
  <g>
    <text x={RIGHT_X} y={70} fontSize={34} fontWeight={800} fill="#0f172a">
      Jalur Udara Pernapasan
    </text>
    <text x={RIGHT_X} y={104} fontSize={19} fontWeight={600} fill="#475569">
      Klik organ pada gambar (atau di daftar ini) untuk memperbesar.
    </text>
    {ORGANS.map((o, i) => {
      const y = 132 + i * 118;
      return (
        <g key={o.id} style={{ cursor: 'pointer' }} onClick={() => onPick(o.id)}>
          <rect x={RIGHT_X} y={y} width={RIGHT_W} height={100} rx={20} fill="#fff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
          <rect x={RIGHT_X} y={y} width={10} height={100} rx={5} fill={o.color} />
          <Badge x={RIGHT_X + 52} y={y + 50} n={o.no} color={o.color} big />
          <text x={RIGHT_X + 92} y={y + 42} fontSize={25} fontWeight={800} fill="#0f172a">
            {o.name}
          </text>
          <text x={RIGHT_X + 92} y={y + 74} fontSize={17} fontWeight={600} fill="#475569">
            {o.role}
          </text>
          {i < ORGANS.length - 1 && (
            <path d={`M ${RIGHT_X + 52} ${y + 102} l 0 14 m -7 -7 l 7 7 l 7 -7`} fill="none" stroke="#94a3b8" strokeWidth={3} strokeLinecap="round" />
          )}
        </g>
      );
    })}
  </g>
);

/** Air travelling from outside through the airway into both lungs. */
const AirParticles: React.FC<{ t: number }> = ({ t }) => (
  <g pointerEvents="none">
    {Array.from({ length: 22 }, (_, k) => {
      const s = (t * 0.11 + k / 22) % 1;
      const [x, y] = airPointW(s, (k % 2) as 0 | 1);
      const fade = s > 0.9 ? (1 - s) * 10 : 1;
      return <circle key={k} cx={x} cy={y} r={6.5} fill="#38bdf8" stroke="#fff" strokeWidth={2} opacity={0.9 * fade} />;
    })}
  </g>
);

/* ------------------------------------------------------------------------ */
/* 1B — Inspirasi vs Ekspirasi                                              */
/* ------------------------------------------------------------------------ */

const LEVER = { x0: RIGHT_X + 40, x1: RIGHT_X + RIGHT_W - 40, y: 584 };
const PHASE_COLOR: Record<Phase, string> = { inspirasi: '#0284c7', ekspirasi: '#ea580c' };

const MekanismeView: React.FC = () => {
  const mode = useAnatomi((s) => s.mode);
  const cycle = useAnatomi((s) => s.cycle);
  const playing = useAnatomi((s) => s.playing);
  useFrame((dt) => {
    const s = getAnatomi();
    setAnatomi({ cycle: (s.cycle + dt / s.period) % 1 });
  }, playing);

  const st = breathState(cycle, mode);
  const inhale = st.phase === 'inspirasi';
  const flowMag = Math.abs(st.flow);
  const pc = PHASE_COLOR[st.phase];
  const showRibAct = mode !== 'perut';
  const showDiaAct = mode !== 'dada';
  const intercostal = inhale && showRibAct ? flowMag : 0;
  const op = 0.25 + 0.75 * flowMag;

  // air column: moves in during inspiration and back out during expiration
  const air = Array.from({ length: 26 }, (_, k) => {
    const s = -0.3 + (k / 26) * 0.62 + 0.5 * st.b;
    if (s < 0 || s > 1) return null;
    const [x, y] = airPointW(s, (k % 2) as 0 | 1);
    return <circle key={k} cx={x} cy={y} r={7} fill={s < NOSTRIL_S ? '#7dd3fc' : '#38bdf8'} stroke="#fff" strokeWidth={2} />;
  });

  const ribL = ribPointW(0.02, 0.5, st.rib);
  const ribR = ribPointW(0.98, 0.5, st.rib);
  const diaA = diaPointW(0.28, 0.08, st.dia);
  const diaB = diaPointW(0.72, 0.08, st.dia);
  const nose = airPointW(NOSTRIL_S, 0);

  return (
    <Stage world={WORLD}>
      <LayeredBody rib={st.rib} dia={st.dia} ribs={0.92} intercostal={intercostal} diaGlow={showDiaAct && inhale ? flowMag : 0} />
      <g pointerEvents="none">{air}</g>

      {/* motion arrows */}
      {showRibAct &&
        (
          [
            [ribL, -1],
            [ribR, 1],
          ] as const
        ).map(([[x, y], sd], k) => {
          const d = inhale ? `M ${x - sd * 6} ${y + 34} q ${sd * 30} -10 ${sd * 44} -58` : `M ${x + sd * 40} ${y - 30} q ${sd * -10} 40 ${sd * -40} 58`;
          return <Arrow key={k} d={d} color={pc} opacity={op} />;
        })}
      {showDiaAct &&
        [diaA, diaB].map(([x, y], k) => <Arrow key={k} d={inhale ? `M ${x} ${y - 6} l 0 54` : `M ${x} ${y + 52} l 0 -54`} color={pc} opacity={op} width={7} />)}
      <Arrow d={inhale ? `M ${nose[0] - 110} ${nose[1] + 22} l 86 -18` : `M ${nose[0] - 20} ${nose[1] + 4} l -88 20`} color={pc} opacity={op} width={7} />

      {/* callouts (left column) */}
      <MechLabel y={150} to={[nose[0] - 60, nose[1] + 12]} text={inhale ? 'Udara masuk' : 'Udara keluar'} color={pc} active={flowMag > 0.15} />
      {showRibAct && (
        <MechLabel y={500} to={ribPointW(0.1, 0.34, st.rib)} text={inhale ? 'Antartulang rusuk: kontraksi' : 'Antartulang rusuk: relaksasi'} color="#e11d48" active={inhale && flowMag > 0.15} />
      )}
      {showRibAct && <MechLabel y={590} to={ribPointW(0.03, 0.62, st.rib)} text={inhale ? 'Tulang rusuk naik & keluar' : 'Tulang rusuk turun & masuk'} color="#475569" active={flowMag > 0.15} />}
      <MechLabel y={680} to={lungPointW(0.12, 0.5, st)} text={inhale ? 'Paru-paru mengembang' : 'Paru-paru mengempis'} color="#be185d" active={flowMag > 0.15} />
      {showDiaAct && <MechLabel y={790} to={diaPointW(0.14, 0.4, st.dia)} text={inhale ? 'Diafragma: mendatar' : 'Diafragma: melengkung'} color="#e11d48" active={flowMag > 0.15} />}
      {mode !== 'dada' && st.dia > 0.25 && <Pill x={(diaA[0] + diaB[0]) / 2} y={diaA[1] + 120} text="Perut sedikit mengembang" color="#b45309" size={18} opacity={Math.min(1, st.dia * 1.5)} />}

      <MechPanel cycle={cycle} mode={mode} />
    </Stage>
  );
};

const Arrow: React.FC<{ d: string; color: string; opacity: number; width?: number }> = ({ d, color, opacity, width = 6 }) => {
  const id = `mech-ah-${color.slice(1)}`;
  return (
    <g pointerEvents="none" opacity={opacity}>
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.4" markerHeight="3.4" orient="auto">
          <path d="M0 0L10 5L0 10z" fill={color} />
        </marker>
      </defs>
      <path d={d} fill="none" stroke="#fff" strokeWidth={width + 5} strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" markerEnd={`url(#${id})`} />
    </g>
  );
};

/** Left-column label. */
const MechLabel: React.FC<{ y: number; to: readonly [number, number] | [number, number]; text: string; color: string; active: boolean }> = ({ y, to, text, color, active }) => {
  const right = LABEL_X0 + textWidth(text, 19) + 19 * 1.3;
  return (
    <g pointerEvents="none">
      <line x1={to[0]} y1={to[1]} x2={right} y2={y} stroke={color} strokeWidth={2.5} strokeDasharray={active ? undefined : '7 6'} />
      <circle cx={to[0]} cy={to[1]} r={6} fill={color} stroke="#fff" strokeWidth={2} />
      <Pill x={LABEL_X0} y={y} text={text} color={color} filled={active} size={19} anchor="start" />
    </g>
  );
};

/* ---- right side: phase banner, V & P gauges, lever, comparison table ---- */

const MechPanel: React.FC<{ cycle: number; mode: BreathMode }> = ({ cycle, mode }) => {
  const st = breathState(cycle, mode);
  const inhale = st.phase === 'inspirasi';
  const pc = PHASE_COLOR[st.phase];
  const trend = Math.abs(st.flow) < 0.06 ? 'tetap' : st.flow > 0 ? 'naik' : 'turun';
  const vArrow = trend === 'naik' ? '↑' : trend === 'turun' ? '↓' : '•';
  const pArrow = st.pressureRel < -0.03 ? '↓' : st.pressureRel > 0.03 ? '↑' : '•';
  const pNote = Math.abs(st.pressureRel) < 0.03 ? 'P paru = P udara luar → udara diam' : st.pressureRel < 0 ? 'P paru < P udara luar → udara masuk' : 'P paru > P udara luar → udara keluar';

  return (
    <g>
      {/* phase banner */}
      <rect x={RIGHT_X} y={34} width={RIGHT_W} height={78} rx={39} fill={pc} filter="url(#card-shadow)" />
      <text x={RIGHT_X + RIGHT_W / 2} y={84} fontSize={34} fontWeight={800} fill="#fff" textAnchor="middle">
        {inhale ? 'INSPIRASI · menarik napas' : 'EKSPIRASI · mengembuskan napas'}
      </text>

      <Gauge
        cx={RIGHT_X + 170}
        cy={330}
        title="Volume Rongga Dada (V)"
        value={st.volumeL}
        min={2.3}
        max={3.2}
        ticks={[2.4, 2.6, 2.8, 3.0, 3.2]}
        tickFmt={(v) => fmt(v, 1)}
        reading={`${fmt(st.volumeL, 2)} L ${vArrow}`}
        note={trend === 'naik' ? 'membesar' : trend === 'turun' ? 'mengecil' : 'tetap'}
        color="#0f766e"
      />
      <Gauge
        cx={RIGHT_X + RIGHT_W - 170}
        cy={330}
        title="Tekanan Udara Paru (P)"
        value={st.pressureRel}
        min={-1.2}
        max={1.2}
        ticks={[-1, -0.5, 0, 0.5, 1]}
        tickFmt={(v) => (v === 0 ? 'P luar' : fmtSigned(v, 1))}
        reading={`${fmt(st.pressureMmHg, 1)} mmHg ${pArrow}`}
        note={`${fmtSigned(st.pressureRel, 2)} cmH₂O`}
        color="#7c3aed"
        zones
      />
      <text x={RIGHT_X + RIGHT_W / 2} y={494} fontSize={19} fontWeight={700} fill={pc} textAnchor="middle">
        {pNote}
      </text>

      <Lever cycle={cycle} color={pc} />
      <CompareTable mode={mode} phase={st.phase} />
    </g>
  );
};

const Gauge: React.FC<{
  cx: number;
  cy: number;
  title: string;
  value: number;
  min: number;
  max: number;
  ticks: number[];
  tickFmt: (v: number) => string;
  reading: string;
  note: string;
  color: string;
  zones?: boolean;
}> = ({ cx, cy, title, value, min, max, ticks, tickFmt, reading, note, color, zones }) => {
  const R = 128;
  const a0 = (-210 * Math.PI) / 180;
  const a1 = (30 * Math.PI) / 180;
  const ang = (v: number) => a0 + ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * (a1 - a0);
  const pt = (a: number, r: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  const arc = (from: number, to: number, r: number) => {
    const [x0, y0] = pt(from, r);
    const [x1, y1] = pt(to, r);
    return `M ${x0} ${y0} A ${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
  };
  const [nx, ny] = pt(ang(value), R - 22);
  const mid = ang(0);
  return (
    <g>
      <text x={cx} y={cy - R - 60} fontSize={21} fontWeight={800} fill="#0f172a" textAnchor="middle">
        {title}
      </text>
      <circle cx={cx} cy={cy} r={R + 14} fill="#fff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
      <path d={arc(a0, a1, R)} fill="none" stroke="#e2e8f0" strokeWidth={16} strokeLinecap="round" />
      {zones ? (
        <>
          <path d={arc(a0, mid - 0.04, R)} fill="none" stroke="#7dd3fc" strokeWidth={16} strokeLinecap="round" />
          <path d={arc(mid + 0.04, a1, R)} fill="none" stroke="#fdba74" strokeWidth={16} strokeLinecap="round" />
          <text x={pt(a0 + 0.55, R - 44)[0]} y={pt(a0 + 0.55, R - 44)[1]} fontSize={15} fontWeight={700} fill="#0369a1" textAnchor="middle">
            masuk
          </text>
          <text x={pt(a1 - 0.55, R - 44)[0]} y={pt(a1 - 0.55, R - 44)[1]} fontSize={15} fontWeight={700} fill="#c2410c" textAnchor="middle">
            keluar
          </text>
        </>
      ) : (
        <path d={arc(a0, ang(value), R)} fill="none" stroke={color} strokeWidth={16} strokeLinecap="round" opacity={0.75} />
      )}
      {ticks.map((v) => {
        const a = ang(v);
        const [x0, y0] = pt(a, R + 10);
        const [x1, y1] = pt(a, R - 10);
        const [tx, ty] = pt(a, R + 34);
        return (
          <g key={v}>
            <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#64748b" strokeWidth={2.5} />
            <text x={tx} y={ty + 6} fontSize={15} fontWeight={700} fill="#475569" textAnchor="middle">
              {tickFmt(v)}
            </text>
          </g>
        );
      })}
      <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#0f172a" strokeWidth={6} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={12} fill="#0f172a" />
      <text x={cx} y={cy + 58} fontSize={26} fontWeight={800} fill={color} textAnchor="middle">
        {reading}
      </text>
      <text x={cx} y={cy + 86} fontSize={17} fontWeight={600} fill="#475569" textAnchor="middle">
        {note}
      </text>
    </g>
  );
};

/** Draggable breathing-cycle lever: Inspirasi 0 % ↔ 100 % Ekspirasi. */
const Lever: React.FC<{ cycle: number; color: string }> = ({ cycle, color }) => {
  const drag = useWorldDrag((p) => {
    const c = Math.min(0.999, Math.max(0, (p.x - LEVER.x0) / (LEVER.x1 - LEVER.x0)));
    setAnatomi({ cycle: c, playing: false });
  });
  const x = LEVER.x0 + cycle * (LEVER.x1 - LEVER.x0);
  const xm = (LEVER.x0 + LEVER.x1) / 2;
  return (
    <g>
      <rect x={LEVER.x0} y={LEVER.y - 9} width={xm - LEVER.x0} height={18} rx={9} fill="#bae6fd" />
      <rect x={xm} y={LEVER.y - 9} width={LEVER.x1 - xm} height={18} rx={9} fill="#fed7aa" />
      {[0, 0.5, 1].map((f) => (
        <line key={f} x1={LEVER.x0 + f * (LEVER.x1 - LEVER.x0)} y1={LEVER.y - 18} x2={LEVER.x0 + f * (LEVER.x1 - LEVER.x0)} y2={LEVER.y + 18} stroke="#64748b" strokeWidth={2.5} />
      ))}
      <text x={LEVER.x0} y={LEVER.y + 44} fontSize={16} fontWeight={700} fill="#0369a1">
        0% mulai inspirasi
      </text>
      <text x={xm} y={LEVER.y + 44} fontSize={16} fontWeight={700} fill="#334155" textAnchor="middle">
        50% paru penuh
      </text>
      <text x={LEVER.x1} y={LEVER.y + 44} fontSize={16} fontWeight={700} fill="#c2410c" textAnchor="end">
        100% akhir ekspirasi
      </text>
      <rect x={LEVER.x0 - 30} y={LEVER.y - 34} width={LEVER.x1 - LEVER.x0 + 60} height={68} fill="transparent" style={{ cursor: 'pointer' }} {...drag.handlers} />
      <g pointerEvents="none">
        <circle cx={x} cy={LEVER.y} r={drag.active ? 24 : 21} fill="#fff" stroke={color} strokeWidth={6} filter="url(#soft-shadow)" />
        <text x={x} y={LEVER.y - 32} fontSize={18} fontWeight={800} fill={color} textAnchor="middle">
          {Math.round(cycle * 100)}%
        </text>
      </g>
      <text x={LEVER.x0 - 30} y={LEVER.y - 58} fontSize={17} fontWeight={800} fill="#0f172a">
        Tuas siklus napas
      </text>
    </g>
  );
};

const TABLE_COLS = [
  { k: 'fase', label: 'Fase', w: 128 },
  { k: 'otot', label: 'Kerja otot', w: 212 },
  { k: 'v', label: 'Rongga dada', w: 120 },
  { k: 'p', label: 'Tekanan paru', w: 120 },
  { k: 'u', label: 'Udara', w: 100 },
] as const;

function tableRows(mode: BreathMode): Record<Phase, Record<(typeof TABLE_COLS)[number]['k'], string[]>> {
  const ototIn =
    mode === 'dada'
      ? ['Antartulang rusuk', 'kontraksi → rusuk', 'naik & keluar']
      : mode === 'perut'
        ? ['Diafragma', 'kontraksi →', 'mendatar (turun)']
        : ['Antartulang rusuk &', 'diafragma kontraksi'];
  const ototOut =
    mode === 'dada'
      ? ['Antartulang rusuk', 'relaksasi → rusuk', 'turun & masuk']
      : mode === 'perut'
        ? ['Diafragma', 'relaksasi →', 'melengkung (naik)']
        : ['Antartulang rusuk &', 'diafragma relaksasi'];
  return {
    inspirasi: { fase: ['Inspirasi'], otot: ototIn, v: ['Membesar', 'V ↑'], p: ['Turun', 'P < P luar'], u: ['Masuk', 'ke paru'] },
    ekspirasi: { fase: ['Ekspirasi'], otot: ototOut, v: ['Mengecil', 'V ↓'], p: ['Naik', 'P > P luar'], u: ['Keluar', 'dari paru'] },
  };
}

const CompareTable: React.FC<{ mode: BreathMode; phase: Phase }> = ({ mode, phase }) => {
  const rows = tableRows(mode);
  const x0 = RIGHT_X;
  const y0 = 660;
  const headH = 44;
  const rowH = 128;
  return (
    <g>
      <rect x={x0} y={y0} width={RIGHT_W} height={headH + rowH * 2} rx={18} fill="#fff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
      {(['inspirasi', 'ekspirasi'] as const).map((ph, r) => {
        const y = y0 + headH + r * rowH;
        const active = ph === phase;
        return (
          <g key={ph}>
            {active && <rect x={x0 + 4} y={y + 4} width={RIGHT_W - 8} height={rowH - 8} rx={14} fill={ph === 'inspirasi' ? '#e0f2fe' : '#ffedd5'} stroke={PHASE_COLOR[ph]} strokeWidth={3} />}
            {(() => {
              let cx = x0;
              return TABLE_COLS.map((c) => {
                const lines = rows[ph][c.k];
                const tx = cx + 16;
                cx += c.w;
                return lines.map((ln, li) => (
                  <text
                    key={`${c.k}${li}`}
                    x={tx}
                    y={y + rowH / 2 - ((lines.length - 1) * 24) / 2 + li * 24 + 7}
                    fontSize={c.k === 'fase' ? 21 : 17}
                    fontWeight={c.k === 'fase' || li === 0 ? 800 : 600}
                    fill={c.k === 'fase' ? PHASE_COLOR[ph] : active ? '#0f172a' : '#64748b'}
                  >
                    {ln}
                  </text>
                ));
              });
            })()}
          </g>
        );
      })}
      {(() => {
        let cx = x0;
        return TABLE_COLS.map((c) => {
          const tx = cx + 16;
          cx += c.w;
          return (
            <text key={c.k} x={tx} y={y0 + 29} fontSize={15} fontWeight={800} fill="#64748b">
              {c.label}
            </text>
          );
        });
      })()}
      <line x1={x0 + 12} y1={y0 + headH} x2={x0 + RIGHT_W - 12} y2={y0 + headH} stroke="#e2e8f0" strokeWidth={2} />
      <line x1={x0 + 12} y1={y0 + headH + rowH} x2={x0 + RIGHT_W - 12} y2={y0 + headH + rowH} stroke="#e2e8f0" strokeWidth={2} />
    </g>
  );
};
