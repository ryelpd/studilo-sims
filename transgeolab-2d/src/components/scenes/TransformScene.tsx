import React, { useEffect, useMemo } from 'react';
import {
  Pt,
  Transform,
  applyAll,
  applyPartial,
  centroid,
  interiorAngles,
  orientation,
} from '../../math/transform';
import { getGeo, setGeo, setVertex, useActiveTransform, useGeo } from '../../store/geoStore';
import { ease } from '../../store/useAnimation';
import { PlaneCanvas, usePlane } from '../canvas/PlaneCanvas';
import { COLORS, Polygon, Tag, VertexHandles, useSnapStep } from '../canvas/geoParts';
import { TransformOverlay } from './transformOverlays';

/* ============================================================================
 * Modul 1 (mode "transformasi") and Modul 2 (mode "sifat") share this canvas:
 * the draggable pre-image, the animated image, helper overlays and — in
 * "sifat" — side lengths, angles, orientation and the congruence stack.
 * ========================================================================== */

export const TransformScene: React.FC<{ mode: 'transformasi' | 'sifat' }> = ({ mode }) => (
  <PlaneCanvas>
    <TransformContent mode={mode} />
  </PlaneCanvas>
);

/** Inverse of an isometry (null for dilations). */
function inverse(t: Transform): Transform | null {
  switch (t.kind) {
    case 'translasi':
      return { ...t, a: -t.a, b: -t.b };
    case 'refleksi':
      return t;
    case 'rotasi':
      return { ...t, deg: -t.deg };
    case 'dilatasi':
      return Math.abs(t.k) === 1 ? t : null;
  }
}

/** Where each image vertex sits when stacked onto the pre-image ("Tumpuk"). */
export function stackPoint(t: Transform, pre: Pt[], img: Pt[], i: number, u: number): Pt {
  const inv = inverse(t);
  if (inv) return applyPartial(inv, img[i], u);
  // dilation |k| ≠ 1: keep the image size, slide its centroid onto the pre-image's
  const k = t.kind === 'dilatasi' ? t.k : 1;
  const cp = centroid(pre), ci = centroid(img);
  const s = Math.sign(k) || 1;
  const target = { x: cp.x + s * (img[i].x - ci.x), y: cp.y + s * (img[i].y - ci.y) };
  // a negative k means a half turn: travel along it around the centroids
  const turn = s < 0 ? Math.PI * u : 0;
  const ox = img[i].x - ci.x, oy = img[i].y - ci.y;
  const rx = ox * Math.cos(turn) - oy * Math.sin(turn), ry = ox * Math.sin(turn) + oy * Math.cos(turn);
  const c = { x: ci.x + (cp.x - ci.x) * u, y: ci.y + (cp.y - ci.y) * u };
  return s < 0 ? { x: c.x + rx, y: c.y + ry } : { x: img[i].x + (target.x - img[i].x) * u, y: img[i].y + (target.y - img[i].y) * u };
}

/** √n simplified: 18 → "3√2", 4 → "2". */
function surd(n: number): string {
  let out = 1, inner = n;
  for (let f = 2; f * f <= inner; f++) {
    while (inner % (f * f) === 0) {
      inner /= f * f;
      out *= f;
    }
  }
  if (inner === 1) return `${out}`;
  return `${out === 1 ? '' : out}√${inner}`;
}

/** "3", "3√2", "½√5", "≈4,27". */
export function lengthText(d: number): string {
  if (Math.abs(d - Math.round(d)) < 1e-9) return `${Math.round(d)}`;
  const sq = d * d;
  if (Math.abs(sq - Math.round(sq)) < 1e-7) return surd(Math.round(sq));
  const sq4 = sq * 4;
  if (Math.abs(sq4 - Math.round(sq4)) < 1e-7) {
    const s4 = surd(Math.round(sq4));
    return s4.startsWith('√') ? `½${s4}` : `(${s4})/2`;
  }
  return `≈${d.toFixed(2).replace('.', ',')}`;
}

const TransformContent: React.FC<{ mode: 'transformasi' | 'sifat' }> = ({ mode }) => {
  const pre = useGeo((s) => s.vertices);
  const t = useActiveTransform();
  const progress = useGeo((s) => s.progress);
  const helpers = useGeo((s) => s.showHelpers);
  const coords = useGeo((s) => s.showCoords);
  const snapOn = useGeo((s) => s.snap);
  const overlay = useGeo((s) => s.overlay);
  const overlayT = useGeo((s) => s.overlayT);
  const snap = useSnapStep(snapOn);

  const img = useMemo(() => applyAll(t, pre), [t, pre]);
  const u = ease(progress);
  const moving = useMemo(() => pre.map((p) => applyPartial(t, p, u)), [pre, t, u]);
  const animating = progress < 1;
  const stacked = useMemo(() => (overlay ? pre.map((_, i) => stackPoint(t, pre, img, i, ease(overlayT))) : null), [overlay, overlayT, t, pre, img]);

  // stack animation driver
  useEffect(() => {
    if (!overlay) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const v = Math.min(1, getGeo().overlayT + dt / 1.4);
      setGeo({ overlayT: v });
      if (v < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [overlay]);

  const sifat = mode === 'sifat';

  return (
    <g>
      {/* final image ghost while animating */}
      {animating && <Polygon pts={img} color={COLORS.img} fillOpacity={0.04} dashed primes={1} labels={false} strokeWidth={1.6} opacity={0.6} />}

      <TransformOverlay t={t} pre={pre} img={img} helpers={helpers && !overlay} snap={snap} />

      {/* pre-image */}
      <Polygon pts={pre} color={COLORS.pre} coords={coords && !sifat} />
      {/* image (moving during the animation) */}
      <Polygon pts={animating ? moving : img} color={COLORS.img} primes={1} coords={coords && !animating && !sifat} labels={!animating || progress > 0.02} fillOpacity={0.2} />

      {sifat && !animating && (
        <>
          <Measures pts={pre} color={COLORS.pre} />
          <Measures pts={img} color={COLORS.img} />
          <OrientationBadge pts={pre} color={COLORS.pre} />
          <OrientationBadge pts={img} color={COLORS.img} primes />
        </>
      )}

      {stacked && <Polygon pts={stacked} color={COLORS.img2} fillOpacity={0.22} dashed primes={1} labels={false} strokeWidth={3} />}
      {stacked && overlayT >= 1 && <StackVerdict pre={pre} stacked={stacked} />}

      <VertexHandles pts={pre} color={COLORS.pre} snap={snap} onChange={setVertex} />
    </g>
  );
};

/* ------------------------------------------------------------ measurements */

/** Side lengths at edge midpoints and angle values at each vertex. */
const Measures: React.FC<{ pts: Pt[]; color: string }> = ({ pts, color }) => {
  const map = usePlane();
  const px = pts.map((p) => map.toPx(p.x, p.y));
  const c = px.reduce((s, p) => [s[0] + p[0] / px.length, s[1] + p[1] / px.length], [0, 0]);
  const angles = interiorAngles(pts);
  return (
    <g pointerEvents="none">
      {px.map((a, i) => {
        const b = px[(i + 1) % px.length];
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const dx = m[0] - c[0], dy = m[1] - c[1];
        const L = Math.hypot(dx, dy) || 1;
        const d = Math.hypot(pts[(i + 1) % pts.length].x - pts[i].x, pts[(i + 1) % pts.length].y - pts[i].y);
        return <Tag key={`s${i}`} x={m[0] + (dx / L) * 16} y={m[1] + (dy / L) * 14} text={lengthText(d)} color={color} filled={false} size={11} />;
      })}
      {px.map((p, i) => {
        const dx = c[0] - p[0], dy = c[1] - p[1];
        const L = Math.hypot(dx, dy) || 1;
        return (
          <text
            key={`a${i}`}
            x={p[0] + (dx / L) * 28}
            y={p[1] + (dy / L) * 28 + 4}
            fontSize={11}
            fontWeight={700}
            fill={color}
            textAnchor="middle"
            stroke="#f8fafc"
            strokeWidth={3}
            paintOrder="stroke"
          >
            {`${Number(angles[i].toFixed(1)).toString().replace('.', ',')}°`}
          </text>
        );
      })}
    </g>
  );
};

/** Curved arrow at the centroid showing the A → B → C direction. */
const OrientationBadge: React.FC<{ pts: Pt[]; color: string; primes?: boolean }> = ({ pts, color, primes }) => {
  const map = usePlane();
  const o = orientation(pts);
  if (o === 'datar') return null;
  const c = centroid(pts);
  const [x, y] = map.toPx(c.x, c.y);
  const r = 13;
  const ccw = o === 'berlawanan';
  // three-quarter arc on screen (y down): CCW in graph = CCW on screen
  const a0 = -0.3, a1 = a0 + (ccw ? 1 : -1) * Math.PI * 1.5;
  const sx = x + r * Math.cos(a0), sy = y - r * Math.sin(a0);
  const ex = x + r * Math.cos(a1), ey = y - r * Math.sin(a1);
  const tx = -Math.sin(a1) * (ccw ? 1 : -1), ty = -Math.cos(a1) * (ccw ? 1 : -1);
  return (
    <g pointerEvents="none">
      <circle cx={x} cy={y} r={r + 9} fill="#fff" opacity={0.85} />
      <path d={`M${sx} ${sy}A${r} ${r} 0 1 ${ccw ? 0 : 1} ${ex} ${ey}`} fill="none" stroke={color} strokeWidth={2.2} />
      <path d={`M${ex + tx * 6} ${ey + ty * 6}L${ex - ty * 4} ${ey + tx * 4}L${ex + ty * 4} ${ey - tx * 4}Z`} fill={color} />
      <text x={x} y={y + 4} fontSize={9} fontWeight={800} fill={color} textAnchor="middle">
        {primes ? "A'B'C'" : 'ABC'}
      </text>
    </g>
  );
};

/** Caption once the image has been stacked onto the pre-image. */
const StackVerdict: React.FC<{ pre: Pt[]; stacked: Pt[] }> = ({ pre, stacked }) => {
  const map = usePlane();
  const fits = pre.every((p, i) => Math.hypot(p.x - stacked[i].x, p.y - stacked[i].y) < 1e-6);
  const all = [...pre, ...stacked].map((p) => map.toPx(p.x, p.y));
  const top = Math.min(...all.map((p) => p[1]));
  const cx = all.reduce((s, p) => s + p[0], 0) / all.length;
  return (
    <Tag
      x={Math.min(map.freeW - 160, Math.max(160, cx))}
      y={Math.max(150, top - 26)}
      text={fits ? 'Menutupi tepat → KONGRUEN (≅)' : 'Bentuk sama, ukuran beda → SEBANGUN (∼)'}
      color={fits ? '#16a34a' : COLORS.img2}
      size={13}
    />
  );
};
