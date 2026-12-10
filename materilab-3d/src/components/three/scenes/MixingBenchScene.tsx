import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import {
  BorosilicateBeaker,
  Glass,
  GLASS_RENDER_ORDER,
  GranularPile,
  MicroLensBubble,
  NeckClamp,
  RetortStand,
  SteelMaterial,
  thickLathe,
} from '../labGlassware';
import { useMateri } from '../../../store/MateriContext';
import { evaluateMixture, SOLUTES, SoluteId } from '../../../chemistry/chemistryEngine';

const T = TABLE_TOP_Y;
const BEAKER_R = 1.1;
const BEAKER_H = 2.45;
const LASER_Y = T + 1.05;
const LASER_X = -3.35;
const APERTURE_X = LASER_X + 0.55;
const SCREEN_X = 2.35;
const SCREEN_TURN = 1.0; // turn the card face towards the viewer

const POWDERS: SoluteId[] = ['garam', 'gula', 'kopi', 'pasir', 'tepung'];

/** HDR beam segment with additive glow. */
const Beam: React.FC<{ x0: number; x1: number; radius: number; intensity: number; r0?: number; inside?: boolean }> = ({
  x0,
  x1,
  radius,
  intensity,
  r0,
  inside = false,
}) => {
  if (x1 - x0 < 0.01 || intensity <= 0.001) return null;
  return (
    <mesh position={[(x0 + x1) / 2, LASER_Y, 0]} rotation={[0, 0, -Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER + 2}>
      <cylinderGeometry args={[r0 ?? radius, radius, x1 - x0, 20, 1, true]} />
      <meshBasicMaterial
        color={[0.35 * intensity, 2.6 * intensity, 0.7 * intensity]}
        transparent
        opacity={Math.min(1, intensity)}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        depthTest={!inside}
        toneMapped={false}
      />
    </mesh>
  );
};

type V3 = [number, number, number];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

let glowTex: THREE.Texture | null = null;
/** Soft radial glow sprite texture (shared). */
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

/** Additive green glow sprite (laser scatter). */
const Glow: React.FC<{ position: V3; size: number; k: number; front?: boolean; sx?: number }> = ({ position, size, k, front = false, sx = 1 }) => (
  <sprite position={position} scale={[size * sx, size, 1]} renderOrder={GLASS_RENDER_ORDER + 3}>
    <spriteMaterial
      map={glowTexture()}
      color={new THREE.Color(0.35 * k, 2.4 * k, 0.75 * k)}
      blending={THREE.AdditiveBlending}
      transparent
      depthWrite={false}
      depthTest={!front}
      toneMapped={false}
    />
  </sprite>
);

/** Printed white screen card: faint grid, crosshair and caption. */
function useScreenTexture() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 352;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f7f7f4';
    ctx.fillRect(0, 0, 256, 352);
    ctx.strokeStyle = 'rgba(100,116,139,0.18)';
    ctx.lineWidth = 1;
    for (let x = 16; x < 256; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, 40);
      ctx.lineTo(x, 330);
      ctx.stroke();
    }
    for (let y = 40; y <= 330; y += 16) {
      ctx.beginPath();
      ctx.moveTo(8, y);
      ctx.lineTo(248, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(71,85,105,0.55)';
    ctx.lineWidth = 2;
    const cy = 352 * 0.62;
    ctx.beginPath();
    ctx.arc(128, cy, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128, cy - 46);
    ctx.lineTo(128, cy + 46);
    ctx.moveTo(82, cy);
    ctx.lineTo(174, cy);
    ctx.stroke();
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LAYAR PENGAMATAN', 128, 28);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** LDPE squeeze wash bottle with a bent nozzle. */
const WashBottle: React.FC<{ position: V3 }> = ({ position }) => {
  const body = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    const prof: [number, number][] = [
      [0, 0],
      [0.3, 0],
      [0.33, 0.04],
      [0.34, 0.6],
      [0.31, 0.78],
      [0.2, 0.9],
      [0.13, 0.95],
      [0.13, 1.02],
    ];
    prof.forEach(([r, y]) => pts.push(new THREE.Vector2(r, y)));
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  const nozzle = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.08, 0),
      new THREE.Vector3(0, 1.38, 0),
      new THREE.Vector3(0.08, 1.5, 0),
      new THREE.Vector3(0.32, 1.48, 0),
      new THREE.Vector3(0.44, 1.36, 0),
    ]);
    return new THREE.TubeGeometry(curve, 32, 0.018, 10, false);
  }, []);
  useEffect(
    () => () => {
      body.dispose();
      nozzle.dispose();
    },
    [body, nozzle],
  );
  return (
    <group position={position} rotation={[0, 0.9, 0]}>
      <mesh geometry={body} castShadow receiveShadow>
        <meshPhysicalMaterial color="#f1f4f6" roughness={0.42} transparent opacity={0.88} clearcoat={0.3} side={THREE.DoubleSide} />
      </mesh>
      {/* Water inside, seen through the translucent LDPE */}
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.56, 32]} />
        <meshPhysicalMaterial color="#cfe8f5" roughness={0.1} transparent opacity={0.35} />
      </mesh>
      <mesh position={[0, 1.07, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.16, 0.12, 28]} />
        <meshStandardMaterial color="#1d4ed8" roughness={0.45} />
      </mesh>
      <mesh geometry={nozzle} castShadow>
        <meshPhysicalMaterial color="#e8edf0" roughness={0.35} transparent opacity={0.9} />
      </mesh>
      {/* Printed label */}
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.343, 0.343, 0.3, 40, 1, true, -0.9, 1.8]} />
        <meshStandardMaterial color="#e0f2fe" roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <Text position={[0, 0.42, 0.35]} fontSize={0.07} color="#0369a1" anchorX="center" anchorY="middle">
        AQUADES
      </Text>
      <Text position={[0, 0.33, 0.35]} fontSize={0.04} color="#0c4a6e" anchorX="center" anchorY="middle">
        H₂O · 500 mL
      </Text>
    </group>
  );
};

/** Coffee grounds floating on the surface before they soak and sink. */
const FloatingGrounds: React.FC<{ level: number; amount: number; radius: number }> = ({ level, amount, radius }) => {
  const N = 200;
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => {
    const r = rng(19);
    return Array.from({ length: N }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * radius;
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, rot: r() * 6, s: 0.5 + r() * 1.2, ph: r() * 6 };
    });
  }, [radius]);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      c.set('#2a160a').offsetHSL(0, 0, (i % 5) * 0.02);
      m.setColorAt(i, c);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, []);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.getElapsedTime();
    m.count = Math.round(N * amount);
    for (let i = 0; i < m.count; i++) {
      const s = seeds[i];
      const a = t * 0.04;
      const x = s.x * Math.cos(a) - s.z * Math.sin(a);
      const z = s.x * Math.sin(a) + s.z * Math.cos(a);
      o.position.set(x, level + 0.004 + Math.sin(t * 1.3 + s.ph) * 0.003, z);
      o.rotation.set(0, s.rot + t * 0.1, 0);
      o.scale.setScalar(s.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false} renderOrder={2}>
      <boxGeometry args={[0.03, 0.006, 0.024]} />
      <meshStandardMaterial roughness={0.9} />
    </instancedMesh>
  );
};

/** Particle-level view inside the magnifier: solvent molecules + the dispersed phase. */
const MicroScene: React.FC<{
  kind: 'homogen' | 'koloid' | 'heterogen';
  color: string;
  ionic: boolean;
  oilSeparated: boolean;
  solventOil: boolean;
  stirring: boolean;
  sediment: number;
}> = ({ kind, color, ionic, oilSeparated, solventOil, stirring, sediment }) => {
  const SOLV = 46;
  const R = 0.7;
  const solvRef = useRef<THREE.InstancedMesh>(null);
  const partRefs = useRef<THREE.Mesh[]>([]);
  const solvSeeds = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: SOLV }, () => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * R;
      return { x: Math.cos(a) * d, y: Math.sin(a) * d, ph: r() * 6, f: 1 + r() * 2 };
    });
  }, []);
  const nPart = kind === 'homogen' ? 22 : kind === 'koloid' ? 14 : 8;
  const partSeeds = useMemo(() => {
    const r = rng(kind.length * 11 + 5);
    return Array.from({ length: nPart }, (_, i) => {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * (R - 0.1);
      return {
        x: Math.cos(a) * d,
        y: Math.sin(a) * d,
        ph: r() * 6,
        f: 0.6 + r() * 1.4,
        s: kind === 'heterogen' ? 0.11 + r() * 0.08 : kind === 'koloid' ? 0.06 + r() * 0.025 : 0.04,
        ion: ionic && i % 2 === 1,
      };
    });
  }, [kind, nPart, ionic]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const spin = stirring ? t * 1.8 : 0;
    const cs = Math.cos(spin);
    const sn = Math.sin(spin);
    const m = solvRef.current;
    if (m) {
      for (let i = 0; i < SOLV; i++) {
        const s = solvSeeds[i];
        let x = s.x + Math.sin(t * s.f + s.ph) * 0.03;
        let y = s.y + Math.cos(t * s.f * 1.3 + s.ph) * 0.03;
        if (oilSeparated) y = -Math.abs(y) * 0.9 - 0.05; // water sinks under the oil layer
        o.position.set(x * cs - y * sn * (oilSeparated ? 0 : 1), oilSeparated ? y : x * sn + y * cs, 0.02);
        if (oilSeparated) o.position.x = x;
        o.rotation.set(0, 0, t * s.f);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }
    partSeeds.forEach((s, i) => {
      const mesh = partRefs.current[i];
      if (!mesh) return;
      const amp = kind === 'koloid' ? 0.06 : kind === 'homogen' ? 0.035 : 0.012;
      let x = s.x + Math.sin(t * s.f * 1.7 + s.ph) * amp;
      let y = s.y + Math.cos(t * s.f * 1.3 + s.ph * 2) * amp;
      if (oilSeparated) {
        y = 0.12 + Math.abs(s.y) * 0.75;
        x = s.x * 0.95;
      } else if (kind === 'heterogen') {
        const floor = -R + s.s + 0.04;
        y = THREE.MathUtils.lerp(y, floor + (i % 3) * 0.05, Math.min(1, sediment * 1.2));
      }
      if (!oilSeparated) {
        const rx = x * cs - y * sn;
        const ry = x * sn + y * cs;
        x = rx;
        y = ry;
      }
      mesh.position.set(x, y, 0.06);
      mesh.rotation.set(t * 0.3 * s.f, t * 0.2, i);
    });
  });
  const solvColor = solventOil ? '#fcd34d' : '#7dd3fc';
  const partColor = oilSeparated ? '#facc15' : color;
  return (
    <group>
      <instancedMesh ref={solvRef} args={[undefined, undefined, SOLV]} frustumCulled={false}>
        <sphereGeometry args={[0.026, 12, 8]} />
        <meshPhysicalMaterial color={solvColor} roughness={0.3} clearcoat={0.6} transparent opacity={0.55} />
      </instancedMesh>
      {partSeeds.map((s, i) => (
        <mesh
          key={`${kind}${i}`}
          ref={(el) => {
            if (el) partRefs.current[i] = el;
          }}
          scale={kind === 'heterogen' ? [1, 0.75, 0.9] : 1}
        >
          {kind === 'heterogen' && !oilSeparated ? <dodecahedronGeometry args={[s.s, 0]} /> : <sphereGeometry args={[oilSeparated ? 0.09 : s.s, 20, 14]} />}
          <meshPhysicalMaterial
            color={s.ion ? '#34d399' : ionic ? '#a78bfa' : partColor}
            roughness={kind === 'heterogen' ? 0.8 : 0.3}
            clearcoat={kind === 'heterogen' ? 0 : 0.7}
            flatShading={kind === 'heterogen'}
            transparent={kind === 'koloid'}
            opacity={kind === 'koloid' ? 0.85 : 1}
          />
        </mesh>
      ))}
    </group>
  );
};

/** Small sample dish (or a mini beaker for liquids) showing what is being added. */
const SampleDish: React.FC<{ solute: SoluteId; color: string }> = ({ solute, color }) => {
  const dish = useMemo(() => {
    const outer: [number, number][] = [[0, 0]];
    for (let i = 1; i <= 10; i++) {
      const a = (i / 10) * 0.6;
      outer.push([Math.sin(a) * 0.95, (1 - Math.cos(a)) * 0.95]);
    }
    return thickLathe(outer, 0.02, 48);
  }, []);
  useEffect(() => () => dish.dispose(), [dish]);
  const powder = POWDERS.includes(solute);
  return (
    <group>
      {powder ? (
        <group>
          <GranularPile
            position={[0, 0.02, 0]}
            radius={0.4}
            height={0.16}
            colors={[color, new THREE.Color(color).offsetHSL(0, 0, -0.06).getStyle(), new THREE.Color(color).offsetHSL(0, 0, 0.05).getStyle()]}
            shape={solute === 'garam' || solute === 'gula' ? 'cube' : 'grain'}
            size={solute === 'tepung' ? 0.025 : solute === 'kopi' ? 0.035 : 0.045}
            roughness={solute === 'gula' || solute === 'garam' ? 0.3 : 0.9}
            count={260}
            seed={solute.length * 7}
          />
          <mesh geometry={dish} renderOrder={GLASS_RENDER_ORDER}>
            <Glass opacity={0.12} />
          </mesh>
          {/* Stainless spatula resting on the dish */}
          <group position={[0.15, 0.22, 0.1]} rotation={[0, -0.6, 0.12]}>
            <mesh castShadow>
              <boxGeometry args={[1.1, 0.012, 0.07]} />
              <SteelMaterial roughness={0.2} />
            </mesh>
            <mesh position={[-0.6, 0, 0]} scale={[1, 0.15, 1]} castShadow>
              <sphereGeometry args={[0.1, 20, 12]} />
              <SteelMaterial roughness={0.2} />
            </mesh>
          </group>
        </group>
      ) : (
        <BorosilicateBeaker radius={0.38} height={0.75} maxMl={100} fillFraction={0.6} liquidColor={color} liquidOpacity={solute === 'susu' ? 0.95 : 0.7} graduations={false} />
      )}
    </group>
  );
};

export const MixingBenchScene: React.FC = () => {
  const { solvent, solute, scoops, isStirring, settleSec, tyndallOn, microView } = useMateri();
  const evalMix = useMemo(() => evaluateMixture(solvent, solute, scoops, isStirring, settleSec), [solvent, solute, scoops, isStirring, settleSec]);
  const soluteSpec = SOLUTES[solute];

  const stirrerRef = useRef<THREE.Group>(null);
  const particlesRef = useRef<THREE.InstancedMesh>(null);

  const particleSeeds = useMemo(
    () =>
      Array.from({ length: 240 }, (_, i) => ({
        angle: ((i * 137.5) % 360) * (Math.PI / 180),
        r: 0.08 + Math.sqrt(((i * 29) % 100) / 100) * 0.9,
        yNorm: ((i * 43) % 100) / 100,
        speed: 0.6 + (i % 5) * 0.25,
        s: 0.35 + (((i * 17) % 23) / 23) * 1.5,
      })),
    [],
  );
  const o = useMemo(() => new THREE.Object3D(), []);
  const screenTex = useScreenTexture();
  const showSuspended = evalMix.classification === 'heterogen' || evalMix.isSaturated;

  // Per-grain colour variation for the suspended particles
  useEffect(() => {
    const m = particlesRef.current;
    if (!m) return;
    const base = new THREE.Color(soluteSpec.colorHex);
    const c = new THREE.Color();
    for (let i = 0; i < particleSeeds.length; i++) {
      c.copy(base).offsetHSL(0, 0, (((i * 37) % 100) / 100) * 0.16 - 0.05);
      m.setColorAt(i, c);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [soluteSpec.colorHex, showSuspended, particleSeeds]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (stirrerRef.current) {
      if (isStirring) {
        const ang = t * 5.2;
        stirrerRef.current.position.set(Math.cos(ang) * 0.42, T + 0.08, Math.sin(ang) * 0.42);
        stirrerRef.current.rotation.set(Math.sin(ang) * 0.12, 0, -Math.cos(ang) * 0.12);
      } else {
        stirrerRef.current.position.set(0.55, T + 0.08, 0.35);
        stirrerRef.current.rotation.set(0.1, 0, -0.32);
      }
    }

    const m = particlesRef.current;
    if (m && showSuspended) {
      const level = 0.68 * BEAKER_H;
      for (let i = 0; i < particleSeeds.length; i++) {
        const s = particleSeeds[i];
        const swirl = isStirring ? t * 3.5 * s.speed : t * 0.25 * s.speed;
        const a = s.angle + swirl;
        const sink = evalMix.sedimentLevel;
        const y = 0.08 + Math.pow(s.yNorm, 1.2 + sink * 1.5) * (level - 0.15) * (1 - sink * 0.85) + Math.sin(t * s.speed + i) * 0.02;
        o.position.set(Math.cos(a) * s.r, y, Math.sin(a) * s.r);
        o.rotation.set(i, t * s.speed, i * 0.3);
        o.scale.setScalar(s.s);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    }

  });

  // Beam inside the liquid and what reaches the screen
  const inX0 = -BEAKER_R + 0.04;
  const inX1 = BEAKER_R - 0.04;
  const blocked = evalMix.tyndallEffect === 'terhalang_keruh';
  const colloid = evalMix.tyndallEffect === 'positif_kuat';
  const exitIntensity = blocked ? 0 : colloid ? 0.45 : 1;

  // Suspensions read richer (less grey) when slightly more saturated
  const liquidColor = useMemo(
    () => (evalMix.classification === 'heterogen' ? new THREE.Color(evalMix.liquidColor).offsetHSL(0, solute === 'kopi' ? 0.3 : 0.12, solute === 'kopi' ? -0.04 : -0.02).getStyle() : evalMix.liquidColor),
    [evalMix.classification, evalMix.liquidColor, solute],
  );
  const groundsAmount = solute === 'kopi' ? (isStirring ? 0.15 : Math.max(0, 0.9 - evalMix.sedimentLevel * 1.2)) : 0;

  return (
    <group>
      {/* ===== Laser module on a retort stand ===== */}
      <RetortStand x={LASER_X - 0.25} z={-0.55} height={1.9} baseOffsetX={0.3} baseZ={0.3} />
      <NeckClamp rod={[LASER_X - 0.25, -0.55]} y={LASER_Y} centre={[LASER_X + 0.05, 0]} grip={0.11} />
      <group position={[LASER_X + 0.05, LASER_Y, 0]}>
        <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.9, 32]} />
          <meshPhysicalMaterial color="#1c2026" metalness={0.8} roughness={0.32} clearcoat={0.5} />
        </mesh>
        <mesh position={[0.48, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.085, 0.1, 0.08, 32]} />
          <SteelMaterial roughness={0.18} />
        </mesh>
        <mesh position={[0.525, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.035, 20]} />
          <meshBasicMaterial color={tyndallOn ? [0.4, 2.4, 0.8] : '#2a3138'} toneMapped={false} />
        </mesh>
        {/* Yellow laser-class warning sticker */}
        <mesh position={[0.12, 0, 0.101]}>
          <planeGeometry args={[0.3, 0.12]} />
          <meshStandardMaterial color="#facc15" roughness={0.5} />
        </mesh>
        <Text position={[0.12, 0.012, 0.103]} fontSize={0.035} color="#1c1917" anchorX="center" anchorY="middle">
          LASER 532 nm
        </Text>
        <Text position={[0.12, -0.03, 0.103]} fontSize={0.022} color="#1c1917" anchorX="center" anchorY="middle">
          CLASS 3R · &lt;5 mW
        </Text>
        <mesh position={[-0.1, 0.105, 0]} castShadow>
          <boxGeometry args={[0.1, 0.03, 0.06]} />
          <meshStandardMaterial color={tyndallOn ? '#16a34a' : '#475569'} roughness={0.5} />
        </mesh>
      </group>
      <LabLabel position={[LASER_X, LASER_Y + 0.62, 0]} text="Senter Laser Hijau (Tyndall)" color="#059669" fontSize={0.2} />

      {/* ===== Beams ===== */}
      {tyndallOn && (
        <group>
          <Glow position={[APERTURE_X + 0.02, LASER_Y, 0]} size={0.32} k={0.9} />
          <Beam x0={APERTURE_X} x1={-BEAKER_R} radius={0.014} intensity={0.75} />
          {/* Spot where the beam strikes the beaker wall */}
          <Glow position={[-BEAKER_R - 0.01, LASER_Y, 0]} size={blocked ? 0.55 : colloid ? 0.4 : 0.18} k={blocked ? 0.75 : 0.6} />
          {colloid && (
            <>
              <Beam x0={inX0} x1={inX1} radius={0.13} r0={0.05} intensity={0.45} inside />
              <Beam x0={inX0} x1={inX1} radius={0.028} intensity={0.95} inside />
              {[0, 1, 2, 3, 4].map((i) => (
                <Glow key={i} position={[inX0 + ((i + 0.5) / 5) * (inX1 - inX0), LASER_Y, 0]} size={0.42 + i * 0.06} k={0.2} front />
              ))}
            </>
          )}
          {blocked && (
            <>
              {/* Light dies out quickly: each slice dimmer and wider (scattered + absorbed) */}
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Beam key={i} x0={inX0 + i * 0.13} x1={inX0 + (i + 1) * 0.13} r0={0.03 + i * 0.03} radius={0.03 + (i + 1) * 0.03} intensity={0.55 * Math.pow(0.6, i)} inside />
              ))}
              <Glow position={[inX0 + 0.22, LASER_Y, 0]} size={0.95} k={0.28} front sx={1.3} />
            </>
          )}
          {evalMix.tyndallEffect === 'negatif' && <Beam x0={inX0} x1={inX1} radius={0.01} intensity={0.1} inside />}
          {!blocked && <Beam x0={BEAKER_R} x1={SCREEN_X - 0.04} radius={colloid ? 0.026 : 0.014} intensity={exitIntensity * 0.7} />}
          {!blocked && <Glow position={[SCREEN_X - 0.06, LASER_Y, 0]} size={colloid ? 0.55 : 0.32} k={exitIntensity * 0.8} />}
        </group>
      )}

      {/* ===== Viewing screen in a stand (turned towards the viewer) ===== */}
      <group position={[SCREEN_X, T, 0]} rotation={[0, SCREEN_TURN, 0]}>
        <RoundedBox args={[0.55, 0.08, 1.0]} radius={0.02} position={[0.04, 0.04, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#25292e" roughness={0.5} clearcoat={0.4} />
        </RoundedBox>
        {/* Aluminium frame + card */}
        <RoundedBox args={[0.06, 1.78, 1.33]} radius={0.02} position={[0.01, 0.97, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#b9bec4" metalness={0.85} roughness={0.35} />
        </RoundedBox>
        <mesh position={[-0.022, 0.97, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[1.23, 1.68]} />
          <meshStandardMaterial map={screenTex} roughness={0.9} />
        </mesh>
        {tyndallOn && !blocked && (
          <mesh position={[-0.026, LASER_Y - T, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[1 / Math.cos(SCREEN_TURN), 1, 1]}>
            <circleGeometry args={[colloid ? 0.1 : 0.05, 24]} />
            <meshBasicMaterial color={[0.45 * exitIntensity, 2.8 * exitIntensity, 0.95 * exitIntensity]} toneMapped={false} />
          </mesh>
        )}
      </group>

      <WashBottle position={[-2.65, T, -1.25]} />

      {/* ===== Sample being added ===== */}
      <group position={[-1.9, T, 1.55]}>
        <SampleDish solute={solute} color={soluteSpec.colorHex} />
        <LabLabel position={[0, 0.95, 0]} text={soluteSpec.name} color="#475569" fontSize={0.17} />
      </group>

      {/* ===== Main 500 mL beaker ===== */}
      <BorosilicateBeaker
        position={[0, T, 0]}
        radius={BEAKER_R}
        height={BEAKER_H}
        maxMl={500}
        fillFraction={0.68}
        liquidColor={liquidColor}
        liquidOpacity={Math.min(
          colloid ? 0.8 : 0.94,
          Math.max(solute === 'kopi' && !evalMix.sedimentLevel ? 0.8 : 0, 0.3 + evalMix.turbidity * 0.64),
        )}
        sedimentLevel={evalMix.sedimentLevel}
        sedimentColor={soluteSpec.colorHex}
        oilLayerFraction={evalMix.phaseSeparation > 0.15 ? 0.18 * evalMix.phaseSeparation : 0}
      >
        {showSuspended && (
          <instancedMesh ref={particlesRef} args={[undefined, undefined, particleSeeds.length]} frustumCulled={false}>
            <dodecahedronGeometry args={[0.026, 0]} />
            <meshStandardMaterial roughness={0.85} flatShading />
          </instancedMesh>
        )}
        {groundsAmount > 0.01 && <FloatingGrounds level={0.68 * BEAKER_H} amount={groundsAmount} radius={BEAKER_R - 0.2} />}
      </BorosilicateBeaker>

      {/* ===== Glass stirring rod ===== */}
      <group ref={stirrerRef} position={[0.55, T + 0.08, 0.35]}>
        <mesh position={[0, 1.45, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
          <capsuleGeometry args={[0.032, 2.85, 6, 16]} />
          <Glass opacity={0.3} edge={0.6} />
        </mesh>
      </group>

      <LabLabel
        position={[0, T + 3.05, 0]}
        text={evalMix.categoryLabel}
        color={evalMix.classification === 'homogen' ? '#059669' : evalMix.classification === 'koloid' ? '#0284c7' : '#d97706'}
        fontSize={0.2}
      />

      {microView && (
        <MicroLensBubble position={[3.5, T + 3.1, -1.3]} radius={0.9} title="Lensa Partikel (Mikro)">
          <MicroScene
            kind={evalMix.classification}
            color={soluteSpec.colorHex}
            ionic={solute === 'garam' && evalMix.classification === 'homogen'}
            oilSeparated={evalMix.phaseSeparation > 0.2}
            solventOil={solvent === 'minyak'}
            stirring={isStirring}
            sediment={evalMix.sedimentLevel}
          />
        </MicroLensBubble>
      )}
    </group>
  );
};
