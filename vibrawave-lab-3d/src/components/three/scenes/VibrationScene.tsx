import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { SteelMaterial, useWood } from '../labParts';
import { useVibra } from '../../../store/VibraContext';
import { computePendulum, computeRuler, computeSpring } from '../../../physics/waveEngine';

const T = TABLE_TOP_Y;
const PIVOT_Y = 2.65;
const STAND_X = -1.6;
const ARM_Y = PIVOT_Y + 0.12;

function useCanvasTex(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, deps: unknown[]) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) draw(ctx);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, deps);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

// ---------------------------------------------------------------------------
// Helical spring whose length can be rewritten every frame without stretching the wire
// ---------------------------------------------------------------------------
const SPRING_COILS = 12;
const SPRING_R = 0.2;
const WIRE_R = 0.024;
const SPRING_LEAD = 0.12;
const SPRING_SAMPLES = 12 * 28 + 1;
const SPRING_RADIAL = 8;

function createSpring() {
  const ring = SPRING_RADIAL + 1;
  const total = SPRING_SAMPLES + 4; // + straight leads at both ends
  const positions = new Float32Array(total * ring * 3);
  const normals = new Float32Array(total * ring * 3);
  const index: number[] = [];
  for (let i = 0; i < total - 1; i++) {
    for (let j = 0; j < SPRING_RADIAL; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(index);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -2, 0), 6);

  const centre = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const bin = new THREE.Vector3();
  const put = (i: number) => {
    for (let j = 0; j < ring; j++) {
      const a = (j / SPRING_RADIAL) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const nx = nrm.x * c + bin.x * s;
      const ny = nrm.y * c + bin.y * s;
      const nz = nrm.z * c + bin.z * s;
      const k = (i * ring + j) * 3;
      positions[k] = centre.x + nx * WIRE_R;
      positions[k + 1] = centre.y + ny * WIRE_R;
      positions[k + 2] = centre.z + nz * WIRE_R;
      normals[k] = nx;
      normals[k + 1] = ny;
      normals[k + 2] = nz;
    }
  };

  /** Spring from y = 0 (top hook) down to y = -length (bottom hook). */
  const update = (length: number) => {
    const body = Math.max(0.3, length - SPRING_LEAD * 2);
    const turns = SPRING_COILS * Math.PI * 2;
    const dy = body / turns; // dy/dθ
    let i = 0;
    // Top lead: straight down the axis, then out to the coil radius
    const lead = (y: number, x: number) => {
      centre.set(x, y, 0);
      tan.set(0, -1, 0);
      nrm.set(1, 0, 0);
      bin.set(0, 0, 1);
      put(i++);
    };
    lead(0, 0);
    lead(-SPRING_LEAD * 0.6, 0);
    for (let s = 0; s < SPRING_SAMPLES; s++) {
      const th = (s / (SPRING_SAMPLES - 1)) * turns;
      centre.set(SPRING_R * Math.cos(th), -SPRING_LEAD - dy * th, SPRING_R * Math.sin(th));
      tan.set(-SPRING_R * Math.sin(th), -dy, SPRING_R * Math.cos(th)).normalize();
      nrm.set(Math.cos(th), 0, Math.sin(th));
      bin.crossVectors(tan, nrm).normalize();
      nrm.crossVectors(bin, tan).normalize();
      put(i++);
    }
    lead(-length + SPRING_LEAD * 0.6, 0);
    lead(-length, 0);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  };
  return { geometry, update };
}

// ---------------------------------------------------------------------------
// Cantilever ruler: a thin plank whose vertices follow the first bending mode
// ---------------------------------------------------------------------------
const RULER_CM = 50;
const UNIT_PER_CM = 0.13;
const RULER_LEN = RULER_CM * UNIT_PER_CM;
const RULER_W = 0.42;
const RULER_T = 0.025;
const BLOCK_H = 1.8;
const EDGE_X = -0.3;
const RULER_Y = T + BLOCK_H + RULER_T / 2;

/** Static cantilever deflection shape, 0 at the clamp and 1 at the tip. */
const modeShape = (u: number) => (u * u * (3 - u)) / 2;
const modeSlope = (u: number) => (3 * u * (2 - u)) / 2; // d(shape)/du

export const VibrationScene: React.FC = () => {
  const {
    vibrationObject,
    pendulumLength,
    pendulumMass,
    springK,
    rulerLengthCm,
    vibAmplitude,
    showTools,
    simTimeRef,
    isPlaying,
    slowMo,
    stopwatchRunning,
    setStopwatchSec,
    setCycleCount,
  } = useVibra();
  const wood = useWood();

  const phys = useMemo(() => {
    if (vibrationObject === 'bandul') return computePendulum(pendulumLength);
    if (vibrationObject === 'pegas') return computeSpring(pendulumMass, springK);
    return computeRuler(rulerLengthCm);
  }, [vibrationObject, pendulumLength, pendulumMass, springK, rulerLengthCm]);

  const pendulumPivotRef = useRef<THREE.Group>(null);
  const springWeightRef = useRef<THREE.Group>(null);
  const trailDotRef = useRef<THREE.Mesh>(null);

  const lastPhaseRef = useRef<number>(0);
  const accumTimeRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);

  useEffect(() => {
    accumTimeRef.current = 0;
    lastPhaseRef.current = simTimeRef.current * phys.angularFreq;
  }, [vibrationObject, phys.angularFreq, simTimeRef]);

  // Pendulum
  const visualStringLen = 1.15 + ((pendulumLength - 0.4) / 1.6) * 2.25;
  const maxSwingRad = 0.12 + vibAmplitude * 0.42;
  const bobRadius = 0.2 + Math.cbrt(pendulumMass) * 0.07;

  // Spring
  const springRestLen = 1.65 + (pendulumMass / 2.0) * 0.45 - ((springK - 10) / 70) * 0.35;
  const springAmpUnits = 0.25 + vibAmplitude * 0.55;
  const spring = useMemo(() => createSpring(), []);
  useEffect(() => () => spring.geometry.dispose(), [spring]);
  useEffect(() => spring.update(springRestLen), [spring, springRestLen]);
  const discCount = Math.max(1, Math.min(20, Math.round(pendulumMass / 0.1)));
  const DISC_H = 0.035;

  // Ruler
  const overhang = rulerLengthCm * UNIT_PER_CM;
  const tipAmp = 0.18 + vibAmplitude * 0.52;
  const rulerGeo = useMemo(() => {
    const g = new THREE.BoxGeometry(RULER_LEN, RULER_T, RULER_W, 120, 1, 1);
    g.translate(-RULER_LEN / 2, 0, 0); // x from -RULER_LEN (clamped end) to 0 (free tip)
    (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    return { g, base: Float32Array.from(g.attributes.position.array as Float32Array) };
  }, []);
  useEffect(() => () => rulerGeo.g.dispose(), [rulerGeo]);

  useFrame((_, delta) => {
    const t = simTimeRef.current;
    const phase = t * phys.angularFreq;
    const disp = Math.cos(phase); // starts at +1 (titik A)

    if (stopwatchRunning && isPlaying) {
      const dt = Math.min(0.05, delta) * slowMo;
      accumTimeRef.current += dt;
      const completedCycles = Math.floor((phase - lastPhaseRef.current) / (Math.PI * 2));
      if (completedCycles > 0) {
        lastPhaseRef.current += completedCycles * Math.PI * 2;
        setCycleCount((c) => c + completedCycles);
      }
      lastUiSyncRef.current += delta;
      if (lastUiSyncRef.current >= 0.05) {
        lastUiSyncRef.current = 0;
        setStopwatchSec(accumTimeRef.current);
      }
    } else {
      lastPhaseRef.current = phase;
    }

    if (vibrationObject === 'bandul' && pendulumPivotRef.current) {
      const angle = -maxSwingRad * disp;
      pendulumPivotRef.current.rotation.z = angle;
      if (trailDotRef.current) {
        trailDotRef.current.position.set(
          Math.sin(angle) * visualStringLen,
          PIVOT_Y - Math.cos(angle) * visualStringLen,
          bobRadius + 0.06,
        );
      }
    }

    if (vibrationObject === 'pegas' && springWeightRef.current) {
      const currentLen = Math.max(0.75, springRestLen - springAmpUnits * disp);
      spring.update(currentLen);
      springWeightRef.current.position.y = PIVOT_Y - currentLen;
    }

    if (vibrationObject === 'penggaris') {
      const tip = tipAmp * disp;
      const p = rulerGeo.g.attributes.position as THREE.BufferAttribute;
      const b = rulerGeo.base;
      for (let i = 0; i < p.count; i++) {
        const x = b[i * 3];
        const yl = b[i * 3 + 1];
        const z = b[i * 3 + 2];
        // Distance from the clamp edge along the free part (x = 0 is the tip, the edge at -overhang).
        const u = THREE.MathUtils.clamp((x + overhang) / overhang, 0, 1);
        const slope = (tip / overhang) * modeSlope(u);
        p.setXYZ(i, x - yl * Math.sin(Math.atan(slope)), tip * modeShape(u) + yl * Math.cos(Math.atan(slope)), z);
      }
      p.needsUpdate = true;
      rulerGeo.g.computeVertexNormals();
    }
  });

  const pendulumArcPoints = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let i = -24; i <= 24; i++) {
      const a = (i / 24) * maxSwingRad;
      pts.push([Math.sin(a) * visualStringLen, PIVOT_Y - Math.cos(a) * visualStringLen, 0]);
    }
    return pts;
  }, [maxSwingRad, visualStringLen]);

  // Protractor face (0° straight down, 90° each side)
  const protractor = useCanvasTex(
    512,
    256,
    (ctx) => {
      const cx = 256;
      const cy = 0;
      const R = 250;
      ctx.clearRect(0, 0, 512, 256);
      ctx.fillStyle = 'rgba(230,240,250,0.28)';
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,30,45,0.85)';
      ctx.fillStyle = 'rgba(20,30,45,0.85)';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let d = -90; d <= 90; d++) {
        const a = Math.PI / 2 + (d * Math.PI) / 180;
        const major = d % 10 === 0;
        const mid = d % 5 === 0;
        const len = major ? 26 : mid ? 18 : 10;
        ctx.lineWidth = major ? 2.2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        ctx.lineTo(cx + Math.cos(a) * (R - len), cy + Math.sin(a) * (R - len));
        ctx.stroke();
        if (major && Math.abs(d) <= 80) ctx.fillText(`${Math.abs(d)}`, cx + Math.cos(a) * (R - 44), cy + Math.sin(a) * (R - 44));
      }
    },
    [],
  );

  // Steel ruler print: 0 at the free tip so the reading at the block edge equals L
  const rulerPrint = useCanvasTex(
    4096,
    128,
    (ctx) => {
      const W = 4096;
      const H = 128;
      ctx.fillStyle = '#c9ced4';
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 1200; i++) {
        ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`;
        ctx.fillRect(Math.random() * W, Math.random() * H, 30 + Math.random() * 120, 1);
      }
      ctx.fillStyle = '#16181b';
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let mm = 0; mm <= RULER_CM * 10; mm++) {
        const x = W - (mm / (RULER_CM * 10)) * W; // tip is at u = 1 (right)
        const len = mm % 10 === 0 ? 46 : mm % 5 === 0 ? 32 : 18;
        ctx.fillRect(Math.max(0, x - 1), 0, 2, len);
        if (mm % 10 === 0 && mm > 0 && mm < RULER_CM * 10) ctx.fillText(`${mm / 10}`, x, 76);
      }
    },
    [],
  );

  // Metre stick next to the spring
  const stickPrint = useCanvasTex(
    96,
    2048,
    (ctx) => {
      ctx.fillStyle = '#efe6cf';
      ctx.fillRect(0, 0, 96, 2048);
      ctx.fillStyle = '#1b1b1b';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      for (let cm = 0; cm <= 100; cm++) {
        const y = (cm / 100) * 2048;
        const len = cm % 10 === 0 ? 40 : cm % 5 === 0 ? 28 : 16;
        ctx.fillRect(0, Math.min(2046, y), len, 2);
        if (cm % 10 === 0 && cm > 0 && cm < 100) ctx.fillText(`${cm}`, 46, y);
      }
    },
    [],
  );

  const standHeight = ARM_Y + 0.4 - T;
  const weightTopOffset = 0.1; // hanger hook length below the spring's end
  const stackTop = -weightTopOffset - 0.2;
  const springEqY = PIVOT_Y - springRestLen + stackTop - (discCount * DISC_H) / 2;

  return (
    <group>
      {/* ================= Retort stand (pendulum & spring) ================= */}
      {vibrationObject !== 'penggaris' && (
        <group>
          <RoundedBox args={[2.6, 0.16, 1.6]} radius={0.05} smoothness={4} position={[STAND_X + 0.75, T + 0.09, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial color="#2f3b4a" roughness={0.55} metalness={0.3} clearcoat={0.35} clearcoatRoughness={0.4} />
          </RoundedBox>
          {[-1, 1].flatMap((sx) =>
            [-1, 1].map((sz) => (
              <mesh key={`${sx}${sz}`} position={[STAND_X + 0.75 + sx * 1.15, T + 0.006, sz * 0.68]}>
                <cylinderGeometry args={[0.07, 0.07, 0.012, 16]} />
                <meshStandardMaterial color="#111" roughness={0.9} />
              </mesh>
            )),
          )}
          <mesh position={[STAND_X, T + 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.12, 0.08, 6]} />
            <SteelMaterial roughness={0.3} />
          </mesh>
          <mesh position={[STAND_X, T + standHeight / 2 + 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, standHeight, 24]} />
            <SteelMaterial roughness={0.22} />
          </mesh>
          {/* Boss head with thumbscrews */}
          <RoundedBox args={[0.26, 0.3, 0.26]} radius={0.03} smoothness={3} position={[STAND_X, ARM_Y, 0]} castShadow>
            <meshStandardMaterial color="#9aa3ad" metalness={0.85} roughness={0.4} />
          </RoundedBox>
          {[
            { p: [STAND_X - 0.2, ARM_Y + 0.06, 0] as [number, number, number], r: [0, 0, Math.PI / 2] as [number, number, number] },
            { p: [STAND_X, ARM_Y - 0.06, 0.2] as [number, number, number], r: [Math.PI / 2, 0, 0] as [number, number, number] },
          ].map((s, i) => (
            <group key={i} position={s.p} rotation={s.r}>
              <mesh>
                <cylinderGeometry args={[0.025, 0.025, 0.14, 10]} />
                <SteelMaterial />
              </mesh>
              <mesh position={[0, 0.09, 0]} castShadow>
                <cylinderGeometry args={[0.07, 0.07, 0.05, 12]} />
                <meshStandardMaterial color="#17191c" roughness={0.6} />
              </mesh>
            </group>
          ))}
          {/* Arm */}
          <mesh position={[(STAND_X + 0.25) / 2, ARM_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.038, 0.038, 0.25 - STAND_X, 18]} />
            <SteelMaterial roughness={0.22} />
          </mesh>
          {/* Split clamp / hook block at the end of the arm */}
          <RoundedBox args={[0.14, 0.18, 0.2]} radius={0.02} smoothness={3} position={[0, ARM_Y - 0.04, 0]} castShadow>
            <meshStandardMaterial color="#1f2328" metalness={0.4} roughness={0.5} />
          </RoundedBox>
          <mesh position={[0, PIVOT_Y - 0.02, 0]}>
            <torusGeometry args={[0.035, 0.01, 8, 20]} />
            <SteelMaterial />
          </mesh>
        </group>
      )}

      {/* ================= Simple pendulum ================= */}
      {vibrationObject === 'bandul' && (
        <group>
          {showTools && (
            <mesh position={[0, PIVOT_Y, -0.06]} renderOrder={1}>
              <planeGeometry args={[1.9, 0.95]} />
              <meshBasicMaterial map={protractor} transparent depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          )}
          <group ref={pendulumPivotRef} position={[0, PIVOT_Y, 0]}>
            <mesh position={[0, -(visualStringLen - bobRadius) / 2, 0]} castShadow>
              <cylinderGeometry args={[0.007, 0.007, visualStringLen - bobRadius, 8]} />
              <meshStandardMaterial color="#f1f0ea" roughness={0.6} />
            </mesh>
            <mesh position={[0, -visualStringLen + bobRadius + 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.035, 0.01, 8, 20]} />
              <SteelMaterial />
            </mesh>
            <mesh position={[0, -visualStringLen, 0]} castShadow>
              <sphereGeometry args={[bobRadius, 48, 32]} />
              <meshPhysicalMaterial color="#d6a44e" metalness={1} roughness={0.16} clearcoat={0.6} clearcoatRoughness={0.1} />
            </mesh>
          </group>

          {showTools && (
            <group>
              <Line
                points={[
                  [0, PIVOT_Y, 0],
                  [0, PIVOT_Y - visualStringLen - 0.45, 0],
                ]}
                color="#0284c7"
                lineWidth={1.4}
                dashed
                dashSize={0.12}
                gapSize={0.08}
              />
              <Line points={pendulumArcPoints} color="#0ea5e9" lineWidth={1.8} />
              {[
                { s: -1, c: '#ea580c', t: 'A' },
                { s: 1, c: '#059669', t: 'B' },
              ].map((p) => {
                const x = p.s * Math.sin(maxSwingRad) * visualStringLen;
                const y = PIVOT_Y - Math.cos(maxSwingRad) * visualStringLen;
                return (
                  <group key={p.t}>
                    <mesh position={[x, y, 0]}>
                      <sphereGeometry args={[0.05, 16, 16]} />
                      <meshBasicMaterial color={p.c} />
                    </mesh>
                    <LabLabel position={[x + p.s * (bobRadius + 0.3), y, 0]} text={p.t} color={p.c} fontSize={0.3} />
                  </group>
                );
              })}
              <LabLabel position={[0, PIVOT_Y - visualStringLen - bobRadius - 0.3, 0]} text="O (setimbang)" color="#0369a1" fontSize={0.24} />
              <LabLabel
                position={[0.95, PIVOT_Y - 0.2, 0]}
                text={`θ maks = ${Math.round((maxSwingRad * 180) / Math.PI)}°`}
                color="#334155"
                fontSize={0.2}
              />
              <mesh ref={trailDotRef}>
                <sphereGeometry args={[0.045, 12, 12]} />
                <meshBasicMaterial color="#ef4444" />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* ================= Spring with slotted masses ================= */}
      {vibrationObject === 'pegas' && (
        <group>
          <group position={[0, PIVOT_Y, 0]}>
            <mesh geometry={spring.geometry} castShadow>
              <meshPhysicalMaterial color="#c9ced4" metalness={1} roughness={0.25} clearcoat={0.3} />
            </mesh>
          </group>

          <group ref={springWeightRef} position={[0, PIVOT_Y - springRestLen, 0]}>
            {/* Hanger hook, rod and base */}
            <mesh position={[0, -0.03, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.045, 0.012, 8, 20]} />
              <SteelMaterial />
            </mesh>
            <mesh position={[0, -(weightTopOffset + discCount * DISC_H + 0.25) / 2 - 0.05, 0]} castShadow>
              <cylinderGeometry args={[0.018, 0.018, weightTopOffset + discCount * DISC_H + 0.25, 10]} />
              <SteelMaterial />
            </mesh>
            {Array.from({ length: discCount }).map((_, i) => (
              <group key={i} position={[0, stackTop - i * DISC_H, 0]}>
                <mesh castShadow receiveShadow>
                  <cylinderGeometry args={[0.24, 0.24, DISC_H * 0.94, 40]} />
                  <meshPhysicalMaterial color="#c99a46" metalness={1} roughness={0.28} clearcoat={0.4} />
                </mesh>
                {/* Slot */}
                <mesh position={[0, 0, 0.14]} rotation={[0, (i % 2) * 0.25, 0]}>
                  <boxGeometry args={[0.05, DISC_H * 0.96, 0.22]} />
                  <meshStandardMaterial color="#2a2118" roughness={0.9} />
                </mesh>
              </group>
            ))}
            <mesh position={[0, stackTop - discCount * DISC_H - 0.02, 0]} castShadow>
              <cylinderGeometry args={[0.27, 0.27, 0.04, 40]} />
              <SteelMaterial roughness={0.3} />
            </mesh>
          </group>

          {showTools && (
            <group>
              {/* Metre stick on its own foot */}
              <mesh position={[0.95, (T + ARM_Y) / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.16, ARM_Y - T, 0.03]} />
                <meshStandardMaterial attach="material-0" color="#d8ccad" />
                <meshStandardMaterial attach="material-1" color="#d8ccad" />
                <meshStandardMaterial attach="material-2" color="#d8ccad" />
                <meshStandardMaterial attach="material-3" color="#d8ccad" />
                <meshStandardMaterial attach="material-4" map={stickPrint} roughness={0.7} />
                <meshStandardMaterial attach="material-5" color="#d8ccad" />
              </mesh>
              <mesh position={[0.95, T + 0.04, 0]} castShadow>
                <boxGeometry args={[0.5, 0.08, 0.4]} />
                <meshStandardMaterial color="#1f2328" roughness={0.6} />
              </mesh>
              {[
                { y: springEqY + springAmpUnits, c: '#ea580c', t: 'A (atas)' },
                { y: springEqY, c: '#0369a1', t: 'O (setimbang)' },
                { y: springEqY - springAmpUnits, c: '#059669', t: 'B (bawah)' },
              ].map((m) => (
                <group key={m.t}>
                  <Line
                    points={[
                      [0.3, m.y, 0],
                      [0.87, m.y, 0.02],
                    ]}
                    color={m.c}
                    lineWidth={1.6}
                    dashed
                    dashSize={0.06}
                    gapSize={0.04}
                  />
                  <LabLabel position={[2.05, m.y, 0]} text={m.t} color={m.c} fontSize={0.22} />
                </group>
              ))}
            </group>
          )}
        </group>
      )}

      {/* ================= Steel ruler clamped on a block ================= */}
      {vibrationObject === 'penggaris' && (
        <group>
          <RoundedBox
            args={[5.6, BLOCK_H, 1.8]}
            radius={0.04}
            smoothness={3}
            position={[EDGE_X - 2.8, T + BLOCK_H / 2, 0]}
            castShadow
            receiveShadow
          >
            <meshPhysicalMaterial map={wood} color="#b9865a" roughness={0.55} clearcoat={0.3} clearcoatRoughness={0.4} />
          </RoundedBox>

          {/* Ruler: slides so that L hangs over the edge */}
          <group position={[EDGE_X + overhang, RULER_Y, 0]}>
            <mesh geometry={rulerGeo.g} castShadow receiveShadow>
              <meshStandardMaterial attach="material-0" color="#aeb4bb" metalness={0.9} roughness={0.3} />
              <meshStandardMaterial attach="material-1" color="#aeb4bb" metalness={0.9} roughness={0.3} />
              <meshPhysicalMaterial attach="material-2" map={rulerPrint} metalness={0.75} roughness={0.32} clearcoat={0.3} />
              <meshStandardMaterial attach="material-3" color="#aeb4bb" metalness={0.9} roughness={0.35} />
              <meshStandardMaterial attach="material-4" color="#aeb4bb" metalness={0.9} roughness={0.3} />
              <meshStandardMaterial attach="material-5" color="#aeb4bb" metalness={0.9} roughness={0.3} />
            </mesh>
          </group>

          {/* Hold-down bar screwed into the block, pressing the ruler just behind the edge */}
          <group position={[EDGE_X - 0.4, RULER_Y + RULER_T / 2, 0]}>
            <RoundedBox args={[0.32, 0.09, 1.4]} radius={0.02} smoothness={3} position={[0, 0.045, 0]} castShadow>
              <meshStandardMaterial color="#2a2e34" metalness={0.7} roughness={0.38} />
            </RoundedBox>
            {[-0.55, 0.55].map((z) => (
              <group key={z} position={[0, 0, z]}>
                <mesh position={[0, 0.16, 0]} castShadow>
                  <cylinderGeometry args={[0.03, 0.03, 0.18, 12]} />
                  <SteelMaterial roughness={0.3} />
                </mesh>
                <mesh position={[0, 0.25, 0]} castShadow>
                  <cylinderGeometry args={[0.1, 0.1, 0.07, 10]} />
                  <meshStandardMaterial color="#17191c" roughness={0.55} />
                </mesh>
              </group>
            ))}
          </group>

          {showTools && (
            <group position={[EDGE_X + overhang + 0.35, RULER_Y, 0]}>
              <Line
                points={[
                  [0, tipAmp, 0],
                  [0, -tipAmp, 0],
                ]}
                color="#0284c7"
                lineWidth={1.8}
              />
              {[
                { y: tipAmp, c: '#ea580c', t: 'A' },
                { y: 0, c: '#0369a1', t: 'O (setimbang)' },
                { y: -tipAmp, c: '#059669', t: 'B' },
              ].map((m) => (
                <group key={m.t}>
                  <Line
                    points={[
                      [-0.1, m.y, 0],
                      [0.1, m.y, 0],
                    ]}
                    color={m.c}
                    lineWidth={1.8}
                  />
                  <LabLabel position={[m.t.length > 2 ? 0.95 : 0.3, m.y, 0]} text={m.t} color={m.c} fontSize={m.t.length > 2 ? 0.22 : 0.28} />
                </group>
              ))}
              <LabLabel
                position={[-overhang / 2 - 0.35, -0.45, 0.4]}
                text={`L = ${rulerLengthCm} cm`}
                color="#92400e"
                fontSize={0.22}
              />
            </group>
          )}
        </group>
      )}
    </group>
  );
};
