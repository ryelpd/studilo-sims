import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { SoilMaterial, type TexId } from '../../textures';
import type { SampleId } from '../../../../science/soilTests';
import { Label3D } from '../../Label3D';
import { setUji, useUji, type Station3A, type Station3B } from '../../../../store/ujiStore';

/* ============================================================================
 * Modul 3 shared lab props: bench, PBR materials, lathe glassware, canvas
 * texture helper and the station layout / camera presets.
 * ========================================================================== */

/** bench top height */
export const TOP = 0.92;
export const BENCH_W = 14;
export const BENCH_D = 2.7;
export const STATION_X = [-4.65, 0, 4.65] as const;

/** Visual soil per sample (texture + tint). */
export const SAMPLE_TEX: Record<SampleId, { tex: TexId; color: string }> = {
  pasir: { tex: 'sand', color: '#ffffff' },
  lempung: { tex: 'horizon_a', color: '#d8b892' },
  liat: { tex: 'clay', color: '#ffffff' },
  humus: { tex: 'andosol', color: '#ffffff' },
};

/** Soil extract (filtered suspension) tint per sample. */
export const EXTRACT: Record<SampleId, string> = {
  pasir: '#efe3c4',
  lempung: '#dcc49a',
  liat: '#d9b29a',
  humus: '#b59468',
};

/* ------------------------------------------------------------ materials --- */

export const GlassMaterial: React.FC<{ tint?: string; rough?: number }> = ({ tint = '#ffffff', rough = 0.03 }) => (
  <meshPhysicalMaterial
    color={tint}
    transmission={1}
    ior={1.5}
    thickness={0.05}
    roughness={rough}
    metalness={0}
    specularIntensity={1}
    envMapIntensity={1.3}
    clearcoat={0.4}
    clearcoatRoughness={0.05}
    transparent
    depthWrite={false}
  />
);

export const WaterMaterial: React.FC<{ color?: string; opacity?: number; matRef?: React.Ref<THREE.MeshPhysicalMaterial> }> = ({ color = '#9fcdee', opacity = 0.5, matRef }) => (
  <meshPhysicalMaterial ref={matRef} color={color} roughness={0.06} metalness={0} transparent opacity={opacity} depthWrite={false} envMapIntensity={1.1} clearcoat={0.6} clearcoatRoughness={0.05} />
);

export const SteelMaterial: React.FC<{ color?: string; rough?: number }> = ({ color = '#b8c0c8', rough = 0.32 }) => <meshStandardMaterial color={color} metalness={0.92} roughness={rough} envMapIntensity={1.1} />;

export const PlasticMaterial: React.FC<{ color: string; rough?: number }> = ({ color, rough = 0.45 }) => <meshPhysicalMaterial color={color} roughness={rough} metalness={0} clearcoat={0.3} clearcoatRoughness={0.4} />;

export const RubberMaterial: React.FC<{ color?: string }> = ({ color = '#2f2f33' }) => <meshStandardMaterial color={color} roughness={0.85} metalness={0} />;

/* ------------------------------------------------------------- geometry --- */

/** Solid glass vessel of revolution: outer radius r, height h, wall t, base b. */
export function vesselGeometry(r: number, h: number, t = 0.012, b = 0.03, lip = 0.012, segs = 48) {
  const pts = [
    new THREE.Vector2(0.0001, 0),
    new THREE.Vector2(r - 0.004, 0),
    new THREE.Vector2(r, 0.006),
    new THREE.Vector2(r, h - 0.006),
    new THREE.Vector2(r + lip, h - 0.004),
    new THREE.Vector2(r + lip, h),
    new THREE.Vector2(r - t, h),
    new THREE.Vector2(r - t, b + 0.004),
    new THREE.Vector2(r - t - 0.004, b),
    new THREE.Vector2(0.0001, b),
  ];
  return new THREE.LatheGeometry(pts, segs);
}

/** Round-bottom test tube. */
export function tubeGeometry(r: number, h: number, t = 0.008) {
  const pts: THREE.Vector2[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.max(0.0001, r * Math.cos(a)), r + r * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(r, h), new THREE.Vector2(r + 0.008, h), new THREE.Vector2(r + 0.008, h + 0.012), new THREE.Vector2(r - t, h + 0.012));
  for (let i = n; i >= 0; i--) {
    const a = -Math.PI / 2 + (i / n) * (Math.PI / 2);
    const ri = r - t;
    pts.push(new THREE.Vector2(Math.max(0.0001, ri * Math.cos(a)), r + ri * Math.sin(a)));
  }
  return new THREE.LatheGeometry(pts, 32);
}

/** Lab funnel: cone + stem, with wall thickness. top at y = coneH, stem below 0. */
export function funnelGeometry(rTop: number, coneH: number, rStem: number, stemL: number, t = 0.01) {
  const pts = [
    new THREE.Vector2(rStem - t * 0.6, -stemL),
    new THREE.Vector2(rStem, -stemL),
    new THREE.Vector2(rStem, 0),
    new THREE.Vector2(rTop, coneH),
    new THREE.Vector2(rTop + 0.012, coneH + 0.01),
    new THREE.Vector2(rTop - t, coneH + 0.01),
    new THREE.Vector2(rStem - t, t),
    new THREE.Vector2(rStem - t * 0.6, -stemL),
  ];
  return new THREE.LatheGeometry(pts, 48);
}

export function useDisposable<T extends { dispose: () => void }>(make: () => T, deps: unknown[]): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(make, deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

/** Graduation ticks on the front of a cylinder (one instanced mesh). */
export const Graduations: React.FC<{ r: number; y0: number; y1: number; count: number; major?: number; color?: string }> = ({ r, y0, y1, count, major = 5, color = '#1e293b' }) => {
  const ref = React.useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    for (let i = 0; i <= count; i++) {
      const big = i % major === 0;
      const y = y0 + ((y1 - y0) * i) / count;
      const ang = -0.35; // ticks sit slightly left-of-front so the liquid stays readable
      p.set(Math.sin(ang) * (r + 0.001), y, Math.cos(ang) * (r + 0.001));
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang);
      s.set(big ? r * 0.55 : r * 0.3, big ? 0.006 : 0.004, 0.003);
      m.compose(p, q, s);
      ref.current?.setMatrixAt(i, m);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [r, y0, y1, count, major]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count + 1]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={color} roughness={0.6} />
    </instancedMesh>
  );
};

/* ------------------------------------------------------------- canvas --- */

/** CanvasTexture redrawn when `deps` change (labels, charts, LCDs). */
export function useCanvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[]) {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [w, h]);
  useEffect(() => {
    const ctx = (tex.image as HTMLCanvasElement).getContext('2d');
    if (!ctx) return;
    draw(ctx, w, h);
    tex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tex, ...deps]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* -------------------------------------------------------------- bench --- */

export const LabBench: React.FC = () => {
  const legX = BENCH_W / 2 - 0.25;
  const legZ = BENCH_D / 2 - 0.2;
  const legH = TOP - 0.06;
  return (
    <group>
      {/* worktop */}
      <mesh position={[0, TOP - 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[BENCH_W, 0.06, BENCH_D]} />
        <SoilMaterial tex="bench_wood" repeat={[BENCH_W / 2.2, BENCH_D / 2.2]} roughness={0.55} normalScale={0.4} envMapIntensity={0.9} />
      </mesh>
      {/* steel apron */}
      <mesh position={[0, TOP - 0.1, BENCH_D / 2 - 0.08]} castShadow>
        <boxGeometry args={[BENCH_W - 0.3, 0.08, 0.04]} />
        <SteelMaterial color="#8d97a2" rough={0.4} />
      </mesh>
      <mesh position={[0, TOP - 0.1, -BENCH_D / 2 + 0.08]} castShadow>
        <boxGeometry args={[BENCH_W - 0.3, 0.08, 0.04]} />
        <SteelMaterial color="#8d97a2" rough={0.4} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * legX, legH / 2, sz * legZ]} castShadow receiveShadow>
            <boxGeometry args={[0.07, legH, 0.07]} />
            <SteelMaterial color="#9aa4ae" rough={0.35} />
          </mesh>
        )),
      )}
      {/* middle legs + foot rails */}
      {[-1, 1].map((sz) => (
        <mesh key={`m${sz}`} position={[0, legH / 2, sz * legZ]} castShadow>
          <boxGeometry args={[0.07, legH, 0.07]} />
          <SteelMaterial color="#9aa4ae" rough={0.35} />
        </mesh>
      ))}
      {[-1, 1].map((sz) => (
        <mesh key={`r${sz}`} position={[0, 0.16, sz * legZ]} castShadow>
          <boxGeometry args={[BENCH_W - 0.5, 0.04, 0.04]} />
          <SteelMaterial color="#9aa4ae" rough={0.35} />
        </mesh>
      ))}
      {[-1, 0, 1].map((sx) => (
        <mesh key={`c${sx}`} position={[sx * legX, 0.16, 0]} castShadow>
          <boxGeometry args={[0.04, 0.04, BENCH_D - 0.4]} />
          <SteelMaterial color="#9aa4ae" rough={0.35} />
        </mesh>
      ))}
      {/* lower shelf (melamine) */}
      <mesh position={[0, 0.2, 0]} receiveShadow castShadow>
        <boxGeometry args={[BENCH_W - 0.5, 0.025, BENCH_D - 0.45]} />
        <meshStandardMaterial color="#d9dde1" roughness={0.6} />
      </mesh>
    </group>
  );
};

/** Amber selection pad on the bench under the selected item. */
export const SelectPad: React.FC<{ position: [number, number, number]; radius: number; active: boolean; color?: string }> = ({ position, radius, active, color = '#f59e0b' }) =>
  active ? (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius, radius + 0.035, 48]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} roughness={0.5} />
    </mesh>
  ) : null;

/* ---------------------------------------------------------- labelling --- */

/** true while the whole bench ("Semua") is shown. */
export function useOverview() {
  return useUji((s) => (s.sub === '3a' ? s.st3a : s.st3b) === 'semua');
}

/** Per-sample tag: hidden in the overview so station titles stay readable. */
export const SampleTag: React.FC<React.ComponentProps<typeof Label3D>> = (p) => (useOverview() ? null : <Label3D {...p} />);

/** Station title; click to fly the camera to that station. */
export const StationTitle: React.FC<{ station: Station3A | Station3B; title: string; sub?: string; color: string; y?: number }> = ({ station, title, sub, color, y = 2.25 }) => {
  const overview = useOverview();
  const go = () => (station === 'tekstur' || station === 'perkolasi' || station === 'tanaman' ? setUji({ st3a: station }) : setUji({ st3b: station as Station3B }));
  return <Label3D position={[0, overview ? 2.0 : y, 0]} side="center" title={title} sub={sub} color={color} onClick={overview ? go : undefined} />;
};
