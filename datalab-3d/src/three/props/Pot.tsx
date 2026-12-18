import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as T from "three";
import { lathe } from "../geo";
import { cached, fbm, mulberry32 } from "../pbr/canvas";
import { useSoil, useTerracotta } from "../pbr/materials";

/** Subdivides long segments so lathe UVs stay roughly proportional to arc length. */
function resample(profile: [number, number][], spacing: number) {
  const out: [number, number][] = [profile[0]];
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1];
    const [r1, y1] = profile[i];
    const n = Math.max(1, Math.ceil(Math.hypot(r1 - r0, y1 - y0) / spacing));
    for (let k = 1; k <= n; k++)
      out.push([r0 + ((r1 - r0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

/** The pot's soil line is at y = 1.1 (the ruler's zero); the rim stands a little above it. */
export const SOIL_Y = 1.1;

const POT: [number, number][] = [
  [0, 0.08],
  [0.5, 0.08],
  [0.575, 0.085],
  [0.615, 0.13],
  [0.66, 0.4],
  [0.74, 0.86],
  [0.79, 1.02],
  [0.815, 1.08],
  [0.9, 1.09],
  [0.935, 1.12],
  [0.945, 1.16],
  [0.925, 1.2],
  [0.88, 1.215],
  [0.83, 1.2],
  [0.815, 1.16],
  [0.8, 1.12],
  [0.78, 0.98],
];

const SAUCER: [number, number][] = [
  [0, 0.0],
  [0.8, 0.0],
  [0.98, 0.025],
  [1.04, 0.07],
  [1.05, 0.11],
  [1.02, 0.125],
  [0.97, 0.105],
  [0.84, 0.08],
  [0.0, 0.08],
];

function potGeometry() {
  return cached("geo:pot", () => lathe(resample(POT, 0.07), 72));
}
function saucerGeometry() {
  return cached("geo:saucer", () => lathe(resample(SAUCER, 0.07), 72));
}

/** Soil: a square grid squeezed into a disc (no pole pinching), gently lumpy and a touch domed. */
function soilGeometry(radius: number) {
  return cached(`geo:soil:${radius}`, () => {
    const N = 28;
    const bump = fbm(64, 64, 6, 6, 3, mulberry32(77));
    const pos: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= N; j++) {
      for (let i = 0; i <= N; i++) {
        const s = (i / N) * 2 - 1;
        const t = (j / N) * 2 - 1;
        const x = s * Math.sqrt(1 - (t * t) / 2);
        const z = t * Math.sqrt(1 - (s * s) / 2);
        const r2 = x * x + z * z;
        const b = bump[Math.min(63, Math.floor((j / N) * 63)) * 64 + Math.min(63, Math.floor((i / N) * 63))];
        pos.push(x * radius, SOIL_Y + 0.03 * (1 - r2) + (b - 0.5) * 0.05 - 0.01 * r2, z * radius);
        uv.push(s * 0.5 + 0.5, t * 0.5 + 0.5);
      }
    }
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * (N + 1) + i;
        index.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  });
}

const PEBBLE_TONES = ["#9a8f82", "#b9ad9b", "#6f665d", "#d8d0c0", "#8c7c68"];

/** A few pebbles and perlite grains on the soil. */
function Pebbles({ count = 16 }: { count?: number }) {
  const ref = useRef<T.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const rand = mulberry32(4242);
    const m = new T.Matrix4();
    const q = new T.Quaternion();
    const e = new T.Euler();
    const c = new T.Color();
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 0.62;
      const s = 0.022 + rand() * 0.034;
      e.set(rand() * 3, rand() * 3, rand() * 3);
      q.setFromEuler(e);
      m.compose(
        new T.Vector3(Math.cos(a) * r, SOIL_Y + 0.012 + s * 0.2, Math.sin(a) * r),
        q,
        new T.Vector3(s, s * 0.6, s * 0.85),
      );
      ref.current.setMatrixAt(i, m);
      c.set(PEBBLE_TONES[i % PEBBLE_TONES.length]);
      ref.current.setColorAt(i, c);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [count]);
  const geo = useMemo(() => new T.IcosahedronGeometry(1, 1), []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, count]} castShadow receiveShadow>
      <meshStandardMaterial roughness={0.8} metalness={0} />
    </instancedMesh>
  );
}

/**
 * A terracotta pot on its saucer, filled with soil up to y = 1.1. Children (the plant) are
 * placed at the middle of the soil surface.
 */
export function Pot({
  tint = "#ffffff",
  pebbles = true,
  children,
}: {
  tint?: string;
  pebbles?: boolean;
  children?: React.ReactNode;
}) {
  const clay = useTerracotta(tint, [4.2, 1.7]);
  const clay2 = useTerracotta(tint, [4.6, 1.2]);
  const soil = useSoil([1.6, 1.6]);
  return (
    <group>
      <mesh geometry={saucerGeometry()} material={clay2} castShadow receiveShadow />
      <mesh geometry={potGeometry()} material={clay} castShadow receiveShadow />
      <mesh geometry={soilGeometry(0.8)} material={soil} receiveShadow castShadow />
      {pebbles && <Pebbles />}
      <group position={[0, SOIL_Y + 0.01, 0]}>{children}</group>
    </group>
  );
}
