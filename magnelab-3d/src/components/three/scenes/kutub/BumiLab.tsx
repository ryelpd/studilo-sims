import React, { useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { BarMagnet } from '../../kit/BarMagnet';
import { Compass } from '../../kit/Compass';
import { Arrow3D } from '../../kit/Arrow3D';
import { OKABE } from '../../kit/colors';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { PbrMaterial, useEarthMap } from '../../textures';
import { DEG, PLACES, dipoleTilt, earthField, fmt, latLonToVec, magneticAxis, probe } from '../../../../science/kutub';
import { useUi } from '../../../../store/uiStore';
import { useKutub } from '../../../../store/kutubStore';
import { MergedLines } from './parts';

/* ============================================================================
 * 1C · Kemagnetan Bumi. A cutaway Earth (the northern quarter-wedge facing the
 * camera is removed to show crust, mantle, outer and inner core) with an
 * imaginary bar magnet inside, tilted ≈ 11° from the rotation axis: its S end
 * lies under the geographic North. Overlay: dipole field lines and the
 * magnetosphere deflecting a stream of solar-wind particles (Sun at −X).
 * A location pin drives the close-up instrument plinth on the right: compass
 * (deklinasi) and dip needle (inklinasi) in the local horizon frame.
 * ========================================================================== */

const R = 1.25;
const EC = new THREE.Vector3(-0.7, 2.5, 0);
const W0 = 30 * DEG; // removed wedge: β ∈ [30°, 120°] (β from +X toward +Z), northern half
const W1 = 120 * DEG;
const LAYERS = { crust: 0.975, mantle: 0.546, inner: 0.19 };
const PLINTH = new THREE.Vector3(3.75, 0, 1.6);
const PLINTH_TOP = 0.5;

/* ------------------------------------------------------------- shell --- */

function sphereFixedUv(phiStart: number, phiLength: number, thetaStart: number, thetaLength: number, ws: number, hs: number) {
  const g = new THREE.SphereGeometry(R, ws, hs, phiStart, phiLength, thetaStart, thetaLength);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = 1 - uv.getY(i);
    uv.setXY(i, (phiStart + u * phiLength) / (Math.PI * 2), 1 - (thetaStart + v * thetaLength) / Math.PI);
  }
  return g;
}

function useShell() {
  return useMemo(() => {
    // β = π − φ  →  wedge β ∈ [30°,120°] ⇔ φ ∈ [60°,150°]
    const north = sphereFixedUv(150 * DEG, 270 * DEG, 0, Math.PI / 2, 96, 32);
    const south = sphereFixedUv(0, Math.PI * 2, Math.PI / 2, Math.PI / 2, 128, 32);
    return mergeGeometries([north, south]);
  }, []);
}

/** Merge the three cut faces (two meridian quarter-discs + equatorial quarter-disc) for one layer. */
function useFaces() {
  return useMemo(() => {
    const layer = (r0: number, r1: number) => {
      const parts: THREE.BufferGeometry[] = [];
      const mk = (start: number) => (r0 <= 0 ? new THREE.CircleGeometry(r1 * R, 32, start, Math.PI / 2) : new THREE.RingGeometry(r0 * R, r1 * R, 32, 1, start, Math.PI / 2));
      for (const b of [W0, W1]) {
        const g = mk(0);
        g.applyMatrix4(new THREE.Matrix4().makeRotationY(-b));
        parts.push(g);
      }
      const eq = mk(-W1);
      eq.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
      parts.push(eq);
      return mergeGeometries(parts);
    };
    return {
      crust: layer(LAYERS.crust, 1),
      mantle: layer(LAYERS.mantle, LAYERS.crust),
      outer: layer(LAYERS.inner, LAYERS.mantle),
      inner: layer(0, LAYERS.inner),
    };
  }, []);
}

const atmoVert = /* glsl */ `
varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const atmoFrag = /* glsl */ `
varying vec3 vN; varying vec3 vV; uniform vec3 uColor; uniform float uPow; uniform float uStrength;
void main(){ float f = pow(1.0 - abs(dot(vN, vV)), uPow); gl_FragColor = vec4(uColor * f * uStrength, f * uStrength); }`;

function fresnelMat(color: string, pow: number, strength: number) {
  return new THREE.ShaderMaterial({
    vertexShader: atmoVert,
    fragmentShader: atmoFrag,
    uniforms: { uColor: { value: new THREE.Color(color) }, uPow: { value: pow }, uStrength: { value: strength } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/* ------------------------------------------------------- field lines --- */

/** Analytic dipole lines r = L·cos²λ in magnetic meridian planes (Earth frame, from south to north). */
function dipoleLines(): THREE.Vector3[][] {
  const axis = magneticAxis();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const out: THREE.Vector3[][] = [];
  for (const L of [1.45, 2.0, 2.7]) {
    const lam0 = Math.acos(Math.sqrt(1.02 / L));
    for (let k = 0; k < 6; k++) {
      const phi = (k / 6) * Math.PI * 2 + (L === 2.0 ? Math.PI / 6 : 0);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 64; i++) {
        const lam = -lam0 + (2 * lam0 * i) / 64;
        const r = L * Math.cos(lam) ** 2 * R;
        pts.push(new THREE.Vector3(r * Math.cos(lam) * Math.cos(phi), r * Math.sin(lam), r * Math.cos(lam) * Math.sin(phi)).applyQuaternion(q));
      }
      out.push(pts);
    }
  }
  return out;
}

/* ------------------------------------------------------ solar wind --- */

const NOSE = -2.75 * R; // magnetopause nose (toward the Sun, −X)
const RC = 2.36 * R;
const SolarWind: React.FC<{ count: number }> = ({ count }) => {
  const im = useRef<THREE.InstancedMesh>(null);
  const parts = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = Math.sqrt(((i * 0.618034) % 1) * 0.92 + 0.04) * 3.3 * R;
        return { r, phi: (i * 2.39996) % (Math.PI * 2), ph: (i * 0.37) % 1 };
      }),
    [count],
  );
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), p2: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), x: new THREE.Vector3(1, 0, 0) }), []);
  const t = useRef(0);
  const pos = (x: number, r0: number, phi: number, out: THREE.Vector3) => {
    const mp = x > NOSE ? 2 * RC * (x - NOSE) : 0;
    const rho = Math.sqrt(r0 * r0 + mp) + (mp > 0 ? 0.06 : 0);
    return out.set(x, Math.sin(phi) * rho, Math.cos(phi) * rho);
  };
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05);
    const m = im.current;
    if (!m) return;
    const span = 8.2 * R;
    parts.forEach((pt, i) => {
      const x = -4.9 * R + ((pt.ph + t.current * 0.16) % 1) * span;
      pos(x, pt.r, pt.phi, tmp.p);
      pos(x + 0.05, pt.r, pt.phi, tmp.p2);
      tmp.q.setFromUnitVectors(tmp.x, tmp.p2.sub(tmp.p).normalize());
      const fade = Math.min(1, (x + 4.9 * R) / (1.2 * R), (3.3 * R - x) / (1.2 * R));
      tmp.s.setScalar(Math.max(0.001, fade));
      tmp.m.compose(tmp.p, tmp.q, tmp.s);
      m.setMatrixAt(i, tmp.m);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={im} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={7}>
      <capsuleGeometry args={[0.013, 0.09, 2, 6]} />
      <meshBasicMaterial color={new THREE.Color('#ffb020').multiplyScalar(1.6)} toneMapped={false} transparent opacity={0.9} />
    </instancedMesh>
  );
};

const Magnetopause: React.FC = () => {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 40; i++) {
      const rho = (i / 40) * 3.5 * R;
      pts.push(new THREE.Vector2(rho, NOSE + (rho * rho) / (2 * RC)));
    }
    return new THREE.LatheGeometry(pts, 64);
  }, []);
  const mat = useMemo(() => fresnelMat('#56B4E9', 2.2, 0.55), []);
  return <mesh geometry={geo} material={mat} rotation={[0, 0, -Math.PI / 2]} renderOrder={5} />;
};

/* ----------------------------------------------------- instruments --- */

let dipDial: THREE.CanvasTexture | null = null;
function dipDialTex() {
  if (dipDial) return dipDial;
  dipDial = canvasTexture(512, 512, (ctx, w) => {
    const c = w / 2;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(c, c, c, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const major = i % 9 === 0;
      const r0 = major ? c * 0.74 : i % 3 === 0 ? c * 0.83 : c * 0.88;
      ctx.lineWidth = major ? 5 : 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
      ctx.lineTo(c + Math.cos(a) * c * 0.95, c + Math.sin(a) * c * 0.95);
      ctx.stroke();
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 ${w * 0.07}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lab: Array<[string, number]> = [
      ['0°', 0],
      ['0°', Math.PI],
      ['90°', Math.PI / 2],
      ['90°', -Math.PI / 2],
      ['45°', Math.PI / 4],
      ['45°', (3 * Math.PI) / 4],
      ['45°', -Math.PI / 4],
      ['45°', (-3 * Math.PI) / 4],
    ];
    for (const [t, a] of lab) ctx.fillText(t, c + Math.cos(a) * c * 0.6, c + Math.sin(a) * c * 0.6);
    ctx.font = `800 ${w * 0.09}px ${FONT}`;
    ctx.fillStyle = '#b91c1c';
    ctx.fillText('U', c * 0.2, c * 0.78);
    ctx.fillStyle = '#334155';
    ctx.fillText('S', c * 1.8, c * 0.78);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(c * 0.12, c);
    ctx.lineTo(c * 1.88, c);
    ctx.stroke();
  });
  return dipDial;
}

let roseTex: THREE.CanvasTexture | null = null;
function rose() {
  if (roseTex) return roseTex;
  roseTex = canvasTexture(512, 512, (ctx, w) => {
    const c = w / 2;
    ctx.clearRect(0, 0, w, w);
    ctx.strokeStyle = 'rgba(15,23,42,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(c, c, c * 0.94, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(185,28,28,0.9)';
    ctx.beginPath();
    ctx.moveTo(c, c * 0.08);
    ctx.lineTo(c - c * 0.07, c * 0.3);
    ctx.lineTo(c + c * 0.07, c * 0.3);
    ctx.fill();
    ctx.font = `800 ${w * 0.07}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('U', c, c * 0.42);
    ctx.fillStyle = 'rgba(15,23,42,0.7)';
    ctx.fillText('S', c, c * 1.86);
    ctx.fillText('T', c * 1.86, c * 1.03);
    ctx.fillText('B', c * 0.14, c * 1.03);
  });
  return roseTex;
}

const DipNeedle: React.FC<{ inclination: number; declination: number } & ThreeElements['group']> = ({ inclination, declination, ...rest }) => {
  const needle = useRef<THREE.Group>(null);
  const st = useRef({ a: 0, w: 0 });
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    const target = -inclination * DEG;
    s.w += ((target - s.a) * 22 - s.w * 3.4) * dt;
    s.a += s.w * dt;
    if (needle.current) needle.current.rotation.x = s.a;
  });
  const H = 0.46;
  return (
    <group {...rest}>
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.22, 0.04, 40]} />
        <PbrMaterial tex="bakelite" roughness={0.5} />
      </mesh>
      <group rotation={[0, -declination * DEG, 0]}>
        <mesh position={[0, (H - 0.33) / 2 + 0.04, 0]} castShadow>
          <cylinderGeometry args={[0.018, 0.024, H - 0.33, 14]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
        </mesh>
        <group position={[0, H, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.32, 0.016, 12, 64]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.25} envMapIntensity={1.2} />
          </mesh>
          <mesh rotation={[0, -Math.PI / 2, 0]} position={[0.012, 0, 0]}>
            <circleGeometry args={[0.305, 64]} />
            <meshStandardMaterial map={dipDialTex()} roughness={0.55} side={THREE.DoubleSide} />
          </mesh>
          <group ref={needle} position={[-0.03, 0, 0]}>
            <mesh position={[0, 0, -0.13]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.022, 0.27, 4]} />
              <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.3} />
            </mesh>
            <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <coneGeometry args={[0.022, 0.27, 4]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.3} />
            </mesh>
          </group>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.01, 0, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.09, 12]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.2} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

/* ---------------------------------------------------------- the lab --- */

export const BumiLab: React.FC = () => {
  const lat = useKutub((s) => s.lat);
  const lon = useKutub((s) => s.lon);
  const placeId = useKutub((s) => s.place);
  const wind = useKutub((s) => s.wind);
  const overlay = useUi((s) => s.fieldLines);
  const xray = useUi((s) => s.xray);
  const quality = useUi((s) => s.quality);

  const baseMap = useEarthMap();
  const map = useMemo(() => {
    const t = baseMap.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  }, [baseMap]);
  const shell = useShell();
  const faces = useFaces();
  const atmo = useMemo(() => fresnelMat('#7cc4ff', 3, 0.9), []);
  const lines = useMemo(() => dipoleLines(), []);

  const pitchG = useRef<THREE.Group>(null);
  const yawG = useRef<THREE.Group>(null);
  // pin in front-left; northern pins further left so they stay outside the removed wedge
  const delta = lat > 2 ? 72 : 32;
  const yawTarget = (-lon - 90 - delta) * DEG;
  const pitchTarget = lat > 55 ? 0.42 : lat < -55 ? -0.72 : 0;
  const rot = useRef({ yaw: yawTarget, pitch: pitchTarget });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const k = 1 - Math.exp(-dt * 2.6);
    const r = rot.current;
    let dy = yawTarget - r.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    r.yaw += dy * k;
    r.pitch += (pitchTarget - r.pitch) * k;
    if (yawG.current) yawG.current.rotation.y = r.yaw;
    if (pitchG.current) pitchG.current.rotation.x = r.pitch;
    map.offset.x = -r.yaw / (Math.PI * 2);
  });

  const pr = probe(lat, lon);
  const pinPos = new THREE.Vector3(...latLonToVec(lat, lon, R));
  const pinQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), pinPos.clone().normalize());
  const B = earthField(pinPos.clone().divideScalar(R), new THREE.Vector3()).normalize();
  const axis = magneticAxis();
  const magQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), axis.clone().negate());
  const axisQ = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const place = PLACES.find((p) => p.id === placeId && Math.abs(p.lat - lat) < 0.01 && Math.abs(p.lon - lon) < 0.01);
  const shellOpacity = xray ? 0.22 : 1;
  const magLen = 1.05 * R;

  return (
    <group>
      <SceneCamera target={[1.0, 2.15, 0.2]} dir={[0.27, 0.3, 1]} fit={[11.2, 5.6]} minDistance={4} maxDistance={30} maxPolar={Math.PI * 0.62} />

      <group position={EC}>
        <group ref={pitchG}>
          {/* cutaway shell + cut faces */}
          <mesh geometry={shell} castShadow receiveShadow renderOrder={xray ? 3 : 0}>
            <meshStandardMaterial map={map} roughness={0.78} metalness={0} side={THREE.DoubleSide} transparent={xray} opacity={shellOpacity} depthWrite={!xray} />
          </mesh>
          <mesh geometry={faces.crust}>
            <PbrMaterial tex="concrete" color="#a08a6e" roughness={0.9} side={THREE.DoubleSide} transparent={xray} opacity={xray ? 0.3 : 1} depthWrite={!xray} />
          </mesh>
          <mesh geometry={faces.mantle}>
            <PbrMaterial tex="earth_mantle" roughness={0.85} side={THREE.DoubleSide} emissive="#7c2d12" emissiveIntensity={0.25} transparent={xray} opacity={xray ? 0.3 : 1} depthWrite={!xray} />
          </mesh>
          <mesh geometry={faces.outer}>
            <PbrMaterial tex="earth_core" roughness={0.6} side={THREE.DoubleSide} emissive="#f97316" emissiveIntensity={0.6} transparent={xray} opacity={xray ? 0.3 : 1} depthWrite={!xray} />
          </mesh>
          <mesh geometry={faces.inner}>
            <PbrMaterial tex="earth_core" roughness={0.4} side={THREE.DoubleSide} color="#fff3c4" emissive="#fde68a" emissiveIntensity={1.1} transparent={xray} opacity={xray ? 0.35 : 1} depthWrite={!xray} />
          </mesh>
          <mesh material={atmo} scale={1.045}>
            <sphereGeometry args={[R, 64, 32]} />
          </mesh>
          {/* layer labels on the meridian face at β = 30° */}
          {(
            [
              ['Kerak', 0.99, 66],
              ['Mantel', 0.77, 46],
              ['Inti luar (cair)', 0.38, 34],
              ['Inti dalam (padat)', 0.12, 20],
            ] as Array<[string, number, number]>
          ).map(([t, r, el]) => (
            <Label3D key={t} position={[Math.cos(W0) * Math.cos(el * DEG) * r * R, Math.sin(el * DEG) * r * R, Math.sin(W0) * Math.cos(el * DEG) * r * R]} title={t} side="right" small color="#7c2d12" />
          ))}

          <group ref={yawG}>
            {/* rotation axis */}
            <mesh>
              <cylinderGeometry args={[0.012, 0.012, R * 2.7, 8]} />
              <meshBasicMaterial color="#334155" toneMapped={false} />
            </mesh>
            {/* equator */}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[R * 1.003, 0.006, 6, 128]} />
              <meshBasicMaterial color="#f59e0b" toneMapped={false} />
            </mesh>
            {/* magnetic axis (dashed) */}
            <group quaternion={axisQ}>
              {Array.from({ length: 15 }, (_, i) => (
                <mesh key={i} position={[0, -1.35 * R + (i + 0.5) * ((2.7 * R) / 15), 0]}>
                  <cylinderGeometry args={[0.011, 0.011, ((2.7 * R) / 15) * 0.55, 6]} />
                  <meshBasicMaterial color="#7c3aed" toneMapped={false} />
                </mesh>
              ))}
            </group>
            {/* imaginary bar magnet: U toward geographic South, S toward geographic North */}
            <group quaternion={magQ}>
              <BarMagnet length={magLen} width={0.2 * R} height={0.2 * R} letters={false} />
              <group renderOrder={20}>
                {[1, -1].map((s) => (
                  <mesh key={s} position={[(s * magLen) / 4, 0, 0]} renderOrder={20}>
                    <boxGeometry args={[magLen / 2, 0.2 * R, 0.2 * R]} />
                    <meshBasicMaterial color={s > 0 ? '#e0303f' : '#2f5be0'} transparent opacity={xray ? 0.15 : 0.42} depthTest={false} depthWrite={false} toneMapped={false} />
                  </mesh>
                ))}
              </group>
            </group>
            <Label3D position={axis.clone().multiplyScalar(-magLen * 0.42).toArray() as [number, number, number]} title="U" side="left" small color={OKABE.N} />
            <Label3D position={axis.clone().multiplyScalar(magLen * 0.42).toArray() as [number, number, number]} title="S" side="left" small color={OKABE.S} />
            {/* poles */}
            <Label3D position={[0, 1.36 * R, 0]} title="Kutub Utara geografis" sub="dekat kutub S magnet Bumi" side="left" small color="#0f172a" />
            <Label3D position={[0, -1.36 * R, 0]} title="Kutub Selatan geografis" sub="dekat kutub U magnet Bumi" side="left" small color="#0f172a" />
            {pr.magLat < 80 && <Label3D position={axis.clone().multiplyScalar(1.36 * R).toArray() as [number, number, number]} title="Kutub S magnet" sub={`miring ≈ ${Math.round(dipoleTilt())}°`} side="right" small color="#7c3aed" />}

            {/* location pin */}
            <group position={pinPos} quaternion={pinQ}>
              <mesh position={[0, 0.09, 0]} castShadow>
                <cylinderGeometry args={[0.006, 0.006, 0.18, 8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.25} />
              </mesh>
              <mesh position={[0, 0.2, 0]} castShadow>
                <sphereGeometry args={[0.045, 20, 14]} />
                <meshPhysicalMaterial color="#e11d48" roughness={0.25} clearcoat={1} />
              </mesh>
              <Label3D position={[0, Math.abs(lat) > 55 ? 0.62 : 0.3, 0]} title={place ? place.name : 'Lokasi pilihan'} sub={`${fmt(Math.abs(lat), 1)}° ${lat >= 0 ? 'LU' : 'LS'}`} side={Math.abs(lat) > 55 ? 'right' : 'left'} small color="#be123c" />
            </group>

            {overlay && (
              <>
                <MergedLines lines={lines} radius={0.011} arrows={2} flow={0.08} />
                <Arrow3D from={pinPos.clone().multiplyScalar(1.01).toArray() as [number, number, number]} dir={[B.x, B.y, B.z]} length={0.5} color={OKABE.B} radius={0.016} />
              </>
            )}
          </group>
        </group>

        {overlay && wind && (
          <group>
            <Magnetopause />
            <SolarWind count={quality === 'high' ? 280 : 130} />
            <Label3D position={[-3.3 * R, -1.45 * R, 0]} title="Angin matahari →" sub="partikel bermuatan dari arah Matahari" side="center" small color="#b45309" />
            <Label3D position={[NOSE + 0.2, 1.25 * R, 0.6]} title="Magnetosfer" sub="membelokkan angin matahari" side="center" small color="#0072B2" />
          </group>
        )}
      </group>

      {/* close-up instruments at the pin */}
      <group position={PLINTH} scale={1.45}>
        <mesh position={[0, PLINTH_TOP / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.82, 0.86, PLINTH_TOP, 64]} />
          <PbrMaterial tex="wood_base" repeat={[3, 0.5]} roughness={0.5} clearcoat={0.4} clearcoatRoughness={0.35} />
        </mesh>
        <mesh position={[0, PLINTH_TOP - 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.82, 0.018, 10, 80]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
        </mesh>
        <group position={[0, PLINTH_TOP, 0]} rotation={[0, Math.PI / 2 - 0.3, 0]}>
          <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.8, 64]} />
            <meshStandardMaterial map={rose()} transparent roughness={0.6} depthWrite={false} />
          </mesh>
          <Compass position={[0.32, 0, 0.22]} radius={0.27} heading={Math.PI / 2 - pr.declination * DEG} />
          <DipNeedle position={[-0.25, 0, -0.22]} inclination={pr.inclination} declination={pr.declination} />
        </group>
        <Label3D position={[0, PLINTH_TOP + 0.95, 0]} title={`Di lokasi pin: ${place ? place.name : 'lokasi pilihan'}`} sub={`deklinasi ${fmt(pr.declination)}° · inklinasi ${fmt(pr.inclination)}°`} side="center" color="#be123c" />
      </group>
    </group>
  );
};
