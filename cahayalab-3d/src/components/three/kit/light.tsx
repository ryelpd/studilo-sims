import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { getUi, useUi } from '../../../store/uiStore';
import { roomDark } from '../Viewport';

/* ============================================================================
 * Light made visible (PRD §2 "volumetric light beam" + Mode Jejak Sinar):
 *  - <Beam a b>       soft glowing shaft between two points (additive, bloom)
 *  - <BeamPath>       a polyline of beams (reflections, refractions)
 *  - <LightSpot>      round glowing patch where light lands on a surface
 *  - <RayPulses>      little light "photons" running along a path (M1A)
 * Beams are bright when Mode Jejak Sinar is on and in the dark room, faint
 * otherwise; spots always show (that is what an eye would see).
 * ========================================================================== */

const beamVert = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;
const beamFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uFadeEnd;
  uniform float uTime;
  uniform float uAdd;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float facing = abs(dot(normalize(vN), normalize(vV)));
    float core = pow(facing, 1.6);
    float along = mix(1.0, uFadeEnd, vUv.y);
    // drifting dust in the "optical smoke"
    float dust = 0.88 + 0.12 * sin(vUv.y * 38.0 - uTime * 1.7 + vUv.x * 9.0);
    float a = core * along * dust * uOpacity;
    // dark room: light adds up (additive); bright room: a tinted translucent shaft
    gl_FragColor = mix(vec4(uColor, a), vec4(uColor * a, a), uAdd);
  }
`;

/** Visibility of beams right now: Jejak Sinar on/off × how dark the room is. */
/**
 * Ray-tracing overlays (beams, pulses) live on their own layer: the main camera
 * sees them, eye / viewfinder cameras (ViewWindow) do not — those show what the
 * eye would really see.
 */
export const OVERLAY_LAYER = 1;

export function beamVisibility() {
  const rays = getUi().rays;
  const k = roomDark.k;
  return (rays ? 0.55 + 0.45 * k : 0.05 + 0.1 * k) * (0.6 + 0.4 * k);
}

const UP = new THREE.Vector3(0, 1, 0);

export interface BeamProps {
  a: THREE.Vector3Tuple;
  b: THREE.Vector3Tuple;
  /** radius at `a` and at `b` */
  r0?: number;
  r1?: number;
  color?: THREE.ColorRepresentation;
  /** 0…1 strength (transmission, filter losses …) */
  strength?: number;
  /** brightness kept at the far end (0 = fades out) */
  fadeEnd?: number;
  /** always visible even without Mode Jejak Sinar (e.g. the M1A demo rays) */
  always?: boolean;
}

export const Beam: React.FC<BeamProps> = ({ a, b, r0 = 0.02, r1 = 0.03, color = '#fff6d8', strength = 1, fadeEnd = 0.55, always }) => {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({ uColor: { value: new THREE.Color() }, uOpacity: { value: 0 }, uFadeEnd: { value: fadeEnd }, uTime: { value: 0 }, uAdd: { value: 1 } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const A = useMemo(() => new THREE.Vector3(...a), [a]);
  const B = useMemo(() => new THREE.Vector3(...b), [b]);
  const length = A.distanceTo(B);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    m.position.copy(A).add(B).multiplyScalar(0.5);
    const d = B.clone().sub(A);
    if (d.lengthSq() > 1e-12) m.quaternion.setFromUnitVectors(UP, d.normalize());
  }, [A, B]);
  // write through the material that is actually rendered (R3F may hand the
  // shader its own copy of the uniforms object)
  const dark = useUi((s) => s.room) === 'gelap';
  const col = useMemo(() => new THREE.Color(color).multiplyScalar(1.6), [color]);
  // in daylight a white beam is drawn warm-yellow so it shows against light walls
  const dayCol = useMemo(() => {
    const c = new THREE.Color(color);
    const white = Math.min(c.r, c.g, c.b) / Math.max(0.001, c.r, c.g, c.b);
    return c.lerp(new THREE.Color('#ffc21a'), white * 0.8);
  }, [color]);
  useFrame(({ clock }) => {
    const u = mat.current?.uniforms;
    if (!u) return;
    u.uTime.value = clock.elapsedTime;
    u.uFadeEnd.value = fadeEnd;
    u.uAdd.value = dark ? 1 : 0;
    u.uColor.value.copy(dark ? col : dayCol);
    const vis = always ? Math.max(0.6, beamVisibility()) : beamVisibility();
    u.uOpacity.value = vis * strength * (dark ? 1 : 1.8);
  });
  if (length < 1e-4) return null;
  return (
    <mesh ref={mesh} renderOrder={5} frustumCulled={false} layers={OVERLAY_LAYER}>
      {/* three.js cylinders run along +Y with uv.y 0 at the bottom (= a) */}
      <cylinderGeometry args={[r1, r0, length, 24, 1, true]} />
      <shaderMaterial
        ref={mat}
        vertexShader={beamVert}
        fragmentShader={beamFrag}
        uniforms={uniforms}
        key={dark ? 'add' : 'normal'}
        transparent
        depthWrite={false}
        blending={dark ? THREE.AdditiveBlending : THREE.NormalBlending}
        side={THREE.DoubleSide}
        toneMapped={false}
      />
    </mesh>
  );
};

/** Consecutive beams through `points`; radius grows slightly along the way. */
export const BeamPath: React.FC<{ points: THREE.Vector3Tuple[]; color?: THREE.ColorRepresentation; radius?: number; spread?: number; strength?: number; always?: boolean }> = ({
  points,
  color,
  radius = 0.018,
  spread = 0.004,
  strength = 1,
  always,
}) => {
  const segs: Array<{ a: THREE.Vector3Tuple; b: THREE.Vector3Tuple; r0: number; r1: number; f: number }> = [];
  let r = radius;
  for (let i = 0; i < points.length - 1; i++) {
    const L = new THREE.Vector3(...points[i]).distanceTo(new THREE.Vector3(...points[i + 1]));
    const r1 = r + spread * L * 10;
    const last = i === points.length - 2;
    segs.push({ a: points[i], b: points[i + 1], r0: r, r1, f: last ? 0.35 : 0.92 });
    r = r1;
  }
  return (
    <>
      {segs.map((s, i) => (
        <Beam key={i} a={s.a} b={s.b} r0={s.r0} r1={s.r1} color={color} strength={strength} fadeEnd={s.f} always={always} />
      ))}
    </>
  );
};

const spotFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSoft;
  varying vec2 vUv;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float a = (1.0 - smoothstep(1.0 - uSoft, 1.0, r)) * uOpacity;
    a *= 0.75 + 0.25 * (1.0 - r);
    gl_FragColor = vec4(uColor * a, a);
  }
`;
const spotVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

/**
 * Glowing patch of light on a surface (always visible: it is what the eye
 * sees). Lies in the local XY plane facing +Z; place/rotate it on the surface.
 */
export const LightSpot: React.FC<
  { radius: number; color?: THREE.ColorRepresentation; strength?: number; soft?: number; scale?: [number, number] } & Omit<ThreeElements['mesh'], 'scale'>
> = ({ radius, color = '#fff6d8', strength = 1, soft = 0.45, scale = [1, 1], ...rest }) => {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color() }, uOpacity: { value: 1 }, uSoft: { value: soft } }), [soft]);
  const col = useMemo(() => new THREE.Color(color).multiplyScalar(1.35), [color]);
  useFrame(() => {
    const u = mat.current?.uniforms;
    if (!u) return;
    u.uColor.value.copy(col);
    u.uSoft.value = soft;
    // a lit patch reads stronger when the room is dark
    u.uOpacity.value = strength * (0.55 + 0.45 * roomDark.k);
  });
  if (strength <= 0.001 || radius <= 0) return null;
  return (
    <mesh renderOrder={6} scale={[radius * 2 * scale[0], radius * 2 * scale[1], 1]} {...rest}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial ref={mat} vertexShader={spotVert} fragmentShader={spotFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} polygonOffset polygonOffsetFactor={-4} />
    </mesh>
  );
};

/**
 * Small bright dots travelling along a polyline (cahaya dari lampu → benda →
 * mata). `speed` in units per second; `count` dots spread over the path.
 */
export const RayPulses: React.FC<{ points: THREE.Vector3Tuple[]; color?: THREE.ColorRepresentation; count?: number; speed?: number; size?: number; visible?: boolean }> = ({
  points,
  color = '#fff2a8',
  count = 6,
  speed = 0.6,
  size = 0.018,
  visible = true,
}) => {
  const inst = useRef<THREE.InstancedMesh>(null);
  const path = useMemo(() => {
    const v = points.map((p) => new THREE.Vector3(...p));
    const cum = [0];
    for (let i = 1; i < v.length; i++) cum.push(cum[i - 1] + v[i].distanceTo(v[i - 1]));
    return { v, cum, total: cum[cum.length - 1] };
  }, [points]);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(color).multiplyScalar(3), [color]);
  useFrame(({ clock }) => {
    const m = inst.current;
    if (!m || path.total <= 0) return;
    for (let i = 0; i < count; i++) {
      const s = ((clock.elapsedTime * speed + (i / count) * path.total) % path.total + path.total) % path.total;
      let k = 1;
      while (k < path.cum.length - 1 && path.cum[k] < s) k++;
      const t = (s - path.cum[k - 1]) / Math.max(1e-6, path.cum[k] - path.cum[k - 1]);
      tmp.position.lerpVectors(path.v[k - 1], path.v[k], t);
      tmp.scale.setScalar(visible ? 1 : 0);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={inst} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={7} layers={OVERLAY_LAYER}>
      <sphereGeometry args={[size, 12, 8]} />
      <meshBasicMaterial color={col} toneMapped={false} />
    </instancedMesh>
  );
};
