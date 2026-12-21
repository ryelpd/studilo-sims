import React, { useEffect } from 'react';
import { SheetItem } from '../../canvas/art';
import { PaperSlip, Pencil, TAPES, Washi } from '../../kit/paper';
import { usePlaceColor } from '../../kit/cards';
import { PLACE, PLACES, comparisonSentence, decompose, formatNumber, type PlaceId } from '../../../math/bilangan';
import { changedPlaces, rolloverAt, ticketWindow } from '../../../math/masalah';
import { getMasalah, setMasalah, setQueue, stepQueue, useMasalah } from '../../../store/masalahStore';
import { VEHICLES } from './data';
import { HAND, MAIN, NumText, PaperButton, SignBadge } from './common';

/* ============================================================================
 * Skenario 3 — Nomor Antrean & Kapasitas.
 *  Bagian A: a queue display (Nano Banana screen sticker, digits drawn on the
 *  dark glass) stepping 387 → … → 402; the digits that change light up and
 *  the ticket strip marks each roll-over of the puluhan / ratusan.
 *  Bagian B: does a crowd of passengers fit in a bus / train carriage?
 * ========================================================================== */

export const AntreanScene: React.FC = () => {
  const mode = useMasalah((s) => s.antMode);
  return mode === 'antrean' ? <QueueTable /> : <CapacityTable />;
};

/* LED colours on the dark screen (brighter versions of the place colours) */
const LED: Record<PlaceId, string> = { ribuan: '#c4b5fd', ratusan: '#93c5fd', puluhan: '#86efac', satuan: '#fdba74' };

const SCREEN = { cx: MAIN.x + 230, cy: 228, size: 450 };

const QueueTable: React.FC = () => {
  const qNow = useMasalah((s) => s.qNow);
  const qStart = useMasalah((s) => s.qStart);
  const qEnd = useMasalah((s) => s.qEnd);
  const playing = useMasalah((s) => s.playing);
  const colorOn = usePlaceColor()('ratusan') !== '#222120';

  // Putar: one number every 0.9 s, stops at the last number
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      if (!stepQueue(1) || getMasalah().qNow >= Math.max(getMasalah().qStart, getMasalah().qEnd)) setMasalah({ playing: false });
    }, 900);
    return () => clearInterval(t);
  }, [playing]);

  const prev = qNow > qStart ? qNow - 1 : null;
  const changed = prev === null ? [] : changedPlaces(prev, qNow);
  const roll = prev === null ? null : rolloverAt(qNow);

  // screen geometry (fractions measured on the sticker)
  const w = SCREEN.size;
  const h = (w * 339) / 371;
  const x0 = SCREEN.cx - w / 2;
  const y0 = SCREEN.cy - h / 2;
  const sx = x0 + 0.235 * w;
  const sw = (0.85 - 0.235) * w;
  const sy = y0 + 0.275 * h;
  const shh = (0.705 - 0.275) * h;
  const digits = String(qNow).split('');
  const places: PlaceId[] = PLACES.map((p) => p.id).slice(4 - digits.length);
  const dw = 70;
  const dx0 = sx + sw / 2 - (digits.length * dw) / 2;

  const tickets = ticketWindow(qStart, qEnd, qNow, 16);
  const tw = (MAIN.w - 15 * 8) / 16;

  return (
    <g>
      {/* the display */}
      <ellipse cx={SCREEN.cx} cy={y0 + h - 8} rx={w * 0.4} ry={12} fill="#3b2a14" opacity={0.2} style={{ filter: 'blur(5px)' }} />
      <SheetItem set="stiker" id="layar_antrean" cx={SCREEN.cx} cy={SCREEN.cy} size={w} />
      <text x={sx + sw / 2} y={sy + 24} textAnchor="middle" dominantBaseline="middle" fontSize={17} fontWeight={800} fill="#cbd5e1" letterSpacing="0.16em" opacity={0.85}>
        NOMOR ANTREAN
      </text>
      {digits.map((d, i) => {
        const p = places[i];
        const hot = changed.includes(p);
        const cx = dx0 + dw * (i + 0.5);
        return (
          <g key={`${qNow}-${i}`}>
            {hot && <rect x={cx - dw / 2 + 4} y={sy + 44} width={dw - 8} height={shh - 58} rx={8} fill={LED[p]} opacity={0.18} className="pop-in" />}
            <text x={cx} y={sy + shh / 2 + 18} textAnchor="middle" dominantBaseline="central" fontSize={104} fontWeight={800} fill={colorOn ? LED[p] : '#f8fafc'} style={{ fontVariantNumeric: 'tabular-nums', filter: hot ? `drop-shadow(0 0 8px ${LED[p]})` : undefined }}>
              {d}
            </text>
          </g>
        );
      })}

      {/* ticket machine: tap to call the next number */}
      <g
        onClick={() => {
          setMasalah({ playing: false });
          stepQueue(1);
        }}
        style={{ cursor: 'pointer' }}
      >
        <ellipse cx={MAIN.x + 560} cy={372} rx={88} ry={11} fill="#3b2a14" opacity={0.22} style={{ filter: 'blur(4px)' }} />
        <SheetItem set="stiker" id="mesin_tiket" cx={MAIN.x + 560} cy={220} size={310} />
        <g transform={`rotate(-4 ${MAIN.x + 560} 412)`}>
          <rect x={MAIN.x + 506} y={386} width={108} height={54} rx={3} fill="#ffffff" filter="url(#soft-shadow)" />
          <text x={MAIN.x + 560} y={414} textAnchor="middle" dominantBaseline="middle" fontSize={26} fontWeight={800} fill="#222120">
            No. {qNow}
          </text>
        </g>
      </g>

      {/* what changed */}
      <PaperSlip x={MAIN.x + 706} y={40} w={398} h={300} kind="lined" tape={TAPES.hijau} seed={41} tilt={0.8} />
      <text x={MAIN.x + 760} y={78} dominantBaseline="middle" fontSize={28} fontWeight={700} fill="#222120" style={{ fontFamily: HAND }}>
        {prev === null ? 'Nomor pertama' : `Dari ${prev} ke ${qNow}`}
      </text>
      {(['ratusan', 'puluhan', 'satuan'] as PlaceId[]).map((p, i) => {
        const a = prev === null ? null : decompose(prev)[p];
        const b = decompose(qNow)[p];
        const hot = changed.includes(p);
        return <ChangeRow key={p} x={MAIN.x + 760} y={128 + i * 52} place={p} a={a} b={b} hot={hot} />;
      })}
      <g pointerEvents="none">
        {roll && roll !== 'satuan' ? (
          <g className="pop-in" key={`roll-${qNow}`}>
            <rect x={MAIN.x + 752} y={274} width={318} height={48} rx={24} fill={PLACE[roll].tint} />
            <Pencil x={MAIN.x + 911} y={298} anchor="middle" size={26} weight={700} color={PLACE[roll].color}>
              {roll === 'puluhan' ? '10 satuan → 1 puluhan baru!' : '10 puluhan → 1 ratusan baru!'}
            </Pencil>
          </g>
        ) : (
          <Pencil x={MAIN.x + 911} y={298} anchor="middle" size={24} color="#78756f">
            {prev === null ? 'Tekan Maju atau ketuk mesin tiket.' : 'Hanya angka satuan yang berganti.'}
          </Pencil>
        )}
      </g>

      {/* controls on the table */}
      <PaperButton x={MAIN.x + 714} y={362} w={120} label="◀ Mundur" size={21} disabled={qNow <= qStart} onClick={() => (setMasalah({ playing: false }), stepQueue(-1))} />
      <PaperButton x={MAIN.x + 846} y={362} w={120} label="Maju ▶" size={21} disabled={qNow >= qEnd} onClick={() => (setMasalah({ playing: false }), stepQueue(1))} />
      <PaperButton x={MAIN.x + 978} y={362} w={126} label={playing ? '❚❚ Jeda' : '▶ Putar'} size={21} primary onClick={() => setMasalah({ playing: !playing, qNow: !playing && qNow >= qEnd ? qStart : qNow })} />

      {/* ticket strip */}
      {tickets.map((n, i) => {
        const x = MAIN.x + i * (tw + 8);
        const cur = n === qNow;
        const r = n > qStart ? rolloverAt(n) : null;
        const mark = r === 'ratusan' || r === 'ribuan' ? PLACE.ratusan.color : r === 'puluhan' ? PLACE.puluhan.color : null;
        return (
          <g key={n} onClick={() => (setMasalah({ playing: false }), setQueue(n))} style={{ cursor: 'pointer' }} opacity={n < qNow ? 0.55 : 1}>
            <rect x={x} y={cur ? 448 : 462} width={tw} height={84} rx={4} fill="#ffffff" stroke={cur ? '#7c3aed' : '#141413'} strokeOpacity={cur ? 1 : 0.1} strokeWidth={cur ? 3.5 : 1.2} filter={cur ? 'url(#card-shadow)' : 'url(#soft-shadow)'} />
            <line x1={x + 6} y1={(cur ? 448 : 462) + 24} x2={x + tw - 6} y2={(cur ? 448 : 462) + 24} stroke="#a3a09a" strokeDasharray="4 4" />
            <text x={x + tw / 2} y={(cur ? 448 : 462) + 13} textAnchor="middle" dominantBaseline="middle" fontSize={11} fontWeight={800} fill="#78756f" letterSpacing="0.08em">
              NO.
            </text>
            <NumText n={n} x={x + tw / 2} y={(cur ? 448 : 462) + 54} size={25} />
            {mark && <rect x={x + 8} y={(cur ? 448 : 462) - 8} width={tw - 16} height={14} rx={2} fill={mark} opacity={0.75} />}
          </g>
        );
      })}
      <g pointerEvents="none">
        <rect x={MAIN.x + 300} y={558} width={22} height={12} rx={2} fill={PLACE.puluhan.color} opacity={0.75} />
        <text x={MAIN.x + 330} y={565} dominantBaseline="middle" fontSize={20} fontWeight={700} fill="#45433f">
          puluhan berganti
        </text>
        <rect x={MAIN.x + 560} y={558} width={22} height={12} rx={2} fill={PLACE.ratusan.color} opacity={0.75} />
        <text x={MAIN.x + 590} y={565} dominantBaseline="middle" fontSize={20} fontWeight={700} fill="#45433f">
          ratusan berganti
        </text>
      </g>
    </g>
  );
};

const ChangeRow: React.FC<{ x: number; y: number; place: PlaceId; a: number | null; b: number; hot: boolean }> = ({ x, y, place, a, b, hot }) => {
  const color = usePlaceColor();
  const c = color(place);
  return (
    <g pointerEvents="none">
      {hot && <rect x={x - 12} y={y - 22} width={344} height={44} rx={8} fill={PLACE[place].tint} />}
      <text x={x} y={y} dominantBaseline="middle" fontSize={23} fontWeight={800} fill={c}>
        {PLACE[place].label}
      </text>
      <text x={x + 128} y={y} dominantBaseline="middle" fontSize={30} fontWeight={800} fill={c} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {a === null ? '' : `${a} → `}
        {b}
      </text>
      <text x={x + 326} y={y} textAnchor="end" dominantBaseline="middle" fontSize={21} fontWeight={hot ? 800 : 600} fill={hot ? c : '#a3a09a'} style={{ fontFamily: HAND }}>
        {a === null ? '' : hot ? 'berganti' : 'tetap'}
      </text>
    </g>
  );
};

/* ----------------------------------------------------------- Bagian B */

const CapacityTable: React.FC = () => {
  const vehicle = useMasalah((s) => s.vehicle);
  const pass = useMasalah((s) => s.passengers);
  const cap = useMasalah((s) => s.capacity);
  const checked = useMasalah((s) => s.capChecked);
  const v = VEHICLES[vehicle];
  const op = pass < cap ? '<' : pass > cap ? '>' : '=';
  const bar = { x: MAIN.x + 150, w: MAIN.w - 190 };
  const bx = (n: number) => bar.x + (Math.min(1000, n) / 1000) * bar.w;
  return (
    <g>
      {/* vehicle with its capacity sign */}
      <ellipse cx={MAIN.x + 250} cy={330} rx={220} ry={16} fill="#3b2a14" opacity={0.2} style={{ filter: 'blur(6px)' }} />
      <SheetItem set="stiker" id={v.sticker} cx={MAIN.x + 250} cy={190} size={500} />
      <g transform={`rotate(-2 ${MAIN.x + 250} 386)`}>
        <PaperSlip x={MAIN.x + 110} y={332} w={280} h={104} tape={TAPES.biru} seed={51} />
        <text x={MAIN.x + 250} y={360} textAnchor="middle" dominantBaseline="middle" fontSize={23} fontWeight={700} fill="#45433f" style={{ fontFamily: HAND }}>
          Kapasitas {v.name}
        </text>
        <NumText n={cap} x={MAIN.x + 250} y={404} size={42} suffix="kursi" />
      </g>

      {/* the waiting crowd */}
      <g pointerEvents="none">
        <ellipse cx={MAIN.x + 650} cy={324} rx={150} ry={14} fill="#3b2a14" opacity={0.2} style={{ filter: 'blur(5px)' }} />
        <SheetItem set="stiker" id="siswa_putri" cx={MAIN.x + 590} cy={206} size={230} />
        <g transform={`translate(${2 * (MAIN.x + 710)} 0) scale(-1 1)`}>
          <SheetItem set="stiker" id="siswa_putra" cx={MAIN.x + 710} cy={206} size={230} />
        </g>
        <SheetItem set="stiker" id="siswa_putra" cx={MAIN.x + 650} cy={226} size={250} />
      </g>
      <g transform={`rotate(1.5 ${MAIN.x + 650} 386)`}>
        <PaperSlip x={MAIN.x + 510} y={332} w={280} h={104} tape={TAPES.merah} seed={52} />
        <text x={MAIN.x + 650} y={360} textAnchor="middle" dominantBaseline="middle" fontSize={23} fontWeight={700} fill="#45433f" style={{ fontFamily: HAND }}>
          Penumpang menunggu
        </text>
        <NumText n={pass} x={MAIN.x + 650} y={404} size={42} suffix="orang" />
      </g>

      {/* compare card */}
      <PaperSlip x={MAIN.x + 838} y={40} w={266} h={396} kind="grid" tape={TAPES.ungu} seed={53} tilt={0.6} />
      <text x={MAIN.x + 971} y={74} textAnchor="middle" dominantBaseline="middle" fontSize={27} fontWeight={700} fill="#222120" style={{ fontFamily: HAND }}>
        Bandingkan
      </text>
      <text x={MAIN.x + 971} y={110} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={700} fill="#78756f">
        penumpang
      </text>
      <NumText n={pass} x={MAIN.x + 971} y={144} size={50} />
      <SignBadge cx={MAIN.x + 971} cy={208} op={checked ? op : '?'} r={32} onClick={() => setMasalah({ capChecked: !checked })} />
      <NumText n={cap} x={MAIN.x + 971} y={270} size={50} />
      <text x={MAIN.x + 971} y={304} textAnchor="middle" dominantBaseline="middle" fontSize={19} fontWeight={700} fill="#78756f">
        kursi
      </text>
      {checked && (
        <text x={MAIN.x + 971} y={336} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={800} fill="#222120" className="pop-in">
          {comparisonSentence(pass, cap)}
        </text>
      )}
      <PaperButton x={MAIN.x + 866} y={362} w={210} h={54} size={21} label={checked ? 'Tutup tanda' : 'Cek tandanya'} primary={!checked} onClick={() => setMasalah({ capChecked: !checked })} />

      {/* bar model on paper */}
      <PaperSlip x={MAIN.x} y={466} w={MAIN.w} h={120} tape={null} seed={54} />
      {[0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].map((t) => (
        <g key={t} pointerEvents="none">
          <line x1={bx(t)} y1={478} x2={bx(t)} y2={566} stroke="#466ea0" strokeOpacity={t % 500 ? 0.14 : 0.3} />
          <text x={bx(t)} y={576} textAnchor="middle" fontSize={14} fontWeight={700} fill="#78756f">
            {formatNumber(t)}
          </text>
        </g>
      ))}
      <text x={MAIN.x + 20} y={502} dominantBaseline="middle" fontSize={21} fontWeight={800} fill="#be185d">
        Penumpang
      </text>
      <rect x={bar.x} y={488} width={bx(pass) - bar.x} height={28} rx={6} fill="#be185d" opacity={0.85} style={{ transition: 'width 400ms' }} />
      <text x={MAIN.x + 20} y={542} dominantBaseline="middle" fontSize={21} fontWeight={800} fill="#0f766e">
        Kursi
      </text>
      <rect x={bar.x} y={528} width={bx(cap) - bar.x} height={28} rx={6} fill="#0f766e" opacity={0.85} style={{ transition: 'width 400ms' }} />
      <Washi cx={MAIN.x + 40} cy={468} w={70} h={20} rot={-30} color={TAPES.kuning} seed={55} />
      <Washi cx={MAIN.x + MAIN.w - 40} cy={468} w={70} h={20} rot={30} color={TAPES.kuning} seed={56} />
    </g>
  );
};
