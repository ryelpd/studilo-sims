import React, { useMemo } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three-stdlib';
import { Label3D } from '../Label3D';
import { OKABE } from './colors';

/* ============================================================================
 * Semi-transparent 3D right hand (PRD §2, §4 "Kaidah Tangan Kanan 3D").
 *
 * A jointed hand built procedurally — rounded palm with thenar / hypothenar
 * pads, knuckles, four fingers with three phalanges each, a two-joint thumb,
 * nails and a wrist — merged into ONE geometry and drawn as a frosted "ghost"
 * skin (depth pre-pass, so only the front surface shows: no doubled overlaps;
 * fresnel rim so the silhouette reads on bright PBR metal).
 *
 * mode 'grip'  (kaidah genggaman): the conductor runs along the local +Y axis
 *              through the origin; thumb = current I along +Y (straight
 *              wire) — fingers curl counter-clockwise seen from +Y = B.
 *              With gripMeaning 'coil' the roles swap (solenoid / loop):
 *              curled fingers = current, thumb = B / kutub U.
 * mode 'flat'  (telapak terbuka, gaya Lorentz F = B·I·L): fingers = B,
 *              thumb = I, the palm pushes = F = I × B. Origin = palm centre.
 * Orient with `thumb` / `fingers` world vectors; the hand builds its basis
 * (local X = fingers, Y = thumb, Z = fingers × thumb = back of the hand).
 * ========================================================================== */

export interface RightHandProps {
  mode: 'grip' | 'flat';
  /** world direction of the thumb */
  thumb: [number, number, number];
  /** world direction of straight fingers (flat) or of the first curl tangent (grip) */
  fingers: [number, number, number];
  scale?: number;
  opacity?: number;
  /** draw labelled arrows for the rule */
  arrows?: boolean;
  /** screen-space captions next to the rule arrows */
  labels?: boolean;
  /** grip: 'wire' → thumb = I, fingers = B (default); 'coil' → fingers = I, thumb = B (kutub U) */
  gripMeaning?: 'wire' | 'coil';
}

type V = THREE.Vector3;
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const AX_Z = V3(0, 0, 1);

/* ------------------------------------------------------------ geometry --- */

function tint(g: THREE.BufferGeometry, t: [number, number, number]) {
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set(t, i * 3);
  g.setAttribute('aTint', new THREE.BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
}

/** basis whose Y = dir and Z ≈ `up` (for flattened / oriented primitives) */
function basisY(dir: V, up: V = AX_Z) {
  const y = dir.clone().normalize();
  let z = up.clone().addScaledVector(y, -up.dot(y));
  if (z.lengthSq() < 1e-6) z = V3(1, 0, 0).addScaledVector(y, -y.x);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z);
}

const SKIN: [number, number, number] = [1, 1, 1];
const NAIL: [number, number, number] = [1.14, 1.02, 1.0];
const CREASE: [number, number, number] = [0.93, 0.88, 0.86];

/** capsule from a to b (radius r), optionally flattened along `up` */
function capsule(a: V, b: V, r: number, flat = 1, up: V = AX_Z, t = SKIN) {
  const d = b.clone().sub(a);
  const g = new THREE.CapsuleGeometry(r, Math.max(1e-4, d.length()), 6, 14);
  g.scale(1, 1, flat);
  g.applyMatrix4(basisY(d, up));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return tint(g, t);
}

function ellipsoid(c: V, s: [number, number, number], dir: V = V3(0, 1, 0), up: V = AX_Z, t = SKIN) {
  const g = new THREE.SphereGeometry(1, 20, 14);
  g.scale(s[0], s[1], s[2]);
  g.applyMatrix4(basisY(dir, up));
  g.translate(c.x, c.y, c.z);
  return tint(g, t);
}

interface FingerSpec {
  /** knuckle (MCP) y position and x position in the flat pose */
  y: number;
  x: number;
  len: [number, number, number];
  r: number;
  /** spread in the palm plane (rad, + toward the thumb) */
  spread: number;
}

const FINGERS: FingerSpec[] = [
  { y: 0.148, x: 0.15, len: [0.2, 0.125, 0.09], r: 0.043, spread: 0.07 }, // telunjuk
  { y: 0.05, x: 0.165, len: [0.22, 0.14, 0.098], r: 0.045, spread: 0.0 }, // tengah
  { y: -0.048, x: 0.152, len: [0.205, 0.13, 0.092], r: 0.042, spread: -0.06 }, // manis
  { y: -0.14, x: 0.115, len: [0.16, 0.1, 0.082], r: 0.037, spread: -0.14 }, // kelingking
];

/** Fist radius: distance from the gripped conductor's axis to the finger centre lines. */
const GRIP_R = 0.15;
const GRIP_X = 0.15;

function buildHand(mode: 'grip' | 'flat') {
  const parts: THREE.BufferGeometry[] = [];
  const grip = mode === 'grip';

  // palm — rounded slab, tapered toward the wrist, slightly cupped
  const palm = new RoundedBoxGeometry(0.42, 0.4, 0.13, 4, 0.06) as THREE.BufferGeometry;
  const pp = palm.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i);
    const y = pp.getY(i);
    const t = (x + 0.21) / 0.42;
    pp.setY(i, y * (0.8 + 0.2 * Math.sqrt(Math.max(0, t))));
    pp.setZ(i, pp.getZ(i) * (0.86 + 0.14 * t) + 0.018 * (y / 0.2) * (y / 0.2) - 0.01);
  }
  palm.computeVertexNormals();
  palm.translate(-0.055, 0.004, 0);
  parts.push(tint(palm, SKIN));

  // fleshy pads on the palm side
  parts.push(ellipsoid(V3(-0.15, 0.115, -0.035), [0.085, 0.13, 0.055], V3(0.5, 1, 0), AX_Z)); // thenar
  parts.push(ellipsoid(V3(-0.15, -0.12, -0.03), [0.07, 0.12, 0.05], V3(1, 0.15, 0), AX_Z)); // hypothenar
  // wrist + forearm stub (flattened)
  parts.push(capsule(V3(-0.24, 0.0, 0.0), V3(-0.66, -0.01, 0.015), 0.118, 0.72));
  parts.push(ellipsoid(V3(-0.25, 0.0, 0.0), [0.14, 0.17, 0.085], V3(0, 1, 0), AX_Z, CREASE));

  // fingers
  FINGERS.forEach((f) => {
    const base = grip ? V3(GRIP_X, f.y * 0.92, -0.012) : V3(f.x, f.y, -0.008);
    const pts: V[] = [base];
    const radii = [f.r, f.r * 0.93, f.r * 0.86];
    let dirs: V[] = [];
    if (grip) {
      // march along a circle around the conductor axis (CCW seen from +Y)
      const cz = base.z - GRIP_R;
      let a = -Math.PI / 2;
      f.len.forEach((L) => {
        a += 2 * Math.asin(Math.min(1, L / (2 * GRIP_R)));
        pts.push(V3(base.x + GRIP_R * Math.cos(a), base.y, cz - GRIP_R * Math.sin(a)));
      });
      dirs = pts.slice(1).map((p, i) => p.clone().sub(pts[i]).normalize());
    } else {
      let d = V3(Math.cos(f.spread), Math.sin(f.spread), 0);
      const k = new THREE.Vector3().crossVectors(AX_Z, d).normalize(); // flexion axis
      const flex = [0.07, 0.1, 0.07];
      f.len.forEach((L, i) => {
        d = d.clone().applyAxisAngle(k, flex[i]);
        dirs.push(d);
        pts.push(pts[i].clone().addScaledVector(d, L));
      });
    }
    const flexAxis = grip ? V3(0, 1, 0) : new THREE.Vector3().crossVectors(AX_Z, dirs[0]).normalize();
    f.len.forEach((_, i) => {
      const back = new THREE.Vector3().crossVectors(dirs[i], flexAxis).normalize();
      parts.push(capsule(pts[i], pts[i + 1], radii[i], 0.86, back));
    });
    // knuckle bump on the back of the hand
    parts.push(ellipsoid(base.clone().add(V3(-0.02, 0, 0.022)), [f.r * 1.05, f.r * 1.1, f.r * 0.9], V3(0, 1, 0), AX_Z, CREASE));
    // nail on the distal phalanx
    const d3 = dirs[2];
    const back3 = new THREE.Vector3().crossVectors(d3, flexAxis).normalize();
    const nailC = pts[3].clone().addScaledVector(d3, -f.len[2] * 0.38).addScaledVector(back3, radii[2] * 0.62);
    parts.push(ellipsoid(nailC, [radii[2] * 0.78, f.len[2] * 0.42, radii[2] * 0.3], d3, back3, NAIL));
  });

  // thumb: metacarpal from the thenar, then proximal + distal phalanx
  const cmc = V3(-0.17, 0.11, -0.02);
  const mcp = grip ? V3(-0.03, 0.235, -0.07) : V3(-0.05, 0.245, -0.03);
  const tdir = grip ? V3(0.16, 1, -0.12).normalize() : V3(0.3, 1, -0.04).normalize();
  const ip = mcp.clone().addScaledVector(tdir, 0.15);
  const tdir2 = grip ? V3(0.12, 1, -0.16).normalize() : V3(0.36, 1, -0.02).normalize();
  const tip = ip.clone().addScaledVector(tdir2, 0.12);
  const thumbBack = grip ? V3(1, 0, 0.6).normalize() : V3(-0.15, 0, 1).normalize();
  parts.push(capsule(cmc, mcp, 0.062, 0.85, thumbBack));
  parts.push(capsule(mcp, ip, 0.052, 0.86, thumbBack));
  parts.push(capsule(ip, tip, 0.047, 0.84, thumbBack));
  parts.push(ellipsoid(tip.clone().addScaledVector(tdir2, -0.045).addScaledVector(thumbBack, 0.03), [0.036, 0.05, 0.013], tdir2, thumbBack, NAIL));

  const g = mergeGeometries(parts, false)!;
  parts.forEach((p) => p.dispose());
  // grip: put the gripped conductor's axis through the origin; flat: palm centre at the origin
  if (grip) g.translate(-GRIP_X, 0, 0.012 + GRIP_R);
  else g.translate(0.06, -0.01, 0);
  return { geom: g, thumbTip: tip };
}

/* ------------------------------------------------------------ material --- */

const skinVert = /* glsl */ `
attribute vec3 aTint;
varying vec3 vN;
varying vec3 vV;
varying vec3 vT;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = normalize(-mv.xyz);
  vT = aTint;
  gl_Position = projectionMatrix * mv;
}`;

const skinFrag = /* glsl */ `
uniform vec3 uSkin;
uniform float uOpacity;
varying vec3 vN;
varying vec3 vV;
varying vec3 vT;
void main() {
  vec3 n = normalize(vN);
  vec3 v = normalize(vV);
  float ndv = clamp(dot(n, v), 0.0, 1.0);
  float fr = pow(1.0 - ndv, 2.4);
  vec3 L1 = normalize(vec3(0.35, 0.85, 0.55));
  vec3 L2 = normalize(vec3(-0.7, 0.15, 0.6));
  float wrap = clamp((dot(n, L1) + 0.55) / 1.55, 0.0, 1.0);
  float fill = max(dot(n, L2), 0.0);
  vec3 h = normalize(L1 + v);
  float spec = pow(max(dot(n, h), 0.0), 36.0) * 0.22;
  vec3 base = uSkin * vT;
  vec3 sss = vec3(0.85, 0.3, 0.22) * (1.0 - wrap) * 0.16;
  vec3 col = base * (0.34 + 0.6 * wrap + 0.14 * fill) + sss + spec;
  // darker warm silhouette so the ghost hand reads on the bright studio and on glossy metal
  col = mix(col, vec3(0.42, 0.2, 0.13), smoothstep(0.05, 0.9, fr) * 0.75);
  float a = uOpacity * (0.9 + 1.15 * fr);
  gl_FragColor = vec4(col, clamp(a, 0.0, 0.95));
  #include <colorspace_fragment>
}`;

/* -------------------------------------------------------------- arrows --- */

const ARROW_MAT = new Map<string, THREE.MeshBasicMaterial>();
function arrowMat(color: string, opacity: number) {
  const k = `${color}:${opacity}`;
  let m = ARROW_MAT.get(k);
  if (!m) ARROW_MAT.set(k, (m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false })));
  return m;
}

/** straight arrow geometry along +Y from 0 to `len` */
function straightArrow(len: number, r: number) {
  const head = Math.min(len * 0.4, r * 7);
  const shaft = new THREE.CylinderGeometry(r, r, len - head, 12);
  shaft.translate(0, (len - head) / 2, 0);
  const cone = new THREE.ConeGeometry(r * 2.6, head, 18);
  cone.translate(0, len - head / 2, 0);
  const g = mergeGeometries([shaft.toNonIndexed(), cone.toNonIndexed()])!;
  shaft.dispose();
  cone.dispose();
  return g;
}

/** arc arrow around +Y (radius R, from angle a0 to a1, CCW seen from +Y), at height y */
function arcArrow(R: number, a0: number, a1: number, y: number, r: number) {
  const P = (a: number) => V3(R * Math.cos(a), y, -R * Math.sin(a));
  const headAng = (r * 7) / R;
  const pts = Array.from({ length: 33 }, (_, i) => P(a0 + ((a1 - headAng - a0) * i) / 32));
  const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 8, false);
  const cone = new THREE.ConeGeometry(r * 2.6, r * 7, 16);
  const end = P(a1 - headAng / 2);
  const tan = V3(-Math.sin(a1), 0, -Math.cos(a1));
  cone.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), tan)));
  cone.translate(end.x, end.y, end.z);
  const g = mergeGeometries([tube.toNonIndexed(), cone.toNonIndexed()])!;
  tube.dispose();
  cone.dispose();
  return g;
}

interface RuleArrow {
  geom: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  color: string;
  pos: V;
  quat: THREE.Quaternion;
}

function makeStraight(from: V, dir: V, len: number, color: string, r = 0.02): RuleArrow {
  return { geom: straightArrow(len, r), rim: straightArrow(len + r * 0.6, r * 1.5), color, pos: from, quat: new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize()) };
}

/* ----------------------------------------------------------- component --- */

export const RightHand: React.FC<RightHandProps & Omit<ThreeElements['group'], 'scale'>> = ({ mode, thumb, fingers, scale = 1, opacity = 0.5, arrows = true, labels = false, gripMeaning = 'wire', ...rest }) => {
  const basis = useMemo(() => {
    const t = new THREE.Vector3(...thumb).normalize();
    const f = new THREE.Vector3(...fingers);
    f.addScaledVector(t, -f.dot(t));
    if (f.lengthSq() < 1e-8) f.set(1, 0, 0).addScaledVector(t, -t.x);
    f.normalize();
    const p = new THREE.Vector3().crossVectors(f, t); // back of the hand
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, t, p));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thumb[0], thumb[1], thumb[2], fingers[0], fingers[1], fingers[2]]);

  const hand = useMemo(() => buildHand(mode), [mode]);
  const materials = useMemo(
    () => ({
      pre: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true }),
      skin: new THREE.ShaderMaterial({
        vertexShader: skinVert,
        fragmentShader: skinFrag,
        uniforms: { uSkin: { value: new THREE.Color('#eaa983') }, uOpacity: { value: opacity } },
        transparent: true,
        depthWrite: false,
        depthFunc: THREE.LessEqualDepth,
      }),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  materials.skin.uniforms.uOpacity.value = opacity;

  const coil = gripMeaning === 'coil';
  // keep the rule arrows' world thickness steady whatever the hand scale
  const ar = 0.02 * Math.min(1.15, 0.8 / Math.max(0.2, scale));
  const rule = useMemo<RuleArrow[]>(() => {
    if (!arrows) return [];
    if (mode === 'flat')
      return [
        makeStraight(V3(0.02, -0.03, 0.11), V3(1, 0, 0), 0.72, OKABE.B, ar),
        makeStraight(V3(-0.06, 0.28, 0.08), V3(0, 1, 0), 0.52, OKABE.I, ar),
        makeStraight(V3(0, 0, -0.08), V3(0, 0, -1), 0.6, OKABE.F, ar * 1.2),
      ];
    const along = makeStraight(V3(0, -0.5, 0), V3(0, 1, 0), 1.25, coil ? OKABE.B : OKABE.I, ar * 1.1);
    const R = 0.34;
    const arc = arcArrow(R, -Math.PI / 2 + 0.25, Math.PI + 0.75, -0.02, ar);
    const arcRim = arcArrow(R, -Math.PI / 2 + 0.22, Math.PI + 0.78, -0.02, ar * 1.5);
    return [along, { geom: arc, rim: arcRim, color: coil ? OKABE.I : OKABE.B, pos: V3(0, 0, 0), quat: new THREE.Quaternion() }];
  }, [arrows, mode, coil, ar]);

  return (
    <group {...rest} scale={scale}>
      <group quaternion={basis}>
        <group renderOrder={25}>
          <mesh geometry={hand.geom} material={materials.pre} renderOrder={0} />
          <mesh geometry={hand.geom} material={materials.skin} renderOrder={1} />
        </group>
        <group renderOrder={30}>
          {rule.map((a, i) => (
            <React.Fragment key={i}>
              <mesh geometry={a.rim} material={arrowMat('#0b1220', 0.8)} position={a.pos} quaternion={a.quat} renderOrder={0} />
              <mesh geometry={a.geom} material={arrowMat(a.color, 1)} position={a.pos} quaternion={a.quat} renderOrder={1} />
            </React.Fragment>
          ))}
        </group>
        {labels && arrows && mode === 'flat' && (
          <>
            <Label3D position={[0.78, -0.03, 0.11]} title="B" sub="4 jari" color={OKABE.B} small />
            <Label3D position={[-0.06, 0.84, 0.08]} title="I" sub="ibu jari" color={OKABE.I} small />
            <Label3D position={[0, 0, -0.72]} title="F" sub="dorongan telapak" color={OKABE.F} small />
          </>
        )}
        {labels && arrows && mode === 'grip' && (
          <>
            <Label3D position={[0, 0.8, 0]} title={coil ? 'B · kutub U' : 'I'} sub="ibu jari" color={coil ? OKABE.B : OKABE.I} small />
            <Label3D position={[-0.36, -0.02, -0.12]} title={coil ? 'I' : 'B'} sub="lipatan jari" color={coil ? OKABE.I : OKABE.B} side="left" small />
          </>
        )}
      </group>
    </group>
  );
};
