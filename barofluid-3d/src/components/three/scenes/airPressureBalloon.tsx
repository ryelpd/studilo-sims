import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { BALLOON, fmt, G, hotAirBalloon } from '../../../physics/fluidEngine';
import { useBaro } from '../../../store/baroStore';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { BrassMaterial, Glass, GLASS_RENDER_ORDER, Rod, SteelMaterial } from '../labGlassware';
import { getGranularMaps } from '../pbr/textures';
import {
  Arrow3D,
  canvasTexture,
  ChromeMaterial,
  fmtSigned,
  heightToNormalCanvas,
  SphereParticles,
  useDisposable,
  V3,
} from './airPressureKit';

/* ============================================================================
 * Tethered hot-air balloon: rises when hotAirBalloon(T).netN > 0, settles
 * otherwise. Cutaway envelope shows the sparser hot air inside; a glass globe
 * holds an equal volume of outside air for comparison.
 * ========================================================================== */

const T = TABLE_TOP_Y;
const BX = -2.0;
const GR = T + 0.2;
const MAX_LIFT = 1.1;
const BSCALE = 1.15;
const ENV_C: V3 = [0, 2.72, 0];
const ENV_R = 0.8;
const N_OUT = 90;
const GLOBE: V3 = [2.4, T + 2.35, 0.2];
const STAKE: V3 = [BX + 1.45, GR, 0.75];
const CORNER: V3 = [0.27, 0.06, 0.27];
const ROPE_SEGS = 22;
const ROPE_LEN = Math.hypot(BX + CORNER[0] * BSCALE - STAKE[0], MAX_LIFT + CORNER[1] * BSCALE, CORNER[2] * BSCALE - STAKE[2]);
const PHI_START = 0.52 + 0.78;
const PHI_LEN = Math.PI * 2 - 1.56;
const GORES = 16;

const ENVELOPE_PROFILE: [number, number][] = [
  [0.28, 1.08],
  [0.3, 1.2],
  [0.48, 1.45],
  [0.74, 1.85],
  [0.98, 2.3],
  [1.1, 2.72],
  [1.1, 3.0],
  [1.0, 3.28],
  [0.78, 3.5],
  [0.42, 3.64],
  [0.001, 3.68],
];

function envelopeTexture() {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const colors = ['#c8352e', '#f2b134'];
    const goreW = (Math.PI * 2) / GORES;
    for (let px = 0; px < w; px++) {
      const phi = PHI_START + (px / w) * PHI_LEN;
      const gore = Math.floor(phi / goreW);
      ctx.fillStyle = colors[gore % 2];
      ctx.fillRect(px, 0, 1, h);
      const frac = phi / goreW - gore;
      if (frac < 0.012 || frac > 0.988) {
        ctx.fillStyle = 'rgba(40,20,10,0.55)';
        ctx.fillRect(px, 0, 1, h);
      }
    }
    // v = 0 at the mouth (canvas bottom), 1 at the crown (canvas top)
    const band = (v0: number, v1: number, c: string) => {
      ctx.fillStyle = c;
      ctx.fillRect(0, h * (1 - v1), w, h * (v1 - v0));
    };
    band(0.52, 0.6, '#1f3f7a');
    band(0.6, 0.615, '#f3efe6');
    band(0.505, 0.52, '#f3efe6');
    band(0, 0.12, '#2b2b2e');
    band(0.94, 1, '#8a1f1a');
    ctx.fillStyle = 'rgba(30,20,10,0.35)';
    for (let k = 1; k < 10; k++) ctx.fillRect(0, h * (1 - k / 10), w, 2);
  });
}

function wickerTextures() {
  const S = 256;
  const height = new Float32Array(S * S);
  const cell = 16;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const fx = (x % cell) / cell;
      const fy = (y % cell) / cell;
      const horiz = (cx + cy) % 2 === 0;
      const v = horiz ? Math.sin(fy * Math.PI) * (0.7 + 0.3 * Math.sin(fx * Math.PI)) : Math.sin(fx * Math.PI) * (0.7 + 0.3 * Math.sin(fy * Math.PI));
      height[y * S + x] = v;
    }
  }
  const color = canvasTexture(S, S, (ctx) => {
    const img = ctx.createImageData(S, S);
    for (let i = 0; i < S * S; i++) {
      const v = height[i];
      img.data[i * 4] = 110 + v * 95;
      img.data[i * 4 + 1] = 78 + v * 70;
      img.data[i * 4 + 2] = 40 + v * 38;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, { wrap: true });
  color.repeat.set(2, 2);
  const normal = new THREE.CanvasTexture(heightToNormalCanvas(height, S, S, 2.5));
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(2, 2);
  normal.colorSpace = THREE.NoColorSpace;
  return { color, normal, dispose: () => (color.dispose(), normal.dispose()) };
}

const FLAME_PROFILE = [
  [0, 0],
  [0.05, 0.04],
  [0.08, 0.15],
  [0.075, 0.32],
  [0.05, 0.5],
  [0.018, 0.66],
  [0, 0.7],
].map(([r, y]) => new THREE.Vector2(r, y));

const Balloon: React.FC<{ heat: number; nIn: number; vIn: number; children?: React.ReactNode }> = ({ heat, nIn, vIn, children }) => {
  const envGeo = useDisposable(() => {
    const spline = new THREE.SplineCurve(ENVELOPE_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)));
    return new THREE.LatheGeometry(spline.getPoints(56), 72, PHI_START, PHI_LEN);
  }, []);
  const envTex = useDisposable(() => envelopeTexture(), []);
  const wicker = useDisposable(() => wickerTextures(), []);
  const flameGeo = useDisposable(() => new THREE.LatheGeometry(FLAME_PROFILE, 24), []);
  const outer = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.PointLight>(null);
  const heatRef = useRef(heat);
  heatRef.current = heat;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const h = heatRef.current;
    const blast = 0.75 + 0.25 * Math.max(0, Math.sin(t * 1.3)) ** 0.5;
    const f = h * blast * (1 + Math.sin(t * 23) * 0.06 + Math.sin(t * 37) * 0.05);
    const s = Math.max(0.001, f);
    outer.current?.scale.set(s * (1 + Math.sin(t * 17) * 0.05), s * 1.2, s * (1 + Math.cos(t * 19) * 0.05));
    inner.current?.scale.set(s * 0.55, s * 0.6, s * 0.55);
    if (outer.current) outer.current.visible = f > 0.02;
    if (inner.current) inner.current.visible = f > 0.02;
    if (glow.current) glow.current.intensity = f * 6;
  });

  const cornerPts: V3[] = [
    [0.27, 0.46, 0.27],
    [-0.27, 0.46, 0.27],
    [-0.27, 0.46, -0.27],
    [0.27, 0.46, -0.27],
  ];

  return (
    <group>
      {/* Envelope (cutaway) */}
      <mesh geometry={envGeo} castShadow receiveShadow>
        <meshPhysicalMaterial map={envTex} roughness={0.62} sheen={1} sheenColor="#ffffff" sheenRoughness={0.45} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.29, 0.018, 8, 40]} />
        <SteelMaterial roughness={0.3} />
      </mesh>
      <pointLight ref={glow} position={[0, 2.3, 0]} color="#ffae5c" intensity={0} distance={3.2} decay={1.6} />
      {/* Hot air inside */}
      <group position={ENV_C}>
        <SphereParticles max={N_OUT} active={nIn} radius={ENV_R} speed={vIn} color="#f97316" seed={21} />
      </group>
      {/* Load cables */}
      {cornerPts.map((c, i) => {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        return (
          <Rod key={i} a={c} b={[Math.cos(a) * 0.28, 1.08, Math.sin(a) * 0.28]} radius={0.006} radialSegments={6}>
            <SteelMaterial roughness={0.3} />
          </Rod>
        );
      })}
      {/* Burner frame, coils, flame */}
      {cornerPts.map((c, i) => (
        <Rod key={`f${i}`} a={c} b={[Math.sign(c[0]) * 0.12, 0.86, Math.sign(c[2]) * 0.12]} radius={0.014} radialSegments={8}>
          <ChromeMaterial roughness={0.25} />
        </Rod>
      ))}
      {[0.86, 0.9, 0.94].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.11, 0.016, 8, 28]} />
          <SteelMaterial roughness={0.35} color="#b8bec5" />
        </mesh>
      ))}
      <mesh position={[0, 0.92, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.07, 0.14, 18]} />
        <BrassMaterial />
      </mesh>
      <group position={[0, 1.0, 0]}>
        <mesh ref={inner} geometry={flameGeo} renderOrder={6}>
          <meshBasicMaterial color={[0.6, 1.0, 3.2]} transparent opacity={0.8} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={outer} geometry={flameGeo} renderOrder={6}>
          <meshBasicMaterial color={[3.2, 1.5, 0.4]} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      {/* Wicker basket with leather rim and skids */}
      <RoundedBox args={[0.58, 0.46, 0.58]} radius={0.045} smoothness={3} position={[0, 0.23, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={wicker.color} normalMap={wicker.normal} roughness={0.85} />
      </RoundedBox>
      {[0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2].map((a) => (
        <mesh key={a} position={[Math.sin(a) * 0.29, 0.47, Math.cos(a) * 0.29]} rotation={[0, a + Math.PI / 2, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 0.62, 12]} />
          <meshPhysicalMaterial color="#5a3420" roughness={0.55} clearcoat={0.4} />
        </mesh>
      ))}
      {[-0.18, 0.18].map((x) => (
        <mesh key={x} position={[x, 0.015, 0]} castShadow>
          <boxGeometry args={[0.06, 0.03, 0.62]} />
          <meshStandardMaterial color="#7a5636" roughness={0.75} />
        </mesh>
      ))}
      {children}
    </group>
  );
};

/** Tether rope drawn as instanced segments along a sagging curve. */
const Tether: React.FC<{ endRef: React.MutableRefObject<THREE.Vector3> }> = ({ endRef }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposable(() => new THREE.CylinderGeometry(0.012, 0.012, 1, 6), []);
  const mat = useDisposable(() => new THREE.MeshStandardMaterial({ color: '#d8c7a0', roughness: 0.85 }), []);
  const a = useMemo(() => new THREE.Vector3(...STAKE), []);
  const pts = useMemo(() => Array.from({ length: ROPE_SEGS + 1 }, () => new THREE.Vector3()), []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const d = useMemo(() => new THREE.Vector3(), []);
  const mid = useMemo(() => new THREE.Vector3(), []);
  const sc = useMemo(() => new THREE.Vector3(), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  useFrame(() => {
    const im = mesh.current;
    if (!im) return;
    const b = endRef.current;
    const dist = a.distanceTo(b);
    const sag = Math.sqrt(Math.max(0, ROPE_LEN * ROPE_LEN - dist * dist)) * 0.5;
    for (let i = 0; i <= ROPE_SEGS; i++) {
      const t = i / ROPE_SEGS;
      pts[i].lerpVectors(a, b, t);
      pts[i].y -= sag * 4 * t * (1 - t);
      pts[i].y = Math.max(GR + 0.012, pts[i].y);
    }
    for (let i = 0; i < ROPE_SEGS; i++) {
      d.subVectors(pts[i + 1], pts[i]);
      const len = d.length();
      mid.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5);
      q.setFromUnitVectors(up, d.normalize());
      sc.set(1, len + 0.004, 1);
      m4.compose(mid, q, sc);
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={mesh} args={[geo, mat, ROPE_SEGS]} frustumCulled={false} castShadow />;
};

export const BalloonView: React.FC = () => {
  const tempC = useBaro((s) => s.balloonTempC);
  const showVectors = useBaro((s) => s.showVectors);
  const b = hotAirBalloon(tempC, 0);
  const weightN = BALLOON.massKg * G;
  const nIn = Math.round((N_OUT * b.rhoIn) / b.rhoOut);
  const vOut = 0.9;
  const vIn = vOut * Math.sqrt((tempC + 273.15) / 288.15);
  const heat = Math.min(1, Math.max(0, (tempC - 35) / 85));

  const groupRef = useRef<THREE.Group>(null);
  const sim = useRef({ y: b.netN > 0 ? MAX_LIFT : 0, v: 0 });
  const netRef = useRef(b.netN);
  netRef.current = b.netN;
  const ropeEnd = useRef(new THREE.Vector3(BX + CORNER[0] * BSCALE, GR + CORNER[1] * BSCALE, CORNER[2] * BSCALE));

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = sim.current;
    const acc = netRef.current / 2600 - 1.8 * s.v;
    s.v += acc * dt;
    s.y += s.v * dt;
    if (s.y <= 0) {
      s.y = 0;
      if (s.v < 0) s.v = 0;
    }
    if (s.y >= MAX_LIFT) {
      s.y = MAX_LIFT;
      if (s.v > 0) s.v = 0;
    }
    const t = clock.getElapsedTime();
    const air = Math.min(1, s.y / 0.2);
    const g = groupRef.current;
    if (g) {
      g.position.y = GR + s.y + Math.sin(t * 0.9) * 0.02 * air;
      g.rotation.z = Math.sin(t * 0.7) * 0.02 * air;
      g.rotation.x = Math.sin(t * 0.55 + 1) * 0.015 * air;
    }
    ropeEnd.current.set(BX + CORNER[0] * BSCALE, GR + s.y + CORNER[1] * BSCALE, CORNER[2] * BSCALE);
  });

  const grass = useMemo(() => getGranularMaps('#5d8a3a', 0.45, [4, 4]), []);
  const soil = useMemo(() => getGranularMaps('#6b4b32', 0.35, [6, 1]), []);
  const k = 1 / 8000; // arrow length per newton

  return (
    <group>
      {/* Field plinth */}
      <mesh position={[BX, T + 0.1, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[2.25, 2.3, 0.2, 72]} />
        <meshStandardMaterial attach="material-0" map={soil.map} normalMap={soil.normalMap} roughness={0.95} />
        <meshStandardMaterial attach="material-1" map={grass.map} normalMap={grass.normalMap} roughness={0.92} />
        <meshStandardMaterial attach="material-2" color="#4a3524" roughness={0.95} />
      </mesh>
      {/* Tether stake */}
      <mesh position={[STAKE[0], GR + 0.08, STAKE[2]]} castShadow>
        <cylinderGeometry args={[0.025, 0.018, 0.2, 10]} />
        <SteelMaterial roughness={0.4} color="#9aa1a8" />
      </mesh>
      <mesh position={[STAKE[0], GR + 0.18, STAKE[2]]} rotation={[0, 0.6, 0]}>
        <torusGeometry args={[0.04, 0.01, 8, 20]} />
        <SteelMaterial roughness={0.4} color="#9aa1a8" />
      </mesh>
      <Tether endRef={ropeEnd} />

      <group ref={groupRef} position={[BX, GR + sim.current.y, 0]} scale={BSCALE}>
        <Balloon heat={heat} nIn={nIn} vIn={vIn}>
          <LabLabel position={[-2.0, 2.95, 0.3]} text="Udara panas di dalam" color="#c2410c" fontSize={0.16} />
          <LabLabel position={[-2.0, 2.7, 0.3]} text={`rho_in = ${fmt(b.rhoIn, 3)} kg/m3`} color="#c2410c" fontSize={0.16} />
          <LabLabel position={[-2.0, 2.47, 0.3]} text={`${nIn} partikel`} color="#9a3412" fontSize={0.13} />
          {showVectors && (
            <>
              <mesh position={[1.4, 2.2, 0]}>
                <sphereGeometry args={[0.06, 16, 10]} />
                <meshStandardMaterial color="#334155" roughness={0.4} />
              </mesh>
              <Arrow3D from={[1.4, 2.2, 0]} dir={[0, 1, 0]} length={b.liftN * k} color="#16a34a" radius={0.045} />
              <Arrow3D from={[1.4, 2.2, 0]} dir={[0, -1, 0]} length={weightN * k} color="#dc2626" radius={0.045} />
              <LabLabel position={[2.45, 2.2 + b.liftN * k * 0.6, 0]} text={`F angkat = ${fmt(b.liftN)} N`} color="#15803d" fontSize={0.15} />
              <LabLabel position={[2.25, 2.2 - weightN * k * 0.6, 0]} text={`W = ${fmt(weightN)} N`} color="#b91c1c" fontSize={0.15} />
            </>
          )}
        </Balloon>
      </group>

      {/* Outside-air sample globe */}
      <group position={GLOBE}>
        <mesh renderOrder={GLASS_RENDER_ORDER}>
          <sphereGeometry args={[ENV_R + 0.03, 48, 32]} />
          <Glass opacity={0.06} edge={0.55} />
        </mesh>
        <SphereParticles max={N_OUT} active={N_OUT} radius={ENV_R} speed={vOut} color="#3b82f6" seed={9} />
        <mesh position={[0, -ENV_R - 0.06, 0]}>
          <cylinderGeometry args={[0.12, 0.16, 0.1, 24]} />
          <BrassMaterial />
        </mesh>
      </group>
      <Rod a={[GLOBE[0], T + 0.1, GLOBE[2]]} b={[GLOBE[0], GLOBE[1] - ENV_R - 0.1, GLOBE[2]]} radius={0.04}>
        <BrassMaterial />
      </Rod>
      <mesh position={[GLOBE[0], T + 0.05, GLOBE[2]]} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.5, 0.1, 48]} />
        <meshPhysicalMaterial color="#1d2126" roughness={0.3} clearcoat={1} clearcoatRoughness={0.1} />
      </mesh>
      <LabLabel position={[GLOBE[0], GLOBE[1] + 1.5, GLOBE[2]]} text="Udara luar (volume sama)" color="#1d4ed8" fontSize={0.18} />
      <LabLabel position={[GLOBE[0], GLOBE[1] + 1.24, GLOBE[2]]} text={`rho_out = ${fmt(b.rhoOut, 3)} kg/m3`} color="#1d4ed8" fontSize={0.18} />
      <LabLabel position={[GLOBE[0], GLOBE[1] + 1.02, GLOBE[2]]} text={`${N_OUT} partikel`} color="#1e3a8a" fontSize={0.15} />

      <LabLabel position={[GLOBE[0], T + 0.55, 1.5]} text={`Suhu udara dalam balon: ${fmt(tempC)} deg C`} fontSize={0.19} />
      <LabLabel
        position={[GLOBE[0], T + 0.25, 1.5]}
        text={`Resultan: ${fmtSigned(b.netN)} N  ->  ${b.rises ? 'balon NAIK' : 'balon tetap di tanah'}`}
        color={b.rises ? '#15803d' : '#b91c1c'}
        fontSize={0.19}
      />
    </group>
  );
};
