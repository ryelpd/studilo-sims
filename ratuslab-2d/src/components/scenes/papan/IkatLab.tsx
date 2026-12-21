import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Scissors, Sparkles } from 'lucide-react';
import { useStage } from '../../canvas/Stage';
import { PLACE } from '../../../math/bilangan';
import { canIkat, canRatus, fullRows, scatter, type CountStep, type Table } from '../../../math/papan';
import { sayText } from '../../../math/speech';
import { useUi, type BendaId } from '../../../store/uiStore';
import { countObject, doIkat, doLepas, doRatus, getPapan, isBusy, useFx, usePapan, type Play } from '../../../store/papanStore';
import { BendaDefs, BendaItem } from '../../kit/benda';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { INK, usePlaceColor } from '../../kit/cards';
import { HEAP, HEAP_ASPECT, MAT, ROW_X0, TRAY, CELL, bundlePlace, heapPlace, pitchFor, ratusPlace, rowTop, rowsFor, slotPlace, uHeap, type Placed } from './layout';
import { Obj, IkatFx } from './IkatFx';
import { BLUE, StripSlip, SumSlip, tenWord } from './IkatSlips';
import { PapanDefs, Pill, RoundBtn, Star } from './parts';

/* ============================================================================
 * Sub-Lab 1A — Meja Ikat Sepuluh. Loose objects lie in a heap on the oak
 * table; tap one (or drag it to the mat) to count it: it hops to a neat
 * "sudah dihitung" row and gets a number tag. Ikat 10! ties ten loose
 * objects into a bundle in the "Ikatan Puluhan" tray; 10 bundles become 1
 * ratusan. The top slips show "4 ikat + 3 satuan = 43" and why counting by
 * tens is faster.
 * ========================================================================== */

const GREEN = '#16A34A';

const centre = (p: Placed): [number, number] => [p.x + p.w / 2, p.y + p.h / 2];
const inRect = (x: number, y: number, r: { x: number; y: number; w: number; h: number }, m = 0) => x >= r.x - m && x <= r.x + r.w + m && y >= r.y - m && y <= r.y + r.h + m;

/* ------------------------------------------------------------------ heap */

interface HeapDrag {
  id: number;
  x: number;
  y: number;
  moved: boolean;
}

const Heap: React.FC<{ t: Table; benda: BendaId; onDrag: (d: HeapDrag | null) => void; drag: HeapDrag | null }> = ({ t, benda, onDrag, drag }) => {
  const map = useStage();
  const spots = useMemo(() => scatter(t.seed, t.slots, HEAP_ASPECT), [t.seed, t.slots]);
  const items = useMemo(() => t.heap.map((id) => ({ id, p: heapPlace(benda, spots[id], t.slots) })).sort((a, b) => a.p.y + a.p.h - (b.p.y + b.p.h)), [t.heap, spots, benda, t.slots]);
  const dragRef = useRef<HeapDrag | null>(null);

  const onDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (getPapan().table.heap.length === 0) return;
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const rect = svg.getBoundingClientRect();
    const toW = (ev: { clientX: number; clientY: number }) => map.toWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    const [wx, wy] = toW(e);
    // the object under the finger, else the nearest one
    let best = -1;
    let bd = Infinity;
    for (const it of items) {
      const [cx, cy] = centre(it.p);
      const d = Math.hypot(cx - wx, cy - wy);
      if (d < bd) {
        bd = d;
        best = it.id;
      }
    }
    if (best < 0) return;
    const grabbed = bd < 52;
    const it = items.find((i) => i.id === best)!;
    const start = centre(it.p);
    dragRef.current = { id: best, x: start[0], y: start[1], moved: false };
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d || !grabbed) return;
      const [mx, my] = toW(ev);
      if (!d.moved && Math.hypot(mx - wx, my - wy) < 12) return;
      dragRef.current = { ...d, x: start[0] + (mx - wx), y: start[1] + (my - wy), moved: true };
      onDrag(dragRef.current);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const d = dragRef.current;
      dragRef.current = null;
      onDrag(null);
      if (!d) return;
      if (!d.moved) countObject(d.id, start);
      else if (inRect(d.x, d.y, MAT, 10)) countObject(d.id, [d.x, d.y]);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return (
    <g>
      {/* a felt counting mat under the heap (contrast for the white-edged stickers) */}
      <g pointerEvents="none">
        <rect x={HEAP.x - 14} y={HEAP.y - 22} width={HEAP.w + 28} height={HEAP.h + 36} rx={22} fill="#6f8f9c" filter="url(#card-shadow)" />
        <rect x={HEAP.x - 4} y={HEAP.y - 12} width={HEAP.w + 8} height={HEAP.h + 16} rx={16} fill="none" stroke="#ffffff" strokeOpacity={0.45} strokeWidth={2} strokeDasharray="7 6" />
      </g>
      <PaperSlip x={HEAP.x - 6} y={MAT.y + 4} w={HEAP.w + 12} h={62} tape={TAPES.oranye} tilt={-0.8} seed={31}>
        <HandTitle x={HEAP.x + 16} y={MAT.y + 36} text="Belum Dihitung" color="#fdba74" size={28} />
        <rect x={HEAP.x + HEAP.w - 78} y={MAT.y + 14} width={64} height={44} rx={12} fill="#ffedd5" stroke="#ea580c" strokeOpacity={0.5} strokeWidth={1.5} />
        <text x={HEAP.x + HEAP.w - 46} y={MAT.y + 37} textAnchor="middle" dominantBaseline="middle" fontSize={28} fontWeight={800} fill="#c2410c" style={{ fontVariantNumeric: 'tabular-nums' }}>
          {t.heap.length}
        </text>
      </PaperSlip>
      {items.map(({ id, p }) => (
        <g key={id} opacity={drag?.moved && drag.id === id ? 0 : 1} data-pp-heap={id}>
          <Obj benda={benda} cx={p.x + p.w / 2} cy={p.y + p.h / 2} u={p.u} rot={p.rot} seed={id} />
        </g>
      ))}
      {t.heap.length === 0 && (
        <g pointerEvents="none">
          <Pencil x={HEAP.x + HEAP.w / 2} y={HEAP.y + HEAP.h / 2 - 20} size={28} anchor="middle" color="#ffffff" weight={700}>
            Semua sudah dihitung!
          </Pencil>
          {canIkat(t) && (
            <Pencil x={HEAP.x + HEAP.w / 2} y={HEAP.y + HEAP.h / 2 + 18} size={22} anchor="middle" color="#f1f5f9">
              Sekarang ikat setiap 10, ya.
            </Pencil>
          )}
        </g>
      )}
      <rect x={HEAP.x - 20} y={HEAP.y - 30} width={HEAP.w + 40} height={HEAP.h + 50} fill="transparent" style={{ cursor: t.heap.length ? 'pointer' : 'default', touchAction: 'none' }} onPointerDown={onDown} data-pp-heaparea />
    </g>
  );
};

/* ------------------------------------------------------------------- mat */

const Mat: React.FC<{ t: Table; benda: BendaId; hiddenIdx: Set<number>; busy: boolean; colorOn: boolean; dropping: boolean }> = ({ t, benda, hiddenIdx, busy, colorOn, dropping }) => {
  const latest = useFx((s) => s.latest);
  const rows = fullRows(t);
  const usedRows = Math.min(10, Math.ceil(t.counted / 10));
  const T = t.total;
  const pitch = pitchFor(T);
  const tagSize = pitch >= 96 ? 21 : pitch >= 80 ? 18 : 15;
  const ready = canIkat(t) && !busy;
  const tagColor = colorOn ? PLACE.satuan.color : INK;
  return (
    <g>
      <PaperSlip x={MAT.x} y={MAT.y} w={MAT.w} h={MAT.h} kind="grid" tape={TAPES.biru} tilt={0.25} seed={14} />
      {dropping && <rect x={MAT.x + 8} y={MAT.y + 8} width={MAT.w - 16} height={MAT.h - 16} rx={10} fill="#e0f2fe" fillOpacity={0.6} stroke={BLUE} strokeWidth={4} strokeDasharray="12 8" pointerEvents="none" />}
      <HandTitle x={MAT.x + 26} y={MAT.y + 44} text="Sudah Dihitung" color="#7dd3fc" size={31} />
      <text x={MAT.x + 26} y={MAT.y + 77} dominantBaseline="middle" fontSize={20} fontWeight={600} fill="#5b5854" pointerEvents="none">
        benda lepas: <tspan fontWeight={800} fill="#31302d">{t.counted}</tspan>
      </text>
      {canRatus(t) && !busy && <Pill cx={MAT.x + MAT.w - 120} cy={MAT.y + 50} text="Jadikan 100!" color={colorOn ? PLACE.ratusan.color : '#31302d'} onClick={doRatus} icon={<Sparkles width={26} height={26} color="#ffffff" strokeWidth={2.6} />} label="10 ikat jadi 1 ratusan" />}
      {ready && <Pill cx={MAT.x + MAT.w - 102} cy={MAT.y + 50} text="Ikat 10!" color={colorOn ? GREEN : '#31302d'} onClick={() => doIkat()} icon={<Sparkles width={26} height={26} color="#ffffff" strokeWidth={2.6} />} label="Ikat 10 benda jadi 1 puluhan" />}

      {/* faint places for the next row */}
      {usedRows < rowsFor(T) && t.heap.length > 0 && !busy && (
        <g pointerEvents="none" opacity={0.5}>
          {Array.from({ length: 10 }, (_, c) => (
            <circle key={c} cx={ROW_X0 + c * CELL + CELL / 2} cy={slotPlace(benda, usedRows * 10 + c, T).y + slotPlace(benda, usedRows * 10 + c, T).h / 2} r={Math.min(16, pitch * 0.18)} fill="none" stroke="#94a3b8" strokeWidth={1.8} strokeDasharray="3 4" />
          ))}
        </g>
      )}
      {t.counted === 0 && t.heap.length > 0 && (
        <Pencil x={MAT.x + MAT.w / 2} y={rowTop(1, T) + pitch / 2} size={24} anchor="middle" color="#78756f">
          Ketuk benda di meja untuk menghitung
        </Pencil>
      )}

      {/* full rows: ready to tie (tap the row) */}
      {Array.from({ length: busy ? 0 : rows }, (_, r) => (
        <g key={`row${r}`} className={ready ? 'pp-btn' : undefined} role="button" aria-label={`Ikat baris ${r + 1}`} onClick={() => !busy && doIkat(r)} style={{ cursor: ready ? 'pointer' : 'default' }} data-pp-row={r}>
          <rect x={ROW_X0 - 8} y={rowTop(r, T) - 2} width={CELL * 10 + 16} height={pitch - 6} rx={14} fill={colorOn ? '#dcfce7' : '#f1f0ee'} fillOpacity={0.55} stroke={colorOn ? GREEN : INK} strokeOpacity={0.55} strokeWidth={2.5} strokeDasharray="9 6" className={ready ? 'pp-ring' : undefined} />
          <circle cx={MAT.x + MAT.w - 25} cy={rowTop(r, T) + pitch / 2 - 4} r={19} fill={colorOn ? GREEN : INK} />
          <text x={MAT.x + MAT.w - 25} y={rowTop(r, T) + pitch / 2 - 3} textAnchor="middle" dominantBaseline="middle" fontSize={16} fontWeight={800} fill="#fff">
            10
          </text>
        </g>
      ))}

      {/* counted objects (slide when the rows reflow) */}
      {Array.from({ length: t.counted }, (_, i) => {
        if (hiddenIdx.has(i)) return null;
        const p = slotPlace(benda, i, T);
        const n = t.bundles * 10 + i + 1;
        return (
          <g key={i} className="pp-obj" style={{ transform: `translate(${p.x}px, ${p.y}px)` }} pointerEvents="none" data-pp-counted={i}>
            <BendaItem benda={benda} kind="satuan" x={0} y={0} u={p.u} seed={benda === 'stik' ? 4 : i} />
            <text x={p.w / 2} y={rowTop(Math.floor(i / 10), T) - p.y + pitch - 17} textAnchor="middle" dominantBaseline="middle" fontSize={tagSize} fontWeight={800} fill={tagColor} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {n}
            </text>
          </g>
        );
      })}

      {/* big tag on the object just counted */}
      {latest && latest.idx < t.counted && !hiddenIdx.has(latest.idx) && Date.now() - latest.at < 1600 && (
        <BigTag key={latest.at} p={slotPlace(benda, latest.idx, T)} n={t.bundles * 10 + latest.idx + 1} />
      )}
    </g>
  );
};

const BigTag: React.FC<{ p: Placed; n: number }> = ({ p, n }) => {
  const cx = p.x + p.w / 2;
  const y = p.y - 52;
  return (
    <g className="pp-tag" pointerEvents="none">
      <path d={`M ${cx - 32} ${y} h 64 v 40 h -24 l -8 10 l -8 -10 h -24 z`} fill="#ffffff" stroke={BLUE} strokeWidth={3} filter="url(#soft-shadow)" />
      <text x={cx} y={y + 21} textAnchor="middle" dominantBaseline="middle" fontSize={27} fontWeight={800} fill={BLUE}>
        {n}
      </text>
    </g>
  );
};

/* ------------------------------------------------------------------ tray */

const Tray: React.FC<{ playing: boolean; t: Table; benda: BendaId; hideSlot: number | null; hideAll: boolean; hideRatus: boolean; busy: boolean; colorOn: boolean; celebrate: boolean; onBundleDown: (i: number, e: React.PointerEvent) => void; dragBundle: number | null }> = ({ playing, t, benda, hideSlot, hideAll, hideRatus, busy, colorOn, celebrate, onBundleDown, dragBundle }) => {
  const color = usePlaceColor();
  const word = tenWord(benda);
  const showN = t.hundred ? 0 : t.bundles;
  const last = showN - 1;
  return (
    <g>
      <PaperSlip x={TRAY.x} y={TRAY.y} w={TRAY.w} h={TRAY.h} tape={colorOn ? TAPES.hijau : TAPES.kuning} tilt={-0.35} seed={22} />
      <HandTitle x={TRAY.x + 24} y={TRAY.y + 44} text={t.hundred ? 'Ratusan' : 'Ikatan Puluhan'} color={colorOn ? (t.hundred ? '#c4b5fd' : '#86efac') : '#f1d678'} size={31} />
      <text x={TRAY.x + 24} y={TRAY.y + 79} dominantBaseline="middle" fontSize={22} fontWeight={700} fill="#45433f" pointerEvents="none">
        {t.hundred ? (
          <>
            <tspan fill={color('ratusan')} fontWeight={800} fontSize={26}>
              1
            </tspan>{' '}
            ratusan = <tspan fontWeight={800}>100</tspan>
          </>
        ) : (
          <>
            <tspan fill={color('puluhan')} fontWeight={800} fontSize={26}>
              {t.bundles}
            </tspan>{' '}
            {word} × 10 = <tspan fill={color('puluhan')} fontWeight={800} fontSize={26}>{t.bundles * 10}</tspan>
          </>
        )}
      </text>

      {!t.hundred && !hideAll && (
        <g pointerEvents="none">
          {Array.from({ length: 10 - showN }, (_, k) => {
            const p = bundlePlace(benda, showN + k);
            return <rect key={k} x={p.x - 6} y={p.y - 6} width={p.w + 12} height={p.h + 12} rx={14} fill="#ffffff" fillOpacity={0.4} stroke="#a8a29e" strokeWidth={2} strokeDasharray="8 7" opacity={0.75} />;
          })}
        </g>
      )}
      {canRatus(t) && !busy && <rect x={TRAY.x + 10} y={TRAY.y + 96} width={TRAY.w - 20} height={TRAY.h - 110} rx={16} fill="none" stroke={colorOn ? PLACE.ratusan.color : INK} strokeWidth={4} className="pp-ring" pointerEvents="none" />}

      {!hideAll &&
        Array.from({ length: showN }, (_, i) => {
          if (i === hideSlot || i === dragBundle) return null;
          const p = bundlePlace(benda, i);
          return (
            <g key={i} style={{ cursor: busy ? 'default' : 'grab', touchAction: 'none' }} onPointerDown={(e) => onBundleDown(i, e)} data-pp-bundle={i}>
              <BendaItem benda={benda} kind="puluhan" x={p.x} y={p.y} u={p.u} seed={i * 3} />
              <rect x={p.x - 6} y={p.y - 6} width={p.w + 12} height={p.h + 12} fill="transparent" />
            </g>
          );
        })}
      {last >= 0 && !busy && !playing && !hideAll && dragBundle === null && (() => {
        const p = bundlePlace(benda, last);
        const cx = benda === 'blok' ? p.x + p.w / 2 : p.x + p.w - 4;
        const cy = benda === 'blok' ? p.y + p.h + 34 : p.y + 6;
        return (
          <RoundBtn cx={cx} cy={cy} r={24} color={colorOn ? GREEN : INK} onClick={doLepas} label="Lepas ikatan ini">
            <Scissors x={cx - 12} y={cy - 12} width={24} height={24} color={colorOn ? GREEN : INK} strokeWidth={2.5} />
          </RoundBtn>
        );
      })()}

      {t.hundred && !hideRatus && (
        <g role="button" aria-label="Seratus" onClick={() => sayText('seratus')} style={{ cursor: 'pointer' }} data-pp-ratus>
          {celebrate && <circle cx={ratusPlace(benda).x + ratusPlace(benda).w / 2} cy={ratusPlace(benda).y + ratusPlace(benda).h / 2} r={230} fill="url(#pp-glow)" className="pop-in" />}
          {(() => {
            const p = ratusPlace(benda);
            return <BendaItem benda={benda} kind="ratusan" x={p.x} y={p.y} u={p.u} seed={1} />;
          })()}
        </g>
      )}
      {t.hundred && !hideRatus && <CelebrateSlip on={celebrate} />}

    </g>
  );
};

const CelebrateSlip: React.FC<{ on: boolean }> = ({ on }) => {
  const x = TRAY.x + 70;
  const y = TRAY.y + TRAY.h - 180;
  return (
    <g className={on ? 'pop-in' : undefined} pointerEvents="none">
      <PaperSlip x={x} y={y} w={300} h={110} tape={TAPES.ungu} tilt={-2} seed={41}>
        <HandTitle x={x + 150} y={y + 42} text="100 = seratus!" anchor="middle" size={34} color="#c4b5fd" />
        <Pencil x={x + 150} y={y + 84} size={21} anchor="middle" color="#45433f">
          10 puluhan = 1 ratusan
        </Pencil>
      </PaperSlip>
      {on &&
        [
          [x - 10, y - 12, 15],
          [x + 304, y + 10, 12],
          [x + 270, y - 26, 9],
          [x + 20, y + 124, 10],
        ].map(([sx, sy, r], i) => <Star key={i} cx={sx} cy={sy} r={r} fill="#f59e0b" className="pp-twinkle" />)}
    </g>
  );
};

/* ---------------------------------------------------------- counting play */

function targetRect(s: CountStep, benda: BendaId, spots: ReturnType<typeof scatter>, t: Table): Placed {
  const g = s.target;
  if (g.k === 'b') return bundlePlace(benda, g.i);
  if (g.k === 'r') return ratusPlace(benda);
  if (g.k === 'c') return slotPlace(benda, g.i, t.total);
  return heapPlace(benda, spots[g.id], t.slots);
}

const PlayLayer: React.FC<{ play: Play; t: Table; benda: BendaId }> = ({ play, t, benda }) => {
  const spots = useMemo(() => scatter(t.seed, t.slots, HEAP_ASPECT), [t.seed, t.slots]);
  const cur = play.steps[Math.min(play.i, play.steps.length - 1)];
  const r = targetRect(cur, benda, spots, t);
  const [cx] = centre(r);
  const pad = cur.target.k === 'h' || cur.target.k === 'c' ? 10 : 8;
  // passed steps: small marks (value tags for tens and in puluhan mode)
  const key = (s: CountStep) => JSON.stringify(s.target);
  const passed = play.steps.slice(0, play.i);
  const lastOf = new Map(passed.map((s, k) => [key(s), k]));
  const marks = passed.filter((s, k) => lastOf.get(key(s)) === k && key(s) !== key(cur));
  return (
    <g pointerEvents="none">
      {marks.map((s, k) => {
        if (s.target.k === 'r') return null;
        const p = targetRect(s, benda, spots, t);
        const [mx] = centre(p);
        if (s.target.k === 'b' || play.mode === 'puluhan') {
          const small = s.target.k !== 'b';
          const tx = small ? mx : p.x + p.w - 8;
          const ty = small ? p.y + p.h + 12 : p.y - 2;
          const w = small ? 34 : 48;
          return (
            <g key={k}>
              <rect x={tx - w / 2} y={ty - (small ? 11 : 15)} width={w} height={small ? 22 : 30} rx={7} fill={s.target.k === 'b' ? (play.mode === 'puluhan' ? GREEN : BLUE) : '#ea580c'} />
              <text x={tx} y={ty + 1} textAnchor="middle" dominantBaseline="middle" fontSize={small ? 14 : 18} fontWeight={800} fill="#fff">
                {s.value}
              </text>
            </g>
          );
        }
        return <circle key={k} cx={mx} cy={p.y + p.h + 6} r={6} fill={BLUE} />;
      })}
      <rect x={r.x - pad} y={r.y - pad} width={r.w + pad * 2} height={r.h + pad * 2} rx={12} fill="#e0f2fe" fillOpacity={0.35} stroke={BLUE} strokeWidth={5} />
      <g key={play.i} className="pop-in">
        <circle cx={cx} cy={r.y - pad - 40} r={34} fill="#ffffff" stroke={BLUE} strokeWidth={4} filter="url(#soft-shadow)" />
        <text x={cx} y={r.y - pad - 39} textAnchor="middle" dominantBaseline="middle" fontSize={cur.value >= 100 ? 26 : 32} fontWeight={800} fill={BLUE}>
          {cur.value}
        </text>
      </g>
    </g>
  );
};

/* ------------------------------------------------------------------ main */

export const IkatLab: React.FC = () => {
  const map = useStage();
  const t = usePapan((s) => s.table);
  const benda = useUi((s) => s.benda);
  const colorOn = useUi((s) => s.colorCode);
  const flights = useFx((s) => s.flights);
  const anim = useFx((s) => s.anim);
  const play = useFx((s) => s.play);
  const bounce = useFx((s) => s.bounce);
  const celebrateUntil = useFx((s) => s.celebrate);
  const [heapDrag, setHeapDrag] = useState<HeapDrag | null>(null);
  const [bDrag, setBDrag] = useState<{ i: number; x: number; y: number } | null>(null);
  const [, force] = useState(0);
  const root = useRef<SVGGElement>(null);
  const busy = !!anim;

  // soft bounce of the table things
  useEffect(() => {
    if (!bounce || Date.now() - bounce > 800) return;
    root.current?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-16px)' }, { transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }, [bounce]);

  // re-render when the big tag / celebration should disappear
  const latest = useFx((s) => s.latest);
  useEffect(() => {
    const ts: ReturnType<typeof setTimeout>[] = [];
    if (latest) ts.push(setTimeout(() => force((v) => v + 1), 1650));
    if (celebrateUntil > Date.now()) ts.push(setTimeout(() => force((v) => v + 1), celebrateUntil - Date.now() + 20));
    return () => ts.forEach(clearTimeout);
  }, [latest, celebrateUntil]);

  const hiddenIdx = useMemo(() => {
    const s = new Set<number>(flights.map((f) => f.idx));
    if (anim?.kind === 'lepas') for (let i = 0; i < 10; i++) s.add(i);
    return s;
  }, [flights, anim]);

  const onBundleDown = (i: number, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (isBusy()) return;
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const rect = svg.getBoundingClientRect();
    const toW = (ev: { clientX: number; clientY: number }) => map.toWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    const [sx, sy] = toW(e);
    const p = bundlePlace(benda, i);
    let moved = false;
    let last: { x: number; y: number } | null = null;
    const move = (ev: PointerEvent) => {
      const [mx, my] = toW(ev);
      if (!moved && Math.hypot(mx - sx, my - sy) < 12) return;
      moved = true;
      last = { x: p.x + (mx - sx), y: p.y + (my - sy) };
      setBDrag({ i, ...last });
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      setBDrag(null);
      if (!moved) {
        sayText('sepuluh');
        return;
      }
      if (last && inRect(last.x + p.w / 2, last.y + p.h / 2, MAT)) doLepas();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const livePlay = play && !play.done ? play : null;

  return (
    <g>
      <PapanDefs />
      <BendaDefs />
      <g ref={root}>
        <SumSlip t={t} benda={benda} />
        <StripSlip t={t} play={livePlay} />
        <Heap t={t} benda={benda} onDrag={setHeapDrag} drag={heapDrag} />
        <Mat t={t} benda={benda} hiddenIdx={hiddenIdx} busy={busy} colorOn={colorOn} dropping={!!heapDrag?.moved && inRect(heapDrag.x, heapDrag.y, MAT, 10)} />
        <Tray
          playing={!!livePlay}
          t={t}
          benda={benda}
          hideSlot={anim?.kind === 'ikat' ? anim.slot : null}
          hideAll={anim?.kind === 'pisah'}
          hideRatus={anim?.kind === 'ratus'}
          busy={busy}
          colorOn={colorOn}
          celebrate={celebrateUntil > Date.now() && !busy}
          onBundleDown={onBundleDown}
          dragBundle={bDrag?.i ?? null}
        />
        {livePlay && <PlayLayer play={livePlay} t={t} benda={benda} />}
      </g>
      <IkatFx benda={benda} t={t} />

      {heapDrag?.moved && (
        <g pointerEvents="none">
          <Obj benda={benda} cx={heapDrag.x} cy={heapDrag.y + 8} u={uHeap(benda, t.slots) * 1.15} opacity={0.35} />
          <Obj benda={benda} cx={heapDrag.x} cy={heapDrag.y - 6} u={uHeap(benda, t.slots) * 1.15} seed={heapDrag.id} />
        </g>
      )}
      {bDrag && (
        <g pointerEvents="none">
          {(() => {
            const p = bundlePlace(benda, bDrag.i);
            const over = inRect(bDrag.x + p.w / 2, bDrag.y + p.h / 2, MAT);
            return (
              <>
                <BendaItem benda={benda} kind="puluhan" x={bDrag.x} y={bDrag.y - 8} u={p.u} seed={bDrag.i * 3} />
                <rect x={bDrag.x + p.w / 2 - 110} y={bDrag.y - 62} width={220} height={40} rx={10} fill="#222120" opacity={0.85} />
                <text x={bDrag.x + p.w / 2} y={bDrag.y - 41} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={700} fill="#fff">
                  {over ? 'Lepas untuk membuka' : 'Bawa ke kertas hitung'}
                </text>
              </>
            );
          })()}
        </g>
      )}
    </g>
  );
};
