import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PbrMaterial, usePbrMaps } from '../../textures';
import { BarMagnet, poleLetter } from '../../kit/BarMagnet';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { OKABE } from '../../kit/colors';
import type { FieldFn } from '../../../../science/field';
import { HORSESHOE, domainDir, type DomainSet, type MagnetKind } from '../../../../science/kutub';

/* ============================================================================
 * Modul 1 parts: horseshoe magnet, instanced compass grid, merged field-line
 * overlay (2 draw calls for any number of lines), instanced magnet elementer,
 * spirit burner with a live flame, hammer, knife switch, instanced clips.
 * ========================================================================== */

/* --------------------------------------------------------------- magnets --- */

function horseshoeHalf(sign: 1 | -1) {
  const { reach, gap, leg, height, back } = HORSESHOE;
  const ri = gap / 2;
  const ro = gap / 2 + leg;
  const bx = -back + ro;
  // shape (x, y); y maps to world −z after the rotation below
  const s = new THREE.Shape();
  const a0 = sign > 0 ? Math.PI / 2 : -Math.PI / 2;
  s.moveTo(reach, sign * ro);
  s.lineTo(bx, sign * ro);
  s.absarc(bx, 0, ro, a0, Math.PI, sign < 0);
  s.lineTo(bx - ri, 0);
  s.absarc(bx, 0, ri, Math.PI, a0, sign > 0);
  s.lineTo(reach, sign * ri);
  s.closePath();
  const bevel = 0.014;
  const g = new THREE.ExtrudeGeometry(s, { depth: height - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 24 });
  g.translate(0, 0, -(height - bevel * 2) / 2);
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

/** Horseshoe (ladam) magnet: opening toward local +X, U leg at −Z (red), S leg at +Z (blue), bare steel pole faces. */
export const HorseshoeMagnet: React.FC<{ glow?: number } & ThreeElements['group']> = ({ glow = 0, ...rest }) => {
  const geos = useMemo(() => ({ u: horseshoeHalf(1), s: horseshoeHalf(-1) }), []);
  const { reach, gap, leg, height } = HORSESHOE;
  const off = gap / 2 + leg / 2;
  return (
    <group {...rest}>
      <mesh geometry={geos.u} castShadow receiveShadow>
        <PbrMaterial tex="magnet_red" repeat={[1.4, 1.4]} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} normalScale={0.35} envMapIntensity={1.1} emissive="#7f1d1d" emissiveIntensity={glow * 0.8} />
      </mesh>
      <mesh geometry={geos.s} castShadow receiveShadow>
        <PbrMaterial tex="magnet_blue" repeat={[1.4, 1.4]} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} normalScale={0.35} envMapIntensity={1.1} emissive="#1e3a8a" emissiveIntensity={glow * 0.8} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[reach + 0.012, 0, s * off]} castShadow>
          <boxGeometry args={[0.026, height * 0.92, leg * 0.92]} />
          <PbrMaterial tex="steel" metalness={1} roughness={0.3} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`l${s}`} position={[reach - 0.13, height / 2 + 0.003, s * off]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[leg * 0.8, leg * 0.8]} />
          <meshBasicMaterial map={poleLetter(s < 0 ? 'U' : 'S')} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
};

export const MagnetBody: React.FC<{ kind: MagnetKind; glow?: number } & ThreeElements['group']> = ({ kind, glow = 0, ...rest }) =>
  kind === 'batang' ? <BarMagnet glow={glow} {...rest} /> : <HorseshoeMagnet glow={glow} {...rest} />;

/* ---------------------------------------------------------- compass grid --- */

let gridDial: THREE.CanvasTexture | null = null;
function miniDial() {
  if (gridDial) return gridDial;
  gridDial = canvasTexture(256, 256, (ctx, w) => {
    const c = w / 2;
    const g = ctx.createRadialGradient(c, c, c * 0.2, c, c, c);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#e7ecf1');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const r0 = i % 9 === 0 ? c * 0.7 : c * 0.82;
      ctx.lineWidth = i % 9 === 0 ? 6 : 2.5;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * c * 0.94, c + Math.sin(a) * c * 0.94);
      ctx.stroke();
    }
    ctx.fillStyle = '#b91c1c';
    ctx.font = `800 ${w * 0.2}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('U', c, c * 0.42);
  });
  return gridDial;
}

export interface CompassGridProps {
  points: Array<[number, number]>;
  y: number;
  radius?: number;
  /** field function (world coords); read every frame */
  field: React.MutableRefObject<FieldFn>;
  /** return true to hide a compass (e.g. a magnet sits on it) */
  hidden?: React.MutableRefObject<(x: number, z: number) => boolean>;
}

/** Dozens of small brass compasses in 5 draw calls; each needle is a damped spring following B. */
export const CompassGrid: React.FC<CompassGridProps> = ({ points, y, radius = 0.13, field, hidden }) => {
  const n = points.length;
  const refs = { bezel: useRef<THREE.InstancedMesh>(null), dial: useRef<THREE.InstancedMesh>(null), north: useRef<THREE.InstancedMesh>(null), south: useRef<THREE.InstancedMesh>(null), cap: useRef<THREE.InstancedMesh>(null) };
  const st = useRef<{ a: Float32Array; w: Float32Array }>({ a: new Float32Array(n).map(() => Math.random() * 6.28), w: new Float32Array(n) });
  const geo = useMemo(() => {
    const half = (sign: 1 | -1) => {
      const s = new THREE.Shape();
      const L = radius * 0.82;
      s.moveTo(sign * L, 0);
      s.lineTo(0, radius * 0.13);
      s.lineTo(0, -radius * 0.13);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: radius * 0.05, bevelEnabled: false });
      g.rotateX(-Math.PI / 2);
      return g;
    };
    const bezel = new THREE.CylinderGeometry(radius * 1.1, radius * 1.16, radius * 0.3, 28, 1, false);
    bezel.translate(0, radius * 0.15, 0);
    const dial = new THREE.CircleGeometry(radius, 28);
    dial.rotateX(-Math.PI / 2);
    const cap = new THREE.SphereGeometry(radius * 0.09, 10, 8);
    return { bezel, dial, north: half(1), south: half(-1), cap };
  }, [radius]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const zero = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  const yAxis = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useLayoutEffect(() => {
    // static parts
    points.forEach(([x, z], i) => {
      m.compose(p.set(x, y, z), q.identity(), one);
      refs.bezel.current?.setMatrixAt(i, m);
      m.compose(p.set(x, y + radius * 0.2, z), q.identity(), one);
      refs.dial.current?.setMatrixAt(i, m);
      m.compose(p.set(x, y + radius * 0.36, z), q.identity(), one);
      refs.cap.current?.setMatrixAt(i, m);
    });
    [refs.bezel, refs.dial, refs.cap].forEach((r) => r.current && (r.current.instanceMatrix.needsUpdate = true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, y, radius]);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = field.current;
    const hide = hidden?.current;
    const s = st.current;
    for (let i = 0; i < n; i++) {
      const [x, z] = points[i];
      const off = hide?.(x, z) ?? false;
      f(p.set(x, y + 0.1, z), b);
      if (b.x * b.x + b.z * b.z > 1e-10) {
        const target = Math.atan2(-b.z, b.x);
        let d = target - s.a[i];
        d = Math.atan2(Math.sin(d), Math.cos(d));
        s.w[i] += (d * 30 - s.w[i] * 3.6) * dt;
      }
      s.a[i] += s.w[i] * dt;
      q.setFromAxisAngle(yAxis, s.a[i]);
      m.compose(p.set(x, y + radius * 0.27, z), q, off ? zero : one);
      refs.north.current?.setMatrixAt(i, m);
      refs.south.current?.setMatrixAt(i, m);
      if (hide) {
        const sc = off ? zero : one;
        m.compose(p.set(x, y, z), q.identity(), sc);
        refs.bezel.current?.setMatrixAt(i, m);
        m.compose(p.set(x, y + radius * 0.2, z), q.identity(), sc);
        refs.dial.current?.setMatrixAt(i, m);
        m.compose(p.set(x, y + radius * 0.36, z), q.identity(), sc);
        refs.cap.current?.setMatrixAt(i, m);
      }
    }
    refs.north.current && (refs.north.current.instanceMatrix.needsUpdate = true);
    refs.south.current && (refs.south.current.instanceMatrix.needsUpdate = true);
    if (hide) [refs.bezel, refs.dial, refs.cap].forEach((r) => r.current && (r.current.instanceMatrix.needsUpdate = true));
  });
  return (
    <group>
      <instancedMesh ref={refs.bezel} args={[geo.bezel, undefined, n]} castShadow receiveShadow frustumCulled={false}>
        <PbrMaterial tex="brass" metalness={1} roughness={0.28} envMapIntensity={1.2} />
      </instancedMesh>
      <instancedMesh ref={refs.dial} args={[geo.dial, undefined, n]} receiveShadow frustumCulled={false}>
        <meshStandardMaterial map={miniDial()} roughness={0.5} />
      </instancedMesh>
      <instancedMesh ref={refs.north} args={[geo.north, undefined, n]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.3} />
      </instancedMesh>
      <instancedMesh ref={refs.south} args={[geo.south, undefined, n]} castShadow frustumCulled={false}>
        <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.3} />
      </instancedMesh>
      <instancedMesh ref={refs.cap} args={[geo.cap, undefined, n]} frustumCulled={false}>
        <PbrMaterial tex="brass" metalness={1} roughness={0.2} />
      </instancedMesh>
    </group>
  );
};

/* ------------------------------------------------------ merged field lines --- */

const UP = new THREE.Vector3(0, 1, 0);

export interface LinesProps {
  lines: THREE.Vector3[][];
  color?: string;
  radius?: number;
  opacity?: number;
  arrows?: number;
  flow?: number;
  /** draw over solid geometry */
  onTop?: boolean;
}

/** Unlit field-line overlay: all tubes merged (rim + core = 2 draw calls) + flowing instanced arrowheads. */
export const MergedLines: React.FC<LinesProps> = ({ lines, color = OKABE.B, radius = 0.011, opacity = 0.95, arrows = 2, flow = 0.1, onTop = false }) => {
  const built = useMemo(() => {
    const curves = lines.filter((l) => l.length > 3).map((pts) => new THREE.CatmullRomCurve3(pts, false, 'centripetal'));
    if (!curves.length) return null;
    const tubes = (r: number) => mergeGeometries(curves.map((c) => new THREE.TubeGeometry(c, Math.min(240, Math.max(24, Math.round(c.getLength() / 0.03))), r, 5, false)));
    return { curves, core: tubes(radius), rim: tubes(radius * 1.7) };
  }, [lines, radius]);
  useLayoutEffect(
    () => () => {
      built?.core.dispose();
      built?.rim.dispose();
    },
    [built],
  );
  const heads = useRef<THREE.InstancedMesh>(null);
  const t = useRef(Math.random());
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), tan: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1) }), []);
  const count = built ? built.curves.length * arrows : 1;
  useFrame((_, dt) => {
    t.current = (t.current + dt * flow) % 1;
    const im = heads.current;
    if (!im || !built) return;
    let k = 0;
    for (const c of built.curves) {
      for (let a = 0; a < arrows; a++) {
        const u = (t.current + a / arrows) % 1;
        c.getPointAt(u, tmp.p);
        c.getTangentAt(u, tmp.tan);
        tmp.q.setFromUnitVectors(UP, tmp.tan.normalize());
        tmp.m.compose(tmp.p, tmp.q, tmp.s);
        im.setMatrixAt(k++, tmp.m);
      }
    }
    im.count = k;
    im.instanceMatrix.needsUpdate = true;
  });
  if (!built) return null;
  return (
    <group>
      <mesh geometry={built.rim} renderOrder={8} frustumCulled={false}>
        <meshBasicMaterial color="#0b1220" transparent opacity={opacity * 0.5} depthWrite={false} depthTest={!onTop} toneMapped={false} />
      </mesh>
      <mesh geometry={built.core} renderOrder={9} frustumCulled={false}>
        <meshBasicMaterial color={color} transparent opacity={opacity} depthWrite={false} depthTest={!onTop} toneMapped={false} />
      </mesh>
      <instancedMesh key={count} ref={heads} args={[undefined, undefined, count]} renderOrder={10} frustumCulled={false}>
        <coneGeometry args={[radius * 3.4, radius * 9, 10]} />
        <meshBasicMaterial color={color} toneMapped={false} depthTest={!onTop} />
      </instancedMesh>
    </group>
  );
};

/* ----------------------------------------------------- magnet elementer --- */

export interface DomainViewProps {
  domains: DomainSet;
  /** box the domains fill: length (x), height (y), depth (z) */
  size: [number, number, number];
  /** limit to the first `limitU` range of u (for cut pieces) — optional mapping */
  scale?: number;
  visible?: boolean;
  /** override: all point along +X (cut magnet pieces) */
  aligned?: boolean;
}

/** Instanced mini magnets (red = U half, blue = S half) that turn smoothly toward their domain direction. */
export const DomainView: React.FC<DomainViewProps & ThreeElements['group']> = ({ domains, size, scale = 1, visible = true, aligned, ...rest }) => {
  const n = domains.n;
  const red = useRef<THREE.InstancedMesh>(null);
  const blue = useRef<THREE.InstancedMesh>(null);
  const shown = useRef<Float32Array>(new Float32Array(n * 3));
  const init = useRef(false);
  const L = (size[0] / 24) * 0.78 * scale;
  const geo = useMemo(() => {
    const h = new THREE.BoxGeometry(L / 2, L * 0.28, L * 0.28);
    return { u: h.clone().translate(L / 4, 0, 0), s: h.clone().translate(-L / 4, 0, 0) };
  }, [L]);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), d: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), x: new THREE.Vector3(1, 0, 0) }), []);
  useFrame((_, dtRaw) => {
    if (!visible) return;
    const dt = Math.min(dtRaw, 0.05);
    const k = init.current ? 1 - Math.exp(-dt * 9) : 1;
    init.current = true;
    const sh = shown.current;
    for (let i = 0; i < n; i++) {
      if (aligned) tmp.d.set(1, 0, 0);
      else domainDir(domains, i, tmp.d);
      sh[i * 3] += (tmp.d.x - sh[i * 3]) * k;
      sh[i * 3 + 1] += (tmp.d.y - sh[i * 3 + 1]) * k;
      sh[i * 3 + 2] += (tmp.d.z - sh[i * 3 + 2]) * k;
      tmp.d.set(sh[i * 3], sh[i * 3 + 1], sh[i * 3 + 2]);
      if (tmp.d.lengthSq() < 1e-6) tmp.d.set(1, 0, 0);
      tmp.q.setFromUnitVectors(tmp.x, tmp.d.normalize());
      tmp.p.set((domains.u[i] * size[0]) / 2, (domains.v[i] * size[1]) / 2 * 0.7, (domains.w[i] * size[2]) / 2 * 0.7);
      tmp.m.compose(tmp.p, tmp.q, tmp.s);
      red.current?.setMatrixAt(i, tmp.m);
      blue.current?.setMatrixAt(i, tmp.m);
    }
    if (red.current) red.current.instanceMatrix.needsUpdate = true;
    if (blue.current) blue.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group {...rest} visible={visible}>
      <instancedMesh ref={red} args={[geo.u, undefined, n]} frustumCulled={false} renderOrder={6}>
        <meshStandardMaterial color="#e0303f" emissive="#7f1d1d" emissiveIntensity={0.35} roughness={0.35} metalness={0.2} />
      </instancedMesh>
      <instancedMesh ref={blue} args={[geo.s, undefined, n]} frustumCulled={false} renderOrder={6}>
        <meshStandardMaterial color="#2f5be0" emissive="#1e3a8a" emissiveIntensity={0.35} roughness={0.35} metalness={0.2} />
      </instancedMesh>
    </group>
  );
};

/* ------------------------------------------------------------- clips --- */

export function paperclipGeometry(scale = 1) {
  const pts: THREE.Vector3[] = [];
  const loop = (cx: number, r: number, a0: number, a1: number) => {
    for (let i = 0; i <= 10; i++) {
      const a = a0 + ((a1 - a0) * i) / 10;
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, 0, Math.sin(a) * r));
    }
  };
  pts.push(new THREE.Vector3(-0.08, 0, 0.03));
  loop(0.11, 0.045, Math.PI / 2, -Math.PI / 2);
  loop(-0.12, 0.035, -Math.PI / 2, -Math.PI * 1.5);
  pts.push(new THREE.Vector3(0.08, 0, 0.035));
  loop(0.08, 0.025, Math.PI / 2, -Math.PI / 2);
  pts.push(new THREE.Vector3(-0.05, 0, -0.025));
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.007, 6, false);
  g.scale(scale, scale, scale);
  return g;
}

/* ------------------------------------------------------- spirit burner --- */

const flameVert = /* glsl */ `
varying vec2 vUv;
varying float vH;
uniform float uTime;
uniform float uSize;
void main() {
  vUv = uv;
  vec3 p = position;
  float h = clamp(uv.y, 0.0, 1.0);
  vH = h;
  float sway = sin(uTime * 7.0 + h * 5.0) * 0.06 + sin(uTime * 13.0 + h * 9.0) * 0.03;
  p.x += sway * h * h * uSize;
  p.z += cos(uTime * 9.0 + h * 6.0) * 0.03 * h * h * uSize;
  p.y *= 1.0 + 0.08 * sin(uTime * 11.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const flameFrag = /* glsl */ `
varying vec2 vUv;
varying float vH;
uniform vec3 uInner;
uniform vec3 uOuter;
uniform float uOpacity;
void main() {
  float edge = sin(vUv.x * 3.14159);
  vec3 col = mix(uInner, uOuter, smoothstep(0.05, 0.75, vH));
  float a = (1.0 - smoothstep(0.55, 1.0, vH)) * (0.35 + 0.65 * edge) * uOpacity;
  gl_FragColor = vec4(col * (1.4 + 1.6 * (1.0 - vH)), a);
}`;

/** Animated alcohol flame (blue base, pale tip), additive, glows with bloom. */
export const Flame: React.FC<{ size?: number; on?: boolean } & ThreeElements['group']> = ({ size = 1, on = true, ...rest }) => {
  const mats = useMemo(
    () =>
      [
        ['#3b82f6', '#fbbf24', 0.75],
        ['#60a5fa', '#fde68a', 0.9],
      ].map(
        ([a, b, o]) =>
          new THREE.ShaderMaterial({
            vertexShader: flameVert,
            fragmentShader: flameFrag,
            uniforms: { uTime: { value: 0 }, uSize: { value: size }, uInner: { value: new THREE.Color(a as string) }, uOuter: { value: new THREE.Color(b as string) }, uOpacity: { value: o as number } },
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            toneMapped: false,
          }),
      ),
    [size],
  );
  const geo = useMemo(() => {
    const pts = Array.from({ length: 14 }, (_, i) => {
      const t = i / 13;
      return new THREE.Vector2(Math.sin(Math.PI * Math.pow(t, 0.7)) * 0.06 * size * (1 - t * 0.35) + 0.001, t * 0.34 * size);
    });
    return new THREE.LatheGeometry(pts, 20);
  }, [size]);
  const inner = useMemo(() => geo.clone().scale(0.55, 0.6, 0.55), [geo]);
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    mats.forEach((m) => (m.uniforms.uTime.value = clock.elapsedTime));
    if (light.current) light.current.intensity = on ? 1.2 + Math.sin(clock.elapsedTime * 17) * 0.2 : 0;
  });
  return (
    <group {...rest} visible={on}>
      <mesh geometry={geo} material={mats[1]} renderOrder={12} />
      <mesh geometry={inner} material={mats[0]} renderOrder={13} />
      <pointLight ref={light} position={[0, 0.15 * size, 0]} color="#ffb347" distance={2.2} decay={2} />
    </group>
  );
};

/** Glass spirit burner (pembakar spiritus) with brass collar and cotton wick. */
export const SpiritBurner: React.FC<{ lit: boolean } & ThreeElements['group']> = ({ lit, ...rest }) => {
  const body = useMemo(() => {
    const pts = [
      [0.0, 0],
      [0.2, 0],
      [0.235, 0.03],
      [0.25, 0.12],
      [0.235, 0.2],
      [0.16, 0.26],
      [0.075, 0.29],
      [0.075, 0.33],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  const liquid = useMemo(() => {
    const pts = [
      [0.0, 0.012],
      [0.19, 0.012],
      [0.22, 0.04],
      [0.228, 0.12],
      [0.0, 0.12],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  const high = true;
  return (
    <group {...rest}>
      <mesh geometry={liquid}>
        <meshPhysicalMaterial color="#9fd7ff" roughness={0.1} transmission={0.6} transparent opacity={0.55} />
      </mesh>
      <mesh geometry={body} castShadow>
        <meshPhysicalMaterial color="#f4fbff" roughness={0.04} transmission={high ? 0.95 : 0} thickness={0.04} ior={1.5} transparent opacity={0.45} side={THREE.DoubleSide} clearcoat={1} />
      </mesh>
      <mesh position={[0, 0.355, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.06, 28]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.405, 0]}>
        <cylinderGeometry args={[0.022, 0.026, 0.05, 12]} />
        <meshStandardMaterial color={lit ? '#3f3f46' : '#f5f5f0'} roughness={0.95} />
      </mesh>
      <Flame position={[0, 0.425, 0]} on={lit} size={1.05} />
    </group>
  );
};

/* ---------------------------------------------------------------- hammer --- */

export const Hammer: React.FC<ThreeElements['group']> = (props) => (
  <group {...props}>
    {/* handle along −X from the head; head striking face points −Y */}
    <mesh position={[-0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.035, 0.042, 0.8, 18]} />
      <PbrMaterial tex="wood_base" repeat={[0.4, 1.4]} roughness={0.5} color="#e8c99b" clearcoat={0.4} />
    </mesh>
    <RoundedBox args={[0.13, 0.36, 0.13]} radius={0.02} smoothness={3} castShadow>
      <PbrMaterial tex="steel" metalness={1} roughness={0.32} />
    </RoundedBox>
    <mesh position={[0, -0.19, 0]} castShadow>
      <cylinderGeometry args={[0.07, 0.065, 0.04, 24]} />
      <PbrMaterial tex="steel" metalness={1} roughness={0.25} />
    </mesh>
  </group>
);

/* --------------------------------------------------------- knife switch --- */

export const KnifeSwitch: React.FC<{ closed: boolean; onToggle?: () => void } & ThreeElements['group']> = ({ closed, onToggle, ...rest }) => {
  const lever = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!lever.current) return;
    const target = closed ? 0 : -1.0;
    lever.current.rotation.z += (target - lever.current.rotation.z) * (1 - Math.exp(-dt * 10));
  });
  return (
    <group {...rest}>
      <RoundedBox args={[0.5, 0.05, 0.22]} radius={0.015} smoothness={2} position={[0, 0.025, 0]} castShadow receiveShadow onClick={(e) => (e.stopPropagation(), onToggle?.())}>
        <PbrMaterial tex="bakelite" roughness={0.5} />
      </RoundedBox>
      {[-0.17, 0.17].map((x) => (
        <mesh key={x} position={[x, 0.08, 0]} castShadow>
          <boxGeometry args={[0.03, 0.07, 0.08]} />
          <PbrMaterial tex="copper" metalness={1} roughness={0.25} color="#ffd2b8" />
        </mesh>
      ))}
      <group ref={lever} position={[-0.17, 0.1, 0]}>
        <mesh position={[0.18, 0, 0]} castShadow onClick={(e) => (e.stopPropagation(), onToggle?.())}>
          <boxGeometry args={[0.38, 0.018, 0.05]} />
          <PbrMaterial tex="copper" metalness={1} roughness={0.25} color="#ffd2b8" />
        </mesh>
        <mesh position={[0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow onClick={(e) => (e.stopPropagation(), onToggle?.())}>
          <cylinderGeometry args={[0.03, 0.03, 0.1, 14]} />
          <meshPhysicalMaterial color="#111827" roughness={0.35} clearcoat={0.6} />
        </mesh>
      </group>
    </group>
  );
};

/* ---------------------------------------------------------------- thread --- */

const threadUp = new THREE.Vector3(0, 1, 0);
/** Cotton thread between two points (updates when props change). */
export const Thread: React.FC<{ from: THREE.Vector3; to: THREE.Vector3; radius?: number }> = ({ from, to, radius = 0.004 }) => {
  const { pos, quat, len } = useMemo(() => {
    const d = to.clone().sub(from);
    return { pos: from.clone().add(to).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(threadUp, d.clone().normalize()), len: d.length() };
  }, [from, to]);
  return (
    <mesh position={pos} quaternion={quat}>
      <cylinderGeometry args={[radius, radius, len, 6]} />
      <meshStandardMaterial color="#f5f0e6" roughness={0.9} />
    </mesh>
  );
};

/* ----------------------------------------------------------- wood block --- */

export const WoodBlock: React.FC<{ size: [number, number, number] } & ThreeElements['group']> = ({ size, ...rest }) => (
  <group {...rest}>
    <RoundedBox args={size} radius={0.015} smoothness={2} castShadow receiveShadow>
      <PbrMaterial tex="wood_base" repeat={[size[0] / 0.8, size[2] / 0.8]} roughness={0.55} clearcoat={0.3} clearcoatRoughness={0.4} />
    </RoundedBox>
  </group>
);

/** Iron filings plate: thin frosted acrylic sheet. */
export const AcrylicPlate: React.FC<{ size: [number, number] } & ThreeElements['group']> = ({ size, ...rest }) => {
  const maps = usePbrMaps('glass_frost', [size[0] / 1.6, size[1] / 1.6]);
  return (
    <group {...rest}>
      <mesh receiveShadow>
        <boxGeometry args={[size[0], 0.012, size[1]]} />
        <meshPhysicalMaterial color="#f8fafc" roughnessMap={maps.roughnessMap} roughness={0.12} transparent opacity={0.2} clearcoat={0.8} depthWrite={false} />
      </mesh>
    </group>
  );
};
