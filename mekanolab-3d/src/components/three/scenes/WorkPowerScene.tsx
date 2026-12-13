import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useMekano } from '../../../store/MekanoContext';
import { computePowerComparison, computeWorkScenario } from '../../../physics/mekanoEngine';
import { createLcdTexture, getGranularMaps } from '../pbr/textures';
import {
  BrassMaterial,
  CastIronMaterial,
  ChromeMaterial,
  GLASS_RENDER_ORDER,
  Glass,
  GroovedPulleySheave,
  MachinedWeight,
  OakWoodMaterial,
  OpticalMetalMaterial,
  OpticalRail,
  PaintMaterial,
  Rod,
  RubberMaterial,
  SteelMaterial,
} from '../labMaterials';
import { TABLE_TOP_Y } from '../SceneViewport';
import { ForceVector3D } from '../ForceVector3D';
import { LabLabel } from '../LabLabel';
import { MeasuringTools3D } from '../MeasuringTools3D';

/**
 * Framed laboratory hardwood cargo crate with timber rails, diagonal cross-brace,
 * brass corner L-brackets, and riveted handles.
 */
const FramedLabCrate: React.FC<{ position?: [number, number, number] }> = ({ position = [0, 0.22, 0] }) => {
  const w = 1.02;
  const h = 0.78;
  const d = 0.84;
  return (
    <group position={position}>
      {/* Inner slatted oak body */}
      <RoundedBox args={[w - 0.06, h - 0.06, d - 0.06]} radius={0.02} smoothness={2} castShadow receiveShadow>
        <OakWoodMaterial repeat={[1.4, 1.1]} color="#d8b992" />
      </RoundedBox>
      {/* Horizontal plank seam grooves on front & back */}
      {[-0.16, 0.16].map((gy) =>
        [-1, 1].map((sz) => (
          <mesh key={`${gy}-${sz}`} position={[0, gy, sz * (d / 2 - 0.025)]}>
            <boxGeometry args={[w - 0.12, 0.015, 0.015]} />
            <meshStandardMaterial color="#5c3e22" roughness={0.9} />
          </mesh>
        )),
      )}
      {/* Outer hardwood timber frame posts (4 vertical corners) */}
      {[-w / 2 + 0.04, w / 2 - 0.04].map((x) =>
        [-d / 2 + 0.04, d / 2 - 0.04].map((z) => (
          <mesh key={`v-${x}-${z}`} position={[x, 0, z]} castShadow receiveShadow>
            <boxGeometry args={[0.085, h + 0.01, 0.085]} />
            <OakWoodMaterial repeat={[0.3, 1.2]} color="#9d744a" />
          </mesh>
        )),
      )}
      {/* Top & bottom horizontal perimeter timber rails */}
      {[-h / 2 + 0.04, h / 2 - 0.04].map((y) => (
        <group key={`h-${y}`} position={[0, y, 0]}>
          {[-d / 2 + 0.035, d / 2 - 0.035].map((z) => (
            <mesh key={`hz-${z}`} position={[0, 0, z]} castShadow>
              <boxGeometry args={[w + 0.01, 0.08, 0.075]} />
              <OakWoodMaterial repeat={[1.5, 0.25]} color="#9d744a" />
            </mesh>
          ))}
          {[-w / 2 + 0.035, w / 2 - 0.035].map((x) => (
            <mesh key={`hx-${x}`} position={[x, 0, 0]} castShadow>
              <boxGeometry args={[0.075, 0.08, d + 0.01]} />
              <OakWoodMaterial repeat={[0.25, 1.2]} color="#9d744a" />
            </mesh>
          ))}
        </group>
      ))}
      {/* Diagonal front & back reinforcement brace */}
      {[-1, 1].map((sz) => (
        <mesh key={`diag-${sz}`} position={[0, 0, sz * (d / 2 - 0.018)]} rotation={[0, 0, 0.62]} castShadow>
          <boxGeometry args={[0.92, 0.068, 0.03]} />
          <OakWoodMaterial repeat={[1.2, 0.2]} color="#a97f53" />
        </mesh>
      ))}
      {/* 8 Brass Corner L-Brackets */}
      {[-w / 2 + 0.03, w / 2 - 0.03].map((x) =>
        [-h / 2 + 0.03, h / 2 - 0.03].map((y) =>
          [-d / 2 + 0.03, d / 2 - 0.03].map((z) => (
            <mesh key={`br-${x}-${y}-${z}`} position={[x, y, z]} castShadow>
              <boxGeometry args={[0.095, 0.095, 0.095]} />
              <BrassMaterial />
            </mesh>
          )),
        ),
      )}
      {/* Brushed Steel Top Spec Plate */}
      <mesh position={[0, h / 2 + 0.008, 0]}>
        <boxGeometry args={[0.38, 0.012, 0.22]} />
        <SteelMaterial roughness={0.28} />
      </mesh>
    </group>
  );
};

/**
 * Modul 1: Lab Usaha, Gaya & Daya (1A. Usaha W = F*s | 1B. Perbandingan Daya P = W/t)
 * Seluruh peralatan bertumpu di atas LabTable pada y = TABLE_TOP_Y (-2.2).
 */
export const WorkPowerScene: React.FC = () => {
  const {
    workSub,
    workScenario,
    pushForceN,
    angleDeg,
    frictionN,
    workMassKg,
    workDistanceM,
    powerHeightM,
    powerTimeSlowS,
    powerTimeFastS,
    isPlaying,
    simSpeed,
    stepNonce,
    showVectors,
    showTools,
  } = useMekano();

  const concreteMaps = useMemo(() => getGranularMaps('#747d88', 0.34, [3, 3]), []);

  const workRes = useMemo(
    () =>
      computeWorkScenario({
        scenario: workScenario,
        pushForceN,
        angleDeg,
        frictionN,
        massKg: workMassKg,
        distanceM: workDistanceM,
      }),
    [workScenario, pushForceN, angleDeg, frictionN, workMassKg, workDistanceM],
  );

  const powerRes = useMemo(
    () =>
      computePowerComparison({
        massKg: workMassKg,
        heightM: powerHeightM,
        timeSlowS: powerTimeSlowS,
        timeFastS: powerTimeFastS,
      }),
    [workMassKg, powerHeightM, powerTimeSlowS, powerTimeFastS],
  );

  const lcdSlow = useMemo(
    () => createLcdTexture(`${powerRes.powerSlowW} W`, `t = ${powerTimeSlowS} s`),
    [powerRes.powerSlowW, powerTimeSlowS],
  );
  const lcdFast = useMemo(
    () => createLcdTexture(`${powerRes.powerFastW} W`, `t = ${powerTimeFastS} s`),
    [powerRes.powerFastW, powerTimeFastS],
  );
  useEffect(() => () => lcdSlow.dispose(), [lcdSlow]);
  useEffect(() => () => lcdFast.dispose(), [lcdFast]);

  // Helical compression spring for wall-push load cell
  const wallSpringGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      const a = t * 5 * Math.PI * 2;
      pts.push(new THREE.Vector3(t * 0.42, Math.sin(a) * 0.08, Math.cos(a) * 0.08));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.016, 8, false);
  }, []);
  useEffect(() => () => wallSpringGeo.dispose(), [wallSpringGeo]);

  // Animation refs
  const progressRef = useRef(0);
  const clockRef = useRef(0);
  const movingGroupRef = useRef<THREE.Group>(null);
  const ribbonRef = useRef<THREE.Mesh>(null);
  const wheelRefs = useRef<THREE.Group[]>([]);
  const liftRopeRef = useRef<THREE.Mesh>(null);
  const slowWeightRef = useRef<THREE.Group>(null);
  const fastWeightRef = useRef<THREE.Group>(null);
  const slowRopeRef = useRef<THREE.Mesh>(null);
  const fastRopeRef = useRef<THREE.Mesh>(null);
  const slowSheaveRef = useRef<THREE.Group>(null);
  const fastSheaveRef = useRef<THREE.Group>(null);

  useEffect(() => {
    progressRef.current = 0;
    clockRef.current = 0;
  }, [workSub, workScenario, workDistanceM, pushForceN, frictionN, angleDeg, powerHeightM, powerTimeSlowS, powerTimeFastS]);

  useEffect(() => {
    if (stepNonce > 0) {
      progressRef.current = (progressRef.current + 0.12) % 1.01;
      clockRef.current += 0.6;
    }
  }, [stepNonce]);

  const RAIL_HEIGHT = 0.16;
  const RAIL_TOP_Y = TABLE_TOP_Y + RAIL_HEIGHT + 0.054; // top of cylindrical chrome rods (-1.986)

  const easeInOutCubic = (u: number) => {
    const x = Math.max(0, Math.min(1, u));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta) * simSpeed;
    if (isPlaying) {
      if (workSub === 'usaha') {
        const rate = workRes.actualDistanceM > 0 ? 0.16 : 0.9;
        progressRef.current = (progressRef.current + dt * rate) % 1;
        clockRef.current += dt;
      } else {
        const maxLiftDur = Math.max(powerTimeSlowS, powerTimeFastS) * 0.45;
        const totalCycle = maxLiftDur + 0.75 + 1.35 + 0.45;
        clockRef.current = (clockRef.current + dt) % totalCycle;
      }
    }

    if (workSub === 'usaha' && movingGroupRef.current) {
      // Smooth 4-stage ping-pong cycle: forward glide -> brief hold -> smooth return -> brief rest
      const c = progressRef.current;
      let p = 0;
      if (c < 0.48) {
        p = easeInOutCubic(c / 0.48);
      } else if (c < 0.6) {
        p = 1;
      } else if (c < 0.92) {
        p = 1 - easeInOutCubic((c - 0.6) / 0.32);
      } else {
        p = 0;
      }

      const distUnits = (workRes.actualDistanceM / 20) * 5.2;
      if (workScenario === 'dorong_tembok') {
        const vib = pushForceN > 5 ? Math.sin(clockRef.current * 24) * 0.01 : 0;
        movingGroupRef.current.position.set(1.12 + vib, RAIL_TOP_Y + 0.44, 0);
      } else if (workScenario === 'angkat_rak') {
        const liftY = TABLE_TOP_Y + 0.42 + (workRes.actualDistanceM / 20) * 1.95 * p;
        movingGroupRef.current.position.set(-0.35, liftY, 0);
        if (liftRopeRef.current) {
          const topAnchor = TABLE_TOP_Y + 3.08;
          const hookY = liftY + 0.42;
          const len = Math.max(0.08, topAnchor - hookY);
          liftRopeRef.current.scale.y = len;
          liftRopeRef.current.position.set(-0.35, hookY + len / 2, 0);
        }
      } else if (workScenario === 'bawa_buku') {
        const startX = -2.85;
        movingGroupRef.current.position.set(startX + distUnits * p, RAIL_TOP_Y + 0.34, 0);
        wheelRefs.current.forEach((w) => {
          if (w) w.rotation.z = -distUnits * p * 4.5;
        });
      } else {
        const startX = -2.85;
        movingGroupRef.current.position.set(startX + distUnits * p, RAIL_TOP_Y + 0.44, 0);
        wheelRefs.current.forEach((w) => {
          if (w) w.rotation.z = -distUnits * p * 4.5;
        });
      }
      if (ribbonRef.current && workScenario !== 'dorong_tembok' && workScenario !== 'angkat_rak') {
        const curLen = Math.max(0.02, distUnits * p);
        ribbonRef.current.scale.x = curLen;
        ribbonRef.current.position.x = -2.85 + curLen / 2;
      }
    }

    if (workSub === 'daya') {
      const durSlow = Math.max(0.5, powerTimeSlowS * 0.45);
      const durFast = Math.max(0.5, powerTimeFastS * 0.45);
      const maxLiftDur = Math.max(durSlow, durFast);
      const holdEnd = maxLiftDur + 0.75;
      const returnEnd = holdEnd + 1.35;
      const t = clockRef.current;

      let slowT: number;
      let fastT: number;
      if (t <= holdEnd) {
        slowT = easeInOutCubic(Math.min(1, t / durSlow));
        fastT = easeInOutCubic(Math.min(1, t / durFast));
      } else if (t <= returnEnd) {
        const ret = 1 - easeInOutCubic((t - holdEnd) / 1.35);
        slowT = ret;
        fastT = ret;
      } else {
        slowT = 0;
        fastT = 0;
      }

      const baseLiftY = TABLE_TOP_Y + 0.14;
      const maxLift = 0.7 + (powerHeightM / 10) * 2.05;
      const sheaveY = TABLE_TOP_Y + 3.42;

      const ySlow = baseLiftY + slowT * maxLift;
      const yFast = baseLiftY + fastT * maxLift;

      if (slowWeightRef.current) slowWeightRef.current.position.y = ySlow;
      if (fastWeightRef.current) fastWeightRef.current.position.y = yFast;

      const hookSlowY = ySlow + 0.62;
      const hookFastY = yFast + 0.62;
      if (slowRopeRef.current) {
        const len = Math.max(0.08, sheaveY - hookSlowY);
        slowRopeRef.current.scale.y = len;
        slowRopeRef.current.position.y = hookSlowY + len / 2;
      }
      if (fastRopeRef.current) {
        const len = Math.max(0.08, sheaveY - hookFastY);
        fastRopeRef.current.scale.y = len;
        fastRopeRef.current.position.y = hookFastY + len / 2;
      }

      if (slowSheaveRef.current) slowSheaveRef.current.rotation.y = -slowT * 8.5;
      if (fastSheaveRef.current) fastSheaveRef.current.rotation.y = -fastT * 8.5;
    }
  });

  if (workSub === 'daya') {
    const hNorm = 0.7 + (powerHeightM / 10) * 2.05;
    const gantryH = 3.85;
    const sheaveY = TABLE_TOP_Y + 3.42;
    const pSlowH = Math.min(2.2, Math.max(0.28, (powerRes.powerSlowW / 600) * 2.1));
    const pFastH = Math.min(2.2, Math.max(0.28, (powerRes.powerFastW / 600) * 2.1));

    const renderHoistGantry = (
      xPos: number,
      accent: string,
      title: string,
      weightRef: React.RefObject<THREE.Group | null>,
      ropeRef: React.RefObject<THREE.Mesh | null>,
      sheaveSpinRef: React.RefObject<THREE.Group | null>,
      lcdTex: THREE.CanvasTexture,
    ) => (
      <group position={[xPos, 0, 0]}>
        {[-0.88, 0.88].map((sx) => (
          <group key={sx} position={[sx, TABLE_TOP_Y, 0]}>
            <RoundedBox args={[0.52, 0.14, 0.92]} radius={0.03} smoothness={3} position={[0, 0.07, 0]} castShadow receiveShadow>
              <CastIronMaterial />
            </RoundedBox>
            <mesh position={[0, 0.17, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.12, 0.06, 6]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, gantryH / 2 + 0.06, 0]} castShadow>
              <cylinderGeometry args={[0.052, 0.052, gantryH, 18]} />
              <ChromeMaterial />
            </mesh>
          </group>
        ))}

        <RoundedBox
          args={[2.1, 0.18, 0.34]}
          radius={0.025}
          smoothness={2}
          position={[0, TABLE_TOP_Y + gantryH + 0.04, 0]}
          castShadow
        >
          <OpticalMetalMaterial repeat={[2, 1]} color="#94a0ad" roughness={0.4} />
        </RoundedBox>
        <group position={[0.52, TABLE_TOP_Y + gantryH + 0.28, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.17, 0.17, 0.42, 22]} />
            <PaintMaterial color={accent} roughness={0.32} />
          </mesh>
          <mesh position={[-0.28, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 0.18, 16]} />
            <BrassMaterial />
          </mesh>
        </group>

        <GroovedPulleySheave position={[0, sheaveY, 0]} radius={0.26} mountType="top" wheelRef={sheaveSpinRef} />

        <mesh ref={ropeRef} position={[0, (TABLE_TOP_Y + 0.8 + sheaveY) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 1, 10]} />
          <SteelMaterial color="#cbd5e1" roughness={0.35} />
        </mesh>

        <group ref={weightRef} position={[0, TABLE_TOP_Y + 0.14, 0]}>
          <MachinedWeight position={[0, 0, 0]} radius={0.3} height={0.48} hooked accentColor={accent} />
          <LabLabel position={[0, 0.24, 0.42]} text={`${workMassKg} kg`} color="#0f172a" fontSize={0.16} />
        </group>

        <mesh position={[0, TABLE_TOP_Y + 0.14 + hNorm, -0.22]}>
          <boxGeometry args={[1.45, 0.032, 0.032]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.65} />
        </mesh>

        <group position={[0, TABLE_TOP_Y + 0.28, 0.58]} rotation={[-0.38, 0, 0]}>
          <RoundedBox args={[0.96, 0.48, 0.1]} radius={0.02} smoothness={2} castShadow>
            <CastIronMaterial color="#252f3a" />
          </RoundedBox>
          <mesh position={[0, 0, 0.054]}>
            <planeGeometry args={[0.84, 0.38]} />
            <meshStandardMaterial map={lcdTex} roughness={0.3} />
          </mesh>
        </group>

        <LabLabel position={[0, TABLE_TOP_Y + gantryH + 0.65, 0]} text={title} color={accent} fontSize={0.19} />
      </group>
    );

    return (
      <group position={[-0.35, 0, 0]}>
        {renderHoistGantry(-1.95, '#0284c7', `Mesin A (t=${powerTimeSlowS} s)`, slowWeightRef, slowRopeRef, slowSheaveRef, lcdSlow)}
        {renderHoistGantry(1.15, '#059669', `Mesin B (t=${powerTimeFastS} s)`, fastWeightRef, fastRopeRef, fastSheaveRef, lcdFast)}

        <group position={[3.35, TABLE_TOP_Y, 0]}>
          <RoundedBox args={[1.35, 0.14, 0.85]} radius={0.03} smoothness={2} position={[0, 0.07, 0]} castShadow receiveShadow>
            <CastIronMaterial />
          </RoundedBox>
          {[
            { x: -0.28, h: pSlowH, c: '#0ea5e9', label: 'A' },
            { x: 0.28, h: pFastH, c: '#10b981', label: 'B' },
          ].map((bar) => (
            <group key={bar.label} position={[bar.x, 0.14, 0]}>
              <mesh position={[0, bar.h / 2, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.14, bar.h, 24]} />
                <PaintMaterial color={bar.c} emissive={bar.c} emissiveIntensity={0.28} roughness={0.22} />
              </mesh>
              <mesh position={[0, 1.18, 0]} renderOrder={GLASS_RENDER_ORDER}>
                <cylinderGeometry args={[0.175, 0.175, 2.36, 24, 1, true]} />
                <Glass opacity={0.1} edge={0.55} />
              </mesh>
              <mesh position={[0, 2.38, 0]} castShadow>
                <cylinderGeometry args={[0.185, 0.185, 0.06, 20]} />
                <SteelMaterial />
              </mesh>
            </group>
          ))}
          <LabLabel position={[0, 2.75, 0]} text={`W = ${powerRes.workJ} J`} color="#0f172a" fontSize={0.18} />
        </group>

        <MeasuringTools3D
          visible={showTools}
          angleDeg={90}
          timerText={`A:${powerTimeSlowS}s B:${powerTimeFastS}s`}
          subLabel="WAKTU (s)"
        />
      </group>
    );
  }

  // ==================== 1A. Demonstrasi Usaha W = F * s ====================
  const pullRad = (workRes.appliedAngleDeg * Math.PI) / 180;
  const distSpanUnits = (workRes.actualDistanceM / 20) * 5.2;
  const pushVecLen = Math.max(0.52, (pushForceN / 200) * 1.35);

  return (
    <group position={[-0.25, 0, 0]}>
      {/* Full Anodized Optical Bench Rail bolted onto LabTable */}
      <OpticalRail position={[0, TABLE_TOP_Y, 0]} length={8.6} width={1.85} height={RAIL_HEIGHT} maxLabel={20} />

      {/* Displacement Track Trail Ribbon sitting flush inside center T-slot channel */}
      {workScenario !== 'dorong_tembok' && workScenario !== 'angkat_rak' && (
        <mesh ref={ribbonRef} position={[-2.85, TABLE_TOP_Y + RAIL_HEIGHT + 0.012, 0]}>
          <boxGeometry args={[1, 0.014, 0.24]} />
          <meshStandardMaterial color="#7c3aed" emissive="#7c3aed" emissiveIntensity={0.48} transparent opacity={0.88} />
        </mesh>
      )}

      {/* Scenario Specific Static Props */}
      {workScenario === 'dorong_tembok' && (
        <group position={[2.45, TABLE_TOP_Y, 0]}>
          {/* Heavy Staggered Concrete Masonry Barrier with Steel I-Beam Buttresses */}
          <RoundedBox args={[0.92, 2.35, 2.1]} radius={0.04} smoothness={3} position={[0, 1.175, 0]} castShadow receiveShadow>
            <meshStandardMaterial map={concreteMaps.map} normalMap={concreteMaps.normalMap} roughnessMap={concreteMaps.roughnessMap} roughness={0.9} />
          </RoundedBox>
          {[0.55, 1.15, 1.75].map((my) => (
            <mesh key={my} position={[-0.462, my, 0]}>
              <boxGeometry args={[0.012, 0.025, 2.08]} />
              <meshStandardMaterial color="#475569" roughness={0.95} />
            </mesh>
          ))}
          {[-0.68, 0.68].map((z) => (
            <group key={z} position={[0.48, 0, z]}>
              <Rod a={[0, 0.08, 0]} b={[0.52, 0.08, 0]} radius={0.06}>
                <CastIronMaterial />
              </Rod>
              <Rod a={[0, 1.35, 0]} b={[0.52, 0.08, 0]} radius={0.055}>
                <SteelMaterial roughness={0.35} />
              </Rod>
            </group>
          ))}
          {/* Compression Load-Cell Spring sandwiched between crate & wall */}
          <group position={[-0.86, 0.65, 0]}>
            <mesh geometry={wallSpringGeo} castShadow>
              <ChromeMaterial />
            </mesh>
            <mesh position={[0.42, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.14, 0.14, 0.04, 18]} />
              <BrassMaterial />
            </mesh>
          </group>
          <LabLabel position={[0, 2.66, 0]} text="Tembok Kokoh (s = 0 m)" color="#dc2626" fontSize={0.19} />
        </group>
      )}

      {workScenario === 'angkat_rak' && (
        <group position={[-0.35, TABLE_TOP_Y, -0.22]}>
          {/* Precision 2-Tier Chrome-Rod & Oak Lab Shelf Rack + Overhead Hoist Beam */}
          {[-0.96, 0.96].map((x) =>
            [-0.42, 0.42].map((z) => (
              <group key={`${x}-${z}`} position={[x, 0, z]}>
                <mesh position={[0, 0.04, 0]} castShadow>
                  <cylinderGeometry args={[0.09, 0.1, 0.08, 14]} />
                  <CastIronMaterial />
                </mesh>
                <mesh position={[0, 1.56, 0]} castShadow>
                  <cylinderGeometry args={[0.04, 0.04, 3.04, 14]} />
                  <ChromeMaterial />
                </mesh>
              </group>
            )),
          )}
          <RoundedBox args={[2.1, 0.1, 1.0]} radius={0.025} smoothness={2} position={[0, 0.12, 0]} castShadow receiveShadow>
            <OakWoodMaterial repeat={[1.5, 0.8]} />
          </RoundedBox>
          <RoundedBox args={[2.1, 0.12, 1.0]} radius={0.025} smoothness={2} position={[0, 2.35, 0]} castShadow receiveShadow>
            <OakWoodMaterial repeat={[1.5, 0.8]} />
          </RoundedBox>
          {/* Overhead hoist crossbeam & pulley */}
          <RoundedBox args={[2.15, 0.12, 0.24]} radius={0.02} position={[0, 3.12, 0.22]} castShadow>
            <OpticalMetalMaterial repeat={[2, 1]} color="#94a0ad" />
          </RoundedBox>
          <LabLabel position={[1.52, 2.38, 0]} text={`Rak h = ${workRes.actualDistanceM.toFixed(1)} m`} color="#0369a1" fontSize={0.18} />
        </group>
      )}

      {/* Taut vertical lifting cable for Angkat Rak */}
      {workScenario === 'angkat_rak' && (
        <mesh ref={liftRopeRef} position={[-0.35, TABLE_TOP_Y + 1.8, 0]} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 1, 10]} />
          <ChromeMaterial />
        </mesh>
      )}

      {/* Moving Hero Object Group */}
      <group ref={movingGroupRef} position={[-2.85, RAIL_TOP_Y + 0.44, 0]}>
        {workScenario === 'dorong_kotak' && (
          <>
            <FramedLabCrate position={[0, 0.22, 0]} />
            {/* Cast-Iron Flatbed Trolley Chassis with Chrome Push-Bar Handle & 4 Spoked Wheels */}
            <RoundedBox position={[0, -0.22, 0]} args={[1.22, 0.1, 0.96]} radius={0.022} smoothness={2} castShadow receiveShadow>
              <CastIronMaterial color="#252f3b" />
            </RoundedBox>
            {/* Rear Tubular Chrome Push-Bar on Left Side */}
            {[-0.36, 0.36].map((hz) => (
              <mesh key={hz} position={[-0.58, 0.14, hz]} castShadow>
                <cylinderGeometry args={[0.022, 0.022, 0.72, 12]} />
                <ChromeMaterial />
              </mesh>
            ))}
            <mesh position={[-0.58, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, 0.76, 12]} />
              <RubberMaterial />
            </mesh>
            {/* Twin Chrome Axles & 4 Rubber-Tired Spoked Wheels */}
            {[-0.38, 0.38].map((wx, idx) => (
              <group key={idx}>
                <mesh position={[wx, -0.33, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.024, 0.024, 1.06, 12]} />
                  <ChromeMaterial />
                </mesh>
                {[-0.52, 0.52].map((wz, widx) => (
                  <group
                    key={widx}
                    ref={(el) => {
                      if (el && widx === 0) wheelRefs.current[idx] = el;
                    }}
                    position={[wx, -0.33, wz]}
                  >
                    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                      <cylinderGeometry args={[0.115, 0.115, 0.075, 22]} />
                      <RubberMaterial />
                    </mesh>
                    <mesh rotation={[Math.PI / 2, 0, 0]}>
                      <cylinderGeometry args={[0.062, 0.062, 0.082, 16]} />
                      <ChromeMaterial />
                    </mesh>
                    <mesh position={[0, 0, widx === 0 ? -0.044 : 0.044]}>
                      <boxGeometry args={[0.1, 0.018, 0.008]} />
                      <BrassMaterial />
                    </mesh>
                  </group>
                ))}
              </group>
            ))}
          </>
        )}

        {workScenario === 'tarik_koper' && (
          <>
            <RoundedBox position={[0, 0.18, 0]} args={[0.92, 0.8, 0.58]} radius={0.06} smoothness={4} castShadow receiveShadow>
              <PaintMaterial color="#0284c7" roughness={0.26} metalness={0.22} />
            </RoundedBox>
            {[-0.16, 0, 0.16].map((ry) =>
              [-0.292, 0.292].map((sz) => (
                <mesh key={`${ry}-${sz}`} position={[0, 0.18 + ry, sz]}>
                  <boxGeometry args={[0.74, 0.032, 0.018]} />
                  <PaintMaterial color="#38bdf8" roughness={0.22} />
                </mesh>
              )),
            )}
            {/* Chrome Lock Clasps on Top */}
            {[-0.22, 0.22].map((lx) => (
              <mesh key={lx} position={[lx, 0.59, 0]} castShadow>
                <boxGeometry args={[0.09, 0.035, 0.14]} />
                <ChromeMaterial />
              </mesh>
            ))}
            {/* Articulated Chrome Telescoping Pull Handle */}
            <group position={[0.42, 0.36, 0]} rotation={[0, 0, pullRad - Math.PI / 2]}>
              {[-0.1, 0.1].map((z) => (
                <mesh key={z} position={[0, 0.44, z]} castShadow>
                  <cylinderGeometry args={[0.02, 0.02, 0.88, 12]} />
                  <ChromeMaterial />
                </mesh>
              ))}
              <RoundedBox args={[0.08, 0.07, 0.34]} radius={0.02} position={[0, 0.88, 0]} castShadow>
                <RubberMaterial />
              </RoundedBox>
            </group>
            {[-0.3, 0.3].map((wx, idx) =>
              [-0.28, 0.28].map((wz, widx) => (
                <group
                  key={`${idx}-${widx}`}
                  ref={(el) => {
                    if (el && widx === 0) wheelRefs.current[idx] = el;
                  }}
                  position={[wx, -0.33, wz]}
                >
                  <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.105, 0.105, 0.07, 18]} />
                    <RubberMaterial />
                  </mesh>
                  <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.052, 0.052, 0.078, 12]} />
                    <ChromeMaterial />
                  </mesh>
                </group>
              )),
            )}
          </>
        )}

        {workScenario === 'angkat_rak' && <MachinedWeight position={[0, -0.26, 0]} radius={0.32} height={0.54} hooked accentColor="#0284c7" />}

        {workScenario === 'dorong_tembok' && (
          <>
            <FramedLabCrate position={[0, 0.2, 0]} />
            <RoundedBox position={[0, -0.22, 0]} args={[1.1, 0.1, 0.9]} radius={0.02} castShadow>
              <CastIronMaterial />
            </RoundedBox>
            <mesh position={[0.52, 0.2, 0]} castShadow>
              <boxGeometry args={[0.06, 0.56, 0.56]} />
              <RubberMaterial />
            </mesh>
          </>
        )}

        {workScenario === 'bawa_buku' && (
          <>
            {/* Wheeled stainless lab tray carriage */}
            <RoundedBox position={[0, -0.14, 0]} args={[1.08, 0.08, 0.78]} radius={0.02} castShadow receiveShadow>
              <SteelMaterial />
            </RoundedBox>
            {[-0.34, 0.34].map((wx, idx) =>
              [-0.4, 0.4].map((wz, widx) => (
                <group
                  key={`${idx}-${widx}`}
                  ref={(el) => {
                    if (el && widx === 0) wheelRefs.current[idx] = el;
                  }}
                  position={[wx, -0.25, wz]}
                >
                  <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.09, 0.09, 0.06, 16]} />
                    <RubberMaterial />
                  </mesh>
                  <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.045, 0.045, 0.066, 12]} />
                    <ChromeMaterial />
                  </mesh>
                </group>
              )),
            )}
            {[-0.48, 0.48].map((x) => (
              <mesh key={x} position={[x, -0.02, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
                <torusGeometry args={[0.12, 0.02, 10, 18, Math.PI]} />
                <ChromeMaterial />
              </mesh>
            ))}
            {[
              { y: 0.02, w: 0.74, h: 0.16, d: 0.54, cover: '#059669' },
              { y: 0.19, w: 0.68, h: 0.15, d: 0.5, cover: '#0284c7' },
              { y: 0.35, w: 0.62, h: 0.14, d: 0.46, cover: '#d97706' },
            ].map((bk, idx) => (
              <group key={idx} position={[0, bk.y, 0]}>
                <RoundedBox args={[bk.w, bk.h, bk.d]} radius={0.015} castShadow>
                  <PaintMaterial color={bk.cover} roughness={0.42} metalness={0.08} />
                </RoundedBox>
                <mesh position={[0.025, 0, 0]}>
                  <boxGeometry args={[bk.w - 0.06, bk.h - 0.036, bk.d - 0.022]} />
                  <meshStandardMaterial color="#f8f5ec" roughness={0.85} />
                </mesh>
                {/* Gold spine band */}
                <mesh position={[-bk.w / 2 - 0.004, 0, 0]}>
                  <boxGeometry args={[0.01, bk.h * 0.25, bk.d - 0.08]} />
                  <BrassMaterial />
                </mesh>
              </group>
            ))}
          </>
        )}

        {/* Force Vector F: tipAtOrigin=true when pushing so arrowhead touches crate cleanly without piercing */}
        <ForceVector3D
          visible={showVectors}
          tipAtOrigin={workScenario === 'dorong_kotak' || workScenario === 'dorong_tembok'}
          origin={
            workScenario === 'angkat_rak' || workScenario === 'bawa_buku'
              ? [0, 0.64, 0]
              : workScenario === 'tarik_koper'
                ? [0.54, 0.42, 0]
                : [-0.66, 0.24, 0]
          }
          direction={
            workScenario === 'angkat_rak' || workScenario === 'bawa_buku'
              ? [0, 1, 0]
              : [Math.cos(pullRad), Math.sin(pullRad), 0]
          }
          length={Math.max(0.68, pushVecLen)}
          color="#0284c7"
          label={`F = ${pushForceN.toFixed(0)} N`}
          labelOffset={[0, 0.34, 0.12]}
        />

        {/* Opposing friction or weight vector cleanly offset outside wheel & above rail surface */}
        {workRes.opposingForceN > 0 && (
          <ForceVector3D
            visible={showVectors}
            origin={workScenario === 'angkat_rak' ? [0.64, 0.24, 0] : [0.24, -0.14, 0.72]}
            direction={workScenario === 'angkat_rak' ? [0, -1, 0] : [-1, 0, 0]}
            length={Math.max(0.62, 0.5 + (workRes.opposingForceN / 200) * 1.1)}
            color="#ef4444"
            label={workScenario === 'angkat_rak' ? `w = ${workRes.opposingForceN} N` : `f = ${workRes.opposingForceN} N`}
            labelOffset={workScenario === 'angkat_rak' ? [0.42, 0, 0.14] : [0, 0.26, 0.14]}
          />
        )}

        {workScenario === 'bawa_buku' && (
          <ForceVector3D
            visible={showVectors}
            origin={[0.62, 0.05, 0]}
            direction={[1, 0, 0]}
            length={1.05}
            color="#7c3aed"
            label={`s = ${workDistanceM.toFixed(1)} m`}
            labelOffset={[0.1, 0.28, 0.1]}
          />
        )}
      </group>

      {distSpanUnits > 0.1 && workScenario !== 'angkat_rak' && (
        <LabLabel
          position={[-2.85 + distSpanUnits / 2, TABLE_TOP_Y + 0.22, 1.32]}
          text={`s = ${workRes.actualDistanceM.toFixed(1)} m | W = ${workRes.workJ} J`}
          color="#7c3aed"
          fontSize={0.19}
        />
      )}

      <MeasuringTools3D
        visible={showTools}
        angleDeg={workRes.appliedAngleDeg}
        timerText={`W=${workRes.workJ} J`}
        subLabel="USAHA (J)"
      />
    </group>
  );
};
