import React, { useMemo } from 'react';
import { Stage } from '../canvas/Stage';
import { ArtBase, ArtLayer, SheetItem, artMap, getManifest } from '../canvas/art';
import { Synapse, pickPart } from './mekanisme/Synapse';
import { STEPS, doActivity, expose, goStep, stateOf, useMekanisme } from '../../store/mekanismeStore';
import { ACTIVITIES, feelingOf, type Feeling } from '../../science/mekanisme';

/* ============================================================================
 * Modul 1 — Lab Sinapsis Otak & Mekanisme Adiksi.
 * Left: the living synapse. Right: the reward pathway in the brain (glows
 * with the received signal) and Raka's face (expression plates follow the
 * synapse state). Bottom: healthy-activity cards + the exposure card (1A) or
 * the addiction-cycle timeline (1B). All pictures are Nano Banana 3 art.
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };

const FEEL_TEXT: Record<Feeling, { t: string; c: string }> = {
  netral: { t: 'Tenang & seimbang', c: '#475569' },
  senang: { t: 'Senang yang sehat', c: '#15803d' },
  euforia: { t: 'Euforia berlebihan (semu)', c: '#c2410c' },
  craving: { t: 'Gelisah ingin memakai lagi', c: '#b45309' },
  sakau: { t: 'Sakau: cemas, gemetar, nyeri', c: '#b91c1c' },
  lesu: { t: 'Lesu, hilang minat', c: '#6d28d9' },
};

const Brain: React.FC<{ x0: number; y0: number; w: number; signal: number; selected: boolean }> = ({ x0, y0, w, signal, selected }) => {
  const a = useMemo(() => artMap(getManifest('otak')!, x0, y0, w), [x0, y0, w]);
  const glow = Math.min(1, Math.max(0.12, signal / 160));
  const big = signal > 250;
  const nodes: Array<{ p: [number, number]; t: string; dx: number; dy: number }> = [
    { p: [378, 318], t: 'Korteks prefrontal', dx: -10, dy: -70 },
    { p: [532, 366], t: 'Nukleus akumbens', dx: -150, dy: 150 },
    { p: [650, 420], t: 'VTA (otak tengah)', dx: 190, dy: 120 },
  ];
  return (
    <g>
      <ArtLayer a={a} id="kepala" />
      <g
        onPointerDown={(e) => {
          e.stopPropagation();
          pickPart('jalur');
        }}
        style={{ cursor: 'pointer' }}
      >
        <ArtLayer a={a} id="jalur" opacity={glow} filter="url(#nb-glow)" style={{ transition: 'opacity 500ms' }} />
        <ArtLayer a={a} id="jalur" opacity={glow} className={big ? 'animate-pulse' : undefined} filter={selected ? 'url(#nb-select)' : undefined} style={{ transition: 'opacity 500ms' }} />
      </g>
      {nodes.map((n) => {
        const [x, y] = a.p(n.p);
        const lx = x + n.dx * a.s;
        const ly = y + n.dy * a.s;
        const w2 = n.t.length * 7.4 + 18;
        return (
          <g key={n.t} pointerEvents="none">
            <line x1={x} y1={y} x2={lx} y2={ly} stroke="#1d4ed8" strokeWidth={1.5} strokeDasharray="4 3" />
            <rect x={lx - w2 / 2} y={ly - 13} width={w2} height={26} rx={13} fill="#eff6ff" stroke="#93c5fd" />
            <text x={lx} y={ly + 1} textAnchor="middle" dominantBaseline="middle" fontSize={13} fontWeight={700} fill="#1e3a8a">
              {n.t}
            </text>
          </g>
        );
      })}
      <text x={x0 + w / 2} y={y0 + 18} textAnchor="middle" fontSize={20} fontWeight={800} fill="#0f172a">
        Jalur penghargaan otak
      </text>
    </g>
  );
};

const FEELINGS: Feeling[] = ['senang', 'euforia', 'craving', 'sakau', 'lesu'];

const Face: React.FC<{ x0: number; y0: number; w: number; feeling: Feeling }> = ({ x0, y0, w, feeling }) => {
  const a = useMemo(() => artMap(getManifest('m1-wajah')!, x0, y0, w), [x0, y0, w]);
  const f = FEEL_TEXT[feeling];
  return (
    <g>
      <clipPath id="nb-face-clip">
        <rect x={x0} y={y0} width={w} height={w} rx={40} />
      </clipPath>
      <rect x={x0} y={y0} width={w} height={w} rx={40} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
      <g clipPath="url(#nb-face-clip)">
        <ArtBase a={a} />
        {FEELINGS.map((id) => (
          <ArtLayer key={id} a={a} id={id} opacity={feeling === id ? 1 : 0} style={{ transition: 'opacity 700ms ease' }} />
        ))}
      </g>
      <rect x={x0 + 20} y={y0 + w - 50} width={w - 40} height={36} rx={18} fill="#ffffff" stroke={f.c} strokeWidth={2} />
      <text x={x0 + w / 2} y={y0 + w - 31} textAnchor="middle" dominantBaseline="middle" fontSize={16} fontWeight={800} fill={f.c}>
        Raka: {f.t}
      </text>
    </g>
  );
};

/** Bottom row in 1A: four healthy activities + the exposure card. */
const ActivityRow: React.FC<{ y: number }> = ({ y }) => {
  const activity = useMekanisme((s) => s.activity);
  const exposed = useMekanisme((s) => s.exposed);
  const cw = 196;
  const gap = 14;
  return (
    <g>
      {ACTIVITIES.map((act, i) => {
        const x = 40 + i * (cw + gap);
        const on = activity === act.id && !exposed;
        return (
          <g
            key={act.id}
            style={{ cursor: 'pointer' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              doActivity(act.id);
            }}
          >
            <rect x={x} y={y} width={cw} height={222} rx={24} fill={on ? '#f0fdf4' : '#ffffff'} stroke={on ? '#16a34a' : '#e2e8f0'} strokeWidth={on ? 3 : 2} filter="url(#card-shadow)" />
            <SheetItem set="m1-aktivitas" id={act.id} cx={x + cw / 2} cy={y + 92} size={160} />
            <text x={x + cw / 2} y={y + 198} textAnchor="middle" fontSize={16} fontWeight={800} fill={on ? '#15803d' : '#0f172a'}>
              {act.label}
            </text>
          </g>
        );
      })}
      <g
        style={{ cursor: 'pointer' }}
        onPointerDown={(e) => {
          e.stopPropagation();
          expose();
        }}
      >
        <rect x={40 + 4 * (cw + gap)} y={y} width={230} height={222} rx={24} fill={exposed ? '#fff7ed' : '#ffffff'} stroke={exposed ? '#ea580c' : '#fed7aa'} strokeWidth={exposed ? 3 : 2} strokeDasharray={exposed ? undefined : '8 6'} filter="url(#card-shadow)" />
        <SheetItem set="partikel" id="zat" cx={40 + 4 * (cw + gap) + 115} cy={y + 84} size={110} />
        <text x={40 + 4 * (cw + gap) + 115} y={y + 172} textAnchor="middle" fontSize={16} fontWeight={800} fill="#c2410c">
          Paparan Zat Adiktif
        </text>
        <text x={40 + 4 * (cw + gap) + 115} y={y + 196} textAnchor="middle" fontSize={13} fontWeight={600} fill="#9a3412">
          klik = 1 kali pemakaian
        </text>
      </g>
    </g>
  );
};

/** Bottom row in 1B: the addiction-cycle timeline. */
const Timeline: React.FC<{ y: number }> = ({ y }) => {
  const step = useMekanisme((s) => s.step);
  const w = 1010 / STEPS.length;
  return (
    <g>
      <line x1={70} y1={y + 40} x2={40 + 1010 - 30} y2={y + 40} stroke="#cbd5e1" strokeWidth={4} strokeLinecap="round" />
      {STEPS.map((s, i) => {
        const cx = 40 + w * i + w / 2;
        const on = step === s.id;
        const col = s.id === 'putus' ? '#b91c1c' : s.id === 'pulih' ? '#15803d' : '#c2410c';
        return (
          <g
            key={s.id}
            style={{ cursor: 'pointer' }}
            onPointerDown={(e) => {
              e.stopPropagation();
              goStep(s.id);
            }}
          >
            <circle cx={cx} cy={y + 40} r={on ? 22 : 16} fill={on ? col : '#ffffff'} stroke={col} strokeWidth={4} />
            <text x={cx} y={y + 41} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={800} fill={on ? '#ffffff' : col}>
              {i + 1}
            </text>
            <rect x={cx - w / 2 + 8} y={y + 74} width={w - 16} height={120} rx={20} fill={on ? '#ffffff' : '#f8fafc'} stroke={on ? col : '#e2e8f0'} strokeWidth={on ? 3 : 1.5} filter={on ? 'url(#card-shadow)' : undefined} />
            <text x={cx} y={y + 112} textAnchor="middle" fontSize={17} fontWeight={800} fill="#0f172a">
              {s.label}
            </text>
            <text x={cx} y={y + 140} textAnchor="middle" fontSize={13} fontWeight={600} fill="#64748b">
              {s.sub}
            </text>
            <text x={cx} y={y + 170} textAnchor="middle" fontSize={13} fontWeight={700} fill={col}>
              {['dopamin melonjak', 'craving tumbuh', 'reseptor berkurang', 'dopamin di bawah normal', 'reseptor tumbuh lagi'][i]}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const MekanismeScene: React.FC = () => {
  const sub = useMekanisme((s) => s.sub);
  const part = useMekanisme((s) => s.part);
  const exposed = useMekanisme((s) => s.exposed);
  const dose = useMekanisme((s) => s.dose);
  const uses = useMekanisme((s) => s.uses);
  const stopped = useMekanisme((s) => s.stopped);
  const cleanDays = useMekanisme((s) => s.cleanDays);
  const activity = useMekanisme((s) => s.activity);
  const ns = stateOf({ exposed, dose, uses, stopped, cleanDays });
  const feeling = feelingOf(ns, !!activity);
  return (
    <Stage world={WORLD}>
      <Synapse x0={30} y0={40} w={1060} onPick={pickPart} selected={part} />
      <Brain x0={1110} y0={20} w={470} signal={ns.signal} selected={part === 'jalur'} />
      <Face x0={1190} y0={390} w={320} feeling={feeling} />
      {/* received-signal meter under the face */}
      <g transform="translate(1150 740)">
        <text x={0} y={0} fontSize={15} fontWeight={800} fill="#334155">
          Sinyal "rasa senang" diterima
        </text>
        <rect x={0} y={14} width={400} height={18} rx={9} fill="#e2e8f0" />
        <rect x={0} y={14} width={Math.min(400, (ns.signal / 1000) * 400)} height={18} rx={9} fill={ns.signal < 80 ? '#7c3aed' : ns.signal > 200 ? '#ea580c' : '#16a34a'} style={{ transition: 'width 600ms' }} />
        <line x1={40} y1={8} x2={40} y2={38} stroke="#0f172a" strokeWidth={2} />
        <text x={40} y={54} textAnchor="middle" fontSize={12} fontWeight={700} fill="#0f172a">
          normal
        </text>
        <text x={400} y={0} textAnchor="end" fontSize={15} fontWeight={800} fill="#0f172a">
          {Math.round(ns.signal)}%
        </text>
        <text x={0} y={80} fontSize={14} fontWeight={700} fill="#475569">
          Reseptor aktif: {ns.receptors}/8 · Kadar dopamin: {Math.round(ns.dopamine)}%
        </text>
      </g>
      {sub === '1a' ? <ActivityRow y={760} /> : <Timeline y={754} />}
    </Stage>
  );
};
