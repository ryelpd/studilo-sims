import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { leafGeometry } from "../pbr/plantGen";
import { hash01 } from "../pbr/canvas";

/**
 * The 16 collectable things (5 fruits, 5 school supplies, 5 sports items and a rock),
 * each built from primitives and merged into ONE geometry whose groups are material
 * slots (skin, stem, leaf …): the sorter draws a whole kind as a single instanced mesh
 * with a material per slot. Every model rests on y = 0 and is roughly one unit wide.
 */

interface Part {
  geo: T.BufferGeometry;
  slot: number;
}

const cache = new Map<number, T.BufferGeometry>();

const tau = Math.PI * 2;

/** Smooth 3D value noise in [0, 1] (hash lattice, for the rock). */
function noise3(x: number, y: number, z: number) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const fx = f(x - xi),
    fy = f(y - yi),
    fz = f(z - zi);
  const h = (a: number, b: number, c: number) =>
    hash01(a * 73856093 + b * 19349663 + c * 83492791, 5);
  let out = 0;
  for (let dz = 0; dz < 2; dz++)
    for (let dy = 0; dy < 2; dy++)
      for (let dx = 0; dx < 2; dx++)
        out +=
          h(xi + dx, yi + dy, zi + dz) *
          (dx ? fx : 1 - fx) *
          (dy ? fy : 1 - fy) *
          (dz ? fz : 1 - fz);
  return out;
}

function rounded(w: number, h: number, d: number, r = 0.04) {
  return new RoundedBoxGeometry(w, h, d, 3, r);
}

export function itemModel(type: number) {
  const hit = cache.get(type);
  if (hit) return hit;
  const parts: Part[] = [];
  /**
   * Adds a coloured part. `color` is a hex or a per-vertex function of the part's final
   * position (for gradients and blotchy shading); map-textured slots use white.
   */
  function add(
    geo: T.BufferGeometry,
    slot: number,
    color: string | ((x: number, y: number, z: number, t: number) => T.Color),
    x = 0,
    y = 0,
    z = 0,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(
      new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)),
    );
    g.translate(x, y, z);
    const pos = g.getAttribute("position");
    const arr = new Float32Array(pos.count * 3);
    const base = typeof color === "string" ? new T.Color(color) : null;
    for (let i = 0; i < pos.count; i++) {
      const c =
        base ??
        (color as (x: number, y: number, z: number, t: number) => T.Color)(
          pos.getX(i),
          pos.getY(i),
          pos.getZ(i),
          i / pos.count,
        );
      arr[i * 3] = (base ?? c).r;
      arr[i * 3 + 1] = (base ?? c).g;
      arr[i * 3 + 2] = (base ?? c).b;
    }
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
    if (!g.getAttribute("uv"))
      g.setAttribute(
        "uv",
        new T.BufferAttribute(new Float32Array(pos.count * 2), 2),
      );
    parts.push({ geo: g, slot });
  }
  const cyl = (r: number, R: number, l: number, seg = 16) =>
    new T.CylinderGeometry(r, R, l, seg);
  const ball = (x: number, y: number, z: number, w = 28, h = 20) =>
    new T.SphereGeometry(1, w, h).scale(x, y, z);
  const white = "#fffdf0",
    ink = "#1f303b";
  /** blotchy tone around white, so skins are never perfectly flat */
  const blotch = (amount: number) => (x: number, y: number, z: number) => {
    const k = 1 - amount + amount * (0.5 + 0.5 * Math.sin(x * 14 + y * 4 + z * 9));
    return new T.Color(k, k, k);
  };

  if (type === 0 || type === 1 || type === 2 || type === 4) {
    const g = ball(0.43, 0.415, 0.43, 36, 26);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        r = Math.hypot(x, z);
      if (type === 0) {
        const l = 1 + 0.3 * y + 0.045 * Math.sin(5 * Math.atan2(x, z));
        p.setXYZ(
          i,
          x * l,
          y - 0.14 * Math.exp(-r * r * 65) * Math.sign(y),
          z * l,
        );
      }
      if (type === 1) p.setXYZ(i, x, y - 0.03 * Math.exp(-r * r * 90) * Math.sign(y), z);
      if (type === 2) p.setXYZ(i, x * 0.82 + y * y * 0.52, y * 1.19, z * 0.8);
      if (type === 4)
        p.setXYZ(i, x * (0.8 - y * 0.74), y * 1.05, z * (0.8 - y * 0.74));
    }
    g.computeVertexNormals();
    if (type === 2) {
      // mango: green shoulders warming to a yellow body with a rosy blush on one side
      const green = new T.Color("#9dbb2f"),
        yellow = new T.Color("#e9c23b"),
        blush = new T.Color("#e2622d");
      add(
        g,
        0,
        (x, y, z) => {
          const t = T.MathUtils.smoothstep(y, -0.4, 0.45);
          const c = yellow.clone().lerp(green, t * 0.8);
          c.lerp(blush, T.MathUtils.smoothstep(x * 0.9 - z * 0.35, 0.05, 0.4) * 0.8);
          const k = 0.94 + 0.1 * Math.sin(x * 12 + y * 5);
          return c.multiplyScalar(k);
        },
        0,
        0,
        0,
        0,
        0,
        0.78,
      );
    } else if (type === 0 || type === 1) add(g, 0, blotch(type === 0 ? 0.1 : 0.06));
    else add(g, 0, blotch(0.14));
    if (type === 4) {
      add(cyl(0.0, 0.055, 0.1, 8), 1, "#3d2416", 0, 0.5, 0);
    } else if (type === 1) {
      // calyx button and a tiny stem stub
      add(cyl(0.07, 0.085, 0.03, 12), 1, "#6f8a2d", 0, 0.405, 0);
      add(cyl(0.012, 0.016, 0.05, 8), 1, "#5a3d1b", 0, 0.43, 0);
    } else {
      add(cyl(0.018, 0.03, 0.22, 10), 1, "#6a441d", 0, 0.408, 0, 0, 0, -0.2);
      const l = leafGeometry({ kind: 2, length: 0.3, droop: 0.1 });
      l.rotateZ(0.35);
      l.rotateY(0.5);
      add(l, 2, "#e8f0d8", 0.03, 0.47, 0.01);
    }
  } else if (type === 3) {
    // banana: five soft ridges swept along a curve, dark tips
    const path = new T.CatmullRomCurve3([
      new T.Vector3(-0.54, 0, -0.14),
      new T.Vector3(-0.26, 0, 0.1),
      new T.Vector3(0.13, 0, 0.15),
      new T.Vector3(0.48, 0, -0.07),
    ]);
    const rings = 28,
      radial = 15;
    const frames = path.computeFrenetFrames(rings, false);
    const pos: number[] = [],
      uv: number[] = [],
      col: number[] = [],
      idx: number[] = [];
    const pt = new T.Vector3(),
      n = new T.Vector3();
    const yellow = new T.Color("#ffd21f"),
      green = new T.Color("#b9c43a"),
      brown = new T.Color("#4f3a1a");
    const c = new T.Color();
    for (let i = 0; i <= rings; i++) {
      const t = i / rings;
      path.getPointAt(t, pt);
      const env = Math.pow(Math.sin(Math.PI * (0.08 + t * 0.84)), 0.55);
      for (let j = 0; j <= radial; j++) {
        const a = (j / radial) * tau;
        const rr = 0.128 * env * (1 + 0.075 * Math.cos(5 * a));
        n.set(0, 0, 0)
          .addScaledVector(frames.normals[i], Math.cos(a))
          .addScaledVector(frames.binormals[i], Math.sin(a));
        pos.push(pt.x + n.x * rr, pt.y + n.y * rr * 1.05, pt.z + n.z * rr);
        uv.push(j / radial, t);
        c.copy(yellow);
        if (t < 0.22) c.lerp(green, 1 - t / 0.22);
        if (t > 0.9) c.lerp(brown, (t - 0.9) / 0.1);
        // ridge edges are a little greener
        c.lerp(green, Math.max(0, Math.cos(5 * a)) * 0.12);
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < rings; i++)
      for (let j = 0; j < radial; j++) {
        const a = i * (radial + 1) + j;
        idx.push(a, a + radial + 1, a + 1, a + radial + 1, a + radial + 2, a + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push({ geo: g.toNonIndexed(), slot: 0 });
    g.dispose();
    add(cyl(0.041, 0.12, 0.2, 10), 1, "#6f6a2a", 0.527, 0, -0.105, 0, 0.58, -1.57);
    add(cyl(0.057, 0.105, 0.13, 10), 1, "#3f2f16", -0.566, 0, -0.16, 0, -0.72, 1.57);
  } else if (type === 5) {
    // pencil: hexagonal lacquered body, sharpened wood, graphite, ferrule and eraser
    add(cyl(0.078, 0.078, 1.02, 6), 0, "#f8b620", 0, 0, 0, 0, 0, -1.57);
    add(cyl(0.01, 0.078, 0.19, 6), 1, "#edc699", 0.6, 0, 0, 0, 0, -1.57);
    add(cyl(0.005, 0.02, 0.06, 6), 2, "#2b2b30", 0.704, 0, 0, 0, 0, -1.57);
    add(cyl(0.082, 0.082, 0.14, 16), 3, "#c4ccd1", -0.48, 0, 0, 0, 0, -1.57);
    add(cyl(0.08, 0.08, 0.11, 16), 4, "#e87370", -0.6, 0, 0, 0, 0, -1.57);
  } else if (type === 6) {
    add(rounded(0.78, 0.28, 0.4, 0.05), 0, white);
    add(rounded(0.43, 0.295, 0.415, 0.04), 1, "#2277b6", 0.04);
  } else if (type === 7) {
    add(rounded(1.28, 0.06, 0.34, 0.02), 0, "#ffffff");
    for (let i = 0; i < 13; i++)
      add(
        new T.BoxGeometry(0.012, 0.01, i % 3 ? 0.08 : 0.16),
        1,
        ink,
        i * 0.094 - 0.565,
        0.032,
        -0.08,
      );
  } else if (type === 8) {
    add(rounded(0.7, 0.16, 0.91, 0.02), 0, white);
    for (const y of [-0.09, 0.09]) add(rounded(0.74, 0.03, 0.94, 0.012), 1, "#248d79", 0, y);
    add(rounded(0.42, 0.013, 0.19, 0.005), 2, white, 0, 0.109, -0.16);
  } else if (type === 9) {
    add(rounded(0.62, 0.38, 0.47, 0.06), 0, "#e96027");
    add(rounded(0.48, 0.04, 0.2, 0.01), 1, "#bcc6cd", 0, 0.197, 0);
    add(cyl(0.06, 0.06, 0.03, 16), 2, ink, 0, 0.22, 0);
    add(cyl(0.13, 0.13, 0.012, 20), 2, ink, 0.31, 0, 0, 0, 0, 1.57);
  } else if (type === 10) {
    // football: white leather with black pentagon patches bulging slightly from the surface
    add(ball(0.427, 0.427, 0.427, 40, 28), 0, white);
    const v = new T.IcosahedronGeometry(1).attributes.position,
      seen = new Set<string>();
    for (let i = 0; i < v.count; i++) {
      const d = new T.Vector3().fromBufferAttribute(v, i).normalize();
      const key = d.toArray().map((k) => k.toFixed(3)).join();
      if (seen.has(key)) continue;
      seen.add(key);
      const cap = new T.SphereGeometry(0.436, 5, 5, 0, tau, 0, 0.37);
      cap.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d));
      add(cap, 1, "#15191d");
    }
  } else if (type === 11 || type === 12) {
    add(ball(0.427, 0.427, 0.427, 40, 28), 0, type === 11 ? "#e4651e" : "#f6d640");
    for (let i = 0; i < 4; i++)
      add(
        new T.TorusGeometry(0.427, type === 11 ? 0.014 : 0.034, 6, 64),
        1,
        type === 11 ? "#2a1710" : "#2062aa",
        0,
        0,
        0,
        i === 3 ? 1.57 : 0,
        i * 1.04,
        0.3,
      );
  } else if (type === 13) {
    // shuttlecock: feather skirt, green band, cork head and twelve shafts
    add(cyl(0.31, 0.135, 0.63, 24), 0, white, 0, 0.06);
    add(cyl(0.15, 0.15, 0.08, 20), 1, "#1f8a63", 0, -0.24);
    add(ball(0.147, 0.145, 0.147, 20, 14), 2, "#e8caa0", 0, -0.285);
    for (let i = 0; i < 12; i++)
      add(
        new T.CylinderGeometry(0.012, 0.009, 0.64, 4),
        3,
        "#bcc9c5",
        0.23 * Math.cos((i * tau) / 12),
        0.06,
        0.23 * Math.sin((i * tau) / 12),
        0.27 * Math.sin((i * tau) / 12),
        0,
        -0.27 * Math.cos((i * tau) / 12),
      );
  } else if (type === 14) {
    add(rounded(0.75, 0.08, 0.75, 0.03), 0, "#eb5321", 0, -0.39);
    add(cyl(0.09, 0.32, 0.79, 32), 0, "#ff5a22");
    add(cyl(0.166, 0.214, 0.145, 32), 1, white, 0, 0.07);
  } else {
    // rock: a lumpy, slightly flattened stone
    const g = new T.IcosahedronGeometry(0.44, 3);
    const p = g.attributes.position;
    const v = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const d = v.clone().normalize();
      const k =
        1 +
        0.3 * (noise3(d.x * 1.8 + 3, d.y * 1.8, d.z * 1.8) - 0.5) +
        0.12 * (noise3(d.x * 5, d.y * 5 + 7, d.z * 5) - 0.5);
      p.setXYZ(i, d.x * 0.44 * k, d.y * 0.44 * k * 0.8, d.z * 0.44 * k * 1.12);
    }
    g.computeVertexNormals();
    const g2 = g.toNonIndexed();
    g.dispose();
    const stone = new T.Color("#8d7f6c");
    add(g2, 0, (x, y, z) => {
      const k = 0.78 + 0.4 * noise3(x * 4 + 1, y * 4, z * 4);
      return stone.clone().multiplyScalar(k);
    });
  }

  // merge by slot, then slots into one geometry whose groups are the slots
  const slots = [...new Set(parts.map((q) => q.slot))].sort((a, b) => a - b);
  const bySlot = slots.map((s) =>
    mergeGeometries(
      parts.filter((q) => q.slot === s).map((q) => {
        const g = q.geo.index ? q.geo.toNonIndexed() : q.geo;
        for (const name of Object.keys(g.attributes))
          if (!["position", "normal", "uv", "color"].includes(name))
            g.deleteAttribute(name);
        return g;
      }),
      false,
    )!,
  );
  const out = mergeGeometries(bySlot, true)!;
  out.computeBoundingBox();
  out.translate(0, -out.boundingBox!.min.y, 0);
  out.computeBoundingBox();
  parts.forEach((q) => q.geo.dispose());
  bySlot.forEach((g) => g.dispose());
  cache.set(type, out);
  return out;
}

export const ITEM_NAMES = [
  "apple",
  "orange",
  "mango",
  "banana",
  "salak",
  "pencil",
  "eraser",
  "ruler",
  "book",
  "sharpener",
  "football",
  "basketball",
  "volleyball",
  "shuttlecock",
  "cone",
  "rock",
];
