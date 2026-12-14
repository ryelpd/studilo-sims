import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeElements, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PbrMaterial, usePbrMaps } from '../../textures';
import { useUi } from '../../../../store/uiStore';
import { getElektro, select, useElektro } from '../../../../store/elektroStore';
import { poleLetter } from '../../kit/BarMagnet';
import { OKABE } from '../../kit/colors';
import { IronFilings } from '../../kit/IronFilings';
import type { FieldFn, Vec3 } from '../../../../science/field';

/* ============================================================================
 * Shared pieces for Modul 2 scenes: merged field-line overlay (3 draw calls
 * for any number of lines), closed-loop field tracing, animated current
 * markers (conventional ▶ solid cones / electrons ● dots the other way),
 * glass board, knife switch, horseshoe magnet, binding posts, click-to-select.
 * ========================================================================== */

/* -------------------------------------------------------------- timing --- */

/** dt in seconds, clamped, scaled by the slow-motion toggle (0.1×) when `slow` is honoured. */
export function simDt(dtRaw: number, slow = true) {
  const dt = Math.min(dtRaw, 1 / 30);
  return slow && getElektro().slowMo ? dt * 0.1 : dt;
}

/* ------------------------------------------------------------- tracing --- */

export interface TraceBox {
  min: Vec3;
  max: Vec3;
}

export interface ClosedTraceOptions {
  step?: number;
  maxSteps?: number;
  planeY?: number;
  box: TraceBox;
  /** stop when entering this region (e.g. inside a magnet) */
  stopIn?: (p: THREE.Vector3) => boolean;
}

function inBox(p: THREE.Vector3, b: TraceBox) {
  return p.x >= b.min[0] && p.x <= b.max[0] && p.y >= b.min[1] && p.y <= b.max[1] && p.z >= b.min[2] && p.z <= b.max[2];
}

function march(field: FieldFn, start: THREE.Vector3, sign: 1 | -1, o: ClosedTraceOptions) {
  const step = o.step ?? 0.03;
  const max = o.maxSteps ?? 600;
  const p = start.clone();
  const b = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const pts = [p.clone()];
  let closed = false;
  for (let i = 0; i < max; i++) {
    field(p, b);
    if (o.planeY !== undefined) b.y = 0;
    let m = b.length();
    if (m < 1e-9) break;
    mid.copy(p).addScaledVector(b, (sign * step * 0.5) / m);
    field(mid, b);
    if (o.planeY !== undefined) b.y = 0;
    m = b.length();
    if (m < 1e-9) break;
    p.addScaledVector(b, (sign * step) / m);
    if (o.planeY !== undefined) p.y = o.planeY;
    if (i > 12 && p.distanceTo(start) < step * 0.9) {
      pts.push(start.clone());
      closed = true;
      break;
    }
    pts.push(p.clone());
    if (!inBox(p, o.box) || o.stopIn?.(p)) break;
  }
  return { pts, closed };
}

export interface TracedLine {
  pts: THREE.Vector3[];
  closed: boolean;
}

/** Trace a field line through `start`, both ways, detecting closed loops. */
export function traceThrough(field: FieldFn, start: Vec3, o: ClosedTraceOptions): TracedLine {
  const s = new THREE.Vector3(...start);
  const f = march(field, s, 1, o);
  if (f.closed) return { pts: f.pts.slice(0, -1), closed: true };
  const b = march(field, s, -1, o);
  return { pts: [...b.pts.reverse().slice(0, -1), ...f.pts], closed: false };
}

/* ------------------------------------------------------- merged lines --- */

export interface MergedLinesProps {
  lines: TracedLine[];
  color?: string;
  radius?: number;
  opacity?: number;
  arrows?: number;
  /** arrowhead speed in world units / s */
  speed?: number;
  dashed?: boolean;
  /** draw on top of geometry */
  overlay?: boolean;
}

const UP = new THREE.Vector3(0, 1, 0);
let dashTex: THREE.CanvasTexture | null = null;
function dashTexture() {
  if (dashTex) return dashTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 4;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 36, 4);
  dashTex = new THREE.CanvasTexture(c);
  dashTex.wrapS = THREE.RepeatWrapping;
  dashTex.repeat.set(30, 1);
  return dashTex;
}

/** Many field lines as ONE tube mesh + ONE rim mesh + ONE instanced arrowhead mesh. */
export const MergedLines: React.FC<MergedLinesProps> = ({ lines, color = OKABE.B, radius = 0.011, opacity = 0.92, arrows = 2, speed = 0.18, dashed, overlay }) => {
  const built = useMemo(() => {
    const curves: Array<{ curve: THREE.Curve<THREE.Vector3>; len: number; closed: boolean }> = [];
    const tubes: THREE.BufferGeometry[] = [];
    const rims: THREE.BufferGeometry[] = [];
    for (const l of lines) {
      if (l.pts.length < 3) continue;
      const curve = new THREE.CatmullRomCurve3(l.pts, l.closed, 'centripetal');
      const seg = Math.min(360, Math.max(16, l.pts.length * 2));
      tubes.push(new THREE.TubeGeometry(curve, seg, radius, 6, l.closed));
      rims.push(new THREE.TubeGeometry(curve, seg, radius * 1.65, 6, l.closed));
      curves.push({ curve, len: curve.getLength(), closed: l.closed });
    }
    const tube = tubes.length ? mergeGeometries(tubes) : null;
    const rim = rims.length ? mergeGeometries(rims) : null;
    tubes.forEach((g) => g.dispose());
    rims.forEach((g) => g.dispose());
    return { curves, tube, rim };
  }, [lines, radius]);
  useEffect(
    () => () => {
      built.tube?.dispose();
      built.rim?.dispose();
    },
    [built],
  );
  const heads = useRef<THREE.InstancedMesh>(null);
  const t = useRef(0);
  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), m: new THREE.Matrix4(), p: new THREE.Vector3(), d: new THREE.Vector3(), one: new THREE.Vector3(1, 1, 1) }), []);
  const nHeads = Math.max(1, built.curves.reduce((a, c) => a + Math.max(1, Math.round(arrows * Math.min(3, c.len / 1.2))), 0));
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * speed;
    const im = heads.current;
    if (!im) return;
    let k = 0;
    for (const c of built.curves) {
      const n = Math.max(1, Math.round(arrows * Math.min(3, c.len / 1.2)));
      for (let a = 0; a < n; a++) {
        let u = ((t.current / Math.max(0.3, c.len) + a / n) % 1 + 1) % 1;
        if (!c.closed) u = 0.04 + u * 0.92;
        c.curve.getPointAt(u, tmp.p);
        c.curve.getTangentAt(u, tmp.d);
        tmp.q.setFromUnitVectors(UP, tmp.d.normalize());
        tmp.m.compose(tmp.p, tmp.q, tmp.one);
        im.setMatrixAt(k++, tmp.m);
      }
    }
    im.count = k;
    im.instanceMatrix.needsUpdate = true;
  });
  const alpha = dashed ? dashTexture() : undefined;
  if (!built.tube || !built.rim) return null;
  return (
    <group renderOrder={8}>
      <mesh geometry={built.rim} renderOrder={0}>
        <meshBasicMaterial color="#0b1220" transparent opacity={opacity * 0.5} depthWrite={false} depthTest={!overlay} toneMapped={false} alphaMap={alpha} />
      </mesh>
      <mesh geometry={built.tube} renderOrder={1}>
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} depthTest={!overlay} toneMapped={false} alphaMap={alpha} />
      </mesh>
      <instancedMesh ref={heads} args={[undefined, undefined, nHeads]} renderOrder={2} frustumCulled={false}>
        <coneGeometry args={[radius * 3.4, radius * 9, 10]} />
        <meshBasicMaterial color={color} toneMapped={false} depthTest={!overlay} transparent opacity={Math.min(1, opacity + 0.08)} />
      </instancedMesh>
    </group>
  );
};

/* ------------------------------------------------------- current flow --- */

export class PolyPath {
  pts: THREE.Vector3[];
  cum: number[];
  total: number;
  constructor(points: Array<THREE.Vector3 | Vec3>, smooth = false) {
    let p = points.map((q) => (Array.isArray(q) ? new THREE.Vector3(...q) : q.clone()));
    if (smooth && p.length > 2) p = new THREE.CatmullRomCurve3(p, false, 'centripetal').getSpacedPoints(Math.min(600, p.length * 8));
    this.pts = p;
    this.cum = [0];
    for (let i = 1; i < p.length; i++) this.cum.push(this.cum[i - 1] + p[i].distanceTo(p[i - 1]));
    this.total = this.cum[this.cum.length - 1] || 1;
  }
  /** point + unit tangent at arc length s */
  at(s: number, out: THREE.Vector3, tan: THREE.Vector3) {
    s = ((s % this.total) + this.total) % this.total;
    let lo = 0;
    let hi = this.cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const a = this.pts[lo];
    const b = this.pts[hi];
    const seg = this.cum[hi] - this.cum[lo] || 1;
    out.copy(a).lerp(b, (s - this.cum[lo]) / seg);
    tan.copy(b).sub(a).normalize();
  }
}

export interface FlowMarkersProps {
  path: PolyPath;
  /** signed speed along the path in world units / s (sign = direction of conventional current) */
  speed: number;
  spacing?: number;
  size?: number;
  /** honour the slow-motion toggle */
  slow?: boolean;
  /** show the electron dots too (opposite direction) — default from the store */
  electrons?: boolean;
  /** hide conventional markers (e.g. only electrons) */
  conventional?: boolean;
  /** live speed source (overrides `speed`, read every frame) */
  speedRef?: React.MutableRefObject<number>;
}

/** Conventional-current cones (solid orange) and, optionally, electron dots (sky blue) drifting the opposite way. */
export const FlowMarkers: React.FC<FlowMarkersProps> = ({ path, speed, spacing = 0.16, size = 0.026, slow = true, electrons, conventional = true, speedRef }) => {
  const showE = useElektro((s) => s.showElectron);
  const elec = electrons ?? showE;
  const n = Math.max(2, Math.floor(path.total / spacing));
  const cones = useRef<THREE.InstancedMesh>(null);
  const dots = useRef<THREE.InstancedMesh>(null);
  const off = useRef(0);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), d: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), s: new THREE.Vector3(1, 1, 1), z: new THREE.Vector3(0, 0, 0) }), []);
  useFrame((_, dtRaw) => {
    const dt = simDt(dtRaw, slow);
    const v = speedRef ? speedRef.current : speed;
    off.current += v * dt;
    const show = Math.abs(v) > 1e-4;
    const dir = Math.sign(v) || 1;
    for (const [im, sgn] of [
      [cones.current, 1],
      [dots.current, -1],
    ] as const) {
      if (!im) continue;
      for (let i = 0; i < n; i++) {
        const s = sgn > 0 ? i * spacing + off.current : i * spacing + spacing / 2 - off.current;
        path.at(s, tmp.p, tmp.d);
        tmp.q.setFromUnitVectors(UP, tmp.d.multiplyScalar(dir * sgn));
        tmp.m.compose(tmp.p, tmp.q, show ? tmp.s : tmp.z);
        im.setMatrixAt(i, tmp.m);
      }
      im.instanceMatrix.needsUpdate = true;
    }
  });
  return (
    <>
      {conventional && (
        <instancedMesh ref={cones} args={[undefined, undefined, n]} frustumCulled={false} renderOrder={5}>
          <coneGeometry args={[size, size * 2.6, 10]} />
          <meshBasicMaterial color={OKABE.I} toneMapped={false} />
        </instancedMesh>
      )}
      {elec && (
        <instancedMesh ref={dots} args={[undefined, undefined, n]} frustumCulled={false} renderOrder={5}>
          <sphereGeometry args={[size * 0.75, 10, 8]} />
          <meshBasicMaterial color={OKABE.e} toneMapped={false} />
        </instancedMesh>
      )}
    </>
  );
};

/* ------------------------------------------------------------ selection --- */

/** Click → select part `id` (inspector shows its description). */
export function useSelect(id: string) {
  const gl = useThree((s) => s.gl);
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      select(id);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      gl.domElement.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      gl.domElement.style.cursor = '';
    },
  };
}

export const Selectable: React.FC<{ part: string; children: React.ReactNode } & ThreeElements['group']> = ({ part, children, ...rest }) => {
  const h = useSelect(part);
  return (
    <group {...rest} {...h}>
      {children}
    </group>
  );
};

/* ------------------------------------------------------------- props --- */

/** Glass (or acrylic) board, top face at y = 0 of the group. */
export const GlassPlate: React.FC<{ size: [number, number]; thickness?: number; holes?: boolean } & ThreeElements['group']> = ({ size, thickness = 0.018, ...rest }) => {
  const high = useUi((s) => s.quality) === 'high';
  const maps = usePbrMaps('glass_frost', [size[0] / 1.2, size[1] / 1.2]);
  return (
    <group {...rest}>
      <mesh position={[0, -thickness / 2, 0]} receiveShadow renderOrder={2}>
        <boxGeometry args={[size[0], thickness, size[1]]} />
        {high ? (
          <meshPhysicalMaterial color="#f4fbff" roughness={0.04} roughnessMap={maps.roughnessMap} transmission={0.96} thickness={thickness} ior={1.5} transparent opacity={0.9} clearcoat={1} clearcoatRoughness={0.05} envMapIntensity={1.2} depthWrite={false} />
        ) : (
          <meshStandardMaterial color="#e9f4f8" roughness={0.08} metalness={0} transparent opacity={0.28} depthWrite={false} />
        )}
      </mesh>
      {/* polished green-ish glass edge */}
      <mesh position={[0, -thickness / 2, 0]} renderOrder={3}>
        <boxGeometry args={[size[0] + 0.004, thickness * 0.96, size[1] + 0.004]} />
        <meshStandardMaterial color="#9fd8c9" roughness={0.1} transparent opacity={0.22} depthWrite={false} side={THREE.BackSide} />
      </mesh>
    </group>
  );
};

/** Brass binding post (red or black cap), origin on the surface. */
export const BindingPost: React.FC<{ color?: 'red' | 'black' } & ThreeElements['group']> = ({ color = 'red', ...rest }) => (
  <group {...rest}>
    <mesh position={[0, 0.025, 0]} castShadow>
      <cylinderGeometry args={[0.035, 0.04, 0.05, 20]} />
      <meshPhysicalMaterial color={color === 'red' ? '#c81e1e' : '#16181d'} roughness={0.3} clearcoat={0.8} />
    </mesh>
    <mesh position={[0, 0.07, 0]} castShadow>
      <cylinderGeometry args={[0.018, 0.018, 0.05, 14]} />
      <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
    </mesh>
  </group>
);

/** Knife switch on a bakelite base; blade hinged at −X, contact at +X. Click toggles via onToggle. */
export const KnifeSwitch: React.FC<{ on: boolean; onToggle?: () => void; length?: number } & ThreeElements['group']> = ({ on, onToggle, length = 0.36, ...rest }) => {
  const blade = useRef<THREE.Group>(null);
  const gl = useThree((s) => s.gl);
  useFrame((_, dt) => {
    if (!blade.current) return;
    const target = on ? 0 : -1.05;
    blade.current.rotation.z += (target - blade.current.rotation.z) * (1 - Math.exp(-Math.min(dt, 0.05) * 12));
  });
  return (
    <group
      {...rest}
      onClick={(e) => {
        e.stopPropagation();
        onToggle?.();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (onToggle) gl.domElement.style.cursor = 'pointer';
      }}
      onPointerOut={() => (gl.domElement.style.cursor = '')}
    >
      <RoundedBox args={[length + 0.14, 0.03, 0.16]} radius={0.01} smoothness={2} position={[0, 0.015, 0]} castShadow receiveShadow>
        <PbrMaterial tex="bakelite" roughness={0.45} />
      </RoundedBox>
      {[-length / 2, length / 2].map((x) => (
        <group key={x} position={[x, 0.03, 0]}>
          {[-0.022, 0.022].map((z) => (
            <mesh key={z} position={[0, 0.03, z]} castShadow>
              <boxGeometry args={[0.03, 0.06, 0.008]} />
              <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
            </mesh>
          ))}
        </group>
      ))}
      <group ref={blade} position={[-length / 2, 0.075, 0]}>
        <mesh position={[length / 2, 0, 0]} castShadow>
          <boxGeometry args={[length, 0.012, 0.034]} />
          <PbrMaterial tex="copper" metalness={1} roughness={0.25} color="#ffd8c0" />
        </mesh>
        <mesh position={[length + 0.04, 0.0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 0.07, 14]} />
          <meshPhysicalMaterial color="#111827" roughness={0.35} clearcoat={0.6} />
        </mesh>
      </group>
    </group>
  );
};

/* ------------------------------------------------------- horseshoe magnet --- */

/**
 * Horseshoe (ladam) magnet lying on its side: the two arms point along +Z,
 * the bend is at −Z; the upper arm (+Y) is painted red = U, the lower blue = S.
 * Pole faces are at z = +armLen, gap between the arms = `gap`.
 */
export const HorseshoeMagnet: React.FC<{ gap?: number; armLen?: number; width?: number; thick?: number; opacity?: number } & ThreeElements['group']> = ({ gap = 0.6, armLen = 1.3, width = 0.7, thick = 0.18, opacity = 1, ...rest }) => {
  const R = gap / 2 + thick / 2;
  const bend = useMemo(() => {
    // half-torus with a square-ish cross-section: lathe a rounded square around Z… use a swept rectangle
    const shape = new THREE.Shape();
    const hw = width / 2;
    const ht = thick / 2;
    const r = Math.min(0.03, ht * 0.4);
    shape.moveTo(-hw + r, -ht);
    shape.lineTo(hw - r, -ht);
    shape.quadraticCurveTo(hw, -ht, hw, -ht + r);
    shape.lineTo(hw, ht - r);
    shape.quadraticCurveTo(hw, ht, hw - r, ht);
    shape.lineTo(-hw + r, ht);
    shape.quadraticCurveTo(-hw, ht, -hw, ht - r);
    shape.lineTo(-hw, -ht + r);
    shape.quadraticCurveTo(-hw, -ht, -hw + r, -ht);
    const mk = (a0: number, a1: number) => {
      const pts = Array.from({ length: 13 }, (_, i) => {
        const a = a0 + ((a1 - a0) * i) / 12;
        return new THREE.Vector3(0, Math.sin(a) * R, -Math.cos(a) * R);
      });
      return new THREE.ExtrudeGeometry(shape, { steps: 24, bevelEnabled: false, extrudePath: new THREE.CatmullRomCurve3(pts) });
    };
    return { top: mk(0, Math.PI / 2), bot: mk(-Math.PI / 2, 0) };
  }, [R, width, thick]);
  const transparent = opacity < 1;
  const mat = (tex: 'magnet_red' | 'magnet_blue') => <PbrMaterial tex={tex} repeat={[1.5, 1]} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} normalScale={0.35} envMapIntensity={1.1} transparent={transparent} opacity={opacity} />;
  return (
    <group {...rest}>
      {/* arms */}
      {[1, -1].map((s) => (
        <RoundedBox key={s} args={[width, thick, armLen]} radius={0.03} smoothness={3} position={[0, s * R, armLen / 2]} castShadow receiveShadow>
          {mat(s > 0 ? 'magnet_red' : 'magnet_blue')}
        </RoundedBox>
      ))}
      <mesh geometry={bend.top} castShadow receiveShadow>
        {mat('magnet_red')}
      </mesh>
      <mesh geometry={bend.bot} castShadow receiveShadow>
        {mat('magnet_blue')}
      </mesh>
      {/* letters on the outer faces near the poles */}
      {[1, -1].map((s) => (
        <mesh key={`l${s}`} position={[0, s * (R + thick / 2 + 0.002), armLen - 0.22]} rotation={[s > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.26, 0.26]} />
          <meshBasicMaterial map={poleLetter(s > 0 ? 'U' : 'S')} transparent depthWrite={false} toneMapped={false} opacity={opacity} />
        </mesh>
      ))}
    </group>
  );
};

/* -------------------------------------------------------------- misc --- */

/** Small spark / glow point (bloom) at a contact. */
export const Spark: React.FC<{ on: boolean; size?: number } & ThreeElements['group']> = ({ on, size = 0.025, ...rest }) => {
  const m = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!m.current) return;
    m.current.visible = on;
    const k = 0.7 + 0.3 * Math.sin(clock.elapsedTime * 60);
    m.current.scale.setScalar(k);
  });
  return (
    <group {...rest}>
      <mesh ref={m}>
        <sphereGeometry args={[size, 12, 10]} />
        <meshBasicMaterial color={new THREE.Color('#bfe3ff').multiplyScalar(6)} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** Bare-copper or enamelled wire through points (custom colour for enamel). */
export const CopperWire: React.FC<{ points: Array<[number, number, number]>; radius?: number; enamel?: boolean; tension?: number; glow?: number }> = ({ points, radius = 0.012, enamel, tension = 0.3, glow = 0 }) => {
  const geom = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
      false,
      'catmullrom',
      tension,
    );
    return new THREE.TubeGeometry(curve, Math.max(24, points.length * 18), radius, 8, false);
  }, [points, radius, tension]);
  return (
    <mesh geometry={geom} castShadow>
      <PbrMaterial tex="copper" metalness={1} roughness={0.22} color={enamel ? '#e08a5c' : '#ffd2b8'} clearcoat={enamel ? 0.9 : undefined} clearcoatRoughness={0.1} emissive="#ff7a1a" emissiveIntensity={glow * 0.5} envMapIntensity={1.2} />
    </mesh>
  );
};

/** Unit vector helper. */
export const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- filings --- */

/**
 * Kit IronFilings rendered at a finer grain: the instanced slivers live in a
 * group scaled by `grain` in XZ (shorter, thinner filings, real-looking at
 * bench scale); the field is sampled back in world space so directions match.
 */
export const FineFilings: React.FC<{ field: FieldFn; version: string; size: [number, number]; center: Vec3; ref0?: number; holes?: Array<[number, number, number, number]>; seed?: number; grain?: number }> = ({ field, version, size, center, ref0, holes = [], seed, grain = 0.6 }) => {
  const local = useMemo<FieldFn>(() => {
    const w = new THREE.Vector3();
    return (p, out) => field(w.set(center[0] + p.x * grain, p.y, center[2] + p.z * grain), out);
  }, [field, center[0], center[2], grain]); // eslint-disable-line react-hooks/exhaustive-deps
  const h = holes.map(([x0, z0, x1, z1]) => [x0 / grain, z0 / grain, x1 / grain, z1 / grain] as [number, number, number, number]);
  return (
    <group position={[center[0], 0, center[2]]} scale={[grain, 1, grain]}>
      <IronFilings field={local} version={version} size={[size[0] / grain, size[1] / grain]} center={[0, center[1], 0]} ref0={ref0} holes={h} seed={seed} />
    </group>
  );
};
