import React, { useMemo, useRef, useState } from 'react';
import { ArtLayer, ArtPiece, artMap, getManifest, type ArtMap } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { getMekanisme, setMekanisme, stateOf, useMekanisme, type PartId } from '../../../store/mekanismeStore';
import { RECEPTORS_MAX } from '../../../science/mekanisme';

/* ============================================================================
 * The living synapse (Nano Banana layered set "sinapsis"): every visible
 * object is generated art — the two neurons, 9 vesicles, 2 transporters and
 * 8 receptors are separate pieces; dopamine / drug molecules, nerve sparks,
 * receptor flashes and padlocks are generated sprites (sheet "partikel").
 * Only the motion is code.
 *
 *  - release bursts: vesicles dip to the membrane and spill dopamine
 *  - dopamine diffuses, binds a free receptor (flash + spark down the dendrite)
 *  - transporters pull dopamine back (reuptake) unless a drug blocks them
 *  - tolerance: receptors fade out (down-regulation) from 8 to 3
 * Canvas coordinates below are pixels of the 1600 × 900 art.
 * ========================================================================== */

const SPR = (id: string) => `${import.meta.env.BASE_URL}assets/layers/partikel/${id}.webp`;

/** order in which receptors are removed by down-regulation */
const REMOVE_ORDER = [0, 7, 3, 5, 1];
export function activeReceptors(n: number): boolean[] {
  const on = Array(RECEPTORS_MAX).fill(true);
  REMOVE_ORDER.slice(0, RECEPTORS_MAX - n).forEach((i) => (on[i] = false));
  return on;
}

interface Mol {
  kind: 'da' | 'drug';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  /** bound to receptor index (seconds left in `hold`) */
  bound: number;
  hold: number;
  /** drug molecules sit on a transporter */
  dock?: number;
  fade: number;
}
interface Spark {
  x: number;
  y: number;
  t: number;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export const Synapse: React.FC<{ x0: number; y0: number; w: number; onPick: (p: PartId) => void; selected: PartId | null }> = ({ x0, y0, w, onPick, selected }) => {
  const a = useMemo(() => artMap(getManifest('sinapsis')!, x0, y0, w), [x0, y0, w]);
  const exposed = useMekanisme((s) => s.exposed);
  const dose = useMekanisme((s) => s.dose);
  const uses = useMekanisme((s) => s.uses);
  const stopped = useMekanisme((s) => s.stopped);
  const cleanDays = useMekanisme((s) => s.cleanDays);
  const activity = useMekanisme((s) => s.activity);
  const ns = stateOf({ exposed, dose, uses, stopped, cleanDays });
  const on = activeReceptors(ns.receptors);

  const rec = a.layer('reseptor').pieces ?? [];
  const tr = a.layer('transporter').pieces ?? [];
  const ves = a.layer('vesikel').pieces ?? [];
  const recTop = rec.map((p) => [p[0] + p[2] / 2, p[1] + 26] as const);
  const trPos = tr.map((p) => [p[0] + p[2] / 2, p[1] + p[3] * 0.62] as const);

  const sim = useRef({ mols: [] as Mol[], sparks: [] as Spark[], flash: Array(RECEPTORS_MAX).fill(0) as number[], ves: ves.map(() => 0), t: 0, nextBurst: 0, lastPulse: -1, acc: 0 });
  const [, force] = useState(0);

  useFrame((dt) => {
    const S = sim.current;
    const st = getMekanisme();
    const n = stateOf(st);
    const act = activeReceptors(n.receptors);
    S.t += dt;

    const burst = (count: number) => {
      // two or three vesicles dip and fuse
      for (let k = 0; k < 3; k++) S.ves[Math.floor(Math.random() * S.ves.length)] = 1;
      for (let i = 0; i < count; i++) S.mols.push({ kind: 'da', x: rand(600, 1010), y: rand(505, 528), vx: rand(-40, 40), vy: rand(30, 90), age: 0, bound: -1, hold: 0, fade: 1 });
    };
    // a store pulse (button / card) fires a burst immediately
    if (st.pulse !== S.lastPulse) {
      if (S.lastPulse !== -1) burst(n.phase === 'paparan' ? 24 : Math.round(9 * (n.baseline / 100)));
      S.lastPulse = st.pulse;
      S.nextBurst = S.t + 2.2;
    }
    if (n.phase === 'paparan') {
      // continuous flooding
      S.acc += dt * (n.dopamine / 100) * 3.2;
      while (S.acc > 1) {
        S.acc -= 1;
        burst(1);
      }
    } else if (S.t > S.nextBurst && (st.activity || n.phase === 'putus')) {
      burst(Math.max(2, Math.round(9 * (n.baseline / 100))));
      S.nextBurst = S.t + (n.phase === 'putus' ? 3.4 : 2.4);
    }

    // drug molecules docked on transporters (and a few drifting) while exposed
    const drugWanted = n.phase === 'paparan' ? Math.round(4 + st.dose * 8) : 0;
    const drugs = S.mols.filter((m) => m.kind === 'drug' && m.fade > 0.5);
    if (drugs.length < drugWanted) {
      const d = drugs.length % 2;
      S.mols.push({ kind: 'drug', x: rand(560, 1040), y: rand(560, 600), vx: 0, vy: 0, age: 0, bound: -1, hold: 0, dock: drugs.length < 4 ? d : undefined, fade: 1 });
    } else if (drugs.length > drugWanted) drugs.slice(drugWanted).forEach((m) => (m.fade = 0.49));

    const blocked = n.blocked;
    for (const m of S.mols) {
      m.age += dt;
      if (m.kind === 'drug') {
        if (m.fade < 0.5) m.fade -= dt * 0.8;
        if (m.dock !== undefined) {
          const [tx, ty] = trPos[m.dock];
          m.x += (tx + (m.dock ? -38 : 38) - m.x) * Math.min(1, dt * 1.5);
          m.y += (ty + 34 - m.y) * Math.min(1, dt * 1.5);
        } else {
          m.vx += rand(-60, 60) * dt;
          m.vy += rand(-60, 60) * dt;
          m.vx *= 0.97;
          m.vy *= 0.97;
          m.x = Math.min(1250, Math.max(360, m.x + m.vx * dt));
          m.y = Math.min(600, Math.max(530, m.y + m.vy * dt));
        }
        continue;
      }
      if (m.bound >= 0) {
        m.hold -= dt;
        if (m.hold <= 0 || !act[m.bound]) {
          m.bound = -1;
          m.vy = -rand(30, 70);
          m.vx = rand(-60, 60);
        }
        continue;
      }
      // brownian drift in the cleft
      m.vx += rand(-90, 90) * dt;
      m.vy += rand(-70, 90) * dt;
      // reuptake: older dopamine is pulled to the nearest working transporter
      if (m.age > 1.2 && blocked < 0.95) {
        const k = m.x < 800 ? 0 : 1;
        const [tx, ty] = trPos[k];
        const pull = (1 - blocked) * 120;
        const d = Math.hypot(tx - m.x, ty - m.y) || 1;
        m.vx += ((tx - m.x) / d) * pull * dt;
        m.vy += ((ty - m.y) / d) * pull * dt;
        if (d < 34 && Math.random() < 1 - blocked) m.fade = 0; // taken back up
      }
      m.vx *= 0.985;
      m.vy *= 0.985;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x < 330 || m.x > 1270) m.vx *= -1;
      m.x = Math.min(1270, Math.max(330, m.x));
      if (m.y < 512) {
        m.y = 512;
        m.vy = Math.abs(m.vy);
      }
      // receptor binding
      for (let i = 0; i < recTop.length; i++) {
        const [rx, ry] = recTop[i];
        if (m.y > ry - 40 && Math.abs(m.x - rx) < 34) {
          if (act[i] && S.flash[i] <= 0.15) {
            m.bound = i;
            m.hold = 0.55;
            m.x = rx;
            m.y = ry - 6;
            S.flash[i] = 1;
            S.sparks.push({ x: rx, y: ry + 40, t: 0 });
          } else {
            m.vy = -Math.abs(m.vy) - 20;
          }
          break;
        }
      }
      const floor = 640;
      if (m.y > floor) {
        m.y = floor;
        m.vy = -Math.abs(m.vy);
      }
      // dopamine also slowly breaks down (enzymes) so the flood stays bounded
      if (m.age > (blocked > 0.5 ? 9 : 5)) m.fade -= dt * 0.6;
    }
    S.mols = S.mols.filter((m) => m.fade > 0).slice(-190);
    for (const s of S.sparks) {
      s.t += dt / 0.9;
      s.y += dt * 120;
    }
    S.sparks = S.sparks.filter((s) => s.t < 1);
    S.flash = S.flash.map((f) => Math.max(0, f - dt * 1.8));
    S.ves = S.ves.map((v) => Math.max(0, v - dt * 1.25));
    force((x) => (x + 1) % 1e6);
  });

  const S = sim.current;
  const hl = (p: PartId) => (selected === p ? 'url(#nb-select)' : undefined);
  const pick = (p: PartId) => (e: React.PointerEvent) => {
    e.stopPropagation();
    onPick(p);
  };
  const dopCount = S.mols.filter((m) => m.kind === 'da').length;

  return (
    <g>
      <defs>
        <filter id="nb-select" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx={0} dy={0} stdDeviation={6} floodColor="#14b8a6" floodOpacity={0.9} />
        </filter>
        <filter id="nb-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={6} />
        </filter>
      </defs>
      {/* neurons */}
      <ArtLayer a={a} id="pascasinaps" filter={hl('pascasinaps')} onPointerDown={pick('pascasinaps')} style={{ cursor: 'pointer' }} />
      <ArtLayer a={a} id="prasinaps" filter={hl('prasinaps')} onPointerDown={pick('prasinaps')} style={{ cursor: 'pointer' }} />
      {/* vesicles dip toward the membrane when they fuse */}
      {ves.map((_, i) => {
        const v = S.ves[i] ?? 0;
        const dip = Math.sin(v * Math.PI) * 26 * a.s;
        return (
          <ArtPiece
            key={i}
            a={a}
            id="vesikel"
            index={i}
            clipId={`nb-ves-${i}`}
            transform={`translate(0 ${dip})`}
            opacity={1 - Math.sin(v * Math.PI) * 0.35}
            filter={hl('vesikel')}
            onPointerDown={pick('vesikel')}
            style={{ cursor: 'pointer' }}
          />
        );
      })}
      {/* receptors (down-regulated ones fade away) */}
      {rec.map((p, i) => (
        <g key={i} onPointerDown={pick('reseptor')} style={{ cursor: 'pointer' }}>
          <ArtPiece a={a} id="reseptor" index={i} clipId={`nb-rec-${i}`} opacity={on[i] ? 1 : 0.13} filter={hl('reseptor')} style={{ transition: 'opacity 900ms ease' }} />
          {!on[i] && (
            <rect x={a.x(p[0] + 8)} y={a.y(p[1] + 6)} width={(p[2] - 16) * a.s} height={(p[3] - 24) * a.s} rx={10 * a.s} fill="none" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 5" />
          )}
          {S.flash[i] > 0 && (
            <image href={SPR('kilat_reseptor')} x={a.x(recTop[i][0]) - 34 * S.flash[i]} y={a.y(recTop[i][1]) - 34 * S.flash[i]} width={68 * S.flash[i]} height={68 * S.flash[i]} opacity={S.flash[i]} />
          )}
        </g>
      ))}
      {/* transporters + padlocks when blocked */}
      {tr.map((p, i) => (
        <g key={i} onPointerDown={pick('transporter')} style={{ cursor: 'pointer' }}>
          <ArtPiece a={a} id="transporter" index={i} clipId={`nb-tr-${i}`} filter={hl('transporter')} />
          {ns.blocked > 0.05 && <image href={SPR('gembok')} x={a.x(p[0] + p[2] / 2) - 14} y={a.y(p[1] - 4) - 30} width={28} height={36} opacity={Math.min(1, ns.blocked * 1.3)} />}
        </g>
      ))}
      {/* cleft hit area */}
      <rect x={a.x(520)} y={a.y(540)} width={560 * a.s} height={46 * a.s} fill="transparent" onPointerDown={pick('celah')} style={{ cursor: 'pointer' }} />
      {selected === 'celah' && <rect x={a.x(330)} y={a.y(528)} width={940 * a.s} height={80 * a.s} rx={20} fill="#14b8a6" opacity={0.1} stroke="#14b8a6" strokeWidth={2} strokeDasharray="8 6" />}
      {/* molecules */}
      <g pointerEvents="none">
        {S.mols.map((m, i) => {
          const r = m.kind === 'drug' ? 17 : 11;
          return <image key={i} href={SPR(m.kind === 'drug' ? 'zat' : 'dopamin')} x={a.x(m.x) - r} y={a.y(m.y) - r} width={r * 2} height={r * 2} opacity={Math.min(1, m.fade)} />;
        })}
        {S.sparks.map((s, i) => (
          <image key={i} href={SPR('sinyal')} x={a.x(s.x) - 12} y={a.y(s.y) - 19} width={24} height={38} opacity={1 - s.t} />
        ))}
      </g>
      {/* live readout chip in the cleft corner */}
      <ReadoutChip a={a} dop={dopCount} />
      <PartLabels a={a} activity={!!activity} onPick={onPick} selected={selected} />
    </g>
  );
};

const ReadoutChip: React.FC<{ a: ArtMap; dop: number }> = ({ a, dop }) => (
  <g transform={`translate(${a.x(1300)} ${a.y(560)})`} pointerEvents="none">
    <rect x={0} y={-24} width={176} height={48} rx={24} fill="#ffffff" stroke="#bfdbfe" strokeWidth={2} />
    <image href={SPR('dopamin')} x={10} y={-14} width={28} height={28} />
    <text x={46} y={-4} fontSize={13} fontWeight={700} fill="#64748b">
      dopamin di celah
    </text>
    <text x={46} y={14} fontSize={17} fontWeight={800} fill="#1d4ed8">
      {dop} molekul
    </text>
  </g>
);

const LABELS: Array<{ id: PartId; text: string; at: [number, number]; tip: [number, number]; anchor: 'start' | 'end' }> = [
  { id: 'prasinaps', text: 'Neuron prasinapsis (pengirim)', at: [150, 120], tip: [360, 200], anchor: 'start' },
  { id: 'vesikel', text: 'Vesikel berisi dopamin', at: [1460, 250], tip: [1080, 360], anchor: 'end' },
  { id: 'transporter', text: 'Transporter (pompa daur ulang)', at: [80, 430], tip: [400, 470], anchor: 'start' },
  { id: 'celah', text: 'Celah sinapsis', at: [1460, 480], tip: [1230, 560], anchor: 'end' },
  { id: 'reseptor', text: 'Reseptor dopamin', at: [80, 560], tip: [290, 610], anchor: 'start' },
  { id: 'pascasinaps', text: 'Neuron pascasinapsis (penerima)', at: [120, 820], tip: [420, 790], anchor: 'start' },
];

const PartLabels: React.FC<{ a: ArtMap; activity: boolean; onPick: (p: PartId) => void; selected: PartId | null }> = ({ a, onPick, selected }) => (
  <g>
    {LABELS.map((l) => {
      const [lx, ly] = [a.x(l.at[0]), a.y(l.at[1])];
      const [tx, ty] = [a.x(l.tip[0]), a.y(l.tip[1])];
      const wpx = l.text.length * 8.4 + 26;
      const bx = l.anchor === 'start' ? lx : lx - wpx;
      const sel = selected === l.id;
      return (
        <g
          key={l.id}
          style={{ cursor: 'pointer' }}
          onPointerDown={(e) => {
            e.stopPropagation();
            onPick(l.id);
          }}
        >
          <line x1={l.anchor === 'start' ? bx + wpx : bx} y1={ly} x2={tx} y2={ty} stroke={sel ? '#0d9488' : '#64748b'} strokeWidth={2} />
          <circle cx={tx} cy={ty} r={4.5} fill={sel ? '#0d9488' : '#334155'} />
          <rect x={bx} y={ly - 17} width={wpx} height={34} rx={17} fill={sel ? '#0f766e' : '#ffffff'} stroke={sel ? '#0f766e' : '#cbd5e1'} strokeWidth={1.5} filter="url(#soft-shadow)" />
          <text x={bx + wpx / 2} y={ly + 1} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={700} fill={sel ? '#ffffff' : '#0f172a'}>
            {l.text}
          </text>
        </g>
      );
    })}
  </g>
);

export function pickPart(p: PartId) {
  setMekanisme((s) => ({ part: s.part === p ? null : p }));
}
