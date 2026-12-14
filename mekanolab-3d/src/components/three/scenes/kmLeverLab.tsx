import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMekano } from '../../../store/MekanoContext';
import { computeLeverBalance } from '../../../physics/mekanoEngine';
import { TABLE_TOP_Y } from '../SceneViewport';
import { DYNO_TOP_RING_Y, Dynamometer3D, dynamometerHookY } from '../Dynamometer3D';
import { ForceVector3D } from '../ForceVector3D';
import { LabLabel } from '../LabLabel';
import { MeasuringTools3D } from '../MeasuringTools3D';
import {
  ANCHOR_EYE_TOP,
  CORD_PITCH,
  HANGER_BASE_TOP,
  LeverStand,
  MeterBeam,
  PivotFront,
  RIDER_EYE_DROP,
  RiderClamp,
  SlottedMassHanger,
  TableAnchor,
  UNITS_PER_M,
  useCordMaterial,
} from './kmLeverParts';

/** Fulcrum height above the table: leaves a visible anchor cord even at -22 deg with lk = 80 cm and F = 150 N. */
const PIVOT_H = 3.15;
/** Rider eye wire (r 0.0085) + J-hook / ring wire radii so interlocking wires rest on each other. */
const EYE_WIRE = 0.0085;
const DYNO_RING_R = 0.072;
const DYNO_RING_WIRE = 0.016;
/** Dynamometer group offset below the hang point so its top ring rests on the rider eye. */
const DYNO_OFFSET_Y = EYE_WIRE + DYNO_RING_WIRE - DYNO_RING_R - DYNO_TOP_RING_Y;
/** Dynamometer J-hook: centre-line radius & wire radius (cord loop sits in the bend). */
const DYNO_HOOK_R = 0.05;
const DYNO_HOOK_WIRE = 0.013;
const CORD_R = 0.0065;
const LOOP_R = 0.024;

/** Modul 4A: Percobaan Tuas kuantitatif (meter beam + dinamometer). */
export const KmLeverLab: React.FC = () => {
  const { leverLoadN, leverLoadArmCm, leverEffortArmCm, leverEffortN, showVectors, showTools } = useMekano();

  const lever = useMemo(
    () =>
      computeLeverBalance({
        loadWeightN: leverLoadN,
        loadArmCm: leverLoadArmCm,
        effortArmCm: leverEffortArmCm,
        appliedEffortN: leverEffortN,
      }),
    [leverLoadN, leverLoadArmCm, leverEffortArmCm, leverEffortN],
  );

  const cordMat = useCordMaterial();

  // Smoothly damped tilt & world-vertical hanging assemblies
  const beamRef = useRef<THREE.Group>(null);
  const loadHangRef = useRef<THREE.Group>(null);
  const effortHangRef = useRef<THREE.Group>(null);
  const floorAnchorRef = useRef<THREE.Group>(null);
  const anchorCableRef = useRef<THREE.Mesh>(null);
  const hookLoopRef = useRef<THREE.Group>(null);
  const smoothTiltRef = useRef((lever.tiltDeg * Math.PI) / 180);

  const pivotY = TABLE_TOP_Y + PIVOT_H;
  const lbUnits = (leverLoadArmCm / 100) * UNITS_PER_M;
  const lkUnits = (leverEffortArmCm / 100) * UNITS_PER_M;
  const hookLocalY = dynamometerHookY(leverEffortN, 150);

  useFrame((_, delta) => {
    const targetTilt = (lever.tiltDeg * Math.PI) / 180;
    smoothTiltRef.current = THREE.MathUtils.lerp(smoothTiltRef.current, targetTilt, Math.min(1, delta * 9));
    const theta = smoothTiltRef.current;
    const c = Math.cos(theta);
    const s = Math.sin(theta);

    if (beamRef.current) beamRef.current.rotation.z = theta;

    // World positions of the rider eye-ring bottom contacts (beam frame (x, -RIDER_EYE_DROP) rotated by theta)
    const lx = -lbUnits * c + RIDER_EYE_DROP * s;
    const ly = pivotY - lbUnits * s - RIDER_EYE_DROP * c;
    const rx = lkUnits * c + RIDER_EYE_DROP * s;
    const ry = pivotY + lkUnits * s - RIDER_EYE_DROP * c;

    // Hanging hanger & spring balance stay strictly vertical under gravity
    loadHangRef.current?.position.set(lx, ly, 0);
    effortHangRef.current?.position.set(rx, ry, 0);
    floorAnchorRef.current?.position.set(rx, TABLE_TOP_Y, 0);

    // Cord loop sitting in the dynamometer hook bend -> taut braided cord -> loop on the table anchor eye
    const hookC = ry + DYNO_OFFSET_Y + hookLocalY;
    const loopC = hookC - DYNO_HOOK_R + DYNO_HOOK_WIRE + CORD_R - LOOP_R;
    hookLoopRef.current?.position.set(rx, loopC, 0);
    const cordTop = loopC - LOOP_R;
    const cordBottom = TABLE_TOP_Y + ANCHOR_EYE_TOP - EYE_WIRE - CORD_R + LOOP_R * 2;
    const len = Math.max(0.02, cordTop - cordBottom);
    if (anchorCableRef.current) {
      anchorCableRef.current.scale.set(1, len, 1);
      anchorCableRef.current.position.set(rx, cordBottom + len * 0.5, 0);
    }
    if (cordMat.map) cordMat.map.repeat.set(1, len / CORD_PITCH);
    if (cordMat.normalMap) cordMat.normalMap.repeat.set(1, len / CORD_PITCH);
  });

  return (
    <group position={[-0.35, 0, 0]}>
      {/* Cast base, column, pivot head with fixed tilt arc */}
      <group position={[0, TABLE_TOP_Y, 0]}>
        <LeverStand pivotH={PIVOT_H} />
      </group>

      {/* Static bearing front: inner race, axle nut and status jewel */}
      <group position={[0, pivotY, 0]}>
        <PivotFront balanced={lever.isBalanced} />
      </group>

      {/* Meter beam rotating about the fulcrum (0, pivotY, 0) */}
      <group ref={beamRef} position={[0, pivotY, 0]}>
        <MeterBeam />
        <RiderClamp x={-lbUnits} accent="#dc2626" />
        <RiderClamp x={lkUnits} accent="#0284c7" />
      </group>

      {/* Left: slotted-mass hanger (hook resting on the rider eye) */}
      <group ref={loadHangRef} position={[-lbUnits, pivotY - RIDER_EYE_DROP, 0]}>
        <group position={[0, EYE_WIRE * 2, 0]}>
          <SlottedMassHanger loadN={leverLoadN} />
        </group>
        <LabLabel position={[0, HANGER_BASE_TOP - 0.22, 0.32]} text={`w = ${leverLoadN} N`} color="#b45309" fontSize={0.18} />
        <ForceVector3D
          visible={showVectors}
          origin={[-0.4, -0.36, 0]}
          direction={[0, -1, 0]}
          length={Math.min(0.88, 0.55 + (leverLoadN / 120) * 0.35)}
          color="#ef4444"
        />
      </group>

      {/* Right: spring dynamometer hanging from the rider eye */}
      <group ref={effortHangRef} position={[lkUnits, pivotY - RIDER_EYE_DROP, 0]}>
        <Dynamometer3D position={[0, DYNO_OFFSET_Y, 0]} forceN={leverEffortN} maxForceN={150} label={`F = ${leverEffortN} N`} />
        <ForceVector3D
          visible={showVectors}
          origin={[0.42, -0.36, 0]}
          direction={[0, -1, 0]}
          length={Math.min(0.88, 0.55 + (leverEffortN / 150) * 0.35)}
          color="#0284c7"
        />
      </group>

      {/* Cord loop in the dynamometer hook */}
      <group ref={hookLoopRef}>
        <mesh rotation={[0, Math.PI / 2, 0]} material={cordMat} castShadow>
          <torusGeometry args={[LOOP_R, CORD_R, 8, 20]} />
        </mesh>
      </group>

      {/* Taut braided cord: hook loop -> anchor loop */}
      <mesh ref={anchorCableRef} material={cordMat} castShadow>
        <cylinderGeometry args={[CORD_R, CORD_R, 1, 10, 1, true]} />
      </mesh>

      {/* Weighted table anchor under the dynamometer, with the cord's bottom loop through its eye */}
      <group ref={floorAnchorRef} position={[lkUnits, TABLE_TOP_Y, 0]}>
        <TableAnchor />
        <mesh position={[0, ANCHOR_EYE_TOP - EYE_WIRE - CORD_R + LOOP_R, 0]} rotation={[0, Math.PI / 2, 0]} material={cordMat} castShadow>
          <torusGeometry args={[LOOP_R, CORD_R, 8, 20]} />
        </mesh>
      </group>

      <LabLabel
        position={[0, pivotY + 1.15, 0]}
        text={lever.isBalanced ? `SEIMBANG (0 deg) | KM = ${lever.mechanicalAdvantage}` : `Miring ${lever.tiltDeg} deg | F_seimbang = ${lever.requiredEffortN} N`}
        color={lever.isBalanced ? '#059669' : '#d97706'}
        fontSize={0.21}
      />

      <MeasuringTools3D
        visible={showTools}
        angleDeg={Math.abs(lever.tiltDeg)}
        timerText={`KM=${lever.mechanicalAdvantage}`}
        subLabel="KEUNTUNGAN KM"
      />
    </group>
  );
};
