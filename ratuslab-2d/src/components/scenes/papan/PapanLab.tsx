import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { chartCell, neighbours, numberToIndonesianWords } from '../../../math/bilangan';
import { SKIP_COLOR, digitPlaces, hopSeries, type SkipStep } from '../../../math/papan';
import { sayNumber } from '../../../math/speech';
import { useUi } from '../../../store/uiStore';
import { HOP_FLY, getPapan, openFlap, selectCell, useFx, usePapan, type Hop } from '../../../store/papanStore';
import { Sticker } from '../../kit/benda';
import { HandTitle, PaperSlip, Pencil, TAPES } from '../../kit/paper';
import { INK, PlaceNumeral, usePlaceColor } from '../../kit/cards';
import { useFrame, useStage } from '../../canvas/Stage';
import { PapanDefs, RoundBtn, clamp01, ease, lerp } from './parts';
import { BLUE } from './IkatSlips';

/* ============================================================================
 * Sub-Lab 1B — Papan 100 Interaktif. A 10 × 10 hundred chart printed on a big
 * sheet taped to the table. Tap (or slide a finger over) a number to light it
 * and hear its name; its neighbours show as a plus (kiri −1, kanan +1,
 * atas −10, bawah +10). +1 / +2 / +5 / +10 light a skip-count series; Loncat
 * lets the mascot hop along it. Peek Mode hides numbers under paper flaps.
 * ========================================================================== */

export const WORLD_PAPAN = { w: 1400, h: 1000 };
const SHEET = { x: 16, y: 14, w: 968, h: 972 };
const GX = 34;
const GY = 32;
const C = 92;

const cellXY = (n: number) => {
  const { row, col } = chartCell(n);
  return { x: GX + col * C, y: GY + row * C };
};
const cellCentre = (n: number): [number, number] => {
  const p = cellXY(n);
  return [p.x + C / 2, p.y + C / 2];
};

const SKIP_HINT: Record<SkipStep, string> = {
  1: 'Maju satu kotak setiap loncatan.',
  2: 'Ujungnya 2, 4, 6, 8, 0 (genap).',
  5: 'Ujungnya selalu 5 atau 0.',
  10: 'Turun 1 baris, satuannya tetap!',
};

/* ------------------------------------------------------------------ cell */

const CellDigits: React.FC<{ n: number; x: number; y: number; ink?: string }> = ({ n, x, y, ink }) => {
  const color = usePlaceColor();
  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={n === 100 ? 36 : 40} fontWeight={800} style={{ fontVariantNumeric: 'tabular-nums' }} pointerEvents="none">
      {digitPlaces(n).map((d, i) => (
        <tspan key={i} fill={ink ?? color(d.place)}>
          {d.d}
        </tspan>
      ))}
    </text>
  );
};

const Flap: React.FC<{ n: number; opening?: boolean }> = ({ n, opening }) => {
  const { x, y } = cellXY(n);
  const i = 5;
  const tilt = ((n * 37) % 7) - 3;
  return (
    <g className={opening ? 'pp-flap-open' : undefined} transform={`rotate(${tilt * 0.4} ${x + C / 2} ${y + C / 2})`} pointerEvents="none" data-pp-flap={n}>
      <path d={`M ${x + i} ${y + i} H ${x + C - i} V ${y + C - i - 16} L ${x + C - i - 16} ${y + C - i} H ${x + i} Z`} fill="#fffaf0" stroke="#141413" strokeOpacity={0.12} strokeWidth={1.2} filter="url(#soft-shadow)" />
      <path d={`M ${x + C - i} ${y + C - i - 16} L ${x + C - i - 16} ${y + C - i - 16} L ${x + C - i - 16} ${y + C - i} Z`} fill="#ece5d6" />
      <rect x={x + C / 2 - 18} y={y + i - 5} width={36} height={12} fill={TAPES.kuning} transform={`rotate(${-tilt} ${x + C / 2} ${y + i})`} />
      <text x={x + C / 2} y={y + C / 2 + 3} textAnchor="middle" dominantBaseline="central" fontSize={38} fontWeight={700} fill="#c9c2b4" style={{ fontFamily: 'var(--font-hand)' }}>
        ?
      </text>
    </g>
  );
};

/* ------------------------------------------------------------- the chart */

const NB_LABEL: Array<{ k: 'kiri' | 'kanan' | 'atas' | 'bawah'; t: string }> = [
  { k: 'kiri', t: '−1' },
  { k: 'kanan', t: '+1' },
  { k: 'atas', t: '−10' },
  { k: 'bawah', t: '+10' },
];

const Chart: React.FC = () => {
  const map = useStage();
  const sel = usePapan((s) => s.sel);
  const skip = usePapan((s) => s.skip);
  const fromSel = usePapan((s) => s.fromSel);
  const hidden = usePapan((s) => s.hidden);
  const hop = useFx((s) => s.hop);
  const opening = useFx((s) => s.opening);
  const colorOn = useUi((s) => s.colorCode);
  const [, force] = useState(0);
  const series = useMemo(() => (hop ? hop.series : skip ? hopSeries(skip, fromSel && sel ? sel : null) : []), [hop, skip, fromSel, sel]);
  const stepNow = hop?.step ?? skip;
  const sc = stepNow ? SKIP_COLOR[stepNow] : null;
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
  const nb = sel ? neighbours(sel) : null;
  const dragRef = useRef<{ last: number | null } | null>(null);

  useEffect(() => {
    if (!opening.length) return;
    const t = setTimeout(() => force((v) => v + 1), 560);
    return () => clearTimeout(t);
  }, [opening]);
  useEffect(() => {
    if (!hop) return;
    const t = setTimeout(() => force((v) => v + 1), HOP_FLY + 20);
    return () => clearTimeout(t);
  }, [hop]);
  const openingNow = opening.filter((o) => Date.now() - o.at < 540);

  const cellAt = (wx: number, wy: number): number | null => {
    const col = Math.floor((wx - GX) / C);
    const row = Math.floor((wy - GY) / C);
    if (col < 0 || col > 9 || row < 0 || row > 9) return null;
    return row * 10 + col + 1;
  };

  const onDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const rect = svg.getBoundingClientRect();
    const toW = (ev: { clientX: number; clientY: number }) => map.toWorld(ev.clientX - rect.left, ev.clientY - rect.top);
    const [wx, wy] = toW(e);
    const n = cellAt(wx, wy);
    if (n === null) return;
    if (getPapan().hidden.includes(n)) {
      openFlap(n);
      return;
    }
    selectCell(n, false);
    dragRef.current = { last: n };
    let moved = false;
    const move = (ev: PointerEvent) => {
      const [mx, my] = toW(ev);
      const m = cellAt(mx, my);
      const d = dragRef.current;
      if (!d || m === null || m === d.last) return;
      moved = true;
      d.last = m;
      if (getPapan().hidden.includes(m)) openFlap(m);
      else selectCell(m, false);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      const d = dragRef.current;
      dragRef.current = null;
      if (d?.last && !getPapan().hidden.includes(d.last)) sayNumber(d.last);
      void moved;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const landed = (i: number) => !hop || i < hop.i || (i === hop.i && performance.now() - hop.at > HOP_FLY);

  return (
    <g>
      <PaperSlip x={SHEET.x} y={SHEET.y} w={SHEET.w} h={SHEET.h} tape={TAPES.biru} tapeAt="corners" tilt={-0.25} seed={3} />
      {/* printed grid */}
      <rect x={GX} y={GY} width={C * 10} height={C * 10} fill="#ffffff" stroke="#334155" strokeOpacity={0.55} strokeWidth={2.5} />
      {Array.from({ length: 9 }, (_, i) => (
        <g key={i} stroke="#334155" strokeOpacity={0.22} strokeWidth={1.4}>
          <line x1={GX + (i + 1) * C} y1={GY} x2={GX + (i + 1) * C} y2={GY + 10 * C} />
          <line x1={GX} y1={GY + (i + 1) * C} x2={GX + 10 * C} y2={GY + (i + 1) * C} />
        </g>
      ))}

      {/* skip-count series: coloured counters on the cells */}
      {sc &&
        series.map((v, i) => {
          const [cx, cy] = cellCentre(v);
          const on = landed(i);
          return (
            <g key={`s${v}`} className="pp-series" data-pp-series={v}>
              {on ? <circle cx={cx} cy={cy} r={39} fill={sc.fill} fillOpacity={0.42} stroke={sc.fill} strokeWidth={3} /> : <circle cx={cx} cy={cy} r={37} fill="none" stroke={sc.fill} strokeOpacity={0.55} strokeWidth={2.5} strokeDasharray="6 6" />}
            </g>
          );
        })}

      {/* neighbours of the chosen number (plus shape) */}
      {sel &&
        nb &&
        NB_LABEL.map(({ k }) => {
          const v = nb[k];
          if (v === null) return null;
          const p = cellXY(v);
          return <rect key={k} x={p.x + 4} y={p.y + 4} width={C - 8} height={C - 8} rx={10} fill="#e0f2fe" fillOpacity={0.6} stroke={BLUE} strokeWidth={3} strokeDasharray="8 6" pointerEvents="none" />;
        })}
      {sel && (
        <rect key={sel} className="pp-cell-pop" x={cellXY(sel).x + 2} y={cellXY(sel).y + 2} width={C - 4} height={C - 4} rx={10} fill="#fef08a" stroke={BLUE} strokeWidth={5} pointerEvents="none" />
      )}

      {/* numbers */}
      {Array.from({ length: 100 }, (_, i) => {
        const n = i + 1;
        const [cx, cy] = cellCentre(n);
        return <CellDigits key={n} n={n} x={cx} y={cy + 1} ink={!colorOn ? INK : undefined} />;
      })}

      {/* operator tags on the shared edges */}
      {sel &&
        nb &&
        NB_LABEL.map(({ k, t }) => {
          if (nb[k] === null || hiddenSet.has(nb[k]!)) return null;
          const [sx, sy] = cellCentre(sel);
          const dx = k === 'kiri' ? -C / 2 : k === 'kanan' ? C / 2 : 0;
          const dy = k === 'atas' ? -C / 2 : k === 'bawah' ? C / 2 : 0;
          const w = t.length > 2 ? 50 : 40;
          return (
            <g key={`t${k}`} pointerEvents="none">
              <rect x={sx + dx - w / 2} y={sy + dy - 14} width={w} height={28} rx={14} fill={BLUE} />
              <text x={sx + dx} y={sy + dy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={18} fontWeight={800} fill="#fff">
                {t}
              </text>
            </g>
          );
        })}

      {/* Peek Mode flaps */}
      {hidden.map((n) => (
        <Flap key={n} n={n} />
      ))}
      {openingNow.map((o) => (
        <Flap key={`o${o.n}-${o.at}`} n={o.n} opening />
      ))}

      <rect x={GX} y={GY} width={C * 10} height={C * 10} fill="transparent" style={{ cursor: 'pointer', touchAction: 'none' }} onPointerDown={onDown} data-pp-grid />
      {hop && <Hopper hop={hop} />}
    </g>
  );
};

/** The mascot hopping along the series (rAF). */
const Hopper: React.FC<{ hop: Hop }> = ({ hop }) => {
  const [, setT] = useState(0);
  const flying = performance.now() - hop.at < HOP_FLY + 40;
  useFrame(() => setT((v) => v + 1), flying);
  const k = clamp01((performance.now() - hop.at) / HOP_FLY);
  const to = cellCentre(hop.series[hop.i]);
  const from: [number, number] = hop.i === 0 ? [to[0], to[1] - 220] : cellCentre(hop.series[hop.i - 1]);
  const e = ease(k);
  const dist = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const lift = Math.sin(Math.PI * k) * Math.min(150, 40 + dist * 0.3);
  const cx = lerp(from[0], to[0], e);
  const cy = lerp(from[1], to[1], e) - lift;
  const w = 74;
  const sq = k >= 1 ? 1 : 1 + Math.sin(Math.PI * k) * 0.08;
  return (
    <g pointerEvents="none">
      <ellipse cx={cx} cy={lerp(from[1], to[1], e) + 28} rx={26 * (1 - lift / 300)} ry={7} fill="#3b2a14" opacity={0.18} style={{ filter: 'blur(2px)' }} />
      <g transform={`translate(${cx} ${cy - 30}) scale(${2 - sq} ${sq})`}>
        <Sticker id="maskot" x={-w / 2} y={-w / 2 - 8} w={w} shadow={false} />
      </g>
    </g>
  );
};

/* ------------------------------------------------------------ side slips */

const SX = 1004;
const SW = 380;

const SelSlip: React.FC = () => {
  const sel = usePapan((s) => s.sel);
  const y = 16;
  const h = 296;
  const words = sel ? numberToIndonesianWords(sel) : '';
  return (
    <PaperSlip x={SX} y={y} w={SW} h={h} tape={TAPES.kuning} tilt={0.8} seed={8}>
      <HandTitle x={SX + 24} y={y + 42} text="Bilangan Terpilih" color="#7dd3fc" size={28} />
      {sel ? (
        <>
          <PlaceNumeral n={sel} right={SX + SW / 2 + (String(sel).length * 120 * 0.62) / 2} y={y + 140} size={120} />
          <text x={SX + SW / 2} y={y + 236} textAnchor="middle" dominantBaseline="middle" fontSize={words.length > 20 ? 27 : 31} fontWeight={700} fill="#45433f" style={{ fontFamily: 'var(--font-hand)' }} pointerEvents="none">
            {words}
          </text>
          <RoundBtn cx={SX + SW - 46} cy={y + 46} r={28} color={BLUE} onClick={() => sayNumber(sel)} label="Dengarkan bilangan">
            <Volume2 x={SX + SW - 46 - 13} y={y + 46 - 13} width={26} height={26} color={BLUE} strokeWidth={2.4} />
          </RoundBtn>
        </>
      ) : (
        <>
          <Pencil x={SX + SW / 2} y={y + 140} size={27} anchor="middle" color="#78756f">
            Ketuk sebuah angka
          </Pencil>
          <Pencil x={SX + SW / 2} y={y + 178} size={27} anchor="middle" color="#78756f">
            di Papan 100.
          </Pencil>
        </>
      )}
    </PaperSlip>
  );
};

const NbSlip: React.FC = () => {
  const sel = usePapan((s) => s.sel);
  const hidden = usePapan((s) => s.hidden);
  const y = 330;
  const h = 330;
  const cx = SX + SW / 2 - 14;
  const cy = y + 196;
  const bw = 88;
  const bh = 62;
  const nb = sel ? neighbours(sel) : null;
  const box = (v: number | null, x: number, yy: number, centre = false, label?: string, lx = 0, ly = 0) => {
    const hide = v !== null && hidden.includes(v);
    return (
      <g
        className={v !== null && !centre ? 'pp-btn' : undefined}
        role={v !== null && !centre ? 'button' : undefined}
        aria-label={v !== null ? `Pilih ${v}` : undefined}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => v !== null && selectCell(v)}
        style={{ cursor: v !== null && !centre ? 'pointer' : 'default' }}
      >
        <rect x={x - bw / 2} y={yy - bh / 2} width={bw} height={bh} rx={10} fill={centre ? '#fef08a' : v === null ? '#f1f0ee' : '#e0f2fe'} stroke={BLUE} strokeWidth={centre ? 4 : 2.5} strokeDasharray={centre || v === null ? undefined : '7 5'} strokeOpacity={v === null ? 0.3 : 1} />
        {v !== null && !hide && <CellDigits n={v} x={x} y={yy + 1} />}
        {v !== null && hide && (
          <text x={x} y={yy + 2} textAnchor="middle" dominantBaseline="central" fontSize={34} fontWeight={700} fill="#a8a29e" style={{ fontFamily: 'var(--font-hand)' }}>
            ?
          </text>
        )}
        {v === null && (
          <text x={x} y={yy + 1} textAnchor="middle" dominantBaseline="middle" fontSize={26} fill="#a8a29e">
            –
          </text>
        )}
        {label && v !== null && (
          <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={800} fill={BLUE}>
            {label}
          </text>
        )}
      </g>
    );
  };
  return (
    <PaperSlip x={SX} y={y} w={SW} h={h} tape={TAPES.biru} tilt={-0.7} seed={15}>
      <HandTitle x={SX + 24} y={y + 40} text="Tetangga" color="#7dd3fc" size={28} />
      {sel && nb ? (
        <g>
          {box(nb.atas, cx, cy - 76, false, '−10', cx + 80, cy - 80)}
          {box(nb.bawah, cx, cy + 76, false, '+10', cx - 80, cy + 80)}
          {box(nb.kiri, cx - 100, cy, false, '−1', cx - 100, cy - 50)}
          {box(nb.kanan, cx + 100, cy, false, '+1', cx + 100, cy + 50)}
          {box(sel, cx, cy, true)}
        </g>
      ) : (
        <>
          <Pencil x={SX + SW / 2} y={y + 150} size={24} anchor="middle" color="#78756f">
            kiri −1 · kanan +1
          </Pencil>
          <Pencil x={SX + SW / 2} y={y + 190} size={24} anchor="middle" color="#78756f">
            atas −10 · bawah +10
          </Pencil>
        </>
      )}
    </PaperSlip>
  );
};

const SkipSlip: React.FC = () => {
  const skip = usePapan((s) => s.skip);
  const fromSel = usePapan((s) => s.fromSel);
  const sel = usePapan((s) => s.sel);
  const peekOn = usePapan((s) => s.peekOn);
  const hidden = usePapan((s) => s.hidden);
  const hop = useFx((s) => s.hop);
  const y = 678;
  const h = 306;
  const step = hop?.step ?? skip;
  const series = hop ? hop.series : step ? hopSeries(step, fromSel && sel ? sel : null) : [];
  const sc = step ? SKIP_COLOR[step] : null;
  const preview = series.slice(0, 5).join(', ') + (series.length > 5 ? ', …' : '');
  return (
    <PaperSlip x={SX} y={y} w={SW} h={h} tape={TAPES.merah} tilt={0.6} seed={19}>
      <HandTitle x={SX + 24} y={y + 40} text="Pola Loncat" color="#f9a8d4" size={28} />
      {step && sc ? (
        <>
          <rect x={SX + 24} y={y + 70} width={78} height={52} rx={12} fill={sc.fill} />
          <text x={SX + 63} y={y + 97} textAnchor="middle" dominantBaseline="middle" fontSize={30} fontWeight={800} fill="#fff">
            +{step}
          </text>
          <text x={SX + 116} y={y + 97} dominantBaseline="middle" fontSize={22} fontWeight={700} fill={sc.ink} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {preview}
          </text>
          {hop ? (
            <text x={SX + 24} y={y + 158} dominantBaseline="middle" fontSize={25} fontWeight={700} fill="#31302d">
              Loncatan ke-<tspan fontWeight={800} fill={sc.ink}>{hop.i + 1}</tspan> → <tspan fontSize={34} fontWeight={800} fill={sc.ink}>{hop.series[hop.i]}</tspan>
            </text>
          ) : (
            <text x={SX + 24} y={y + 158} dominantBaseline="middle" fontSize={23} fontWeight={700} fill="#31302d">
              {series.length} angka menyala
            </text>
          )}
          <Pencil x={SX + 24} y={y + 204} size={22} color="#45433f">
            {SKIP_HINT[step]}
          </Pencil>
        </>
      ) : (
        <>
          <Pencil x={SX + 24} y={y + 100} size={23} color="#78756f">
            Pilih +1, +2, +5 atau +10
          </Pencil>
          <Pencil x={SX + 24} y={y + 136} size={23} color="#78756f">
            lalu tekan Loncat.
          </Pencil>
        </>
      )}
      <Sticker id="maskot" x={SX + SW - 84} y={y + 8} w={64} />
      {peekOn && (
        <text x={SX + 24} y={y + h - 40} dominantBaseline="middle" fontSize={21} fontWeight={700} fill="#78756f">
          Kotak tertutup: <tspan fontWeight={800} fill="#31302d">{hidden.length}</tspan>
        </text>
      )}
    </PaperSlip>
  );
};

export const PapanLab: React.FC = () => (
  <g>
    <PapanDefs />
    <Chart />
    <SelSlip />
    <NbSlip />
    <SkipSlip />
  </g>
);
