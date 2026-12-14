import React, { useId } from 'react';
import type { Frac } from '../../../math/fraction';
import { RELATION_LABEL, relationCardText, type Quantity, type Relation, type TekaParams } from '../../../math/scenarios';
import type { Var } from '../../../math/spldv';
import type { MasalahDerived } from '../../../store/modelStore';
import { ArtState, fracStr, numStr, relationCheckText, valueOk, wrapText } from './artModel';
import { ArtHeader, BAD, Card, CardHeader, CheckMark, EQ_COLOR, GLYPH, GOOD, INK, MUTED, StatementFooter, VAR_COLOR, ValueTag, VarBadge } from './artKit';

/* Teka-teki Umur (two portraits) / Bilangan (two number tiles) + two clue cards. */

const Ayah: React.FC<{ cx: number; cy: number; r: number }> = ({ cx, cy, r }) => {
  const s = r / 92;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`}>
      <circle r={92} fill="url(#ma-portrait)" />
      {/* shoulders + batik shirt */}
      <path d="M-78 92q4 -54 78 -58q74 4 78 58z" fill="#1e3a8a" />
      <path d="M-40 52l40 32l40 -32" fill="none" stroke="#fbbf24" strokeWidth={5} strokeLinejoin="round" />
      {[-52, -24, 24, 52].map((x) => (
        <circle key={x} cx={x} cy={74} r={5} fill="#fbbf24" opacity={0.8} />
      ))}
      <rect x={-14} y={22} width={28} height={22} rx={8} fill="#c68642" />
      {/* head */}
      <ellipse cx={-42} cy={-8} rx={10} ry={14} fill="#c68642" />
      <ellipse cx={42} cy={-8} rx={10} ry={14} fill="#c68642" />
      <ellipse cx={0} cy={-14} rx={42} ry={50} fill="#d9a066" />
      <path d="M-43 -24q-2 -48 43 -50q46 2 43 50q-8 -22 -26 -28q-24 10 -60 28z" fill="#1f2937" />
      <path d="M-43 -30q2 -6 8 -10" stroke="#9ca3af" strokeWidth={3} fill="none" />
      {/* glasses */}
      <g fill="#ffffff" fillOpacity={0.35} stroke="#1f2937" strokeWidth={3.5}>
        <rect x={-34} y={-22} width={28} height={20} rx={7} />
        <rect x={6} y={-22} width={28} height={20} rx={7} />
      </g>
      <path d="M-6 -14h12" stroke="#1f2937" strokeWidth={3} />
      <circle cx={-20} cy={-12} r={3.6} fill="#1f2937" />
      <circle cx={20} cy={-12} r={3.6} fill="#1f2937" />
      <path d="M-30 -30q10 -6 20 0M10 -30q10 -6 20 0" stroke="#1f2937" strokeWidth={3.5} fill="none" strokeLinecap="round" />
      {/* mustache + smile */}
      <path d="M-18 12q9 -8 18 -2q9 -6 18 2q-8 6 -18 2q-10 4 -18 -2z" fill="#1f2937" />
      <path d="M-11 22q11 9 22 0" stroke="#7c2d12" strokeWidth={3} fill="none" strokeLinecap="round" />
    </g>
  );
};

const Budi: React.FC<{ cx: number; cy: number; r: number }> = ({ cx, cy, r }) => {
  const s = r / 92;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${s})`}>
      <circle r={92} fill="url(#ma-portrait2)" />
      {/* school uniform: white shirt, red tie (SD) */}
      <path d="M-70 92q4 -46 70 -50q66 4 70 50z" fill="#ffffff" />
      <path d="M-26 44l26 18l26 -18" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth={2} />
      <path d="M-7 60h14l-4 30h-6z" fill="#dc2626" />
      <rect x={-12} y={26} width={24} height={20} rx={8} fill="#f2c29b" />
      {/* head */}
      <ellipse cx={-40} cy={2} rx={9} ry={12} fill="#f2c29b" />
      <ellipse cx={40} cy={2} rx={9} ry={12} fill="#f2c29b" />
      <circle cx={0} cy={-2} r={42} fill="#f8cfa8" />
      <path d="M-42 -4q-6 -46 42 -46q46 0 42 44q-8 -14 -18 -20q-4 10 -14 4q-6 10 -18 2q-10 10 -34 16z" fill="#3f2a1d" />
      <circle cx={-15} cy={4} r={4.5} fill="#1f2937" />
      <circle cx={15} cy={4} r={4.5} fill="#1f2937" />
      <circle cx={-13.5} cy={2.5} r={1.4} fill="#ffffff" />
      <circle cx={16.5} cy={2.5} r={1.4} fill="#ffffff" />
      <circle cx={-26} cy={16} r={7} fill="#fb7185" opacity={0.35} />
      <circle cx={26} cy={16} r={7} fill="#fb7185" opacity={0.35} />
      <path d="M-14 18q14 14 28 0z" fill="#7c2d12" />
      <path d="M-9 20q9 4 18 0" stroke="#ffffff" strokeWidth={3} />
    </g>
  );
};

/** Big number tile for the bilangan mode. */
const NumberTile: React.FC<{ x: number; y: number; s: number; letter: string; color: string; value: Frac | null; ok: boolean; v?: Var }> = ({
  x,
  y,
  s,
  letter,
  color,
  value,
  ok,
  v,
}) => {
  const text = value ? fracStr(value) : '?';
  const fs = Math.min(84, (s * 1.5) / Math.max(1.6, text.length));
  return (
    <g>
      <rect x={x + 4} y={y + 8} width={s} height={s} rx={30} fill={color} opacity={0.35} />
      <rect x={x} y={y} width={s} height={s} rx={30} fill={value ? (ok ? GOOD : BAD) : color} />
      <rect x={x} y={y} width={s} height={s} rx={30} fill="url(#ma-gloss)" />
      <rect x={x + 10} y={y + 10} width={s - 20} height={s - 20} rx={22} fill="none" stroke="#ffffff" strokeOpacity={0.4} strokeWidth={2} />
      <text x={x + 24} y={y + 42} fontSize={26} fontWeight={900} fill="#ffffff" opacity={0.85}>
        {letter}
      </text>
      <text x={x + s / 2} y={y + s / 2 + fs * 0.38} fontSize={fs} fontWeight={900} fill="#ffffff" textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {text}
      </text>
      {v && <VarBadge x={x + s - 8} y={y + 8} v={v} r={20} />}
    </g>
  );
};

const PersonCard: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  who: 'A' | 'B';
  umur: boolean;
  q: Quantity;
  value: Frac | null;
  v?: Var;
  waiting: boolean;
}> = ({ x, y, w, h, who, umur, q, value, v, waiting }) => {
  const clip = `ma-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const cx = x + 124, cy = y + h / 2;
  return (
    <Card x={x} y={y} w={w} h={h}>
      {umur ? (
        <g>
          <clipPath id={clip}>
            <circle cx={cx} cy={cy} r={96} />
          </clipPath>
          <circle cx={cx} cy={cy + 4} r={100} fill="#0f172a" opacity={0.08} />
          <g clipPath={`url(#${clip})`}>{who === 'A' ? <Ayah cx={cx} cy={cy} r={96} /> : <Budi cx={cx} cy={cy + 10} r={96} />}</g>
          <circle cx={cx} cy={cy} r={96} fill="none" stroke={v ? VAR_COLOR[v] : '#ffffff'} strokeWidth={6} />
          {v && <VarBadge x={cx + 70} y={cy - 70} v={v} r={20} />}
        </g>
      ) : (
        <NumberTile x={cx - 92} y={cy - 92} s={184} letter={who} color={who === 'A' ? '#4f46e5' : '#db2777'} value={value} ok={value ? valueOk(q, value) : true} v={v} />
      )}
      <text x={x + 248} y={y + 104} fontSize={30} fontWeight={900} fill={INK}>
        {umur ? (who === 'A' ? 'Ayah' : 'Budi') : `Bilangan ${who}`}
      </text>
      <text x={x + 248} y={y + 130} fontSize={15} fontWeight={600} fill={MUTED}>
        {umur ? 'umur sekarang' : who === 'A' ? 'bilangan pertama' : 'bilangan kedua'}
      </text>
      <ValueTag x={x + 248} y={y + 178} q={q} value={value} v={v} unit={umur ? 'tahun' : undefined} w={w - 270} waiting={waiting} />
    </Card>
  );
};

const KindIcon: React.FC<{ x: number; y: number; r: Relation; color: string }> = ({ x, y, r, color }) => {
  if (r.kind === 'lalu' || r.kind === 'akan') {
    return (
      <g>
        <rect x={x - 24} y={y - 22} width={48} height={46} rx={9} fill="#ffffff" stroke={color} strokeWidth={2.5} />
        <path d={`M${x - 24} ${y - 13}a9 9 0 0 1 9 -9h30a9 9 0 0 1 9 9v6h-48z`} fill={color} />
        <rect x={x - 14} y={y - 28} width={5} height={12} rx={2} fill={INK} />
        <rect x={x + 9} y={y - 28} width={5} height={12} rx={2} fill={INK} />
        <text x={x} y={y + 18} fontSize={17} fontWeight={900} fill={color} textAnchor="middle">
          {r.kind === 'lalu' ? `−${numStr(r.n)}` : `+${numStr(r.n)}`}
        </text>
      </g>
    );
  }
  const sym = { jumlah: '+', selisih: '−', kelipatan: '×', kombinasi: '∑' }[r.kind];
  return (
    <g>
      <circle cx={x} cy={y} r={24} fill="#ffffff" stroke={color} strokeWidth={2.5} />
      <text x={x} y={y + 10} fontSize={28} fontWeight={900} fill={color} textAnchor="middle">
        {sym}
      </text>
    </g>
  );
};

const ClueCard: React.FC<{ x: number; y: number; w: number; h: number; i: 0 | 1; r: Relation; p: TekaParams; sentence: string; art: ArtState }> = ({
  x,
  y,
  w,
  h,
  i,
  r,
  p,
  sentence,
  art,
}) => {
  const color = EQ_COLOR[i];
  const text = relationCardText(r, p.mode);
  const fs = text.length > 26 ? 22 : 27;
  const ok = art.stmtOk?.[i];
  const lines = wrapText(sentence, 52, ok === undefined ? 2 : 1);
  const check = art.values ? relationCheckText(r, art.values[0], art.values[1]) : null;
  return (
    <Card x={x} y={y} w={w} h={h}>
      <CardHeader x={x} y={y} w={w} color={color} n={(i + 1) as 1 | 2} title={`Petunjuk ${i + 1}`} right={RELATION_LABEL[r.kind]} />
      <KindIcon x={x + 44} y={y + 88} r={r} color={color} />
      <text x={x + 84} y={y + 98} fontSize={fs} fontWeight={900} fill={INK}>
        {text}
      </text>
      {ok !== undefined && <CheckMark x={x + w - 30} y={y + 88} ok={ok} />}
      {lines.map((l, k) => (
        <text key={k} x={x + 84} y={y + 126 + k * 19} fontSize={14.5} fontWeight={600} fill={MUTED}>
          {l}
        </text>
      ))}
      {check && (
        <text x={x + 84} y={y + 147} fontSize={14.5} fontWeight={700} fill={ok ? GOOD : BAD}>
          {check}
        </text>
      )}
      <StatementFooter art={art} i={i} x={x + 16} y={y + h - 58} w={w - 32} size={20} />
    </Card>
  );
};

export const TekaArt: React.FC<{ d: MasalahDerived; art: ArtState; p: TekaParams }> = ({ d, art, p }) => {
  const [qA, qB] = d.model.unknowns;
  const umur = p.mode === 'umur';
  const vals = art.values;
  return (
    <g>
      <ArtHeader title={umur ? 'Teka-teki Umur' : 'Teka-teki Bilangan'} glyph={GLYPH.puzzle} art={art} />
      <PersonCard x={10} y={66} w={480} h={300} who="A" umur={umur} q={qA} value={vals?.[0] ?? null} v={art.varOf[qA.id]} waiting={art.step === 1} />
      <PersonCard x={510} y={66} w={480} h={300} who="B" umur={umur} q={qB} value={vals?.[1] ?? null} v={art.varOf[qB.id]} waiting={art.step === 1} />
      <ClueCard x={10} y={388} w={480} h={224} i={0} r={p.r1} p={p} sentence={d.model.statements[0].sentence} art={art} />
      <ClueCard x={510} y={388} w={480} h={224} i={1} r={p.r2} p={p} sentence={d.model.statements[1].sentence} art={art} />
    </g>
  );
};
