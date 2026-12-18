import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  cached,
  canvasToHeight,
  fbm,
  hash01,
  heightToNormal,
  makeCanvas,
  mulberry32,
  smoothstep,
  toTexture,
  valueNoise,
} from "./canvas";

/**
 * Procedural seedlings: veined leaf textures (albedo, normal, roughness drawn
 * together so the veins line up), a parametric folded and drooping leaf blade and
 * a tapered, gently leaning stem. One generator serves the big measured plant and
 * the little ones on the sample tiles.
 */

export type LeafKind = 0 | 1 | 2;
export const LEAF_KINDS: LeafKind[] = [0, 1, 2];

interface LeafStyle {
  dark: string;
  base: string;
  light: string;
  vein: string;
  /** width / length of the blade */
  aspect: number;
  /** half-width profile, 0 at both ends, 1 at its widest */
  hw: (u: number) => number;
  fold: number;
  droop: number;
  ruffle: number;
  rugose: number;
  veins: number;
}

const sinProfile = (pa: number, pb: number) => (u: number) =>
  Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, pa))), pb);

/** Chilli (narrow, pointed), tomato (toothed, puckered) and bean (broad, heart-based). */
export const LEAF: Record<LeafKind, LeafStyle> = {
  0: {
    dark: "#235c27",
    base: "#337b32",
    light: "#58a03b",
    vein: "#b6d77a",
    aspect: 0.56,
    hw: sinProfile(0.7, 0.92),
    fold: 0.1,
    droop: 0.34,
    ruffle: 0.012,
    rugose: 0.5,
    veins: 8,
  },
  1: {
    dark: "#295a2e",
    base: "#3f8838",
    light: "#68a742",
    vein: "#d0e38c",
    aspect: 0.7,
    hw: (u) => sinProfile(0.8, 0.78)(u) * (1 + 0.07 * Math.sin(u * 40)),
    fold: 0.16,
    droop: 0.28,
    ruffle: 0.05,
    rugose: 1.2,
    veins: 7,
  },
  2: {
    dark: "#2f7a2b",
    base: "#4ca13a",
    light: "#7bbf48",
    vein: "#dbee9f",
    aspect: 0.86,
    hw: sinProfile(0.62, 0.62),
    fold: 0.22,
    droop: 0.22,
    ruffle: 0.02,
    rugose: 0.35,
    veins: 6,
  },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ------------------------------------------------------------------ textures */

const LW = 256;
const LH = 512;

export interface LeafMaps {
  map: T.Texture;
  normalMap: T.Texture;
  roughnessMap: T.Texture;
}

/**
 * Leaf blade artwork in blade space: x across (centre = midrib), y along with the
 * petiole end at the bottom and the tip at the top.
 */
export function getLeafMaps(kind: LeafKind): LeafMaps {
  return cached(`leaf:${kind}`, () => {
    const st = LEAF[kind];
    const rand = mulberry32(700 + kind * 31);
    const { canvas, ctx } = makeCanvas(LW, LH);
    const { canvas: hc, ctx: hctx } = makeCanvas(LW, LH);
    const { canvas: rc, ctx: rctx } = makeCanvas(LW, LH);

    // ---- albedo
    const grad = ctx.createLinearGradient(0, LH, 0, 0);
    grad.addColorStop(0, st.dark);
    grad.addColorStop(0.4, st.base);
    grad.addColorStop(1, st.light);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LW, LH);
    // paler, thinner margin
    const rim = ctx.createLinearGradient(0, 0, LW, 0);
    rim.addColorStop(0, "rgba(190,225,120,0.28)");
    rim.addColorStop(0.16, "rgba(190,225,120,0)");
    rim.addColorStop(0.84, "rgba(190,225,120,0)");
    rim.addColorStop(1, "rgba(190,225,120,0.28)");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, LW, LH);

    // mottling + fine grain
    const blotch = fbm(LW, LH, 5, 9, 3, rand);
    const grain = valueNoise(LW, LH, 128, 256, rand);
    const img = ctx.getImageData(0, 0, LW, LH);
    for (let i = 0; i < LW * LH; i++) {
      const k = 0.88 + blotch[i] * 0.24 + (grain[i] - 0.5) * 0.08;
      img.data[i * 4] *= k;
      img.data[i * 4 + 1] *= k;
      img.data[i * 4 + 2] *= k * 0.97;
    }
    ctx.putImageData(img, 0, 0);

    hctx.fillStyle = "#9a9a9a";
    hctx.fillRect(0, 0, LW, LH);
    rctx.fillStyle = "#8c8c8c";
    rctx.fillRect(0, 0, LW, LH);

    const cx = LW / 2;
    const veinPath = (c: CanvasRenderingContext2D, side: number, t: number) => {
      const y0 = LH * (1 - t);
      const uEnd = Math.min(0.97, t + 0.17 + 0.05 * (1 - t));
      const yEnd = LH * (1 - uEnd);
      const xEnd = cx + side * st.hw(uEnd) * (LW / 2) * 0.9;
      c.beginPath();
      c.moveTo(cx, y0);
      c.quadraticCurveTo(cx + side * (xEnd - cx) * 0.62, y0 - LH * 0.015, xEnd, yEnd);
    };

    for (const [c, tone] of [
      [ctx, "vein"],
      [hctx, "height"],
      [rctx, "rough"],
    ] as const) {
      c.lineCap = "round";
      c.lineJoin = "round";
      // fine reticulate veins between the main ones
      const fine = mulberry32(900 + kind);
      for (let k = 0; k < 60; k++) {
        const t = 0.06 + fine() * 0.86;
        const side = fine() < 0.5 ? -1 : 1;
        const x = cx + side * fine() * st.hw(t) * (LW / 2) * 0.85;
        const y = LH * (1 - t);
        const len = 14 + fine() * 26;
        const a = (side * (0.5 + fine() * 0.9) * Math.PI) / 2 - Math.PI / 2;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(
          x + Math.cos(a + 0.6) * len * 0.6,
          y + Math.sin(a + 0.6) * len * 0.6,
          x + Math.cos(a) * len,
          y + Math.sin(a) * len,
        );
        c.lineWidth = 1.2;
        c.strokeStyle =
          tone === "vein"
            ? "rgba(205,232,140,0.26)"
            : tone === "height"
              ? "rgba(40,40,40,0.35)"
              : "rgba(60,60,60,0.5)";
        c.stroke();
      }
      // main side veins
      for (let i = 0; i < st.veins; i++) {
        const t = 0.07 + (0.8 * i) / Math.max(1, st.veins - 1);
        for (const side of [-1, 1]) {
          veinPath(c, side, t);
          c.lineWidth = lerp(5.2, 1.9, i / st.veins);
          c.strokeStyle =
            tone === "vein"
              ? st.vein + "cc"
              : tone === "height"
                ? "#2a2a2a"
                : "#4a4a4a";
          c.stroke();
        }
      }
      // midrib, tapering to the tip
      const taper = c.createLinearGradient(0, LH, 0, 0);
      c.beginPath();
      c.moveTo(cx, LH);
      c.lineTo(cx, LH * 0.04);
      c.lineWidth = 9;
      if (tone === "vein") {
        taper.addColorStop(0, st.vein);
        taper.addColorStop(1, st.vein + "88");
        c.strokeStyle = taper;
      } else c.strokeStyle = tone === "height" ? "#1c1c1c" : "#3c3c3c";
      c.stroke();
      c.beginPath();
      c.moveTo(cx, LH * 0.5);
      c.lineTo(cx, LH * 0.04);
      c.lineWidth = 5;
      c.stroke();
    }

    // puckered ("rugose") surface between the veins: soft blobs in the height field
    const pucker = fbm(LW, LH, 6, 12, 3, mulberry32(51 + kind));
    const hImg = hctx.getImageData(0, 0, LW, LH);
    for (let i = 0; i < LW * LH; i++) {
      const v = hImg.data[i * 4] / 255;
      const h = v * 0.8 + (pucker[i] - 0.5) * 0.26 * st.rugose + 0.1;
      const b = Math.max(0, Math.min(255, h * 255));
      hImg.data[i * 4] = hImg.data[i * 4 + 1] = hImg.data[i * 4 + 2] = b;
    }
    hctx.putImageData(hImg, 0, 0);

    // speckled stomata / trichomes (very light dots)
    const sp = mulberry32(333 + kind);
    for (let k = 0; k < 160; k++) {
      ctx.fillStyle = `rgba(230,250,200,${(0.05 + sp() * 0.07).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sp() * LW, sp() * LH, 0.7 + sp() * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // soften the veins' edge a little
    const blurred = makeCanvas(LW, LH);
    blurred.ctx.filter = "blur(0.6px)";
    blurred.ctx.drawImage(canvas, 0, 0);

    const normal = heightToNormal(canvasToHeight(hc), LW, LH, 2.1, false);
    return {
      map: toTexture(blurred.canvas, T.SRGBColorSpace, [1, 1], false),
      normalMap: toTexture(normal, T.NoColorSpace, [1, 1], false),
      roughnessMap: toTexture(rc, T.NoColorSpace, [1, 1], false),
    };
  });
}

/* ------------------------------------------------------------------ geometry */

export interface LeafOptions {
  kind: LeafKind;
  length: number;
  /** extra droop on top of the kind's own */
  droop?: number;
  phase?: number;
  /** thickness multiplier of the fold (cotyledons are fatter) */
  fold?: number;
}

/**
 * One leaf blade lying along +x from its petiole end at the origin, upper side
 * facing +y. UVs map the blade-space leaf texture.
 */
export function leafGeometry({
  kind,
  length,
  droop = 0,
  phase = 0,
  fold = 1,
}: LeafOptions) {
  const st = LEAF[kind];
  const nu = 22;
  const nv = 10;
  const pos: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu;
    const hw = st.hw(u) * st.aspect * length * 0.5;
    for (let j = 0; j <= nv; j++) {
      const v = (j / nv) * 2 - 1;
      const across = Math.abs(v);
      const x = u * length;
      const z = v * hw;
      const y =
        across * hw * st.fold * fold * 1.6 -
        (st.droop + droop) * length * u * u * 0.55 +
        st.ruffle * length * Math.sin(u * Math.PI * 3.4 + phase) * across * across * (hw / (length * 0.2));
      pos.push(x, y, z);
      uv.push(v * 0.5 + 0.5, u);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + 1;
      const c = a + nv + 1;
      const d = c + 1;
      // wound so the upper side (+y) is the front face
      index.push(a, b, c, b, d, c);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Tapered tube along a curve (radius r0 at the start, r1 at the end), with vertex colours. */
function taperedTube(
  curve: T.Curve<T.Vector3>,
  segments: number,
  radial: number,
  r0: number,
  r1: number,
  c0: T.Color,
  c1: T.Color,
) {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const col: number[] = [];
  const index: number[] = [];
  const frames = curve.computeFrenetFrames(segments, false);
  const p = new T.Vector3();
  const n = new T.Vector3();
  const c = new T.Color();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, p);
    const r = lerp(r0, r1, Math.pow(t, 0.8));
    c.copy(c0).lerp(c1, smoothstep(0, 0.85, t));
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      n.set(0, 0, 0)
        .addScaledVector(frames.normals[i], cs)
        .addScaledVector(frames.binormals[i], sn);
      pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
      nor.push(n.x, n.y, n.z);
      uv.push(j / radial, t);
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(index);
  return g;
}

function paintLeaf(g: T.BufferGeometry, c: T.Color) {
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new T.BufferAttribute(arr, 3));
  return g;
}

export interface PlantOptions {
  kind: LeafKind;
  /** stem height */
  height: number;
  /** length of the biggest leaf */
  leafLength: number;
  leaves: number;
  /** stem radius at the foot / at the tip */
  r0: number;
  r1: number;
  seed: number;
}

export interface PlantParts {
  stem: T.BufferGeometry;
  leaves: T.BufferGeometry;
  /** the tip of the shoot (where the ruler is read) */
  tip: T.Vector3;
}

const STEM_BASE = new T.Color("#7a8a3c");
const STEM_TOP = new T.Color("#4f9d3c");

/** A seedling standing on the origin: stem, petioles, leaves, cotyledons and a shoot bud. */
export function buildPlant(o: PlantOptions): PlantParts {
  const rand = mulberry32(o.seed * 977 + o.kind * 131 + 5);
  const lean = (rand() - 0.5) * 2;
  const pts: T.Vector3[] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push(
      new T.Vector3(
        lean * o.height * 0.045 * t * t + Math.sin(t * 5 + o.seed) * o.height * 0.008,
        o.height * t,
        Math.cos(t * 4 + o.seed * 2) * o.height * 0.01,
      ),
    );
  }
  const curve = new T.CatmullRomCurve3(pts);
  const stemParts: T.BufferGeometry[] = [
    taperedTube(curve, 28, 9, o.r0, o.r1, STEM_BASE, STEM_TOP),
  ];
  const leafParts: T.BufferGeometry[] = [];

  const tmpPos = new T.Vector3();
  const place = (
    f: number,
    angle: number,
    pitch: number,
    size: number,
    kind: LeafKind,
    tone: T.Color,
    extra: Partial<LeafOptions> = {},
    petiole = 0.2,
  ) => {
    curve.getPointAt(Math.min(1, Math.max(0, f)), tmpPos);
    const base = tmpPos.clone();
    const dir = new T.Vector3(Math.cos(angle), 0, -Math.sin(angle));
    const pet = size * petiole;
    const up = Math.sin(pitch);
    const out = Math.cos(pitch);
    const end = base
      .clone()
      .addScaledVector(dir, pet * out)
      .add(new T.Vector3(0, pet * up, 0));
    if (pet > 0.002) {
      const cyl = new T.CylinderGeometry(o.r1 * 0.5, o.r1 * 0.75, pet, 5, 1);
      cyl.translate(0, pet / 2, 0);
      const q = new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        end.clone().sub(base).normalize(),
      );
      cyl.applyQuaternion(q);
      cyl.translate(base.x, base.y, base.z);
      const cn = cyl.attributes.position.count;
      const arr = new Float32Array(cn * 3);
      for (let i = 0; i < cn; i++) {
        arr[i * 3] = STEM_TOP.r;
        arr[i * 3 + 1] = STEM_TOP.g;
        arr[i * 3 + 2] = STEM_TOP.b;
      }
      cyl.setAttribute("color", new T.BufferAttribute(arr, 3));
      stemParts.push(cyl);
    }
    const leaf = leafGeometry({
      kind,
      length: size,
      phase: rand() * 6.28,
      droop: (1 - pitch / 1.2) * 0.08,
      ...extra,
    });
    leaf.rotateZ(pitch);
    leaf.rotateY(angle);
    leaf.translate(end.x, end.y, end.z);
    leafParts.push(paintLeaf(leaf, tone));
  };

  // leaves alternate round the stem by the golden angle; the young ones on top are smaller and more upright
  const count = Math.max(2, o.leaves);
  const tone = new T.Color();
  for (let k = 0; k < count; k++) {
    const f = lerp(0.2, 0.93, count === 1 ? 0 : k / (count - 1));
    const size = o.leafLength * lerp(1, 0.52, f) * (0.92 + rand() * 0.16);
    const pitch = lerp(0.04, 0.78, f) + (rand() - 0.5) * 0.2;
    const angle = o.seed * 1.7 + k * 2.399;
    tone
      .set("#ffffff")
      .multiplyScalar(0.9 + hash01(k, o.seed) * 0.16 + f * 0.04);
    place(f, angle, pitch, size, o.kind, tone.clone());
  }
  // two seed leaves at the foot
  const seed = new T.Color("#e6f2c0");
  for (const s of [0, 1]) {
    place(
      0.035,
      o.seed + s * Math.PI + 0.4,
      0.06,
      o.leafLength * 0.34,
      2,
      seed,
      { fold: 1.6, droop: 0.05 },
      0.06,
    );
  }
  // shoot bud: three tiny leaves folded up around the tip
  for (let s = 0; s < 3; s++) {
    place(
      1,
      o.seed * 2 + s * 2.094,
      1.2,
      o.leafLength * 0.3,
      o.kind,
      new T.Color("#e9f6bd"),
      { droop: -0.04 },
      0.03,
    );
  }

  const stem = mergeGeometries(stemParts, false)!;
  const leaves = mergeGeometries(leafParts, false)!;
  stemParts.forEach((g) => g.dispose());
  leafParts.forEach((g) => g.dispose());
  return { stem, leaves, tip: curve.getPointAt(1) };
}
