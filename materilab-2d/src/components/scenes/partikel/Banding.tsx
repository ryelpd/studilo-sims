import React, { useMemo } from 'react';
import { MicroLens } from '../../../chem/MicroLens';
import {
  FIXED,
  KIND_LABEL,
  RATIO_TOTAL,
  SAMPLES,
  combine,
  lensSpecies,
  ratioSpecies,
  type HeapId,
  type Kind,
  type SampleId,
  type SenyawaId,
} from '../../../data/partikel';
import { TEST_DURATION, setPartikel, type ColumnRun, type PartikelState } from '../../../store/partikelStore';
import { KIND_COLOR, STATUS } from '../../../theme';
import { Burner, Heap, Magnet, WadahBack, WadahGlass, WadahMask, heapAspect, wadahGeom, type WadahGeom } from './Wadah';

/* ============================================================================
 * Modul 1 · "Bandingkan 3 Wadah": unsur | senyawa | campuran side by side,
 * each with its macro container (generated art) and its Lensa Partikel.
 * ========================================================================== */

export const WORLD = { w: 1600, h: 1000 };
const COL_X: Record<Kind, number> = { unsur: 265, senyawa: 800, campuran: 1335 };
const CARD_W = 490;
const KINDS: Kind[] = ['unsur', 'senyawa', 'campuran'];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};
const rand = (n: number) => {
  const x = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return x - Math.floor(x);
};

const TONE: Record<'good' | 'warn' | 'bad' | 'info', string> = { good: STATUS.good, warn: STATUS.warn, bad: STATUS.bad, info: '#0284c7' };

function caption(id: SampleId, reacted: boolean, s: PartikelState): string {
  const d = SAMPLES[id];
  if (d.kind === 'unsur') return id === 'O2' ? 'Molekul unsur: dua atom O yang sama' : `Hanya satu jenis atom: ${d.formula}`;
  if (d.kind === 'senyawa') {
    const sid = id as SenyawaId;
    const f = FIXED[sid];
    const c = combine(sid, s.senyawaRatio[sid], RATIO_TOTAL[sid]);
    if (!c.exact) return `Terbentuk tetap ${f.fixed[0]} ${f.atoms[0]} : ${f.fixed[1]} ${f.atoms[1]}, sisanya tak terikat`;
    return id === 'NaCl' ? 'Ion Na⁺ & Cl⁻ berselang-seling, selalu 1 : 1' : `Molekul identik, selalu ${f.fixed[0]} ${f.atoms[0]} : ${f.fixed[1]} ${f.atoms[1]}`;
  }
  if (id === 'besibelerang' && reacted) return 'Fe & S kini terikat kimia → FeS (senyawa baru)';
  return 'Partikel berbeda bercampur tanpa ikatan kimia';
}

interface ColumnProps {
  kind: Kind;
  s: PartikelState;
  now: number;
  t: number;
  micro: boolean;
}

const Column: React.FC<ColumnProps> = ({ kind, s, now, t, micro }) => {
  const id = s[kind];
  const d = SAMPLES[id];
  const cx = COL_X[kind];
  const color = KIND_COLOR[kind];
  const focused = s.focus === kind;
  const run: ColumnRun | undefined = s.runs[kind];
  const el = run ? now - run.start : -1;
  const dur = run ? TEST_DURATION[run.test] : 1;
  const ratio = d.kind === 'campuran' ? s.mixRatio[id as keyof PartikelState['mixRatio']] : 0.5;

  // heating progress 0…1 (0.8 s after the burner arrives), magnet pull 0…1
  const heat = run?.test === 'panas' ? ease((el - 0.8) / 3.6) : 0;
  const magIn = run?.test === 'magnet' ? ease(el / 1) : 0;
  const pull = run?.test === 'magnet' && d.magnetic ? ease((el - 1) / 2.4) : 0;
  const reactedNow = id === 'besibelerang' && (s.reacted || (run?.test === 'panas' && !s.reacted && heat > 0.75));
  // FeS that reacted earlier is not magnetic any more
  const pullEff = id === 'besibelerang' && s.reacted && run?.test === 'magnet' && run.outcome.title.startsWith('Tidak') ? 0 : pull;

  const jarW = d.wadah === 'gelas' ? (micro ? 268 : 330) : micro ? 240 : 300;
  const top = micro ? 168 : 250;
  const g = wadahGeom(d.wadah, cx, top, jarW);
  const floor = g.inner.y + g.inner.h - 4;
  const maskId = `in-${kind}`;

  // lens
  const lensY = 856;
  const lensR = 114;
  const heated = (id === 'H2O' || id === 'airgaram') && heat > 0.35;
  const senyawaOff = d.kind === 'senyawa' && !combine(id as SenyawaId, s.senyawaRatio[id as SenyawaId], RATIO_TOTAL[id as SenyawaId]).exact;
  const species = useMemo(
    () => (senyawaOff ? ratioSpecies(id as SenyawaId, s.senyawaRatio[id as SenyawaId]) : lensSpecies(id, { ratio, heated, reacted: reactedNow, magnetPulled: pullEff })),
    // magnet pull is quantised so the lens only rebuilds a few times
    [id, senyawaOff, s.senyawaRatio, ratio, heated, reactedNow, Math.round(pullEff * 8)], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const lensFill = d.wujud === 'cair' ? (heated ? '#f0f9ff' : '#e0f2fe') : d.wujud === 'gas' ? '#f8fafc' : '#f1f5f9';
  const speed = 1 + heat * 1.8;

  return (
    <g onPointerDown={() => !focused && setPartikel({ focus: kind })} style={{ cursor: focused ? 'default' : 'pointer' }}>
      {/* card */}
      <rect x={cx - CARD_W / 2} y={24} width={CARD_W} height={952} rx={30} fill="#ffffff" filter="url(#card-shadow)" />
      <rect x={cx - CARD_W / 2} y={24} width={CARD_W} height={952} rx={30} fill="none" stroke={focused ? color : '#e2e8f0'} strokeWidth={focused ? 5 : 2} />
      <rect x={cx - CARD_W / 2 + 26} y={46} width={KIND_LABEL[kind].length * 13 + 30} height={32} rx={16} fill={color} />
      <text x={cx - CARD_W / 2 + 41} y={68} fontSize={17} fontWeight={800} fill="#fff" letterSpacing={1.5}>
        {KIND_LABEL[kind].toUpperCase()}
      </text>
      {focused && (
        <text x={cx + CARD_W / 2 - 26} y={68} fontSize={15} fontWeight={700} fill={color} textAnchor="end">
          ● dipilih untuk uji
        </text>
      )}
      <text x={cx - CARD_W / 2 + 26} y={118} fontSize={31} fontWeight={800} fill="#0f172a">
        {reactedNow && id === 'besibelerang' ? 'Besi(II) sulfida' : d.name}{' '}
        <tspan fill={color}>({reactedNow && id === 'besibelerang' ? 'FeS' : d.formula})</tspan>
      </text>
      <text x={cx - CARD_W / 2 + 26} y={146} fontSize={17} fontWeight={600} fill="#475569">
        {caption(id, reactedNow, s)}
      </text>

      {/* container + contents */}
      <defs>
        <WadahMask g={g} id={maskId} />
      </defs>
      <WadahBack g={g} />
      <g mask={`url(#${maskId})`}>
        <Contents id={id} g={g} floor={floor} heat={heat} pull={pullEff} ratio={ratio} reacted={s.reacted} reactedNow={reactedNow} t={t} />
      </g>
      <WadahGlass g={g} />
      {d.wujud === 'gas' && (
        <text x={cx} y={g.inner.y + g.inner.h * 0.55} fontSize={16} fontWeight={700} fill="#64748b" textAnchor="middle" pointerEvents="none">
          gas tak berwarna
        </text>
      )}
      {run?.test === 'magnet' && <MagnetFx g={g} floor={floor} id={id} magIn={magIn} pull={pullEff} el={el} dur={dur} />}
      {(id === 'H2O' || id === 'airgaram') && heat > 0.2 && <Steam g={g} t={t} amount={heat} />}
      {run?.test === 'panas' && <Burner cx={cx} tipY={g.bottom - 8} w={88} lit={el < dur} t={t} opacity={ease(el / 0.6) * (1 - ease((el - dur) / 0.8))} />}

      {/* outcome */}
      {run && el >= dur && <Outcome x={cx} y={g.bottom + (micro ? 48 : 44)} outcome={run.outcome} color={TONE[run.outcome.tone]} />}
      {!run && senyawaOff && <LeftoverNote x={cx} y={g.bottom + 44} id={id as SenyawaId} r={s.senyawaRatio[id as SenyawaId]} />}

      {micro && <MicroLens id={`m1-${kind}`} x={cx} y={lensY} r={lensR} t={t} speed={speed} species={species} fill={lensFill} title="Lensa Partikel" ringColor={color} />}
    </g>
  );
};

/* ---------------------------------------------------------------- contents */

const Contents: React.FC<{ id: SampleId; g: WadahGeom; floor: number; heat: number; pull: number; ratio: number; reacted: boolean; reactedNow: boolean; t: number }> = ({
  id,
  g,
  floor,
  heat,
  pull,
  ratio,
  reacted,
  reactedNow,
  t,
}) => {
  const d = SAMPLES[id];
  const cx = g.cx;
  const hw = g.inner.w * 0.94;

  if (d.wujud === 'cair') {
    // liquid level: boiling water drops a little; salt water dries out completely
    const lvl0 = 0.6;
    const lvl = id === 'airgaram' ? lvl0 * (1 - heat) : lvl0 - 0.16 * heat;
    const y = g.inner.y + g.inner.h * (1 - lvl);
    const op = (d.tintOpacity ?? 0.4) + (id === 'airgaram' ? ratio * 0.15 : 0);
    return (
      <g>
        <rect x={g.inner.x} y={y} width={g.inner.w} height={g.inner.h} fill={d.tint} opacity={op} />
        <rect x={g.inner.x} y={y - 3} width={g.inner.w} height={7} fill="#ffffff" opacity={0.6} />
        {heat > 0.15 && lvl > 0.02 && <Bubbles g={g} topY={y} t={t} amount={heat} />}
        {id === 'airgaram' && <Heap id="kristal" cx={cx} floor={floor + 2} w={g.inner.w * (0.55 + ratio * 0.4)} opacity={clamp01((heat - 0.7) / 0.25)} />}
      </g>
    );
  }
  if (d.wujud === 'gas') return <HeatShimmer g={g} t={t} amount={heat} />;

  if (id === 'besibelerang') {
    if (reacted && !reactedNow) return null;
    const wFe = clamp01((ratio - 0.68) / 0.3);
    const wS = clamp01((0.32 - ratio) / 0.3);
    const glow = clamp01(heat * 2.2) * (1 - clamp01((heat - 0.62) / 0.3));
    const fes = reacted ? 1 : clamp01((heat - 0.62) / 0.3);
    const mixOp = 1 - fes;
    const shrink = 1 - 0.38 * ratio * pull;
    return (
      <g>
        <Heap id="besi_belerang" cx={cx} floor={floor} w={hw * shrink} opacity={mixOp} />
        <Heap id="besi" cx={cx} floor={floor} w={hw * shrink} opacity={wFe * mixOp * (1 - pull)} />
        <Heap id="belerang" cx={cx} floor={floor} w={hw * shrink} opacity={Math.max(wS, pull) * mixOp} />
        <Heap id="membara" cx={cx} floor={floor} w={hw} opacity={glow} />
        <Heap id="fes" cx={cx} floor={floor} w={hw * 0.62} opacity={fes} />
      </g>
    );
  }
  const heap = d.heap as HeapId;
  const w = id === 'C' || id === 'Cu' ? hw * 0.85 : hw;
  const glowable = id === 'Fe' || id === 'Cu' || id === 'C';
  const shift = id === 'Fe' ? pull * 10 : 0;
  return (
    <g>
      <Heap id={heap} cx={cx} floor={floor} w={w * (1 - (id === 'Fe' ? 0.12 * pull : 0))} dx={shift} />
      {glowable && heat > 0 && <Heap id={heap} cx={cx} floor={floor} w={w} filter="url(#red-hot)" opacity={heat * 0.85 * (0.85 + 0.15 * Math.sin(t * 6))} />}
      {id === 'NaCl' && heat > 0 && <Heap id={heap} cx={cx} floor={floor} w={w} filter="url(#red-hot)" opacity={heat * 0.25} />}
    </g>
  );
};

/** Iron filings jumping from the heap to the glass wall next to the magnet. */
const MagnetFx: React.FC<{ g: WadahGeom; floor: number; id: SampleId; magIn: number; pull: number; el: number; dur: number }> = ({ g, floor, id, magIn, pull, el, dur }) => {
  const magY = floor - 34;
  const wall = g.glass.x + g.glass.w;
  const x = wall + 2 + (1 - magIn) * 260;
  const fade = el > dur + 6 ? 0 : 1;
  const irony = id === 'Fe' || id === 'besibelerang';
  const n = id === 'Fe' ? 34 : 26;
  const hw = g.inner.w * 0.94;
  const heapH = hw * heapAspect(id === 'Fe' ? 'besi' : 'besi_belerang');
  return (
    <g pointerEvents="none" opacity={fade}>
      {irony &&
        pull > 0 &&
        Array.from({ length: n }, (_, i) => {
          const delay = rand(i) * 0.55;
          const p = ease((pull - delay) / (1 - delay + 0.0001));
          if (p <= 0) return null;
          const sx = g.cx + (rand(i + 50) - 0.5) * hw * 0.75;
          const sy = floor - rand(i + 90) * heapH * 0.55 - 4;
          const tx = g.inner.x + g.inner.w - 5 - rand(i + 130) * 16;
          const ty = magY + (rand(i + 170) - 0.5) * 46;
          const arc = Math.sin(p * Math.PI) * 26;
          const px = sx + (tx - sx) * p;
          const py = sy + (ty - sy) * p - arc;
          return <rect key={i} x={px - 3} y={py - 1.6} width={6} height={3.2} rx={1.4} fill="#3f3f46" transform={`rotate(${rand(i + 7) * 180} ${px} ${py})`} />;
        })}
      <Magnet x={x} cy={magY} w={140} opacity={ease(magIn * 2)} />
      {magIn > 0.95 && irony && pull > 0.05 && (
        <g opacity={0.5 + 0.5 * Math.sin(el * 8)}>
          {[0, 1, 2].map((k) => (
            <path key={k} d={`M ${wall + 4} ${magY - 22 - k * 8} q -${14 + k * 6} ${22 + k * 8} 0 ${44 + k * 16}`} fill="none" stroke="#dc2626" strokeWidth={2} strokeDasharray="4 4" opacity={0.6} />
          ))}
        </g>
      )}
    </g>
  );
};

const Bubbles: React.FC<{ g: WadahGeom; topY: number; t: number; amount: number }> = ({ g, topY, t, amount }) => {
  const n = Math.round(4 + amount * 14);
  const bottom = g.inner.y + g.inner.h - 6;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const speed = 0.55 + rand(i) * 0.6;
        const ph = (t * speed + rand(i + 20)) % 1;
        const y = bottom - (bottom - topY) * ph;
        const x = g.inner.x + g.inner.w * (0.15 + 0.7 * rand(i + 40)) + Math.sin(t * 5 + i) * 3;
        return <circle key={i} cx={x} cy={y} r={2.5 + rand(i + 60) * 4 * ph} fill="#ffffff" stroke="#7dd3fc" strokeWidth={1.2} opacity={0.85} />;
      })}
    </g>
  );
};

const Steam: React.FC<{ g: WadahGeom; t: number; amount: number }> = ({ g, t, amount }) => (
  <g pointerEvents="none" opacity={clamp01(amount * 1.6)}>
    {Array.from({ length: 7 }, (_, i) => {
      const ph = (t * 0.35 + i / 7) % 1;
      const x = g.cx + (rand(i) - 0.5) * g.glass.w * 0.6 + Math.sin(t * 1.4 + i) * 12;
      const y = g.glass.y + 6 - ph * 120;
      return <circle key={i} cx={x} cy={y} r={12 + ph * 24} fill="#94a3b8" opacity={(1 - ph) * 0.42} filter="url(#heat-blur)" />;
    })}
  </g>
);

const HeatShimmer: React.FC<{ g: WadahGeom; t: number; amount: number }> = ({ g, t, amount }) =>
  amount <= 0 ? null : (
    <g opacity={amount * 0.7}>
      {[0.25, 0.5, 0.75].map((f, i) => {
        const x = g.inner.x + g.inner.w * f;
        const y0 = g.inner.y + g.inner.h * 0.92;
        const ph = (t * 40) % 40;
        return (
          <path
            key={i}
            d={`M ${x} ${y0 - ph} c 10 -14 -10 -28 0 -42 s -10 -28 0 -42 s -10 -28 0 -42`}
            fill="none"
            stroke="#fb923c"
            strokeWidth={3}
            strokeLinecap="round"
            opacity={0.55}
          />
        );
      })}
    </g>
  );

const Outcome: React.FC<{ x: number; y: number; outcome: ColumnRun['outcome']; color: string }> = ({ x, y, outcome, color }) => {
  const w = 430;
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2} y={y} width={w} height={72} rx={18} fill="#ffffff" stroke={color} strokeWidth={3} filter="url(#soft-shadow)" />
      <rect x={x - w / 2} y={y} width={12} height={72} rx={6} fill={color} />
      <text x={x - w / 2 + 28} y={y + 31} fontSize={20} fontWeight={800} fill="#0f172a">
        {outcome.title}
      </text>
      <text x={x - w / 2 + 28} y={y + 57} fontSize={16} fontWeight={700} fill={color}>
        {outcome.verdict}
      </text>
    </g>
  );
};

const LeftoverNote: React.FC<{ x: number; y: number; id: SenyawaId; r: number }> = ({ x, y, id, r }) => {
  const f = FIXED[id];
  const c = combine(id, r, RATIO_TOTAL[id]);
  const parts = [c.leftMolA ? `${c.leftMolA} ${f.leftover[0].label}` : '', c.leftMolB ? `${c.leftMolB} ${f.leftover[1].label}` : ''].filter(Boolean).join(' + ');
  const w = 430;
  return (
    <g pointerEvents="none">
      <rect x={x - w / 2} y={y} width={w} height={72} rx={18} fill="#fffbeb" stroke={STATUS.warn} strokeWidth={2.5} />
      <text x={x} y={y + 31} fontSize={19} fontWeight={800} fill="#92400e" textAnchor="middle">
        Sisa tak terikat: {parts}
      </text>
      <text x={x} y={y + 56} fontSize={15} fontWeight={600} fill="#92400e" textAnchor="middle">
        {SAMPLES[id].formula} tetap terbentuk {f.fixed[0]} {f.atoms[0]} : {f.fixed[1]} {f.atoms[1]}
      </text>
    </g>
  );
};

export const BandingView: React.FC<{ s: PartikelState; now: number; t: number; micro: boolean }> = ({ s, now, t, micro }) => (
  <g>
    {KINDS.map((k) => (
      <Column key={k} kind={k} s={s} now={now} t={t} micro={micro} />
    ))}
  </g>
);

/** Shared filters for Modul 1. */
export const PartikelDefs: React.FC = () => (
  <defs>
    <filter id="heat-blur" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation={6} />
    </filter>
    <filter id="red-hot" x="-10%" y="-10%" width="120%" height="120%" colorInterpolationFilters="sRGB">
      <feColorMatrix type="matrix" values="0.6 0.5 0.2 0 0.45  0.1 0.35 0.1 0 0.08  0 0.05 0.05 0 0  0 0 0 1 0" />
      <feGaussianBlur stdDeviation={0.6} />
    </filter>
  </defs>
);

