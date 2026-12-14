import React from 'react';
import { Pt, centroid, fmtDeg, fmtNum } from '../../../math/geom';
import { ANGLE_KEYS, ANGLE_VERT, ElemKey, SIDE_KEYS, SIDE_VERTS, Tri, Vals, isSide, measure } from '../../../math/syarat';
import { AngleMark, SideLabel, SideTicks, VertexName } from '../../canvas/notation';
import { usePlane } from '../../canvas/PlaneCanvas';
import { BAD, ElemStyle, SLATE } from './style';

/* ============================================================================
 * A triangle with automatic congruence notation: locked sides solid with
 * / // /// ticks, locked angles with colour-coded arcs, free sides dashed,
 * an unsatisfied target element in red ("6,2 ≠ 6 cm").
 * ========================================================================== */

export interface TriNotationProps {
  tri: Tri;
  names: [string, string, string];
  color: string;
  locked: ElemKey[];
  styles: Partial<Record<ElemKey, ElemStyle>>;
  /** locked element currently violated (red) */
  bad?: ElemKey | null;
  /** value it should have (for the "≠" label) */
  want?: Vals;
  derived?: ElemKey[];
  labels: boolean;
  /** dash the free sides */
  dashFree?: boolean;
  fillOpacity?: number;
  opacity?: number;
  /** label every side length (free ones in grey) */
  labelFree?: boolean;
}

const sideLabel = (k: ElemKey, m: Vals) => `${fmtNum(m[k])} cm`;

export const TriNotation: React.FC<TriNotationProps> = ({
  tri,
  names,
  color,
  locked,
  styles,
  bad,
  want,
  derived = [],
  labels,
  dashFree = true,
  fillOpacity = 0.13,
  opacity = 1,
  labelFree = true,
}) => {
  const map = usePlane();
  const m = measure(tri);
  const c = centroid(tri);
  const px = tri.map((p) => map.toPx(p.x, p.y));
  const isLocked = (k: ElemKey) => locked.includes(k);

  return (
    <g pointerEvents="none" opacity={opacity}>
      <polygon points={px.map((p) => p.join(',')).join(' ')} fill={color} fillOpacity={fillOpacity} stroke="none" />
      {SIDE_KEYS.map((k) => {
        const [i, j] = SIDE_VERTS[k as 'a' | 'b' | 'c'];
        const lockedSide = isLocked(k);
        const red = bad === k;
        return (
          <line
            key={k}
            x1={px[i][0]}
            y1={px[i][1]}
            x2={px[j][0]}
            y2={px[j][1]}
            stroke={red ? BAD : color}
            strokeWidth={lockedSide ? 3 : 2.2}
            strokeDasharray={!lockedSide && dashFree ? '8 6' : red ? '10 5' : undefined}
            strokeLinecap="round"
          />
        );
      })}
      {/* tick marks on locked sides */}
      {SIDE_KEYS.filter((k) => isLocked(k) && styles[k]).map((k) => {
        const [i, j] = SIDE_VERTS[k as 'a' | 'b' | 'c'];
        return <SideTicks key={k} p={tri[i]} q={tri[j]} count={styles[k]!.count} color={bad === k ? BAD : styles[k]!.color} />;
      })}
      {/* angle arcs */}
      {ANGLE_KEYS.filter((k) => isLocked(k) || derived.includes(k)).map((k) => {
        const v = ANGLE_VERT[k as 'alpha' | 'beta' | 'gamma'];
        const a = tri[(v + 1) % 3], b = tri[(v + 2) % 3];
        const st = styles[k];
        const red = bad === k;
        const col = red ? BAD : st ? st.color : SLATE;
        const text = labels
          ? red && want
            ? `${fmtDeg(m[k])} ≠ ${fmtDeg(want[k])}`
            : fmtDeg(isLocked(k) && want ? want[k] : m[k])
          : undefined;
        return <AngleMark key={k} a={a} v={tri[v]} c={b} count={st?.count ?? 1} color={col} radius={st ? 24 : 18} fill={!!st} label={text} />;
      })}
      {/* side lengths */}
      {labels &&
        SIDE_KEYS.filter((k) => isLocked(k) || labelFree).map((k) => {
          const [i, j] = SIDE_VERTS[k as 'a' | 'b' | 'c'];
          const red = bad === k;
          const st = styles[k];
          const text = red && want ? `${fmtNum(m[k])} ≠ ${fmtNum(want[k])} cm` : sideLabel(k, isLocked(k) && want ? want : m);
          return <SideLabel key={k} p={tri[i]} q={tri[j]} inside={c} text={text} color={red ? BAD : isSide(k) && st ? st.color : SLATE} offset={20} />;
        })}
      {px.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={4} fill={color} stroke="#fff" strokeWidth={1.5} />
      ))}
      {tri.map((p: Pt, i) => (
        <VertexName key={i} p={p} center={c} name={names[i]} color={color} />
      ))}
    </g>
  );
};
