import * as THREE from 'three';

/* -------------------------------------------------------------------------------------------------
 * Sculpted parametric geometry for the 3D torso anatomy model.
 * Coordinates are torso-local: y up, +z = anterior (patient faces +z), patient's right = -x.
 * ----------------------------------------------------------------------------------------------- */

export type ShapeFn = (u: number, v: number, out: THREE.Vector3) => void;

const smoothstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smooth "flattening" of a unit cosine: makes elliptical sections boxier without creases. */
const flat = (c: number, k: number) => Math.tanh(k * c) / Math.tanh(k);

/**
 * Builds an indexed grid surface from f(u,v): u wraps around (periodic), v runs pole to pole.
 * Normals are computed analytically by central differences (seam-free), poles are averaged.
 */
export function buildParametric(fn: ShapeFn, segU: number, segV: number): THREE.BufferGeometry {
  const cols = segU + 1;
  const rows = segV + 1;
  const pos = new Float32Array(cols * rows * 3);
  const nor = new Float32Array(cols * rows * 3);
  const uv = new Float32Array(cols * rows * 2);
  const p = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  const n = new THREE.Vector3();
  const eps = 1e-3;
  const vEdge = 4e-3;

  const normalAt = (u: number, v: number, target: THREE.Vector3) => {
    const vv = Math.min(1 - vEdge, Math.max(vEdge, v));
    fn(u + eps, vv, a);
    fn(u - eps, vv, b);
    du.subVectors(a, b);
    fn(u, Math.min(1, vv + eps), a);
    fn(u, Math.max(0, vv - eps), b);
    dv.subVectors(a, b);
    target.crossVectors(du, dv);
    const l = target.length();
    if (l > 1e-12) target.divideScalar(l);
    else target.set(0, 1, 0);
  };

  const centroid = new THREE.Vector3();
  for (let j = 0; j < rows; j++) {
    const v = j / segV;
    for (let i = 0; i < cols; i++) {
      const u = (i % segU) / segU;
      fn(u, v, p);
      const k = j * cols + i;
      pos[k * 3] = p.x;
      pos[k * 3 + 1] = p.y;
      pos[k * 3 + 2] = p.z;
      centroid.add(p);
      uv[k * 2] = i / segU;
      uv[k * 2 + 1] = 1 - v;
    }
  }
  centroid.divideScalar(cols * rows);

  for (let j = 0; j < rows; j++) {
    const v = j / segV;
    const pole = j === 0 || j === segV;
    if (pole) {
      const acc = new THREE.Vector3();
      for (let i = 0; i < segU; i++) {
        normalAt(i / segU, v, n);
        acc.add(n);
      }
      acc.normalize();
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        nor[k * 3] = acc.x;
        nor[k * 3 + 1] = acc.y;
        nor[k * 3 + 2] = acc.z;
      }
      continue;
    }
    for (let i = 0; i < cols; i++) {
      normalAt((i % segU) / segU, v, n);
      const k = j * cols + i;
      nor[k * 3] = n.x;
      nor[k * 3 + 1] = n.y;
      nor[k * 3 + 2] = n.z;
    }
  }

  // Orientation check: normals should point away from the centroid on average.
  let score = 0;
  for (let k = 0; k < cols * rows; k++) {
    score +=
      (pos[k * 3] - centroid.x) * nor[k * 3] +
      (pos[k * 3 + 1] - centroid.y) * nor[k * 3 + 1] +
      (pos[k * 3 + 2] - centroid.z) * nor[k * 3 + 2];
  }
  const flip = score < 0;
  if (flip) for (let k = 0; k < nor.length; k++) nor[k] = -nor[k];

  const idx: number[] = [];
  for (let j = 0; j < segV; j++) {
    for (let i = 0; i < segU; i++) {
      const ia = j * cols + i;
      const ib = j * cols + i + 1;
      const ic = (j + 1) * cols + i;
      const id = (j + 1) * cols + i + 1;
      if (!flip) idx.push(ia, ib, ic, ib, id, ic);
      else idx.push(ia, ic, ib, ib, ic, id);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/* ------------------------------------------- Lungs ------------------------------------------- */

export interface LungParams {
  side: -1 | 1; // -1 = patient's right lung (at -x), +1 = left lung
  cx: number;
  cz: number;
  apexY: number;
  rimY: number;
  domeRise: number;
  lateral: number;
  medial: number;
  front: number;
  back: number;
}

export const RIGHT_LUNG: LungParams = {
  side: -1,
  cx: -0.58,
  cz: -0.04,
  apexY: 1.92,
  rimY: 0.36,
  domeRise: 0.3,
  lateral: 0.5,
  medial: 0.3,
  front: 0.46,
  back: 0.54,
};

export const LEFT_LUNG: LungParams = {
  side: 1,
  cx: 0.6,
  cz: -0.05,
  apexY: 1.9,
  rimY: 0.24,
  domeRise: 0.26,
  lateral: 0.46,
  medial: 0.28,
  front: 0.44,
  back: 0.54,
};

export function lungShape(P: LungParams): ShapeFn {
  const vb = 0.8;
  const right = P.side < 0;
  return (u, v, out) => {
    const th = u * Math.PI * 2;
    const c = Math.cos(th);
    const s = Math.sin(th);
    const lat = c * P.side; // >0 lateral, <0 medial
    const halfW = mix(P.medial, P.lateral, smoothstep(-0.35, 0.35, lat));
    const halfD = mix(P.back, P.front, smoothstep(-0.3, 0.3, s));
    const rimY = P.rimY - 0.24 * Math.pow(Math.max(0, lat), 1.5) - 0.18 * Math.pow(Math.max(0, -s), 1.5);
    const domeY = P.rimY + P.domeRise;

    let rho: number;
    let y: number;
    if (v <= vb) {
      const t = v / vb;
      rho = Math.sqrt(1 - (1 - t) * (1 - t)) * (0.5 + 0.5 * Math.pow(t, 0.8));
      y = mix(P.apexY, rimY, Math.pow(t, 1.08));
    } else {
      const t2 = (v - vb) / (1 - vb);
      rho = Math.pow(Math.cos((t2 * Math.PI) / 2), 0.7);
      y = mix(rimY, domeY, Math.sin((t2 * Math.PI) / 2));
      // tiny rounding of the inferior border
      y += 0.03 * Math.sin(t2 * Math.PI) * (1 - t2);
    }

    let ox = rho * halfW * flat(c, 1.5);
    let oz = rho * halfD * flat(s, 1.25);

    // Cardiac notch + lingula on the left lung (anterior-medial, lower half)
    if (!right) {
      const notch =
        smoothstep(0.05, 0.6, s) * smoothstep(0.0, 0.55, -lat) * smoothstep(0.28, 0.5, y) * (1 - smoothstep(0.95, 1.25, y));
      ox *= 1 - notch * 0.42;
      oz *= 1 - notch * 0.38;
    }
    // Medial (mediastinal) surface: shallow concavity for the heart / great vessels
    const medialHollow = smoothstep(0.2, 0.9, -lat) * Math.exp(-Math.pow((y - 0.85) / 0.45, 2)) * smoothstep(-0.4, 0.4, s);
    ox *= 1 - medialHollow * 0.25;

    let x = P.cx + ox;
    let z = P.cz + oz;

    // Fissures: grooves pressed toward the lung axis
    const capFade = v <= vb ? 1 : Math.pow(1 - (v - vb) / (1 - vb), 2);
    const hx = x - P.cx;
    const hz = z - P.cz;
    const hl = Math.max(1e-4, Math.sqrt(hx * hx + hz * hz));
    // Oblique fissure: posterior-high to anterior-low
    const y0 = right ? 1.08 : 1.12;
    const slope = 1.15;
    const dObl = (y - (y0 - slope * (z - P.cz))) / Math.sqrt(1 + slope * slope);
    let groove = 0.05 * Math.exp(-Math.pow(dObl / 0.022, 2));
    if (right) {
      // Horizontal fissure only on the anterior side of the oblique fissure
      const dHor = y - 1.1;
      const mask = smoothstep(0.0, 0.05, -dObl);
      groove += 0.04 * Math.exp(-Math.pow(dHor / 0.02, 2)) * mask;
    }
    groove *= capFade * Math.min(1, rho * 1.6);
    x -= (hx / hl) * groove;
    z -= (hz / hl) * groove;

    out.set(x, y, z);
  };
}
