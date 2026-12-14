import React, { useMemo } from 'react';
import { Pt } from '../../../math/transform';
import { CUSHION_LINE, Cushion, POCKETS, POCKET_R, TABLE, alongPolyline, billiardShot } from '../../../math/scenarios';
import { useGeo } from '../../../store/geoStore';
import { ease } from '../../../store/useAnimation';
import { setKomp, useKomp } from '../../../store/komposisiStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { COLORS, DashLine, Tag, useGraphDrag } from '../../canvas/geoParts';

/* ============================================================================
 * Lintasan Biliar: reflect the target pocket across the chosen cushion(s);
 * the straight line to that image gives the bounce point(s).
 * ========================================================================== */

const FELT = '#2f855a';
const RAIL = '#92400e';
const PATH = '#fde047';

const CUSHION_SEG: Record<Cushion, [Pt, Pt]> = {
  bawah: [{ x: 0, y: 0 }, { x: TABLE.w, y: 0 }],
  atas: [{ x: 0, y: TABLE.h }, { x: TABLE.w, y: TABLE.h }],
  kiri: [{ x: 0, y: 0 }, { x: 0, y: TABLE.h }],
  kanan: [{ x: TABLE.w, y: 0 }, { x: TABLE.w, y: TABLE.h }],
};

const OUTWARD: Record<Cushion, Pt> = { bawah: { x: 0, y: -1 }, atas: { x: 0, y: 1 }, kiri: { x: -1, y: 0 }, kanan: { x: 1, y: 0 } };

const primes = (n: number) => "'".repeat(n);

export const BiliarLayer: React.FC = () => {
  const map = usePlane();
  const ball = useKomp((s) => s.ball);
  const pocket = useKomp((s) => s.pocket);
  const cushions = useKomp((s) => s.cushions);
  const progress = useKomp((s) => s.progress);
  const playing = useKomp((s) => s.playing);
  const helpers = useGeo((s) => s.showHelpers);
  const snapOn = useGeo((s) => s.snap);
  const shot = useMemo(() => billiardShot(ball, pocket, cushions), [ball, pocket, cushions]);
  const P = (p: Pt) => map.toPx(p.x, p.y);
  const S = map.ppu;

  const [rx0, ry0] = P({ x: -0.7, y: TABLE.h + 0.7 });
  const [rx1, ry1] = P({ x: TABLE.w + 0.7, y: -0.7 });
  const [fx0, fy0] = P({ x: 0, y: TABLE.h });
  const [fx1, fy1] = P({ x: TABLE.w, y: 0 });

  const rolling = progress > 0 && (progress < 1 || playing);
  const finished = progress >= 1 && !playing;
  const travel = shot.points.length > 1 ? alongPolyline(shot.points, ease(progress)) : ball;
  const target = POCKETS[pocket];

  const { handlers, active } = useGraphDrag((q) => {
    const x = Math.min(TABLE.w - 0.4, Math.max(0.4, q.x));
    const y = Math.min(TABLE.h - 0.4, Math.max(0.4, q.y));
    setKomp({ ball: { x, y }, progress: 0, playing: false });
  }, snapOn ? 0.5 : 0);

  // sights (diamonds) on the rails
  const sights: Pt[] = [];
  for (let x = 1.5; x < TABLE.w; x += 1.5) if (Math.abs(x - TABLE.w / 2) > 0.1) sights.push({ x, y: -0.36 }, { x, y: TABLE.h + 0.36 });
  for (let y = 1.5; y < TABLE.h; y += 1.5) sights.push({ x: -0.36, y }, { x: TABLE.w + 0.36, y });

  const pathStr = (pts: Pt[]) => pts.map((p) => P(p).join(',')).join(' ');
  // travelled part of the path while rolling
  const travelled = useMemo(() => {
    if (!rolling) return null;
    const out: Pt[] = [shot.points[0]];
    const lens = shot.points.slice(1).map((p, i) => Math.hypot(p.x - shot.points[i].x, p.y - shot.points[i].y));
    const total = lens.reduce((s, l) => s + l, 0) || 1;
    let d = ease(progress) * total;
    for (let i = 0; i < lens.length && d > lens[i]; i++) {
      out.push(shot.points[i + 1]);
      d -= lens[i];
    }
    out.push(travel);
    return out;
  }, [rolling, shot, progress, travel]);

  return (
    <g>
      {/* table */}
      <g pointerEvents="none">
        <rect x={rx0 + 2} y={ry0 + 5} width={rx1 - rx0} height={ry1 - ry0} rx={18} fill="#0f172a" opacity={0.12} />
        <rect x={rx0} y={ry0} width={rx1 - rx0} height={ry1 - ry0} rx={18} fill={RAIL} />
        <rect x={rx0 + 5} y={ry0 + 5} width={rx1 - rx0 - 10} height={ry1 - ry0 - 10} rx={14} fill="none" stroke="#b45309" strokeWidth={2} />
        <rect x={fx0 - 6} y={fy0 - 6} width={fx1 - fx0 + 12} height={fy1 - fy0 + 12} rx={6} fill="#276749" />
        <rect x={fx0} y={fy0} width={fx1 - fx0} height={fy1 - fy0} fill={FELT} />
        {sights.map((s, i) => {
          const [x, y] = P(s);
          return <path key={i} d={`M${x} ${y - 4}L${x + 3} ${y}L${x} ${y + 4}L${x - 3} ${y}Z`} fill="#fef3c7" />;
        })}
      </g>

      {/* chosen cushions */}
      {cushions.map((c, i) => {
        const [a, b] = CUSHION_SEG[c];
        const pa = P(a), pb = P(b);
        const horizontal = c === 'bawah' || c === 'atas';
        // label just outside the rail, at the end away from the bounce point (or the target)
        const ref = shot.problem ? target : shot.points[i + 1] ?? target;
        const along = horizontal ? (ref.x > TABLE.w / 2 ? 0.2 : 0.8) * TABLE.w : (ref.y > TABLE.h / 2 ? 0.22 : 0.78) * TABLE.h;
        const lp = horizontal ? P({ x: along, y: c === 'bawah' ? 0 : TABLE.h }) : P({ x: c === 'kiri' ? 0 : TABLE.w, y: along });
        const off = 0.7 * S + 16;
        return (
          <g key={`${c}${i}`} pointerEvents="none">
            <line x1={pa[0]} y1={pa[1]} x2={pb[0]} y2={pb[1]} stroke={COLORS.helper} strokeWidth={6} strokeLinecap="round" />
            <Tag
              x={horizontal ? lp[0] : lp[0] + (c === 'kiri' ? -off + 10 : off - 10)}
              y={horizontal ? lp[1] + (c === 'bawah' ? off : -off) : lp[1]}
              text={`tepi ${i + 1}: ${CUSHION_LINE[c]}`}
              color={COLORS.helper}
              size={11}
              anchor={horizontal ? 'middle' : c === 'kiri' ? 'end' : 'start'}
            />
          </g>
        );
      })}

      {/* pockets (click to choose the target) */}
      {POCKETS.map((p, i) => {
        const [x, y] = P(p);
        const isTarget = i === pocket;
        return (
          <g
            key={i}
            style={{ cursor: 'pointer' }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => setKomp((s) => ({ pocket: i, progress: 0, playing: false, frameNonce: s.frameNonce + 1 }))}
          >
            <circle cx={x} cy={y} r={Math.max(12, POCKET_R * S + 6)} fill="transparent" />
            <circle cx={x} cy={y} r={POCKET_R * S} fill="#0f172a" stroke={isTarget ? '#facc15' : '#451a03'} strokeWidth={isTarget ? 4 : 2} />
          </g>
        );
      })}

      {/* reflection construction */}
      {helpers && (
        <g pointerEvents="none">
          {shot.virtuals.slice(0, -1).map((v, k) => {
            const n = shot.virtuals.length - 1 - k;
            const [x, y] = P(v);
            return (
              <g key={k}>
                <DashLine from={shot.virtuals[k + 1]} to={v} color={COLORS.helper} opacity={0.7} />
                <circle cx={x} cy={y} r={POCKET_R * S} fill={COLORS.helper} fillOpacity={0.12} stroke={COLORS.helper} strokeWidth={2} strokeDasharray="4 3" />
                <Tag x={x} y={y - POCKET_R * S - 16} text={`T${primes(n)}${n === shot.virtuals.length - 1 ? ' (titik bidik)' : ''}`} color={COLORS.helper} size={11} />
              </g>
            );
          })}
          {/* aim line from the ball to the aim point */}
          {cushions.length > 0 && (
            <>
              <line {...lineProps(P(ball), P(shot.virtuals[0]))} stroke="#fff" strokeWidth={4} opacity={0.5} />
              <line {...lineProps(P(ball), P(shot.virtuals[0]))} stroke={COLORS.helper} strokeWidth={2} strokeDasharray="8 6" />
            </>
          )}
        </g>
      )}

      {/* planned path */}
      {shot.points.length > 1 && (
        <g pointerEvents="none">
          <polyline points={pathStr(shot.points)} fill="none" stroke={shot.valid ? PATH : '#fca5a5'} strokeWidth={3} strokeDasharray={rolling ? '3 6' : shot.valid ? undefined : '8 6'} strokeLinejoin="round" opacity={rolling ? 0.55 : 0.95} />
          {travelled && <polyline points={pathStr(travelled)} fill="none" stroke={PATH} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />}
          {shot.points.slice(1, 1 + shot.angles.length).map((q, i) => {
            const [x, y] = P(q);
            const o = OUTWARD[cushions[i]];
            // label inside the table on the normal: it bisects the V of the bounce (angle in = angle out)
            const horizontal = o.x === 0;
            const a = (shot.angles[i] * Math.PI) / 180;
            const d = horizontal ? Math.min(110, Math.max(26, 26 + 40 * Math.tan(a))) : 64;
            const tx = x - o.x * d;
            const ty = y + o.y * d;
            return (
              <g key={i}>
                <circle cx={x} cy={y} r={6} fill="#fff" stroke={COLORS.helper} strokeWidth={2.4} />
                <Tag x={tx} y={ty} text={`α = ${shot.angles[i].toFixed(1).replace('.', ',')}°`} color="#0f172a" filled={false} size={11} />
              </g>
            );
          })}
        </g>
      )}

      {/* target label */}
      <Tag x={P(target)[0]} y={P(target)[1] + (target.y > 0 ? -POCKET_R * S - 18 : POCKET_R * S + 18)} text="Lubang sasaran" color="#a16207" />

      {/* rolling ball */}
      {rolling && <Ball at={P(travel)} r={0.26 * S} />}
      {finished && shot.valid && (
        <>
          <Ball at={P(target)} r={0.2 * S} opacity={0.75} />
          <Tag x={P(target)[0]} y={P(target)[1] + (target.y > 0 ? POCKET_R * S + 20 : -POCKET_R * S - 20)} text="Masuk lubang!" color="#16a34a" />
        </>
      )}
      {finished && !shot.valid && shot.points.length > 1 && <Ball at={P(shot.points[shot.points.length - 1])} r={0.26 * S} opacity={0.9} />}

      {/* cue ball at the start (drag to move) */}
      <g {...handlers} style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }} opacity={rolling || finished ? 0.45 : 1}>
        <circle cx={P(ball)[0]} cy={P(ball)[1]} r={Math.max(18, 0.4 * S)} fill="transparent" />
        <Ball at={P(ball)} r={0.26 * S} />
        {!rolling && (
          <text x={P(ball)[0]} y={P(ball)[1] + 0.26 * S + 16} fontSize={12} fontWeight={800} fill="#fff" textAnchor="middle" stroke="#14532d" strokeWidth={3} paintOrder="stroke">
            B({fmt(ball.x)}, {fmt(ball.y)})
          </text>
        )}
      </g>
    </g>
  );
};

const fmt = (v: number) => (Number.isInteger(v) ? `${v}` : v.toFixed(1).replace('.', ','));

function lineProps(a: [number, number], b: [number, number]) {
  return { x1: a[0], y1: a[1], x2: b[0], y2: b[1] };
}

const Ball: React.FC<{ at: [number, number]; r: number; opacity?: number }> = ({ at, r, opacity = 1 }) => (
  <g pointerEvents="none" opacity={opacity}>
    <circle cx={at[0] + 1.5} cy={at[1] + 2.5} r={r} fill="#0f172a" opacity={0.25} />
    <circle cx={at[0]} cy={at[1]} r={r} fill="#f8fafc" stroke="#cbd5e1" strokeWidth={1.2} />
    <circle cx={at[0] - r * 0.35} cy={at[1] - r * 0.35} r={r * 0.28} fill="#fff" />
  </g>
);
