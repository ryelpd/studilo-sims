import React, { useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { Pill } from '../../canvas/parts';
import { getSpiro, tickSpiro, useSpiro } from '../../../store/spiroStore';
import {
  TESTS,
  breathFill,
  fmtId,
  frc,
  profileById,
  sampleTest,
  vitalCapacity,
  type TestId,
} from '../../../math/spiro';
import { SPIRO_COLORS, Spirogram } from './Spirogram';
import { Card, INK } from './svgUtil';
import { SpiroSubject } from './SpiroSubject';

/** Hints sit right of the subject's head (the head is layered art around x 190–280). */
const HINT_X = 300;

/* ============================================================================
 * Sub-lab 2B — subject with lung diagram, mouthpiece + hose, inverted bottle
 * in a water tub (0–5.000 mL scale), live spirogram and the value cards.
 * ========================================================================== */

/* ------------------------------------------------------------- geometry -- */

const B = { x0: 520, x1: 740, top: 186, body: 560, neckX0: 602, neckX1: 658, mouth: 690 };
const SCALE_TOP = 192;
const SCALE_BOT = 542;
const ML_MAX = 5000;
const yAir = (ml: number) => SCALE_TOP + (Math.min(ML_MAX, ml) / ML_MAX) * (SCALE_BOT - SCALE_TOP);
const TUB = { x0: 420, x1: 850, rim: 572, water: 604, bot: 750 };
const OUTLET = { x: 630, y: 676 };

const bottlePath = `M${B.x0} ${B.top + 34}Q${B.x0} ${B.top} ${B.x0 + 34} ${B.top}L${B.x1 - 34} ${B.top}Q${B.x1} ${B.top} ${B.x1} ${B.top + 34}L${B.x1} ${B.body}Q${B.x1} ${B.body + 40} ${B.neckX1} ${B.body + 66}L${B.neckX1} ${B.mouth}L${B.neckX0} ${B.mouth}L${B.neckX0} ${B.body + 66}Q${B.x0} ${B.body + 40} ${B.x0} ${B.body}Z`;

/* --------------------------------------------------------------- bubbles -- */

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  ph: number;
}

/* ------------------------------------------------------------ subparts --- */

const BottleScale: React.FC = React.memo(() => {
  const ticks = [];
  for (let ml = 0; ml <= ML_MAX; ml += 100) {
    const y = yAir(ml);
    const major = ml % 500 === 0;
    ticks.push(<line key={ml} x1={major ? B.x1 - 46 : B.x1 - 26} y1={y} x2={B.x1 - 6} y2={y} stroke={INK} strokeWidth={major ? 3.5 : 2} />);
    if (major)
      ticks.push(
        <text key={`t${ml}`} x={B.x1 - 54} y={y + 6.5} fontSize={18} fontWeight={800} fill={INK} textAnchor="end">
          {fmtId(ml)}
        </text>,
      );
  }
  return (
    <g pointerEvents="none">
      {ticks}
      <text x={B.x0 + 16} y={B.top + 26} fontSize={17} fontWeight={700} fill="#475569">
        mL
      </text>
    </g>
  );
});

const Apparatus: React.FC<{ bottle: number; bubbles: Bubble[]; blowing: boolean; attempt: boolean; running: boolean }> = ({ bottle, bubbles, blowing, attempt, running }) => {
  const ya = yAir(bottle);
  return (
    <g pointerEvents="none">
      <defs>
        <clipPath id="spiro-bottle-in">
          <path d={bottlePath} />
        </clipPath>
        <clipPath id="spiro-tub-in">
          <rect x={TUB.x0} y={TUB.water} width={TUB.x1 - TUB.x0} height={TUB.bot - TUB.water} />
        </clipPath>
      </defs>
      {/* tub water (behind the bottle) */}
      <path d={`M${TUB.x0} ${TUB.rim}L${TUB.x0 + 8} ${TUB.bot}Q${TUB.x0 + 10} ${TUB.bot + 14} ${TUB.x0 + 26} ${TUB.bot + 14}L${TUB.x1 - 26} ${TUB.bot + 14}Q${TUB.x1 - 10} ${TUB.bot + 14} ${TUB.x1 - 8} ${TUB.bot}L${TUB.x1} ${TUB.rim}Z`} fill="#f1f5f9" />
      <rect x={TUB.x0 + 6} y={TUB.water} width={TUB.x1 - TUB.x0 - 12} height={TUB.bot - TUB.water + 10} fill="#bae6fd" opacity={0.85} />
      <line x1={TUB.x0 + 6} y1={TUB.water} x2={TUB.x1 - 6} y2={TUB.water} stroke="#0284c7" strokeWidth={3} />
      {/* clamp stand */}
      <rect x={470} y={300} width={14} height={TUB.bot - 300 + 10} rx={6} fill="#94a3b8" stroke={INK} strokeWidth={3.5} />
      <rect x={478} y={350} width={50} height={18} rx={6} fill="#64748b" stroke={INK} strokeWidth={3.5} />

      {/* bottle interior: air (top) + water */}
      <g clipPath="url(#spiro-bottle-in)">
        <rect x={B.x0} y={B.top} width={B.x1 - B.x0} height={B.mouth - B.top} fill="#f0f9ff" />
        <rect x={B.x0} y={ya} width={B.x1 - B.x0} height={B.mouth - ya} fill="#7dd3fc" opacity={0.85} />
        <line x1={B.x0} y1={ya} x2={B.x1} y2={ya} stroke="#0369a1" strokeWidth={4} />
        {bottle > 1 && (
          <rect x={B.x0} y={B.top} width={B.x1 - B.x0} height={ya - B.top} fill="#e0f2fe" opacity={0.6} />
        )}
        {bubbles.map((b, i) => (
          <circle key={i} cx={b.x + Math.sin(b.ph) * 4} cy={b.y} r={b.r} fill="#ffffff" fillOpacity={0.75} stroke="#0369a1" strokeWidth={2.2} />
        ))}
      </g>
      <BottleScale />
      {/* glass */}
      <path d={bottlePath} fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <rect x={B.x0 + 14} y={B.top + 50} width={12} height={B.body - B.top - 90} rx={6} fill="#ffffff" opacity={0.75} />
      <rect x={B.x0 + 72} y={B.top - 18} width={B.x1 - B.x0 - 144} height={20} rx={6} fill="#cbd5e1" stroke={INK} strokeWidth={3.5} />

      {/* hose: mouthpiece → over the rim → under the bottle mouth */}
      <path d={`M300 264C380 264 440 300 446 420L452 ${TUB.bot - 50}C456 ${TUB.bot - 14} 486 ${TUB.bot - 16} 540 ${TUB.bot - 16}L600 ${TUB.bot - 16}C624 ${TUB.bot - 16} ${OUTLET.x} ${TUB.bot - 26} ${OUTLET.x} ${TUB.bot - 46}L${OUTLET.x} ${OUTLET.y}`} fill="none" stroke={INK} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M300 264C380 264 440 300 446 420L452 ${TUB.bot - 50}C456 ${TUB.bot - 14} 486 ${TUB.bot - 16} 540 ${TUB.bot - 16}L600 ${TUB.bot - 16}C624 ${TUB.bot - 16} ${OUTLET.x} ${TUB.bot - 26} ${OUTLET.x} ${TUB.bot - 46}L${OUTLET.x} ${OUTLET.y}`} fill="none" stroke={blowing && !attempt ? '#bbf7d0' : '#e2e8f0'} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
      {/* mouthpiece */}
      <rect x={250} y={252} width={58} height={24} rx={8} fill="#fbbf24" stroke={INK} strokeWidth={4} />

      {/* tub walls in front */}
      <path d={`M${TUB.x0} ${TUB.rim}L${TUB.x0 + 8} ${TUB.bot}Q${TUB.x0 + 10} ${TUB.bot + 14} ${TUB.x0 + 26} ${TUB.bot + 14}L${TUB.x1 - 26} ${TUB.bot + 14}Q${TUB.x1 - 10} ${TUB.bot + 14} ${TUB.x1 - 8} ${TUB.bot}L${TUB.x1} ${TUB.rim}`} fill="none" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
      <g clipPath="url(#spiro-tub-in)">
        <rect x={TUB.x0} y={TUB.water} width={TUB.x1 - TUB.x0} height={20} fill="#ffffff" opacity={0.25} />
      </g>
      <text x={TUB.x1 - 20} y={TUB.bot - 14} fontSize={18} fontWeight={700} fill="#0369a1" textAnchor="end">
        bak air
      </text>

      {/* reading */}
      <path d={`M${B.x1 + 6} ${ya}L${B.x1 + 24} ${ya - 11}L${B.x1 + 24} ${ya + 11}Z`} fill="#e11d48" stroke={INK} strokeWidth={2.5} />
      <Pill x={B.x1 + 28} y={ya} text={`${fmtId(Math.round(bottle / 10) * 10)} mL`} color="#e11d48" filled={running || bottle > 0} size={21} anchor="start" />
      {attempt && <Pill x={OUTLET.x} y={TUB.water - 20} text="Tidak ada gelembung!" color="#7c3aed" filled size={19} />}
    </g>
  );
};

const VALUE_CARDS: Array<{ k: 'vt' | 'vci' | 'vce' | 'vr' | 'kv' | 'ktp'; short: string; name: string }> = [
  { k: 'vt', short: 'VT', name: 'Volume Tidal' },
  { k: 'vci', short: 'VCI', name: 'Cadangan Inspirasi' },
  { k: 'vce', short: 'VCE', name: 'Cadangan Ekspirasi' },
  { k: 'vr', short: 'VR', name: 'Volume Residu' },
  { k: 'kv', short: 'KV', name: 'Kapasitas Vital' },
  { k: 'ktp', short: 'KTP', name: 'Kapasitas Total Paru' },
];

const ValueCards: React.FC<{ measured: Partial<Record<TestId, number>>; active: TestId | null }> = ({ measured, active }) => {
  const m = measured;
  const kv = m.vt !== undefined && m.vci !== undefined && m.vce !== undefined ? vitalCapacity({ vt: m.vt, vci: m.vci, vce: m.vce }) : undefined;
  const ktp = kv !== undefined && m.vr !== undefined ? kv + m.vr : undefined;
  return (
    <g pointerEvents="none">
      {VALUE_CARDS.map((c, i) => {
        const x = 40 + i * 256;
        const val = c.k === 'kv' ? kv : c.k === 'ktp' ? ktp : m[c.k];
        const sub =
          c.k === 'kv' ? 'VT + VCI + VCE' : c.k === 'ktp' ? 'KV + VR' : c.k === 'vr' ? 'tidak terukur botol' : 'terbaca di skala botol';
        const color = SPIRO_COLORS[c.k];
        const isActive = active === c.k;
        return (
          <g key={c.k}>
            <Card x={x} y={790} w={240} h={176} stroke={isActive ? color : '#e2e8f0'} />
            <rect x={x + 18} y={806} width={204} height={8} rx={4} fill={color} opacity={val !== undefined || isActive ? 1 : 0.3} />
            <text x={x + 20} y={850} fontSize={30} fontWeight={800} fill={color}>
              {c.short}
            </text>
            <text x={x + 20} y={876} fontSize={16} fontWeight={700} fill="#475569">
              {c.name}
            </text>
            <text x={x + 20} y={922} fontSize={38} fontWeight={800} fill={val !== undefined ? INK : '#cbd5e1'} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {val !== undefined ? `${fmtId(val)} mL` : '—'}
            </text>
            <text x={x + 20} y={952} fontSize={16} fontWeight={600} fill="#64748b">
              {sub}
            </text>
          </g>
        );
      })}
    </g>
  );
};

/* ------------------------------------------------------------- the lab -- */

export const SpiroLab: React.FC = () => {
  const profileId = useSpiro((s) => s.profile);
  const test = useSpiro((s) => s.test);
  const testT = useSpiro((s) => s.testT);
  const bottle = useSpiro((s) => s.bottleMl);
  const measured = useSpiro((s) => s.measured);
  const trace = useSpiro((s) => s.trace);
  const profile = profileById(profileId);
  const vol = profile.vol;

  const [, setFrame] = useState(0);
  const wall = useRef(0);
  const bubbles = useRef<Bubble[]>([]);
  const spawn = useRef(0);

  useFrame((dt) => {
    wall.current += dt;
    tickSpiro(dt);
    const s = getSpiro();
    const smp = s.test ? sampleTest(s.test, profileById(s.profile).vol, s.testT) : null;
    const top = yAir(s.bottleMl);
    if (smp && smp.flow > 0) {
      spawn.current += (smp.flow / 40) * dt;
      while (spawn.current >= 1 && bubbles.current.length < 42) {
        spawn.current -= 1;
        bubbles.current.push({ x: OUTLET.x + (Math.random() - 0.5) * 24, y: OUTLET.y - 6, r: 6 + Math.random() * 8, vy: 260 + Math.random() * 120, ph: Math.random() * 6 });
      }
    }
    bubbles.current = bubbles.current.filter((b) => {
      b.y -= b.vy * dt;
      b.ph += dt * 9;
      return b.y - b.r > top;
    });
    setFrame((f) => (f + 1) % 1000000);
  });

  const smp = test ? sampleTest(test, vol, testT) : null;
  const F = frc(vol);
  const lung = smp ? smp.lung : F + vol.vt * breathFill(wall.current / 4);
  const info = test ? TESTS.find((x) => x.id === test)! : null;
  const phaseText = smp ? (smp.attempt ? 'Coba tiup lagi…' : smp.blowing ? 'Tiup ke selang!' : smp.inhaling ? 'Tarik napas…' : 'Embuskan…') : '';

  return (
    <g>
      <text x={44} y={62} fontSize={32} fontWeight={800} fill={INK}>
        2B · Spirometer Air Sederhana & Spirogram
      </text>
      <Pill
        x={HINT_X}
        y={104}
        anchor="start"
        size={19}
        color={info ? '#e11d48' : '#475569'}
        filled={!!info}
        text={info ? `Uji ${info.label} → ${info.measures}` : 'Pilih uji napas 1–4 di dock bawah atau di Inspektor'}
      />
      <text x={HINT_X + 2} y={140} fontSize={18} fontWeight={500} fill="#475569" paintOrder="stroke" stroke="#f8fafc" strokeWidth={5}>
        {info ? info.hint : 'Urutan: Napas Biasa → Tarik Maksimal → Embus Maksimal → Sisa Udara.'}
      </text>

      <SpiroSubject lung={lung} vol={vol} measured={measured} flashVr={!!smp?.attempt} />
      <Apparatus bottle={bottle} bubbles={bubbles.current} blowing={!!smp?.blowing} attempt={!!smp?.attempt} running={!!test} />
      {phaseText && <Pill x={318} y={206} text={phaseText} color={smp?.blowing ? '#16a34a' : '#0284c7'} filled size={19} anchor="start" />}

      <Spirogram trace={trace} test={test} testT={testT} vol={vol} measured={measured} profileLabel={profile.label} />
      <ValueCards measured={measured} active={test} />
    </g>
  );
};
