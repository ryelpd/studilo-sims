import React, { useState } from 'react';
import { Angka, Bulat, Teks } from './lembar';
import { ACC, ACC_TINT, FAINT, INK, ISI, LINE, SOFT, SOROT } from './token';
import { getSheet } from '../canvas/art';
import { NAMA, turus, type KatId } from '../../math/data';
import type { Arah } from '../../store/labStore';

/* ============================================================================
 * The three ways to write the data down on paper: list, tally table, picture
 * diagram. All positions come from slotDaftar() / sel(), which the 3D objects
 * and the 3D rack use too. Each view comes in two layers: `Alas…` is printed
 * on the paper (below the 3D objects, so a flying object passes over it), and
 * the view itself holds pictures, numbers and touch areas (above them).
 * ========================================================================== */

const setOf = (id: KatId) => (getSheet('balon')?.items[id] ? 'balon' : 'stiker');
export const stikerHref = (id: KatId) => `${import.meta.env.BASE_URL}assets/layers/${setOf(id)}/${id}.webp`;
export const stikerUkuran = (id: KatId) => {
  const it = getSheet(setOf(id))!.items[id];
  return { w: it.w, h: it.h };
};
/** Seconds a 3D object flies before its picture appears. */
export const TERBANG = 0.56;

export const Stiker: React.FC<{ id: KatId; x: number; y: number; size: number; baru?: boolean }> = ({ id, x, y, size, baru }) => {
  const [tunggu] = useState(baru); // decided on arrival: the next object may leave before this one has landed
  return (
    <g style={{ transform: `translate(${x}px, ${y}px)`, transition: 'transform 480ms cubic-bezier(.3,.8,.3,1)' }} pointerEvents="none">
      <image href={stikerHref(id)} x={-size / 2} y={-size / 2} width={size} height={size} className={tunggu ? 'pop-in' : undefined} style={tunggu ? { animationDelay: `${TERBANG}s` } : undefined} />
    </g>
  );
};

/* -------------------------------------------------------------- daftar */
const D = { y: 226, h: 690 };
const rh = (n: number) => Math.min(172, D.h / n);
export const barisDaftar = (n: number, y: number) => {
  const c = Math.floor((y - D.y) / rh(n));
  return c >= 0 && c < n ? c : null;
};
/** Picture i of row c; bigger while nothing needs more than 7 places. */
export const slotDaftar = (n: number, R: number, c: number, i: number) => ({ x: ISI.x + (R > 7 ? 196 : 204) + i * (R > 7 ? 49 : 68), y: D.y + (c + 0.5) * rh(n) - 14, size: R > 7 ? 47 : 64 });

interface ViewProps {
  cats: KatId[];
  counts: number[];
  /** kind whose newest picture is still in flight */
  baru?: number | null;
  onAdd?: (c: number) => void;
  onBack?: (c: number, i: number) => void;
}
export const AlasDaftar: React.FC<{ n: number }> = ({ n }) => (
  <>
    {Array.from({ length: n }, (_, c) => (
      <rect key={c} x={ISI.x} y={D.y + c * rh(n) + 6} width={ISI.w} height={rh(n) - 12} rx={16} fill={FAINT} />
    ))}
  </>
);
export const DaftarView: React.FC<ViewProps> = ({ cats, counts, baru, onAdd, onBack }) => {
  const n = cats.length;
  const h = rh(n);
  const R = banyakSel(counts);
  return (
    <>
      {cats.map((k, c) => {
        const y = D.y + c * h;
        return (
          <g key={k}>
            <g onClick={onAdd && (() => onAdd(c))} style={{ cursor: onAdd ? 'pointer' : undefined }} role={onAdd ? 'button' : undefined} aria-label={onAdd && `Masukkan ${NAMA[k]}`}>
              <rect x={ISI.x} y={y + 6} width={ISI.w} height={h - 12} rx={16} fill="transparent" />
              <Teks x={ISI.x + 24} y={y + h / 2} anchor="start" size={28} weight={700} color={INK}>
                {NAMA[k]}
              </Teks>
            </g>
            {Array.from({ length: counts[c] }, (_, i) => {
              const s = slotDaftar(n, R, c, i);
              return (
                <g key={i} onClick={onBack && (() => onBack(c, i))} style={{ cursor: onBack ? 'pointer' : undefined }}>
                  <rect x={s.x - (R > 7 ? 24 : 34)} y={y + 10} width={R > 7 ? 48 : 68} height={h - 20} fill="transparent" />
                  <Stiker id={k} {...s} baru={baru === c && i === counts[c] - 1} />
                  <Teks x={s.x} y={s.y + (R > 7 ? 42 : 52)} size={22}>
                    {i + 1}
                  </Teks>
                </g>
              );
            })}
            <Angka x={ISI.x + ISI.w - 40} y={y + h / 2 + 2} n={counts[c]} size={52} color={counts[c] ? ACC : '#c9c5be'} />
          </g>
        );
      })}
    </>
  );
};

/* --------------------------------------------------------------- turus */
/** Tally marks from the left end x, centred on y: four upright strokes, the fifth one ties them. */
export const Turus: React.FC<{ n: number; x: number; y: number; h?: number }> = ({ n, x, y, h = 72 }) => {
  const k = h / 72;
  const { ikat } = turus(n);
  return (
    <g pointerEvents="none">
      {Array.from({ length: ikat }, (_, g) => (
        <g key={`i${g}`}>
          <rect x={x + g * 132 * k - 12 * k} y={y - h / 2 - 12 * k} width={112 * k} height={h + 24 * k} rx={14 * k} fill={ACC_TINT} />
          <rect className="kilau" x={x + g * 132 * k - 12 * k} y={y - h / 2 - 12 * k} width={112 * k} height={h + 24 * k} rx={14 * k} fill={SOROT} />
        </g>
      ))}
      {Array.from({ length: n }, (_, i) => {
        const gx = x + Math.floor(i / 5) * 132 * k;
        const j = i % 5;
        const w = ((i * 7) % 5) - 2;
        const d = j < 4 ? `M ${gx + (8 + j * 24 + w * 0.6) * k} ${y - h / 2 + w * k} q ${w * k} ${h / 2} ${-w * 0.5 * k} ${h}` : `M ${gx - 4 * k} ${y + h / 2 - 10 * k} q ${46 * k} ${-20 * k} ${96 * k} ${-(h - 20 * k)}`;
        return <path key={i} d={d} pathLength={1} className="gores" fill="none" stroke={j === 4 ? ACC : '#3b3a38'} strokeWidth={6.5 * k} strokeLinecap="round" />;
      })}
    </g>
  );
};

const T = { y: 226, head: 60, c1: 196, c2: 556 };
const trh = (n: number) => Math.min(156, 630 / n);
export const barisTabel = (n: number, y: number) => {
  const c = Math.floor((y - T.y - T.head) / trh(n));
  return c >= 0 && c < n ? c : null;
};
export const slotTabel = (n: number, c: number) => ({ x: ISI.x + 350, y: T.y + T.head + (c + 0.5) * trh(n) });

export const AlasTabel: React.FC<{ n: number }> = ({ n }) => {
  const h = trh(n);
  const y1 = T.y + T.head;
  const end = y1 + n * h;
  const X = ISI.x;
  return (
    <>
      <path d={`M ${X} ${y1} V ${T.y + 14} q 0 -14 14 -14 H ${X + ISI.w - 14} q 14 0 14 14 V ${y1} Z`} fill={ACC_TINT} />
      <rect x={X} y={T.y} width={ISI.w} height={end - T.y} rx={14} fill="none" stroke={LINE} strokeWidth={2.5} />
      <path d={[T.c1, T.c2].map((x) => `M ${X + x} ${T.y} V ${end}`).join(' ') + Array.from({ length: n - 1 }, (_, c) => ` M ${X} ${y1 + (c + 1) * h} H ${X + ISI.w}`).join('')} stroke={LINE} strokeWidth={2.5} fill="none" />
    </>
  );
};
export const TabelView: React.FC<ViewProps & { tutup?: boolean; buka?: number[]; onBuka?: (c: number) => void }> = ({ cats, counts, onAdd, tutup, buka = [], onBuka }) => {
  const n = cats.length;
  const h = trh(n);
  const y1 = T.y + T.head;
  const X = ISI.x;
  return (
    <>
      {(
        [
          ['Nama', T.c1 / 2],
          ['Turus', (T.c1 + T.c2) / 2],
          ['Banyaknya', (T.c2 + ISI.w) / 2],
        ] as const
      ).map(([t, x]) => (
        <Teks key={t} x={X + x} y={T.y + T.head / 2 + 1} size={26} weight={700} color={ACC}>
          {t}
        </Teks>
      ))}
      {cats.map((k, c) => {
        const y = y1 + (c + 0.5) * h;
        const shut = tutup && !buka.includes(c);
        return (
          <g key={k}>
            <Stiker id={k} x={X + T.c1 / 2} y={y - 16} size={Math.min(80, h - 60)} />
            <Teks x={X + T.c1 / 2} y={y + h / 2 - 24} size={24} weight={700} color={INK}>
              {NAMA[k]}
            </Teks>
            <Turus n={counts[c]} x={X + T.c1 + 26} y={y} />
            {onAdd && <Bulat x={X + T.c2 - 40} y={y} sign="+" r={30} label={`Tambah turus ${NAMA[k]}`} onClick={() => onAdd(c)} />}
            {tutup ? (
              <g onClick={() => onBuka?.(c)} style={{ cursor: 'pointer' }} role="button" aria-label={`Buka banyaknya ${NAMA[k]}`}>
                <rect x={X + T.c2 + 26} y={y - 46} width={ISI.w - T.c2 - 52} height={92} rx={12} fill={shut ? ACC_TINT : '#fff'} stroke={ACC} strokeOpacity={shut ? 0.5 : 0} strokeWidth={2.5} strokeDasharray="9 9" />
                {shut ? (
                  <Teks x={X + (T.c2 + ISI.w) / 2} y={y + 2} size={46} weight={700} color={ACC}>
                    ?
                  </Teks>
                ) : (
                  <Angka x={X + (T.c2 + ISI.w) / 2} y={y + 2} n={counts[c]} size={60} color={ACC} className="pop-in" />
                )}
              </g>
            ) : (
              <Angka x={X + (T.c2 + ISI.w) / 2} y={y + 2} n={counts[c]} size={60} color={counts[c] ? ACC : '#c9c5be'} />
            )}
          </g>
        );
      })}
    </>
  );
};

/* ------------------------------------------------------------- diagram */
/** Boxes per kind: 7, or 10 once something needs more. */
export const banyakSel = (counts: number[]) => (Math.max(0, ...counts) > 7 ? 10 : 7);
const G = { base: 822, top: 252, left: ISI.x + 48, side: ISI.x + 156 };
/** Centre and size of box i of kind c; the rack and the flights use the same numbers. */
export function sel(n: number, R: number, arah: Arah, c: number, i: number) {
  if (arah === 'tegak') {
    const size = (G.base - G.top) / R;
    const pitch = (ISI.w - 48) / n;
    return { x: G.left + (c + 0.5) * pitch, y: G.base - (i + 0.5) * size, size };
  }
  const size = Math.min(84, (ISI.w - 160) / R);
  const pitch = Math.min(150, 600 / n);
  return { x: G.side + (i + 0.5) * size, y: G.top + 4 + (c + 0.5) * pitch, size };
}
export function jenisDi(n: number, arah: Arah, x: number, y: number) {
  const c = arah === 'tegak' ? Math.floor((x - G.left) / ((ISI.w - 48) / n)) : Math.floor((y - G.top - 4) / Math.min(150, 600 / n));
  return c >= 0 && c < n ? c : null;
}

export const AlasDiagram: React.FC<{ counts: number[]; arah: Arah; lit?: number[]; hitung?: number }> = ({ counts, arah, lit = [], hitung = 0 }) => {
  const n = counts.length;
  const R = banyakSel(counts);
  const before = (c: number) => counts.slice(0, c).reduce((a, b) => a + b, 0);
  return (
    <>
      {counts.map((m, c) =>
        Array.from({ length: R }, (_, i) => {
          const s = sel(n, R, arah, c, i);
          const on = i < m && lit.includes(c) && (!hitung || before(c) + i < hitung);
          return <rect key={`${c}-${i}`} x={s.x - s.size / 2 + 2} y={s.y - s.size / 2 + 2} width={s.size - 4} height={s.size - 4} rx={9} fill={on ? SOROT : i < m ? '#fff' : FAINT} stroke={LINE} strokeWidth={2} />;
        }),
      )}
      <path d={arah === 'tegak' ? `M ${G.left - 8} ${G.base + 4} H ${ISI.x + ISI.w}` : `M ${G.side - 4} ${G.top} V ${G.top + 8 + n * Math.min(150, 600 / n)}`} stroke={SOFT} strokeWidth={3} strokeLinecap="round" />
    </>
  );
};
export const DiagramView: React.FC<ViewProps & { arah: Arah; lit?: number[] }> = ({ cats, counts, baru, onAdd, onBack, arah, lit = [] }) => {
  const n = cats.length;
  const R = banyakSel(counts);
  const tegak = arah === 'tegak';
  return (
    <>
      {Array.from({ length: R }, (_, i) => {
        const s = sel(n, R, arah, n - 1, i);
        return (
          <Teks key={i} x={tegak ? ISI.x + 16 : s.x} y={tegak ? s.y : G.top + 26 + n * Math.min(150, 600 / n)} size={22}>
            {i + 1}
          </Teks>
        );
      })}
      {cats.map((k, c) => (
        <g key={k}>
          <g onClick={onAdd && (() => onAdd(c))} style={{ cursor: onAdd ? 'pointer' : undefined }} role={onAdd ? 'button' : undefined} aria-label={onAdd && `Tambah gambar ${NAMA[k]}`}>
            {Array.from({ length: R }, (_, i) => {
              const s = sel(n, R, arah, c, i);
              return <rect key={i} x={s.x - s.size / 2} y={s.y - s.size / 2} width={s.size} height={s.size} fill="transparent" />;
            })}
            <Teks x={tegak ? sel(n, R, arah, c, 0).x : G.side - 14} y={tegak ? G.base + 36 : sel(n, R, arah, c, 0).y} anchor={tegak ? 'middle' : 'end'} size={27} weight={700} color={lit.includes(c) ? ACC : INK}>
              {NAMA[k]}
            </Teks>
          </g>
          {Array.from({ length: counts[c] }, (_, i) => {
            const s = sel(n, R, arah, c, i);
            return (
              <g key={i} onClick={onBack && (() => onBack(c, i))} style={{ cursor: onBack ? 'pointer' : undefined }}>
                <rect x={s.x - s.size / 2} y={s.y - s.size / 2} width={s.size} height={s.size} fill="transparent" />
                <Stiker id={k} x={s.x} y={s.y} size={s.size * 0.82} baru={baru === c && i === counts[c] - 1} />
              </g>
            );
          })}
        </g>
      ))}
    </>
  );
};
