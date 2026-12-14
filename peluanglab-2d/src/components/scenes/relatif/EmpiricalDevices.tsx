import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { EMPIRICAL_ART, EmpiricalPiece, SpinnerWheel, angleInSector, sectorAt, type EmpiricalItem } from '../../devices/DeviceArt';
import { EMPIRICAL_INFO, RODA_SECTORS } from '../../../math/empiris';
import { fmtNum } from '../../../math/fraction';

/* ============================================================================
 * Modul 3 empirical devices on the table: the thumbtack / bottle cap tossed up,
 * tumbling and landing in its pose (generated art layers), and the spinner
 * with unequal sectors (SpinnerWheel weights) spinning to its sector.
 * ========================================================================== */

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Local 0→1 animation clock restarted whenever `nonce` changes. */
function useToss(nonce: number, dur: number, onSettled?: () => void) {
  const [t, setT] = useState(1);
  const first = useRef(nonce);
  const cb = useRef(onSettled);
  cb.current = onSettled;
  useEffect(() => {
    if (nonce === first.current) return;
    setT(0);
  }, [nonce]);
  useFrame(
    (dt) => {
      setT((v) => {
        const nv = Math.min(1, v + dt / dur);
        if (nv >= 1 && v < 1) queueMicrotask(() => cb.current?.());
        return nv;
      });
    },
    t < 1,
  );
  return t;
}

const Pill: React.FC<{ x: number; y: number; text: string; tone?: 'plain' | 'green' }> = ({ x, y, text, tone = 'plain' }) => {
  const w = Math.max(150, text.length * 12.5 + 40);
  return (
    <g>
      <rect x={x - w / 2} y={y - 22} width={w} height={44} rx={22} fill={tone === 'green' ? '#dcfce7' : '#ffffff'} stroke={tone === 'green' ? '#86efac' : '#e2e8f0'} strokeWidth={2} filter="url(#soft-shadow)" />
      <text x={x} y={y + 1} textAnchor="middle" dominantBaseline="middle" fontSize={21} fontWeight={800} fill={tone === 'green' ? '#14532d' : '#0f172a'}>
        {text}
      </text>
    </g>
  );
};

/** Thumbtack / bottle cap toss inside the box (x, y, w, h). cat: 0 = telentang, 1 = the other pose. */
export const EmpiricalToss: React.FC<{
  item: EmpiricalItem;
  cat: number | null;
  nonce: number;
  batching: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  onSettled?: () => void;
}> = ({ item, cat, nonce, batching, x, y, w, h, onSettled }) => {
  const t = useToss(nonce, 1.25, onSettled);
  const running = t < 1;
  const info = EMPIRICAL_INFO[item];
  const legendW = 120;
  const cx = x + (w - legendW) / 2;
  const floor = y + h - 86;
  const size = Math.min(180, (w - legendW) * 0.5);
  const up = cat === null ? true : cat === 0;
  // flight: rise & fall in the first 80 %, a small bounce after
  const tf = Math.min(1, t / 0.8);
  const lift = running ? (t < 0.8 ? Math.sin(Math.PI * tf) * (h - size - 100) : Math.abs(Math.sin(((t - 0.8) / 0.2) * Math.PI)) * 18) : 0;
  const spin = running ? (1 - easeOut(t)) * 900 : 0;
  const finalRot = cat === null ? 0 : (((nonce * 37) % 13) - 6) * (up ? 0.6 : 1.2);
  const tumbleUp = running && t < 0.8 ? Math.floor(t * 14) % 2 === 0 : up;
  const squash = running && t < 0.8 ? 0.55 + 0.45 * Math.abs(Math.cos(t * Math.PI * 7)) : 1;
  const pieceCy = floor - size * 0.47 - lift;
  return (
    <g>
      {/* table top */}
      <rect x={x + 10} y={floor - 4} width={w - legendW - 20} height={10} rx={5} fill="#e2e8f0" />
      <ellipse cx={cx} cy={floor - 2} rx={size * 0.42 * (1 - (lift / h) * 0.9)} ry={size * 0.07} fill="#0f172a" opacity={0.12} />
      <g transform={`translate(${cx} ${pieceCy}) scale(1 ${squash}) translate(${-cx} ${-pieceCy})`}>
        <EmpiricalPiece item={item} up={tumbleUp} cx={cx} cy={pieceCy} size={size} rot={spin + finalRot} />
      </g>
      {/* legend: the two poses */}
      {[0, 1].map((i) => {
        const ly = y + 40 + i * ((h - 90) / 2);
        const active = !running && cat === i;
        return (
          <g key={i}>
            <rect x={x + w - legendW} y={ly - 30} width={legendW - 4} height={(h - 90) / 2 - 12} rx={16} fill={active ? '#dcfce7' : '#f8fafc'} stroke={active ? '#16a34a' : '#e2e8f0'} strokeWidth={2} />
            <EmpiricalPiece item={item} up={i === 0} cx={x + w - legendW / 2 - 2} cy={ly + 22} size={72} />
            <text x={x + w - legendW / 2 - 2} y={ly + 82} textAnchor="middle" fontSize={17} fontWeight={800} fill={active ? '#14532d' : '#475569'}>
              {i === 0 ? EMPIRICAL_ART[item].upLabel : EMPIRICAL_ART[item].downLabel}
            </text>
          </g>
        );
      })}
      <Pill
        x={cx}
        y={y + h - 30}
        text={batching ? 'Batch berjalan…' : running ? `${info.title} dilempar…` : cat === null ? 'Siap dilempar' : `Hasil: ${info.cats[cat]}`}
        tone={!running && !batching && cat === 0 ? 'green' : 'plain'}
      />
    </g>
  );
};

/** Spinner with unequal sector angles (degrees); `reveal` prints the angles. */
export const UnequalSpinner: React.FC<{
  angles: number[];
  target: number;
  reveal: boolean;
  cat: number | null;
  nonce: number;
  batching: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  onSettled?: () => void;
}> = ({ angles, target, reveal, cat, nonce, batching, x, y, w, h, onSettled }) => {
  const t = useToss(nonce, 1.9, onSettled);
  const running = t < 1;
  const n = RODA_SECTORS.length;
  const heading = useRef(angleInSector(0, n, 0.5, angles));
  const from = useRef(heading.current);
  const to = useRef(heading.current);
  const lastNonce = useRef(nonce);
  if (nonce !== lastNonce.current && cat !== null) {
    lastNonce.current = nonce;
    from.current = heading.current;
    const base = heading.current - (((heading.current % 360) + 360) % 360);
    to.current = base + 3 * 360 + angleInSector(cat, n, ((nonce * 0.618) % 1) * 0.9 + 0.05, angles);
  }
  if (!running && cat !== null) {
    if (sectorAt(to.current, n, angles) === cat) heading.current = to.current;
    else if (sectorAt(heading.current, n, angles) !== cat) heading.current = angleInSector(cat, n, 0.5, angles);
  }
  const angle = running ? from.current + (to.current - from.current) * easeOut(t) : heading.current;
  const r = Math.min(w * 0.42, (h - 70) / 2);
  const cx = x + w / 2;
  const cy = y + r + 6;
  let acc = 0;
  const mids = angles.map((a) => {
    const m = acc + a / 2;
    acc += a;
    return m;
  });
  const label = RODA_SECTORS.map((s, i) => EMPIRICAL_INFO.roda.cats[i] ?? String(s.num));
  return (
    <g>
      <SpinnerWheel sectors={RODA_SECTORS} weights={angles} cx={cx} cy={cy} r={r} angle={angle} highlight={[target]} glow={!running && cat !== null ? cat : undefined} />
      {reveal &&
        mids.map((m, i) => {
          const rr = r * 0.4;
          const lx = cx + rr * Math.sin((m * Math.PI) / 180);
          const ly = cy - rr * Math.cos((m * Math.PI) / 180);
          return (
            <text key={i} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={r * 0.12} fontWeight={800} fill="#ffffff" stroke="#0f172a" strokeOpacity={0.55} strokeWidth={r * 0.02} paintOrder="stroke">
              {fmtNum(angles[i], 0)}°
            </text>
          );
        })}
      <Pill
        x={cx}
        y={y + h - 26}
        text={batching ? 'Batch berjalan…' : running ? 'Roda berputar…' : cat === null ? 'Siap diputar' : `Hasil: ${label[cat]}`}
        tone={!running && !batching && cat === target ? 'green' : 'plain'}
      />
    </g>
  );
};
