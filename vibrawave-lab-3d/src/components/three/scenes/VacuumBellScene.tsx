import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { getBrushedMetalMaps } from '../pbr/textures';
import { useVibra } from '../../../store/VibraContext';
import { soundEngine } from '../../../audio/soundEngine';

/* ============================================================================
 * 3A. TABUNG VAKUM: electric bell under a bell jar on a vacuum plate, with a rotary
 * vane pump, a vacuum gauge and the bell's DC supply outside.
 * ============================================================================ */

const T = TABLE_TOP_Y;
const FOOT_H = 0.18;
const PLATE_H = 0.22;
const PLATE_R = 1.95;
/** Top face of the vacuum plate: the jar and the bell stand on it. */
const PT = T + FOOT_H + PLATE_H;
const PLATE_MID = T + FOOT_H + PLATE_H / 2;

const JAR_R = 1.45;
const JAR_WALL_H = 2.55;
const JAR_DOME_H = 1.0;

const ATM_KPA = 101.3;
const MOLECULES = 90;

const GONG_R = 0.45;
const GONG_THETA = 1.0;
const GONG_RIM_R = GONG_R * Math.sin(GONG_THETA);
const GONG_X = -0.15;
const GONG_Y = PT + 1.45;

const HAMMER_PIVOT = new THREE.Vector3(0.72, PT + 0.18, 0.1);
/** Lean of the hammer arm when the ball rests on the gong rim (its lower-right edge). */
const HAMMER_REST = (() => {
  const rimX = GONG_X + GONG_RIM_R * Math.SQRT1_2;
  const rimY = GONG_Y - GONG_RIM_R * Math.SQRT1_2;
  return Math.atan2(HAMMER_PIVOT.x - rimX, rimY - HAMMER_PIVOT.y);
})();
const HAMMER_LEN = (() => {
  const rimX = GONG_X + GONG_RIM_R * Math.SQRT1_2;
  const rimY = GONG_Y - GONG_RIM_R * Math.SQRT1_2;
  return Math.hypot(HAMMER_PIVOT.x - rimX, rimY - HAMMER_PIVOT.y);
})();

const glassProps = {
  color: '#f4f9ff',
  transmission: 0.9,
  transparent: true,
  opacity: 0.3,
  roughness: 0.04,
  ior: 1.5,
  thickness: 0.12,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  depthWrite: false,
  side: THREE.DoubleSide,
} as const;

function tube(points: [number, number, number][], radius: number, segments = 64) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, segments, radius, 12, false);
}

/** Vacuum gauge dial face: 0 – 100 kPa absolute over a 270° arc. */
function useGaugeFace() {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d');
    if (ctx) {
      const cx = 256;
      const cy = 256;
      ctx.fillStyle = '#f7f5ef';
      ctx.beginPath();
      ctx.arc(cx, cy, 256, 0, Math.PI * 2);
      ctx.fill();
      // Red "vacuum" band near zero.
      const a0 = (135 * Math.PI) / 180;
      const sweep = (270 * Math.PI) / 180;
      ctx.strokeStyle = '#d33b3b';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(cx, cy, 196, a0, a0 + sweep * 0.1);
      ctx.stroke();
      ctx.strokeStyle = '#1b1b1b';
      ctx.fillStyle = '#1b1b1b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let v = 0; v <= 100; v += 2) {
        const a = a0 + (v / 100) * sweep;
        const major = v % 10 === 0;
        const r1 = 212;
        const r0 = major ? 176 : 194;
        ctx.lineWidth = major ? 5 : 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.stroke();
        if (v % 20 === 0) {
          ctx.font = 'bold 38px system-ui, sans-serif';
          ctx.fillText(String(v), cx + Math.cos(a) * 140, cy + Math.sin(a) * 140);
        }
      }
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillText('kPa', cx, cy + 92);
      ctx.font = '26px system-ui, sans-serif';
      ctx.fillStyle = '#555';
      ctx.fillText('ABSOLUT', cx, cy + 132);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Wood grain for the bell's base board. */
function useWoodBoard() {
  const texture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#7a4a26';
      ctx.fillRect(0, 0, 256, 64);
      for (let i = 0; i < 26; i++) {
        ctx.strokeStyle = `rgba(${40 + (i % 3) * 12},20,8,${0.18 + (i % 4) * 0.05})`;
        ctx.lineWidth = 1 + (i % 3);
        ctx.beginPath();
        const y = (i / 26) * 64;
        ctx.moveTo(0, y);
        for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + i) * 2.5);
        ctx.stroke();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

export const VacuumBellScene: React.FC = () => {
  const { vacuumOn, airDensity, setAirDensity, audioEnabled, isPlaying, simTimeRef, showTools } = useVibra();
  const metal = useMemo(() => getBrushedMetalMaps([2, 2]), []);
  const gaugeFace = useGaugeFace();
  const wood = useWoodBoard();

  const hammerRef = useRef<THREE.Group>(null);
  const ringsRef = useRef<THREE.Mesh[]>([]);
  const moleculesRef = useRef<THREE.InstancedMesh>(null);
  const needleRef = useRef<THREE.Group>(null);
  const fanRef = useRef<THREE.Group>(null);
  const pumpLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const densityRef = useRef(airDensity);
  const syncTimerRef = useRef(0);

  // ---- Geometry built once -------------------------------------------------
  const jarGeometry = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    pts.push(new THREE.Vector2(JAR_R, 0.0));
    pts.push(new THREE.Vector2(JAR_R, JAR_WALL_H));
    for (let i = 1; i <= 24; i++) {
      const a = (i / 24) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.12, JAR_R * Math.cos(a)), JAR_WALL_H + JAR_DOME_H * Math.sin(a)));
    }
    return new THREE.LatheGeometry(pts, 72);
  }, []);
  const gongGeometry = useMemo(() => new THREE.SphereGeometry(GONG_R, 48, 16, 0, Math.PI * 2, 0, GONG_THETA), []);
  const hoseGeometry = useMemo(
    () =>
      tube(
        [
          [2.5, PLATE_MID, 0],
          [2.8, PLATE_MID + 0.03, -0.1],
          [2.88, T + 1.02, -0.32],
          [3.38, T + 1.36, -0.45],
          [3.5, T + 1.22, -0.45],
        ],
        0.075,
      ),
    [],
  );
  const wireGeometries = useMemo(
    () => [
      tube(
        [
          [-2.78, T + 0.5, 0.42],
          [-2.5, T + 0.62, 0.5],
          [-2.15, PLATE_MID + 0.05, 0.42],
          [-1.98, PLATE_MID, 0.38],
        ],
        0.022,
        32,
      ),
      tube(
        [
          [-2.58, T + 0.5, 0.42],
          [-2.35, T + 0.58, 0.32],
          [-2.12, PLATE_MID + 0.02, 0.2],
          [-1.98, PLATE_MID, 0.18],
        ],
        0.022,
        32,
      ),
    ],
    [],
  );
  useEffect(
    () => () => {
      jarGeometry.dispose();
      gongGeometry.dispose();
      hoseGeometry.dispose();
      wireGeometries.forEach((g) => g.dispose());
    },
    [jarGeometry, gongGeometry, hoseGeometry, wireGeometries],
  );

  // Molecules bounce inside the jar (a cylinder of radius 1.3 between the plate and the dome).
  const molecules = useMemo(() => {
    let seed = 12345;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    return Array.from({ length: MOLECULES }, () => {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * 1.25;
      const speed = 0.55 + rnd() * 0.6;
      const va = rnd() * Math.PI * 2;
      const vy = (rnd() - 0.5) * 1.4;
      return {
        p: new THREE.Vector3(Math.cos(a) * r, PT + 0.2 + rnd() * 2.9, Math.sin(a) * r),
        v: new THREE.Vector3(Math.cos(va) * speed, vy, Math.sin(va) * speed),
      };
    });
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Clean up bell loop when unmounting
  useEffect(() => () => soundEngine.setBellLoop(false, 0), []);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    // A pump removes a fixed fraction of the remaining gas per second: exponential pump-down.
    const targetDensity = vacuumOn ? 0.0 : 1.0;
    densityRef.current = THREE.MathUtils.lerp(densityRef.current, targetDensity, dt * (vacuumOn ? 1.2 : 2.2));
    const density = densityRef.current;

    syncTimerRef.current += delta;
    if (syncTimerRef.current > 0.08) {
      syncTimerRef.current = 0;
      if (Math.abs(density - airDensity) > 0.01) {
        setAirDensity(Number(density.toFixed(2)));
      }
      soundEngine.setBellLoop(audioEnabled && isPlaying, density);
    }

    const t = simTimeRef.current;

    // Hammer: electromagnet pulls the armature back, the spring throws the ball onto the gong.
    if (hammerRef.current && isPlaying) {
      const pull = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 7);
      hammerRef.current.rotation.z = HAMMER_REST - 0.09 * pull;
    }

    // Gauge needle (absolute pressure, 0 – 100 kPa over 270°).
    if (needleRef.current) {
      const kpa = Math.min(100, density * ATM_KPA);
      needleRef.current.rotation.z = -((135 + (kpa / 100) * 270) * Math.PI) / 180;
    }

    // Pump motor fan
    if (fanRef.current && vacuumOn) fanRef.current.rotation.x += dt * 30;
    if (pumpLedRef.current) pumpLedRef.current.emissiveIntensity = vacuumOn ? 2.2 : 0;

    // Molecules: fewer and fewer remain as the pump removes them.
    const inst = moleculesRef.current;
    if (inst) {
      const visible = Math.round(density * MOLECULES);
      inst.count = visible;
      const step = isPlaying ? dt : 0;
      for (let i = 0; i < visible; i++) {
        const m = molecules[i];
        m.p.addScaledVector(m.v, step);
        const rr = Math.hypot(m.p.x, m.p.z);
        if (rr > 1.28) {
          // Reflect off the glass wall.
          const nx = m.p.x / rr;
          const nz = m.p.z / rr;
          const dot = m.v.x * nx + m.v.z * nz;
          if (dot > 0) {
            m.v.x -= 2 * dot * nx;
            m.v.z -= 2 * dot * nz;
          }
          m.p.x = nx * 1.28;
          m.p.z = nz * 1.28;
        }
        const top = PT + JAR_WALL_H + JAR_DOME_H * Math.sqrt(Math.max(0, 1 - (rr / JAR_R) ** 2)) - 0.12;
        if (m.p.y < PT + 0.08) {
          m.p.y = PT + 0.08;
          m.v.y = Math.abs(m.v.y);
        } else if (m.p.y > top) {
          m.p.y = top;
          m.v.y = -Math.abs(m.v.y);
        }
        dummy.position.copy(m.p);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }

    // Sound wavefronts: only exist while there is air to carry them.
    for (let i = 0; i < 4; i++) {
      const ring = ringsRef.current[i];
      if (!ring) continue;
      const phase = (t * 0.7 + i / 4) % 1;
      const r = GONG_RIM_R + phase * 2.3;
      ring.scale.setScalar(r);
      const mat = ring.material as THREE.MeshBasicMaterial;
      const outside = r > JAR_R ? 0.45 : 1; // part of the energy is reflected by the glass
      mat.opacity = (1 - phase) * density * 0.55 * outside;
      ring.visible = density > 0.02;
    }
  });

  const kpa = Math.min(100, airDensity * ATM_KPA);
  const isVacuum = airDensity < 0.15;

  return (
    <group>
      {/* ================= Vacuum plate on three feet ================= */}
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.55, T + FOOT_H / 2, Math.sin(a) * 1.55]} castShadow>
            <cylinderGeometry args={[0.13, 0.15, FOOT_H, 20]} />
            <meshStandardMaterial color="#202328" roughness={0.6} metalness={0.4} />
          </mesh>
        );
      })}
      <mesh position={[0, PLATE_MID, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[PLATE_R, PLATE_R, PLATE_H, 72]} />
        <meshStandardMaterial
          color="#9aa3ad"
          metalness={0.65}
          roughness={0.45}
        />
      </mesh>
      {/* Rubber gasket the jar seals on */}
      <mesh position={[0, PT + 0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[JAR_R, 0.04, 12, 96]} />
        <meshStandardMaterial color="#121315" roughness={0.85} />
      </mesh>
      {/* Exhaust hole */}
      <mesh position={[-0.9, PT + 0.003, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.07, 24]} />
        <meshStandardMaterial color="#050505" roughness={1} />
      </mesh>

      {/* ================= Electric bell ================= */}
      <RoundedBox args={[1.35, 0.12, 0.7]} radius={0.025} smoothness={3} position={[0.2, PT + 0.06, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={wood} roughness={0.6} />
      </RoundedBox>
      {/* Post holding the gong */}
      <mesh position={[GONG_X, (PT + 0.12 + GONG_Y) / 2, -0.12]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, GONG_Y - PT - 0.12, 16]} />
        <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.28} />
      </mesh>
      {/* Gong: brass dome, convex side towards the viewer */}
      <group position={[GONG_X, GONG_Y, -GONG_R * Math.cos(GONG_THETA)]}>
        <mesh geometry={gongGeometry} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <meshPhysicalMaterial
            color="#d6a24a"
            metalness={1}
            roughness={0.2}
            clearcoat={0.6}
            clearcoatRoughness={0.2}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0, GONG_R + 0.01]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.05, 16]} />
          <meshStandardMaterial color="#9aa1a9" metalness={1} roughness={0.3} />
        </mesh>
      </group>
      {/* Electromagnet: two copper coils on a bracket, cores facing the armature */}
      <mesh position={[0.3, PT + 0.27, 0.1]} castShadow>
        <boxGeometry args={[0.1, 0.3, 0.42]} />
        <meshStandardMaterial color="#2b2e33" metalness={0.6} roughness={0.4} />
      </mesh>
      {[-0.03, 0.23].map((z) => (
        <mesh key={z} position={[0.45, PT + 0.44, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.08, 0.08, 0.22, 20]} />
          <meshStandardMaterial color="#b8733a" metalness={0.85} roughness={0.32} />
        </mesh>
      ))}
      {/* Spring arm + armature + hammer ball */}
      <group ref={hammerRef} position={HAMMER_PIVOT} rotation={[0, 0, HAMMER_REST]}>
        <mesh position={[0, (HAMMER_LEN - 0.07) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, HAMMER_LEN - 0.07, 10]} />
          <meshStandardMaterial color="#c7ccd2" metalness={0.95} roughness={0.2} />
        </mesh>
        <mesh position={[-0.02, 0.32, 0]} castShadow>
          <boxGeometry args={[0.04, 0.16, 0.34]} />
          <meshStandardMaterial color="#6b7178" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh position={[0, HAMMER_LEN - 0.07, 0]} castShadow>
          <sphereGeometry args={[0.07, 20, 20]} />
          <meshStandardMaterial color="#4b5057" metalness={0.9} roughness={0.25} />
        </mesh>
      </group>
      {/* Spring bracket at the arm's foot */}
      <mesh position={[HAMMER_PIVOT.x, PT + 0.15, HAMMER_PIVOT.z]} castShadow>
        <boxGeometry args={[0.12, 0.1, 0.16]} />
        <meshStandardMaterial color="#2b2e33" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* ================= DC supply for the bell, wired through the plate ================= */}
      <RoundedBox args={[0.75, 0.5, 0.45]} radius={0.04} smoothness={3} position={[-2.68, T + 0.25, 0.42]} castShadow receiveShadow>
        <meshStandardMaterial color="#1f2a37" roughness={0.55} />
      </RoundedBox>
      <mesh position={[-2.68, T + 0.3, 0.646]}>
        <planeGeometry args={[0.5, 0.16]} />
        <meshStandardMaterial color="#e8b931" roughness={0.5} />
      </mesh>
      {[
        { x: -2.78, c: '#d32f2f' },
        { x: -2.58, c: '#151515' },
      ].map((p) => (
        <mesh key={p.x} position={[p.x, T + 0.53, 0.42]}>
          <cylinderGeometry args={[0.045, 0.045, 0.07, 16]} />
          <meshStandardMaterial color={p.c} roughness={0.4} />
        </mesh>
      ))}
      <mesh geometry={wireGeometries[0]} castShadow>
        <meshStandardMaterial color="#c62828" roughness={0.5} />
      </mesh>
      <mesh geometry={wireGeometries[1]} castShadow>
        <meshStandardMaterial color="#1a1a1a" roughness={0.5} />
      </mesh>
      {/* Electrical feed-through on the plate rim */}
      <mesh position={[-1.97, PLATE_MID, 0.28]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, 0.08, 16]} />
        <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.3} />
      </mesh>

      {/* ================= Valve, gauge, hose and pump ================= */}
      <mesh position={[2.15, PLATE_MID, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.55, 16]} />
        <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.28} />
      </mesh>
      {/* Tee + valve handle */}
      <mesh position={[2.35, PLATE_MID, 0]} castShadow>
        <boxGeometry args={[0.18, 0.18, 0.18]} />
        <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.3} />
      </mesh>
      <mesh position={[2.35, PLATE_MID, 0.18]} rotation={[0, 0, vacuumOn ? 0 : Math.PI / 2]}>
        <boxGeometry args={[0.3, 0.05, 0.05]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.45} />
      </mesh>
      {/* Gauge stem and dial */}
      <mesh position={[2.35, (PLATE_MID + PT + 0.7) / 2, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, PT + 0.7 - PLATE_MID, 12]} />
        <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.3} />
      </mesh>
      <group position={[2.35, PT + 1.05, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.4, 0.4, 0.16, 48]} />
          <meshStandardMaterial color="#d5dae0" metalness={1} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0, 0.081]}>
          <circleGeometry args={[0.35, 48]} />
          <meshStandardMaterial map={gaugeFace} roughness={0.5} />
        </mesh>
        <group ref={needleRef} position={[0, 0, 0.09]}>
          <mesh position={[0.13, 0, 0]}>
            <boxGeometry args={[0.28, 0.018, 0.006]} />
            <meshStandardMaterial color="#c62828" roughness={0.4} />
          </mesh>
        </group>
        <mesh position={[0, 0, 0.095]}>
          <cylinderGeometry args={[0.025, 0.025, 0.02, 12]} />
          <meshStandardMaterial color="#222" />
        </mesh>
        <mesh position={[0, 0, 0.11]}>
          <circleGeometry args={[0.36, 48]} />
          <meshPhysicalMaterial {...glassProps} opacity={0.12} />
        </mesh>
      </group>
      <LabLabel
        position={[2.35, PT + 1.72, 0]}
        text={`Manometer: ${kpa.toFixed(1).replace('.', ',')} kPa`}
        color="#334155"
        fontSize={0.2}
      />

      {/* Vacuum hose */}
      <mesh geometry={hoseGeometry} castShadow>
        <meshStandardMaterial color="#1b1c1f" roughness={0.75} />
      </mesh>

      {/* Rotary vane pump */}
      <group position={[0, 0, -0.45]}>
        <mesh position={[4.05, T + 0.05, 0]} receiveShadow castShadow>
          <boxGeometry args={[2.2, 0.1, 0.85]} />
          <meshStandardMaterial color="#26292e" metalness={0.5} roughness={0.5} />
        </mesh>
        <RoundedBox args={[1.05, 0.9, 0.75]} radius={0.08} smoothness={4} position={[3.55, T + 0.55, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#2f5d8a" roughness={0.45} metalness={0.2} clearcoat={0.5} clearcoatRoughness={0.3} />
        </RoundedBox>
        {/* Inlet nipple */}
        <mesh position={[3.5, T + 1.1, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 0.2, 16]} />
          <meshStandardMaterial color="#c9a24a" metalness={1} roughness={0.3} />
        </mesh>
        {/* Oil sight glass */}
        <mesh position={[3.4, T + 0.36, 0.38]}>
          <circleGeometry args={[0.09, 24]} />
          <meshStandardMaterial color="#d9a21b" emissive="#7a5200" emissiveIntensity={0.4} roughness={0.15} />
        </mesh>
        {/* Power LED */}
        <mesh position={[3.82, T + 0.82, 0.38]}>
          <circleGeometry args={[0.035, 16]} />
          <meshStandardMaterial ref={pumpLedRef} color="#14532d" emissive="#22c55e" emissiveIntensity={0} />
        </mesh>
        {/* Motor */}
        <mesh position={[4.5, T + 0.47, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.36, 0.36, 0.85, 40]} />
          <meshStandardMaterial color="#8f99a4" metalness={0.75} roughness={0.38} normalMap={metal.normalMap} />
        </mesh>
        {/* Cooling fins */}
        {[-0.3, -0.15, 0, 0.15, 0.3].map((dx) => (
          <mesh key={dx} position={[4.5 + dx, T + 0.47, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.365, 0.018, 8, 40]} />
            <meshStandardMaterial color="#7b858f" metalness={0.75} roughness={0.4} />
          </mesh>
        ))}
        {/* Fan cover with spinning fan behind the grille */}
        <mesh position={[4.97, T + 0.47, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.37, 0.37, 0.1, 40, 1, true]} />
          <meshStandardMaterial color="#2b2e33" metalness={0.5} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
        <group ref={fanRef} position={[4.99, T + 0.47, 0]}>
          {[0, 1, 2, 3, 4].map((i) => (
            <mesh key={i} rotation={[(i / 5) * Math.PI * 2, 0, 0]} position={[0, 0, 0]}>
              <boxGeometry args={[0.02, 0.6, 0.09]} />
              <meshStandardMaterial color="#e0e3e7" roughness={0.5} />
            </mesh>
          ))}
        </group>
        {[0.12, 0.2, 0.28].map((r) => (
          <mesh key={r} position={[5.02, T + 0.47, 0]} rotation={[0, Math.PI / 2, 0]}>
            <torusGeometry args={[r, 0.012, 6, 40]} />
            <meshStandardMaterial color="#1b1d21" metalness={0.5} roughness={0.5} />
          </mesh>
        ))}
        {/* Carry handle */}
        <mesh position={[3.55, T + 1.0, 0]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.2, 0.03, 10, 24, Math.PI]} />
          <meshStandardMaterial color="#1b1c1f" roughness={0.6} />
        </mesh>
      </group>
      <LabLabel
        position={[4.1, T + 1.85, -0.45]}
        text={vacuumOn ? 'Pompa vakum: MENYALA' : 'Pompa vakum: mati'}
        color={vacuumOn ? '#be123c' : '#475569'}
        fontSize={0.2}
      />

      {/* ================= Air molecules & sound ================= */}
      <instancedMesh ref={moleculesRef} args={[undefined, undefined, MOLECULES]} frustumCulled={false}>
        <sphereGeometry args={[0.032, 10, 10]} />
        <meshStandardMaterial color="#7dd3fc" emissive="#0ea5e9" emissiveIntensity={0.25} roughness={0.4} />
      </instancedMesh>

      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={`ring-${i}`}
          ref={(el) => {
            if (el) ringsRef.current[i] = el;
          }}
          position={[GONG_X, GONG_Y, 0.25]}
          rotation={[0, 0, -Math.PI / 6]}
        >
          <torusGeometry args={[1, 0.012, 6, 96, (4 * Math.PI) / 3]} />
          <meshBasicMaterial color="#0ea5e9" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}

      {/* ================= Bell jar (drawn after the interior) ================= */}
      <mesh geometry={jarGeometry} position={[0, PT, 0]} renderOrder={2}>
        <meshPhysicalMaterial {...glassProps} />
      </mesh>
      {/* Ground, thickened rim */}
      <mesh position={[0, PT + 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={2}>
        <torusGeometry args={[JAR_R, 0.05, 12, 96]} />
        <meshPhysicalMaterial {...glassProps} roughness={0.55} opacity={0.5} />
      </mesh>
      {/* Knob */}
      <mesh position={[0, PT + JAR_WALL_H + JAR_DOME_H + 0.08, 0]} renderOrder={2}>
        <cylinderGeometry args={[0.1, 0.13, 0.16, 24]} />
        <meshPhysicalMaterial {...glassProps} opacity={0.45} />
      </mesh>
      <mesh position={[0, PT + JAR_WALL_H + JAR_DOME_H + 0.25, 0]} renderOrder={2}>
        <sphereGeometry args={[0.17, 32, 24]} />
        <meshPhysicalMaterial {...glassProps} opacity={0.45} />
      </mesh>

      {/* ================= Labels ================= */}
      <LabLabel
        position={[0, PT + JAR_WALL_H + JAR_DOME_H + 0.75, 0]}
        text={isVacuum ? 'Hampa udara: bunyi tidak merambat' : 'Ada udara: bunyi bel terdengar'}
        color={isVacuum ? '#be123c' : '#047857'}
        fontSize={0.26}
      />
      {showTools && (
        <>
          <LabLabel position={[-2.75, PT + 1.25, 0.45]} text="Bel listrik (tetap bergetar)" color="#92400e" fontSize={0.19} />
          <LabLabel
            position={[-2.75, PT + 0.95, 0.45]}
            text={`Molekul udara: ${Math.round(airDensity * 100)}%`}
            color="#0369a1"
            fontSize={0.19}
          />
        </>
      )}
    </group>
  );
};
