import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Scissors } from 'lucide-react';
import { Stage, useFrame, useStage } from '../../canvas/Stage';
import { MEJA_BG } from '../../kit/Meja';
import { FlatDefs, INK } from '../../kit/flat';
import { HandTitle, PaperSlip, TAPES } from '../../kit/paper';
import { CUT_SHAPE, CUT_SHAPES, chordIn, classify, cutPieces, cutSentence, joinSentence, len, pointInPoly, polyCentroid, polyName, segDist, sub, type CutShapeId } from '../../../math/susun';
import type { Pt } from '../../../math/shapes';
import { sayText } from '../../../math/speech';
import { getSusun, setSusun, useSusun } from '../../../store/susunStore';
import { PaperPoly, polyPath } from './paper';

/* ============================================================================
 * Sub-Lab 3B Meja Gunting Ajaib (decomposition). The whole shape lies on a
 * cutting mat; validated cut lines are dashed between pins. Tap a line (or
 * drag the scissors along it): the scissors run along the line, the pieces
 * slide apart a little and get name tags. "Satukan Lagi" slides them back.
 * ========================================================================== */

export const WORLD3B = { w: 1400, h: 950 };
const MAT = { x: 40, y: 92, w: 940, h: 816 };
const AREA = { cx: MAT.x + MAT.w / 2, cy: MAT.y + 388, w: 720, h: 480 };
const PICK = { x: 1010, y: 92, w: 360, h: 816 };
const PARK: Pt = [MAT.x + MAT.w - 74, MAT.y + 78];
const GAP = 22; // slide per cut line

function fit(id: CutShapeId) {
  const s = CUT_SHAPE[id];
  const xs = s.pts.map((p) => p[0]);
  const ys = s.pts.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs);
  const h = Math.max(...ys) - Math.min(...ys);
  const C = Math.min(110, AREA.w / w, AREA.h / h);
  const ox = AREA.cx - (Math.min(...xs) + w / 2) * C;
  const oy = AREA.cy - (Math.min(...ys) + h / 2) * C;
  return { C, tw: (p: Pt): Pt => [ox + p[0] * C, oy + p[1] * C] };
}

const keyOf = (pts: Pt[]) => pts.map((p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`).sort().join('|');

const ScissorsBadge: React.FC<{ at: Pt; angle?: number; active?: boolean }> = ({ at, angle = 0, active }) => (
  <g transform={`translate(${at[0]} ${at[1]})`} pointerEvents="none">
    <circle r={48} fill="#fff" stroke={active ? '#16a34a' : '#cbd5e1'} strokeWidth={active ? 5 : 3} filter="url(#soft-shadow)" />
    <g transform={`rotate(${angle})`}>
      <Scissors x={-30} y={-30} width={60} height={60} color="#dc2626" strokeWidth={2.4} />
    </g>
  </g>
);

const Picker: React.FC<{ shape: CutShapeId }> = ({ shape }) => (
  <g pointerEvents="none">
    <PaperSlip x={PICK.x} y={PICK.y} w={PICK.w} h={PICK.h} tape={TAPES.hijau} seed={5} tilt={0.5}>
      <HandTitle x={PICK.x + 26} y={PICK.y + 52} text="Pilih Bangun" size={34} color="#86efac" />
      {CUT_SHAPES.map((s, i) => {
        const y = PICK.y + 96 + i * 140;
        const on = s.id === shape;
        const xs = s.pts.map((p) => p[0]);
        const ys = s.pts.map((p) => p[1]);
        const w = Math.max(...xs) - Math.min(...xs);
        const h = Math.max(...ys) - Math.min(...ys);
        const k = Math.min(100 / w, 96 / h);
        const pts = s.pts.map((p) => [PICK.x + 80 + (p[0] - Math.min(...xs) - w / 2) * k, y + 64 + (p[1] - Math.min(...ys) - h / 2) * k] as Pt);
        return (
          <g key={s.id}>
            <rect x={PICK.x + 14} y={y} width={PICK.w - 28} height={128} rx={18} fill={on ? '#dcfce7' : '#f8fafc'} stroke={on ? '#16a34a' : '#e2e8f0'} strokeWidth={on ? 4 : 2} />
            <PaperPoly pts={pts} color={s.color} lift={0.4} edge={6} />
            <text x={PICK.x + 150} y={y + 66} dominantBaseline="middle" fontSize={s.name.length > 10 ? 25 : 28} fontWeight={800} fill="#1e293b">
              {s.name}
            </text>
          </g>
        );
      })}
    </PaperSlip>
  </g>
);

interface CutAnim {
  line: string;
  t: number;
}

const Mat: React.FC = () => {
  const map = useStage();
  const shape = useSusun((s) => s.shape);
  const cuts = useSusun((s) => s.cuts);
  const queue = useSusun((s) => s.queue);
  const recipe = useSusun((s) => s.recipe);
  const joinReq = useSusun((s) => s.joinReq);
  const def = CUT_SHAPE[shape];
  const { tw } = useMemo(() => fit(shape), [shape]);
  const pieces = useMemo(() => cutPieces(shape, cuts), [shape, cuts]);
  const whole = useMemo(() => def.pts.map(tw), [def, tw]);

  /* ---------- sliding offsets (spring towards the target) ---------- */
  const offs = useRef(new Map<string, Pt>());
  const [joining, setJoining] = useState(false);
  const [anim, setAnim] = useState<CutAnim | null>(null);
  const [, setTick] = useState(0);
  const prevPieces = useRef<Pt[][]>(pieces);
  const worldPieces = useMemo(() => pieces.map((p) => p.map(tw)), [pieces, tw]);
  const targets = useMemo(
    () =>
      worldPieces.map((p) => {
        if (pieces.length < 2 || joining) return [0, 0] as Pt;
        // slide away from every cut line the piece lies next to
        const c = polyCentroid(p);
        const o: Pt = [0, 0];
        for (const id of cuts) {
          const l = def.lines.find((x) => x.id === id);
          if (!l) continue;
          const a = tw(l.a);
          const d = sub(tw(l.b), a);
          const L = len(d) || 1;
          let n: Pt = [-d[1] / L, d[0] / L];
          if (n[0] * (c[0] - a[0]) + n[1] * (c[1] - a[1]) < 0) n = [-n[0], -n[1]];
          o[0] += n[0] * GAP;
          o[1] += n[1] * GAP;
        }
        return o;
      }),
    [worldPieces, pieces.length, joining, cuts, def, tw],
  );
  // new pieces start where their parent was
  useEffect(() => {
    const old = prevPieces.current.map((p) => p.map(tw));
    const next = new Map<string, Pt>();
    worldPieces.forEach((p) => {
      const k = keyOf(p);
      const have = offs.current.get(k);
      if (have) next.set(k, have);
      else {
        const c = polyCentroid(p);
        const parent = old.find((q) => pointInPoly(c, q));
        next.set(k, parent ? (offs.current.get(keyOf(parent)) ?? [0, 0]) : [0, 0]);
      }
    });
    offs.current = next;
    prevPieces.current = pieces;
  }, [worldPieces, pieces, tw]);
  useEffect(() => {
    offs.current = new Map();
    prevPieces.current = cutPieces(shape, getSusun().cuts);
    setJoining(false);
    setAnim(null);
  }, [shape]);

  /* ---------- join request ---------- */
  const lastJoin = useRef(joinReq);
  useEffect(() => {
    if (joinReq === lastJoin.current) return;
    lastJoin.current = joinReq;
    if (getSusun().cuts.length) setJoining(true);
  }, [joinReq]);

  /* ---------- scissors animation ---------- */
  useEffect(() => {
    if (!anim && queue.length && !joining) {
      const id = queue[0];
      if (getSusun().cuts.includes(id)) setSusun((s) => ({ queue: s.queue.slice(1) }));
      else setAnim({ line: id, t: 0 });
    }
  }, [anim, queue, joining]);

  const [drag, setDrag] = useState<{ at: Pt; spans: Record<string, [number, number]> } | null>(null);

  useFrame((dt) => {
    let changed = false;
    // springs
    worldPieces.forEach((p, i) => {
      const k = keyOf(p);
      const o = offs.current.get(k) ?? [0, 0];
      const t = targets[i];
      const nx = o[0] + (t[0] - o[0]) * Math.min(1, dt * 7);
      const ny = o[1] + (t[1] - o[1]) * Math.min(1, dt * 7);
      if (Math.abs(nx - o[0]) + Math.abs(ny - o[1]) > 0.02) changed = true;
      offs.current.set(k, [nx, ny]);
    });
    if (joining && !changed) {
      const s = getSusun();
      const j = joinSentence(s.shape, s.cuts);
      setSusun({ cuts: [], queue: [], joined: j.text });
      setJoining(false);
      sayText(j.speech);
    }
    if (anim) {
      const t = anim.t + dt / 0.9;
      if (t >= 1) {
        const s = getSusun();
        const cutsNext = [...s.cuts, anim.line];
        const rest = s.queue.slice(1);
        setSusun({ cuts: cutsNext, queue: rest });
        setAnim(null);
        if (!rest.length) sayText(cutSentence(s.shape, cutsNext).speech);
      } else setAnim({ line: anim.line, t });
      changed = true;
    }
    if (changed) setTick((x) => x + 1);
  });

  const offOf = (p: Pt[]) => offs.current.get(keyOf(p)) ?? [0, 0];
  const uncut = def.lines.filter((l) => !cuts.includes(l.id));
  const recipeLines = recipe ? (def.recipes.find((r) => r.id === recipe)?.lines ?? []) : [];

  /** pointer → world */
  const toW = (e: React.PointerEvent): Pt => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const r = svg.getBoundingClientRect();
    return map.toWorld(e.clientX - r.left, e.clientY - r.top);
  };
  const busy = !!anim || joining || queue.length > 0;

  const cutLine = (id: string) => {
    if (busy) return;
    setSusun((s) => ({ queue: [...s.queue, id], joined: null }));
  };

  /* ---------- scissors drag ---------- */
  const onScissorsDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (busy) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDrag({ at: toW(e), spans: {} });
  };
  const onScissorsMove = (e: React.PointerEvent) => {
    if (!drag) return;
    const w = toW(e);
    const spans = { ...drag.spans };
    for (const l of uncut) {
      const r = segDist(w, tw(l.a), tw(l.b));
      if (r.d < 46) {
        const s = spans[l.id] ?? [r.t, r.t];
        spans[l.id] = [Math.min(s[0], r.t), Math.max(s[1], r.t)];
      }
    }
    setDrag({ at: w, spans });
  };
  const onScissorsUp = () => {
    if (!drag) return;
    const best = Object.entries(drag.spans).sort((a, b) => b[1][1] - b[1][0] - (a[1][1] - a[1][0]))[0];
    const moved = len(sub(drag.at, PARK)) > 30;
    setDrag(null);
    if (best && best[1][1] - best[1][0] > 0.5) cutLine(best[0]);
    else if (!moved) guntingNext();
    else sayText('Geser gunting di sepanjang garis putus-putus.');
  };

  // the line nearest to the dragged scissors (preview)
  const near = drag ? Object.entries(drag.spans).sort((a, b) => b[1][1] - b[1][0] - (a[1][1] - a[1][0]))[0]?.[0] : undefined;
  const animLine = anim ? def.lines.find((l) => l.id === anim.line) : undefined;
  const scissorsAt: Pt = drag ? drag.at : animLine ? lerp(tw(animLine.a), tw(animLine.b), ease(anim!.t)) : PARK;
  const scissorsAngle = animLine ? (Math.atan2(tw(animLine.b)[1] - tw(animLine.a)[1], tw(animLine.b)[0] - tw(animLine.a)[0]) * 180) / Math.PI - 45 : -45;

  const tags = cuts.length && !joining;
  const font = 26;

  return (
    <g>
      {/* whole-shape silhouette stays faintly visible under the pieces */}
      <path d={polyPath(whole)} fill="#fff" fillOpacity={0.35} stroke="#fff" strokeOpacity={0.7} strokeWidth={4} strokeDasharray="6 8" pointerEvents="none" />
      {worldPieces.map((p, i) => {
        const o = offOf(p);
        return (
          <g key={keyOf(p)} transform={`translate(${o[0]} ${o[1]})`} onPointerDown={(e) => e.stopPropagation()} onClick={() => !busy && sayText(cuts.length ? polyName(classify(pieces[i])) : def.name)} style={{ cursor: 'pointer' }}>
            <PaperPoly pts={p} color={def.color} lift={cuts.length ? 0.9 : 0.6} />
          </g>
        );
      })}
      {/* dashed cut lines with pins, clipped to every piece so they move with it */}
      {uncut.map((l) => {
        const hot = recipeLines.includes(l.id) || near === l.id;
        const isAnim = anim?.line === l.id;
        const quiet = cuts.length > 0 && !hot && !isAnim;
        return (
          <g key={l.id} opacity={quiet ? 0.5 : 1} onPointerDown={(e) => e.stopPropagation()} onClick={() => cutLine(l.id)} style={{ cursor: busy ? 'default' : 'pointer' }}>
            {worldPieces.map((p) => {
              const ch = chordIn(p, tw(l.a), tw(l.b));
              if (!ch) return null;
              const o = offOf(p);
              const A: Pt = [ch[0][0] + o[0], ch[0][1] + o[1]];
              const B: Pt = [ch[1][0] + o[0], ch[1][1] + o[1]];
              const cutTo = isAnim ? progressOn(A, B, tw(l.a), tw(l.b), ease(anim!.t)) : null;
              return (
                <g key={keyOf(p)}>
                  <line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke="transparent" strokeWidth={56} />
                  <line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke="#fff" strokeOpacity={0.75} strokeWidth={10} strokeLinecap="round" pointerEvents="none" />
                  <line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke={hot ? '#d97706' : INK} strokeWidth={hot ? 6 : 4} strokeDasharray="14 10" strokeLinecap="round" pointerEvents="none" />
                  {cutTo && <line x1={A[0]} y1={A[1]} x2={cutTo[0]} y2={cutTo[1]} stroke="#dc2626" strokeWidth={6} strokeLinecap="round" pointerEvents="none" />}
                  {[A, B].map((q, j) => (
                    <circle key={j} cx={q[0]} cy={q[1]} r={quiet ? 8 : 11} fill="#fff" stroke={INK} strokeWidth={3.5} pointerEvents="none" />
                  ))}
                </g>
              );
            })}
          </g>
        );
      })}
      {/* name tags */}
      {tags
        ? worldPieces.map((p, i) => {
            const o = offOf(p);
            const c = polyCentroid(p);
            const name = polyName(classify(pieces[i]));
            const lines = name.length > 10 && name.includes(' ') ? [name.slice(0, name.indexOf(' ')), name.slice(name.indexOf(' ') + 1)] : [name];
            const w = Math.max(...lines.map((l) => l.length)) * font * 0.56 + 22;
            const h = lines.length * (font + 4) + 14;
            return (
              <g key={keyOf(p)} transform={`translate(${c[0] + o[0]} ${c[1] + o[1]})`} pointerEvents="none">
                <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill="#fff" stroke={INK} strokeOpacity={0.2} strokeWidth={2} filter="url(#soft-shadow)" />
                {lines.map((l, j) => (
                  <text key={j} y={(j - (lines.length - 1) / 2) * (font + 4) + 1} textAnchor="middle" dominantBaseline="middle" fontSize={font} fontWeight={800} fill="#1e293b">
                    {l}
                  </text>
                ))}
              </g>
            );
          })
        : null}
      {/* scissors: drag along a line, or tap to cut the next line */}
      <ScissorsBadge at={scissorsAt} angle={scissorsAngle} active={!!drag || !!anim} />
      <circle cx={scissorsAt[0]} cy={scissorsAt[1]} r={56} fill="transparent" style={{ touchAction: 'none', cursor: 'grab' }} onPointerDown={onScissorsDown} onPointerMove={onScissorsMove} onPointerUp={onScissorsUp} onPointerCancel={onScissorsUp} />
    </g>
  );
};

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
/** Where the scissors are, projected onto one clipped piece of the line (or null when not reached yet). */
function progressOn(A: Pt, B: Pt, la: Pt, lb: Pt, t: number): Pt | null {
  const d = sub(lb, la);
  const L2 = d[0] * d[0] + d[1] * d[1] || 1;
  const ta = ((A[0] - la[0]) * d[0] + (A[1] - la[1]) * d[1]) / L2;
  const tb = ((B[0] - la[0]) * d[0] + (B[1] - la[1]) * d[1]) / L2;
  const lo = Math.min(ta, tb);
  const hi = Math.max(ta, tb);
  if (t <= lo) return null;
  const u = Math.min(1, (t - lo) / (hi - lo || 1));
  const [s, e] = ta <= tb ? [A, B] : [B, A];
  return lerp(s, e, u);
}

/** Cut the next line: of the chosen way to cut, or of the first way. */
export function guntingNext() {
  const s = getSusun();
  if (s.queue.length) return;
  const def = CUT_SHAPE[s.shape];
  const r = def.recipes.find((x) => x.id === s.recipe) ?? def.recipes.find((x) => x.lines.some((l) => !s.cuts.includes(l))) ?? def.recipes[0];
  const todo = r.lines.filter((l) => !s.cuts.includes(l));
  if (!todo.length) {
    const other = def.lines.find((l) => !s.cuts.includes(l.id));
    if (other) setSusun({ queue: [other.id], joined: null });
    else sayText('Semua garis sudah digunting. Tekan Satukan Lagi.');
    return;
  }
  setSusun({ queue: todo, recipe: r.id, joined: null });
}

export function pickShape(id: CutShapeId) {
  setSusun({ shape: id, cuts: [], queue: [], recipe: null, joined: null });
  sayText(`${CUT_SHAPE[id].name}. Ketuk garis putus-putus untuk menggunting.`);
}

const Sentence: React.FC = () => {
  const shape = useSusun((s) => s.shape);
  const cuts = useSusun((s) => s.cuts);
  const queue = useSusun((s) => s.queue);
  const joined = useSusun((s) => s.joined);
  const text = queue.length ? 'Kres… kres… gunting bekerja!' : !cuts.length && joined ? joined : cutSentence(shape, cuts).text;
  const y = MAT.y + MAT.h - 118;
  const size = text.length > 52 ? 26 : text.length > 40 ? 30 : 34;
  return (
    <g pointerEvents="none">
      <PaperSlip x={MAT.x + 34} y={y} w={MAT.w - 68} h={86} kind="lined" tape={TAPES.kuning} seed={9} tilt={-0.4}>
        <text x={MAT.x + MAT.w / 2} y={y + 46} textAnchor="middle" dominantBaseline="middle" fontSize={size} fontWeight={700} fill="#1e293b" style={{ fontFamily: 'var(--font-hand)' }}>
          {text}
        </text>
      </PaperSlip>
    </g>
  );
};

/** Green cutting mat with a fine grid (a board, drawn procedurally). */
const CuttingMat: React.FC = () => {
  const lines: string[] = [];
  for (let x = MAT.x + 30; x < MAT.x + MAT.w - 10; x += 40) lines.push(`M ${x} ${MAT.y + 14} V ${MAT.y + MAT.h - 14}`);
  for (let y = MAT.y + 30; y < MAT.y + MAT.h - 10; y += 40) lines.push(`M ${MAT.x + 14} ${y} H ${MAT.x + MAT.w - 14}`);
  return (
    <g pointerEvents="none">
      <rect x={MAT.x} y={MAT.y} width={MAT.w} height={MAT.h} rx={22} fill="#2f8f5b" filter="url(#card-shadow)" />
      <rect x={MAT.x + 8} y={MAT.y + 8} width={MAT.w - 16} height={MAT.h - 16} rx={16} fill="#38a169" />
      <path d={lines.join(' ')} stroke="#e8fff1" strokeOpacity={0.22} strokeWidth={1.5} />
      <rect x={MAT.x + 8} y={MAT.y + 8} width={MAT.w - 16} height={MAT.h - 16} rx={16} fill="none" stroke="#e8fff1" strokeOpacity={0.4} strokeWidth={2} />
    </g>
  );
};

export const GuntingAjaib: React.FC = () => {
  const shape = useSusun((s) => s.shape);
  const onPickerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
  };
  return (
    <Stage world={WORLD3B} bg={MEJA_BG()}>
      <FlatDefs />
      <CuttingMat />
      <PaperSlip x={MAT.x + 24} y={MAT.y + 22} w={330} h={64} tape={TAPES.merah} seed={4} tilt={-1.2}>
        <HandTitle x={MAT.x + 46} y={MAT.y + 56} text="Meja Gunting Ajaib" size={34} color="#fde047" />
      </PaperSlip>
      <Picker shape={shape} />
      {/* tap zones of the picker */}
      {CUT_SHAPES.map((s, i) => (
        <rect key={s.id} x={PICK.x + 14} y={PICK.y + 96 + i * 140} width={PICK.w - 28} height={128} fill="transparent" style={{ cursor: 'pointer' }} onPointerDown={onPickerDown} onClick={() => pickShape(s.id)} />
      ))}
      <Sentence />
      <Mat />
    </Stage>
  );
};

