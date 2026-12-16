import React, { useEffect, useMemo } from 'react';
import { RoundedBox, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps, getMetricRulerTexture } from './pbr/textures';

export type V3 = [number, number, number];

export const LAB_TOP_Y = -2.2;
export const GLASS_RENDER_ORDER = 3;
export const LIQUID_RENDER_ORDER = 1;

/* ============================================================================
 * Physical Studio Materials (matched with BaroFluid / MateriLab / VibraWave)
 * ========================================================================== */

const glassCache = new Map<string, THREE.MeshPhysicalMaterial>();

/**
 * Clear Fresnel laboratory glass whose rim opacity & slight teal tint rise at grazing angles
 * without requiring an expensive screen-space transmission pass.
 */
export function getGlassMaterial(opacity = 0.08, tint = '#f3f8fb', edge = 0.55): THREE.MeshPhysicalMaterial {
  const key = `${opacity}:${tint}:${edge}`;
  const hit = glassCache.get(key);
  if (hit) return hit;

  const m = new THREE.MeshPhysicalMaterial({
    color: tint,
    roughness: 0.03,
    metalness: 0,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
    ior: 1.5,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      float glassFr = clamp(1.0 - abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0);
      float glassEdge = pow(glassFr, 2.4);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * vec3(0.52, 0.66, 0.66), glassEdge * 0.75);
      gl_FragColor.a = clamp(gl_FragColor.a + glassEdge * ${edge.toFixed(3)}, 0.0, 0.9);`,
    );
  };
  m.customProgramCacheKey = () => `lab-glass-${edge.toFixed(3)}`;
  glassCache.set(key, m);
  return m;
}

export const Glass: React.FC<{ opacity?: number; tint?: string; edge?: number }> = ({ opacity, tint, edge }) => (
  <primitive object={getGlassMaterial(opacity, tint, edge)} attach="material" />
);

export const SteelMaterial: React.FC<{ roughness?: number; color?: string }> = ({
  roughness = 0.22,
  color = '#d8dde3',
}) => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 2]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={1}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.25, 0.25)}
      clearcoat={0.28}
      clearcoatRoughness={0.2}
    />
  );
};

export const ChromeMaterial: React.FC<{ color?: string; roughness?: number }> = ({
  color = '#eef2f6',
  roughness = 0.07,
}) => (
  <meshPhysicalMaterial
    color={color}
    metalness={1}
    roughness={roughness}
    clearcoat={0.6}
    clearcoatRoughness={0.08}
  />
);

export const BrassMaterial: React.FC<{ color?: string; roughness?: number }> = ({
  color = '#d6a23e',
  roughness = 0.24,
}) => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 1]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={1}
      roughness={roughness}
      normalMap={maps.normalMap}
      clearcoat={0.25}
      clearcoatRoughness={0.18}
    />
  );
};

export const CastIronMaterial: React.FC<{ color?: string }> = ({ color = '#2c3a48' }) => {
  const maps = useMemo(() => getGranularMaps('#808080', 0.18, [3, 3]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.35}
      roughness={0.5}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.35, 0.35)}
      clearcoat={0.4}
      clearcoatRoughness={0.35}
    />
  );
};

export const RubberMaterial: React.FC<{ color?: string }> = ({ color = '#23272d' }) => {
  const maps = useMemo(() => getGranularMaps('#808080', 0.12, [4, 4]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.05}
      roughness={0.82}
      normalMap={maps.normalMap}
      normalScale={new THREE.Vector2(0.18, 0.18)}
      clearcoat={0.1}
      clearcoatRoughness={0.6}
    />
  );
};

export const PaintMaterial: React.FC<{
  color: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
}> = ({ color, roughness = 0.34, metalness = 0.28, emissive, emissiveIntensity = 0 }) => (
  <meshPhysicalMaterial
    color={color}
    metalness={metalness}
    roughness={roughness}
    clearcoat={0.85}
    clearcoatRoughness={0.14}
    emissive={emissive ?? '#000000'}
    emissiveIntensity={emissiveIntensity}
  />
);

export const LiquidMaterial: React.FC<{ color: string; opacity?: number; roughness?: number }> = ({
  color,
  opacity = 0.55,
  roughness = 0.03,
}) => (
  <meshPhysicalMaterial
    color={color}
    transparent
    opacity={opacity}
    roughness={roughness}
    metalness={0}
    ior={1.33}
    clearcoat={0.6}
    clearcoatRoughness={0.05}
    envMapIntensity={0.75}
  />
);

export const OpticalMetalMaterial: React.FC<{
  repeat?: [number, number];
  color?: string;
  roughness?: number;
}> = ({ repeat = [3, 1], color = '#ffffff', roughness = 0.34 }) => {
  const src = useTexture(`${import.meta.env.BASE_URL}textures/optical-metal.webp`);
  const tex = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, repeat[0], repeat[1]]);
  useEffect(() => () => tex.dispose(), [tex]);

  return (
    <meshPhysicalMaterial
      map={tex}
      color={color}
      metalness={0.78}
      roughness={roughness}
      clearcoat={0.2}
      clearcoatRoughness={0.25}
    />
  );
};

export const OakWoodMaterial: React.FC<{
  repeat?: [number, number];
  color?: string;
  roughness?: number;
}> = ({ repeat = [1.5, 1], color = '#ffffff', roughness = 0.72 }) => {
  const src = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  const tex = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, repeat[0], repeat[1]]);
  useEffect(() => () => tex.dispose(), [tex]);

  return <meshStandardMaterial map={tex} color={color} roughness={roughness} metalness={0} envMapIntensity={0.65} />;
};

/* ============================================================================
 * Geometry & Lathe Helpers
 * ========================================================================== */

export function radiusAt(profile: [number, number][], y: number) {
  if (y <= profile[0][0]) return profile[0][1];
  for (let i = 1; i < profile.length; i++) {
    const [y1, r1] = profile[i];
    if (y <= y1) {
      const [y0, r0] = profile[i - 1];
      return r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-6, y1 - y0);
    }
  }
  return profile[profile.length - 1][1];
}

export function thickLathe(outer: [number, number][], thickness: number, segments = 48, closeBottom = true) {
  const pts: THREE.Vector2[] = outer.map(([r, y]) => new THREE.Vector2(r, y));
  const inner: THREE.Vector2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const t = next.clone().sub(prev).normalize();
    const n = new THREE.Vector2(-t.y, t.x);
    inner.push(new THREE.Vector2(Math.max(0, p.x + n.x * thickness), p.y + n.y * thickness));
  }
  const top = pts[pts.length - 1];
  const innerTop = inner[inner.length - 1];
  const rim: THREE.Vector2[] = [];
  const c = top.clone().add(innerTop).multiplyScalar(0.5);
  const rr = top.distanceTo(innerTop) / 2;
  const a0 = Math.atan2(top.y - c.y, top.x - c.x);
  for (let k = 1; k < 5; k++) {
    const a = a0 + (k / 5) * Math.PI;
    rim.push(new THREE.Vector2(c.x + Math.cos(a) * rr, c.y + Math.sin(a) * rr));
  }
  if (closeBottom) inner[0].x = 0;
  return new THREE.LatheGeometry([...pts, ...rim, ...inner.reverse()], segments);
}

export function liquidLathe(profile: [number, number][], bottom: number, level: number, segments = 40) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, bottom)];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const y = bottom + ((level - bottom) * i) / steps;
    pts.push(new THREE.Vector2(Math.max(0.001, radiusAt(profile, y) - 0.004), y));
  }
  const rTop = Math.max(0.001, radiusAt(profile, level) - 0.004);
  const m = Math.min(0.03, rTop * 0.08);
  pts.push(new THREE.Vector2(rTop, level + m));
  pts.push(new THREE.Vector2(rTop * 0.9, level + m * 0.25));
  pts.push(new THREE.Vector2(0, level));
  return new THREE.LatheGeometry(pts, segments);
}

/* ============================================================================
 * Precision Laboratory Apparatus Components
 * ========================================================================== */

/** Point-to-point cylinder / rod / taut cable helper. */
export const Rod: React.FC<{
  a: V3;
  b: V3;
  radius: number;
  children: React.ReactNode;
  castShadow?: boolean;
  radialSegments?: number;
}> = ({ a, b, radius, children, castShadow = true, radialSegments = 14 }) => {
  const { mid, len, quat } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    const length = Math.max(1e-4, d.length());
    return {
      mid: va.clone().add(vb).multiplyScalar(0.5),
      len: length,
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a[0], a[1], a[2], b[0], b[1], b[2]]);

  return (
    <mesh position={mid} quaternion={quat} castShadow={castShadow} receiveShadow>
      <cylinderGeometry args={[radius, radius, len, radialSegments]} />
      {children}
    </mesh>
  );
};

/** Laboratory retort stand base + chrome pole + brass securing collar, resting flush on y=baseY. */
export const RetortStand: React.FC<{
  position: V3;
  height?: number;
  baseW?: number;
  baseD?: number;
  baseOffsetX?: number;
}> = ({ position, height = 3.2, baseW = 1.25, baseD = 0.9, baseOffsetX = 0 }) => (
  <group position={position}>
    <RoundedBox args={[baseW, 0.1, baseD]} radius={0.03} smoothness={3} position={[baseOffsetX, 0.05, 0]} castShadow receiveShadow>
      <CastIronMaterial />
    </RoundedBox>
    <mesh position={[0, 0.13, 0]} castShadow>
      <cylinderGeometry args={[0.1, 0.11, 0.06, 6]} />
      <BrassMaterial />
    </mesh>
    <mesh position={[0, height / 2, 0]} castShadow>
      <cylinderGeometry args={[0.045, 0.045, height, 18]} />
      <ChromeMaterial />
    </mesh>
    <mesh position={[0, height, 0]} castShadow>
      <sphereGeometry args={[0.046, 12, 10]} />
      <ChromeMaterial />
    </mesh>
  </group>
);

/** Machined cast-iron boss-head clamp with knurled brass thumbscrew. */
export const BossHead: React.FC<{ position: V3; rotation?: V3 }> = ({ position, rotation = [0, 0, 0] }) => (
  <group position={position} rotation={rotation}>
    <RoundedBox args={[0.2, 0.2, 0.2]} radius={0.025} smoothness={3} castShadow receiveShadow>
      <CastIronMaterial color="#3b4754" />
    </RoundedBox>
    <mesh position={[0, 0, -0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.022, 0.022, 0.14, 12]} />
      <SteelMaterial />
    </mesh>
    <mesh position={[0, 0, -0.25]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.058, 0.058, 0.055, 16]} />
      <BrassMaterial />
    </mesh>
  </group>
);

/** Lathed slotted brass laboratory weight with recessed waist, base chamfer, and top chrome lifting hook. */
export const MachinedWeight: React.FC<{
  position: V3;
  radius?: number;
  height?: number;
  hooked?: boolean;
  accentColor?: string;
}> = ({ position, radius = 0.26, height = 0.42, hooked = true, accentColor }) => {
  const geo = useMemo(() => {
    const r = radius;
    const h = height;
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(r * 0.94, 0),
      new THREE.Vector2(r, 0.03),
      new THREE.Vector2(r, h * 0.26),
      new THREE.Vector2(r * 0.88, h * 0.34),
      new THREE.Vector2(r * 0.88, h * 0.66),
      new THREE.Vector2(r, h * 0.74),
      new THREE.Vector2(r, h - 0.03),
      new THREE.Vector2(r * 0.9, h),
      new THREE.Vector2(r * 0.32, h),
      new THREE.Vector2(r * 0.28, h + 0.045),
      new THREE.Vector2(0, h + 0.045),
    ];
    return new THREE.LatheGeometry(pts, 36);
  }, [radius, height]);

  useEffect(() => () => geo.dispose(), [geo]);

  return (
    <group position={position}>
      <mesh geometry={geo} castShadow receiveShadow>
        <BrassMaterial />
      </mesh>
      {accentColor && (
        <mesh position={[0, height * 0.5, 0]} castShadow>
          <cylinderGeometry args={[radius * 0.9, radius * 0.9, height * 0.14, 28]} />
          <PaintMaterial color={accentColor} roughness={0.3} metalness={0.2} />
        </mesh>
      )}
      {hooked && (
        <group position={[0, height + 0.045, 0]}>
          <mesh position={[0, 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, 0.08, 12]} />
            <ChromeMaterial />
          </mesh>
          <mesh position={[0, 0.11, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.052, 0.016, 10, 20, Math.PI * 1.45]} />
            <ChromeMaterial />
          </mesh>
        </group>
      )}
    </group>
  );
};

/** True lathed V-groove brass pulley sheave with brushed steel U-clevis bracket and chrome axle pin. */
export const GroovedPulleySheave: React.FC<{
  position: V3;
  radius?: number;
  spinAngle?: number;
  mountType?: 'top' | 'bottom' | 'both' | 'none';
  wheelRef?: React.RefObject<THREE.Group | null>;
}> = ({ position, radius = 0.28, spinAngle = 0, mountType = 'top', wheelRef }) => {
  const wheelGeo = useMemo(() => {
    const r = radius;
    const g = r * 0.82;
    const pts = [
      new THREE.Vector2(0.032, -0.055),
      new THREE.Vector2(r * 0.52, -0.055),
      new THREE.Vector2(r * 0.6, -0.038),
      new THREE.Vector2(r * 0.88, -0.038),
      new THREE.Vector2(r, -0.052),
      new THREE.Vector2(r, -0.026),
      new THREE.Vector2(g, 0),
      new THREE.Vector2(r, 0.026),
      new THREE.Vector2(r, 0.052),
      new THREE.Vector2(r * 0.88, 0.038),
      new THREE.Vector2(r * 0.6, 0.038),
      new THREE.Vector2(r * 0.52, 0.055),
      new THREE.Vector2(0.032, 0.055),
    ];
    return new THREE.LatheGeometry(pts, 36);
  }, [radius]);

  useEffect(() => () => wheelGeo.dispose(), [wheelGeo]);

  const hasTop = mountType === 'top' || mountType === 'both';
  const hasBot = mountType === 'bottom' || mountType === 'both';
  const yTop = hasTop ? radius + 0.12 : 0.1;
  const yBot = hasBot ? -(radius + 0.12) : -0.1;
  const cheekH = yTop - yBot;
  const cheekY = (yTop + yBot) * 0.5;

  return (
    <group position={position}>
      {/* Rotating brass V-groove wheel + radial spoke holes indicator (clevis stays strictly upright) */}
      <group rotation={[Math.PI / 2, 0, 0]}>
        <group ref={wheelRef} rotation={[0, spinAngle, 0]}>
          <mesh geometry={wheelGeo} castShadow receiveShadow>
            <BrassMaterial />
          </mesh>
          <mesh position={[radius * 0.48, 0.044, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.025, 10]} />
            <ChromeMaterial />
          </mesh>
          <mesh position={[-radius * 0.48, 0.044, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.025, 10]} />
            <ChromeMaterial />
          </mesh>
        </group>
      </group>

      {/* Chrome axle pin & seamless steel U-clevis bracket cheeks joined flush to crossbars */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.036, 0.036, 0.2, 14]} />
        <ChromeMaterial />
      </mesh>
      {[-0.082, 0.082].map((zOff) => (
        <RoundedBox
          key={zOff}
          args={[0.14, cheekH, 0.026]}
          radius={0.01}
          smoothness={2}
          position={[0, cheekY, zOff]}
          castShadow
        >
          <SteelMaterial color="#58636f" roughness={0.32} />
        </RoundedBox>
      ))}
      {hasTop && (
        <group position={[0, radius + 0.11, 0]}>
          <RoundedBox args={[0.16, 0.045, 0.195]} radius={0.012} smoothness={2} castShadow>
            <SteelMaterial color="#58636f" roughness={0.32} />
          </RoundedBox>
          <mesh position={[0, 0.06, 0]} castShadow>
            <torusGeometry args={[0.048, 0.014, 10, 18]} />
            <ChromeMaterial />
          </mesh>
        </group>
      )}
      {hasBot && (
        <group position={[0, -(radius + 0.11), 0]}>
          <RoundedBox args={[0.16, 0.045, 0.195]} radius={0.012} smoothness={2} castShadow>
            <SteelMaterial color="#58636f" roughness={0.32} />
          </RoundedBox>
          <mesh position={[0, -0.06, 0]} castShadow>
            <torusGeometry args={[0.048, 0.014, 10, 18]} />
            <ChromeMaterial />
          </mesh>
        </group>
      )}
    </group>
  );
};

/** Thick-walled Fresnel borosilicate vessel with liquid meniscus, resting on local y=0. */
export const BorosilicateVessel: React.FC<{
  position?: V3;
  radius?: number;
  height?: number;
  fillFraction?: number;
  liquidColor?: string;
  liquidOpacity?: number;
  children?: React.ReactNode;
}> = ({
  position = [0, 0, 0],
  radius = 0.65,
  height = 1.4,
  fillFraction = 0.6,
  liquidColor = '#7dd3fc',
  liquidOpacity = 0.48,
  children,
}) => {
  const wallT = 0.03;
  const outer = useMemo<[number, number][]>(
    () => [
      [0, 0],
      [radius - 0.05, 0],
      [radius - 0.01, 0.012],
      [radius, 0.05],
      [radius, height - 0.02],
      [radius + 0.014, height],
    ],
    [radius, height],
  );
  const inner = useMemo<[number, number][]>(
    () => [
      [wallT, radius - wallT - 0.04],
      [wallT + 0.04, radius - wallT],
      [height, radius - wallT],
    ],
    [radius, height],
  );
  const wall = useMemo(() => thickLathe(outer, wallT, 48), [outer]);
  useEffect(() => () => wall.dispose(), [wall]);

  const fill = Math.max(0, Math.min(0.88, fillFraction));
  const bottom = wallT + 0.002;
  const level = bottom + fill * height;
  const liqGeo = useMemo(
    () => (fill > 0.02 ? liquidLathe(inner, bottom, level) : null),
    [fill, inner, bottom, level],
  );
  useEffect(() => () => liqGeo?.dispose(), [liqGeo]);

  return (
    <group position={position}>
      {children}
      {liqGeo && (
        <mesh geometry={liqGeo} renderOrder={LIQUID_RENDER_ORDER}>
          <LiquidMaterial color={liquidColor} opacity={liquidOpacity} />
        </mesh>
      )}
      <mesh geometry={wall} renderOrder={GLASS_RENDER_ORDER}>
        <Glass />
      </mesh>
    </group>
  );
};

/** Heavy anodized optical-bench track sitting flush on the LabTable top (local y = 0). */
export const OpticalRail: React.FC<{
  position: V3;
  length?: number;
  width?: number;
  height?: number;
  rotation?: V3;
  showRuler?: boolean;
  maxLabel?: number;
}> = ({ position, length = 8.4, width = 1.65, height = 0.16, rotation = [0, 0, 0], showRuler = true, maxLabel = 10 }) => {
  const rulerTex = useMemo(() => getMetricRulerTexture(maxLabel, 'm', 2), [maxLabel]);
  const railZ = width * 0.3;
  return (
    <group position={position} rotation={rotation}>
      {/* Rubber isolation feet on oak table */}
      {[-length * 0.44, 0, length * 0.44].map((x) =>
        [-width * 0.38, width * 0.38].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.025, z]} castShadow receiveShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.05, 14]} />
            <RubberMaterial />
          </mesh>
        )),
      )}
      {/* Extruded anodized gunmetal-aluminum optical-bench base (matte enough to prevent whiteout) */}
      <RoundedBox
        args={[length, height - 0.03, width]}
        radius={0.022}
        smoothness={3}
        position={[0, 0.03 + (height - 0.03) / 2, 0]}
        castShadow
        receiveShadow
      >
        <OpticalMetalMaterial repeat={[Math.max(1, Math.round(length / 2)), 1]} color="#94a0ad" roughness={0.44} />
      </RoundedBox>
      {/* Recessed dark anodized center T-slot channel */}
      <mesh position={[0, height + 0.002, 0]} receiveShadow>
        <boxGeometry args={[length - 0.32, 0.008, width * 0.36]} />
        <CastIronMaterial color="#27313d" />
      </mesh>
      {/* Twin precision cylindrical chrome linear guide rods */}
      {[-railZ, railZ].map((z) => (
        <group key={z} position={[0, height + 0.028, z]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
            <cylinderGeometry args={[0.026, 0.026, length - 0.28, 16]} />
            <ChromeMaterial />
          </mesh>
          {/* Brass rod end-clamp blocks */}
          {[-length / 2 + 0.2, length / 2 - 0.2].map((bx) => (
            <mesh key={bx} position={[bx, -0.005, 0]} castShadow>
              <boxGeometry args={[0.1, 0.065, 0.09]} />
              <BrassMaterial />
            </mesh>
          ))}
        </group>
      ))}
      {/* Machined Cast-Iron End-Stop Bumpers with Rubber Shock Pads & Brass Bolts */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (length / 2 - 0.09), height * 0.55 + 0.05, 0]}>
          <RoundedBox args={[0.18, height + 0.14, width + 0.08]} radius={0.024} smoothness={3} castShadow receiveShadow>
            <CastIronMaterial color="#26313e" />
          </RoundedBox>
          <mesh position={[-s * 0.1, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 0.04, 14]} />
            <RubberMaterial />
          </mesh>
          {[-width * 0.36, width * 0.36].map((bz) => (
            <mesh key={bz} position={[0, height * 0.5 + 0.075, bz]} castShadow>
              <cylinderGeometry args={[0.032, 0.032, 0.022, 6]} />
              <BrassMaterial />
            </mesh>
          ))}
        </group>
      ))}
      {/* Clean front beveled metric graduation strip */}
      {showRuler && (
        <mesh position={[0, height + 0.004, width * 0.435]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[length - 0.44, 0.2]} />
          <meshStandardMaterial map={rulerTex} roughness={0.48} metalness={0.02} />
        </mesh>
      )}
    </group>
  );
};
