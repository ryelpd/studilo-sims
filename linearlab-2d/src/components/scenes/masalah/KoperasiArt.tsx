import React from 'react';
import type { Frac } from '../../../math/fraction';
import type { KoperasiParams, Receipt } from '../../../math/scenarios';
import type { MasalahDerived } from '../../../store/modelStore';
import type { Var } from '../../../math/spldv';
import { ArtState, approxWidth, iconRun, numStr, productText, sameValue, valueText, weightedSum } from './artModel';
import { ArtHeader, BAD, CheckMark, EQ_COLOR, GLYPH, GOOD, INK, LINE, MUTED, Notebook, Pencil, StatementFooter, VAR_COLOR, ValueTag, VarBadge } from './artKit';

/* Koperasi Sekolah: price shelf with "?" tags + two illustrated receipts. */

const BOOK_COLORS = ['#2563eb', '#0891b2', '#7c3aed', '#db2777', '#16a34a', '#ea580c', '#0d9488', '#4f46e5'];

const ItemRow: React.FC<{
  x: number;
  y: number;
  w: number;
  n: number;
  kind: 'buku' | 'pensil';
  price: Frac | null;
  /** variable whose coefficient this count becomes (shown from step 2) */
  v?: Var;
}> = ({ x, y, w, n, kind, price, v }) => {
  const run = iconRun(n, 8, 5);
  const step = kind === 'buku' ? 32 : 22;
  const icons: React.ReactNode[] = [];
  for (let k = 0; k < run.icons; k++) {
    const ix = x + k * step;
    icons.push(
      kind === 'buku' ? (
        <Notebook key={k} x={ix} y={y + 4} w={26} h={34} color={BOOK_COLORS[k % BOOK_COLORS.length]} />
      ) : (
        <Pencil key={k} x={ix + 2} y={y} w={12} h={42} />
      ),
    );
  }
  const endX = x + run.icons * step;
  const sub = price ? productText(n, { kind: 'price' }, price) : null;
  return (
    <g>
      {icons}
      {run.icons === 0 && (
        <text x={x} y={y + 30} fontSize={20} fontWeight={700} fill={run.valid ? MUTED : BAD}>
          {run.valid ? 'tidak ada' : '?'}
        </text>
      )}
      {run.capped && run.icons > 0 && (
        <text x={endX + 2} y={y + 30} fontSize={22} fontWeight={800} fill={MUTED}>
          …
        </text>
      )}
      <text x={x} y={y + 64} fontSize={15} fontWeight={700} fill={MUTED}>
        {kind === 'buku' ? 'Buku tulis' : 'Pensil'}
      </text>
      <text x={x + w} y={y + 30} fontSize={30} fontWeight={900} fill={run.valid ? (v ? VAR_COLOR[v] : INK) : BAD} textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {run.label}
      </text>
      {v && !sub && (
        <g>
          <VarBadge x={x + w - approxWidth(run.label, 30) - 22} y={y + 20} v={v} r={12} />
          <text x={x + w} y={y + 56} fontSize={13} fontWeight={700} fill={VAR_COLOR[v]} textAnchor="end">
            koefisien {v}
          </text>
        </g>
      )}
      {sub && (
        <text x={x + w} y={y + 60} fontSize={15} fontWeight={700} fill={GOOD} textAnchor="end">
          {sub.expr} = {valueText({ kind: 'price' }, sub.result)}
        </text>
      )}
    </g>
  );
};

const ReceiptCard: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  r: Receipt;
  i: 0 | 1;
  art: ArtState;
  prices: [Frac, Frac] | null;
  coefVars: [Var | undefined, Var | undefined] | null;
}> = ({
  x,
  y,
  w,
  h,
  r,
  i,
  art,
  prices,
  coefVars,
}) => {
  const color = EQ_COLOR[i];
  const teeth = 14;
  const tw = w / teeth;
  let zig = `M${x} ${y + 18}a18 18 0 0 1 18 -18H${x + w - 18}a18 18 0 0 1 18 18V${y + h}`;
  for (let k = teeth; k > 0; k--) zig += `L${x + (k - 0.5) * tw} ${y + h - 12}L${x + (k - 1) * tw} ${y + h}`;
  zig += 'z';
  const total = prices ? weightedSum([r.buku, r.pensil], prices) : null;
  const totalOk = total ? sameValue(total, r.total) : null;
  return (
    <g>
      <path d={zig} fill="url(#ma-receipt)" stroke={LINE} strokeWidth={1.5} filter="url(#ma-shadow)" />
      <path d={`M${x} ${y + 18}a18 18 0 0 1 18 -18H${x + w - 18}a18 18 0 0 1 18 18v4H${x}z`} fill={color} />
      <text x={x + 24} y={y + 52} fontSize={22} fontWeight={900} fill={color} letterSpacing={1}>
        STRUK {i + 1}
      </text>
      <text x={x + w - 24} y={y + 52} fontSize={13} fontWeight={700} fill={MUTED} textAnchor="end" letterSpacing={1}>
        KOPERASI SEKOLAH
      </text>
      <line x1={x + 20} x2={x + w - 20} y1={y + 68} y2={y + 68} stroke="#cbd5e1" strokeWidth={2} strokeDasharray="6 6" />
      <ItemRow x={x + 24} y={y + 80} w={w - 48} n={r.buku} kind="buku" price={prices?.[0] ?? null} v={coefVars?.[0]} />
      <ItemRow x={x + 24} y={y + 158} w={w - 48} n={r.pensil} kind="pensil" price={prices?.[1] ?? null} v={coefVars?.[1]} />
      <line x1={x + 20} x2={x + w - 20} y1={y + 238} y2={y + 238} stroke="#cbd5e1" strokeWidth={2} strokeDasharray="6 6" />
      <text x={x + 24} y={y + 276} fontSize={18} fontWeight={800} fill={MUTED} letterSpacing={1}>
        TOTAL
      </text>
      <text x={x + w - (totalOk === null ? 24 : 56)} y={y + 280} fontSize={32} fontWeight={900} fill={INK} textAnchor="end" style={{ fontVariantNumeric: 'tabular-nums' }}>
        Rp{numStr(r.total)}
      </text>
      {totalOk !== null && <CheckMark x={x + w - 34} y={y + 269} ok={totalOk} />}
      <StatementFooter art={art} i={i} x={x + 18} y={y + 298} w={w - 36} />
    </g>
  );
};

export const KoperasiArt: React.FC<{ d: MasalahDerived; art: ArtState; p: KoperasiParams }> = ({ d, art, p }) => {
  const [qBuku, qPensil] = d.model.unknowns;
  const prices = art.values;
  const vBuku = art.varOf[qBuku.id];
  const vPensil = art.varOf[qPensil.id];
  // from step 2 the counts on the receipts are the coefficients of x and y
  const coefVars: [Var | undefined, Var | undefined] | null = art.step >= 2 ? [vBuku, vPensil] : null;
  return (
    <g>
      <ArtHeader title="Koperasi Sekolah" glyph={GLYPH.basket} art={art} />
      {/* price shelf */}
      <g>
        <rect x={0} y={66} width={1000} height={124} rx={24} fill="url(#ma-paper)" stroke={LINE} strokeWidth={1.5} filter="url(#ma-shadow)" />
        <rect x={0} y={172} width={1000} height={18} rx={9} fill="#e2e8f0" />
        <text x={26} y={96} fontSize={14} fontWeight={800} fill={MUTED} letterSpacing={1.2}>
          DAFTAR HARGA SATUAN
        </text>
        {/* notebook product */}
        <g>
          <Notebook x={34} y={108} w={44} h={58} color="#2563eb" />
          <Notebook x={52} y={112} w={44} h={58} color="#7c3aed" />
          <text x={116} y={136} fontSize={24} fontWeight={800} fill={INK}>
            1 buku tulis
          </text>
          <text x={116} y={160} fontSize={14} fontWeight={600} fill={MUTED}>
            harga per buah
          </text>
          <ValueTag x={262} y={138} q={qBuku} value={prices?.[0] ?? null} v={vBuku} w={200} waiting={art.step === 1} />
        </g>
        {/* pencil product */}
        <g>
          <g transform="translate(548 104) rotate(18)">
            <Pencil x={0} y={0} w={16} h={62} />
          </g>
          <g transform="translate(568 104) rotate(18)">
            <Pencil x={0} y={0} w={16} h={62} />
          </g>
          <text x={616} y={136} fontSize={24} fontWeight={800} fill={INK}>
            1 pensil
          </text>
          <text x={616} y={160} fontSize={14} fontWeight={600} fill={MUTED}>
            harga per buah
          </text>
          <ValueTag x={740} y={138} q={qPensil} value={prices?.[1] ?? null} v={vPensil} w={200} waiting={art.step === 1} />
        </g>
      </g>
      <ReceiptCard x={10} y={214} w={470} h={398} r={p.s1} i={0} art={art} prices={prices} coefVars={coefVars} />
      <ReceiptCard x={520} y={214} w={470} h={398} r={p.s2} i={1} art={art} prices={prices} coefVars={coefVars} />
    </g>
  );
};
