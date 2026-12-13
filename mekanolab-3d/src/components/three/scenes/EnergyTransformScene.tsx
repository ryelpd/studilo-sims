import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useMekano } from '../../../store/MekanoContext';
import {
  computeEnergyChain,
  computeMechanicalEnergy,
  computePhotosynthesis,
  ENERGY_FORM_COLORS,
} from '../../../physics/mekanoEngine';
import { getGranularMaps, getLeafTissueMaps, getProtractorTexture, getSolarPanelTexture } from '../pbr/textures';
import {
  BorosilicateVessel,
  BrassMaterial,
  CastIronMaterial,
  ChromeMaterial,
  GLASS_RENDER_ORDER,
  Glass,
  LIQUID_RENDER_ORDER,
  LiquidMaterial,
  OakWoodMaterial,
  OpticalMetalMaterial,
  PaintMaterial,
  RetortStand,
  Rod,
  RubberMaterial,
  SteelMaterial,
} from '../labMaterials';
import { TABLE_TOP_Y } from '../SceneViewport';
import { EnergyParticleStream } from '../EnergyParticleStream';
import { LabLabel } from '../LabLabel';

/**
 * Glowing directional electric current pulses gliding flush along an exact 3D cable curve.
 * Oriented tangentially to the wire (mini elongated energy capsules, zero floating/bunching).
 */
const ElectricCurrentFlow: React.FC<{
  curve: THREE.CatmullRomCurve3;
  color?: string;
  count?: number;
  speed?: number;
  reverse?: boolean;
  isPlaying: boolean;
  simSpeed: number;
  visible: boolean;
}> = ({
  curve,
  color = '#38bdf8',
  count = 6,
  speed = 0.58,
  reverse = false,
  isPlaying,
  simSpeed,
  visible,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const phaseRef = useRef(0);
  const upVec = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpTan = useMemo(() => new THREE.Vector3(), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);

  useFrame((_, delta) => {
    if (!visible || !groupRef.current) return;
    if (isPlaying) {
      phaseRef.current = (phaseRef.current + Math.min(0.05, delta) * speed * simSpeed) % 1;
    }
    const children = groupRef.current.children;
    for (let i = 0; i < children.length; i++) {
      const rawT = (phaseRef.current + i / count) % 1;
      const t = reverse ? 1 - rawT : rawT;
      curve.getPointAt(t, tmpPos);
      curve.getTangentAt(t, tmpTan).normalize();
      tmpQuat.setFromUnitVectors(upVec, tmpTan);
      const mesh = children[i];
      mesh.position.copy(tmpPos);
      mesh.quaternion.copy(tmpQuat);
      // Smooth taper at terminal posts
      const edgeFade = Math.sin(rawT * Math.PI);
      const s = 0.55 + 0.55 * edgeFade;
      mesh.scale.set(s, 0.8 + 0.45 * edgeFade, s);
    }
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {Array.from({ length: count }).map((_, idx) => (
        <mesh key={idx}>
          <capsuleGeometry args={[0.025, 0.055, 6, 12]} />
          <meshStandardMaterial
            color="#e0f2fe"
            emissive={color}
            emissiveIntensity={2.1}
            roughness={0.15}
            metalness={0.1}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Realistic swirling aerodynamic airflow streaks emerging from the full swept radius of a fan
 * or wind-tunnel shroud along local +Z (replaces clunky spherical dots with proper wind streamlines).
 */
const FanWindStream: React.FC<{
  visible: boolean;
  isPlaying: boolean;
  simSpeed: number;
  length?: number;
  radius?: number;
  color?: string;
}> = ({ visible, isPlaying, simSpeed, length = 1.45, radius = 0.36, color = '#7dd3fc' }) => {
  const groupRef = useRef<THREE.Group>(null);
  const clockRef = useRef(0);

  const lanes = useMemo(
    () => [
      { r: radius * 0.45, ang: 0.2, offset: 0.0 },
      { r: radius * 0.82, ang: 1.45, offset: 0.18 },
      { r: radius * 0.65, ang: 2.75, offset: 0.37 },
      { r: radius * 0.92, ang: 4.05, offset: 0.56 },
      { r: radius * 0.55, ang: 5.3, offset: 0.74 },
      { r: radius * 0.78, ang: 0.85, offset: 0.89 },
    ],
    [radius],
  );

  useFrame((_, delta) => {
    if (!visible || !groupRef.current) return;
    if (isPlaying) {
      clockRef.current = (clockRef.current + Math.min(0.05, delta) * 0.95 * simSpeed) % 1;
    }
    const children = groupRef.current.children;
    for (let i = 0; i < lanes.length; i++) {
      const child = children[i] as THREE.Mesh | undefined;
      if (!child) continue;
      const lane = lanes[i];
      const u = (clockRef.current + lane.offset) % 1;
      const z = 0.28 + u * length;
      const swirlAng = lane.ang + u * 1.15;
      const spreadR = lane.r * (0.92 + u * 0.48);
      child.position.set(Math.cos(swirlAng) * spreadR, Math.sin(swirlAng) * spreadR, z);
      // Slight radial + swirling pitch so streak follows aerodynamic slipstream
      child.rotation.set(Math.PI / 2, 0, -swirlAng * 0.15);
      const fade = Math.sin(u * Math.PI);
      child.scale.set(0.75 + 0.35 * fade, 0.7 + 0.65 * fade, 0.75 + 0.35 * fade);
      const mat = child.material as THREE.MeshBasicMaterial;
      mat.opacity = fade * 0.68;
    }
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {lanes.map((_, idx) => (
        <mesh key={idx} renderOrder={GLASS_RENDER_ORDER + 2}>
          <cylinderGeometry args={[0.006, 0.022, 0.38, 10]} />
          <meshBasicMaterial color={color} transparent opacity={0.55} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Modul 2: Lab Bentuk & Transformasi Energi (2A Rantai | 2B Ek & Ep | 2C Fotosintesis)
 * Seluruh peralatan laboratorium bertumpu pada LabTable (y = TABLE_TOP_Y = -2.2)
 * dengan geometri multi-part realistis (LatheGeometry, extruded blades, solar wafer cells).
 */
export const EnergyTransformScene: React.FC = () => {
  const {
    energySub,
    energySource,
    energyConverter,
    energyOutput,
    mechArena,
    mechMassKg,
    mechHeightM,
    mechGravity,
    mechFrictionOn,
    liveMechPhase,
    setLiveMechPhase,
    liveDecayCycles,
    setLiveDecayCycles,
    lightPct,
    waterPct,
    co2Pct,
    isPlaying,
    simSpeed,
    stepNonce,
  } = useMekano();

  const leafMaps = useMemo(() => getLeafTissueMaps(), []);
  const barkMaps = useMemo(() => getGranularMaps('#8a5a36', 0.28, [2, 3]), []);
  const turfMaps = useMemo(() => getGranularMaps('#4e9a3e', 0.24, [3, 3]), []);
  const protractorTex = useMemo(() => getProtractorTexture(), []);
  const solarTex = useMemo(() => getSolarPanelTexture(), []);

  // True dimpled apple profile (LatheGeometry) for Modul 2B Apel Jatuh
  const appleGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.0, -0.17),
      new THREE.Vector2(0.06, -0.19),
      new THREE.Vector2(0.145, -0.15),
      new THREE.Vector2(0.205, -0.04),
      new THREE.Vector2(0.215, 0.08),
      new THREE.Vector2(0.165, 0.185),
      new THREE.Vector2(0.08, 0.21),
      new THREE.Vector2(0.025, 0.17),
      new THREE.Vector2(0.0, 0.16),
    ];
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  useEffect(() => () => appleGeo.dispose(), [appleGeo]);

  const chain = useMemo(
    () => computeEnergyChain(energySource, energyConverter, energyOutput),
    [energySource, energyConverter, energyOutput],
  );
  const photo = useMemo(
    () => computePhotosynthesis({ lightPct, waterPct, co2Pct }),
    [lightPct, waterPct, co2Pct],
  );

  // 2A animation refs
  const turbineRef = useRef<THREE.Group>(null);
  const rotorRef = useRef<THREE.Group>(null);
  const fanRef = useRef<THREE.Group>(null);
  const speakerConeRef = useRef<THREE.Group>(null);
  const spinClockRef = useRef(0);

  // 2B animation refs
  const phaseRef = useRef(liveMechPhase);
  const cycleRef = useRef(liveDecayCycles);
  const syncTimerRef = useRef(0);
  const moverRef = useRef<THREE.Group>(null);
  const pendulumPivotRef = useRef<THREE.Group>(null);
  const epBarRef = useRef<THREE.Mesh>(null);
  const ekBarRef = useRef<THREE.Mesh>(null);
  const thBarRef = useRef<THREE.Mesh>(null);

  useEffect(() => {
    phaseRef.current = 0.05;
    cycleRef.current = 0;
    setLiveMechPhase(0.05);
    setLiveDecayCycles(0);
  }, [mechArena, mechMassKg, mechHeightM, mechGravity, mechFrictionOn, setLiveMechPhase, setLiveDecayCycles]);

  useEffect(() => {
    if (stepNonce > 0 && energySub === 'ek_ep') {
      let next = phaseRef.current + 0.06;
      if (next >= 1) {
        next -= 1;
        cycleRef.current += 1;
      }
      phaseRef.current = next;
      setLiveMechPhase(Number(next.toFixed(3)));
      setLiveDecayCycles(cycleRef.current);
    }
  }, [stepNonce, energySub, setLiveMechPhase, setLiveDecayCycles]);

  /* ==================== Custom Precision Geometries (2A) ==================== */

  // 1. Parabolic Spun-Aluminum Reflector Shade (Sun Halogen Lamp)
  const lampShadeGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.08, -0.34),
      new THREE.Vector2(0.14, -0.32),
      new THREE.Vector2(0.16, -0.2),
      new THREE.Vector2(0.24, -0.06),
      new THREE.Vector2(0.36, 0.1),
      new THREE.Vector2(0.42, 0.24),
      new THREE.Vector2(0.44, 0.26),
      new THREE.Vector2(0.4, 0.26),
      new THREE.Vector2(0.34, 0.11),
      new THREE.Vector2(0.21, -0.06),
      new THREE.Vector2(0.12, -0.2),
      new THREE.Vector2(0.08, -0.24),
    ];
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  useEffect(() => () => lampShadeGeo.dispose(), [lampShadeGeo]);

  // 2. Sculpted Swept-Paddle Aerodynamic Fan Blade (ExtrudeGeometry)
  const fanBladeGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.032, 0.04);
    s.quadraticCurveTo(-0.14, 0.22, -0.11, 0.37);
    s.quadraticCurveTo(0.0, 0.44, 0.11, 0.36);
    s.quadraticCurveTo(0.13, 0.2, 0.032, 0.04);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.007);
    return g;
  }, []);
  useEffect(() => () => fanBladeGeo.dispose(), [fanBladeGeo]);

  // 3. Bullet-Shaped Vintage Fan Motor Nacelle (LatheGeometry)
  const fanNacelleGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, -0.24),
      new THREE.Vector2(0.09, -0.22),
      new THREE.Vector2(0.15, -0.14),
      new THREE.Vector2(0.165, 0.0),
      new THREE.Vector2(0.155, 0.12),
      new THREE.Vector2(0.11, 0.16),
      new THREE.Vector2(0, 0.16),
    ];
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  useEffect(() => () => fanNacelleGeo.dispose(), [fanNacelleGeo]);

  // 4. Pear-Shaped Edison Glass Bulb Envelope (LatheGeometry)
  const bulbGlassGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.155, 0.0),
      new THREE.Vector2(0.16, 0.1),
      new THREE.Vector2(0.24, 0.26),
      new THREE.Vector2(0.35, 0.48),
      new THREE.Vector2(0.37, 0.64),
      new THREE.Vector2(0.31, 0.8),
      new THREE.Vector2(0.18, 0.91),
      new THREE.Vector2(0.0, 0.95),
    ];
    return new THREE.LatheGeometry(pts, 36);
  }, []);
  useEffect(() => () => bulbGlassGeo.dispose(), [bulbGlassGeo]);

  // 5. Flared Wind-Tunnel Bellmouth Shroud (LatheGeometry)
  const windShroudGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.56, -0.26),
      new THREE.Vector2(0.5, -0.2),
      new THREE.Vector2(0.49, 0.18),
      new THREE.Vector2(0.55, 0.26),
      new THREE.Vector2(0.58, 0.26),
      new THREE.Vector2(0.53, 0.18),
      new THREE.Vector2(0.53, -0.2),
      new THREE.Vector2(0.59, -0.26),
    ];
    return new THREE.LatheGeometry(pts, 36);
  }, []);
  useEffect(() => () => windShroudGeo.dispose(), [windShroudGeo]);

  // 6. Concave Studio Monitor Woofer Cone (LatheGeometry)
  const wooferConeGeo = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.06, -0.05),
      new THREE.Vector2(0.15, -0.02),
      new THREE.Vector2(0.26, 0.045),
      new THREE.Vector2(0.295, 0.058),
      new THREE.Vector2(0.31, 0.04),
    ];
    return new THREE.LatheGeometry(pts, 32);
  }, []);
  useEffect(() => () => wooferConeGeo.dispose(), [wooferConeGeo]);

  // 7. Helical Nichrome Heater Coil (11 tight turns + terminal leads) & Solid Parabolic Reflector Trough
  const { heaterCoilGeo, heaterReflectorGeo } = useMemo(() => {
    const pts: THREE.Vector3[] = [new THREE.Vector3(-0.45, 0.56, 0.06)];
    const segs = 132;
    const turns = 11;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = t * turns * Math.PI * 2;
      const x = -0.39 + t * 0.78;
      pts.push(new THREE.Vector3(x, 0.56 + Math.sin(a) * 0.095, 0.06 + Math.cos(a) * 0.095));
    }
    pts.push(new THREE.Vector3(0.45, 0.56, 0.06));
    const coil = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.017, 10, false);

    // Solid C-shaped parabolic reflector trough in (u=Z, v=Y), extruded along X (open toward +Z)
    const reflShape = new THREE.Shape();
    const steps = 20;
    // Inner parabolic curve from bottom-front (+0.16, 0.24) -> rear apex (-0.24, 0.56) -> top-front (+0.16, 0.88)
    for (let i = 0; i <= steps; i++) {
      const s = -1 + (2 * i) / steps; // -1 .. +1
      const v = 0.56 + s * 0.32;
      const u = -0.24 + s * s * 0.4;
      if (i === 0) reflShape.moveTo(u, v);
      else reflShape.lineTo(u, v);
    }
    // Outer shell wall (thickness 0.032) returning from top-front to bottom-front
    for (let i = steps; i >= 0; i--) {
      const s = -1 + (2 * i) / steps;
      const v = 0.56 + s * 0.345;
      const u = -0.275 + s * s * 0.435;
      reflShape.lineTo(u, v);
    }
    reflShape.closePath();
    const refl = new THREE.ExtrudeGeometry(reflShape, {
      depth: 1.04,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    refl.translate(0, 0, -0.52);

    return { heaterCoilGeo: coil, heaterReflectorGeo: refl };
  }, []);
  useEffect(() => {
    return () => {
      heaterCoilGeo.dispose();
      heaterReflectorGeo.dispose();
    };
  }, [heaterCoilGeo, heaterReflectorGeo]);

  // 8. Twin Laboratory Jumper Cables (Red + / Black -) connecting outer plinth binding posts flush
  const { redCurve1, blkCurve1, redCurve2, blkCurve2, redCable1, blkCable1, redCable2, blkCable2 } = useMemo(() => {
    const yPost = TABLE_TOP_Y + 0.11;
    const makeCurve = (x0: number, x1: number, zOff: number, dip: number) =>
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(x0, yPost, zOff),
        new THREE.Vector3(x0 + (x1 - x0) * 0.25, TABLE_TOP_Y + dip + 0.02, zOff + 0.1),
        new THREE.Vector3((x0 + x1) * 0.5, TABLE_TOP_Y + dip, zOff + 0.15),
        new THREE.Vector3(x0 + (x1 - x0) * 0.75, TABLE_TOP_Y + dip + 0.02, zOff + 0.1),
        new THREE.Vector3(x1, yPost, zOff),
      ]);
    const rc1 = makeCurve(-1.64, -1.01, 0.42, 0.026);
    const bc1 = makeCurve(-1.64, -1.01, 0.58, 0.024);
    const rc2 = makeCurve(1.01, 1.64, 0.42, 0.026);
    const bc2 = makeCurve(1.01, 1.64, 0.58, 0.024);
    return {
      redCurve1: rc1,
      blkCurve1: bc1,
      redCurve2: rc2,
      blkCurve2: bc2,
      redCable1: new THREE.TubeGeometry(rc1, 36, 0.018, 10, false),
      blkCable1: new THREE.TubeGeometry(bc1, 36, 0.018, 10, false),
      redCable2: new THREE.TubeGeometry(rc2, 36, 0.018, 10, false),
      blkCable2: new THREE.TubeGeometry(bc2, 36, 0.018, 10, false),
    };
  }, []);
  useEffect(() => {
    return () => {
      redCable1.dispose();
      blkCable1.dispose();
      redCable2.dispose();
      blkCable2.dispose();
    };
  }, [redCable1, blkCable1, redCable2, blkCable2]);

  // 9. Sculpted Skate Half-Pipe Extrude Geometry resting on LabTable (2B)
  const { rampSteelGeo, rampCheekGeo, copingFrontGeo, copingBackGeo } = useMemo(() => {
    const N = 32;
    const xMin = -2.2;
    const xMax = 2.2;
    const yBottom = TABLE_TOP_Y + 0.22;
    const rise = 2.15;

    const topPts: THREE.Vector2[] = [];
    for (let i = 0; i <= N; i++) {
      const x = xMin + (i / N) * (xMax - xMin);
      const nx = x / 2.2;
      const y = yBottom + nx * nx * rise;
      topPts.push(new THREE.Vector2(x, y));
    }

    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(xMin, TABLE_TOP_Y);
    cheekShape.lineTo(xMax, TABLE_TOP_Y);
    cheekShape.lineTo(xMax, yBottom + rise);
    for (let i = N; i >= 0; i--) {
      cheekShape.lineTo(topPts[i].x, topPts[i].y);
    }
    cheekShape.closePath();

    const bedShape = new THREE.Shape();
    bedShape.moveTo(topPts[0].x, topPts[0].y);
    for (let i = 1; i <= N; i++) bedShape.lineTo(topPts[i].x, topPts[i].y);
    for (let i = N; i >= 0; i--) bedShape.lineTo(topPts[i].x, topPts[i].y - 0.06);
    bedShape.closePath();

    const cFront = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(topPts.map((p) => new THREE.Vector3(p.x, p.y + 0.015, 0.44))),
      40,
      0.032,
      10,
      false,
    );
    const cBack = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(topPts.map((p) => new THREE.Vector3(p.x, p.y + 0.015, -0.44))),
      40,
      0.032,
      10,
      false,
    );

    const steel = new THREE.ExtrudeGeometry(bedShape, { depth: 0.84, bevelEnabled: false });
    steel.translate(0, 0, -0.42);
    const cheek = new THREE.ExtrudeGeometry(cheekShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
    });

    return { rampSteelGeo: steel, rampCheekGeo: cheek, copingFrontGeo: cFront, copingBackGeo: cBack };
  }, []);

  useEffect(() => {
    return () => {
      rampSteelGeo.dispose();
      rampCheekGeo.dispose();
      copingFrontGeo.dispose();
      copingBackGeo.dispose();
    };
  }, [rampSteelGeo, rampCheekGeo, copingFrontGeo, copingBackGeo]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta) * simSpeed;
    if (isPlaying) spinClockRef.current += dt;

    if (energySub === 'rantai' && chain.compatible && isPlaying) {
      if (turbineRef.current) turbineRef.current.rotation.z -= dt * 6.5;
      if (rotorRef.current) rotorRef.current.rotation.x += dt * 7.8;
      if (fanRef.current && energyOutput === 'kipas') fanRef.current.rotation.z -= dt * 11.5;
      if (speakerConeRef.current && energyOutput === 'speaker') {
        const pulse = Math.sin(spinClockRef.current * 26) * 0.028;
        speakerConeRef.current.position.z = 0.34 + pulse;
      }
    }

    if (energySub === 'ek_ep') {
      if (isPlaying) {
        let next = phaseRef.current + dt * 0.32;
        if (next >= 1) {
          next -= 1;
          cycleRef.current += 1;
        }
        phaseRef.current = next;
        syncTimerRef.current += delta;
        if (syncTimerRef.current > 0.08) {
          syncTimerRef.current = 0;
          setLiveMechPhase(Number(next.toFixed(3)));
          setLiveDecayCycles(cycleRef.current);
        }
      }

      const mech = computeMechanicalEnergy({
        arena: mechArena,
        massKg: mechMassKg,
        initialHeightM: mechHeightM,
        gravity: mechGravity,
        phase01: phaseRef.current,
        frictionOn: mechFrictionOn,
        decayCycles: cycleRef.current,
      });

      if (mechArena === 'skate_ramp' && moverRef.current) {
        const px = mech.normalizedX * 2.1;
        const nx = px / 2.2;
        const py = TABLE_TOP_Y + 0.22 + nx * nx * 2.15 + 0.22;
        moverRef.current.position.set(px, py, 0);
      } else if (mechArena === 'apel_jatuh' && moverRef.current) {
        const floorAppleY = TABLE_TOP_Y + 0.45;
        const py = floorAppleY + mech.normalizedY * 2.18;
        moverRef.current.position.set(0.52, py, 0.26);
      } else if (mechArena === 'bandul' && pendulumPivotRef.current) {
        const swingAng =
          mech.normalizedX *
          0.85 *
          Math.sqrt(Math.max(0.05, mech.normalizedY / Math.max(0.01, mech.normalizedX * mech.normalizedX || 1)));
        pendulumPivotRef.current.rotation.z = swingAng;
      }

      const maxE = Math.max(1, mech.emJ);
      const damp = Math.min(1, delta * 14);
      if (epBarRef.current) {
        const targetH = Math.max(0.05, (mech.epJ / maxE) * 2.1);
        const curH = THREE.MathUtils.lerp(epBarRef.current.scale.y, targetH, damp);
        epBarRef.current.scale.y = curH;
        epBarRef.current.position.y = curH / 2;
      }
      if (ekBarRef.current) {
        const targetH = Math.max(0.05, (mech.ekJ / maxE) * 2.1);
        const curH = THREE.MathUtils.lerp(ekBarRef.current.scale.y, targetH, damp);
        ekBarRef.current.scale.y = curH;
        ekBarRef.current.position.y = curH / 2;
      }
      if (thBarRef.current) {
        const targetH = Math.max(0.05, (mech.thermalJ / maxE) * 2.1);
        const curH = THREE.MathUtils.lerp(thBarRef.current.scale.y, targetH, damp);
        thBarRef.current.scale.y = curH;
        thBarRef.current.position.y = curH / 2;
      }
    }
  });

  // ==================== 2A. RANTAI TRANSFORMASI ENERGI ====================
  if (energySub === 'rantai') {
    const c1 = ENERGY_FORM_COLORS[chain.stages[0].form].hex;
    const c2 = ENERGY_FORM_COLORS[chain.stages[1].form].hex;
    const c3 = ENERGY_FORM_COLORS[chain.stages[2].form].hex;
    const PLINTH_TOP = TABLE_TOP_Y + 0.22; // -1.98
    const isWirelessSource = energySource === 'matahari' || energySource === 'angin';

    // Physically aligned particle paths matching actual emitter -> target geometry
    const sourceToConverterPts: [number, number, number][] =
      energySource === 'matahari'
        ? [
            [-2.18, PLINTH_TOP + 1.32, 0.06],
            [-1.12, PLINTH_TOP + 1.1, 0.08],
            [-0.14, PLINTH_TOP + 0.84, 0.1],
          ]
        : energySource === 'angin'
          ? [
              [-2.02, PLINTH_TOP + 1.12, 0],
              [-1.08, PLINTH_TOP + 1.05, 0],
              [-0.18, PLINTH_TOP + 0.78, 0],
            ]
        : [
            [-1.64, TABLE_TOP_Y + 0.11, 0.42],
            [-1.325, TABLE_TOP_Y + 0.03, 0.57],
            [-1.01, TABLE_TOP_Y + 0.11, 0.42],
          ];

    const outputEmissionPts: [number, number, number][] =
      energyOutput === 'kipas'
        ? [
            [2.65, PLINTH_TOP + 0.96, 0.28],
            [2.65, PLINTH_TOP + 0.98, 0.86],
            [2.65, PLINTH_TOP + 1.02, 1.48],
          ]
        : energyOutput === 'speaker'
          ? [
              [2.65, PLINTH_TOP + 0.54, 0.42],
              [2.65, PLINTH_TOP + 0.62, 0.95],
              [2.65, PLINTH_TOP + 0.7, 1.48],
            ]
          : energyOutput === 'lampu'
            ? [
                [2.65, PLINTH_TOP + 0.98, 0],
                [2.65, PLINTH_TOP + 1.56, 0.06],
                [2.65, PLINTH_TOP + 2.15, 0.12],
              ]
            : [
                [2.65, PLINTH_TOP + 1.24, 0],
                [2.65, PLINTH_TOP + 1.72, 0.04],
                [2.65, PLINTH_TOP + 2.22, 0],
              ];

    return (
      <group position={[-0.25, 0, 0]}>
        {/* Three Satin-Anodized Cast-Iron Laboratory Apparatus Plinths */}
        {[-2.65, 0, 2.65].map((px, idx) => (
          <group key={px} position={[px, TABLE_TOP_Y, 0]}>
            {/* Rubber leveling feet */}
            {[-0.86, 0.86].map((fx) =>
              [-0.64, 0.64].map((fz) => (
                <mesh key={`${fx}-${fz}`} position={[fx, 0.02, fz]} castShadow>
                  <cylinderGeometry args={[0.075, 0.085, 0.04, 12]} />
                  <RubberMaterial />
                </mesh>
              )),
            )}
            {/* Cast-iron stepped base */}
            <RoundedBox args={[1.96, 0.13, 1.56]} radius={0.03} smoothness={3} position={[0, 0.09, 0]} castShadow receiveShadow>
              <CastIronMaterial color="#252f3b" />
            </RoundedBox>
            {/* Satin gunmetal top mounting deck (controlled reflectance, no whiteout) */}
            <RoundedBox args={[1.76, 0.065, 1.38]} radius={0.018} smoothness={2} position={[0, 0.188, 0]} castShadow receiveShadow>
              <OpticalMetalMaterial repeat={[2, 1.5]} color="#6f7c8a" roughness={0.48} />
            </RoundedBox>
            {/* Corner hex socket brass bolts */}
            {[-0.78, 0.78].map((bx) =>
              [-0.58, 0.58].map((bz) => (
                <mesh key={`${bx}-${bz}`} position={[bx, 0.224, bz]} castShadow>
                  <cylinderGeometry args={[0.026, 0.026, 0.016, 6]} />
                  <BrassMaterial />
                </mesh>
              )),
            )}
            {/* Red (+) & Black (-) Insulated Banana Terminal Binding Posts flush on outer side edges */}
            {idx < 2 && (
              <group position={[0.99, 0.11, 0]}>
                <mesh position={[0, 0, 0.42]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.034, 0.034, 0.08, 14]} />
                  <PaintMaterial color="#dc2626" />
                </mesh>
                <mesh position={[0, 0, 0.58]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.034, 0.034, 0.08, 14]} />
                  <RubberMaterial color="#181c22" />
                </mesh>
              </group>
            )}
            {idx > 0 && (
              <group position={[-0.99, 0.11, 0]}>
                <mesh position={[0, 0, 0.42]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.034, 0.034, 0.08, 14]} />
                  <PaintMaterial color="#dc2626" />
                </mesh>
                <mesh position={[0, 0, 0.58]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.034, 0.034, 0.08, 14]} />
                  <RubberMaterial color="#181c22" />
                </mesh>
              </group>
            )}
          </group>
        ))}

        {/* Twin Insulated Red/Black Lab Jumper Cables between Stations */}
        {!isWirelessSource && (
          <>
            <mesh geometry={redCable1} castShadow>
              <PaintMaterial color="#dc2626" roughness={0.45} metalness={0.08} />
            </mesh>
            <mesh geometry={blkCable1} castShadow>
              <RubberMaterial color="#1b2028" />
            </mesh>
          </>
        )}
        <mesh geometry={redCable2} castShadow>
          <PaintMaterial color="#dc2626" roughness={0.45} metalness={0.08} />
        </mesh>
        <mesh geometry={blkCable2} castShadow>
          <RubberMaterial color="#1b2028" />
        </mesh>

        {/* ==================== STATION 1: SUMBER ENERGI (x = -2.65) ==================== */}
        <group position={[-2.65, PLINTH_TOP, 0]}>
          {energySource === 'matahari' && (
            <group>
              {/* Stepped weighted cast-iron lamp foot + brass knurled base collar */}
              <mesh position={[-0.18, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.34, 0.4, 0.09, 28]} />
                <CastIronMaterial color="#27323f" />
              </mesh>
              <mesh position={[-0.18, 0.11, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.16, 0.05, 22]} />
                <BrassMaterial />
              </mesh>
              {/* Articulated twin-segment chrome gooseneck studio arm + brass knuckle */}
              <Rod a={[-0.18, 0.12, 0]} b={[-0.4, 0.88, 0]} radius={0.038}>
                <ChromeMaterial />
              </Rod>
              <mesh position={[-0.4, 0.88, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.072, 0.072, 0.11, 18]} />
                <BrassMaterial />
              </mesh>
              <Rod a={[-0.4, 0.88, 0]} b={[-0.08, 1.48, 0]} radius={0.032}>
                <ChromeMaterial />
              </Rod>
              {/* Parabolic Spun-Aluminum Studio Halogen Reflector aimed directly at Solar Panel */}
              <group position={[0.12, 1.46, 0]} rotation={[0, 0, -2.02]}>
                {/* Rear black finned cooling heatsink housing */}
                <mesh position={[0, -0.36, 0]} castShadow>
                  <cylinderGeometry args={[0.11, 0.14, 0.2, 20]} />
                  <CastIronMaterial color="#1f2731" />
                </mesh>
                {/* Brushed aluminum parabolic dome */}
                <mesh geometry={lampShadeGeo} castShadow receiveShadow>
                  <SteelMaterial color="#cbd5e1" roughness={0.24} />
                </mesh>
                {/* Brass rim accent band */}
                <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.42, 0.016, 10, 32]} />
                  <BrassMaterial />
                </mesh>
                {/* Glowing quartz halogen core inside parabolic bowl */}
                <mesh position={[0, 0.02, 0]}>
                  <sphereGeometry args={[0.17, 24, 24]} />
                  <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.6} roughness={0.12} />
                </mesh>
                {/* Soft volumetric warm light cone projecting onto the solar panel */}
                {chain.compatible && (
                  <mesh position={[0, 1.05, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
                    <cylinderGeometry args={[0.38, 0.88, 1.62, 24, 1, true]} />
                    <meshBasicMaterial
                      color="#fde047"
                      transparent
                      opacity={0.11}
                      depthWrite={false}
                      side={THREE.DoubleSide}
                      blending={THREE.AdditiveBlending}
                    />
                  </mesh>
                )}
              </group>
            </group>
          )}

          {energySource === 'air' && (
            <group>
              {/* Elevated Steel Stand + Clear Fresnel Hydro Reservoir Tank + Brass Valve + Pelton Wheel */}
              <RoundedBox args={[0.92, 0.36, 0.92]} radius={0.02} position={[-0.28, 0.18, -0.06]} castShadow>
                <CastIronMaterial color="#2b3644" />
              </RoundedBox>
              <BorosilicateVessel
                position={[-0.28, 0.36, -0.06]}
                radius={0.44}
                height={1.25}
                fillFraction={0.8}
                liquidColor="#38bdf8"
                liquidOpacity={0.48}
              />
              {/* Brass discharge pipe & valve wheel */}
              <mesh position={[0.28, 0.96, 0.04]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.046, 0.052, 0.36, 16]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0.25, 1.08, 0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <torusGeometry args={[0.075, 0.016, 10, 18]} />
                <PaintMaterial color="#dc2626" />
              </mesh>
              {/* Translucent falling water jet */}
              <mesh position={[0.48, 0.66, 0.04]} renderOrder={LIQUID_RENDER_ORDER}>
                <cylinderGeometry args={[0.028, 0.045, 0.62, 14]} />
                <LiquidMaterial color="#38bdf8" opacity={0.65} />
              </mesh>
              {/* Acrylic catch basin & 10-cup Brass Pelton Waterwheel */}
              <RoundedBox args={[0.65, 0.16, 0.72]} radius={0.02} position={[0.5, 0.08, 0.04]} castShadow>
                <CastIronMaterial />
              </RoundedBox>
              <group ref={turbineRef} position={[0.5, 0.38, 0.04]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.26, 0.26, 0.07, 26]} />
                  <BrassMaterial />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.07, 0.07, 0.16, 14]} />
                  <ChromeMaterial />
                </mesh>
                {Array.from({ length: 10 }).map((_, i) => {
                  const a = (i * Math.PI * 2) / 10;
                  return (
                    <mesh key={i} position={[Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0]} rotation={[0, 0, a]} castShadow>
                      <boxGeometry args={[0.11, 0.032, 0.15]} />
                      <ChromeMaterial />
                    </mesh>
                  );
                })}
              </group>
            </group>
          )}

          {energySource === 'angin' && (
            <group>
              {/* Laboratory Wind-Tunnel Blower with Flared Bellmouth Shroud & 5 Sculpted Blades */}
              <mesh position={[0, 0.05, 0]} castShadow>
                <cylinderGeometry args={[0.36, 0.42, 0.1, 24]} />
                <CastIronMaterial />
              </mesh>
              <mesh position={[0, 0.56, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.085, 0.94, 18]} />
                <ChromeMaterial />
              </mesh>
              <group position={[0, 1.12, 0]} rotation={[0, Math.PI / 2, 0]}>
                <mesh geometry={windShroudGeo} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
                  <PaintMaterial color="#0284c7" roughness={0.28} metalness={0.35} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.14, 0.14, 0.46, 20]} />
                  <CastIronMaterial />
                </mesh>
                <group ref={turbineRef} position={[0, 0, 0.12]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.09, 0.11, 0.12, 18]} />
                    <BrassMaterial />
                  </mesh>
                  {[0, 1, 2, 3, 4].map((b) => (
                    <group key={b} rotation={[0, 0, (b * Math.PI * 2) / 5]}>
                      <mesh geometry={fanBladeGeo} rotation={[0, 0.38, 0]} castShadow>
                        <ChromeMaterial />
                      </mesh>
                    </group>
                  ))}
                </group>
              </group>
            </group>
          )}

          {energySource === 'baterai' && (
            <group>
              {/* Twin Copper-Top D-Cell Lab Battery Cradle with Brass Spring Terminals */}
              <RoundedBox args={[1.18, 0.14, 0.82]} radius={0.025} position={[0, 0.07, 0]} castShadow receiveShadow>
                <CastIronMaterial color="#212832" />
              </RoundedBox>
              {[-0.3, 0.3].map((bx) => (
                <group key={bx} position={[bx, 0.62, 0]}>
                  <mesh castShadow>
                    <cylinderGeometry args={[0.22, 0.22, 0.96, 28]} />
                    <PaintMaterial color="#181c22" roughness={0.28} metalness={0.2} />
                  </mesh>
                  {/* Copper-top anode band */}
                  <mesh position={[0, 0.32, 0]} castShadow>
                    <cylinderGeometry args={[0.224, 0.224, 0.3, 28]} />
                    <BrassMaterial color="#c26d2d" roughness={0.22} />
                  </mesh>
                  <mesh position={[0, 0.52, 0]} castShadow>
                    <cylinderGeometry args={[0.085, 0.085, 0.1, 18]} />
                    <BrassMaterial />
                  </mesh>
                  {/* Gold ring trim */}
                  <mesh position={[0, 0.16, 0]}>
                    <cylinderGeometry args={[0.226, 0.226, 0.025, 28]} />
                    <BrassMaterial />
                  </mesh>
                </group>
              ))}
              {/* Brass bridge strap */}
              <mesh position={[0, 1.15, 0]} castShadow>
                <boxGeometry args={[0.66, 0.03, 0.12]} />
                <BrassMaterial />
              </mesh>
            </group>
          )}

          {energySource === 'bahan_bakar' && (
            <group>
              {/* Brass & Copper Lab Spirit / Bunsen Burner */}
              <mesh position={[0, 0.05, 0]} castShadow>
                <cylinderGeometry args={[0.38, 0.44, 0.1, 26]} />
                <CastIronMaterial />
              </mesh>
              <mesh position={[0, 0.38, 0]} castShadow>
                <cylinderGeometry args={[0.3, 0.34, 0.58, 26]} />
                <BrassMaterial color="#b86b35" roughness={0.26} />
              </mesh>
              <mesh position={[0, 0.78, 0]} castShadow>
                <cylinderGeometry args={[0.11, 0.15, 0.24, 20]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0, 1.02, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.072, 0.32, 18]} />
                <SteelMaterial />
              </mesh>
              {/* Layered blue-core & golden outer Bunsen flame */}
              <mesh position={[0, 1.38, 0]}>
                <coneGeometry args={[0.12, 0.46, 18]} />
                <meshBasicMaterial color="#fb923c" transparent opacity={0.78} />
              </mesh>
              <mesh position={[0, 1.29, 0]}>
                <coneGeometry args={[0.065, 0.28, 16]} />
                <meshBasicMaterial color="#38bdf8" transparent opacity={0.92} />
              </mesh>
            </group>
          )}

          <LabLabel position={[0, -0.42, 0.92]} text={chain.stages[0].title} color="#0f172a" fontSize={0.18} />
        </group>

        {/* ==================== STATION 2: KONVERTER ENERGI (x = 0) ==================== */}
        <group position={[0, PLINTH_TOP, 0]}>
          {energyConverter === 'panel_surya' && (
            <group>
              {/* Twin-Post Steel Bench Gimbal Easel with Brass Locking Knobs */}
              <RoundedBox args={[1.1, 0.08, 0.72]} radius={0.02} position={[0, 0.04, 0]} castShadow receiveShadow>
                <CastIronMaterial color="#26313e" />
              </RoundedBox>
              {[-0.46, 0.46].map((gx) => (
                <group key={gx} position={[gx, 0.08, 0]}>
                  <mesh position={[0, 0.36, 0]} castShadow>
                    <cylinderGeometry args={[0.036, 0.042, 0.72, 16]} />
                    <ChromeMaterial />
                  </mesh>
                  <mesh position={[gx > 0 ? 0.06 : -0.06, 0.7, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.062, 0.062, 0.07, 16]} />
                    <BrassMaterial />
                  </mesh>
                </group>
              ))}
              {/* Framed Monocrystalline Photovoltaic Panel angled squarely toward Sun Lamp & Camera */}
              <group position={[0, 0.78, 0]} rotation={[0.46, -0.22, 0]}>
                {/* Dark backing substrate + rear junction box */}
                <RoundedBox args={[1.56, 0.06, 1.12]} radius={0.015} castShadow receiveShadow>
                  <CastIronMaterial color="#1f2733" />
                </RoundedBox>
                <RoundedBox args={[0.32, 0.09, 0.24]} radius={0.015} position={[0, -0.06, -0.15]} castShadow>
                  <RubberMaterial color="#181c22" />
                </RoundedBox>
                {/* 4 Extruded Anodized Aluminum Perimeter Frame Rails */}
                {[-0.56, 0.56].map((fz) => (
                  <mesh key={`fz-${fz}`} position={[0, 0.02, fz]} castShadow>
                    <boxGeometry args={[1.62, 0.09, 0.05]} />
                    <SteelMaterial color="#cbd5e1" roughness={0.28} />
                  </mesh>
                ))}
                {[-0.785, 0.785].map((fx) => (
                  <mesh key={`fx-${fx}`} position={[fx, 0.02, 0]} castShadow>
                    <boxGeometry args={[0.05, 0.09, 1.17]} />
                    <SteelMaterial color="#cbd5e1" roughness={0.28} />
                  </mesh>
                ))}
                {/* High-detail Octagonal Monocrystalline Silicon Wafer Grid + Tempered Glass Clearcoat */}
                <mesh position={[0, 0.036, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[1.52, 1.07]} />
                  <meshPhysicalMaterial
                    map={solarTex}
                    roughness={0.1}
                    metalness={0.35}
                    clearcoat={1}
                    clearcoatRoughness={0.04}
                  />
                </mesh>
              </group>
            </group>
          )}

          {energyConverter === 'turbin_generator' && (
            <group>
              {/* Open-Frame Horseshoe Magnet AC/DC Lab Dynamo */}
              <RoundedBox args={[1.38, 0.12, 0.92]} radius={0.025} position={[0, 0.06, 0]} castShadow receiveShadow>
                <CastIronMaterial />
              </RoundedBox>
              {/* Red (North) & Blue (South) Horseshoe Magnet Stator Poles */}
              <RoundedBox args={[0.42, 0.68, 0.22]} radius={0.03} position={[-0.24, 0.46, 0.24]} castShadow>
                <PaintMaterial color="#dc2626" />
              </RoundedBox>
              <RoundedBox args={[0.42, 0.68, 0.22]} radius={0.03} position={[-0.24, 0.46, -0.24]} castShadow>
                <PaintMaterial color="#2563eb" />
              </RoundedBox>
              <RoundedBox args={[0.42, 0.16, 0.7]} radius={0.03} position={[-0.24, 0.78, 0]} castShadow>
                <SteelMaterial color="#94a3b8" />
              </RoundedBox>
              {/* Spinning Copper-Wound Armature Rotor + Brass Commutator + Spoked Flywheel */}
              <group ref={rotorRef} position={[0.14, 0.48, 0]}>
                <mesh position={[-0.36, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.18, 0.18, 0.48, 22]} />
                  <BrassMaterial color="#b45309" roughness={0.28} />
                </mesh>
                <mesh position={[0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.055, 0.055, 0.98, 16]} />
                  <ChromeMaterial />
                </mesh>
                <mesh position={[0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.11, 0.11, 0.18, 20]} />
                  <BrassMaterial />
                </mesh>
                <mesh position={[0.46, 0, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
                  <torusGeometry args={[0.26, 0.042, 12, 28]} />
                  <BrassMaterial />
                </mesh>
              </group>
            </group>
          )}

          {energyConverter === 'motor_listrik' && (
            <group>
              {/* Finned Industrial Brushed-Aluminum Electric Motor */}
              <RoundedBox args={[1.2, 0.12, 0.84]} radius={0.025} position={[0, 0.06, 0]} castShadow>
                <CastIronMaterial />
              </RoundedBox>
              <mesh position={[-0.1, 0.56, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.35, 0.35, 0.94, 28]} />
                <PaintMaterial color="#0284c7" roughness={0.28} metalness={0.35} />
              </mesh>
              {[-0.38, -0.26, -0.14, -0.02, 0.1, 0.22, 0.34].map((rx) => (
                <mesh key={rx} position={[rx - 0.1, 0.56, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.382, 0.382, 0.036, 28]} />
                  <SteelMaterial color="#cbd5e1" />
                </mesh>
              ))}
              {/* Top terminal junction box */}
              <RoundedBox args={[0.32, 0.16, 0.28]} radius={0.02} position={[-0.1, 0.96, 0]} castShadow>
                <CastIronMaterial />
              </RoundedBox>
              {/* Rotating Chrome Output Shaft + Brass Pulley Flywheel */}
              <group ref={rotorRef} position={[0.52, 0.56, 0]}>
                <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.055, 0.055, 0.42, 16]} />
                  <ChromeMaterial />
                </mesh>
                <mesh position={[0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.24, 0.24, 0.09, 26]} />
                  <BrassMaterial />
                </mesh>
              </group>
            </group>
          )}

          {energyConverter === 'elemen_pemanas' && (
            <group>
              {/* Stepped Cast-Iron & Glazed Porcelain Laboratory Radiant Heater Base */}
              <RoundedBox args={[1.28, 0.09, 0.82]} radius={0.024} position={[0, 0.045, 0]} castShadow receiveShadow>
                <CastIronMaterial color="#27323f" />
              </RoundedBox>
              <RoundedBox args={[1.18, 0.1, 0.72]} radius={0.024} position={[0, 0.135, 0]} castShadow receiveShadow>
                <PaintMaterial color="#f1f5f9" roughness={0.22} metalness={0.04} />
              </RoundedBox>

              {/* Solid Rear Parabolic Polished Stainless Reflector Trough (OPEN toward +Z, zero coil intersection) */}
              <mesh geometry={heaterReflectorGeo} rotation={[0, -Math.PI / 2, 0]} castShadow receiveShadow>
                <ChromeMaterial />
              </mesh>
              {/* Brushed Steel End-Cap Support Brackets anchoring reflector cheeks cleanly to porcelain base */}
              {[-0.535, 0.535].map((sx) => (
                <group key={`cheek-${sx}`} position={[sx, 0, 0]}>
                  <RoundedBox args={[0.036, 0.68, 0.44]} radius={0.01} position={[0, 0.52, -0.05]} castShadow>
                    <SteelMaterial color="#475569" roughness={0.34} />
                  </RoundedBox>
                  <mesh position={[0, 0.21, -0.05]} castShadow>
                    <boxGeometry args={[0.06, 0.05, 0.48]} />
                    <BrassMaterial />
                  </mesh>
                </group>
              ))}

              {/* Ribbed Porcelain Insulator Pillars + Brass Terminal Clamps holding Quartz Core & Nichrome Coil */}
              {[-0.45, 0.45].map((px) => (
                <group key={`ins-${px}`} position={[px, 0.18, 0.06]}>
                  <mesh position={[0, 0.17, 0]} castShadow>
                    <cylinderGeometry args={[0.048, 0.06, 0.34, 18]} />
                    <PaintMaterial color="#e2e8f0" roughness={0.2} metalness={0.02} />
                  </mesh>
                  {[0.1, 0.2, 0.3].map((ry) => (
                    <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[0.055, 0.012, 8, 18]} />
                      <PaintMaterial color="#f8fafc" roughness={0.18} />
                    </mesh>
                  ))}
                  {/* Brass binding clamp collar at coil centerline (y = 0.18 + 0.38 = 0.56) */}
                  <mesh position={[0, 0.38, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                    <cylinderGeometry args={[0.052, 0.052, 0.075, 18]} />
                    <BrassMaterial />
                  </mesh>
                </group>
              ))}

              {/* Frosted Ceramic/Quartz Resistance Core Tube */}
              <mesh position={[0, 0.56, 0.06]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.058, 0.058, 0.88, 22]} />
                <PaintMaterial color="#cbd5e1" roughness={0.42} metalness={0.05} />
              </mesh>

              {/* Glowing 11-Turn Helical Nichrome Resistance Coil */}
              <mesh geometry={heaterCoilGeo} castShadow>
                <meshStandardMaterial
                  color={chain.compatible ? '#ff5500' : '#64748b'}
                  emissive={chain.compatible ? '#f97316' : '#000000'}
                  emissiveIntensity={chain.compatible ? 2.4 : 0}
                  roughness={0.28}
                  metalness={0.45}
                />
              </mesh>

              {/* 3 Sleek Horizontal Chrome Front Safety Guard Bars */}
              {[0.38, 0.56, 0.74].map((gy) => (
                <Rod key={`guard-${gy}`} a={[-0.53, gy, 0.19]} b={[0.53, gy, 0.19]} radius={0.01} castShadow={false}>
                  <ChromeMaterial />
                </Rod>
              ))}

              {/* Warm Incandescent Radiance illuminating the parabolic reflector */}
              {chain.compatible && <pointLight position={[0, 0.56, 0.12]} color="#fb923c" intensity={1.8} distance={2.4} decay={2} />}
            </group>
          )}

          <LabLabel position={[0, -0.42, 0.92]} text={chain.stages[1].title} color="#0369a1" fontSize={0.18} />
        </group>

        {/* ==================== STATION 3: OUTPUT / PENGGUNA (x = +2.65) ==================== */}
        <group position={[2.65, PLINTH_TOP, 0]}>
          {energyOutput === 'lampu' && (
            <group>
              {/* Glazed Porcelain Lab Lamp Socket + Threaded Brass E27 Collar + Lathe Fresnel Edison Bulb */}
              <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.34, 0.38, 0.16, 28]} />
                <PaintMaterial color="#f8fafc" roughness={0.18} metalness={0.04} />
              </mesh>
              {/* Threaded brass E27 socket */}
              <mesh position={[0, 0.28, 0]} castShadow>
                <cylinderGeometry args={[0.17, 0.185, 0.26, 24]} />
                <BrassMaterial />
              </mesh>
              {[0.22, 0.28, 0.34].map((ry) => (
                <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.178, 0.012, 8, 24]} />
                  <BrassMaterial color="#b48324" />
                </mesh>
              ))}
              {/* Internal glass stem + vertical hairpin tungsten filament */}
              <mesh position={[0, 0.62, 0]}>
                <cylinderGeometry args={[0.025, 0.04, 0.36, 12]} />
                <Glass opacity={0.22} />
              </mesh>
              <mesh position={[0, 0.84, 0]}>
                <torusGeometry args={[0.1, 0.015, 10, 22, Math.PI]} />
                <meshStandardMaterial
                  color="#fef08a"
                  emissive="#facc15"
                  emissiveIntensity={chain.compatible ? 3.2 : 0.08}
                />
              </mesh>
              {/* Pear-shaped Fresnel clear Edison bulb globe */}
              <mesh position={[0, 0.36, 0]} geometry={bulbGlassGeo} renderOrder={GLASS_RENDER_ORDER}>
                <Glass opacity={chain.compatible ? 0.2 : 0.09} tint="#fef9c3" edge={0.62} />
              </mesh>
              {chain.compatible && <pointLight position={[0, 0.92, 0]} color="#fde047" intensity={2.2} distance={3.8} decay={2} />}
            </group>
          )}

          {energyOutput === 'kipas' && (
            <group>
              {/* Authentic Tabletop Laboratory Electric Fan */}
              {/* Stepped weighted cast-iron base with speed buttons */}
              <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.36, 0.44, 0.09, 32]} />
                <CastIronMaterial color="#242e3a" />
              </mesh>
              <mesh position={[0, 0.11, 0]} castShadow>
                <cylinderGeometry args={[0.24, 0.32, 0.06, 28]} />
                <CastIronMaterial color="#2c3846" />
              </mesh>
              {/* Speed control buttons on base front */}
              {[-0.09, 0, 0.09].map((bx, i) => (
                <mesh key={bx} position={[bx, 0.11, 0.29]} rotation={[0.4, 0, 0]} castShadow>
                  <boxGeometry args={[0.05, 0.035, 0.06]} />
                  <PaintMaterial color={i === 0 ? '#dc2626' : '#e2e8f0'} roughness={0.25} />
                </mesh>
              ))}

              {/* Chrome stand neck & brass pivot knuckle */}
              <mesh position={[0, 0.48, -0.06]} castShadow>
                <cylinderGeometry args={[0.048, 0.06, 0.72, 18]} />
                <ChromeMaterial />
              </mesh>
              <mesh position={[0, 0.84, -0.06]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.065, 0.065, 0.12, 16]} />
                <BrassMaterial />
              </mesh>

              {/* Fan Head Assembly: Bullet Motor Nacelle + 4 Swept Blades + Full 3D Chrome Wire Guard */}
              <group position={[0, 0.96, 0]}>
                {/* Bullet-shaped enamelled motor housing */}
                <mesh position={[0, 0, -0.14]} rotation={[Math.PI / 2, 0, 0]} geometry={fanNacelleGeo} castShadow receiveShadow>
                  <PaintMaterial color="#1d4ed8" roughness={0.26} metalness={0.35} />
                </mesh>
                {/* Chrome shaft collar */}
                <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.04, 0.04, 0.14, 14]} />
                  <ChromeMaterial />
                </mesh>

                {/* Spinning Hub + 4 Sculpted Aerodynamic Pitched Paddle Blades */}
                <group ref={fanRef} position={[0, 0, 0.13]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.085, 0.105, 0.11, 20]} />
                    <ChromeMaterial />
                  </mesh>
                  <mesh position={[0, 0, 0.06]}>
                    <sphereGeometry args={[0.082, 18, 14]} />
                    <BrassMaterial />
                  </mesh>
                  {[0, 1, 2, 3].map((b) => (
                    <group key={b} rotation={[0, 0, (b * Math.PI) / 2]}>
                      <mesh geometry={fanBladeGeo} rotation={[0, 0.42, 0]} castShadow>
                        <PaintMaterial color="#0ea5e9" roughness={0.22} metalness={0.28} />
                      </mesh>
                    </group>
                  ))}
                </group>

                {/* Full 3D Chrome Protective Wire Safety Cage */}
                {/* Concentric front & rear perimeter rings */}
                <mesh position={[0, 0, 0.22]} castShadow>
                  <torusGeometry args={[0.5, 0.015, 10, 40]} />
                  <ChromeMaterial />
                </mesh>
                <mesh position={[0, 0, 0.25]}>
                  <torusGeometry args={[0.32, 0.01, 8, 32]} />
                  <ChromeMaterial />
                </mesh>
                <mesh position={[0, 0, 0.04]}>
                  <torusGeometry args={[0.48, 0.014, 10, 40]} />
                  <ChromeMaterial />
                </mesh>
                {/* 8 radial safety guard spokes + front brass medallion badge */}
                {Array.from({ length: 8 }).map((_, idx) => {
                  const ang = (idx * Math.PI * 2) / 8;
                  const rx = Math.cos(ang) * 0.5;
                  const ry = Math.sin(ang) * 0.5;
                  return (
                    <group key={idx}>
                      <Rod a={[0, 0, 0.27]} b={[rx, ry, 0.22]} radius={0.008} castShadow={false}>
                        <ChromeMaterial />
                      </Rod>
                      <Rod a={[rx, ry, 0.22]} b={[rx * 0.96, ry * 0.96, 0.04]} radius={0.008} castShadow={false}>
                        <ChromeMaterial />
                      </Rod>
                    </group>
                  );
                })}
                <mesh position={[0, 0, 0.275]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.095, 0.095, 0.025, 22]} />
                  <BrassMaterial />
                </mesh>
                {/* Proper swirling aerodynamic airflow streamlines blowing forward out of the fan cage */}
                <FanWindStream
                  visible={chain.compatible}
                  isPlaying={isPlaying}
                  simSpeed={simSpeed}
                  length={1.38}
                  radius={0.38}
                  color="#7dd3fc"
                />
              </group>
            </group>
          )}

          {energyOutput === 'speaker' && (
            <group>
              {/* Walnut-Oak Studio Monitor with Recessed Matte Baffle & Concave Pulsing Woofer */}
              <RoundedBox args={[0.92, 1.24, 0.72]} radius={0.04} position={[0, 0.62, 0]} castShadow receiveShadow>
                <OakWoodMaterial repeat={[1, 1.2]} color="#c99b6a" />
              </RoundedBox>
              <mesh position={[0, 0.62, 0.362]}>
                <planeGeometry args={[0.78, 1.08]} />
                <RubberMaterial color="#181c22" />
              </mesh>
              {/* Chrome tweeter bezel & silk dome */}
              <mesh position={[0, 0.98, 0.366]}>
                <torusGeometry args={[0.13, 0.016, 10, 24]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0, 0.98, 0.365]}>
                <sphereGeometry args={[0.085, 18, 14]} />
                <PaintMaterial color="#1e293b" roughness={0.22} />
              </mesh>
              {/* Outer woofer mounting bezel + bass reflex port */}
              <mesh position={[0, 0.48, 0.366]}>
                <torusGeometry args={[0.31, 0.026, 12, 32]} />
                <SteelMaterial color="#94a3b8" />
              </mesh>
              <group ref={speakerConeRef} position={[0, 0.48, 0.34]}>
                <mesh geometry={wooferConeGeo} rotation={[Math.PI / 2, 0, 0]}>
                  <PaintMaterial color="#6d28d9" roughness={0.34} metalness={0.18} />
                </mesh>
                <mesh position={[0, 0, -0.02]}>
                  <sphereGeometry args={[0.085, 18, 14]} />
                  <RubberMaterial color="#1e1b4b" />
                </mesh>
              </group>
            </group>
          )}

          {energyOutput === 'pemanas_air' && (
            <group>
              {/* Brushed-Steel Lab Hotplate with Control Dial, Pilot LED & Thick Fresnel Borosilicate Vessel */}
              <RoundedBox args={[1.18, 0.22, 1.04]} radius={0.03} position={[0, 0.11, 0]} castShadow receiveShadow>
                <SteelMaterial color="#cbd5e1" roughness={0.32} />
              </RoundedBox>
              {/* Control dial & glowing power LED */}
              <mesh position={[0.32, 0.11, 0.53]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.06, 0.065, 0.06, 16]} />
                <RubberMaterial />
              </mesh>
              <mesh position={[-0.3, 0.11, 0.525]}>
                <sphereGeometry args={[0.026, 12, 12]} />
                <meshStandardMaterial
                  color={chain.compatible ? '#ef4444' : '#475569'}
                  emissive={chain.compatible ? '#ef4444' : '#000000'}
                  emissiveIntensity={1.6}
                />
              </mesh>
              {/* Glowing ceramic hotplate ring */}
              <mesh position={[0, 0.226, 0]}>
                <torusGeometry args={[0.36, 0.032, 10, 32]} />
                <meshStandardMaterial
                  color="#ef4444"
                  emissive="#f97316"
                  emissiveIntensity={chain.compatible ? 1.8 : 0.08}
                />
              </mesh>
              <BorosilicateVessel
                position={[0, 0.23, 0]}
                radius={0.46}
                height={1.06}
                fillFraction={0.68}
                liquidColor={chain.compatible ? '#60a5fa' : '#93c5fd'}
                liquidOpacity={0.55}
              />
            </group>
          )}

          <LabLabel position={[0, -0.42, 0.92]} text={chain.stages[2].title} color="#047857" fontSize={0.18} />
        </group>

        {/* Physically Aligned Color-Coded Energy Streams & Cable-Locked Electric Current */}
        {isWirelessSource ? (
          energySource === 'angin' ? (
            <group position={[-2.18, PLINTH_TOP + 1.04, 0]} rotation={[0, Math.PI / 2, 0]}>
              <FanWindStream
                visible={chain.compatible}
                isPlaying={isPlaying}
                simSpeed={simSpeed}
                length={1.75}
                radius={0.34}
                color="#6ee7b7"
              />
            </group>
          ) : (
            <EnergyParticleStream
              points={sourceToConverterPts}
              color={c1}
              count={7}
              radius={0.04}
              speed={0.44}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              visible={chain.compatible}
            />
          )
        ) : (
          <>
            <ElectricCurrentFlow
              curve={redCurve1}
              color={c1}
              count={5}
              speed={0.55}
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              visible={chain.compatible}
            />
            <ElectricCurrentFlow
              curve={blkCurve1}
              color="#94a3b8"
              count={4}
              speed={0.55}
              reverse
              isPlaying={isPlaying}
              simSpeed={simSpeed}
              visible={chain.compatible}
            />
          </>
        )}

        {/* Converter -> Output Electric Current gliding flush along Red (+) forward and Black (-) return cables */}
        <ElectricCurrentFlow
          curve={redCurve2}
          color={c2}
          count={5}
          speed={0.62}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          visible={chain.compatible}
        />
        <ElectricCurrentFlow
          curve={blkCurve2}
          color="#94a3b8"
          count={4}
          speed={0.62}
          reverse
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          visible={chain.compatible}
        />

        {/* Output emission (Kipas uses dedicated swirling FanWindStream above) */}
        {energyOutput !== 'kipas' && (
          <EnergyParticleStream
            points={outputEmissionPts}
            color={c3}
            count={6}
            radius={0.042}
            speed={0.52}
            isPlaying={isPlaying}
            simSpeed={simSpeed}
            visible={chain.compatible}
          />
        )}
        {/* Subtle thermal heat loss rising gently from converter */}
        <EnergyParticleStream
          points={[
            [0.08, PLINTH_TOP + 1.15, -0.18],
            [0.14, PLINTH_TOP + 1.62, -0.14],
            [0.2, PLINTH_TOP + 2.08, -0.18],
          ]}
          color="#f97316"
          count={3}
          radius={0.032}
          speed={0.3}
          isPlaying={isPlaying}
          simSpeed={simSpeed}
          visible={chain.compatible && chain.heatLossW > 0}
        />

        {!chain.compatible && (
          <LabLabel position={[0, PLINTH_TOP + 2.2, 0.2]} text="Pasangan Sumber & Konverter Tidak Cocok" color="#dc2626" fontSize={0.22} />
        )}
      </group>
    );
  }

  // ==================== 2B. KEKEKALAN ENERGI MEKANIK (EK + EP) ====================
  if (energySub === 'ek_ep') {
    const pivotY = TABLE_TOP_Y + 3.45;

    return (
      <group position={[-0.45, 0, 0]}>
        {mechArena === 'skate_ramp' && (
          <group>
            <mesh geometry={rampSteelGeo} castShadow receiveShadow>
              <SteelMaterial roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, -0.48]} geometry={rampCheekGeo} castShadow receiveShadow>
              <OakWoodMaterial repeat={[2, 1]} />
            </mesh>
            <mesh position={[0, 0, 0.42]} geometry={rampCheekGeo} castShadow receiveShadow>
              <OakWoodMaterial repeat={[2, 1]} />
            </mesh>
            <mesh geometry={copingFrontGeo} castShadow>
              <ChromeMaterial />
            </mesh>
            <mesh geometry={copingBackGeo} castShadow>
              <ChromeMaterial />
            </mesh>

            <group ref={moverRef} position={[-2.1, TABLE_TOP_Y + 2.35, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.22, 28, 28]} />
                <ChromeMaterial />
              </mesh>
            </group>
          </group>
        )}

        {mechArena === 'apel_jatuh' && (
          <group>
            {/* Chamfered Oak Planter Frame + Sunlit Meadow Turf Mound */}
            <RoundedBox args={[3.75, 0.22, 2.35]} radius={0.035} position={[-0.1, TABLE_TOP_Y + 0.11, 0]} castShadow receiveShadow>
              <OakWoodMaterial repeat={[1.8, 1.1]} />
            </RoundedBox>
            <RoundedBox args={[3.48, 0.06, 2.08]} radius={0.02} position={[-0.1, TABLE_TOP_Y + 0.23, 0]} receiveShadow>
              <meshStandardMaterial map={turfMaps.map} normalMap={turfMaps.normalMap} roughness={0.85} />
            </RoundedBox>

            {/* Cushioned Lab Impact Target Pad directly underneath the dropping apple */}
            <group position={[0.52, TABLE_TOP_Y + 0.265, 0.26]}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[0.32, 0.36, 0.04, 24]} />
                <CastIronMaterial color="#334155" />
              </mesh>
              <mesh position={[0, 0.022, 0]} receiveShadow>
                <cylinderGeometry args={[0.26, 0.26, 0.014, 24]} />
                <PaintMaterial color="#f59e0b" roughness={0.45} metalness={0.1} />
              </mesh>
            </group>

            {/* Flared Chestnut Bark Trunk, Buttress Roots & Organic Branching Limbs */}
            <group position={[-1.05, TABLE_TOP_Y + 0.24, -0.15]}>
              {/* Flared root base */}
              <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.28, 0.44, 0.22, 20]} />
                <meshStandardMaterial map={barkMaps.map} normalMap={barkMaps.normalMap} roughness={0.88} />
              </mesh>
              {/* Main slightly curved oak trunk */}
              <mesh position={[0, 1.32, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.17, 0.29, 2.55, 20]} />
                <meshStandardMaterial map={barkMaps.map} normalMap={barkMaps.normalMap} roughness={0.88} />
              </mesh>
              {/* Secondary canopy branches */}
              <Rod a={[0, 1.95, 0]} b={[-0.55, 2.55, -0.18]} radius={0.075}>
                <meshStandardMaterial map={barkMaps.map} normalMap={barkMaps.normalMap} roughness={0.88} />
              </Rod>
              <Rod a={[0, 2.1, 0]} b={[0.32, 2.72, -0.25]} radius={0.07}>
                <meshStandardMaterial map={barkMaps.map} normalMap={barkMaps.normalMap} roughness={0.88} />
              </Rod>
              {/* Extended horizontal Apple Limb reaching cleanly into open air over the impact pad */}
              <Rod a={[0.04, 2.22, 0.02]} b={[1.64, 2.66, 0.41]} radius={0.056}>
                <meshStandardMaterial map={barkMaps.map} normalMap={barkMaps.normalMap} roughness={0.86} />
              </Rod>
              <Rod a={[1.25, 2.55, 0.31]} b={[1.68, 2.86, 0.42]} radius={0.032}>
                <meshStandardMaterial map={barkMaps.map} normalMap={barkMaps.normalMap} roughness={0.86} />
              </Rod>

              {/* Lush Multi-Cluster Sunlit Foliage Canopy (10 layered organic clusters in 3 vibrant leaf tones) */}
              {[
                { pos: [-0.05, 3.08, -0.08] as [number, number, number], r: 0.78, c: '#3fa34d' },
                { pos: [-0.68, 2.75, -0.22] as [number, number, number], r: 0.62, c: '#4eb556' },
                { pos: [0.56, 2.95, -0.2] as [number, number, number], r: 0.64, c: '#47ad52' },
                { pos: [-0.35, 3.38, 0.14] as [number, number, number], r: 0.56, c: '#66c462' },
                { pos: [0.22, 3.36, 0.08] as [number, number, number], r: 0.58, c: '#5ec05c' },
                { pos: [-0.72, 2.95, 0.25] as [number, number, number], r: 0.52, c: '#54b959' },
                { pos: [0.68, 2.88, 0.22] as [number, number, number], r: 0.48, c: '#65c461' },
                { pos: [-0.1, 2.72, 0.42] as [number, number, number], r: 0.52, c: '#48ae53' },
                { pos: [0.05, 2.92, -0.58] as [number, number, number], r: 0.6, c: '#399746' },
                { pos: [1.32, 2.94, 0.34] as [number, number, number], r: 0.34, c: '#6ac965' },
              ].map((cl, idx) => (
                <mesh key={idx} position={cl.pos} scale={[1.08, 0.88, 1.02]} castShadow receiveShadow>
                  <dodecahedronGeometry args={[cl.r, 2]} />
                  <meshStandardMaterial color={cl.c} roughness={0.76} metalness={0.02} />
                </mesh>
              ))}

              {/* Decorative background apples nestled in canopy */}
              {[
                [-0.55, 2.55, 0.46] as [number, number, number],
                [0.45, 3.15, 0.36] as [number, number, number],
                [-0.18, 3.35, 0.48] as [number, number, number],
              ].map((ap, i) => (
                <mesh key={i} position={ap} scale={0.48} geometry={appleGeo} castShadow>
                  <PaintMaterial color="#dc2626" roughness={0.22} metalness={0.04} />
                </mesh>
              ))}
            </group>

            {/* Sleek Brushed-Steel Vertical Drop Height Reference Scale Rod (h = h0) */}
            <group position={[1.28, TABLE_TOP_Y + 0.24, 0.16]}>
              <mesh position={[0, 0.03, 0]} castShadow>
                <cylinderGeometry args={[0.12, 0.14, 0.06, 16]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0, 1.38, 0]} castShadow>
                <cylinderGeometry args={[0.022, 0.022, 2.72, 14]} />
                <ChromeMaterial />
              </mesh>
              <mesh position={[-0.24, 2.56, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.014, 0.014, 0.48, 10]} />
                <BrassMaterial />
              </mesh>
              <LabLabel position={[0.38, 2.56, 0.05]} text={`h0 = ${mechHeightM.toFixed(1)} m`} color="#0369a1" fontSize={0.17} />
            </group>

            {/* Hero Sculpted Glossy Red Apple (LatheGeometry + Stem + Sculpted Green Leaf) */}
            <group ref={moverRef} position={[0.52, TABLE_TOP_Y + 2.63, 0.26]}>
              <mesh geometry={appleGeo} castShadow receiveShadow>
                <PaintMaterial color="#dc2626" roughness={0.18} metalness={0.04} />
              </mesh>
              {/* Curved brown stem */}
              <mesh position={[0.015, 0.22, 0]} rotation={[0, 0, -0.18]} castShadow>
                <cylinderGeometry args={[0.014, 0.02, 0.12, 10]} />
                <meshStandardMaterial color="#78350f" roughness={0.85} />
              </mesh>
              {/* Fresh sculpted green apple leaf */}
              <mesh position={[0.085, 0.24, 0.02]} rotation={[0.35, 0.2, -0.55]} scale={[1.35, 0.55, 0.18]} castShadow>
                <sphereGeometry args={[0.068, 12, 10]} />
                <PaintMaterial color="#4ade80" roughness={0.35} metalness={0.02} />
              </mesh>
            </group>
          </group>
        )}

        {mechArena === 'bandul' && (
          <group>
            {[-1.42, 1.42].map((sx) => (
              <RetortStand key={sx} position={[sx, TABLE_TOP_Y, 0]} height={3.5} baseW={0.62} baseD={0.95} />
            ))}
            <RoundedBox args={[3.15, 0.14, 0.22]} radius={0.02} position={[0, pivotY, 0]} castShadow>
              <OpticalMetalMaterial repeat={[2, 1]} color="#788492" roughness={0.44} />
            </RoundedBox>
            <mesh position={[0, pivotY - 0.36, -0.09]} rotation={[0, 0, Math.PI]}>
              <planeGeometry args={[1.15, 0.58]} />
              <meshStandardMaterial map={protractorTex} transparent depthWrite={false} side={THREE.DoubleSide} />
            </mesh>

            <group ref={pendulumPivotRef} position={[0, pivotY, 0]}>
              <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.075, 0.075, 0.26, 16]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0, -1.1, 0]} castShadow>
                <cylinderGeometry args={[0.022, 0.022, 2.2, 12]} />
                <ChromeMaterial />
              </mesh>
              <mesh position={[0, -2.2, 0]} castShadow>
                <sphereGeometry args={[0.26, 26, 26]} />
                <BrassMaterial />
              </mesh>
            </group>
          </group>
        )}

        {/* 3D Frosted Glass Energy Bar Columns */}
        <group position={[3.25, TABLE_TOP_Y, 0]}>
          <RoundedBox args={[1.85, 0.14, 0.78]} radius={0.03} position={[0, 0.07, 0]} castShadow receiveShadow>
            <CastIronMaterial />
          </RoundedBox>
          <group position={[0, 0.14, 0]}>
            <mesh ref={epBarRef} position={[-0.56, 1.05, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.14, 1, 20]} />
              <PaintMaterial color="#3b82f6" emissive="#2563eb" emissiveIntensity={0.25} />
            </mesh>
            <mesh ref={ekBarRef} position={[0, 1.05, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.14, 1, 20]} />
              <PaintMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.25} />
            </mesh>
            <mesh ref={thBarRef} position={[0.56, 0.2, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.14, 1, 20]} />
              <PaintMaterial color="#f97316" emissive="#ea580c" emissiveIntensity={0.25} />
            </mesh>
            {[-0.56, 0, 0.56].map((gx) => (
              <group key={gx} position={[gx, 0, 0]}>
                <mesh position={[0, 1.15, 0]} renderOrder={GLASS_RENDER_ORDER}>
                  <cylinderGeometry args={[0.175, 0.175, 2.3, 24, 1, true]} />
                  <Glass opacity={0.1} edge={0.55} />
                </mesh>
                <mesh position={[0, 2.32, 0]} castShadow>
                  <cylinderGeometry args={[0.186, 0.186, 0.055, 24]} />
                  <SteelMaterial />
                </mesh>
              </group>
            ))}
          </group>
          <LabLabel position={[-0.56, -0.05, 0.55]} text="Ep" color="#2563eb" fontSize={0.18} />
          <LabLabel position={[0, -0.05, 0.55]} text="Ek" color="#059669" fontSize={0.18} />
          <LabLabel position={[0.56, -0.05, 0.55]} text="Kalor" color="#ea580c" fontSize={0.18} />
        </group>
      </group>
    );
  }

  // ==================== 2C. TRANSFORMASI ENERGI FOTOSINTESIS ====================
  const photonSpeed = 0.2 + (lightPct / 100) * 0.5;
  const prodSpeed = 0.15 + (photo.ratePct / 100) * 0.45;
  const STAGE_TOP = TABLE_TOP_Y + 0.95;

  return (
    <group position={[-0.25, 0, 0]}>
      <group position={[0, TABLE_TOP_Y, 0]}>
        <RoundedBox args={[4.8, 0.16, 2.5]} radius={0.03} position={[0, 0.08, 0]} castShadow receiveShadow>
          <CastIronMaterial />
        </RoundedBox>
        {[-1.5, 1.5].map((sx) => (
          <group key={sx} position={[sx, 0.16, 0]}>
            <mesh position={[0, 0.38, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.11, 0.76, 16]} />
              <BrassMaterial />
            </mesh>
          </group>
        ))}
        <RetortStand position={[0, 0, -1.15]} height={4.35} baseW={1.1} baseD={0.8} />
        <Rod a={[0, 4.35, -1.15]} b={[0, 4.25, 0]} radius={0.04}>
          <ChromeMaterial />
        </Rod>
      </group>

      <group position={[0, 2.05, 0]}>
        <mesh position={[0, 0.12, 0]} geometry={lampShadeGeo} rotation={[Math.PI, 0, 0]} scale={[1.15, 0.9, 1.15]} castShadow>
          <SteelMaterial />
        </mesh>
        <mesh position={[0, -0.04, 0]}>
          <sphereGeometry args={[0.26, 24, 24]} />
          <meshStandardMaterial
            color={photo.isDark ? '#475569' : '#fef08a'}
            emissive={photo.isDark ? '#000000' : '#f59e0b'}
            emissiveIntensity={photo.isDark ? 0 : 0.6 + (lightPct / 100) * 1.8}
            roughness={0.18}
          />
        </mesh>
        <LabLabel
          position={[1.45, 0.05, 0]}
          text={photo.isDark ? 'Gelap (0% Cahaya)' : `Cahaya Matahari (${lightPct}%)`}
          color={photo.isDark ? '#475569' : '#d97706'}
          fontSize={0.19}
        />
      </group>

      <group position={[0, STAGE_TOP + 0.65, 0]}>
        <RoundedBox position={[0, 0.62, 0]} args={[4.4, 0.14, 2.2]} radius={0.03} renderOrder={GLASS_RENDER_ORDER}>
          <Glass opacity={0.18} tint="#bbf7d0" edge={0.55} />
        </RoundedBox>
        <RoundedBox position={[0, 0, 0]} args={[4.3, 1.06, 2.08]} radius={0.05} castShadow receiveShadow>
          <meshStandardMaterial map={leafMaps.map} normalMap={leafMaps.normalMap} roughnessMap={leafMaps.roughnessMap} roughness={0.65} />
        </RoundedBox>
        <RoundedBox position={[0, -0.56, 0]} args={[4.36, 0.1, 2.14]} radius={0.025} castShadow>
          <PaintMaterial color="#15803d" roughness={0.55} />
        </RoundedBox>
        {[-1.2, 0, 1.2].map((cx) => (
          <group key={cx} position={[cx, 0.04, 0.94]}>
            <mesh castShadow>
              <capsuleGeometry args={[0.25, 0.48, 10, 18]} />
              <PaintMaterial
                color="#16a34a"
                emissive={photo.isDark ? '#000000' : '#22c55e'}
                emissiveIntensity={photo.isDark ? 0 : (photo.ratePct / 100) * 0.55}
                roughness={0.3}
              />
            </mesh>
            {[-0.12, 0, 0.12].map((gy) => (
              <mesh key={gy} position={[0, gy, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.09, 0.09, 0.04, 14]} />
                <PaintMaterial color="#4ade80" />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[-2.45, -0.2, 0.35]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 1.1, 18]} />
          <PaintMaterial color="#0284c7" roughness={0.3} />
        </mesh>
        <mesh position={[1.15, -0.62, 0.35]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.22, 0.065, 12, 24]} />
          <PaintMaterial color="#166534" roughness={0.45} />
        </mesh>
      </group>

      <EnergyParticleStream
        points={[[0, 1.55, 0.2], [0, 0.65, 0.6], [0, STAGE_TOP + 0.72, 0.95]]}
        color="#facc15"
        count={Math.max(3, Math.round(lightPct / 12))}
        radius={0.048}
        speed={photonSpeed}
        isPlaying={isPlaying}
        simSpeed={simSpeed}
        visible={!photo.isDark}
      />
      <EnergyParticleStream
        points={[[-3.0, STAGE_TOP + 0.45, 0.35], [-2.0, STAGE_TOP + 0.45, 0.45], [-0.8, STAGE_TOP + 0.65, 0.85]]}
        color="#38bdf8"
        count={Math.max(2, Math.round(waterPct / 15))}
        radius={0.044}
        speed={0.3}
        isPlaying={isPlaying}
        simSpeed={simSpeed}
        visible={waterPct > 5}
      />
      <EnergyParticleStream
        points={[[1.15, TABLE_TOP_Y + 0.35, 0.35], [1.15, STAGE_TOP + 0.05, 0.38], [0.85, STAGE_TOP + 0.65, 0.88]]}
        color="#8b5cf6"
        count={Math.max(2, Math.round(co2Pct / 15))}
        radius={0.044}
        speed={0.28}
        isPlaying={isPlaying}
        simSpeed={simSpeed}
        visible={co2Pct > 5}
      />
      <EnergyParticleStream
        points={[[0.1, STAGE_TOP + 0.68, 0.96], [1.2, STAGE_TOP + 0.78, 0.75], [2.45, STAGE_TOP + 0.92, 0.45]]}
        color="#22c55e"
        count={Math.max(2, Math.round(photo.ratePct / 12))}
        radius={0.056}
        speed={prodSpeed}
        isPlaying={isPlaying}
        simSpeed={simSpeed}
        visible={!photo.isDark && photo.ratePct > 0}
      />
      <EnergyParticleStream
        points={[[1.15, STAGE_TOP + 0.05, 0.45], [1.65, STAGE_TOP - 0.25, 0.45], [2.05, TABLE_TOP_Y + 0.35, 0.45]]}
        color="#7dd3fc"
        count={Math.max(2, Math.round(photo.ratePct / 14))}
        radius={0.042}
        speed={prodSpeed * 1.1}
        isPlaying={isPlaying}
        simSpeed={simSpeed}
        visible={!photo.isDark && photo.ratePct > 0}
      />

      <LabLabel position={[-2.7, STAGE_TOP + 0.05, 0.42]} text={`H2O (${waterPct}%)`} color="#0284c7" fontSize={0.17} />
      <LabLabel position={[0.45, TABLE_TOP_Y + 0.42, 0.5]} text={`CO2 (${co2Pct}%)`} color="#7c3aed" fontSize={0.17} />
      <LabLabel position={[2.68, STAGE_TOP + 1.18, 0.45]} text={`Glukosa (${photo.glucoseRate}) + O2`} color="#15803d" fontSize={0.18} />
    </group>
  );
};
