import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStage } from '../../canvas/Stage';
import { Sticker, TEMA, type StickerId } from '../../kit/sticker';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { SYM, numberWord } from '../../../math/hitung';
import { sayText } from '../../../math/speech';
import { bondDone, bondSpoken, circleSlots, pairList, topLeft, type Place } from '../../../math/tambah';
import { HOP_MS, bondMove, bondStep, useTambah, useTambahFx } from '../../../store/tambahStore';
import { ARROWS, TREE } from './layout';
import { PinButton, SentenceSlip, arc, clamp01, useTicker, type Token } from './parts';

/* ============================================================================
 * 1B Pohon Pasangan Bilangan (number bonds): the top circle holds n objects;
 * tap / drag them (or use ‹ ›) into the left (colour A) and right (colour B)
 * branch. "7 = 4 + 3" appears once the top is empty; the pairs slip lights
 * every pair found (7 + 0 too).
 * ========================================================================== */

const INK = '#1f2937';
const NONE: string[] = [];
const PLACES: Place[] = ['top', 'left', 'right'];

type Drag = { from: Place; k: number; x: number; y: number; sx: number; sy: number; moved: boolean };

const slotXY = (p: Place, k: number, count: number): [number, number] => {
  const c = TREE[p];
  const [ox, oy] = circleSlots(count)[k] ?? [0, 0];
  return [c.x + ox * TREE.unit, c.y + oy * TREE.unit];
};

export const PohonLab: React.FC = () => {
  const map = useStage();
  const tema = useTambah((s) => s.tema);
  const bond = useTambah((s) => s.bond);
  const found = useTambah((s) => s.found[String(s.bond.n)] ?? NONE);
  const hop = useTambahFx((s) => s.hop);
  const cheer = useTambahFx((s) => s.cheer);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const t0 = performance.now();
  const now = useTicker((!!hop && t0 - hop.at < HOP_MS + 40) || t0 - cheer < 3600);

  const T = TEMA[tema];
  const top = topLeft(bond);
  const countOf = (p: Place) => (p === 'top' ? top : bond[p]);
  const stickerOf = (p: Place): StickerId => (p === 'right' ? T.b : T.a);
  const colorOf = (p: Place) => (p === 'left' ? T.colorA : p === 'right' ? T.colorB : INK);
  const done = bondDone(bond);

  const itemXY = (p: Place, k: number): [number, number] => {
    const target = slotXY(p, k, countOf(p));
    if (hop && hop.key === p && k === countOf(p) - 1) {
      const t = clamp01((now - hop.at) / HOP_MS);
      if (t < 1) return arc(hop.x, hop.y, target[0], target[1], t, 70);
    }
    return target;
  };

  const toWorld = (e: PointerEvent | React.PointerEvent, rect: DOMRect) => map.toWorld(e.clientX - rect.left, e.clientY - rect.top);
  const placeAt = (x: number, y: number): Place | null => {
    let best: Place | null = null;
    let bd = Infinity;
    for (const p of PLACES) {
      const c = TREE[p];
      const d = Math.hypot(x - c.x, y - c.y);
      if (d < c.r + 80 && d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  };

  const onDown = (from: Place, k: number, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const svg = (e.currentTarget as SVGElement).ownerSVGElement;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const [wx, wy] = toWorld(e, rect);
    const [ix, iy] = itemXY(from, k);
    dragRef.current = { from, k, x: ix, y: iy, sx: wx, sy: wy, moved: false };
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const [mx, my] = toWorld(ev, rect);
      if (!d.moved && Math.hypot(mx - d.sx, my - d.sy) < 12) return;
      dragRef.current = { ...d, x: mx, y: my, moved: true };
      setDrag(dragRef.current);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const d = dragRef.current;
      dragRef.current = null;
      setDrag(null);
      if (!d) return;
      if (!d.moved) bondMove(d.from, null, [ix, iy]);
      else {
        const to = placeAt(d.x, d.y);
        if (to && to !== d.from) bondMove(d.from, to, [d.x, d.y]);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  /* sentence: "7 = 4 + 3" once the top is empty */
  const tokens: Token[] = [
    { t: String(bond.n), color: INK },
    { t: SYM.eq, color: INK },
    done ? { t: String(bond.left), color: T.colorA } : { t: '?', color: INK, blank: true },
    { t: SYM.plus, color: INK },
    done ? { t: String(bond.right), color: T.colorB } : { t: '?', color: INK, blank: true },
  ];
  const pairs = pairList(bond.n, found);
  const rows = Math.ceil(pairs.length / 2);
  const pairsH = 104 + rows * 78;
  const complete = pairs.every((p) => p.found);
  const cheering = now - cheer < 3400;

  const branchPath = (p: 'left' | 'right') => {
    const a = TREE.top;
    const b = TREE[p];
    const mx = (a.x + b.x) / 2 + (p === 'left' ? -30 : 30);
    const my = (a.y + b.y) / 2 - 20;
    return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
  };

  const badge = (p: Place) => {
    const c = TREE[p];
    const bx = p === 'right' ? c.x + c.r * 0.8 : c.x - c.r * 0.8;
    const by = c.y - c.r * 0.74;
    const n = p === 'top' ? bond.n : bond[p];
    const say = p === 'top' ? `${numberWord(bond.n)}, semuanya` : `${numberWord(n)} di dahan ${p === 'left' ? 'kiri' : 'kanan'}`;
    return (
      <g key={`b${p}`} style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={() => sayText(say)}>
        <circle cx={bx} cy={by} r={58} fill="#fff" stroke={colorOf(p)} strokeWidth={7} filter="url(#card-shadow)" />
        <text x={bx} y={by + 4} textAnchor="middle" dominantBaseline="middle" fontSize={76} fontWeight={800} fill={colorOf(p)}>
          {n}
        </text>
      </g>
    );
  };

  return (
    <g>
      <defs>
        <filter id="pucat" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0.45" />
          <feComponentTransfer>
            <feFuncR type="linear" slope={0.78} intercept={0.24} />
            <feFuncG type="linear" slope={0.78} intercept={0.24} />
            <feFuncB type="linear" slope={0.78} intercept={0.24} />
          </feComponentTransfer>
        </filter>
      </defs>

      {/* branches */}
      {(['left', 'right'] as const).map((p) => (
        <g key={p} pointerEvents="none">
          <path d={branchPath(p)} fill="none" stroke="#6b4423" strokeWidth={30} strokeLinecap="round" opacity={0.9} />
          <path d={branchPath(p)} fill="none" stroke={colorOf(p)} strokeWidth={10} strokeLinecap="round" opacity={0.55} />
        </g>
      ))}

      {/* circles */}
      {PLACES.map((p) => {
        const c = TREE[p];
        return (
          <g key={p}>
            <circle cx={c.x} cy={c.y} r={c.r} fill="#fffdf7" stroke={colorOf(p)} strokeWidth={8} filter="url(#card-shadow)" />
            <circle cx={c.x} cy={c.y} r={c.r - 16} fill="none" stroke={colorOf(p)} strokeOpacity={0.25} strokeWidth={3} strokeDasharray="10 10" />
            {countOf(p) === 0 && (
              <Pencil x={c.x} y={c.y} anchor="middle" size={34} color="#78716c">
                {p === 'top' ? 'kosong' : 'taruh di sini'}
              </Pencil>
            )}
          </g>
        );
      })}

      {/* objects */}
      {PLACES.map((p) =>
        Array.from({ length: countOf(p) }, (_, k) => {
          if (drag?.moved && drag.from === p && drag.k === k) return null;
          const [x, y] = itemXY(p, k);
          return (
            <g key={`${p}${k}`} style={{ cursor: 'grab' }} onPointerDown={(e) => onDown(p, k, e)}>
              <circle cx={x} cy={y} r={44} fill="transparent" />
              <g filter={p === 'top' ? 'url(#pucat)' : undefined}>
                <Sticker id={stickerOf(p)} cx={x} cy={y} size={TREE.obj} />
              </g>
            </g>
          );
        }),
      )}

      {PLACES.map(badge)}

      <Pencil x={800} y={ARROWS.y + 112} anchor="middle" size={30} color="#57534e" weight={700}>
        geser satu
      </Pencil>

      {/* sentence slip (top-left) */}
      <SentenceSlip cx={290} y={30} w={500} h={170} tokens={tokens} size={92} spoken={done ? bondSpoken(bond.n, bond.left, bond.right) : `${numberWord(bond.n)} sama dengan berapa tambah berapa?`} caption={done ? undefined : `masih ${top} di atas`} tilt={-1.5} />

      {/* pairs slip (top-right) */}
      <PaperSlip x={1070} y={30} w={490} h={pairsH} tape={TAPES.kuning} tilt={1.2} seed={11}>
        <HandTitle x={1315} y={76} text={`Pasangan ${bond.n}`} anchor="middle" size={36} color={complete ? '#86efac' : '#f1d678'} />
        {pairs.map((pr, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const cx = pairs.length === 1 ? 1315 : 1205 + col * 220;
          const cy = 140 + row * 78;
          return (
            <g key={pr.key} style={{ cursor: 'pointer' }} onPointerDown={(e) => e.stopPropagation()} onClick={() => sayText(pr.found ? `${numberWord(pr.a)} tambah ${numberWord(pr.b)}` : 'Belum ditemukan. Coba belah lagi!')}>
              <rect x={cx - 98} y={cy - 32} width={196} height={64} rx={14} fill={pr.found ? '#f0fdf4' : '#fff'} stroke={pr.found ? '#16a34a' : '#cbd5e1'} strokeWidth={pr.found ? 4 : 3} strokeDasharray={pr.found ? undefined : '8 8'} />
              {pr.found ? (
                <text x={cx} y={cy + 3} textAnchor="middle" dominantBaseline="middle" fontSize={42} fontWeight={800}>
                  <tspan fill={T.colorA}>{pr.a}</tspan>
                  <tspan fill={INK}>{` ${SYM.plus} `}</tspan>
                  <tspan fill={T.colorB}>{pr.b}</tspan>
                </text>
              ) : (
                <text x={cx} y={cy + 3} textAnchor="middle" dominantBaseline="middle" fontSize={38} fontWeight={700} fill="#cbd5e1">
                  ? + ?
                </text>
              )}
            </g>
          );
        })}
      </PaperSlip>

      {cheering && (
        <g className="pop-in" pointerEvents="none">
          <Sticker id="maskot" cx={1470} cy={pairsH + 140} size={210} />
        </g>
      )}

      {drag?.moved && (
        <g pointerEvents="none">
          <Sticker id={stickerOf(placeAt(drag.x, drag.y) ?? drag.from)} cx={drag.x} cy={drag.y} size={TREE.obj * 1.15} rot={-6} />
        </g>
      )}
    </g>
  );
};

/** ‹ › : move one object left or right (HTML, ≥ 64 px). */
export const PohonOverlay: React.FC = () => {
  const tema = useTambah((s) => s.tema);
  const bond = useTambah((s) => s.bond);
  const T = TEMA[tema];
  const top = topLeft(bond);
  return (
    <>
      <PinButton x={800} dx={-ARROWS.dx} y={ARROWS.y} size={84} title="Geser satu ke dahan kiri" color={T.colorA} filled disabled={top === 0 && bond.right === 0} onClick={() => bondStep('left')}>
        <ChevronLeft className="h-11 w-11" strokeWidth={3.4} />
      </PinButton>
      <PinButton x={800} dx={ARROWS.dx} y={ARROWS.y} size={84} title="Geser satu ke dahan kanan" color={T.colorB} filled disabled={top === 0 && bond.left === 0} onClick={() => bondStep('right')}>
        <ChevronRight className="h-11 w-11" strokeWidth={3.4} />
      </PinButton>
    </>
  );
};
