import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps } from '../pbr/textures';
import { BrassMaterial, CastIronMaterial, ChromeMaterial, OakWoodMaterial, RetortStand, Rod, RubberMaterial, SteelMaterial } from '../labMaterials';

/* ============================================================================
 * Modul 3 Tuas — realistic PBR lever examples (seesaw, wheelbarrow, nutcracker,
 * lab tweezers, anatomical arm). Each moving part is driven by the refs owned by
 * SimpleMachinesScene's useFrame; pivots sit at the ref group origins:
 *  - seesawRef      : axle at (0, 0.98, 0), rotation.z
 *  - wheelbarrowRef : wheel axle at (-1.55, 0.36, 0), rotation.z (lifts the handles)
 *  - nutTop/BotRef  : hinge at the origin of the nutcracker group, arms along +X
 *  - tweezerTop/Bot : spring root at the origin of the tweezer group, arms along +X
 *  - armRef/bicepRef: elbow at the origin of the arm group, forearm along +X
 * ========================================================================== */

type V3 = [number, number, number];
type GroupRef = React.RefObject<THREE.Group | null>;
type MeshRef = React.RefObject<THREE.Mesh | null>;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const UP = new THREE.Vector3(0, 1, 0);

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ------------------------------------------------------------------ */
/* Procedural textures (module cached)                                 */
/* ------------------------------------------------------------------ */

function canvasTexture(canvas: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function heightToNormalCanvas(h: Float32Array, w: number, hh: number, strength: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hh;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, hh);
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (h[y * w + ((x + 1) % w)] - h[y * w + ((x - 1 + w) % w)]) * strength;
      const dy = (h[((y + 1) % hh) * w + x] - h[((y - 1 + hh) % hh) * w + x]) * strength;
      const nx = -dx;
      const ny = dy; // canvas rows run opposite to texture v
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const i = (y * w + x) * 4;
      img.data[i] = (nx * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

let knurlCache: THREE.Texture | null = null;
/** Diamond knurl height field -> tangent-space normal map (8 diamonds per UV unit). */
function getKnurlNormalMap() {
  if (knurlCache) return knurlCache;
  const S = 128;
  const P = 16;
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const a = ((((x + y) % P) + P) % P) / P;
      const b = ((((x - y) % P) + P) % P) / P;
      h[y * S + x] = Math.min(1 - Math.abs(2 * a - 1), 1 - Math.abs(2 * b - 1));
    }
  }
  knurlCache = canvasTexture(heightToNormalCanvas(h, S, S, 2.4), false);
  return knurlCache;
}

let muscleCache: { map: THREE.Texture; normalMap: THREE.Texture } | null = null;
/** Skeletal muscle: parallel fibre bundles along v, faint cross-striation, tendon-white ends. */
function getMuscleMaps() {
  if (muscleCache) return muscleCache;
  const W = 256;
  const H = 256;
  const rand = rng(911);
  const prof = new Float32Array(W);
  const bright = new Float32Array(W);
  let x = 0;
  while (x < W) {
    const fw = 2 + Math.floor(rand() * 3);
    const b = 0.78 + rand() * 0.3;
    for (let k = 0; k < fw && x + k < W; k++) {
      prof[x + k] = Math.sin((Math.PI * (k + 0.5)) / fw);
      bright[x + k] = b;
    }
    x += fw;
  }
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(W, H);
  const h = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const end = smoothstep(0.8, 0.96, Math.abs(y / (H - 1) - 0.5) * 2);
    for (let xx = 0; xx < W; xx++) {
      const s = 0.94 + 0.06 * Math.sin(y * 1.7 + bright[xx] * 20);
      const shade = bright[xx] * s * (0.82 + 0.18 * prof[xx]);
      const i = (y * W + xx) * 4;
      const r = 156 * shade;
      const g = 38 * shade;
      const bl = 40 * shade;
      img.data[i] = r + (226 - r) * end;
      img.data[i + 1] = g + (218 - g) * end;
      img.data[i + 2] = bl + (204 - bl) * end;
      img.data[i + 3] = 255;
      h[y * W + xx] = prof[xx] * 0.8 * (1 - end * 0.7) + 0.08 * Math.sin(y * 1.7);
    }
  }
  ctx.putImageData(img, 0, 0);
  muscleCache = { map: canvasTexture(c, true), normalMap: canvasTexture(heightToNormalCanvas(h, W, H, 1.6), false) };
  return muscleCache;
}

/** Per-use clone so repeat can differ while sharing the GPU image. */
function useTiled(src: THREE.Texture, rx: number, ry: number) {
  const t = useMemo(() => {
    const c = src.clone();
    c.repeat.set(rx, ry);
    c.needsUpdate = true;
    return c;
  }, [src, rx, ry]);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

/* ------------------------------------------------------------------ */
/* Shared materials & small parts                                      */
/* ------------------------------------------------------------------ */

const NS_BRUSH = new THREE.Vector2(0.1, 0.1);
const NS_PEEL = new THREE.Vector2(0.08, 0.08);

/** Brushed stainless, tuned like the scissors blade (not a black mirror). */
const Stainless: React.FC<{ color?: string; roughness?: number; repeat?: [number, number] }> = ({
  color = '#eef1f4',
  roughness = 0.26,
  repeat = [3, 1],
}) => {
  const maps = useMemo(() => getBrushedMetalMaps(repeat), [repeat]);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.9}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={NS_BRUSH}
      clearcoat={0.3}
      clearcoatRoughness={0.1}
      envMapIntensity={1.9}
    />
  );
};

/** Powder-coat / enamel paint with a faint orange-peel normal. */
const Enamel: React.FC<{ color: string; roughness?: number; metalness?: number; side?: THREE.Side }> = ({
  color,
  roughness = 0.38,
  metalness = 0.25,
  side = THREE.FrontSide,
}) => {
  const peel = useMemo(() => getGranularMaps('#808080', 0.12, [6, 6]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={metalness}
      roughness={roughness}
      normalMap={peel.normalMap}
      normalScale={NS_PEEL}
      clearcoat={0.7}
      clearcoatRoughness={0.22}
      side={side}
    />
  );
};

const HexBolt: React.FC<{ position: V3; rotation?: V3; size?: number }> = ({ position, rotation = [0, 0, 0], size = 1 }) => (
  <group position={position} rotation={rotation} scale={size}>
    <mesh position={[0, 0.002, 0]}>
      <cylinderGeometry args={[0.03, 0.03, 0.004, 20]} />
      <SteelMaterial roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.012, 0]} castShadow>
      <cylinderGeometry args={[0.021, 0.021, 0.016, 6]} />
      <SteelMaterial roughness={0.32} color="#c9cfd6" />
    </mesh>
  </group>
);

/** Ribbed rubber hand grip, lathed along +Y from 0 to len. */
function ribbedGripGeometry(len: number, r: number, ribs: number) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(r * 1.18, 0), new THREE.Vector2(r * 1.24, 0.012), new THREE.Vector2(r * 1.16, 0.03)];
  const a = 0.04;
  const b = len - 0.03;
  const N = ribs * 6;
  for (let i = 0; i <= N; i++) {
    pts.push(new THREE.Vector2(r + 0.0045 * (0.5 + 0.5 * Math.cos((2 * Math.PI * i) / 6)), a + ((b - a) * i) / N));
  }
  pts.push(new THREE.Vector2(r * 1.06, len - 0.01), new THREE.Vector2(r * 0.8, len), new THREE.Vector2(0, len));
  return new THREE.LatheGeometry(pts, 28);
}

/** Orients children so local +Y runs from a toward b. */
const Along: React.FC<{ a: V3; b: V3; children: React.ReactNode }> = ({ a, b, children }) => {
  const q = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [a[0], a[1], a[2], b[0], b[1], b[2]],
  );
  return (
    <group position={a} quaternion={q}>
      {children}
    </group>
  );
};

/** Capsule between two points (bones of the hand). */
const Capsule: React.FC<{ a: V3; b: V3; r: number; children: React.ReactNode }> = ({ a, b, r, children }) => {
  const { mid, len, q } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    return {
      mid: va.clone().add(vb).multiplyScalar(0.5),
      len: Math.max(0.001, d.length()),
      q: new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a[0], a[1], a[2], b[0], b[1], b[2]]);
  return (
    <mesh position={mid} quaternion={q} castShadow receiveShadow>
      <capsuleGeometry args={[r, len, 4, 12]} />
      {children}
    </mesh>
  );
};

/* ================================================================== */
/* 1. Playground seesaw (jungkat-jungkit)                              */
/* ================================================================== */

const FRAME_YELLOW = '#e3a614';
const SEESAW_PIVOT_Y = 0.98;

const PillowBlock: React.FC<{ position: V3 }> = ({ position }) => (
  <group position={position}>
    <RoundedBox args={[0.4, 0.05, 0.17]} radius={0.012} smoothness={3} position={[0, -0.075, 0]} castShadow receiveShadow>
      <CastIronMaterial color="#39434e" />
    </RoundedBox>
    <RoundedBox args={[0.2, 0.08, 0.15]} radius={0.015} smoothness={3} position={[0, -0.04, 0]} castShadow>
      <CastIronMaterial color="#39434e" />
    </RoundedBox>
    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.095, 0.095, 0.15, 36]} />
      <CastIronMaterial color="#39434e" />
    </mesh>
    {/* sealed bearing faces */}
    {[1, -1].map((s) => (
      <mesh key={s} position={[0, 0, s * 0.0795]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
        <ringGeometry args={[0.04, 0.075, 36]} />
        <meshPhysicalMaterial color="#1b1d21" roughness={0.5} metalness={0.2} />
      </mesh>
    ))}
    {[1, -1].map((s) => (
      <mesh key={`r${s}`} position={[0, 0, s * 0.084]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
        <ringGeometry args={[0.038, 0.046, 36]} />
        <SteelMaterial roughness={0.25} />
      </mesh>
    ))}
    {[-0.15, 0.15].map((bx) => (
      <HexBolt key={bx} position={[bx, -0.05, 0]} />
    ))}
    {/* grease nipple */}
    <mesh position={[0, 0.1, 0]}>
      <cylinderGeometry args={[0.018, 0.018, 0.02, 6]} />
      <BrassMaterial roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.122, 0]}>
      <cylinderGeometry args={[0.008, 0.01, 0.026, 12]} />
      <BrassMaterial roughness={0.3} />
    </mesh>
  </group>
);

/** Stack of enamelled cast-iron weight plates on a brass spindle; stamped label on top. */
const WeightStack: React.FC<{ position: V3; discs: number; radius: number; label: string; color: string }> = ({
  position,
  discs,
  radius,
  label,
  color,
}) => {
  const H = 0.07;
  const geo = useMemo(
    () =>
      new THREE.LatheGeometry(
        (
          [
            [0.032, 0],
            [radius - 0.014, 0],
            [radius, 0.012],
            [radius, H - 0.012],
            [radius - 0.014, H],
            [0.05, H],
            [0.044, H - 0.008],
            [0.032, H - 0.008],
            [0.032, 0.0005],
          ] as [number, number][]
        ).map(([r, y]) => new THREE.Vector2(r, y)),
        56,
      ),
    [radius],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  const hammer = useMemo(() => getGranularMaps('#808080', 0.22, [3, 3]), []);
  const top = discs * (H + 0.004);
  return (
    <group position={position}>
      {Array.from({ length: discs }, (_, i) => (
        <mesh key={i} geometry={geo} position={[0, i * (H + 0.004), 0]} rotation={[0, i * 0.9, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            color={color}
            metalness={0.35}
            roughness={0.42}
            normalMap={hammer.normalMap}
            normalScale={new THREE.Vector2(0.22, 0.22)}
            clearcoat={0.6}
            clearcoatRoughness={0.25}
          />
        </mesh>
      ))}
      <mesh position={[0, top / 2 + 0.01, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, top + 0.02, 20]} />
        <BrassMaterial roughness={0.25} />
      </mesh>
      <mesh position={[0, top + 0.035, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.045, 0.04, 28]} />
        <BrassMaterial roughness={0.32} />
      </mesh>
      <mesh position={[0, top + 0.055, 0]} scale={[1, 0.35, 1]}>
        <sphereGeometry args={[0.045, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <BrassMaterial roughness={0.22} />
      </mesh>
      <Text
        position={[0, top - 0.004 + 0.0045, radius * 0.6]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.05}
        letterSpacing={0.06}
        color="#f8fafc"
        anchorX="center"
        anchorY="middle"
      >
        {label}
      </Text>
    </group>
  );
};

export const PlaygroundSeesaw: React.FC<{ seesawRef: GroupRef; children?: React.ReactNode }> = ({ seesawRef, children }) => {
  const gripGeo = useMemo(() => ribbedGripGeometry(0.2, 0.026, 7), []);
  useEffect(() => () => gripGeo.dispose(), [gripGeo]);

  return (
    <group>
      {/* Welded tubular A-frames with bolted foot plates */}
      {[-0.42, 0.42].map((z) => (
        <group key={z}>
          {[-1, 1].map((s) => (
            <group key={s}>
              <Rod a={[s * 0.62, 0.05, z]} b={[s * 0.03, 0.88, z]} radius={0.042} radialSegments={20}>
                <Enamel color={FRAME_YELLOW} />
              </Rod>
              <RoundedBox args={[0.28, 0.03, 0.18]} radius={0.008} smoothness={2} position={[s * 0.64, 0.015, z]} castShadow receiveShadow>
                <Enamel color={FRAME_YELLOW} />
              </RoundedBox>
              {[-0.06, 0.06].map((dz) => (
                <HexBolt key={dz} position={[s * 0.73, 0.03, z + dz]} />
              ))}
            </group>
          ))}
          <Rod a={[-0.62, 0.06, z]} b={[0.62, 0.06, z]} radius={0.03} radialSegments={16}>
            <Enamel color={FRAME_YELLOW} />
          </Rod>
          <RoundedBox args={[0.32, 0.1, 0.05]} radius={0.012} smoothness={2} position={[0, 0.84, z]} castShadow>
            <Enamel color={FRAME_YELLOW} />
          </RoundedBox>
          <PillowBlock position={[0, SEESAW_PIVOT_Y, z]} />
        </group>
      ))}
      {[-0.315, 0.315].map((x) => (
        <Rod key={x} a={[x, 0.45, -0.42]} b={[x, 0.45, 0.42]} radius={0.03} radialSegments={16}>
          <Enamel color={FRAME_YELLOW} />
        </Rod>
      ))}

      {/* Through axle with washers and nuts */}
      <mesh position={[0, SEESAW_PIVOT_Y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.036, 1.12, 24]} />
        <SteelMaterial roughness={0.24} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s} position={[0, SEESAW_PIVOT_Y, s * 0.51]} rotation={[Math.PI / 2, 0, 0]}>
          <mesh>
            <cylinderGeometry args={[0.06, 0.06, 0.008, 28]} />
            <SteelMaterial roughness={0.3} />
          </mesh>
          <mesh position={[0, s * 0.022, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 0.036, 6]} />
            <SteelMaterial roughness={0.3} color="#c9cfd6" />
          </mesh>
        </group>
      ))}

      {/* Rocking beam */}
      <group ref={seesawRef} position={[0, SEESAW_PIVOT_Y, 0]}>
        {/* Pivot sleeve + welded saddle */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.068, 0.068, 0.62, 32]} />
          <Enamel color={FRAME_YELLOW} />
        </mesh>
        <RoundedBox args={[0.76, 0.03, 0.6]} radius={0.008} smoothness={2} position={[0, 0.085, 0]} castShadow receiveShadow>
          <Enamel color={FRAME_YELLOW} />
        </RoundedBox>
        {[-0.22, 0, 0.22].map((wz) => (
          <mesh key={wz} position={[0, 0.045, wz]} castShadow>
            <boxGeometry args={[0.28, 0.07, 0.016]} />
            <Enamel color={FRAME_YELLOW} />
          </mesh>
        ))}

        {/* Varnished hardwood plank */}
        <RoundedBox args={[4.44, 0.12, 0.56]} radius={0.02} smoothness={3} position={[0, 0.16, 0]} castShadow receiveShadow>
          <OakWoodMaterial repeat={[2.2, 0.4]} color="#f0d8b4" roughness={0.55} />
        </RoundedBox>
        {/* Carriage bolts through plank into the saddle */}
        {[-0.28, 0.28].flatMap((bx) =>
          [-0.19, 0.19].map((bz) => (
            <mesh key={`${bx}${bz}`} position={[bx, 0.221, bz]} scale={[1, 0.4, 1]} castShadow>
              <sphereGeometry args={[0.03, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <SteelMaterial roughness={0.3} />
            </mesh>
          )),
        )}
        {/* Pressed-steel end caps */}
        {[-1, 1].map((s) => (
          <RoundedBox key={s} args={[0.07, 0.16, 0.6]} radius={0.012} smoothness={2} position={[s * 2.235, 0.16, 0]} castShadow>
            <Enamel color={FRAME_YELLOW} />
          </RoundedBox>
        ))}
        {/* Rubber bump stops under the ends */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 2.0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.4, 24]} />
            <RubberMaterial color="#17191d" />
          </mesh>
        ))}
        {/* Moulded seat pads */}
        {[-1, 1].map((s) => (
          <RoundedBox key={s} args={[0.56, 0.06, 0.5]} radius={0.025} smoothness={4} position={[s * 1.9, 0.252, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial color="#b3261e" roughness={0.5} clearcoat={0.3} clearcoatRoughness={0.4} sheen={0.5} sheenRoughness={0.6} sheenColor="#ffffff" />
          </RoundedBox>
        ))}
        {/* T-handles with ribbed rubber grips */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 1.42, 0, 0]}>
            <mesh position={[0, 0.232, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.065, 0.02, 28]} />
              <Enamel color={FRAME_YELLOW} />
            </mesh>
            <Rod a={[0, 0.22, 0]} b={[0, 0.6, 0]} radius={0.026} radialSegments={18}>
              <Enamel color={FRAME_YELLOW} />
            </Rod>
            <Rod a={[0, 0.6, -0.22]} b={[0, 0.6, 0.22]} radius={0.022} radialSegments={18}>
              <Enamel color={FRAME_YELLOW} />
            </Rod>
            <mesh position={[0, 0.6, 0]} castShadow>
              <sphereGeometry args={[0.03, 16, 12]} />
              <Enamel color={FRAME_YELLOW} />
            </mesh>
            {[1, -1].map((gz) => (
              <mesh key={gz} geometry={gripGeo} position={[0, 0.6, gz * 0.04]} rotation={[gz * (Math.PI / 2), 0, 0]} castShadow>
                <RubberMaterial color="#1c1f24" />
              </mesh>
            ))}
          </group>
        ))}
        {/* Loads */}
        <WeightStack position={[-1.9, 0.284, 0]} discs={3} radius={0.22} label="10 kg" color="#c2610c" />
        <WeightStack position={[1.9, 0.284, 0]} discs={2} radius={0.18} label="5 kg" color="#0369a1" />
        {children}
      </group>
    </group>
  );
};

/* ================================================================== */
/* 2. Wheelbarrow (gerobak dorong)                                     */
/* ================================================================== */

function rrRing(cx: number, hx: number, hz: number, r: number, k: number) {
  const out: THREE.Vector2[] = [];
  const cs: [number, number, number][] = [
    [cx + hx - r, hz - r, 0],
    [cx - hx + r, hz - r, Math.PI / 2],
    [cx - hx + r, -hz + r, Math.PI],
    [cx + hx - r, -hz + r, (3 * Math.PI) / 2],
  ];
  for (const [ox, oz, a0] of cs) {
    for (let j = 0; j <= k; j++) {
      const a = a0 + (j / k) * (Math.PI / 2);
      out.push(new THREE.Vector2(ox + r * Math.cos(a), oz + r * Math.sin(a)));
    }
  }
  return out;
}

const TRAY_BOT = rrRing(1.35, 0.45, 0.33, 0.12, 6);
const TRAY_TOP = rrRing(1.2, 0.85, 0.6, 0.2, 6);
const TRAY_YB = 0.27;
const TRAY_YT = 0.86;
const TRAY_N = TRAY_BOT.length;
const SOIL_Y = 0.79;
const SOIL_F = (SOIL_Y - TRAY_YB) / (TRAY_YT - TRAY_YB);

/** Point i of the pressed-steel tray ring at height fraction f (walls bulge slightly). */
function trayPoint(i: number, f: number) {
  const b = TRAY_BOT[i];
  const t = TRAY_TOP[i];
  const cx = 1.35 + (1.2 - 1.35) * f;
  const x = b.x + (t.x - b.x) * f;
  const z = b.y + (t.y - b.y) * f;
  const bul = 1 + 0.035 * Math.sin(Math.PI * f);
  return new THREE.Vector3(cx + (x - cx) * bul, TRAY_YB + (TRAY_YT - TRAY_YB) * f, z * bul);
}

function soilPoint(i: number, s: number) {
  const p = trayPoint(((i % TRAY_N) + TRAY_N) % TRAY_N, SOIL_F);
  const cx = 1.22;
  const lump = (1 - s) * 0.024 * Math.sin(i * 1.9 + s * 9.0) * Math.cos(i * 0.7 - s * 5.0);
  return new THREE.Vector3(cx + (p.x - cx) * 0.995 * s, SOIL_Y + 0.2 * Math.pow(1 - s * s, 1.3) + lump, p.z * 0.995 * s);
}

function buildTrayGeometries() {
  const L = 8;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let l = 0; l <= L; l++) {
    for (let i = 0; i < TRAY_N; i++) {
      const p = trayPoint(i, l / L);
      pos.push(p.x, p.y, p.z);
    }
  }
  for (let l = 0; l < L; l++) {
    for (let i = 0; i < TRAY_N; i++) {
      const a = l * TRAY_N + i;
      const b = l * TRAY_N + ((i + 1) % TRAY_N);
      const c = (l + 1) * TRAY_N + ((i + 1) % TRAY_N);
      const d = (l + 1) * TRAY_N + i;
      idx.push(a, b, d, b, c, d);
    }
  }
  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  walls.setIndex(idx);
  walls.computeVertexNormals();

  const bottom = new THREE.ShapeGeometry(new THREE.Shape(TRAY_BOT), 4);
  bottom.rotateX(Math.PI / 2);
  bottom.translate(0, TRAY_YB, 0);

  const rimCurve = new THREE.CatmullRomCurve3(
    Array.from({ length: TRAY_N }, (_, i) => trayPoint(i, 1)),
    true,
    'centripetal',
  );
  const rim = new THREE.TubeGeometry(rimCurve, 200, 0.022, 10, true);

  // Soil mound
  const K = 12;
  const sp: number[] = [];
  const su: number[] = [];
  const si: number[] = [];
  const rand = rng(77);
  for (let j = 0; j <= K; j++) {
    const s = j / K;
    for (let i = 0; i < TRAY_N; i++) {
      const p = soilPoint(i, s);
      p.y += j > 0 && j < K ? (rand() - 0.5) * 0.012 : 0;
      sp.push(p.x, p.y, p.z);
      su.push(p.x * 1.4, p.z * 1.4);
    }
  }
  for (let j = 0; j < K; j++) {
    for (let i = 0; i < TRAY_N; i++) {
      const a = j * TRAY_N + i;
      const b = j * TRAY_N + ((i + 1) % TRAY_N);
      const c = (j + 1) * TRAY_N + ((i + 1) % TRAY_N);
      const d = (j + 1) * TRAY_N + i;
      si.push(a, d, b, b, d, c);
    }
  }
  const soil = new THREE.BufferGeometry();
  soil.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  soil.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
  soil.setIndex(si);
  soil.computeVertexNormals();

  return { walls, bottom, rim, soil };
}

const TYRE_LUGS = 32;

const PneumaticWheel: React.FC = () => {
  const geos = useMemo(() => {
    const prof: THREE.Vector2[] = [];
    const A = Math.PI / 2 + 0.9;
    for (let i = 0; i <= 40; i++) {
      const th = -A + (2 * A * i) / 40;
      prof.push(new THREE.Vector2(0.275 + 0.07 * Math.cos(th), 0.085 * Math.sin(th)));
    }
    const tyre = new THREE.LatheGeometry(prof, 72);
    tyre.rotateX(Math.PI / 2);
    const rim = new THREE.LatheGeometry(
      (
        [
          [0.226, -0.074],
          [0.236, -0.066],
          [0.231, -0.057],
          [0.213, -0.05],
          [0.21, -0.026],
          [0.196, -0.018],
          [0.196, 0.018],
          [0.21, 0.026],
          [0.213, 0.05],
          [0.231, 0.057],
          [0.236, 0.066],
          [0.226, 0.074],
        ] as [number, number][]
      ).map(([r, y]) => new THREE.Vector2(r, y)),
      64,
    );
    rim.rotateX(Math.PI / 2);
    const dish = new THREE.LatheGeometry(
      (
        [
          [0.198, 0.0],
          [0.16, 0.008],
          [0.1, 0.03],
          [0.058, 0.038],
        ] as [number, number][]
      ).map(([r, y]) => new THREE.Vector2(r, y)),
      56,
    );
    dish.rotateX(Math.PI / 2);
    return { tyre, rim, dish };
  }, []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);

  const lugs = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = lugs.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const qz = new THREE.Quaternion();
    const qy = new THREE.Quaternion();
    const Z = new THREE.Vector3(0, 0, 1);
    let k = 0;
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < TYRE_LUGS; i++) {
        const phi = ((i + row * 0.5) / TYRE_LUGS) * Math.PI * 2;
        o.position.set(Math.cos(phi) * 0.351, Math.sin(phi) * 0.351, row ? 0.034 : -0.034);
        qz.setFromAxisAngle(Z, phi - Math.PI / 2);
        qy.setFromAxisAngle(UP, row ? 0.5 : -0.5);
        o.quaternion.copy(qz).multiply(qy);
        o.updateMatrix();
        m.setMatrixAt(k++, o.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, []);

  return (
    <group>
      <mesh geometry={geos.tyre} castShadow receiveShadow>
        <RubberMaterial color="#1a1c20" />
      </mesh>
      <instancedMesh ref={lugs} args={[undefined, undefined, TYRE_LUGS * 2]} castShadow receiveShadow>
        <boxGeometry args={[0.05, 0.022, 0.06]} />
        <RubberMaterial color="#1a1c20" />
      </instancedMesh>
      <mesh geometry={geos.rim} castShadow receiveShadow>
        <Enamel color="#b91c1c" roughness={0.34} side={THREE.DoubleSide} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} geometry={geos.dish} scale={[1, 1, s]} castShadow receiveShadow>
          <Enamel color="#b91c1c" roughness={0.34} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* Hub with sealed bearings */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.056, 0.056, 0.17, 28]} />
        <SteelMaterial roughness={0.35} color="#9aa3ad" />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, 0, s * 0.087]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.006, 24]} />
          <ChromeMaterial roughness={0.2} />
        </mesh>
      ))}
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.082, Math.sin(a) * 0.082, 0.045]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.011, 0.011, 0.01, 6]} />
            <SteelMaterial roughness={0.3} />
          </mesh>
        );
      })}
      {/* Valve stem */}
      <group position={[0.12, 0.163, 0.03]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.009, 0.05, 12]} />
          <RubberMaterial color="#202226" />
        </mesh>
        <mesh position={[0, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.009, 0.009, 0.016, 12]} />
          <BrassMaterial roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
};

const RAIL_COLOR = '#2a2f36';

export const Wheelbarrow: React.FC<{ wheelbarrowRef: GroupRef; children?: React.ReactNode }> = ({ wheelbarrowRef, children }) => {
  const tray = useMemo(() => buildTrayGeometries(), []);
  useEffect(() => () => Object.values(tray).forEach((g) => g.dispose()), [tray]);
  const rails = useMemo(
    () =>
      [1, -1].map((s) => {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0.02, 0.0, 0.13 * s),
          new THREE.Vector3(0.3, 0.1, 0.16 * s),
          new THREE.Vector3(0.9, 0.2, 0.27 * s),
          new THREE.Vector3(1.9, 0.24, 0.32 * s),
          new THREE.Vector3(2.8, 0.3, 0.33 * s),
          new THREE.Vector3(3.6, 0.36, 0.33 * s),
        ]);
        return new THREE.TubeGeometry(curve, 96, 0.03, 14, false);
      }),
    [],
  );
  useEffect(() => () => rails.forEach((g) => g.dispose()), [rails]);
  const gripGeo = useMemo(() => ribbedGripGeometry(0.46, 0.032, 10), []);
  useEffect(() => () => gripGeo.dispose(), [gripGeo]);

  const soilMaps = useMemo(() => getGranularMaps('#5b3b24', 0.55, [1, 1]), []);
  const brickMaps = useMemo(() => getGranularMaps('#a3472d', 0.35, [1, 1]), []);
  const stoneMaps = useMemo(() => getGranularMaps('#8a8580', 0.3, [1, 1]), []);

  const bricks = useMemo(
    () =>
      [
        { p: soilPoint(5, 0.4), ry: 0.5, rx: 0.18, rz: -0.12 },
        { p: soilPoint(19, 0.42), ry: -0.35, rx: -0.1, rz: 0.2 },
      ].map((b) => ({ ...b, p: [b.p.x, b.p.y + 0.01, b.p.z] as V3 })),
    [],
  );
  const stones = useMemo(
    () =>
      (
        [
          [2, 0.55, 0.028],
          [9, 0.25, 0.022],
          [13, 0.7, 0.03],
          [24, 0.6, 0.024],
          [30, 0.35, 0.02],
          [16, 0.15, 0.018],
        ] as [number, number, number][]
      ).map(([i, s, r]) => {
        const p = soilPoint(i, s);
        return { p: [p.x, p.y + r * 0.4, p.z] as V3, r, rot: [i, s * 3, i * 0.3] as V3 };
      }),
    [],
  );

  return (
    <group ref={wheelbarrowRef} position={[-1.55, 0.36, 0]}>
      {/* Wheel on its axle (pivot T) */}
      <PneumaticWheel />
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.016, 0.016, 0.36, 14]} />
        <SteelMaterial roughness={0.3} />
      </mesh>
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[0, 0, s * 0.158]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.028, 0.028, 0.022, 6]} />
            <SteelMaterial roughness={0.3} color="#c9cfd6" />
          </mesh>
          <RoundedBox args={[0.2, 0.07, 0.014]} radius={0.006} smoothness={2} position={[0.08, 0.03, s * 0.138]} rotation={[0, 0, 0.32]} castShadow>
            <Enamel color={RAIL_COLOR} />
          </RoundedBox>
        </group>
      ))}

      {/* Tubular handle rails */}
      {rails.map((g, i) => (
        <mesh key={i} geometry={g} castShadow receiveShadow>
          <Enamel color={RAIL_COLOR} roughness={0.42} />
        </mesh>
      ))}
      {[1, -1].map((s) => (
        <group key={s}>
          {/* Rubber grips (K) */}
          <Along a={[3.14, 0.326, s * 0.33]} b={[3.6, 0.36, s * 0.33]}>
            <mesh geometry={gripGeo} castShadow>
              <RubberMaterial color="#1d2025" />
            </mesh>
          </Along>
          {/* Rear legs, feet and braces */}
          <Rod a={[1.74, 0.235, s * 0.32]} b={[1.9, -0.33, s * 0.34]} radius={0.025} radialSegments={14}>
            <Enamel color={RAIL_COLOR} roughness={0.42} />
          </Rod>
          <mesh position={[1.905, -0.34, s * 0.34]} castShadow>
            <cylinderGeometry args={[0.034, 0.038, 0.04, 18]} />
            <RubberMaterial color="#16181b" />
          </mesh>
          <Rod a={[1.84, -0.06, s * 0.33]} b={[1.93, 0.5, s * 0.41]} radius={0.016} radialSegments={10}>
            <Enamel color={RAIL_COLOR} roughness={0.42} />
          </Rod>
          <Rod a={[0.08, 0.04, s * 0.14]} b={[0.62, 0.58, s * 0.38]} radius={0.016} radialSegments={10}>
            <Enamel color={RAIL_COLOR} roughness={0.42} />
          </Rod>
          {/* Tray-to-rail brackets */}
          {[1.0, 1.7].map((bx) => (
            <group key={bx}>
              <RoundedBox args={[0.12, 0.06, 0.09]} radius={0.01} smoothness={2} position={[bx, 0.245, s * (bx < 1.5 ? 0.27 : 0.31)]} castShadow>
                <Enamel color={RAIL_COLOR} />
              </RoundedBox>
              <HexBolt position={[bx, 0.275, s * (bx < 1.5 ? 0.27 : 0.31)]} size={0.8} />
            </group>
          ))}
        </group>
      ))}
      <Rod a={[1.86, -0.2, -0.335]} b={[1.86, -0.2, 0.335]} radius={0.02} radialSegments={12}>
        <Enamel color={RAIL_COLOR} roughness={0.42} />
      </Rod>

      {/* Pressed-steel tray with rolled rim (B) */}
      <mesh geometry={tray.walls} castShadow receiveShadow>
        <Enamel color="#1f7a4d" roughness={0.36} metalness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={tray.bottom} castShadow receiveShadow>
        <Enamel color="#1f7a4d" roughness={0.36} metalness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={tray.rim} castShadow>
        <Enamel color="#1f7a4d" roughness={0.3} metalness={0.3} />
      </mesh>

      {/* Load: damp garden soil, two clay bricks and a few stones */}
      <mesh geometry={tray.soil} castShadow receiveShadow>
        <meshPhysicalMaterial map={soilMaps.map} normalMap={soilMaps.normalMap} normalScale={new THREE.Vector2(1, 1)} roughnessMap={soilMaps.roughnessMap} roughness={1} color="#d9c7b5" />
      </mesh>
      {bricks.map((b, i) => (
        <RoundedBox key={i} args={[0.3, 0.075, 0.145]} radius={0.008} smoothness={2} position={b.p} rotation={[b.rx, b.ry, b.rz]} castShadow receiveShadow>
          <meshPhysicalMaterial map={brickMaps.map} normalMap={brickMaps.normalMap} normalScale={new THREE.Vector2(0.6, 0.6)} roughness={0.9} />
        </RoundedBox>
      ))}
      {stones.map((st, i) => (
        <mesh key={i} position={st.p} rotation={st.rot} scale={[1.2, 0.75, 1]} castShadow>
          <dodecahedronGeometry args={[st.r, 0]} />
          <meshPhysicalMaterial map={stoneMaps.map} normalMap={stoneMaps.normalMap} roughness={0.8} />
        </mesh>
      ))}
      {children}
    </group>
  );
};

/* ================================================================== */
/* 3. Cast nutcracker (pemecah kemiri)                                 */
/* ================================================================== */

const NUT_X = 0.72;
const NUT_R = 0.16;
const JAW_H = 0.085; // local height of the jaw cup floor at NUT_X

function nutArmShape() {
  const s = new THREE.Shape();
  s.moveTo(0.04, 0.03);
  s.lineTo(0.4, 0.04);
  const curve = new THREE.QuadraticBezierCurve(new THREE.Vector2(0.42, 0.04), new THREE.Vector2(NUT_X, 0.13), new THREE.Vector2(1.02, 0.04));
  const N = 22;
  for (let i = 0; i <= N; i++) {
    const p = curve.getPoint(i / N);
    const tn = curve.getTangent(i / N);
    const off = i % 2 === 1 ? 0.014 : 0;
    s.lineTo(p.x - tn.y * off, p.y + tn.x * off);
  }
  s.lineTo(1.3, 0.05);
  s.lineTo(2.8, 0.065);
  s.quadraticCurveTo(2.92, 0.07, 2.92, 0.13);
  s.quadraticCurveTo(2.92, 0.185, 2.8, 0.19);
  s.lineTo(1.45, 0.17);
  s.quadraticCurveTo(1.1, 0.165, 0.95, 0.24);
  s.quadraticCurveTo(0.72, 0.31, 0.45, 0.24);
  s.quadraticCurveTo(0.25, 0.2, 0.15, 0.15);
  s.lineTo(0.04, 0.12);
  s.closePath();
  return s;
}

function nutGripShape() {
  const s = new THREE.Shape();
  s.moveTo(1.6, 0.045);
  s.lineTo(2.8, 0.054);
  s.quadraticCurveTo(2.965, 0.06, 2.965, 0.13);
  s.quadraticCurveTo(2.965, 0.2, 2.8, 0.206);
  s.lineTo(1.6, 0.186);
  s.quadraticCurveTo(1.55, 0.115, 1.6, 0.045);
  return s;
}

const NutcrackerArm: React.FC<{ etched?: boolean }> = ({ etched }) => {
  const geos = useMemo(() => {
    const arm = new THREE.ExtrudeGeometry(nutArmShape(), {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.014,
      bevelSegments: 3,
      curveSegments: 24,
    });
    arm.translate(0, 0, -0.06);
    const grip = new THREE.ExtrudeGeometry(nutGripShape(), {
      depth: 0.15,
      bevelEnabled: true,
      bevelThickness: 0.026,
      bevelSize: 0.02,
      bevelSegments: 5,
      curveSegments: 24,
    });
    grip.translate(0, 0, -0.075);
    return { arm, grip };
  }, []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const brushed = useMemo(() => getBrushedMetalMaps([1.5, 1.5]), []);
  const knurl = useTiled(getKnurlNormalMap(), 4.2, 4.2);

  return (
    <group>
      {/* Die-cast arm, satin nickel plating */}
      <mesh geometry={geos.arm} castShadow receiveShadow>
        <meshPhysicalMaterial
          color="#dfe3e8"
          metalness={0.9}
          roughness={0.3}
          normalMap={brushed.normalMap}
          normalScale={NS_BRUSH}
          clearcoat={0.35}
          clearcoatRoughness={0.15}
          envMapIntensity={1.8}
        />
      </mesh>
      {/* Knurled gunmetal grip sleeve */}
      <mesh geometry={geos.grip} castShadow receiveShadow>
        <meshPhysicalMaterial color="#4a4f57" metalness={0.85} roughness={0.38} normalMap={knurl} normalScale={new THREE.Vector2(0.9, 0.9)} envMapIntensity={1.6} />
      </mesh>
      {etched && (
        <Text position={[1.2, 0.135, 0.0845]} fontSize={0.04} letterSpacing={0.14} color="#6b7280" anchorX="center" anchorY="middle">
          PEMECAH KEMIRI
        </Text>
      )}
    </group>
  );
};

/** Candlenut (kemiri): shell halves split along z once the jaws bite past the nut radius. */
const KemiriNut: React.FC<{ topRef: GroupRef }> = ({ topRef }) => {
  const root = useRef<THREE.Group>(null);
  const front = useRef<THREE.Group>(null);
  const back = useRef<THREE.Group>(null);
  const chips = useRef<THREE.Group>(null);
  const shell = useMemo(() => getGranularMaps('#3d2717', 0.55, [2, 2]), []);
  const shellMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: shell.map,
        normalMap: shell.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: shell.roughnessMap,
        roughness: 0.85,
        color: '#c8b09a',
        clearcoat: 0.15,
        clearcoatRoughness: 0.5,
      }),
    [shell],
  );
  useEffect(() => () => shellMat.dispose(), [shellMat]);

  useFrame(() => {
    const a = topRef.current?.rotation.z ?? 0.22;
    const yc = NUT_X * Math.sin(a) + JAW_H * Math.cos(a);
    const squeeze = Math.min(1, yc / NUT_R);
    const crack = clamp01((NUT_R - yc) / 0.015);
    if (root.current) root.current.scale.set(1.08 * (1 + (1 - squeeze) * 0.45), squeeze, 0.98 * (1 + (1 - squeeze) * 0.3));
    if (front.current) {
      front.current.position.z = crack * 0.05;
      front.current.rotation.y = crack * 0.25;
    }
    if (back.current) {
      back.current.position.z = -crack * 0.05;
      back.current.rotation.y = -crack * 0.25;
    }
    if (chips.current) {
      chips.current.visible = crack > 0.08;
      chips.current.scale.setScalar(0.4 + crack * 0.6);
    }
  });

  const half = (phiStart: number, ringZ: number) => (
    <>
      <mesh material={shellMat} castShadow receiveShadow>
        <sphereGeometry args={[NUT_R, 40, 28, phiStart, Math.PI]} />
      </mesh>
      <mesh>
        <sphereGeometry args={[NUT_R * 0.88, 32, 20, phiStart, Math.PI]} />
        <meshStandardMaterial color="#a57d55" roughness={0.9} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, 0, ringZ]}>
        <ringGeometry args={[NUT_R * 0.88, NUT_R, 48]} />
        <meshStandardMaterial color="#6e4b2c" roughness={0.95} side={THREE.DoubleSide} />
      </mesh>
    </>
  );

  return (
    <group position={[NUT_X, 0, 0]}>
      <group ref={root} scale={[1.08, 1, 0.98]}>
        <group ref={front}>{half(0, 0.002)}</group>
        <group ref={back}>{half(Math.PI, -0.002)}</group>
        {/* waxy kernel */}
        <mesh scale={[1.05, 0.95, 0.92]} castShadow>
          <sphereGeometry args={[NUT_R * 0.84, 32, 24]} />
          <meshPhysicalMaterial color="#ecdcb6" roughness={0.48} sheen={0.6} sheenColor="#fff6e0" sheenRoughness={0.5} clearcoat={0.25} clearcoatRoughness={0.4} />
        </mesh>
      </group>
      <group ref={chips} visible={false}>
        {(
          [
            [0.17, -0.06, 0.16],
            [-0.16, -0.08, 0.14],
            [0.12, -0.1, -0.16],
            [-0.1, 0.02, 0.2],
          ] as V3[]
        ).map((p, i) => (
          <mesh key={i} position={p} rotation={[i, i * 1.3, i * 0.7]} material={shellMat} castShadow>
            <tetrahedronGeometry args={[0.028 - i * 0.003, 0]} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

export const CastNutcracker: React.FC<{ nutTopRef: GroupRef; nutBotRef: GroupRef }> = ({ nutTopRef, nutBotRef }) => {
  const boss = useMemo(() => {
    const g = new THREE.LatheGeometry(
      (
        [
          [0, -0.1],
          [0.1, -0.1],
          [0.115, -0.086],
          [0.115, 0.086],
          [0.1, 0.1],
          [0, 0.1],
        ] as [number, number][]
      ).map(([r, y]) => new THREE.Vector2(r, y)),
      48,
    );
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  useEffect(() => () => boss.dispose(), [boss]);
  const brushed = useMemo(() => getBrushedMetalMaps([1.5, 1.5]), []);

  return (
    <group>
      {/* Display stand holding the hinge pin from behind */}
      <RetortStand position={[0, -1.08, -0.3]} height={1.12} baseW={0.85} baseD={0.68} />
      <Rod a={[0, 0, -0.3]} b={[0, 0, -0.1]} radius={0.03}>
        <SteelMaterial roughness={0.25} />
      </Rod>
      <RoundedBox args={[0.12, 0.12, 0.12]} radius={0.02} smoothness={3} position={[0, 0, -0.3]} castShadow>
        <CastIronMaterial color="#3b4754" />
      </RoundedBox>

      <group ref={nutTopRef}>
        <NutcrackerArm etched />
      </group>
      <group ref={nutBotRef} scale={[1, -1, 1]}>
        <NutcrackerArm />
      </group>

      {/* Hinge knuckle, pin head and nut */}
      <mesh geometry={boss} castShadow receiveShadow>
        <meshPhysicalMaterial color="#dfe3e8" metalness={0.9} roughness={0.3} normalMap={brushed.normalMap} normalScale={NS_BRUSH} clearcoat={0.35} clearcoatRoughness={0.15} envMapIntensity={1.8} />
      </mesh>
      {[0.03, -0.03].map((z) => (
        <mesh key={z} position={[0, 0, z]}>
          <torusGeometry args={[0.1155, 0.004, 8, 48]} />
          <meshStandardMaterial color="#2a2d33" roughness={0.6} metalness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.104]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.45, 1]} castShadow>
        <sphereGeometry args={[0.055, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <ChromeMaterial roughness={0.16} />
      </mesh>
      <mesh position={[0, 0, -0.112]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.024, 6]} />
        <SteelMaterial roughness={0.3} />
      </mesh>

      <KemiriNut topRef={nutTopRef} />
    </group>
  );
};

/* ================================================================== */
/* 4. Stainless lab tweezers (pinset)                                  */
/* ================================================================== */

const TW_LEN = 2.74;
const TW_TIP_X = 2.6;
const TW_ROOT_Y = 0.015;
/** Fixed preload so the scene's rotation (-0.02 - 0.045t) opens at t=0 and grips the specimen at t=1. */
const TW_OFF = 0.0593;
const TW_SPEC_R = 0.036;
const TW_RIDGE = 0.005;

const twBend = (x: number) => 0.09 * smoothstep(0, 0.8, x) - 0.05 * smoothstep(2.15, 2.6, x);
const twThick = (x: number) => 0.032 - 0.01 * smoothstep(1.8, TW_LEN, x);
function twHalfWidth(x: number) {
  const taper = (xx: number) => {
    if (xx < 0.35) return 0.07 + 0.01 * (xx / 0.35);
    if (xx < 0.9) return 0.08 + 0.02 * smoothstep(0.35, 0.9, xx);
    if (xx < 1.6) return 0.1;
    return 0.1 + (0.026 - 0.1) * Math.pow((xx - 1.6) / (TW_LEN - 0.03 - 1.6), 0.9);
  };
  const tipStart = TW_LEN - 0.03;
  if (x <= tipStart) return taper(x);
  const f = (x - tipStart) / 0.03;
  return Math.max(0.003, taper(tipStart) * Math.sqrt(Math.max(0, 1 - f * f)));
}

/** Loft rounded-rectangle sections along +X (inner face y = bend, outer y = bend + thickness). */
function buildTweezerArm() {
  const C = 4;
  const M = 4 * (C + 1);
  const xs: number[] = [];
  const NX = 150;
  for (let i = 0; i <= NX; i++) xs.push(TW_LEN * (1 - Math.pow(1 - i / NX, 1.25)));
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const x of xs) {
    const w = twHalfWidth(x);
    const th = twThick(x);
    const yin = twBend(x);
    const yout = yin + th;
    const rc = Math.min(th * 0.45, w);
    const corners: [number, number, number][] = [
      [yout - rc, w - rc, 0],
      [yin + rc, w - rc, Math.PI / 2],
      [yin + rc, -w + rc, Math.PI],
      [yout - rc, -w + rc, (3 * Math.PI) / 2],
    ];
    let j = 0;
    for (const [cy, cz, a0] of corners) {
      for (let k = 0; k <= C; k++) {
        const a = a0 + (k / C) * (Math.PI / 2);
        pos.push(x, cy + rc * Math.cos(a), cz + rc * Math.sin(a));
        uv.push((x / TW_LEN) * 4, j / M);
        j++;
      }
    }
  }
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      const c = (i + 1) * M + ((j + 1) % M);
      const d = (i + 1) * M + j;
      idx.push(a, b, d, b, c, d);
    }
  }
  const addCap = (sec: number, flip: boolean) => {
    const base = sec * M;
    let cy = 0;
    let cz = 0;
    for (let j = 0; j < M; j++) {
      cy += pos[(base + j) * 3 + 1];
      cz += pos[(base + j) * 3 + 2];
    }
    const ci = pos.length / 3;
    pos.push(xs[sec], cy / M, cz / M);
    uv.push((xs[sec] / TW_LEN) * 4, 0.5);
    for (let j = 0; j < M; j++) {
      const p = base + j;
      const q = base + ((j + 1) % M);
      if (flip) idx.push(ci, q, p);
      else idx.push(ci, p, q);
    }
  };
  addCap(0, true);
  addCap(xs.length - 1, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const TweezerArm: React.FC<{ etched?: boolean }> = ({ etched }) => {
  const geo = useMemo(() => buildTweezerArm(), []);
  useEffect(() => () => geo.dispose(), [geo]);
  const grooves = useMemo(() => Array.from({ length: 11 }, (_, i) => 1.0 + i * 0.06), []);
  const teeth = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const x = 2.42 + i * 0.022;
        const slope = (twBend(x + 0.005) - twBend(x - 0.005)) / 0.01;
        return { x, y: twBend(x) - TW_RIDGE / 2 + 0.001, a: Math.atan(slope), w: twHalfWidth(x) * 1.8 };
      }),
    [],
  );
  const flatTop = twBend(1.2) + twThick(1.2);
  return (
    <group>
      <mesh geometry={geo} castShadow receiveShadow>
        <Stainless repeat={[4, 1]} />
      </mesh>
      {/* Cross-cut grip serrations (K) */}
      {grooves.map((x) => (
        <mesh key={x} position={[x, flatTop + 0.0025, 0]}>
          <boxGeometry args={[0.014, 0.006, 0.17]} />
          <Stainless roughness={0.42} color="#c9ced4" />
        </mesh>
      ))}
      {/* Serrated tip teeth on the inner face (B) */}
      {teeth.map((t) => (
        <mesh key={t.x} position={[t.x, t.y, 0]} rotation={[0, 0, t.a]}>
          <boxGeometry args={[0.009, TW_RIDGE, t.w]} />
          <Stainless roughness={0.36} />
        </mesh>
      ))}
      {etched && (
        <Text position={[1.88, flatTop + 0.0045, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.04} letterSpacing={0.1} color="#58606b" anchorX="center" anchorY="middle">
          INOX 120 mm
        </Text>
      )}
    </group>
  );
};

/** 1 g brass calibration weight riding on the lower tip, clamped when the tips close. */
const TweezerSpecimen: React.FC<{ botRef: GroupRef }> = ({ botRef }) => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    const rho = botRef.current?.rotation.z ?? 0.02;
    const beta = rho - TW_OFF;
    const bend = twBend(TW_TIP_X);
    const yInner = TW_TIP_X * Math.sin(beta) - bend * Math.cos(beta) - TW_ROOT_Y;
    g.current.position.set(TW_TIP_X * Math.cos(beta) + bend * Math.sin(beta), yInner + TW_RIDGE + TW_SPEC_R, 0);
  });
  return (
    <group ref={g} position={[TW_TIP_X, -0.12, 0]}>
      <mesh position={[0, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[TW_SPEC_R, TW_SPEC_R, 0.07, 32]} />
        <BrassMaterial roughness={0.16} color="#dcb04e" />
      </mesh>
      <mesh position={[0, 0, 0.032]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.014, 0.018, 0.02, 20]} />
        <BrassMaterial roughness={0.18} color="#dcb04e" />
      </mesh>
      <mesh position={[0, 0, 0.052]} castShadow>
        <sphereGeometry args={[0.022, 20, 14]} />
        <BrassMaterial roughness={0.16} color="#dcb04e" />
      </mesh>
    </group>
  );
};

export const LabTweezers: React.FC<{ tweezerTopRef: GroupRef; tweezerBotRef: GroupRef }> = ({ tweezerTopRef, tweezerBotRef }) => (
  <group>
    <RetortStand position={[0, -1.08, -0.3]} height={1.12} baseW={0.8} baseD={0.65} />
    {/* Holder clamp gripping the welded root */}
    <Rod a={[0, 0, -0.3]} b={[0.08, 0, -0.14]} radius={0.022}>
      <SteelMaterial roughness={0.25} />
    </Rod>
    <RoundedBox args={[0.16, 0.13, 0.08]} radius={0.015} smoothness={3} position={[0.09, 0, -0.11]} castShadow>
      <CastIronMaterial color="#3b4754" />
    </RoundedBox>
    <mesh position={[0.09, 0.1, -0.11]} castShadow>
      <cylinderGeometry args={[0.012, 0.012, 0.08, 12]} />
      <SteelMaterial />
    </mesh>
    <mesh position={[0.09, 0.15, -0.11]} castShadow>
      <cylinderGeometry args={[0.035, 0.035, 0.03, 20]} />
      <BrassMaterial roughness={0.3} />
    </mesh>
    {/* Welded spring root: spacer + rivet */}
    <RoundedBox args={[0.26, 0.05, 0.15]} radius={0.012} smoothness={2} position={[0.1, 0, 0]} castShadow>
      <Stainless />
    </RoundedBox>
    {[1, -1].map((s) => (
      <mesh key={s} position={[0.13, s * 0.057, 0]} scale={[1, s * 0.35, 1]}>
        <sphereGeometry args={[0.024, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Stainless roughness={0.2} />
      </mesh>
    ))}

    <group ref={tweezerTopRef} position={[0, TW_ROOT_Y, 0]}>
      <group rotation={[0, 0, TW_OFF]}>
        <TweezerArm etched />
      </group>
    </group>
    <group ref={tweezerBotRef} position={[0, -TW_ROOT_Y, 0]}>
      <group rotation={[0, 0, -TW_OFF]}>
        <group scale={[1, -1, 1]}>
          <TweezerArm />
        </group>
      </group>
    </group>

    <TweezerSpecimen botRef={tweezerBotRef} />
  </group>
);

/* ================================================================== */
/* 5. Anatomical arm model (lengan manusia)                            */
/* ================================================================== */

const BI_C: V3 = [0.2, 0.78, 0];
const BI_HALF = 0.425;
const TRI_C: V3 = [-0.16, 0.8, 0];
const TRI_HALF = 0.46;
const P_INS: V3 = [0.27, -0.05, 0.06]; // radial tuberosity (forearm frame)
const P_OLEC: V3 = [-0.12, 0.07, -0.07]; // olecranon tip (forearm frame)
const HANDLE: [number, number] = [1.97, 0.025];

const BoneMaterial: React.FC = () => {
  const maps = useMemo(() => getGranularMaps('#ebe0c8', 0.08, [2, 6]), []);
  return (
    <meshPhysicalMaterial
      map={maps.map}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.18, 0.18)}
      roughness={0.55}
      sheen={0.25}
      sheenColor="#fff6e0"
      sheenRoughness={0.6}
      clearcoat={0.15}
      clearcoatRoughness={0.5}
    />
  );
};

const CartilageMaterial: React.FC = () => (
  <meshPhysicalMaterial color="#d3e2e6" roughness={0.22} clearcoat={0.9} clearcoatRoughness={0.12} sheen={0.3} sheenColor="#ffffff" />
);

function latheFrom(profile: [number, number][], seg = 40) {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
}

function fusiform(half: number, rMax: number, flatten: number) {
  const pts: THREE.Vector2[] = [];
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const v = i / N;
    const r = i === 0 || i === N ? 0 : Math.max(0.018, rMax * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.92)), 0.75));
    pts.push(new THREE.Vector2(r, -half + 2 * half * v));
  }
  const g = new THREE.LatheGeometry(pts, 44);
  g.scale(1, 1, flatten);
  return g;
}

function buildArmGeometries() {
  // Humerus shaft (distal end flared medio-laterally, slight bow, deltoid tuberosity)
  const humerus = latheFrom(
    [
      [0, 0.04],
      [0.06, 0.045],
      [0.1, 0.08],
      [0.1, 0.14],
      [0.08, 0.26],
      [0.064, 0.4],
      [0.058, 0.6],
      [0.058, 0.85],
      [0.062, 1.1],
      [0.075, 1.28],
      [0.1, 1.38],
      [0.11, 1.42],
      [0, 1.45],
    ],
    44,
  );
  const hp = humerus.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hp.count; i++) {
    const y = hp.getY(i);
    const flare = 1 - smoothstep(0.08, 0.5, y);
    let x = hp.getX(i) * (1 - 0.25 * flare) + 0.02 * Math.sin((Math.PI * (y - 0.04)) / 1.41);
    let z = hp.getZ(i) * (1 + 1.3 * flare);
    if (z > 0) z += 0.014 * Math.exp(-(((y - 0.95) / 0.08) ** 2));
    if (y < 0.2) x -= 0.01 * flare; // olecranon fossa side
    hp.setXYZ(i, x, y, z);
  }
  humerus.computeVertexNormals();

  const trochlea = latheFrom(
    [
      [0, -0.15],
      [0.075, -0.15],
      [0.09, -0.14],
      [0.085, -0.11],
      [0.066, -0.075],
      [0.085, -0.035],
      [0.09, -0.012],
      [0.075, 0],
      [0, 0],
    ],
    40,
  );
  trochlea.rotateX(Math.PI / 2);

  // Ulna & radius along +X (lathe along y, then y -> x)
  const ulna = latheFrom([
    [0, -0.02],
    [0.05, -0.015],
    [0.07, 0.03],
    [0.065, 0.12],
    [0.052, 0.25],
    [0.042, 0.5],
    [0.036, 0.9],
    [0.032, 1.3],
    [0.036, 1.45],
    [0.042, 1.52],
    [0.03, 1.58],
    [0, 1.6],
  ]);
  ulna.rotateZ(-Math.PI / 2);
  const radius = latheFrom([
    [0, 0.04],
    [0.055, 0.045],
    [0.058, 0.07],
    [0.05, 0.1],
    [0.035, 0.15],
    [0.046, 0.26],
    [0.04, 0.32],
    [0.04, 0.8],
    [0.05, 1.25],
    [0.068, 1.52],
    [0.07, 1.58],
    [0, 1.6],
  ]);
  radius.rotateZ(-Math.PI / 2);
  const rp = radius.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rp.count; i++) rp.setY(i, rp.getY(i) + 0.025 * Math.sin((Math.PI * rp.getX(i)) / 1.6));
  radius.computeVertexNormals();

  const biceps = fusiform(BI_HALF, 0.15, 0.85);
  const triceps = fusiform(TRI_HALF, 0.13, 0.9);
  const unit = new THREE.CylinderGeometry(1, 1, 1, 14);
  return { humerus, trochlea, ulna, radius, biceps, triceps, unit };
}

/** Finger bones curled around the dumbbell handle (palm up). */
function fingerChain(z: number): V3[] {
  const R = 0.078;
  const at = (deg: number): V3 => [HANDLE[0] + R * Math.cos((deg * Math.PI) / 180), HANDLE[1] + R * Math.sin((deg * Math.PI) / 180), z];
  return [[1.74, -0.068, z * 0.8], at(-70), at(10), at(80), at(135)];
}

export const AnatomicalArm: React.FC<{ armRef: GroupRef; bicepRef: MeshRef; children?: React.ReactNode }> = ({ armRef, bicepRef, children }) => {
  const g = useMemo(() => buildArmGeometries(), []);
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g]);

  const mm = getMuscleMaps();
  const muscleMat = useMemo(() => {
    const map = mm.map.clone();
    map.repeat.set(2, 1);
    map.needsUpdate = true;
    const nrm = mm.normalMap.clone();
    nrm.repeat.set(2, 1);
    nrm.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({
      map,
      normalMap: nrm,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.3,
      sheen: 0.4,
      sheenColor: new THREE.Color('#ffb4a8'),
      sheenRoughness: 0.5,
    });
  }, [mm]);
  useEffect(
    () => () => {
      muscleMat.map?.dispose();
      muscleMat.normalMap?.dispose();
      muscleMat.dispose();
    },
    [muscleMat],
  );
  const tendonMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#efe9dc',
        roughness: 0.32,
        clearcoat: 0.7,
        clearcoatRoughness: 0.2,
        sheen: 0.6,
        sheenColor: new THREE.Color('#ffffff'),
      }),
    [],
  );
  useEffect(() => () => tendonMat.dispose(), [tendonMat]);
  const knurl = useTiled(getKnurlNormalMap(), 1.6, 2.4);

  const tricepsRef = useRef<THREE.Mesh>(null);
  const tendons = useRef<(THREE.Mesh | null)[]>([]);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), d: new THREE.Vector3() }), []);

  useFrame(() => {
    const rot = armRef.current?.rotation.z ?? -0.15;
    const bs = bicepRef.current?.scale.y ?? 1;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const fore = (p: V3, out: THREE.Vector3) => out.set(p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]);
    const place = (k: number, r: number) => {
      const m = tendons.current[k];
      if (!m) return;
      tmp.d.subVectors(tmp.b, tmp.a);
      const len = Math.max(0.001, tmp.d.length());
      m.position.addVectors(tmp.a, tmp.b).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, tmp.d.divideScalar(len));
      m.scale.set(r, len, r);
    };
    // Biceps: distal tendon to the radial tuberosity, two proximal heads to the shoulder
    tmp.a.set(BI_C[0], BI_C[1] - BI_HALF * bs * 0.97, BI_C[2]);
    fore(P_INS, tmp.b);
    place(0, 0.022);
    tmp.a.set(BI_C[0] - 0.02, BI_C[1] + BI_HALF * bs * 0.97, BI_C[2] + 0.02);
    tmp.b.set(0.03, 1.6, 0.03);
    place(1, 0.014);
    tmp.a.set(BI_C[0] + 0.01, BI_C[1] + BI_HALF * bs * 0.97, BI_C[2] - 0.02);
    tmp.b.set(0.13, 1.56, -0.1);
    place(2, 0.014);
    // Triceps (antagonist) lengthens as the elbow flexes
    const flex = clamp01((rot + 0.15) / 0.95);
    const ts = 1 + 0.08 * flex;
    tricepsRef.current?.scale.set(1 - 0.12 * flex, ts, 1 - 0.12 * flex);
    tmp.a.set(TRI_C[0], TRI_C[1] - TRI_HALF * ts * 0.97, TRI_C[2]);
    fore(P_OLEC, tmp.b);
    place(3, 0.03);
    tmp.a.set(TRI_C[0], TRI_C[1] + TRI_HALF * ts * 0.97, TRI_C[2]);
    tmp.b.set(-0.11, 1.56, -0.06);
    place(4, 0.022);
  });

  const fingers = useMemo(() => [-0.1, -0.04, 0.02, 0.08].map((z) => fingerChain(z)), []);
  const thumb: V3[] = [
    [1.7, -0.05, 0.12],
    [1.83, -0.02, 0.155],
    [1.92, 0.05, 0.155],
    [1.975, 0.1, 0.13],
  ];
  const carpals: [V3, number][] = [
    [[1.64, -0.08, -0.06], 0.03],
    [[1.64, -0.08, 0.0], 0.032],
    [[1.645, -0.08, 0.065], 0.031],
    [[1.66, -0.065, 0.115], 0.028],
    [[1.7, -0.072, -0.075], 0.028],
    [[1.71, -0.072, -0.012], 0.03],
    [[1.71, -0.072, 0.05], 0.03],
    [[1.7, -0.055, 0.105], 0.027],
  ];
  const fingerR = [0.02, 0.019, 0.017, 0.015];

  return (
    <group>
      {/* Display stand: rod into the humeral head + engraved plaque */}
      <RetortStand position={[0, -0.85, -0.38]} height={2.36} baseW={0.95} baseD={0.75} />
      <RoundedBox args={[0.13, 0.13, 0.13]} radius={0.02} smoothness={3} position={[0, 1.5, -0.38]} castShadow>
        <CastIronMaterial color="#3b4754" />
      </RoundedBox>
      <Rod a={[0, 1.5, -0.38]} b={[-0.04, 1.5, -0.18]} radius={0.026}>
        <SteelMaterial roughness={0.25} />
      </Rod>
      <group position={[0, -0.75 + 0.007, -0.12]}>
        <RoundedBox args={[0.74, 0.014, 0.13]} radius={0.005} smoothness={2}>
          <BrassMaterial roughness={0.22} />
        </RoundedBox>
        <Text position={[0, 0.0115, 0]} rotation={[-Math.PI / 2, 0, 0]} fontSize={0.034} letterSpacing={0.08} color="#3b2a10" anchorX="center" anchorY="middle">
          M. BICEPS BRACHII - TUAS KELAS III
        </Text>
      </group>

      {/* Humerus with head, tubercles, epicondyles and articular cartilage */}
      <mesh geometry={g.humerus} castShadow receiveShadow>
        <BoneMaterial />
      </mesh>
      <mesh position={[-0.04, 1.5, -0.05]} castShadow>
        <sphereGeometry args={[0.16, 36, 28]} />
        <BoneMaterial />
      </mesh>
      <mesh position={[-0.04, 1.5, -0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <sphereGeometry args={[0.165, 36, 16, 0, Math.PI * 2, 0, 0.95]} />
        <CartilageMaterial />
      </mesh>
      <mesh position={[0.07, 1.47, 0.07]} castShadow>
        <sphereGeometry args={[0.085, 24, 18]} />
        <BoneMaterial />
      </mesh>
      <mesh position={[0.11, 1.43, -0.04]} castShadow>
        <sphereGeometry args={[0.05, 20, 14]} />
        <BoneMaterial />
      </mesh>
      <mesh position={[-0.01, 0.07, -0.2]} castShadow>
        <sphereGeometry args={[0.05, 20, 14]} />
        <BoneMaterial />
      </mesh>
      <mesh position={[-0.01, 0.06, 0.15]} castShadow>
        <sphereGeometry args={[0.038, 18, 12]} />
        <BoneMaterial />
      </mesh>
      {/* Elbow joint surfaces: trochlea + capitulum (T) */}
      <mesh geometry={g.trochlea} castShadow>
        <CartilageMaterial />
      </mesh>
      <mesh position={[0.015, 0.005, 0.07]} castShadow>
        <sphereGeometry args={[0.07, 28, 20]} />
        <CartilageMaterial />
      </mesh>

      {/* Muscles: biceps (effort, driven by the scene) and triceps (antagonist) */}
      <mesh ref={bicepRef} geometry={g.biceps} material={muscleMat} position={BI_C} castShadow receiveShadow />
      <mesh ref={tricepsRef} geometry={g.triceps} material={muscleMat} position={TRI_C} castShadow receiveShadow />
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh
          key={k}
          ref={(m) => {
            tendons.current[k] = m;
          }}
          geometry={g.unit}
          material={tendonMat}
          scale={0.0001}
          castShadow
        />
      ))}

      {/* Forearm: ulna + radius, hand bones and dumbbell (load) */}
      <group ref={armRef}>
        <mesh geometry={g.ulna} position={[0, -0.085, -0.07]} castShadow receiveShadow>
          <BoneMaterial />
        </mesh>
        <Capsule a={[-0.11, -0.07, -0.07]} b={[-0.08, 0.06, -0.07]} r={0.05}>
          <BoneMaterial />
        </Capsule>
        <mesh position={[0.07, -0.06, -0.07]} castShadow>
          <sphereGeometry args={[0.04, 18, 12]} />
          <BoneMaterial />
        </mesh>
        <mesh geometry={g.radius} position={[0, -0.1, 0.085]} castShadow receiveShadow>
          <BoneMaterial />
        </mesh>
        <mesh position={[0.065, -0.097, 0.085]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.061, 0.061, 0.03, 28]} />
          <CartilageMaterial />
        </mesh>

        {carpals.map(([p, r], i) => (
          <mesh key={i} position={p} scale={[1.15, 0.85, 1]} castShadow>
            <sphereGeometry args={[r, 16, 12]} />
            <BoneMaterial />
          </mesh>
        ))}
        {fingers.map((chain, fi) => (
          <group key={fi}>
            {chain.slice(0, -1).map((p, k) => (
              <Capsule key={k} a={p} b={chain[k + 1]} r={fingerR[k]}>
                <BoneMaterial />
              </Capsule>
            ))}
          </group>
        ))}
        {thumb.slice(0, -1).map((p, k) => (
          <Capsule key={k} a={p} b={thumb[k + 1]} r={0.021 - k * 0.002}>
            <BoneMaterial />
          </Capsule>
        ))}

        <group position={[HANDLE[0], HANDLE[1], 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.042, 0.042, 0.36, 28]} />
            <meshPhysicalMaterial color="#e6eaee" metalness={0.95} roughness={0.28} normalMap={knurl} normalScale={new THREE.Vector2(0.7, 0.7)} envMapIntensity={1.8} />
          </mesh>
          {[1, -1].map((s) => (
            <group key={s} position={[0, 0, s * 0.255]}>
              <mesh rotation={[Math.PI / 2, Math.PI / 6, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.2, 0.2, 0.15, 6]} />
                <RubberMaterial color="#202328" />
              </mesh>
              <mesh position={[0, 0, s * 0.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.085, 0.085, 0.012, 32]} />
                <ChromeMaterial roughness={0.18} />
              </mesh>
            </group>
          ))}
          <Text position={[0, 0, 0.255 + 0.086 + 0.0045]} fontSize={0.045} letterSpacing={0.06} color="#1f2937" anchorX="center" anchorY="middle">
            4 KG
          </Text>
        </group>
        {children}
      </group>
    </group>
  );
};
