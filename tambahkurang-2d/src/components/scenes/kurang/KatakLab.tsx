import React, { useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { Sticker } from '../../kit/sticker';
import { PaperSlip, TAPES, Washi } from '../../kit/paper';
import { setFrogStart, useKurang } from '../../../store/kurangStore';
import { countBackWords, hopArc, hopPoint, reverseParts, subParts } from '../../../math/kurang';
import { MAX, addSpoken, numberWord, subSpoken } from '../../../math/hitung';
import { SentenceSvg, WARNA, usePointerWorld } from './common';

/* ============================================================================
 * 3B Katak Lompat Mundur (counting back). A pond on blue paper with river
 * stones 0–10. The frog (facing left) starts on a stone and hops LEFT once
 * per "−1", drawing dashed arcs labelled −1 and counting back aloud. Tap a
 * stone or drag the frog to choose where it starts. Kebalikan hops it back
 * to the right ("+1" arcs under the stones): 5 + 3 = 8.
 * ========================================================================== */

const X0 = 122;
const GAP = 136;
const STONE_Y = 392;
const FROG_DY = 92;
const FROG = 142;
const sx = (i: number) => X0 + i * GAP;
const HOP_T = 0.5;
const PAUSE = 0.14;

interface Anim {
  pos: number;
  hop: { from: number; to: number; t: number } | null;
  wait: number;
  run: number;
}

type Drag = { x: number; y: number; x0: number; y0: number; moved: boolean; pid: number; stone: number };

export const KatakLab: React.FC = () => {
  const start = useKurang((s) => s.frogStart);
  const hops = useKurang((s) => s.hops);
  const balik = useKurang((s) => s.balikB);
  const runId = useKurang((s) => s.runId);
  const runFrom = useKurang((s) => s.runFrom);
  const tema = useKurang((s) => s.tema);
  const end = start - hops;
  const target = balik ? start : end;
  const toWorld = usePointerWorld();
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  dragRef.current = drag;

  const a = useRef<Anim>({ pos: target, hop: null, wait: 0, run: runId });
  if (a.current.run !== runId) {
    a.current.run = runId;
    if (runFrom !== null) {
      a.current.pos = runFrom;
      a.current.hop = null;
    }
  }
  const [, setTick] = useState(0);
  const busy = a.current.hop !== null || a.current.pos !== target;
  useFrame((dt) => {
    const s = a.current;
    if (s.hop) {
      s.hop.t = Math.min(1, s.hop.t + dt / HOP_T);
      if (s.hop.t >= 1) {
        s.pos = s.hop.to;
        s.hop = null;
        s.wait = PAUSE;
      }
    } else if (s.wait > 0) s.wait -= dt;
    else if (s.pos !== target) s.hop = { from: s.pos, to: s.pos + Math.sign(target - s.pos), t: 0 };
    setTick((t) => t + 1);
  }, busy);

  const s = a.current;
  // hops already finished on screen
  const doneBack = balik ? hops : Math.max(0, start - (s.hop ? Math.max(s.hop.from, s.hop.to) : s.pos));
  const doneFwd = balik ? Math.max(0, (s.hop ? Math.min(s.hop.from, s.hop.to) : s.pos) - end) : 0;

  /* ---------------- frog pose ---------------- */
  let fx = sx(s.pos);
  let fy = STONE_Y - FROG_DY;
  let jumping = false;
  let faceLeft = true;
  if (s.hop) {
    const p = hopPoint(sx(s.hop.from), sx(s.hop.to), STONE_Y - FROG_DY, 120, s.hop.t);
    fx = p.x;
    fy = p.y;
    jumping = true;
    faceLeft = s.hop.to < s.hop.from;
  } else if (balik) faceLeft = false;
  if (drag?.moved) {
    fx = drag.x;
    fy = drag.y;
    jumping = true;
  }

  /* ---------------- pointer: tap a stone / drag the frog ---------------- */
  const nearest = (x: number) => Math.max(0, Math.min(MAX, Math.round((x - X0) / GAP)));
  const down = (i: number) => (e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const p = toWorld(e);
    setDrag({ x: p.x, y: p.y, x0: p.x, y0: p.y, moved: false, pid: e.pointerId, stone: i });
  };
  const move = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    const p = toWorld(e);
    // only the frog's own stone starts a drag
    const moved = d.moved || (d.stone === Math.round(s.pos) && Math.hypot(p.x - d.x0, p.y - d.y0) > 16);
    setDrag({ ...d, x: p.x, y: p.y, moved });
  };
  const up = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    setDrag(null);
    setFrogStart(d.moved ? nearest(d.x) : d.stone);
  };

  const dropAt = drag?.moved ? nearest(drag.x) : null;

  return (
    <g>
      {/* ---------------- pond on blue paper ---------------- */}
      <defs>
        <linearGradient id="kolam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d4ecf7" />
          <stop offset="1" stopColor="#a9d6ec" />
        </linearGradient>
      </defs>
      <rect x={34} y={24} width={1532} height={590} rx={36} fill="url(#kolam)" filter="url(#card-shadow)" />
      {[0, 1, 2, 3, 4, 5].map((r) => (
        <path key={r} d={`M ${120 + ((r * 233) % 1200)} ${80 + r * 90} q 30 -12 60 0 t 60 0`} fill="none" stroke="#fff" strokeOpacity={0.55} strokeWidth={4} strokeLinecap="round" pointerEvents="none" />
      ))}
      <Washi cx={70} cy={40} w={110} rot={-38} color={TAPES.biru} seed={4} />
      <Washi cx={1530} cy={40} w={110} rot={38} color={TAPES.biru} seed={9} />
      <g pointerEvents="none" opacity={0.95}>
        <Sticker id="daun_teratai" cx={130} cy={560} size={116} rot={-12} />
        <Sticker id="daun_teratai" cx={1470} cy={562} size={104} rot={-6} />
        <Sticker id="daun_teratai" cx={1480} cy={110} size={96} rot={10} />
        <Sticker id="daun_teratai" cx={120} cy={110} size={84} rot={24} />
      </g>

      {/* ---------------- stones 0–10 ---------------- */}
      {Array.from({ length: MAX + 1 }, (_, i) => {
        const isStart = i === start;
        const isEnd = !balik && hops > 0 && i === end && !busy;
        const hot = dropAt === i;
        return (
          <g key={i} pointerEvents="none">
            {(isEnd || hot) && <ellipse cx={sx(i)} cy={STONE_Y + 4} rx={74} ry={50} fill="none" stroke={hot ? WARNA.awal : WARNA.sisa} strokeWidth={7} opacity={0.9} />}
            <Sticker id="batu_sungai" cx={sx(i)} cy={STONE_Y} size={126} />
            <text x={sx(i)} y={STONE_Y + 4} textAnchor="middle" dominantBaseline="central" fontSize={56} fontWeight={800} fill="#fff" stroke="#2b2a27" strokeWidth={9} strokeLinejoin="round" paintOrder="stroke" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {i}
            </text>
            {isStart && !balik && (
              <g>
                <rect x={sx(i) - 56} y={STONE_Y + 50} width={112} height={44} rx={10} fill="#fff" stroke="#222120" strokeOpacity={0.25} strokeWidth={2} />
                <text x={sx(i)} y={STONE_Y + 73} textAnchor="middle" dominantBaseline="central" fontSize={28} fontWeight={700} fill={WARNA.awal} style={{ fontFamily: 'var(--font-hand)' }}>
                  mulai
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* ---------------- arcs: −1 above (back), +1 below (kebalikan) ---------------- */}
      <g pointerEvents="none">
        {Array.from({ length: doneBack }, (_, j) => {
          const from = start - j;
          const x0 = sx(from) - 10;
          const x1 = sx(from - 1) + 10;
          const y = STONE_Y - 46;
          return (
            <g key={`b${j}`} opacity={balik ? 0.35 : 1}>
              <path d={hopArc(x0, x1, y, 96)} fill="none" stroke={WARNA.ambil} strokeWidth={6} strokeDasharray="14 10" strokeLinecap="round" />
              <path d={`M ${x1 - 2} ${y + 2} l -6 -26 M ${x1 - 2} ${y + 2} l 24 -12`} stroke={WARNA.ambil} strokeWidth={6} strokeLinecap="round" fill="none" />
              <rect x={(x0 + x1) / 2 - 36} y={y - 128} width={72} height={46} rx={12} fill="#fff" stroke={WARNA.ambil} strokeWidth={3} />
              <text x={(x0 + x1) / 2} y={y - 104} textAnchor="middle" dominantBaseline="central" fontSize={32} fontWeight={800} fill={WARNA.ambil}>
                −1
              </text>
            </g>
          );
        })}
        {Array.from({ length: doneFwd }, (_, j) => {
          const from = end + j;
          const x0 = sx(from) + 10;
          const x1 = sx(from + 1) - 10;
          const y = STONE_Y + 40;
          return (
            <g key={`f${j}`}>
              <path d={hopArc(x0, x1, y, -70)} fill="none" stroke={WARNA.ambil} strokeWidth={6} strokeDasharray="14 10" strokeLinecap="round" />
              <path d={`M ${x1 + 2} ${y - 2} l 6 26 M ${x1 + 2} ${y - 2} l -24 12`} stroke={WARNA.ambil} strokeWidth={6} strokeLinecap="round" fill="none" />
              <rect x={(x0 + x1) / 2 - 36} y={y + 72} width={72} height={46} rx={12} fill="#fff" stroke={WARNA.ambil} strokeWidth={3} />
              <text x={(x0 + x1) / 2} y={y + 96} textAnchor="middle" dominantBaseline="central" fontSize={32} fontWeight={800} fill={WARNA.ambil}>
                +1
              </text>
            </g>
          );
        })}
      </g>

      {/* ---------------- frog ---------------- */}
      <g pointerEvents="none" style={{ filter: drag?.moved ? 'drop-shadow(0 14px 10px rgba(20,40,30,0.3))' : undefined }}>
        <Sticker id={jumping ? 'katak_lompat' : 'katak_diam'} cx={fx} cy={fy} size={FROG} flip={faceLeft} shadow={!jumping} />
      </g>

      {/* ---------------- hit zones: a tall column per stone (≥ 64 px) ---------------- */}
      {Array.from({ length: MAX + 1 }, (_, i) => (
        <rect
          key={`h${i}`}
          x={sx(i) - GAP / 2}
          y={STONE_Y - 200}
          width={GAP}
          height={290}
          fill="transparent"
          style={{ cursor: i === Math.round(s.pos) ? 'grab' : 'pointer' }}
          onPointerDown={down(i)}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => setDrag(null)}
        />
      ))}

      {/* ---------------- sentence ---------------- */}
      <PaperSlip x={150} y={650} w={1300} h={234} tape={TAPES.merah} seed={12} tilt={0.3}>
        {balik ? (
          <>
            <SentenceSvg parts={subParts(start, hops)} cx={470} y={722} size={92} tema={tema} labels={{ 0: 'mulai', 2: 'mundur', 4: 'sampai' }} spoken={subSpoken(start, hops)} dim />
            <text x={800} y={724} textAnchor="middle" dominantBaseline="central" fontSize={66} fontWeight={800} fill={WARNA.op}>
              ⇄
            </text>
            <SentenceSvg parts={reverseParts(start, hops)} cx={1130} y={722} size={92} tema={tema} labels={{ 0: 'mulai', 2: 'maju', 4: 'sampai' }} spoken={addSpoken(end, hops)} />
          </>
        ) : (
          <SentenceSvg parts={subParts(start, hops)} cx={800} y={720} size={108} tema={tema} labels={{ 0: 'mulai', 2: 'mundur', 4: 'sampai' }} spoken={subSpoken(start, hops)} />
        )}
        <text x={800} y={848} textAnchor="middle" dominantBaseline="central" fontSize={36} fontWeight={700} fill="#45433f" style={{ fontFamily: 'var(--font-hand)' }}>
          {balik ? `${numberWord(end)}… ${Array.from({ length: hops }, (_, i) => numberWord(end + i + 1)).join(', ')}` : countBackWords(start, hops)}
        </text>
      </PaperSlip>
    </g>
  );
};
