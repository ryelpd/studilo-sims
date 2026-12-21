import React, { useRef, useState } from 'react';
import { Stage, useFrame, useWorldDrag } from '../../canvas/Stage';
import { MEJA_BG } from '../../kit/Meja';
import { Badge, FlatCutout, FlatDefs, HILITE, INK } from '../../kit/flat';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { Sticker } from '../../kit/sticker';
import { FLAT, INSPECT_FLATS, centroid, cornerArc, flatSentence, toPath, type FlatId, type Pt } from '../../../math/shapes';
import { easeInOut, normDeg, posePoints, poseNote } from '../../../math/ciri';
import { ciriStore, placeFlat, tapFlatPart, useCiri } from '../../../store/ciriStore';
import { sayText } from '../../../math/speech';

/* ============================================================================
 * Sub-Lab 1A "Inspektor Bangun Datar": a shelf slip of paper cut-outs on the
 * left (tap or drag one onto the sheet), the big grid-paper "Meja Inspeksi"
 * in the middle where sides and corners light up one by one with number
 * badges, a feature slip with big numbers and a real-thing slip on the right.
 * World 1600 × 1000 on the oak table.
 * ========================================================================== */

const WORLD = { w: 1600, h: 1000 };
const SHELF = { x: 28, y: 64, w: 360, h: 880 };
const MEJA = { x: 424, y: 40, w: 730, h: 920 };
const CARD = { x: 1192, y: 64, w: 380, h: 520 };
const REAL = { x: 1192, y: 624, w: 380, h: 320 };
const CX = MEJA.x + MEJA.w / 2;
const CY = 492;
const S = 200;
const TITLE_HL = '#7dd3fc';

const cellOf = (i: number) => ({ cx: SHELF.x + 95 + (i % 2) * 172, cy: SHELF.y + 222 + Math.floor(i / 2) * 236 });
const inMeja = (x: number, y: number) => x > MEJA.x && x < MEJA.x + MEJA.w && y > MEJA.y && y < MEJA.y + MEJA.h;

/* ---------------------------------------------------------------- shelf */

const ShelfItem: React.FC<{ id: FlatId; i: number; onDrag: (d: { id: FlatId; x: number; y: number } | null) => void }> = ({ id, i, onDrag }) => {
  const onMeja = useCiri((s) => s.flat === id);
  const { cx, cy } = cellOf(i);
  const start = useRef<{ x: number; y: number } | null>(null);
  const last = useRef<{ x: number; y: number }>({ x: cx, y: cy });
  const moved = useRef(false);
  const drag = useWorldDrag(
    (p) => {
      if (!start.current) {
        start.current = p;
        moved.current = false;
      }
      last.current = p;
      if (Math.hypot(p.x - start.current.x, p.y - start.current.y) > 18) moved.current = true;
      if (moved.current) onDrag({ id, x: p.x, y: p.y });
    },
    () => {
      const p = last.current;
      const wasMoved = moved.current;
      start.current = null;
      onDrag(null);
      if (!wasMoved || inMeja(p.x, p.y)) placeFlat(id);
    },
  );
  const name = FLAT[id].name;
  const lines = name.length > 10 ? name.split(' ') : [name];
  const s = id === 'persegi_panjang' ? 58 : 62;
  return (
    <g style={{ cursor: 'grab' }} {...drag.handlers}>
      <rect x={cx - 84} y={cy - 104} width={168} height={224} rx={16} fill={onMeja ? 'rgba(2,132,199,0.08)' : 'transparent'} stroke={onMeja ? '#0284c7' : 'transparent'} strokeDasharray="10 8" strokeWidth={3} />
      <FlatCutout id={id} cx={cx} cy={cy - 18} s={s} opacity={onMeja ? 0.35 : 1} />
      {lines.map((l, k) => (
        <text key={k} x={cx} y={cy + 70 + k * 27 - (lines.length - 1) * 8} textAnchor="middle" dominantBaseline="middle" fontSize={25} fontWeight={800} fill={onMeja ? '#0284c7' : INK} pointerEvents="none">
          {l}
        </text>
      ))}
    </g>
  );
};

/* ---------------------------------------------------------------- the inspected shape */

const circlePath = (cx: number, cy: number, r: number) => `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;

/** Outward point from the shape centre (for badges). */
function outward(p: Pt, c: Pt, by: number): Pt {
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  const l = Math.hypot(dx, dy) || 1;
  return [p[0] + (dx / l) * by, p[1] + (dy / l) * by];
}

const Inspected: React.FC<{ id: FlatId }> = ({ id }) => {
  const rot = useCiri((s) => s.rot);
  const flipped = useCiri((s) => s.flipped);
  const count = useCiri((s) => s.count);
  const lit = useCiri((s) => s.lit);
  // animated pose
  const pose = useRef({ rot, k: flipped ? -1 : 1, from: rot, fromK: flipped ? -1 : 1, t: 1, toRot: rot, toK: flipped ? -1 : 1 });
  const [, setTick] = useState(0);
  const [blink, setBlink] = useState(0);
  const p = pose.current;
  const wantK = flipped ? -1 : 1;
  if (p.toRot !== rot || p.toK !== wantK) {
    p.from = p.rot;
    p.fromK = p.k;
    p.toRot = rot;
    p.toK = wantK;
    p.t = 0;
  }
  // a fresh shape jumps straight to its pose
  const shapeRef = useRef(id);
  if (shapeRef.current !== id) {
    shapeRef.current = id;
    p.rot = p.from = p.toRot = rot;
    p.k = p.fromK = p.toK = wantK;
    p.t = 1;
  }
  const counting = !!count && !count.done;
  useFrame((dt, t) => {
    if (p.t < 1) {
      p.t = Math.min(1, p.t + dt / 0.9);
      const e = easeInOut(p.t);
      p.rot = p.from + (p.toRot - p.from) * e;
      p.k = p.fromK + (p.toK - p.fromK) * e;
      setTick((n) => n + 1);
    }
    if (counting || lit) setBlink(t);
  });

  const pts = id === 'lingkaran' ? [] : posePoints(id, CX, CY, S, p.rot, p.k);
  const c: Pt = pts.length ? centroid(pts) : [CX, CY];
  const d = id === 'lingkaran' ? circlePath(CX, CY, S) : toPath(pts);
  const color = FLAT[id].color;
  const edgy = Math.abs(p.k) > 0.35; // hide marks while the card is edge-on
  const pulse = 0.55 + 0.45 * Math.abs(Math.sin(blink * 5));
  const sides = id === 'lingkaran' ? 1 : pts.length;
  const sideLit = (i: number) => {
    if (count?.kind === 'sisi' && i < count.upto) return { n: i + 1, current: !count.done && i === count.upto - 1 };
    if (lit?.kind === 'sisi' && lit.i === i) return { n: null, current: true };
    return null;
  };
  const cornerLit = (i: number) => {
    if (count?.kind === 'sudut' && i < count.upto) return { n: i + 1, current: !count.done && i === count.upto - 1 };
    if (lit?.kind === 'sudut' && lit.i === i) return { n: null, current: true };
    return null;
  };

  return (
    <g>
      {/* paper cut-out */}
      <g onClick={() => sayText(flatSentence(id))} style={{ cursor: 'pointer' }}>
        <path d={d} fill="#3b2a14" opacity={0.2} transform={`translate(${S * 0.04} ${S * 0.07})`} style={{ filter: 'blur(7px)' }} pointerEvents="none" />
        <path d={d} fill="#fff" stroke="#fff" strokeWidth={26} strokeLinejoin="round" />
        <path d={d} fill={color} stroke={INK} strokeOpacity={0.55} strokeWidth={4} strokeLinejoin="round" />
        <path d={d} fill="url(#paper-sheen)" opacity={0.35} pointerEvents="none" />
        {/* printed star: shows the turn */}
        <TurnMark id={id} rot={p.rot} k={p.k} />
      </g>

      {/* lit sides */}
      {edgy &&
        Array.from({ length: sides }, (_, i) => {
          const L = sideLit(i);
          if (!L) return null;
          const op = L.current ? pulse : 1;
          if (id === 'lingkaran') {
            return (
              <g key={`s${i}`} pointerEvents="none" opacity={op}>
                <circle cx={CX} cy={CY} r={S} fill="none" stroke={INK} strokeOpacity={0.75} strokeWidth={25} />
                <circle cx={CX} cy={CY} r={S} fill="none" stroke={HILITE} strokeWidth={17} />
                {L.n && <Badge x={CX} y={CY - S - 52} n={L.n} s={S} />}
                {L.n && <Pencil x={CX + 70} y={CY - S - 50} size={30} color="#b45309" weight={700}>sisi lengkung</Pencil>}
              </g>
            );
          }
          const a0 = pts[i];
          const b0 = pts[(i + 1) % pts.length];
          const m: Pt = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2];
          const bp = outward(m, c, 56);
          return (
            <g key={`s${i}`} pointerEvents="none" opacity={op}>
              <line x1={a0[0]} y1={a0[1]} x2={b0[0]} y2={b0[1]} stroke={INK} strokeOpacity={0.75} strokeWidth={L.current ? 30 : 24} strokeLinecap="round" />
              <line x1={a0[0]} y1={a0[1]} x2={b0[0]} y2={b0[1]} stroke={HILITE} strokeWidth={L.current ? 22 : 16} strokeLinecap="round" />
              {L.n && <Badge x={bp[0]} y={bp[1]} n={L.n} s={S} />}
            </g>
          );
        })}

      {/* lit corners */}
      {edgy &&
        pts.map((q, i) => {
          const L = cornerLit(i);
          if (!L) return null;
          const bp = outward(q, c, 64);
          return (
            <g key={`c${i}`} pointerEvents="none" opacity={L.current ? pulse : 1}>
              <path d={cornerArc(pts, i, 52)} fill="none" stroke="#e11d48" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
              <circle cx={q[0]} cy={q[1]} r={L.current ? 16 : 13} fill="#e11d48" stroke="#fff" strokeWidth={4} />
              {L.n && <Badge x={bp[0]} y={bp[1]} n={L.n} s={S} color="#e11d48" />}
            </g>
          );
        })}

      {/* tap zones: sides, then corners on top */}
      {id === 'lingkaran' ? (
        <circle cx={CX} cy={CY} r={S} fill="none" stroke="transparent" strokeWidth={96} style={{ cursor: 'pointer' }} onClick={() => tapFlatPart('sisi', 0)} />
      ) : (
        <>
          {pts.map((q, i) => {
            const b = pts[(i + 1) % pts.length];
            return <line key={`hs${i}`} x1={q[0]} y1={q[1]} x2={b[0]} y2={b[1]} stroke="transparent" strokeWidth={96} style={{ cursor: 'pointer' }} onClick={() => tapFlatPart('sisi', i)} />;
          })}
          {pts.map((q, i) => (
            <circle key={`hc${i}`} cx={q[0]} cy={q[1]} r={56} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => tapFlatPart('sudut', i)} />
          ))}
        </>
      )}
    </g>
  );
};

/** Small white star printed on the card so a turn (even of the circle) is visible. */
const TurnMark: React.FC<{ id: FlatId; rot: number; k: number }> = ({ id, rot, k }) => {
  const [lx, ly] = id === 'segitiga' ? [0, 0.18] : [0, -0.48];
  const a = (rot * Math.PI) / 180;
  const pts = Array.from({ length: 10 }, (_, i) => {
    const ang = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? 0.05 : 0.115;
    const x = lx + Math.cos(ang) * rr;
    const y = (ly + Math.sin(ang) * rr) * k;
    return `${CX + S * (x * Math.cos(a) - y * Math.sin(a))} ${CY + S * (x * Math.sin(a) + y * Math.cos(a))}`;
  });
  return <path d={`M ${pts.join(' L ')} Z`} fill="#fff" opacity={0.9} stroke="#fff" strokeWidth={3} strokeLinejoin="round" pointerEvents="none" />;
};

/* ---------------------------------------------------------------- feature slip */

const Glyph: React.FC<{ kind: 'lurus' | 'lengkung' | 'sudut' | 'titik'; x: number; y: number }> = ({ kind, x, y }) => {
  if (kind === 'lurus') return <line x1={x - 22} y1={y + 12} x2={x + 22} y2={y - 12} stroke={HILITE} strokeWidth={10} strokeLinecap="round" />;
  if (kind === 'lengkung') return <path d={`M ${x - 24} ${y + 10} Q ${x} ${y - 26} ${x + 24} ${y + 10}`} fill="none" stroke="#f59e0b" strokeWidth={10} strokeLinecap="round" />;
  if (kind === 'sudut')
    return (
      <g>
        <path d={`M ${x + 24} ${y + 16} L ${x - 20} ${y + 16} L ${x + 10} ${y - 22}`} fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        <path d={`M ${x + 2} ${y + 16} A 22 22 0 0 0 ${x - 7} ${y - 1}`} fill="none" stroke="#e11d48" strokeWidth={6} />
      </g>
    );
  return <circle cx={x} cy={y} r={12} fill="#e11d48" stroke="#fff" strokeWidth={4} />;
};

const FeatureSlip: React.FC<{ id: FlatId | null }> = ({ id }) => {
  const count = useCiri((s) => s.count);
  const f = id ? FLAT[id] : null;
  const rows: Array<{ g: 'lurus' | 'lengkung' | 'sudut' | 'titik'; label: string; n: number | string; on: boolean }> = [
    { g: 'lurus', label: 'Sisi lurus', n: f ? f.straight : '–', on: count?.kind === 'sisi' && !!f?.straight },
    { g: 'lengkung', label: 'Sisi lengkung', n: f ? f.curved : '–', on: count?.kind === 'sisi' && !!f?.curved },
    { g: 'sudut', label: 'Sudut', n: f ? f.corners : '–', on: count?.kind === 'sudut' },
    { g: 'titik', label: 'Titik sudut', n: f ? f.corners : '–', on: count?.kind === 'sudut' },
  ];
  const x = CARD.x;
  return (
    <PaperSlip x={x} y={CARD.y} w={CARD.w} h={CARD.h} kind="lined" tape={TAPES.biru} seed={7} tilt={1.2}>
      <HandTitle x={x + 34} y={CARD.y + 66} text={f ? f.name : 'Kartu Ciri'} size={40} color={TITLE_HL} />
      {rows.map((r, i) => {
        const y = CARD.y + 152 + i * 92;
        return (
          <g key={r.label}>
            {r.on && <rect x={x + 18} y={y - 40} width={CARD.w - 36} height={80} rx={14} fill="#fef08a" opacity={0.7} />}
            <Glyph kind={r.g} x={x + 58} y={y} />
            <text x={x + 98} y={y + 2} dominantBaseline="middle" fontSize={29} fontWeight={700} fill="#334155">
              {r.label}
            </text>
            <text x={x + CARD.w - 40} y={y + 4} textAnchor="end" dominantBaseline="middle" fontSize={60} fontWeight={900} fill={r.n === 0 ? '#94a3b8' : INK}>
              {r.n}
            </text>
          </g>
        );
      })}
    </PaperSlip>
  );
};

const RealSlip: React.FC<{ id: FlatId | null }> = ({ id }) => {
  const x = REAL.x;
  const y = REAL.y;
  if (id === 'lingkaran') {
    return (
      <PaperSlip x={x} y={y} w={REAL.w} h={REAL.h} tape={TAPES.merah} seed={11} tilt={-1.5}>
        <Pencil x={x + REAL.w / 2} y={y + 46} size={28} anchor="middle" weight={700}>
          Benda berbentuk lingkaran
        </Pencil>
        <Sticker id="jam_dinding" cx={x + 104} cy={y + 170} size={150} />
        <Sticker id="pizza" cx={x + 276} cy={y + 170} size={150} />
        <Pencil x={x + 104} y={y + 284} size={26} anchor="middle">jam dinding</Pencil>
        <Pencil x={x + 276} y={y + 284} size={26} anchor="middle">pizza</Pencil>
      </PaperSlip>
    );
  }
  return (
    <PaperSlip x={x} y={y} w={REAL.w} h={REAL.h} tape={TAPES.kuning} seed={12} tilt={-1.5}>
      <Sticker id="maskot" cx={x + 108} cy={y + 168} size={196} />
      <Pencil x={x + 214} y={y + 110} size={29} weight={700}>Ketuk</Pencil>
      <Pencil x={x + 214} y={y + 150} size={29} weight={700}>sisi atau</Pencil>
      <Pencil x={x + 214} y={y + 190} size={29} weight={700}>sudutnya!</Pencil>
      <Pencil x={x + 214} y={y + 246} size={24} color="#0284c7">atau tekan</Pencil>
      <Pencil x={x + 214} y={y + 276} size={24} color="#0284c7">tombol Hitung</Pencil>
    </PaperSlip>
  );
};

/* ---------------------------------------------------------------- stage */

export const DatarStage: React.FC = () => {
  const flat = useCiri((s) => s.flat);
  const rot = useCiri((s) => s.rot);
  const flipped = useCiri((s) => s.flipped);
  const [drag, setDrag] = useState<{ id: FlatId; x: number; y: number } | null>(null);
  const note = flat ? poseNote(flat, rot, flipped) : null;
  const hover = drag && inMeja(drag.x, drag.y);

  return (
    <Stage world={WORLD} bg={MEJA_BG()}>
      <FlatDefs />
      {/* shelf */}
      <PaperSlip x={SHELF.x} y={SHELF.y} w={SHELF.w} h={SHELF.h} tape={TAPES.biru} seed={3} tilt={-0.8}>
        <HandTitle x={SHELF.x + SHELF.w / 2} y={SHELF.y + 58} text="Rak Bangun Datar" size={34} color={TITLE_HL} anchor="middle" />
        <Pencil x={SHELF.x + SHELF.w / 2} y={SHELF.y + 104} size={24} anchor="middle" color="#64748b">
          ketuk atau seret ke meja
        </Pencil>
        {INSPECT_FLATS.map((id, i) => (
          <ShelfItem key={id} id={id} i={i} onDrag={setDrag} />
        ))}
      </PaperSlip>

      {/* inspection sheet */}
      <PaperSlip x={MEJA.x} y={MEJA.y} w={MEJA.w} h={MEJA.h} kind="grid" tape={TAPES.kuning} tapeAt="corners" seed={5}>
        <HandTitle x={CX} y={MEJA.y + 64} text="Meja Inspeksi" size={40} color={TITLE_HL} anchor="middle" />
        {hover && <rect x={MEJA.x + 14} y={MEJA.y + 14} width={MEJA.w - 28} height={MEJA.h - 28} rx={10} fill="rgba(2,132,199,0.06)" stroke="#0284c7" strokeWidth={5} strokeDasharray="18 12" />}
        {!flat && (
          <g pointerEvents="none">
            <circle cx={CX} cy={CY} r={170} fill="none" stroke="#94a3b8" strokeWidth={5} strokeDasharray="16 14" />
            <Pencil x={CX} y={CY} size={36} anchor="middle" color="#64748b" weight={700}>
              Taruh bangun di sini
            </Pencil>
          </g>
        )}
        {flat && <Inspected id={flat} />}
        {note && (
          <g pointerEvents="none">
            <path d={`M ${CX - 270} ${MEJA.y + MEJA.h - 74} q 270 -8 540 0`} stroke="#fde047" strokeOpacity={0.5} strokeWidth={22} fill="none" strokeLinecap="round" />
            <path d={`M ${CX - 230} ${MEJA.y + MEJA.h - 32} q 230 -6 460 0`} stroke="#fde047" strokeOpacity={0.5} strokeWidth={22} fill="none" strokeLinecap="round" />
            {note.split(/(?<=,) /).map((l, i, arr) => (
              <Pencil key={i} x={CX} y={MEJA.y + MEJA.h - (arr.length - i) * 42 - 4} size={32} anchor="middle" color="#9a3412" weight={700}>
                {l}
              </Pencil>
            ))}
          </g>
        )}
        {flat && normDeg(rot) !== 0 && (
          <Pencil x={MEJA.x + MEJA.w - 36} y={MEJA.y + 64} size={30} anchor="end" color="#0369a1" weight={700}>
            {`↻ ${normDeg(rot)}°`}
          </Pencil>
        )}
      </PaperSlip>

      <FeatureSlip id={flat} />
      <RealSlip id={flat} />

      {/* dragged cut-out follows the pointer */}
      {drag && <FlatCutout id={drag.id} cx={drag.x} cy={drag.y} s={92} pointerEvents="none" opacity={0.92} />}
    </Stage>
  );
};

/** Ask the store which shape is on the sheet (for the HUD). */
export const currentFlat = () => ciriStore.get().flat;
