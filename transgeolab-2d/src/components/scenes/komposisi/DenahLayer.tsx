import React, { useMemo } from 'react';
import { Pt, applyAll, applyPartial, area, centroid, sideLengths } from '../../../math/transform';
import { DenahMode } from '../../../math/scenarios';
import { useGeo } from '../../../store/geoStore';
import { ease } from '../../../store/useAnimation';
import { useKomp } from '../../../store/komposisiStore';
import { usePlane } from '../../canvas/PlaneCanvas';
import { COLORS, Polygon, Tag } from '../../canvas/geoParts';
import { lengthText } from '../TransformScene';
import { TransformOverlay } from '../transformOverlays';
import { denahCenter, denahShape, dilatasiOf } from './common';

/* ============================================================================
 * Penskalaan Foto & Denah: the floor plan (or photo) and its dilation with
 * measured side lengths and areas; the drawing inside scales along.
 * ========================================================================== */

interface Detail {
  polys: Array<{ pts: Pt[]; role: 'langit' | 'gunung' | 'matahari' | 'perabot' }>;
  walls: Array<[Pt, Pt]>;
  labels: Array<{ p: Pt; text: string }>;
}

const circle = (c: Pt, r: number, n = 18): Pt[] => Array.from({ length: n }, (_, i) => ({ x: c.x + r * Math.cos((2 * Math.PI * i) / n), y: c.y + r * Math.sin((2 * Math.PI * i) / n) }));
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];

const DETAIL: Record<DenahMode, Detail> = {
  denah: {
    polys: [
      { role: 'perabot', pts: rect(1.3, 4.35, 2.5, 5.7) },
      { role: 'perabot', pts: rect(1.35, 1.3, 3.3, 1.85) },
      { role: 'perabot', pts: circle({ x: 5.6, y: 2.6 }, 0.55, 12) },
      { role: 'perabot', pts: rect(6.3, 1.2, 6.85, 3.0) },
    ],
    walls: [
      [{ x: 4, y: 1 }, { x: 4, y: 2.6 }],
      [{ x: 4, y: 3.4 }, { x: 4, y: 4 }],
      [{ x: 1, y: 4 }, { x: 2.7, y: 4 }],
      [{ x: 3.5, y: 4 }, { x: 4, y: 4 }],
    ],
    labels: [
      { p: { x: 3.1, y: 5.1 }, text: 'Kamar' },
      { p: { x: 2.5, y: 2.9 }, text: 'Ruang tamu' },
      { p: { x: 5.5, y: 3.5 }, text: 'Dapur' },
    ],
  },
  foto: {
    polys: [
      { role: 'langit', pts: rect(1, 1, 5, 4) },
      { role: 'matahari', pts: circle({ x: 4.1, y: 3.2 }, 0.36) },
      {
        role: 'gunung',
        pts: [
          { x: 1, y: 1 },
          { x: 1, y: 1.6 },
          { x: 2.4, y: 3.1 },
          { x: 3.4, y: 2 },
          { x: 4.1, y: 2.6 },
          { x: 5, y: 1.5 },
          { x: 5, y: 1 },
        ],
      },
    ],
    walls: [],
    labels: [],
  },
};

const PALETTE = {
  pre: { langit: '#dbeafe', gunung: COLORS.pre, matahari: '#facc15', perabot: COLORS.pre },
  img: { langit: '#ccfbf1', gunung: COLORS.img, matahari: '#facc15', perabot: COLORS.img },
} as const;

export const DenahLayer: React.FC = () => {
  const mode = useKomp((s) => s.denahMode);
  const k = useKomp((s) => s.denahK);
  const centerMode = useKomp((s) => s.denahCenter);
  const checked = useKomp((s) => s.denahChecked);
  const progress = useKomp((s) => s.progress);
  const helpers = useGeo((s) => s.showHelpers);
  const coords = useGeo((s) => s.showCoords);

  const pre = denahShape({ denahMode: mode });
  const c = denahCenter({ denahMode: mode, denahCenter: centerMode });
  const t = useMemo(() => dilatasiOf(k, c), [k, c.x, c.y]);
  const img = useMemo(() => applyAll(t, pre), [t, pre]);
  const animating = progress < 1;
  const u = ease(progress);
  const f = (p: Pt) => (animating ? applyPartial(t, p, u) : applyPartial(t, p, 1));
  const moving = pre.map(f);
  const unit = mode === 'denah' ? 'm' : 'cm';

  return (
    <g>
      {/* image drawing (behind the pre-image when it is larger) */}
      <Drawing mode={mode} f={f} palette="img" labels={k >= 1} />
      <TransformOverlay t={t} pre={pre} img={img} helpers={helpers} snap={0} editable={false} />
      <Polygon pts={moving} color={COLORS.img} primes={1} coords={coords && !animating} labels={!animating} fillOpacity={mode === 'denah' ? 0.1 : 0} strokeWidth={mode === 'denah' ? 4 : 3} />

      <Drawing mode={mode} f={(p) => p} palette="pre" labels={k < 1} />
      <Polygon pts={pre} color={COLORS.pre} coords={coords} fillOpacity={mode === 'denah' ? 0.1 : 0} strokeWidth={mode === 'denah' ? 4 : 3} />

      {!animating && (
        <>
          <SideTags pts={pre} color={COLORS.pre} unit={unit} />
          <SideTags pts={img} color={COLORS.img} unit={unit} />
          <AreaTag pts={pre} color={COLORS.pre} text={`L = ${fmt(area(pre))} ${unit}²`} />
          <AreaTag pts={img} color={COLORS.img} text={checked ? `L' = ${fmt(area(img))} ${unit}²` : `L' = ? ${unit}²`} />
        </>
      )}
    </g>
  );
};

const fmt = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? `${Math.round(v)}` : Number(v.toFixed(2)).toString().replace('.', ','));

/** Room names are printed only on the larger of the two plans to keep the overlap legible. */
const Drawing: React.FC<{ mode: DenahMode; f: (p: Pt) => Pt; palette: 'pre' | 'img'; labels: boolean }> = ({ mode, f, palette, labels }) => {
  const map = usePlane();
  const d = DETAIL[mode];
  const pal = PALETTE[palette];
  const P = (p: Pt) => map.toPx(f(p).x, f(p).y);
  const col = palette === 'pre' ? COLORS.pre : COLORS.img;
  return (
    <g pointerEvents="none">
      {d.polys.map((pl, i) => (
        <polygon
          key={i}
          points={pl.pts.map((p) => P(p).join(',')).join(' ')}
          fill={pal[pl.role]}
          fillOpacity={pl.role === 'gunung' ? 0.55 : pl.role === 'perabot' ? 0.18 : 1}
          stroke={pl.role === 'perabot' ? col : 'none'}
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      ))}
      {d.walls.map(([a, b], i) => {
        const pa = P(a), pb = P(b);
        return <line key={i} x1={pa[0]} y1={pa[1]} x2={pb[0]} y2={pb[1]} stroke={col} strokeWidth={3} strokeLinecap="round" />;
      })}
      {labels && d.labels.map((l, i) => {
        const [x, y] = P(l.p);
        return (
          <text key={i} x={x} y={y} fontSize={11} fontWeight={700} fill={col} textAnchor="middle" opacity={0.85}>
            {l.text}
          </text>
        );
      })}
    </g>
  );
};

const SideTags: React.FC<{ pts: Pt[]; color: string; unit: string }> = ({ pts, color, unit }) => {
  const map = usePlane();
  const px = pts.map((p) => map.toPx(p.x, p.y));
  const c = map.toPx(centroid(pts).x, centroid(pts).y);
  const lens = sideLengths(pts);
  return (
    <g pointerEvents="none">
      {px.map((a, i) => {
        const b = px[(i + 1) % px.length];
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 40) return null;
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        // outward normal of the edge (polygons are counter-clockwise in graph space)
        const ex = b[0] - a[0], ey = b[1] - a[1];
        const L = Math.hypot(ex, ey) || 1;
        let nx = ey / L, ny = -ex / L;
        if ((m[0] - c[0]) * nx + (m[1] - c[1]) * ny < 0) {
          nx = -nx;
          ny = -ny;
        }
        return <Tag key={i} x={m[0] + nx * 16} y={m[1] + ny * 14} text={`${lengthText(lens[i])} ${unit}`} color={color} filled={false} size={11} />;
      })}
    </g>
  );
};

const AreaTag: React.FC<{ pts: Pt[]; color: string; text: string }> = ({ pts, color, text }) => {
  const map = usePlane();
  // inside the polygon: average of the first three vertices works for both the L-plan and the photo
  const c = centroid(pts.slice(0, 3));
  const [x, y] = map.toPx(c.x, c.y);
  return <Tag x={x} y={y} text={text} color={color} />;
};
