import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { Sticker, TEMA } from '../../kit/sticker';
import { PaperSlip, TAPES } from '../../kit/paper';
import { useKurang } from '../../../store/kurangStore';
import { rowX, selisih, selisihParts, selisihReverseParts, selisihSpoken } from '../../../math/kurang';
import { addSpoken, numberWord } from '../../../math/hitung';
import { sayText } from '../../../math/speech';
import { SentenceSvg, WARNA, useFlights, type Pose } from './common';

/* ============================================================================
 * 3C Bandingkan Barisan (selisih). Two parallel rows on paper strips: top in
 * the theme's colour A, bottom in colour B. Before "Pasangkan!" each row is
 * spread over the whole strip (a short row can look just as long); then the
 * objects line up in columns, partners get a soft line one by one, and the
 * ones without a partner glow under a bracket "tidak punya pasangan":
 * 8 − 5 = 3. Kebalikan shows the dashed places the shorter row would need:
 * 5 + 3 = 8. Tap a row to hear it counted.
 * ========================================================================== */

const X0 = 330;
const GAP = 124;
const WIDTH = 9 * GAP;
const TOP_Y = 132;
const BOT_Y = 466;
const OBJ = 112;
const PAIR_T = 0.32;

export const BandingLab: React.FC = () => {
  const top = useKurang((s) => s.top);
  const bottom = useKurang((s) => s.bottom);
  const lined = useKurang((s) => s.lined);
  const pairId = useKurang((s) => s.pairId);
  const balik = useKurang((s) => s.balikC);
  const tema = useKurang((s) => s.tema);
  const T = TEMA[tema];
  const d = selisih(top, bottom);

  /* ---------------- positions (loose → lined) ---------------- */
  const targets = useMemo(() => {
    const t: Record<string, Pose> = {};
    for (let i = 0; i < top; i++) t[`t${i}`] = { x: rowX(i, top, lined, X0, GAP, WIDTH), y: TOP_Y + (lined ? 0 : [-10, 8, -4, 12, -8][i % 5]) };
    for (let i = 0; i < bottom; i++) t[`b${i}`] = { x: rowX(i, bottom, lined, X0, GAP, WIDTH), y: BOT_Y + (lined ? 0 : [6, -9, 10, -5, 4][i % 5]) };
    return t;
  }, [top, bottom, lined]);
  const shown = useFlights(targets, null, 0.6, 60);

  /* ---------------- pairing lines appear one by one ---------------- */
  const prog = useRef({ id: pairId, t: lined ? 99 : 0 });
  if (prog.current.id !== pairId) prog.current = { id: pairId, t: lined ? -0.5 : 0 };
  const [, setTick] = useState(0);
  const goal = d.paired + 1;
  const running = lined && prog.current.t < goal;
  useFrame((dt) => {
    prog.current.t = Math.min(goal, prog.current.t + dt / PAIR_T);
    setTick((x) => x + 1);
  }, running);
  const shownPairs = lined ? Math.max(0, Math.min(d.paired, Math.floor(prog.current.t))) : 0;
  const reveal = lined && prog.current.t >= d.paired;

  const extraRow = d.more === 'atas' ? 'atas' : d.more === 'bawah' ? 'bawah' : null;
  const extraIdx = Array.from({ length: d.extra }, (_, j) => d.paired + j);

  const countRow = (n: number, name: string) => {
    if (!n) return sayText(`Tidak ada ${name}.`);
    sayText(`${Array.from({ length: n }, (_, i) => numberWord(i + 1)).join(', ')}. Ada ${numberWord(n)} ${name}.`);
  };

  const rowSlip = (y: number, n: number, id: typeof T.a, color: string, name: string, tape: string, seed: number) => (
    <g>
      <PaperSlip x={40} y={y - 108} w={1520} h={216} tape={tape} tapeAt="corners" seed={seed} />
      <rect x={40} y={y - 108} width={1520} height={216} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => countRow(n, name)} />
      <g pointerEvents="none">
        <rect x={62} y={y - 88} width={196} height={176} rx={18} fill={color} fillOpacity={0.08} stroke={color} strokeOpacity={0.35} strokeWidth={3} />
        <Sticker id={id} cx={112} cy={y} size={78} />
        <text x={206} y={y + 4} textAnchor="middle" dominantBaseline="central" fontSize={84} fontWeight={800} fill={color} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {n}
        </text>
      </g>
    </g>
  );

  const obj = (key: string, sid: typeof T.a, glow: boolean) => {
    const p = shown[key];
    if (!p) return null;
    return (
      <g key={key} pointerEvents="none">
        {glow && (
          <circle cx={p.x} cy={p.y} r={70} fill="url(#selisih-glow)">
            <animate attributeName="opacity" values="0.55;1;0.55" dur="1.8s" repeatCount="indefinite" />
          </circle>
        )}
        <Sticker id={sid} cx={p.x} cy={p.y} size={OBJ} />
      </g>
    );
  };

  /* ---------------- bracket over the unpaired columns ---------------- */
  const bracket = () => {
    if (!reveal || !extraRow) return null;
    const xa = X0 + extraIdx[0] * GAP - 56;
    const xb = X0 + extraIdx[extraIdx.length - 1] * GAP + 56;
    const down = extraRow === 'atas';
    const by = down ? TOP_Y + 84 : BOT_Y - 84;
    const tick = down ? -22 : 22;
    const label = balik ? 'supaya sama banyak' : 'tidak punya pasangan';
    const lx = Math.max(250, Math.min(1350, (xa + xb) / 2));
    const ly = down ? by + 56 : by - 56;
    return (
      <g pointerEvents="none">
        <path d={`M ${xa} ${by + tick} V ${by} H ${xb} V ${by + tick} M ${(xa + xb) / 2} ${by} v ${-tick * 0.7}`} fill="none" stroke={WARNA.selisih} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
        <rect x={lx - 205} y={ly - 32} width={410} height={64} rx={14} fill="#fff" stroke={WARNA.selisih} strokeOpacity={0.5} strokeWidth={3} />
        <text x={lx - 158} y={ly + 2} textAnchor="middle" dominantBaseline="central" fontSize={42} fontWeight={800} fill={WARNA.selisih}>
          {balik ? `+${d.extra}` : d.extra}
        </text>
        <text x={lx + 36} y={ly + 2} textAnchor="middle" dominantBaseline="central" fontSize={33} fontWeight={700} fill={WARNA.selisih} style={{ fontFamily: 'var(--font-hand)' }}>
          {label}
        </text>
      </g>
    );
  };

  const shortRowY = extraRow === 'atas' ? BOT_Y : TOP_Y;
  const shortId = extraRow === 'atas' ? T.b : T.a;

  return (
    <g>
      <defs>
        <radialGradient id="selisih-glow">
          <stop offset="0" stopColor="#fde68a" stopOpacity={0.95} />
          <stop offset="0.6" stopColor="#fbbf24" stopOpacity={0.45} />
          <stop offset="1" stopColor="#fbbf24" stopOpacity={0} />
        </radialGradient>
      </defs>
      {rowSlip(TOP_Y, top, T.a, T.colorA, T.aName, TAPES.merah, 21)}
      {rowSlip(BOT_Y, bottom, T.b, T.colorB, T.bName, TAPES.hijau, 22)}

      {/* partner lines */}
      <g pointerEvents="none">
        {Array.from({ length: shownPairs }, (_, i) => {
          const x = X0 + i * GAP;
          return (
            <g key={i}>
              <path d={`M ${x} ${TOP_Y + 60} C ${x - 8} ${(TOP_Y + BOT_Y) / 2} ${x + 8} ${(TOP_Y + BOT_Y) / 2} ${x} ${BOT_Y - 62}`} fill="none" stroke="#7c766d" strokeOpacity={0.55} strokeWidth={6} strokeLinecap="round" />
              <circle cx={x} cy={TOP_Y + 60} r={7} fill="#7c766d" opacity={0.6} />
              <circle cx={x} cy={BOT_Y - 62} r={7} fill="#7c766d" opacity={0.6} />
            </g>
          );
        })}
      </g>

      {/* kebalikan: the places the shorter row would need */}
      {reveal && balik && extraRow && (
        <g pointerEvents="none">
          {extraIdx.map((i) => (
            <g key={`k${i}`}>
              <g opacity={0.3}>
                <Sticker id={shortId} cx={X0 + i * GAP} cy={shortRowY} size={OBJ} shadow={false} />
              </g>
              <circle cx={X0 + i * GAP} cy={shortRowY} r={60} fill="none" stroke={WARNA.selisih} strokeWidth={5} strokeDasharray="14 10" strokeLinecap="round" />
            </g>
          ))}
        </g>
      )}

      {Array.from({ length: top }, (_, i) => obj(`t${i}`, T.a, reveal && extraRow === 'atas' && i >= d.paired))}
      {Array.from({ length: bottom }, (_, i) => obj(`b${i}`, T.b, reveal && extraRow === 'bawah' && i >= d.paired))}
      {bracket()}
      {reveal && !extraRow && top > 0 && (
        <g pointerEvents="none" transform={`translate(${d.paired >= 8 ? 0 : Math.min(1330, X0 + (d.paired - 1) * GAP + 300) - 800} 0)`}>
          <rect x={800 - 220} y={(TOP_Y + BOT_Y) / 2 - 32} width={440} height={64} rx={14} fill="#fff" stroke={WARNA.sisa} strokeOpacity={0.5} strokeWidth={3} />
          <text x={800} y={(TOP_Y + BOT_Y) / 2 + 2} textAnchor="middle" dominantBaseline="central" fontSize={32} fontWeight={700} fill={WARNA.sisa} style={{ fontFamily: 'var(--font-hand)' }}>
            semua punya pasangan
          </text>
        </g>
      )}

      {/* sentence */}
      <PaperSlip x={150} y={640} w={1300} h={212} tape={TAPES.kuning} seed={23} tilt={-0.3}>
        {!lined ? (
          <g>
            <text x={800} y={720} textAnchor="middle" dominantBaseline="central" fontSize={96} fontWeight={800}>
              <tspan fill={T.colorA}>{top}</tspan>
              <tspan fill={WARNA.op} fontSize={56} dx={24}>
                dan
              </tspan>
              <tspan fill={T.colorB} dx={24}>
                {bottom}
              </tspan>
            </text>
            <text x={800} y={806} textAnchor="middle" dominantBaseline="central" fontSize={34} fontWeight={700} fill="#45433f" style={{ fontFamily: 'var(--font-hand)' }}>
              Ketuk Pasangkan! untuk menjajarkan satu lawan satu
            </text>
          </g>
        ) : balik ? (
          <>
            <SentenceSvg parts={selisihParts(top, bottom)} cx={470} y={730} size={92} tema={tema} labels={{ 4: 'selisih' }} spoken={selisihSpoken(top, bottom, T.aName, T.bName)} dim />
            <text x={800} y={732} textAnchor="middle" dominantBaseline="central" fontSize={66} fontWeight={800} fill={WARNA.op}>
              ⇄
            </text>
            <SentenceSvg parts={selisihReverseParts(top, bottom)} cx={1130} y={730} size={92} tema={tema} labels={{ 2: 'tambah' }} spoken={addSpoken(d.small, d.extra)} />
          </>
        ) : (
          <SentenceSvg parts={selisihParts(top, bottom)} cx={800} y={730} size={112} tema={tema} labels={{ 0: d.more === 'bawah' ? 'bawah' : 'atas', 2: d.more === 'bawah' ? 'atas' : 'bawah', 4: 'selisih' }} spoken={selisihSpoken(top, bottom, T.aName, T.bName)} dim={!reveal} />
        )}
      </PaperSlip>
    </g>
  );
};
