import React from 'react';
import { Combine, Hammer, Hand, Search, Volume2 } from 'lucide-react';
import { PLACE, digitInfo, expandedTerms, formatNumber, numberToIndonesianWords, type PlaceId } from '../../../math/bilangan';
import { BLOCK_NAME, ORDER, flexibleReading, isStandard, totalOf, wordTerms, type Blocks } from '../../../math/nilai';
import { sayNumber } from '../../../math/speech';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { INK, PlaceNumeral, usePlaceColor } from '../../kit/cards';
import { setFocus, type NilaiMode } from '../../../store/nilaiStore';
import { Star } from './parts';

/* Paper slips on the upper and lower edge of the table: the big number
   (tap a digit = Kaca Pembesar), the tool-mode card, the Nilai Tempat vs
   Nilai Angka card and the live expanded form. */

export const NUM_SLIP = { x: 315, y: 22, w: 530, h: 178 };

export const NumberSlip: React.FC<{ n: number; focus: PlaceId | null; glow: boolean }> = ({ n, focus, glow }) => {
  const { x, y, w, h } = NUM_SLIP;
  const size = 112;
  const digits = n >= 1000 ? 4 : String(n).length;
  const width = digits * size * 0.62 + (n >= 1000 ? size * 0.24 : 0);
  const right = x + w / 2 + width / 2;
  const words = numberToIndonesianWords(n);
  return (
    <g>
      <PaperSlip x={x} y={y} w={w} h={h} tape={TAPES.biru} seed={4}>
        {glow && <rect x={x + 8} y={y + 8} width={w - 16} height={h - 16} rx={10} fill="#fef3c7" className="pop-in" />}
        <PlaceNumeral n={n} right={right} y={y + 84} size={size} onDigit={(p) => setFocus(p)} active={focus} />
        <text x={x + w / 2} y={y + 156} textAnchor="middle" dominantBaseline="middle" fontSize={words.length > 34 ? 24 : 28} fontWeight={700} fill="#45433f" style={{ fontFamily: 'var(--font-hand)' }} pointerEvents="none">
          {words}
        </text>
        <g className="nl-btn" role="button" aria-label="Dengarkan bilangan" onClick={() => sayNumber(n)}>
          <title>Dengarkan cara membacanya</title>
          <circle cx={x + w - 34} cy={y + 34} r={24} fill="#ffffff" stroke="#2563eb" strokeWidth={2.5} filter="url(#soft-shadow)" />
          <Volume2 x={x + w - 47} y={y + 21} width={26} height={26} color="#2563eb" strokeWidth={2.4} />
        </g>
        {glow && (
          <>
            <Star cx={x + 40} cy={y + 46} r={14} className="nl-twinkle" fill="#f59e0b" />
            <Star cx={x + 70} cy={y + 120} r={9} className="nl-twinkle" fill="#f59e0b" />
          </>
        )}
      </PaperSlip>
    </g>
  );
};

const MODE_INFO: Record<NilaiMode, { title: string; lines: [string, string]; Icon: typeof Hand }> = {
  tambah: { title: 'Mode Tambah', lines: ['Ketuk kolom = tambah', 'Seret keluar = ambil'], Icon: Hand },
  gabung: { title: 'Mode Gabung', lines: ['Ketuk kolom berisi 10+', '10 blok → 1 di kiri'], Icon: Combine },
  pecah: { title: 'Mode Pecah', lines: ['Ketuk lempeng / batang', '1 blok → 10 di kanan'], Icon: Hammer },
};

export const ModeSlip: React.FC<{ mode: NilaiMode }> = ({ mode }) => {
  const x = 25;
  const y = 40;
  const w = 272;
  const h = 146;
  const info = MODE_INFO[mode];
  return (
    <PaperSlip x={x} y={y} w={w} h={h} tape={TAPES.kuning} tilt={-1.4} seed={9}>
      <info.Icon x={x + 20} y={y + 24} width={30} height={30} color="#2563eb" strokeWidth={2.4} />
      <HandTitle x={x + 62} y={y + 40} text={info.title} color="#2563eb" size={30} />
      <Pencil x={x + 20} y={y + 86} size={21}>
        {info.lines[0]}
      </Pencil>
      <Pencil x={x + 20} y={y + 118} size={21}>
        {info.lines[1]}
      </Pencil>
    </PaperSlip>
  );
};

export const KacaSlip: React.FC<{ n: number; blocks: Blocks; focus: PlaceId | null }> = ({ n, blocks, focus }) => {
  const color = usePlaceColor();
  const x = 859;
  const y = 34;
  const w = 276;
  const h = 164;
  return (
    <PaperSlip x={x} y={y} w={w} h={h} tape={focus ? TAPES.oranye : TAPES.kuning} tapeAt="corners" tilt={1.2} seed={13}>
      <Search x={x + 18} y={y + 22} width={28} height={28} color="#45433f" strokeWidth={2.6} />
      <HandTitle x={x + 56} y={y + 37} text="Kaca Pembesar" size={27} color={focus ? PLACE[focus].color : '#f1d678'} />
      {focus ? (
        (() => {
          const d = digitInfo(n, focus);
          const onTable = blocks[focus];
          const c = color(focus);
          return (
            <g className="pop-in" key={focus}>
              <Pencil x={x + 18} y={y + 80} size={20} color="#5b5854">
                Nilai Tempat:
              </Pencil>
              <text x={x + 150} y={y + 80} dominantBaseline="middle" fontSize={25} fontWeight={800} fill={c} pointerEvents="none">
                {PLACE[focus].label}
              </text>
              <Pencil x={x + 18} y={y + 116} size={20} color="#5b5854">
                Nilai Angka:
              </Pencil>
              <text x={x + 150} y={y + 116} dominantBaseline="middle" fontSize={27} fontWeight={800} fill={c} style={{ fontVariantNumeric: 'tabular-nums' }} pointerEvents="none">
                {formatNumber(d.value)}
              </text>
              <Pencil x={x + 20} y={y + 146} size={19} color="#78756f">
                {onTable !== d.digit ? `Di meja: ${onTable} ${BLOCK_NAME[focus].many.split(' ')[0]} = ${formatNumber(onTable * PLACE[focus].value)}` : `angka ${d.digit} × ${formatNumber(PLACE[focus].value)} = ${formatNumber(d.value)}`}
              </Pencil>
            </g>
          );
        })()
      ) : (
        <g>
          <Pencil x={x + 20} y={y + 84} size={21}>
            Ketuk satu angka
          </Pencil>
          <Pencil x={x + 20} y={y + 114} size={21}>
            pada bilangan di tengah
          </Pencil>
          <Pencil x={x + 20} y={y + 144} size={21}>
            untuk melihat nilainya.
          </Pencil>
        </g>
      )}
    </PaperSlip>
  );
};

/** One coloured run of text inside the expanded-form line. */
type Run = { t: string; c?: string; w?: number };

export const ExpandedStrip: React.FC<{ blocks: Blocks }> = ({ blocks }) => {
  const color = usePlaceColor();
  const n = totalOf(blocks);
  const x = 25;
  const y = 878;
  const w = 1110;
  const h = 106;
  const terms = expandedTerms(n);
  const runs: Run[] = [{ t: `${formatNumber(n)} = `, c: INK }];
  terms.forEach((t, i) => runs.push(...(i ? [{ t: ' + ', c: '#78756f' }] : []), { t: formatNumber(t.value), c: color(t.place) }));
  runs.push({ t: ' = ', c: INK });
  wordTerms(n).forEach((t, i) => runs.push(...(i ? [{ t: ' + ', c: '#78756f' }] : []), { t: `${t.digit} ${t.place}`, c: color(t.place) }));

  const std = isStandard(blocks);
  const used = ORDER.filter((p) => blocks[p] > 0);
  const line2: Run[] = [];
  if (!std) {
    line2.push({ t: 'Blok di meja: ', c: '#5b5854' });
    used.forEach((p, i) => line2.push(...(i ? [{ t: ' + ', c: '#78756f' }] : []), { t: `${blocks[p]} ${p}`, c: color(p), w: 700 }));
    line2.push({ t: ' = ', c: '#5b5854' });
    used.forEach((p, i) => line2.push(...(i ? [{ t: ' + ', c: '#78756f' }] : []), { t: formatNumber(blocks[p] * PLACE[p].value), c: color(p), w: 700 }));
    line2.push({ t: ` = ${formatNumber(n)}`, c: INK, w: 700 });
    if (line2.reduce((k, r) => k + r.t.length, 0) < 62) line2.push({ t: '   (Rapikan untuk bentuk baku)', c: '#a3a09a' });
  } else {
    const flex = flexibleReading(n);
    if (flex) line2.push({ t: 'Cara lain membacanya: ', c: '#5b5854' }, { t: flex, c: color('puluhan'), w: 700 });
    else line2.push({ t: 'Tambah blok untuk membentuk bilangan.', c: '#5b5854' });
  }

  return (
    <PaperSlip x={x} y={y} w={w} h={h} kind="lined" tape={TAPES.hijau} tapeAt="sides" seed={31}>
      <Pencil x={x + 64} y={y + 20} size={17} color="#a3a09a">
        Bentuk panjang
      </Pencil>
      <text x={x + 64} y={y + 52} dominantBaseline="middle" fontSize={32} fontWeight={800} style={{ fontVariantNumeric: 'tabular-nums' }} pointerEvents="none">
        {runs.map((r, i) => (
          <tspan key={i} fill={r.c}>
            {r.t}
          </tspan>
        ))}
      </text>
      <text x={x + 64} y={y + 86} dominantBaseline="middle" fontSize={23} style={{ fontFamily: 'var(--font-hand)' }} pointerEvents="none">
        {line2.map((r, i) => (
          <tspan key={i} fill={r.c} fontWeight={r.w ?? 400}>
            {r.t}
          </tspan>
        ))}
      </text>
    </PaperSlip>
  );
};
