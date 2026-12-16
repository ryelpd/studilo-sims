import * as THREE from 'three';
import { RIG } from '../../../../science/bayangan';

/* ============================================================================
 * Silhouettes of the shadow-puppet objects. The same outlines build the 3D
 * paper cut-out (THREE.Shape → ExtrudeGeometry) and the shadow mask drawn on
 * a canvas (object plane: u = sideways (rig +Z), v = up, metres, centred on
 * the torch axis). The mask also contains the holder rod and the carriage.
 * ========================================================================== */

export type MaskKind = 'wayang' | 'kubus' | 'bola' | 'plat';

/** Kancil (mouse-deer) wayang outline, cm, facing +u. */
const KANCIL: Array<[number, number]> = [
  [-7.2, 5.0], [-8.2, 6.5], [-7.0, 6.1], [-5.6, 6.4], [-3.0, 6.7], [-0.5, 6.8], [1.8, 6.7], [3.2, 7.3],
  [4.0, 8.6], [4.1, 11.0], [4.8, 9.3], [5.5, 11.2], [5.8, 9.1], [6.6, 8.8], [8.4, 7.6], [8.7, 7.0],
  [8.2, 6.6], [6.8, 6.5], [5.6, 6.0], [4.8, 4.8], [4.6, 3.4], [4.9, 0.2], [4.2, 0.0], [3.9, 3.0],
  [3.4, 3.0], [3.1, 0.2], [2.4, 0.0], [2.6, 3.4], [0.0, 3.7], [-3.0, 3.7], [-3.4, 0.2], [-4.1, 0.0],
  [-4.4, 3.0], [-4.9, 2.9], [-5.4, 0.2], [-6.1, 0.0], [-6.0, 3.6], [-6.8, 4.3],
];
const KANCIL_HOLES: Array<[number, number, number]> = [
  [6.9, 7.9, 0.4],
  [-3.0, 5.2, 0.32],
  [-1.2, 5.3, 0.32],
  [0.6, 5.3, 0.32],
];
const KC: [number, number] = [0.25, 5.6];

/** wayang outline in metres, centred */
export function kancilShape() {
  const s = new THREE.Shape();
  KANCIL.forEach(([x, y], i) => {
    const px = (x - KC[0]) / 100;
    const py = (y - KC[1]) / 100;
    if (i === 0) s.moveTo(px, py);
    else s.lineTo(px, py);
  });
  s.closePath();
  KANCIL_HOLES.forEach(([x, y, r]) => {
    const h = new THREE.Path();
    h.absarc((x - KC[0]) / 100, (y - KC[1]) / 100, r / 100, 0, Math.PI * 2, true);
    s.holes.push(h);
  });
  return s;
}

/** silhouette points the drawn "edge rays" graze (u, v) */
export const EDGE_POINTS: Record<MaskKind, Array<[number, number]>> = {
  wayang: [
    [(5.5 - KC[0]) / 100, (11.2 - KC[1]) / 100],
    [(-8.2 - KC[0]) / 100, (6.5 - KC[1]) / 100],
    [(8.7 - KC[0]) / 100, (7.0 - KC[1]) / 100],
  ],
  kubus: [[0, 0.04], [0.04, 0], [-0.04, 0]],
  bola: [[0, 0.045], [0.045, 0], [-0.045, 0]],
  plat: [[0, 0.042], [0.042, 0], [-0.042, 0]],
};

/** half size (u, v) of each object (m) and half depth along the rail */
export const OBJ_SIZE: Record<MaskKind, { hu: number; hv: number; depth: number }> = {
  wayang: { hu: 0.0845, hv: 0.056, depth: 0.0015 },
  kubus: { hu: 0.04, hv: 0.04, depth: 0.04 },
  bola: { hu: 0.045, hv: 0.045, depth: 0.03 },
  plat: { hu: 0.042, hv: 0.042, depth: 0.004 },
};

/** heights below the axis (v) of the holder parts */
export const HOLDER = {
  carriageTop: RIG.railTop + 0.04 - RIG.axisY,
  carriageBottom: RIG.railTop - RIG.axisY,
  carriageHalfU: 0.042,
  rodR: 0.004,
};

/** mask area in the object plane (m) and canvas resolution (1 px = 1 mm) */
export const MASK = { uMin: -0.12, vMin: -0.34, w: 0.24, h: 0.46, px: 1000 };

function toPx(u: number, v: number): [number, number] {
  return [(u - MASK.uMin) * MASK.px, (MASK.vMin + MASK.h - v) * MASK.px];
}

/** Draw the silhouette with a soft rim of `blurM` metres: red = the object, green = its opaque holder. */
export function drawMask(ctx: CanvasRenderingContext2D, w: number, h: number, kind: MaskKind, blurM: number) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  const b = Math.max(0, blurM * MASK.px * 0.5);
  ctx.filter = b > 0.3 ? `blur(${b.toFixed(1)}px)` : 'none';
  ctx.fillStyle = '#ff0000';
  const size = OBJ_SIZE[kind];
  ctx.beginPath();
  if (kind === 'wayang') {
    KANCIL.forEach(([x, y], i) => {
      const [px, py] = toPx((x - KC[0]) / 100, (y - KC[1]) / 100);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    KANCIL_HOLES.forEach(([x, y, r]) => {
      const [px, py] = toPx((x - KC[0]) / 100, (y - KC[1]) / 100);
      ctx.moveTo(px + (r / 100) * MASK.px, py);
      ctx.arc(px, py, (r / 100) * MASK.px, 0, Math.PI * 2, true);
    });
  } else if (kind === 'bola') {
    const [px, py] = toPx(0, 0);
    ctx.arc(px, py, size.hu * MASK.px, 0, Math.PI * 2);
  } else {
    const [x0, y0] = toPx(-size.hu, size.hv);
    ctx.rect(x0, y0, size.hu * 2 * MASK.px, size.hv * 2 * MASK.px);
  }
  ctx.fill('evenodd');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = '#00ff00';
  if (kind === 'plat') {
    const [qx, qy] = toPx(-0.015, -size.hv + 0.001);
    ctx.fillRect(qx, qy, 0.03 * MASK.px, 0.014 * MASK.px);
  }
  // holder rod (thin stick for the wayang) and the sliding carriage on the rail
  const rodR = kind === 'wayang' ? 0.0028 : HOLDER.rodR;
  const [rx, ry] = toPx(-rodR, -size.hv + 0.004);
  ctx.fillRect(rx, ry, rodR * 2 * MASK.px, (-size.hv + 0.004 - HOLDER.carriageTop) * MASK.px);
  const [cx, cy] = toPx(-HOLDER.carriageHalfU, HOLDER.carriageTop);
  ctx.fillRect(cx, cy, HOLDER.carriageHalfU * 2 * MASK.px, (HOLDER.carriageTop - HOLDER.carriageBottom) * MASK.px);
  ctx.restore();
}
