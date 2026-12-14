import React from 'react';
import type { TiketParams } from '../../../math/scenarios';
import type { MasalahDerived } from '../../../store/modelStore';
import { ArtState, drawableSplit, fracStr, gridFit, parenStr, numStr, sameValue, valueText, weightedSum } from './artModel';
import { ArtHeader, BAD, Card, CardHeader, CheckMark, Coin, EQ_COLOR, GLYPH, GOOD, INK, LINE, MUTED, Person, StatementFooter, TicketStub, ValueTag } from './artKit';

/* Tiket Wisata: ticket booth with two ticket colours, visitor queue, two total boards. */

export const ADULT = '#7c3aed';
export const CHILD = '#0d9488';

const HAIR = ['#1f2937', '#3f2a1d', '#111827', '#6b4423'];
const SKIN = ['#f2c29b', '#d9a066', '#c68642', '#f1d0b5'];

const Booth: React.FC<{ p: TiketParams }> = ({ p }) => {
  const x = 0, y = 66, w = 330;
  const stripes = 8;
  const sw = w / stripes;
  return (
    <g>
      {/* body */}
      <rect x={x + 14} y={y + 96} width={w - 28} height={450} rx={18} fill="url(#ma-wood)" filter="url(#ma-shadow)" />
      <rect x={x + 14} y={y + 96} width={w - 28} height={450} rx={18} fill="url(#ma-shade)" opacity={0.6} />
      {/* awning */}
      <path d={`M${x} ${y + 20}a20 20 0 0 1 20 -20H${x + w - 20}a20 20 0 0 1 20 20V${y + 64}H${x}z`} fill="#f59e0b" filter="url(#ma-shadow-sm)" />
      {Array.from({ length: stripes }, (_, k) =>
        k % 2 === 1 ? <rect key={k} x={x + k * sw} y={y + 8} width={sw} height={56} fill="#ffffff" opacity={0.9} /> : null,
      )}
      {Array.from({ length: stripes }, (_, k) => (
        <path key={`s${k}`} d={`M${x + k * sw} ${y + 64}a${sw / 2} ${sw / 2} 0 0 0 ${sw} 0z`} fill={k % 2 === 1 ? '#ffffff' : '#f59e0b'} />
      ))}
      {/* name board */}
      <rect x={x + 54} y={y + 104} width={w - 108} height={40} rx={12} fill="#ffffff" />
      <text x={x + w / 2} y={y + 131} fontSize={19} fontWeight={900} fill="#155e75" textAnchor="middle" letterSpacing={2}>
        LOKET TIKET
      </text>
      {/* window with cashier */}
      <rect x={x + 40} y={y + 160} width={w - 80} height={150} rx={14} fill="#e0f2fe" />
      <rect x={x + 40} y={y + 160} width={w - 80} height={150} rx={14} fill="url(#ma-gloss)" />
      <Person x={x + w / 2} y={y + 330} h={150} shirt="#f43f5e" hair="#1f2937" long />
      <rect x={x + 30} y={y + 300} width={w - 60} height={20} rx={6} fill="#164e63" />
      {/* prices */}
      <text x={x + 40} y={y + 350} fontSize={13} fontWeight={800} fill="#cffafe" letterSpacing={1.5}>
        HARGA TIKET
      </text>
      <TicketStub x={x + 40} y={y + 362} w={w - 80} h={70} color={ADULT} title="DEWASA" price={`Rp${numStr(p.hargaDewasa)}`} />
      <TicketStub x={x + 40} y={y + 446} w={w - 80} h={70} color={CHILD} title="ANAK" price={`Rp${numStr(p.hargaAnak)}`} />
      {/* ground */}
      <rect x={x} y={y + 538} width={w} height={8} rx={4} fill="#cbd5e1" />
    </g>
  );
};

const Queue: React.FC<{ x: number; y: number; w: number; h: number; total: number; split: [number, number] | null; failed: string | null }> = ({
  x,
  y,
  w,
  h,
  total,
  split,
  failed,
}) => {
  const fit = gridFit(total, 15, 2, 12);
  const colW = fit.perRow > 0 ? Math.min(46, (w - 40) / fit.perRow) : 0;
  const people: React.ReactNode[] = [];
  let idx = 0;
  for (let r = 0; r < fit.rows; r++) {
    const inRow = Math.min(fit.perRow, fit.shown - r * fit.perRow);
    // back row first (smaller, shifted half a column), front row drawn over it
    const back = fit.rows === 2 && r === 0;
    const left = x + (w - inRow * colW) / 2 + colW / 2 + (back ? colW / 4 : -colW / 4 * (fit.rows === 2 ? 1 : 0));
    const feet = fit.rows === 1 ? y + 272 : y + 200 + r * 72;
    for (let k = 0; k < inRow; k++, idx++) {
      const px = left + k * colW;
      const adult = split ? idx < split[0] : false;
      const scale = fit.rows === 1 ? 1.25 : back ? 0.92 : 1;
      if (!split) people.push(<Person key={idx} x={px} y={feet} h={78 * scale} shirt="#cbd5e1" mystery />);
      else
        people.push(
          <Person
            key={idx}
            x={px}
            y={feet}
            h={(adult ? 92 : 62) * scale}
            shirt={adult ? ADULT : CHILD}
            hair={HAIR[idx % HAIR.length]}
            skin={SKIN[(idx * 3) % SKIN.length]}
            long={idx % 3 === 1}
            ticket={adult ? '#c4b5fd' : '#99f6e4'}
          />,
        );
    }
  }
  return (
    <g>
      {people}
      {fit.hidden > 0 && (
        <text x={x + w - 20} y={y + 112} fontSize={15} fontWeight={700} fill={MUTED} textAnchor="end">
          + {numStr(fit.hidden)} orang lagi
        </text>
      )}
      {fit.rows === 0 && (
        <text x={x + w / 2} y={y + h / 2 + 20} fontSize={20} fontWeight={700} fill={BAD} textAnchor="middle">
          Banyak pengunjung harus bilangan cacah
        </text>
      )}
      {failed && (
        <g>
          <rect x={x + 40} y={y + h / 2 - 20} width={w - 80} height={80} rx={18} fill="#fef2f2" stroke={BAD} strokeWidth={3} filter="url(#ma-shadow)" />
          <text x={x + w / 2} y={y + h / 2 + 12} fontSize={20} fontWeight={900} fill={BAD} textAnchor="middle">
            Tidak bisa digambar!
          </text>
          <text x={x + w / 2} y={y + h / 2 + 40} fontSize={16} fontWeight={700} fill="#7f1d1d" textAnchor="middle">
            {failed}
          </text>
        </g>
      )}
    </g>
  );
};

export const TiketArt: React.FC<{ d: MasalahDerived; art: ArtState; p: TiketParams }> = ({ d, art, p }) => {
  const [qDewasa, qAnak] = d.model.unknowns;
  const vals = art.values;
  const split = drawableSplit(vals, p.pengunjung);
  const failed = vals && !split ? `${fracStr(vals[0])} orang dewasa dan ${fracStr(vals[1])} anak?` : null;
  const QX = 356, QW = 644;
  const visitors = vals ? weightedSum([1, 1], vals) : null;
  const revenue = vals ? weightedSum([p.hargaDewasa, p.hargaAnak], vals) : null;
  return (
    <g>
      <ArtHeader title="Tiket Wisata" glyph={GLYPH.ticket} art={art} />
      <Booth p={p} />
      {/* queue */}
      <Card x={QX} y={66} w={QW} h={300}>
        <text x={QX + 22} y={98} fontSize={14} fontWeight={800} fill={MUTED} letterSpacing={1.2}>
          PENGUNJUNG HARI INI
        </text>
        <rect x={QX + 16} y={340} width={QW - 32} height={8} rx={4} fill={LINE} />
        <g>
          <rect x={QX + 244} y={80} width={13} height={22} rx={3} fill={ADULT} />
          <text x={QX + 264} y={97} fontSize={16} fontWeight={800} fill={INK}>
            Dewasa
          </text>
          <ValueTag x={QX + 334} y={91} q={qDewasa} value={vals?.[0] ?? null} v={art.varOf[qDewasa.id]} w={114} size={18} waiting={art.step === 1} />
          <rect x={QX + 462} y={84} width={11} height={16} rx={3} fill={CHILD} />
          <text x={QX + 479} y={97} fontSize={16} fontWeight={800} fill={INK}>
            Anak
          </text>
          <ValueTag x={QX + 528} y={91} q={qAnak} value={vals?.[1] ?? null} v={art.varOf[qAnak.id]} w={104} size={18} waiting={art.step === 1} />
        </g>
        <Queue x={QX} y={66} w={QW} h={300} total={p.pengunjung} split={split} failed={failed} />
      </Card>
      {/* board 1: visitors */}
      <Card x={QX} y={384} w={312} h={228}>
        <CardHeader x={QX} y={384} w={312} color={EQ_COLOR[0]} n={1} title="Total pengunjung" />
        <Person x={QX + 40} y={512} h={70} shirt={ADULT} />
        <Person x={QX + 66} y={512} h={48} shirt={CHILD} hair="#6b4423" />
        <text x={QX + 94} y={494} fontSize={40} fontWeight={900} fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {numStr(p.pengunjung)}
        </text>
        <text x={QX + 98 + numStr(p.pengunjung).length * 24} y={494} fontSize={17} fontWeight={700} fill={MUTED}>
          orang
        </text>
        {visitors && <CheckMark x={QX + 284} y={482} ok={sameValue(visitors, p.pengunjung)} />}
        <text x={QX + 94} y={520} fontSize={14} fontWeight={700} fill={visitors ? GOOD : MUTED}>
          {vals ? `${fracStr(vals[0])} + ${parenStr(vals[1])} = ${fracStr(visitors!)}` : '1 orang = 1 tiket'}
        </text>
        <StatementFooter art={art} i={0} x={QX + 14} y={548} w={284} size={18} />
      </Card>
      {/* board 2: revenue */}
      <Card x={QX + 332} y={384} w={312} h={228}>
        <CardHeader x={QX + 332} y={384} w={312} color={EQ_COLOR[1]} n={2} title="Total pendapatan" />
        <Coin x={QX + 362} y={478} r={16} />
        <Coin x={QX + 376} y={498} r={16} />
        <text x={QX + 400} y={494} fontSize={30} fontWeight={900} fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>
          Rp{numStr(p.pendapatan)}
        </text>
        {revenue && <CheckMark x={QX + 332 + 286} y={510} ok={sameValue(revenue, p.pendapatan)} r={11} />}
        <text x={QX + 348} y={528} fontSize={12.5} fontWeight={700} fill={revenue ? GOOD : MUTED}>
          {vals
            ? `${parenStr(vals[0])}×${numStr(p.hargaDewasa)} + ${parenStr(vals[1])}×${numStr(p.hargaAnak)} = ${valueText({ kind: 'price' }, revenue!)}`
            : 'harga tiket × banyak tiket, dijumlahkan'}
        </text>
        <StatementFooter art={art} i={1} x={QX + 346} y={548} w={284} size={16} />
      </Card>
    </g>
  );
};
