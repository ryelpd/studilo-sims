import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useMekano } from '../../../store/MekanoContext';
import { getGranularMaps } from '../pbr/textures';
import {
  BrassMaterial,
  CastIronMaterial,
  ChromeMaterial,
  GroovedPulleySheave,
  MachinedWeight,
  OakWoodMaterial,
  OpticalMetalMaterial,
  PaintMaterial,
  RetortStand,
  Rod,
  RubberMaterial,
  SteelMaterial,
} from '../labMaterials';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';

const PinMarker: React.FC<{
  visible: boolean;
  position: [number, number, number];
  text: string;
  color: string;
}> = ({ visible, position, text, color }) => {
  if (!visible) return null;
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.075, 16, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.65} roughness={0.2} />
      </mesh>
      <LabLabel position={[0, 0.28, 0.14]} text={text} color={color} fontSize={0.18} />
    </group>
  );
};

/** Helper to build a true toothed sprocket gear with spider cutouts using ExtrudeGeometry. */
function buildGearGeometry(outerR: number, teeth: number, thickness: number): THREE.ExtrudeGeometry {
  const rootR = outerR * 0.87;
  const shape = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const pts: [number, number][] = [
      [Math.cos(a0) * rootR, Math.sin(a0) * rootR],
      [Math.cos(a0 + step * 0.18) * outerR, Math.sin(a0 + step * 0.18) * outerR],
      [Math.cos(a0 + step * 0.45) * outerR, Math.sin(a0 + step * 0.45) * outerR],
      [Math.cos(a0 + step * 0.63) * rootR, Math.sin(a0 + step * 0.63) * rootR],
    ];
    pts.forEach(([x, y], idx) => {
      if (i === 0 && idx === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    });
  }
  shape.closePath();

  // Central axle bore + 5 weight-reduction spider holes for larger chainring
  const bore = new THREE.Path();
  bore.absarc(0, 0, outerR * 0.18, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  if (outerR > 0.6) {
    for (let k = 0; k < 5; k++) {
      const ang = (k / 5) * Math.PI * 2;
      const hole = new THREE.Path();
      hole.absarc(Math.cos(ang) * outerR * 0.52, Math.sin(ang) * outerR * 0.52, outerR * 0.16, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
  }

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  g.translate(0, 0, -thickness / 2);
  return g;
}

/* ==================== Exact Analytical Bicycle Roller Chain ==================== */

const CHAIN_C1_X = -0.85;
const CHAIN_C2_X = 1.15;
const CHAIN_R1 = 0.895; // 18-tooth pitch radius
const CHAIN_R2 = CHAIN_R1 * (10 / 18); // exact matched 10-tooth pitch radius (~0.4972)
const CHAIN_LINKS = 54;

function createChainLoopSampler() {
  const D = CHAIN_C2_X - CHAIN_C1_X;
  const phi = Math.asin((CHAIN_R1 - CHAIN_R2) / D);
  const thetaTop = Math.PI / 2 - phi;
  const thetaBot = -Math.PI / 2 + phi;

  const p1Top = { x: CHAIN_C1_X + CHAIN_R1 * Math.cos(thetaTop), y: CHAIN_R1 * Math.sin(thetaTop) };
  const p2Top = { x: CHAIN_C2_X + CHAIN_R2 * Math.cos(thetaTop), y: CHAIN_R2 * Math.sin(thetaTop) };
  const p2Bot = { x: CHAIN_C2_X + CHAIN_R2 * Math.cos(thetaBot), y: CHAIN_R2 * Math.sin(thetaBot) };
  const p1Bot = { x: CHAIN_C1_X + CHAIN_R1 * Math.cos(thetaBot), y: CHAIN_R1 * Math.sin(thetaBot) };

  const lenTan = Math.hypot(p2Top.x - p1Top.x, p2Top.y - p1Top.y);
  const sweep2 = thetaTop - thetaBot; // Math.PI - 2 * phi
  const sweep1 = Math.PI * 2 - sweep2; // Math.PI + 2 * phi
  const lenArc2 = CHAIN_R2 * sweep2;
  const lenArc1 = CHAIN_R1 * sweep1;
  const totalLen = lenTan * 2 + lenArc2 + lenArc1;
  const topAngle = Math.atan2(p2Top.y - p1Top.y, p2Top.x - p1Top.x);
  const botAngle = Math.atan2(p1Bot.y - p2Bot.y, p1Bot.x - p2Bot.x);

  const sample = (dist: number) => {
    const s = ((dist % totalLen) + totalLen) % totalLen;
    if (s < lenTan) {
      const u = s / lenTan;
      return { x: p1Top.x + (p2Top.x - p1Top.x) * u, y: p1Top.y + (p2Top.y - p1Top.y) * u, angle: topAngle };
    }
    if (s < lenTan + lenArc2) {
      const u = (s - lenTan) / lenArc2;
      const a = thetaTop - u * sweep2;
      return { x: CHAIN_C2_X + CHAIN_R2 * Math.cos(a), y: CHAIN_R2 * Math.sin(a), angle: a - Math.PI / 2 };
    }
    if (s < lenTan * 2 + lenArc2) {
      const u = (s - lenTan - lenArc2) / lenTan;
      return { x: p2Bot.x + (p1Bot.x - p2Bot.x) * u, y: p2Bot.y + (p1Bot.y - p2Bot.y) * u, angle: botAngle };
    }
    const u = (s - lenTan * 2 - lenArc2) / lenArc1;
    const a = thetaBot - u * sweep1;
    return { x: CHAIN_C1_X + CHAIN_R1 * Math.cos(a), y: CHAIN_R1 * Math.sin(a), angle: a - Math.PI / 2 };
  };

  return { totalLen, sample };
}

/**
 * Animated 54-link roller chain with extruded dogbone steel side-plates (front & back)
 * and brushed-chrome cylindrical roller pins synchronized 1:1 with both sprockets.
 */
const BicycleRollerChain: React.FC<{ chainDistRef: React.MutableRefObject<number> }> = ({ chainDistRef }) => {
  const platesRef = useRef<THREE.InstancedMesh>(null);
  const rollersRef = useRef<THREE.InstancedMesh>(null);
  const loop = useMemo(() => createChainLoopSampler(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Dogbone figure-8 bicycle chain side-plate geometry
  const plateGeo = useMemo(() => {
    const half = 0.082;
    const rEnd = 0.044;
    const waist = 0.032;
    const s = new THREE.Shape();
    s.moveTo(-half, waist);
    s.absarc(-half, 0, rEnd, Math.PI * 0.35, Math.PI * 1.65, false);
    s.quadraticCurveTo(0, -waist, half - rEnd * 0.45, -waist);
    s.absarc(half, 0, rEnd, -Math.PI * 0.65, Math.PI * 0.65, false);
    s.quadraticCurveTo(0, waist, -half + rEnd * 0.45, waist);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 1,
    });
    g.translate(0, 0, -0.008);
    return g;
  }, []);

  // Cylindrical roller bushing + protruding pin spanning Z
  const rollerGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.03, 0.03, 0.168, 12);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);

  useEffect(() => {
    return () => {
      plateGeo.dispose();
      rollerGeo.dispose();
    };
  }, [plateGeo, rollerGeo]);

  useFrame(() => {
    const plates = platesRef.current;
    const rollers = rollersRef.current;
    if (!plates || !rollers) return;

    const pitch = loop.totalLen / CHAIN_LINKS;
    const offset = chainDistRef.current;

    for (let i = 0; i < CHAIN_LINKS; i++) {
      const s0 = offset + i * pitch;
      const s1 = offset + (i + 1) * pitch;
      const p0 = loop.sample(s0);
      const p1 = loop.sample(s1);

      // Roller pin right at p0
      dummy.position.set(p0.x, p0.y, 0);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      rollers.setMatrixAt(i, dummy.matrix);

      // Front & back dogbone link plates spanning p0 -> p1
      const midX = (p0.x + p1.x) * 0.5;
      const midY = (p0.y + p1.y) * 0.5;
      const segAng = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      const isOuter = i % 2 === 0;
      const zOff = isOuter ? 0.068 : 0.052;

      dummy.position.set(midX, midY, zOff);
      dummy.rotation.set(0, 0, segAng);
      dummy.scale.set(1, isOuter ? 1.05 : 0.94, 1);
      dummy.updateMatrix();
      plates.setMatrixAt(i * 2, dummy.matrix);

      dummy.position.set(midX, midY, -zOff);
      dummy.updateMatrix();
      plates.setMatrixAt(i * 2 + 1, dummy.matrix);
    }

    plates.instanceMatrix.needsUpdate = true;
    rollers.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={platesRef} args={[plateGeo, undefined, CHAIN_LINKS * 2]} castShadow receiveShadow frustumCulled={false}>
        <meshPhysicalMaterial color="#27313d" metalness={0.86} roughness={0.3} clearcoat={0.28} />
      </instancedMesh>
      <instancedMesh ref={rollersRef} args={[rollerGeo, undefined, CHAIN_LINKS]} castShadow frustumCulled={false}>
        <meshPhysicalMaterial color="#d8dde4" metalness={0.95} roughness={0.18} clearcoat={0.4} />
      </instancedMesh>
    </group>
  );
};

/**
 * Modul 3: Eksplorasi Pesawat Sederhana (4 Stasiun PBR Berartikulasi)
 * Seluruh model menggunakan geometri multi-part ExtrudeGeometry & LatheGeometry realistis
 * bertumpu rapi di atas meja display gelap anti-silau pada LabTable (TABLE_TOP_Y = -2.2).
 */
export const SimpleMachinesScene: React.FC = () => {
  const { machineStation, selectedExampleId, highlightMachineParts, machineOperation, isPlaying, simSpeed } = useMekano();

  const asphaltMaps = useMemo(() => getGranularMaps('#374151', 0.26, [3, 3]), []);
  const grassMaps = useMemo(() => getGranularMaps('#2d6a31', 0.3, [2, 2]), []);
  const walnutMaps = useMemo(() => getGranularMaps('#6b4423', 0.35, [2, 2]), []);

  /* ==================== Custom Precision Geometries ==================== */

  // 1. Forged Tapered Scissor Blade (ExtrudeGeometry) — Blade extends +X, tang extends -X & slightly -Y
  const scissorBladeGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.78, -0.14);
    s.lineTo(-0.18, -0.07);
    s.lineTo(0.0, -0.02);
    // Razor straight cutting edge along y = 0 out to sharp needle tip
    s.lineTo(1.92, 0.0);
    // Gently arched forged steel spine tapering back to pivot boss
    s.quadraticCurveTo(1.15, 0.2, 0.0, 0.16);
    s.lineTo(-0.22, 0.1);
    s.lineTo(-0.78, -0.02);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.018);
    return g;
  }, []);
  useEffect(() => () => scissorBladeGeo.dispose(), [scissorBladeGeo]);

  // 2. Ergonomic Molded Scissor Finger Loop (ExtrudeGeometry with oval cutout hole)
  const scissorLoopGeo = useMemo(() => {
    const outer = new THREE.Shape();
    outer.absellipse(-1.12, -0.22, 0.42, 0.28, 0, Math.PI * 2, false, 0.18);
    const hole = new THREE.Path();
    hole.absellipse(-1.14, -0.23, 0.27, 0.15, 0, Math.PI * 2, true, 0.18);
    outer.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(outer, {
      depth: 0.078,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.022,
      bevelSegments: 3,
    });
    g.translate(0, 0, -0.039);
    return g;
  }, []);
  useEffect(() => () => scissorLoopGeo.dispose(), [scissorLoopGeo]);

  // 3. Sculpted Trapezoidal Wheelbarrow Pan (ExtrudeGeometry)
  const wheelbarrowPanGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.82, 0.34);
    s.lineTo(0.68, 0.34);
    s.lineTo(0.46, -0.26);
    s.lineTo(-0.38, -0.26);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.94,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.47);
    return g;
  }, []);
  useEffect(() => () => wheelbarrowPanGeo.dispose(), [wheelbarrowPanGeo]);

  // 4. Forged Serrated Brass Nutcracker Arm (ExtrudeGeometry)
  const nutcrackerArmGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.04);
    s.lineTo(0.35, 0.06);
    // Serrated jaw indentation
    s.lineTo(0.55, 0.14);
    s.lineTo(0.75, 0.16);
    s.lineTo(0.95, 0.14);
    s.lineTo(1.15, 0.07);
    // Ergonomic tapered handle
    s.lineTo(2.75, 0.09);
    s.quadraticCurveTo(2.9, 0.14, 2.75, 0.22);
    s.lineTo(0.95, 0.26);
    s.quadraticCurveTo(0.4, 0.26, 0, 0.16);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.08);
    return g;
  }, []);
  useEffect(() => () => nutcrackerArmGeo.dispose(), [nutcrackerArmGeo]);

  // 5. True Sharp Double-Inclined-Plane Forged Steel Splitting Wedge / Axe Head (V-profile in XY, blade depth along Z)
  const axeHeadGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.21, 0.44);
    s.lineTo(0.21, 0.44);
    s.lineTo(0.2, 0.14);
    // Twin forged sloped wedge faces (Sisi Baji s) tapering to a razor-sharp V cutting edge at (0, -0.54)
    s.quadraticCurveTo(0.11, -0.22, 0.012, -0.54);
    s.lineTo(-0.012, -0.54);
    s.quadraticCurveTo(-0.11, -0.22, -0.2, 0.14);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.92,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.46);
    return g;
  }, []);
  useEffect(() => () => axeHeadGeo.dispose(), [axeHeadGeo]);

  // 6. True Continuous Helical Screw Thread (TubeGeometry spiraling 7 full turns)
  const screwThreadGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 7;
    const segs = 160;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * turns * Math.PI * 2;
      const y = -0.82 + u * 1.54;
      const r = 0.215 - (1 - Math.min(1, u * 5)) * 0.05;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, 0.036, 10, false);
  }, []);
  useEffect(() => () => screwThreadGeo.dispose(), [screwThreadGeo]);

  // 7. Helical Mountain Switchback Asphalt Road (TubeGeometry wrapping cone slope)
  const mountainRoadCurve = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 2.15;
    const segs = 90;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const ang = u * turns * Math.PI * 2;
      const y = 0.14 + u * 1.88;
      const r = 1.92 * (1 - u * 0.78) + 0.08;
      pts.push(new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, []);
  const mountainRoadGeo = useMemo(() => new THREE.TubeGeometry(mountainRoadCurve, 120, 0.11, 10, false), [mountainRoadCurve]);
  useEffect(() => () => mountainRoadGeo.dispose(), [mountainRoadGeo]);

  // 8. Extruded Toothed Bicycle Sprockets (18-tooth Chainring & Pitch-Matched 10-tooth Rear Cog)
  const bigGearGeo = useMemo(() => buildGearGeometry(0.95, 18, 0.072), []);
  const smallGearGeo = useMemo(() => buildGearGeometry(0.532, 10, 0.072), []);
  useEffect(() => {
    return () => {
      bigGearGeo.dispose();
      smallGearGeo.dispose();
    };
  }, [bigGearGeo, smallGearGeo]);

  /* ==================== Animation Refs ==================== */
  const animClockRef = useRef(0);
  const bigGearRef = useRef<THREE.Group>(null);
  const smallGearRef = useRef<THREE.Group>(null);
  const pedalRef = useRef<THREE.Group>(null);
  const chainDistRef = useRef(0);
  const scissorPieceARef = useRef<THREE.Group>(null);
  const scissorPieceBRef = useRef<THREE.Group>(null);
  const seesawRef = useRef<THREE.Group>(null);
  const wheelbarrowRef = useRef<THREE.Group>(null);
  const nutTopRef = useRef<THREE.Group>(null);
  const nutBotRef = useRef<THREE.Group>(null);
  const tweezerTopRef = useRef<THREE.Group>(null);
  const tweezerBotRef = useRef<THREE.Group>(null);
  const armRef = useRef<THREE.Group>(null);
  const bicepRef = useRef<THREE.Mesh>(null);
  const axeRef = useRef<THREE.Group>(null);
  const logLeftRef = useRef<THREE.Group>(null);
  const logRightRef = useRef<THREE.Group>(null);
  const screwRef = useRef<THREE.Group>(null);
  const screwNutRef = useRef<THREE.Mesh>(null);
  const mountainCarRef = useRef<THREE.Group>(null);
  const steeringRef = useRef<THREE.Group>(null);
  const doorHandleRef = useRef<THREE.Group>(null);
  const doorLatchRef = useRef<THREE.Mesh>(null);
  const screwdriverRef = useRef<THREE.Group>(null);
  const crateRampRef = useRef<THREE.Group>(null);
  const pulleyUpperWheelRef = useRef<THREE.Group>(null);
  const pulleyLowerWheelRef = useRef<THREE.Group>(null);
  const pulleyLowerGroupRef = useRef<THREE.Group>(null);
  const pulleyLoadRef = useRef<THREE.Group>(null);
  const pulleyHandleRef = useRef<THREE.Group>(null);
  const ropeSeg1Ref = useRef<THREE.Mesh>(null);
  const ropeSeg2Ref = useRef<THREE.Mesh>(null);
  const ropeSeg3Ref = useRef<THREE.Mesh>(null);
  const pulleyActuatorRodRef = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta) * simSpeed;
    if (isPlaying) animClockRef.current += dt;
    // Smooth sinusoidal 0..1 cycle (never jumps or snaps)
    const t = isPlaying ? 0.5 + 0.5 * Math.sin(animClockRef.current * 2.1) : machineOperation;

    // 1. Scissors: TRUE crossed-pivot kinematics — alpha in [0.05 (closed), 0.34 (wide open)]
    const scissorAlpha = 0.05 + t * 0.29;
    if (scissorPieceARef.current) scissorPieceARef.current.rotation.z = scissorAlpha;
    if (scissorPieceBRef.current) scissorPieceBRef.current.rotation.z = -scissorAlpha;

    // 2. Seesaw
    if (seesawRef.current) seesawRef.current.rotation.z = (t - 0.5) * 0.36;

    // 3. Wheelbarrow lift around front axle
    if (wheelbarrowRef.current) wheelbarrowRef.current.rotation.z = t * 0.2;

    // 4. Nutcracker squeeze
    if (nutTopRef.current) nutTopRef.current.rotation.z = 0.22 - t * 0.14;
    if (nutBotRef.current) nutBotRef.current.rotation.z = -0.22 + t * 0.14;

    // 5. Tweezers pinch
    if (tweezerTopRef.current) tweezerTopRef.current.rotation.z = -0.02 - t * 0.045;
    if (tweezerBotRef.current) tweezerBotRef.current.rotation.z = 0.02 + t * 0.045;

    // 6. Biomechanical Arm + Dynamic Bicep Bulge
    if (armRef.current) armRef.current.rotation.z = -0.15 + t * 0.95;
    if (bicepRef.current) {
      bicepRef.current.scale.set(1 + t * 0.32, 1 - t * 0.18, 1 + t * 0.32);
    }

    // 7. Forged splitting axe wedge driving down & prying upright timber log halves apart
    if (axeRef.current) axeRef.current.position.y = 1.62 - t * 0.64;
    if (logLeftRef.current) {
      logLeftRef.current.position.x = -0.02 - t * 0.14;
      logLeftRef.current.rotation.z = t * 0.26;
    }
    if (logRightRef.current) {
      logRightRef.current.position.x = 0.02 + t * 0.14;
      logRightRef.current.rotation.z = -t * 0.26;
    }

    // 8. Helical screw & climbing brass nut
    if (screwRef.current) screwRef.current.rotation.y = t * Math.PI * 4;
    if (screwNutRef.current) screwNutRef.current.position.y = -0.55 + t * 1.1;

    // 9. Mountain switchback car climbing smoothly along the 3D spiral curve
    if (mountainCarRef.current && machineStation === 'bidang_miring' && selectedExampleId === 'jalan_gunung') {
      const pos = mountainRoadCurve.getPointAt(t);
      const tan = mountainRoadCurve.getTangentAt(t);
      mountainCarRef.current.position.set(pos.x, pos.y + 0.14, pos.z);
      mountainCarRef.current.lookAt(pos.x + tan.x, pos.y + 0.14 + tan.y, pos.z + tan.z);
    }

    // 10. Truck ramp crate
    if (crateRampRef.current) crateRampRef.current.position.x = -1.05 + t * 1.95;

    // 11. Steering wheel, door handle + retracting chrome latch, screwdriver
    if (steeringRef.current) steeringRef.current.rotation.z = (t - 0.5) * 2.2;
    if (doorHandleRef.current) doorHandleRef.current.rotation.z = -t * 0.62;
    if (doorLatchRef.current) doorLatchRef.current.position.x = 1.18 - t * 0.16;
    if (screwdriverRef.current) screwdriverRef.current.rotation.z = (t - 0.5) * 3.2;

    // 12. Pulley sheaves (clevis stays upright!) + dynamic taut braided rope segments + anchored pull actuator
    if (machineStation === 'katrol') {
      const topBeamAnchorY = 3.37;
      const fixedY = 2.9;
      const rFix = 0.34;
      const gFix = rFix * 0.87;
      const rMov = 0.3;
      const gMov = rMov * 0.87;

      const setVerticalSpan = (mesh: THREE.Mesh | null, x: number, yTop: number, yBot: number) => {
        if (!mesh) return;
        const len = Math.max(0.05, Math.abs(yTop - yBot));
        mesh.scale.set(1, len, 1);
        mesh.position.set(x, (yTop + yBot) * 0.5, 0);
      };

      if (selectedExampleId === 'katrol_tetap') {
        // KM = 1: left load rises by dy, right pull handle drops by dy (anchored via vertical chrome rod to bench tensioner)
        const loadY = 0.25 + t * 0.95;
        const loadHookY = loadY + 0.655;
        const handleY = 1.85 - t * 0.95;

        if (pulleyLoadRef.current) pulleyLoadRef.current.position.set(-gFix, loadY, 0);
        if (pulleyHandleRef.current) pulleyHandleRef.current.position.set(gFix, handleY, 0);
        if (pulleyUpperWheelRef.current) pulleyUpperWheelRef.current.rotation.y = (t - 0.5) * 3.6;

        setVerticalSpan(ropeSeg1Ref.current, -gFix, fixedY, loadHookY);
        setVerticalSpan(ropeSeg2Ref.current, gFix, fixedY, handleY + 0.04);
        setVerticalSpan(pulleyActuatorRodRef.current, gFix, handleY - 0.03, 0.14);
      } else if (selectedExampleId === 'katrol_bebas') {
        // KM = 2: left anchored to overhead beam, wraps under movable sheave, right pulls UP via overhead beam actuator
        const movY = 1.38 + t * 0.68;
        const loadY = movY - 1.125;
        const handleY = 2.25 + t * 0.58;

        if (pulleyLowerGroupRef.current) pulleyLowerGroupRef.current.position.set(0, movY, 0);
        if (pulleyLoadRef.current) pulleyLoadRef.current.position.set(0, loadY, 0);
        if (pulleyHandleRef.current) pulleyHandleRef.current.position.set(gMov, handleY, 0);
        if (pulleyLowerWheelRef.current) pulleyLowerWheelRef.current.rotation.y = (t - 0.5) * 4.5;

        setVerticalSpan(ropeSeg1Ref.current, -gMov, topBeamAnchorY, movY);
        setVerticalSpan(ropeSeg2Ref.current, gMov, handleY - 0.03, movY);
        setVerticalSpan(pulleyActuatorRodRef.current, gMov, topBeamAnchorY, handleY + 0.04);
      } else {
        // Katrol Majemuk (Block & Tackle): beam anchor -> lower sheave -> upper fixed sheave -> right pull down
        const movY = 1.38 + t * 0.62;
        const loadY = movY - 1.125;
        const handleY = 2.05 - t * 1.1;
        const movX = -0.28;
        const fixX = movX + gMov + gFix; // +0.277 -> exact vertical tangent alignment!

        if (pulleyLowerGroupRef.current) pulleyLowerGroupRef.current.position.set(movX, movY, 0);
        if (pulleyLoadRef.current) pulleyLoadRef.current.position.set(movX, loadY, 0);
        if (pulleyHandleRef.current) pulleyHandleRef.current.position.set(fixX + gFix, handleY, 0);
        if (pulleyUpperWheelRef.current) pulleyUpperWheelRef.current.rotation.y = (t - 0.5) * 5.2;
        if (pulleyLowerWheelRef.current) pulleyLowerWheelRef.current.rotation.y = -(t - 0.5) * 4.6;

        // Strand 1: overhead anchor -> movable left tangent
        setVerticalSpan(ropeSeg1Ref.current, movX - gMov, topBeamAnchorY, movY);
        // Strand 2: movable right tangent -> fixed left tangent (exact vertical line at x = movX + gMov)
        setVerticalSpan(ropeSeg2Ref.current, movX + gMov, fixedY, movY);
        // Strand 3: fixed right tangent -> effort pull handle
        setVerticalSpan(ropeSeg3Ref.current, fixX + gFix, fixedY, handleY + 0.04);
        // Vertical tensioner rod connecting effort handle to benchtop anchor block
        setVerticalSpan(pulleyActuatorRodRef.current, fixX + gFix, handleY - 0.03, 0.14);
      }
    }

    // 13. Bicycle gears & 1:1 pitch-locked animated roller chain
    if (machineStation === 'roda_berporos' && selectedExampleId === 'gir_sepeda') {
      const spin = isPlaying ? dt * 1.65 : 0;
      if (bigGearRef.current) {
        bigGearRef.current.rotation.z = isPlaying ? bigGearRef.current.rotation.z - spin : -machineOperation * Math.PI * 2;
        if (pedalRef.current) {
          pedalRef.current.rotation.z = -bigGearRef.current.rotation.z;
        }
        // Advance closed-loop chain at exact pitch velocity v = omega_1 * R1
        chainDistRef.current = -bigGearRef.current.rotation.z * CHAIN_R1;
      }
      if (smallGearRef.current && bigGearRef.current) {
        smallGearRef.current.rotation.z = bigGearRef.current.rotation.z * (18 / 10);
      }
    }
  });

  const PED_TOP = TABLE_TOP_Y + 0.22; // -1.98

  return (
    <group position={[-0.25, 0, 0]}>
      {/* Seamless Dark-Slate & Cast-Iron Specimen Turntable Pedestal (ZERO UV seam, ZERO glare) */}
      <group position={[0, TABLE_TOP_Y, 0]}>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.95, 3.12, 0.12, 64]} />
          <CastIronMaterial color="#232c37" />
        </mesh>
        <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.76, 2.84, 0.1, 64]} />
          <CastIronMaterial color="#364150" />
        </mesh>
        {/* Subtle machined brass accent perimeter trim ring */}
        <mesh position={[0, 0.222, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[2.72, 0.018, 10, 64]} />
          <BrassMaterial />
        </mesh>
      </group>

      {/* ==================== 1. TUAS / PENGUNGKIT ==================== */}
      {machineStation === 'tuas' && (
        <group position={[0, PED_TOP, 0]}>
          {selectedExampleId === 'gunting' && (
            <group position={[0, 1.38, 0]}>
              {/* Precision Display Stand supporting the pivot axle from behind */}
              <RetortStand position={[0, -1.38, -0.26]} height={1.42} baseW={0.96} baseD={0.76} />
              <Rod a={[0, 0, -0.26]} b={[0, 0, -0.06]} radius={0.04}>
                <ChromeMaterial />
              </Rod>

              {/* Piece A: Upper Blade (+X) crosses pivot to Lower Blue Handle (-X, -Y) */}
              <group ref={scissorPieceARef} position={[0, 0, 0.022]}>
                <mesh geometry={scissorBladeGeo} castShadow receiveShadow>
                  <ChromeMaterial />
                </mesh>
                <mesh geometry={scissorLoopGeo} castShadow>
                  <PaintMaterial color="#0284c7" roughness={0.28} metalness={0.18} />
                </mesh>
              </group>

              {/* Piece B: Lower Blade (+X, mirrored Y) crosses pivot to Upper Crimson Handle (-X, +Y) */}
              <group ref={scissorPieceBRef} position={[0, 0, -0.022]} scale={[1, -1, 1]}>
                <mesh geometry={scissorBladeGeo} castShadow receiveShadow>
                  <ChromeMaterial />
                </mesh>
                <mesh geometry={scissorLoopGeo} castShadow>
                  <PaintMaterial color="#dc2626" roughness={0.28} metalness={0.18} />
                </mesh>
              </group>

              {/* Machined Brass Slotted Pivot Rivet Screw */}
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.075, 0.075, 0.12, 22]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0, 0, 0.063]}>
                <boxGeometry args={[0.1, 0.018, 0.008]} />
                <CastIronMaterial color="#181c22" />
              </mesh>

              {/* Specimen Paper Card held in cutting jaw at B (Beban) */}
              <RoundedBox args={[0.38, 0.025, 0.68]} radius={0.006} position={[1.38, 0, 0]} castShadow>
                <PaintMaterial color="#fef3c7" roughness={0.65} metalness={0} />
              </RoundedBox>

              <PinMarker visible={highlightMachineParts} position={[0, 0.24, 0.16]} text="T (Tumpu)" color="#dc2626" />
              <PinMarker visible={highlightMachineParts} position={[1.38, 0.34, 0.16]} text="B (Beban)" color="#d97706" />
              <PinMarker visible={highlightMachineParts} position={[-1.18, 0.65, 0.16]} text="K (Kuasa)" color="#0284c7" />
            </group>
          )}

          {selectedExampleId === 'jungkat_jungkit' && (
            <group>
              {/* Cast-Iron A-Frame Fulcrum Stand + Brass Axle */}
              <RoundedBox args={[0.96, 0.1, 0.96]} radius={0.02} position={[0, 0.05, 0]} castShadow>
                <CastIronMaterial />
              </RoundedBox>
              <mesh position={[0, 0.52, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
                <coneGeometry args={[0.42, 0.9, 3]} />
                <CastIronMaterial color="#2c3846" />
              </mesh>
              <mesh position={[0, 0.94, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.065, 0.82, 16]} />
                <BrassMaterial />
              </mesh>

              <group ref={seesawRef} position={[0, 0.98, 0]}>
                <RoundedBox args={[4.5, 0.14, 0.66]} radius={0.025} castShadow receiveShadow>
                  <OakWoodMaterial repeat={[2.2, 0.4]} />
                </RoundedBox>
                {/* Steel End-Cap Plates & Hand Grips */}
                {[-2.22, 2.22].map((ex) => (
                  <mesh key={ex} position={[ex, 0, 0]} castShadow>
                    <boxGeometry args={[0.08, 0.16, 0.68]} />
                    <BrassMaterial />
                  </mesh>
                ))}
                <MachinedWeight position={[-1.68, 0.07, 0]} radius={0.28} height={0.48} hooked={false} accentColor="#d97706" />
                <MachinedWeight position={[1.68, 0.07, 0]} radius={0.22} height={0.34} hooked={false} accentColor="#0284c7" />
                <PinMarker visible={highlightMachineParts} position={[-1.68, 0.68, 0.24]} text="B (Beban)" color="#d97706" />
                <PinMarker visible={highlightMachineParts} position={[1.68, 0.55, 0.24]} text="K (Kuasa)" color="#0284c7" />
              </group>
              <PinMarker visible={highlightMachineParts} position={[0, 0.96, 0.48]} text="T (Tumpu)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'gerobak_dorong' && (
            <group ref={wheelbarrowRef} position={[-1.55, 0.36, 0]}>
              {/* Pivoting around Front Axle (0, 0, 0) = T (Roda) */}
              <group position={[0, 0, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.36, 0.36, 0.18, 28]} />
                  <RubberMaterial />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.17, 0.17, 0.2, 18]} />
                  <ChromeMaterial />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.055, 0.055, 0.56, 14]} />
                  <BrassMaterial />
                </mesh>
              </group>

              {/* Sculpted Trapezoidal Enamel Steel Wheelbarrow Hopper Pan */}
              <mesh position={[1.22, 0.52, 0]} geometry={wheelbarrowPanGeo} castShadow receiveShadow>
                <PaintMaterial color="#0284c7" roughness={0.26} metalness={0.32} />
              </mesh>
              {/* Cargo Brass Ingots inside pan */}
              <RoundedBox args={[0.55, 0.24, 0.52]} radius={0.03} position={[1.18, 0.92, 0]} castShadow>
                <BrassMaterial />
              </RoundedBox>

              {/* Twin Tubular Chrome Chassis Rails + Rear Stand Legs + Rubber Grips */}
              {[-0.26, 0.26].map((hz) => (
                <group key={hz}>
                  <Rod a={[0, 0, hz]} b={[3.55, 0.34, hz]} radius={0.034}>
                    <ChromeMaterial />
                  </Rod>
                  <Rod a={[1.85, 0.16, hz]} b={[2.05, -0.34, hz]} radius={0.03}>
                    <SteelMaterial />
                  </Rod>
                  <mesh position={[3.38, 0.32, hz]} rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.052, 0.052, 0.42, 14]} />
                    <RubberMaterial />
                  </mesh>
                </group>
              ))}

              <PinMarker visible={highlightMachineParts} position={[0, 0.44, 0.3]} text="T (Roda)" color="#dc2626" />
              <PinMarker visible={highlightMachineParts} position={[1.18, 1.18, 0.3]} text="B (Bak)" color="#d97706" />
              <PinMarker visible={highlightMachineParts} position={[3.4, 0.56, 0.3]} text="K (Gagang)" color="#0284c7" />
            </group>
          )}

          {selectedExampleId === 'pemecah_kemiri' && (
            <group position={[-1.4, 1.08, 0]}>
              <RetortStand position={[0, -1.08, -0.24]} height={1.14} baseW={0.85} baseD={0.68} />
              <group ref={nutTopRef}>
                <mesh geometry={nutcrackerArmGeo} castShadow receiveShadow>
                  <BrassMaterial />
                </mesh>
              </group>
              <group ref={nutBotRef} scale={[1, -1, 1]}>
                <mesh geometry={nutcrackerArmGeo} castShadow receiveShadow>
                  <BrassMaterial />
                </mesh>
              </group>
              {/* Chrome Hinge Pin */}
              <mesh position={[0.05, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.065, 0.24, 16]} />
                <ChromeMaterial />
              </mesh>
              {/* Textured Walnut / Kemiri Shell seated in serrated jaws */}
              <mesh position={[0.78, 0, 0]} scale={[1.15, 0.95, 1]} castShadow>
                <sphereGeometry args={[0.17, 22, 22]} />
                <meshStandardMaterial map={walnutMaps.map} normalMap={walnutMaps.normalMap} roughness={0.82} />
              </mesh>
              <PinMarker visible={highlightMachineParts} position={[0.05, 0.28, 0.24]} text="T (Engsel)" color="#dc2626" />
              <PinMarker visible={highlightMachineParts} position={[0.78, 0.32, 0.28]} text="B (Kemiri)" color="#d97706" />
              <PinMarker visible={highlightMachineParts} position={[2.65, 0.42, 0.24]} text="K (Tangan)" color="#0284c7" />
            </group>
          )}

          {selectedExampleId === 'pinset' && (
            <group position={[-1.4, 1.08, 0]}>
              <RetortStand position={[0, -1.08, -0.22]} height={1.12} baseW={0.8} baseD={0.65} />
              {/* Spring-steel curved U-rear bend at T */}
              <mesh position={[0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <torusGeometry args={[0.14, 0.032, 10, 22, Math.PI]} />
                <ChromeMaterial />
              </mesh>
              <group ref={tweezerTopRef} position={[0.04, 0.14, 0]}>
                <RoundedBox position={[1.38, 0, 0]} args={[2.76, 0.048, 0.22]} radius={0.012} castShadow>
                  <ChromeMaterial />
                </RoundedBox>
                {/* Knurled grip serrations at K */}
                {[1.1, 1.24, 1.38, 1.52].map((kx) => (
                  <mesh key={kx} position={[kx, 0.028, 0]}>
                    <boxGeometry args={[0.035, 0.014, 0.2]} />
                    <BrassMaterial />
                  </mesh>
                ))}
              </group>
              <group ref={tweezerBotRef} position={[0.04, -0.14, 0]}>
                <RoundedBox position={[1.38, 0, 0]} args={[2.76, 0.048, 0.22]} radius={0.012} castShadow>
                  <ChromeMaterial />
                </RoundedBox>
              </group>
              <mesh position={[2.78, 0, 0]} castShadow>
                <sphereGeometry args={[0.085, 18, 18]} />
                <BrassMaterial />
              </mesh>
              <PinMarker visible={highlightMachineParts} position={[0, 0.26, 0.2]} text="T (Pangkal)" color="#dc2626" />
              <PinMarker visible={highlightMachineParts} position={[1.35, 0.32, 0.2]} text="K (Jepitan)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[2.78, 0.25, 0.2]} text="B (Ujung)" color="#d97706" />
            </group>
          )}

          {selectedExampleId === 'lengan_manusia' && (
            <group position={[-1.0, 0.85, 0]}>
              <RetortStand position={[0, -0.85, -0.22]} height={2.3} baseW={0.95} baseD={0.75} />
              {/* Sculpted Ivory Humerus Bone + Shoulder & Elbow Condyles */}
              <mesh position={[0, 0.75, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.16, 1.48, 22]} />
                <PaintMaterial color="#f5e6c8" roughness={0.42} metalness={0.04} />
              </mesh>
              <mesh position={[0, 0, 0]} castShadow>
                <sphereGeometry args={[0.2, 20, 20]} />
                <PaintMaterial color="#ead5b0" roughness={0.42} metalness={0.04} />
              </mesh>
              {/* Dynamic Bulging Biceps Muscle on front of Humerus */}
              <mesh ref={bicepRef} position={[0.2, 0.78, 0]} castShadow>
                <capsuleGeometry args={[0.15, 0.56, 10, 18]} />
                <PaintMaterial color="#dc2626" roughness={0.34} metalness={0.05} />
              </mesh>

              {/* Pivoting Forearm (Radius & Ulna) + Tendon + Cast-Iron Dumbbell */}
              <group ref={armRef}>
                <mesh position={[0.92, 0.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.1, 0.12, 1.82, 18]} />
                  <PaintMaterial color="#f5e6c8" roughness={0.42} metalness={0.04} />
                </mesh>
                <mesh position={[0.92, -0.08, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.08, 0.1, 1.82, 16]} />
                  <PaintMaterial color="#ebd7b4" roughness={0.42} metalness={0.04} />
                </mesh>
                {/* White Bicep Tendon Strap connecting to forearm insertion point K */}
                <Rod a={[0.22, 0.45, 0]} b={[0.52, 0.08, 0]} radius={0.036}>
                  <PaintMaterial color="#f8fafc" roughness={0.5} metalness={0} />
                </Rod>
                {/* Cast-Iron & Chrome Dumbbell at B */}
                <group position={[1.95, 0, 0]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.055, 0.055, 0.62, 16]} />
                    <ChromeMaterial />
                  </mesh>
                  {[-0.25, 0.25].map((dz) => (
                    <mesh key={dz} position={[0, 0, dz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                      <cylinderGeometry args={[0.28, 0.28, 0.14, 24]} />
                      <CastIronMaterial />
                    </mesh>
                  ))}
                </group>
                <PinMarker visible={highlightMachineParts} position={[0.55, 0.34, 0.25]} text="K (Bisep)" color="#0284c7" />
                <PinMarker visible={highlightMachineParts} position={[1.95, 0.4, 0.28]} text="B (Beban)" color="#d97706" />
              </group>
              <PinMarker visible={highlightMachineParts} position={[0, -0.28, 0.25]} text="T (Siku)" color="#dc2626" />
            </group>
          )}
        </group>
      )}

      {/* ==================== 2. BIDANG MIRING ==================== */}
      {machineStation === 'bidang_miring' && (
        <group position={[0, PED_TOP, 0]}>
          {selectedExampleId === 'papan_truk' && (
            <group>
              {/* Miniature PBR Delivery Truck with Cargo Deck, Cab, Windshield, Headlights & Tires */}
              <group position={[1.48, 0.72, 0]}>
                <RoundedBox args={[1.55, 1.02, 1.38]} radius={0.04} position={[-0.18, 0.06, 0]} castShadow receiveShadow>
                  <PaintMaterial color="#0284c7" roughness={0.28} metalness={0.25} />
                </RoundedBox>
                <RoundedBox args={[0.74, 0.88, 1.24]} radius={0.06} position={[0.92, -0.04, 0]} castShadow>
                  <PaintMaterial color="#f8fafc" roughness={0.22} metalness={0.18} />
                </RoundedBox>
                <mesh position={[1.29, 0.12, 0]}>
                  <boxGeometry args={[0.04, 0.36, 1.04]} />
                  <meshPhysicalMaterial color="#1e293b" roughness={0.08} metalness={0.2} clearcoat={1} />
                </mesh>
                {[-0.42, 0.42].map((lz) => (
                  <mesh key={lz} position={[1.3, -0.22, lz]}>
                    <boxGeometry args={[0.03, 0.1, 0.18]} />
                    <meshStandardMaterial color="#fef08a" emissive="#facc15" emissiveIntensity={1.2} />
                  </mesh>
                ))}
                <mesh position={[0.22, -0.52, 0]} castShadow>
                  <boxGeometry args={[2.38, 0.14, 1.28]} />
                  <CastIronMaterial />
                </mesh>
                {[-0.45, 0.92].map((wx) =>
                  [-0.64, 0.64].map((wz) => (
                    <group key={`${wx}-${wz}`} position={[wx, -0.44, wz]}>
                      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                        <cylinderGeometry args={[0.28, 0.28, 0.16, 22]} />
                        <RubberMaterial />
                      </mesh>
                      <mesh rotation={[Math.PI / 2, 0, 0]}>
                        <cylinderGeometry args={[0.14, 0.14, 0.18, 14]} />
                        <ChromeMaterial />
                      </mesh>
                    </group>
                  )),
                )}
              </group>
              {/* Steel-Edged Oak Loading Ramp */}
              <group position={[-0.7, 0.68, 0]} rotation={[0, 0, 0.42]}>
                <RoundedBox args={[3.15, 0.12, 1.1]} radius={0.02} castShadow receiveShadow>
                  <OakWoodMaterial repeat={[1.6, 0.6]} />
                </RoundedBox>
                {[-0.54, 0.54].map((rz) => (
                  <mesh key={rz} position={[0, 0.08, rz]} castShadow>
                    <boxGeometry args={[3.15, 0.04, 0.04]} />
                    <SteelMaterial />
                  </mesh>
                ))}
                <group ref={crateRampRef} position={[0, 0.3, 0]}>
                  <RoundedBox args={[0.56, 0.48, 0.52]} radius={0.03} castShadow>
                    <BrassMaterial />
                  </RoundedBox>
                </group>
              </group>
              <PinMarker visible={highlightMachineParts} position={[-0.7, 1.28, 0.55]} text="Panjang s" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[0.98, 0.85, 0.78]} text="Tinggi h" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'jalan_gunung' && (
            <group>
              {/* Layered Alpine Mountain + True Helical Switchback Asphalt Road + Climbing Miniature Car */}
              <mesh position={[0, 1.12, 0]} castShadow receiveShadow>
                <coneGeometry args={[2.0, 2.24, 36]} />
                <meshStandardMaterial map={grassMaps.map} normalMap={grassMaps.normalMap} roughness={0.88} />
              </mesh>
              <mesh position={[0, 1.98, 0]} castShadow>
                <coneGeometry args={[0.52, 0.58, 28]} />
                <PaintMaterial color="#f1f5f9" roughness={0.75} metalness={0} />
              </mesh>
              <mesh geometry={mountainRoadGeo} castShadow receiveShadow>
                <meshStandardMaterial map={asphaltMaps.map} normalMap={asphaltMaps.normalMap} roughness={0.9} />
              </mesh>
              {/* Miniature Glossy Red Car climbing the helical mountain switchback */}
              <group ref={mountainCarRef} position={[1.9, 0.28, 0]}>
                <RoundedBox args={[0.2, 0.14, 0.38]} radius={0.03} castShadow>
                  <PaintMaterial color="#dc2626" roughness={0.22} />
                </RoundedBox>
                <RoundedBox args={[0.17, 0.1, 0.2]} radius={0.02} position={[0, 0.09, -0.02]} castShadow>
                  <PaintMaterial color="#e2e8f0" roughness={0.12} />
                </RoundedBox>
              </group>
              <PinMarker visible={highlightMachineParts} position={[1.45, 1.05, 0.35]} text="Lintasan Berkelok (s)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[0, 2.38, 0]} text="Puncak (h)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'kapak_baji' && (
            <group>
              {/* Upright Split Timber Firewood Log Halves (dark outer bark + pale split heartwood interior) */}
              <group ref={logLeftRef} position={[-0.02, 0, 0]}>
                <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.56, 0.59, 1.04, 24, 1, false, Math.PI, Math.PI]} />
                  <meshStandardMaterial map={walnutMaps.map} normalMap={walnutMaps.normalMap} roughness={0.92} />
                </mesh>
                {/* Pale split heartwood inner cut face */}
                <mesh position={[0, 0.52, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
                  <planeGeometry args={[1.14, 1.04]} />
                  <OakWoodMaterial repeat={[1, 1.2]} color="#e5c89e" />
                </mesh>
              </group>

              <group ref={logRightRef} position={[0.02, 0, 0]}>
                <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[0.56, 0.59, 1.04, 24, 1, false, 0, Math.PI]} />
                  <meshStandardMaterial map={walnutMaps.map} normalMap={walnutMaps.normalMap} roughness={0.92} />
                </mesh>
                <mesh position={[0, 0.52, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
                  <planeGeometry args={[1.14, 1.04]} />
                  <OakWoodMaterial repeat={[1, 1.2]} color="#e5c89e" />
                </mesh>
              </group>

              {/* Forged Steel V-Wedge Splitting Axe Head + Rear Hickory Handle */}
              <group ref={axeRef} position={[0, 1.4, 0]}>
                {/* Forged steel double-inclined-plane wedge head */}
                <mesh geometry={axeHeadGeo} castShadow receiveShadow>
                  <SteelMaterial color="#b4bec9" roughness={0.26} />
                </mesh>
                {/* Honed mirror-chrome razor bevel edge along bottom */}
                <mesh position={[0, -0.49, 0]}>
                  <boxGeometry args={[0.036, 0.11, 0.94]} />
                  <ChromeMaterial />
                </mesh>
                {/* Dark forged poll collar & brass ferrule */}
                <RoundedBox args={[0.45, 0.24, 0.96]} radius={0.025} position={[0, 0.34, 0]} castShadow>
                  <CastIronMaterial color="#252f3b" />
                </RoundedBox>
                {/* Contoured Hickory Axe Handle extending back along -Z */}
                <mesh position={[0, 0.24, -1.22]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.068, 0.088, 1.65, 18]} />
                  <OakWoodMaterial repeat={[0.5, 1.5]} color="#c99b6a" />
                </mesh>
                <mesh position={[0, 0.24, -0.48]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.085, 0.085, 0.14, 16]} />
                  <BrassMaterial />
                </mesh>
                <mesh position={[0, 0.24, -1.96]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.092, 0.082, 0.32, 16]} />
                  <RubberMaterial />
                </mesh>
              </group>

              <PinMarker visible={highlightMachineParts} position={[0.45, 1.38, 0.5]} text="Sisi Baji (s)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[0, 2.08, 0.45]} text="Tebal Punggung (h)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'sekrup' && (
            <group position={[0, 1.12, 0]}>
              <mesh position={[0, -1.06, 0]} castShadow>
                <cylinderGeometry args={[0.58, 0.64, 0.12, 28]} />
                <CastIronMaterial />
              </mesh>
              {/* Continuous Helical Thread Bolt + Hex Head */}
              <group ref={screwRef}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.175, 0.135, 1.98, 28]} />
                  <ChromeMaterial />
                </mesh>
                <mesh geometry={screwThreadGeo} castShadow>
                  <SteelMaterial color="#cbd5e1" roughness={0.22} />
                </mesh>
                <mesh position={[0, 1.04, 0]} castShadow>
                  <cylinderGeometry args={[0.36, 0.36, 0.22, 6]} />
                  <SteelMaterial />
                </mesh>
              </group>
              {/* Climbing Machined Brass Hex Nut */}
              <mesh ref={screwNutRef} position={[0, 0, 0]} castShadow>
                <cylinderGeometry args={[0.38, 0.38, 0.24, 6]} />
                <BrassMaterial />
              </mesh>
              <PinMarker visible={highlightMachineParts} position={[0.46, 0.32, 0.22]} text="Alur Ulir (s)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[0.46, -0.32, 0.22]} text="Jarak Pitch (h)" color="#dc2626" />
            </group>
          )}
        </group>
      )}

      {/* ==================== 3. KATROL ==================== */}
      {machineStation === 'katrol' && (
        <group position={[0, PED_TOP, 0]}>
          {/* Sturdy Twin-Post Chrome & Cast-Iron Gantry Frame seated flush ON TOP of pedestal */}
          {[-1.55, 1.55].map((sx) => (
            <RetortStand key={sx} position={[sx, 0, 0]} height={3.46} baseW={0.62} baseD={0.92} />
          ))}
          <RoundedBox args={[3.45, 0.18, 0.3]} radius={0.02} position={[0, 3.46, 0]} castShadow receiveShadow>
            <OpticalMetalMaterial repeat={[2, 1]} color="#788492" roughness={0.44} />
          </RoundedBox>

          {/* Upper Fixed Pulley Sheave (Katrol Tetap & Majemuk) with Snug 180° V-Groove Rope Arc */}
          {selectedExampleId !== 'katrol_bebas' && (
            <group position={[selectedExampleId === 'katrol_majemuk' ? -0.28 + 0.3 * 0.87 + 0.34 * 0.87 : 0, 2.9, 0]}>
              {/* Brass eye-bolt anchor into overhead beam */}
              <mesh position={[0, 0.49, 0]} castShadow>
                <cylinderGeometry args={[0.045, 0.045, 0.12, 14]} />
                <BrassMaterial />
              </mesh>
              <GroovedPulleySheave position={[0, 0, 0]} radius={0.34} mountType="top" wheelRef={pulleyUpperWheelRef} />
              {/* Top 180° braided rope arc seated tightly inside brass V-groove */}
              <mesh position={[0, 0, 0]} castShadow>
                <torusGeometry args={[0.34 * 0.87, 0.023, 10, 28, Math.PI]} />
                <RubberMaterial color="#b45309" />
              </mesh>
            </group>
          )}

          {/* Beam Rope Anchor Eye-Bolt for Katrol Bebas & Katrol Majemuk */}
          {selectedExampleId !== 'katrol_tetap' && (
            <group position={[selectedExampleId === 'katrol_majemuk' ? -0.28 - 0.3 * 0.87 : -0.3 * 0.87, 3.37, 0]}>
              <mesh position={[0, 0.04, 0]} castShadow>
                <cylinderGeometry args={[0.042, 0.042, 0.08, 12]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0, -0.02, 0]} castShadow>
                <torusGeometry args={[0.048, 0.015, 10, 18]} />
                <ChromeMaterial />
              </mesh>
            </group>
          )}

          {/* Anchored Pull Actuator Housing (Overhead Beam Mount for Katrol Bebas; Pedestal Tensioner Block for Tetap & Majemuk) */}
          {selectedExampleId === 'katrol_bebas' ? (
            <group position={[0.3 * 0.87, 3.37, 0]}>
              <mesh position={[0, -0.05, 0]} castShadow>
                <cylinderGeometry args={[0.075, 0.068, 0.16, 18]} />
                <SteelMaterial color="#475569" roughness={0.3} />
              </mesh>
              <mesh position={[0, -0.14, 0]} castShadow>
                <cylinderGeometry args={[0.055, 0.055, 0.05, 16]} />
                <BrassMaterial />
              </mesh>
            </group>
          ) : (
            <group position={[selectedExampleId === 'katrol_tetap' ? 0.34 * 0.87 : -0.28 + 0.3 * 0.87 + 0.34 * 0.87 * 2, 0, 0]}>
              <RoundedBox args={[0.42, 0.12, 0.42]} radius={0.02} position={[0, 0.06, 0]} castShadow receiveShadow>
                <CastIronMaterial />
              </RoundedBox>
              <mesh position={[0, 0.145, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.075, 0.06, 16]} />
                <BrassMaterial />
              </mesh>
            </group>
          )}

          {/* Telescoping Chrome Pull Rod physically anchoring the Effort Handle (ZERO floating handle) */}
          <mesh ref={pulleyActuatorRodRef} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 1, 12]} />
            <ChromeMaterial />
          </mesh>

          {/* Lower Movable Pulley Sheave (Katrol Bebas & Majemuk) with Bottom 180° V-Groove Rope Arc */}
          {selectedExampleId !== 'katrol_tetap' && (
            <group ref={pulleyLowerGroupRef} position={[selectedExampleId === 'katrol_majemuk' ? -0.28 : 0, 1.72, 0]}>
              <GroovedPulleySheave position={[0, 0, 0]} radius={0.3} mountType="bottom" wheelRef={pulleyLowerWheelRef} />
              {/* Bottom 180° braided rope arc seated tightly inside lower brass V-groove */}
              <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI]} castShadow>
                <torusGeometry args={[0.3 * 0.87, 0.023, 10, 28, Math.PI]} />
                <RubberMaterial color="#b45309" />
              </mesh>
            </group>
          )}

          {/* Dynamic Taut Vertical Braided Rope Strands (scaled cleanly in useFrame) */}
          <mesh ref={ropeSeg1Ref} castShadow>
            <cylinderGeometry args={[0.023, 0.023, 1, 12]} />
            <RubberMaterial color="#b45309" />
          </mesh>
          <mesh ref={ropeSeg2Ref} castShadow>
            <cylinderGeometry args={[0.023, 0.023, 1, 12]} />
            <RubberMaterial color="#b45309" />
          </mesh>
          {selectedExampleId === 'katrol_majemuk' && (
            <mesh ref={ropeSeg3Ref} castShadow>
              <cylinderGeometry args={[0.023, 0.023, 1, 12]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          )}

          {/* Machined Brass Slotted Weight Load */}
          <group ref={pulleyLoadRef} position={[-0.34 * 0.87, 0.72, 0]}>
            <MachinedWeight position={[0, 0, 0]} radius={0.32} height={0.5} hooked accentColor="#b45309" />
          </group>

          {/* Effort Pull Collar & Grip physically joined between rope and chrome actuator rod */}
          <group ref={pulleyHandleRef} position={[0.34 * 0.87, 1.5, 0]}>
            <mesh position={[0, 0.04, 0]} castShadow>
              <torusGeometry args={[0.04, 0.013, 10, 18]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.34, 16]} />
              <PaintMaterial color="#0284c7" roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.04, 0]} castShadow>
              <cylinderGeometry args={[0.032, 0.032, 0.04, 14]} />
              <BrassMaterial />
            </mesh>
          </group>

          <PinMarker
            visible={highlightMachineParts}
            position={
              selectedExampleId === 'katrol_bebas'
                ? [0, 1.85, 0.36]
                : selectedExampleId === 'katrol_majemuk'
                  ? [0.28, 2.9, 0.36]
                  : [0, 2.9, 0.36]
            }
            text="Roda Beralur & Poros"
            color="#dc2626"
          />
          <PinMarker
            visible={highlightMachineParts}
            position={
              selectedExampleId === 'katrol_bebas'
                ? [-0.32, 2.55, 0.2]
                : selectedExampleId === 'katrol_majemuk'
                  ? [-0.58, 2.2, 0.2]
                  : [-0.36, 2.05, 0.2]
            }
            text={selectedExampleId === 'katrol_tetap' ? '1 Tali (KM=1)' : selectedExampleId === 'katrol_bebas' ? '2 Tali (KM=2)' : 'Banyak Tali (KM>=3)'}
            color="#0284c7"
          />
        </group>
      )}

      {/* ==================== 4. RODA BERPOROS ==================== */}
      {machineStation === 'roda_berporos' && (
        <group position={[0, PED_TOP, 0]}>
          {selectedExampleId === 'gir_sepeda' && (
            <group position={[0, 1.28, 0]}>
              <RoundedBox args={[3.45, 0.14, 0.74]} radius={0.025} position={[0.15, -1.2, 0]} castShadow>
                <CastIronMaterial />
              </RoundedBox>
              {[-0.85, 1.15].map((gx) => (
                <mesh key={gx} position={[gx, -0.58, -0.16]} castShadow>
                  <cylinderGeometry args={[0.055, 0.072, 1.2, 16]} />
                  <ChromeMaterial />
                </mesh>
              ))}
              {/* 18-Tooth Extruded Brass Chainring + Chrome Crank Arm & Pedal */}
              <group ref={bigGearRef} position={[-0.85, 0, 0]}>
                <mesh geometry={bigGearGeo} castShadow receiveShadow>
                  <BrassMaterial />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.16, 0.16, 0.22, 18]} />
                  <ChromeMaterial />
                </mesh>
                {/* Crank Arm + Self-Leveling Platform Bicycle Pedal */}
                <RoundedBox args={[0.1, 0.85, 0.06]} radius={0.02} position={[0, 0.36, 0.14]} castShadow>
                  <ChromeMaterial />
                </RoundedBox>
                <group ref={pedalRef} position={[0, 0.78, 0.28]}>
                  <mesh position={[0, 0, -0.09]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.028, 0.028, 0.18, 12]} />
                    <ChromeMaterial />
                  </mesh>
                  <RoundedBox args={[0.34, 0.09, 0.26]} radius={0.02} castShadow>
                    <RubberMaterial color="#1f242b" />
                  </RoundedBox>
                  <mesh position={[0, 0, 0.132]}>
                    <boxGeometry args={[0.24, 0.032, 0.01]} />
                    <PaintMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.25} />
                  </mesh>
                </group>
              </group>
              {/* 10-Tooth Extruded Steel Rear Cog (pitch-matched to chainring) */}
              <group ref={smallGearRef} position={[1.15, 0, 0]}>
                <mesh geometry={smallGearGeo} castShadow receiveShadow>
                  <SteelMaterial color="#cbd5e1" />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.12, 0.12, 0.22, 18]} />
                  <PaintMaterial color="#0284c7" />
                </mesh>
              </group>
              {/* Full Closed-Loop Animated 54-Link Bicycle Roller Chain */}
              <BicycleRollerChain chainDistRef={chainDistRef} />
              <PinMarker visible={highlightMachineParts} position={[-0.85, 1.12, 0.24]} text="Gir Besar (R)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[1.15, 0.7, 0.24]} text="Poros / Gir Kecil (r)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'setir_mobil' && (
            <group position={[0, 1.36, 0]}>
              <RetortStand position={[0, -1.36, -0.62]} height={1.42} baseW={1.05} baseD={0.82} />
              <group ref={steeringRef} rotation={[0.38, 0, 0]}>
                {/* Sculpted Leather-Wrapped Rim + 3 Brushed Chrome Spokes + Center Horn Hub */}
                <mesh castShadow>
                  <torusGeometry args={[1.05, 0.115, 20, 48]} />
                  <RubberMaterial color="#1a1f26" />
                </mesh>
                {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((ang) => (
                  <RoundedBox
                    key={ang}
                    args={[0.98, 0.13, 0.065]}
                    radius={0.015}
                    position={[Math.cos(ang) * 0.5, Math.sin(ang) * 0.5, 0]}
                    rotation={[0, 0, ang]}
                    castShadow
                  >
                    <ChromeMaterial />
                  </RoundedBox>
                ))}
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.04]} castShadow>
                  <cylinderGeometry args={[0.28, 0.3, 0.12, 24]} />
                  <CastIronMaterial color="#202731" />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.105]}>
                  <torusGeometry args={[0.18, 0.016, 10, 24]} />
                  <BrassMaterial />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.55]} castShadow>
                  <cylinderGeometry args={[0.15, 0.15, 1.12, 22]} />
                  <SteelMaterial />
                </mesh>
              </group>
              <PinMarker visible={highlightMachineParts} position={[1.05, 0.15, 0.25]} text="Lingkar Setir (R)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[0, 0, 0.28]} text="Kolom Poros (r)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'gagang_pintu' && (
            <group position={[0, 1.14, 0]}>
              {/* Paneled Oak Cutaway Door with Retracting Chrome Latch Bolt */}
              <RoundedBox args={[2.25, 2.2, 0.22]} radius={0.04} position={[0, 0, -0.2]} castShadow receiveShadow>
                <OakWoodMaterial repeat={[1.2, 1.2]} />
              </RoundedBox>
              {/* Door edge faceplate + retracting spring latch bolt */}
              <mesh position={[1.13, 0, -0.2]} castShadow>
                <boxGeometry args={[0.02, 0.65, 0.18]} />
                <BrassMaterial />
              </mesh>
              <mesh ref={doorLatchRef} position={[1.18, 0, -0.2]} castShadow>
                <boxGeometry args={[0.24, 0.18, 0.12]} />
                <ChromeMaterial />
              </mesh>
              {/* Brass Rosette Escutcheon & Rotating Ergonomic Lever Handle */}
              <mesh position={[-0.35, 0, -0.08]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.28, 0.3, 0.04, 28]} />
                <BrassMaterial />
              </mesh>
              <group ref={doorHandleRef} position={[-0.35, 0, 0.08]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.16, 0.18, 0.32, 22]} />
                  <BrassMaterial />
                </mesh>
                <RoundedBox args={[1.18, 0.15, 0.1]} radius={0.04} position={[0.56, 0, 0.14]} castShadow>
                  <BrassMaterial />
                </RoundedBox>
              </group>
              <PinMarker visible={highlightMachineParts} position={[0.58, 0.22, 0.35]} text="Gagang (R)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[-0.35, 0.28, 0.35]} text="Poros Kunci (r)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'obeng' && (
            <group position={[0, 1.14, 0]}>
              <RetortStand position={[0, -1.14, -0.2]} height={1.16} baseW={0.92} baseD={0.72} />
              {/* Fluted Mechanic's Screwdriver Handle + Brass Ferrule + Chrome Hex Shaft */}
              <group ref={screwdriverRef}>
                <mesh position={[-0.78, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.28, 0.31, 1.25, 24]} />
                  <PaintMaterial color="#dc2626" roughness={0.28} />
                </mesh>
                {/* 6 Longitudinal Rubber Grip Flutes */}
                {Array.from({ length: 6 }).map((_, idx) => {
                  const a = (idx * Math.PI * 2) / 6;
                  return (
                    <mesh key={idx} position={[-0.78, Math.cos(a) * 0.28, Math.sin(a) * 0.28]} rotation={[0, 0, Math.PI / 2]}>
                      <cylinderGeometry args={[0.048, 0.048, 1.12, 10]} />
                      <RubberMaterial />
                    </mesh>
                  );
                })}
                <mesh position={[-0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.16, 0.24, 0.18, 20]} />
                  <BrassMaterial />
                </mesh>
                <mesh position={[0.72, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.075, 0.075, 1.56, 6]} />
                  <ChromeMaterial />
                </mesh>
                {/* Flattened Flathead Tip */}
                <mesh position={[1.56, 0, 0]} castShadow>
                  <boxGeometry args={[0.18, 0.032, 0.16]} />
                  <ChromeMaterial />
                </mesh>
              </group>
              <PinMarker visible={highlightMachineParts} position={[-0.78, 0.44, 0.2]} text="Gagang (R)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[0.72, 0.22, 0.2]} text="Batang Poros (r)" color="#dc2626" />
            </group>
          )}
        </group>
      )}
    </group>
  );
};
