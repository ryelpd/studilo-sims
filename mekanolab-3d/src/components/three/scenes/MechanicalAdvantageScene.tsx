import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useMekano } from '../../../store/MekanoContext';
import { computeInclinedPlaneMA, computeLeverBalance, computePulleyMA } from '../../../physics/mekanoEngine';
import { getGranularMaps, getLeverBeamTexture } from '../pbr/textures';
import {
  BossHead,
  BrassMaterial,
  CastIronMaterial,
  ChromeMaterial,
  GroovedPulleySheave,
  MachinedWeight,
  OakWoodMaterial,
  OpticalMetalMaterial,
  OpticalRail,
  Rod,
  RubberMaterial,
  SteelMaterial,
} from '../labMaterials';
import { TABLE_TOP_Y } from '../SceneViewport';
import { Dynamometer3D } from '../Dynamometer3D';
import { ForceVector3D } from '../ForceVector3D';
import { LabLabel } from '../LabLabel';
import { MeasuringTools3D } from '../MeasuringTools3D';

/** Sleek machined brass sliding jockey clamp wrapping snugly around the meter beam. */
const BeamJockeyClamp: React.FC<{ x: number; accent: string }> = ({ x, accent }) => (
  <group position={[x, 0, 0]}>
    <RoundedBox args={[0.16, 0.17, 0.42]} radius={0.018} smoothness={2} castShadow receiveShadow>
      <BrassMaterial />
    </RoundedBox>
    {/* Top knurled brass locking thumbscrew */}
    <mesh position={[0, 0.125, 0]} castShadow>
      <cylinderGeometry args={[0.024, 0.024, 0.08, 12]} />
      <ChromeMaterial />
    </mesh>
    <mesh position={[0, 0.175, 0]} castShadow>
      <cylinderGeometry args={[0.055, 0.055, 0.036, 16]} />
      <BrassMaterial />
    </mesh>
    {/* Center index hairline pointer on front face */}
    <mesh position={[0, 0, 0.214]}>
      <boxGeometry args={[0.022, 0.14, 0.01]} />
      <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.35} />
    </mesh>
    {/* Bottom chrome hanging eyelet */}
    <mesh position={[0, -0.115, 0]} castShadow>
      <torusGeometry args={[0.042, 0.013, 10, 18]} />
      <ChromeMaterial />
    </mesh>
  </group>
);

/**
 * Modul 4: Lab Percobaan Keuntungan Mekanik Kuantitatif (4A Tuas | 4B Bidang Miring | 4C Katrol)
 * Seluruh instrumen bertumpu langsung di atas LabTable (y = TABLE_TOP_Y = -2.2).
 */
export const MechanicalAdvantageScene: React.FC = () => {
  const {
    labKmSub,
    leverLoadN,
    leverLoadArmCm,
    leverEffortArmCm,
    leverEffortN,
    inclineLengthM,
    inclineHeightM,
    inclineFrictionOn,
    pulleyType,
    pulleyLoadN,
    pulleyLiftM,
    showVectors,
    showTools,
  } = useMekano();

  const leverRulerTex = useMemo(() => getLeverBeamTexture(), []);
  const frictionPadMaps = useMemo(() => getGranularMaps('#64748b', 0.36, [3, 1]), []);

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

  const incline = useMemo(
    () =>
      computeInclinedPlaneMA({
        loadWeightN: leverLoadN,
        lengthM: inclineLengthM,
        heightM: inclineHeightM,
        frictionCoeff: inclineFrictionOn ? 0.18 : 0,
      }),
    [leverLoadN, inclineLengthM, inclineHeightM, inclineFrictionOn],
  );

  const pulley = useMemo(
    () => computePulleyMA(pulleyLoadN, pulleyType, pulleyLiftM),
    [pulleyLoadN, pulleyType, pulleyLiftM],
  );

  // Smoothly damped tilt & world-vertical hanging assemblies for 4A Tuas
  const beamRef = useRef<THREE.Group>(null);
  const loadHangRef = useRef<THREE.Group>(null);
  const effortHangRef = useRef<THREE.Group>(null);
  const floorAnchorRef = useRef<THREE.Group>(null);
  const anchorCableRef = useRef<THREE.Mesh>(null);
  const smoothTiltRef = useRef((lever.tiltDeg * Math.PI) / 180);

  const pivotY = TABLE_TOP_Y + 2.22; // +0.02 -> generous clearance above LabTable even at 22 deg tilt

  useFrame((_, delta) => {
    if (labKmSub !== 'tuas') return;

    const targetTilt = (lever.tiltDeg * Math.PI) / 180;
    smoothTiltRef.current = THREE.MathUtils.lerp(smoothTiltRef.current, targetTilt, Math.min(1, delta * 9));
    const theta = smoothTiltRef.current;

    const lbUnits = (leverLoadArmCm / 100) * 2.8;
    const lkUnits = (leverEffortArmCm / 100) * 2.8;
    const dropEyelet = 0.12;

    if (beamRef.current) {
      beamRef.current.rotation.z = theta;
    }

    // Exact world coordinates of the left & right brass jockey bottom eyelets
    const lx = -lbUnits * Math.cos(theta) + dropEyelet * Math.sin(theta);
    const ly = pivotY - lbUnits * Math.sin(theta) - dropEyelet * Math.cos(theta);

    const rx = lkUnits * Math.cos(theta) + dropEyelet * Math.sin(theta);
    const ry = pivotY + lkUnits * Math.sin(theta) - dropEyelet * Math.cos(theta);

    // Keep hanging brass weight & spring dynamometer STRICTLY VERTICAL under gravity!
    if (loadHangRef.current) {
      loadHangRef.current.position.set(lx, ly, 0);
    }
    if (effortHangRef.current) {
      effortHangRef.current.position.set(rx, ry, 0);
    }
    if (floorAnchorRef.current) {
      floorAnchorRef.current.position.set(rx, TABLE_TOP_Y, 0);
    }

    // Taut vertical chrome tie rod connecting Dynamometer3D bottom brass hook down to floor anchor eyelet
    if (anchorCableRef.current) {
      const stretch01 = Math.max(0.05, Math.min(1, leverEffortN / 150));
      const pointerY = 0.34 - (0.36 + stretch01 * 0.44);
      const dynoHookWorldY = ry - 0.68 + pointerY - 0.34;
      const anchorEyeletY = TABLE_TOP_Y + 0.1;
      const len = Math.max(0.04, dynoHookWorldY - anchorEyeletY);
      anchorCableRef.current.scale.set(1, len, 1);
      anchorCableRef.current.position.set(rx, anchorEyeletY + len * 0.5, 0);
    }
  });

  // ==================== 4A. PERCOBAAN TUAS ====================
  if (labKmSub === 'tuas') {
    const lbUnits = (leverLoadArmCm / 100) * 2.8;
    const lkUnits = (leverEffortArmCm / 100) * 2.8;

    return (
      <group position={[-0.35, 0, 0]}>
        {/* Rear-Offset Precision Fulcrum Stand (column sits behind z=-0.34 so hanging weights NEVER collide!) */}
        <group position={[0, TABLE_TOP_Y, 0]}>
          <RoundedBox args={[1.45, 0.14, 1.15]} radius={0.03} smoothness={3} position={[0, 0.07, -0.18]} castShadow receiveShadow>
            <CastIronMaterial color="#252f3b" />
          </RoundedBox>
          <mesh position={[0, 0.17, -0.36]} castShadow>
            <cylinderGeometry args={[0.14, 0.16, 0.08, 6]} />
            <BrassMaterial />
          </mesh>
          {/* Rigid vertical brushed-steel stand column behind beam plane */}
          <RoundedBox args={[0.18, 2.24, 0.18]} radius={0.025} smoothness={2} position={[0, 1.24, -0.36]} castShadow receiveShadow>
            <SteelMaterial roughness={0.28} />
          </RoundedBox>
          {/* Cantilevered pivot head & chrome axle pin extending cleanly forward to z=0 */}
          <RoundedBox args={[0.26, 0.24, 0.28]} radius={0.03} position={[0, 2.22, -0.28]} castShadow>
            <CastIronMaterial color="#2a3542" />
          </RoundedBox>
          <mesh position={[0, 2.22, -0.06]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.058, 0.058, 0.56, 20]} />
            <ChromeMaterial />
          </mesh>
        </group>

        {/* Machined Brass Pivot Bezel + Inlaid Status Jewel & Rear Degree Protractor */}
        <group position={[0, pivotY, 0]}>
          <mesh position={[0, 0, -0.19]} rotation={[0, 0, Math.PI]}>
            <ringGeometry args={[0.16, 0.52, 36, 1, 0, Math.PI]} />
            <meshStandardMaterial color="#e2e8f0" transparent opacity={0.55} side={THREE.DoubleSide} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0, 0.215]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.125, 0.135, 0.035, 24]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[0, 0, 0.236]}>
            <sphereGeometry args={[0.068, 20, 16]} />
            <meshPhysicalMaterial
              color={lever.isBalanced ? '#10b981' : '#f59e0b'}
              emissive={lever.isBalanced ? '#059669' : '#d97706'}
              emissiveIntensity={lever.isBalanced ? 1.1 : 0.45}
              roughness={0.12}
              clearcoat={1}
            />
          </mesh>
        </group>

        {/* Calibrated Center-Zero Hardwood & Enamel Meter Beam rotating smoothly around fulcrum (0, pivotY, 0) */}
        <group ref={beamRef} position={[0, pivotY, 0]}>
          {/* Beam spans [-2.6, +3.1] (length 5.7, centered at x = +0.25) */}
          <RoundedBox args={[5.7, 0.13, 0.36]} radius={0.02} smoothness={2} position={[0.25, 0, 0]} castShadow receiveShadow>
            <OakWoodMaterial repeat={[2.2, 0.35]} />
          </RoundedBox>
          {/* Front & Back Center-Zero Metric Scale Strips */}
          <mesh position={[0.25, 0, 0.184]}>
            <planeGeometry args={[5.62, 0.115]} />
            <meshStandardMaterial map={leverRulerTex} roughness={0.42} metalness={0.04} />
          </mesh>
          {/* Brass End Collars */}
          {[-2.6, 3.1].map((ex) => (
            <mesh key={ex} position={[ex, 0, 0]} castShadow>
              <boxGeometry args={[0.075, 0.145, 0.38]} />
              <BrassMaterial />
            </mesh>
          ))}
          {/* Center Brass Pivot Boss */}
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.11, 0.11, 0.41, 20]} />
            <BrassMaterial />
          </mesh>

          {/* Left & Right Precision Brass Sliding Jockey Clamps (Riders) */}
          <BeamJockeyClamp x={-lbUnits} accent="#ef4444" />
          <BeamJockeyClamp x={lkUnits} accent="#0284c7" />
        </group>

        {/* Left Hanging Brass Load w — ALWAYS STRICTLY VERTICAL under gravity */}
        <group ref={loadHangRef} position={[-lbUnits, pivotY - 0.12, 0]}>
          <Rod a={[0, 0, 0]} b={[0, -0.34, 0]} radius={0.016}>
            <ChromeMaterial />
          </Rod>
          <MachinedWeight
            position={[0, -0.94, 0]}
            radius={0.21 + (leverLoadN / 120) * 0.09}
            height={0.44}
            hooked
            accentColor="#b45309"
          />
          <LabLabel position={[0, -1.16, 0.32]} text={`w = ${leverLoadN} N`} color="#b45309" fontSize={0.18} />
          <ForceVector3D
            visible={showVectors}
            origin={[-0.44, -0.36, 0]}
            direction={[0, -1, 0]}
            length={Math.min(0.88, 0.55 + (leverLoadN / 120) * 0.35)}
            color="#ef4444"
          />
        </group>

        {/* Right Spring Dynamometer3D — ALWAYS STRICTLY VERTICAL under tension */}
        <group ref={effortHangRef} position={[lkUnits, pivotY - 0.12, 0]}>
          <Dynamometer3D
            position={[0, -0.68, 0]}
            forceN={leverEffortN}
            maxForceN={150}
            label={`F = ${leverEffortN} N`}
          />
          <ForceVector3D
            visible={showVectors}
            origin={[0.42, -0.36, 0]}
            direction={[0, -1, 0]}
            length={Math.min(0.88, 0.55 + (leverEffortN / 150) * 0.35)}
            color="#0284c7"
          />
        </group>

        {/* Taut Chrome Floor Anchor Tie Cable connecting Dynamometer Hook -> Floor Anchor Ring */}
        <mesh ref={anchorCableRef} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 1, 10]} />
          <ChromeMaterial />
        </mesh>

        {/* Sliding Cast-Iron & Brass Floor Anchor Ring directly underneath effort dynamometer */}
        <group ref={floorAnchorRef} position={[lkUnits, TABLE_TOP_Y, 0]}>
          <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.18, 0.22, 0.06, 22]} />
            <CastIronMaterial />
          </mesh>
          <mesh position={[0, 0.095, 0]} castShadow>
            <torusGeometry args={[0.056, 0.015, 10, 20]} />
            <BrassMaterial />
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
  }

  // ==================== 4B. PERCOBAAN BIDANG MIRING ====================
  if (labKmSub === 'bidang_miring') {
    const theta = (incline.angleDeg * Math.PI) / 180;
    const rampVisualLen = 2.6 + (inclineLengthM / 5) * 2.6;
    const heightVisual = rampVisualLen * Math.sin(theta);
    const startX = -rampVisualLen * 0.5 * Math.cos(theta);
    const endX = rampVisualLen * 0.5 * Math.cos(theta);
    const baseTrackY = TABLE_TOP_Y + 0.18;

    return (
      <group position={[-0.35, 0, 0]}>
        <OpticalRail position={[0, TABLE_TOP_Y, 0]} length={rampVisualLen + 1.4} width={1.45} height={0.14} showRuler={false} />

        {/* Left Hinge Anchor Block */}
        <RoundedBox args={[0.32, 0.16, 1.05]} radius={0.025} position={[startX, baseTrackY - 0.04, 0]} castShadow>
          <CastIronMaterial />
        </RoundedBox>
        <mesh position={[startX, baseTrackY + 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 1.12, 16]} />
          <BrassMaterial />
        </mesh>

        {/* Right Vertical Chrome Height Mast + Sliding BossHead Support */}
        <group position={[endX, TABLE_TOP_Y + 0.14, 0]}>
          <RoundedBox args={[0.48, 0.12, 0.92]} radius={0.025} position={[0, 0.06, 0]} castShadow>
            <CastIronMaterial />
          </RoundedBox>
          <mesh position={[0, 1.45, 0]} castShadow>
            <cylinderGeometry args={[0.052, 0.052, 2.85, 18]} />
            <ChromeMaterial />
          </mesh>
          <BossHead position={[0, Math.max(0.2, heightVisual), 0]} rotation={[0, Math.PI / 2, 0]} />
          <RoundedBox args={[0.24, 0.08, 1.02]} radius={0.02} position={[-0.08, Math.max(0.2, heightVisual), 0]} castShadow>
            <BrassMaterial />
          </RoundedBox>
        </group>

        {/* Tilted Oak & Brushed Steel Ramp + Wheeled Hall's Lab Carriage + Inline Dynamometer3D */}
        <group position={[startX, baseTrackY + 0.04, 0]} rotation={[0, 0, theta]}>
          <RoundedBox args={[rampVisualLen, 0.12, 1.08]} radius={0.02} position={[rampVisualLen / 2, 0.06, 0]} castShadow receiveShadow>
            {inclineFrictionOn ? (
              <meshStandardMaterial map={frictionPadMaps.map} normalMap={frictionPadMaps.normalMap} roughness={0.92} />
            ) : (
              <SteelMaterial roughness={0.22} />
            )}
          </RoundedBox>
          {[-0.51, 0.51].map((rz) => (
            <mesh key={rz} position={[rampVisualLen / 2, 0.14, rz]} castShadow>
              <boxGeometry args={[rampVisualLen, 0.045, 0.045]} />
              <OakWoodMaterial repeat={[2, 0.2]} />
            </mesh>
          ))}

          {/* Precision Hall's Carriage Block with Brass Body & 4 Chrome/Rubber Wheels (or Friction Sled) */}
          <group position={[rampVisualLen * 0.34, 0.12, 0]}>
            {!inclineFrictionOn ? (
              [-0.22, 0.22].map((wx) =>
                [-0.31, 0.31].map((wz) => (
                  <mesh key={`${wx}-${wz}`} position={[wx, 0.055, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <cylinderGeometry args={[0.065, 0.065, 0.05, 18]} />
                    <ChromeMaterial />
                  </mesh>
                )),
              )
            ) : (
              [-0.22, 0.22].map((rz) => (
                <mesh key={rz} position={[0, 0.025, rz]} castShadow>
                  <boxGeometry args={[0.72, 0.05, 0.08]} />
                  <RubberMaterial />
                </mesh>
              ))
            )}
            <RoundedBox args={[0.68, 0.44, 0.58]} radius={0.035} smoothness={3} position={[0, 0.28, 0]} castShadow receiveShadow>
              <BrassMaterial />
            </RoundedBox>
            {/* Front brass tow eyelet */}
            <mesh position={[0.37, 0.26, 0]} castShadow>
              <torusGeometry args={[0.045, 0.014, 10, 18]} />
              <ChromeMaterial />
            </mesh>
          </group>

          {/* Top Ramp Brass Anchor Post & Hook */}
          <group position={[rampVisualLen - 0.12, 0.12, 0]}>
            <mesh position={[0, 0.16, 0]} castShadow>
              <cylinderGeometry args={[0.045, 0.055, 0.32, 16]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[-0.06, 0.26, 0]} castShadow>
              <torusGeometry args={[0.042, 0.013, 10, 18]} />
              <ChromeMaterial />
            </mesh>
          </group>

          {/* Inline Fresnel Dynamometer3D: top ring anchored at post, bottom pull hook pulls carriage */}
          {(() => {
            const dynoX = rampVisualLen - 0.88;
            const stretch01 = Math.max(0.05, Math.min(1, incline.actualEffortN / 120));
            const pointerY = 0.34 - (0.36 + stretch01 * 0.44);
            const hookWorldX = dynoX + (pointerY - 0.34);
            const carriageEyeX = rampVisualLen * 0.34 + 0.4;
            return (
              <>
                <Rod a={[carriageEyeX, 0.38, 0]} b={[hookWorldX, 0.38, 0]} radius={0.015}>
                  <ChromeMaterial />
                </Rod>
                <Dynamometer3D
                  position={[dynoX, 0.38, 0]}
                  rotation={[0, 0, -Math.PI / 2]}
                  forceN={incline.actualEffortN}
                  maxForceN={120}
                  label={`F=${incline.actualEffortN} N`}
                />
              </>
            );
          })()}

          <ForceVector3D
            visible={showVectors}
            origin={[rampVisualLen * 0.48, 0.78, 0.35]}
            direction={[1, 0, 0]}
            length={0.75}
            color="#0284c7"
            label={`F=${incline.actualEffortN} N`}
          />
        </group>

        <LabLabel
          position={[0, TABLE_TOP_Y + 3.45, 0]}
          text={`Bidang Miring: KM=${incline.actualMA} | s=${inclineLengthM.toFixed(1)}m | h=${incline.clampedHeightM}m`}
          color="#0369a1"
          fontSize={0.2}
        />

        <MeasuringTools3D
          visible={showTools}
          angleDeg={incline.angleDeg}
          timerText={`KM=${incline.actualMA}`}
          subLabel="KEUNTUNGAN KM"
        />
      </group>
    );
  }

  // ==================== 4C. MEJA PERCOBAAN KATROL ====================
  const gantryH = 4.18;
  const topBeamY = TABLE_TOP_Y + gantryH; // 1.98
  const beamBottomY = topBeamY - 0.1; // 1.88
  const upperSheaveY = topBeamY - 0.56; // 1.42
  const lowerLoadY = TABLE_TOP_Y + 0.12 + (pulleyLiftM / 2.5) * 0.72; // -2.08 .. -1.36
  // Exact hook interlock: MachinedWeight hook center = lowerLoadY + 0.715;
  // GroovedPulleySheave (r=0.28) bottom eyelet center = lowerSheaveY - 0.45 -> zero overlap!
  const lowerSheaveY = lowerLoadY + 1.155; // -0.925 .. -0.205
  const liftFrac = pulleyLiftM / 2.5;
  const dynoY = 0.22 - liftFrac * 0.55; // moves down smoothly as load rises, always well above table
  const dynoTopRingY = dynoY + 0.68;

  // Per-mode exact pulley & continuous-rope geometry (all strands strictly vertical, zero diagonals)
  const ropeSpin = pulleyLiftM * 2.8;
  const isTetap = pulleyType === 'tetap';
  const isBebas = pulleyType === 'bebas';
  const isMajemuk3 = pulleyType === 'majemuk_3';
  const isMajemuk4 = pulleyType === 'majemuk_4';

  const effortX = isTetap ? 0.32 : isBebas ? 0.412 : isMajemuk3 ? 0.53 : 0.51;
  const weightX = isTetap ? -0.32 : isMajemuk4 ? -0.34 : -0.35;

  return (
    <group position={[-0.25, 0, 0]}>
      {/* Sturdy Cast-Iron & Chrome Lab Gantry Frame resting flush on LabTable */}
      {[-1.95, 1.95].map((x) => (
        <group key={x} position={[x, TABLE_TOP_Y, 0]}>
          <RoundedBox args={[0.56, 0.14, 1.05]} radius={0.03} smoothness={3} position={[0, 0.07, 0]} castShadow receiveShadow>
            <CastIronMaterial />
          </RoundedBox>
          <mesh position={[0, 0.17, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.13, 0.06, 6]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[0, gantryH / 2 + 0.04, 0]} castShadow>
            <cylinderGeometry args={[0.056, 0.056, gantryH, 18]} />
            <ChromeMaterial />
          </mesh>
        </group>
      ))}
      <RoundedBox args={[4.25, 0.2, 0.34]} radius={0.025} smoothness={2} position={[0, topBeamY, 0]} castShadow receiveShadow>
        <OpticalMetalMaterial repeat={[3, 1]} color="#788492" roughness={0.44} />
      </RoundedBox>

      {/* ==================== MODE 1: KATROL TETAP (KM = 1) ==================== */}
      {isTetap && (
        <>
          <group position={[0, upperSheaveY, 0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.048, 0.048, 0.12, 14]} />
              <BrassMaterial />
            </mesh>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.36} spinAngle={-ropeSpin} mountType="top" />
            <mesh castShadow>
              <torusGeometry args={[0.32, 0.02, 10, 28, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>
          {/* Left vertical load strand -> weight hook */}
          <Rod a={[-0.32, upperSheaveY, 0]} b={[-0.32, lowerLoadY + 0.715, 0]} radius={0.02}>
            <RubberMaterial color="#b45309" />
          </Rod>
          {/* Right vertical effort strand -> dynamometer top brass ring */}
          <Rod a={[0.32, upperSheaveY, 0]} b={[0.32, dynoTopRingY, 0]} radius={0.02}>
            <RubberMaterial color="#b45309" />
          </Rod>
        </>
      )}

      {/* ==================== MODE 2: KATROL BEBAS (KM = 2) ==================== */}
      {isBebas && (
        <>
          {/* Ceiling anchor boss for Strand 1 (x = -0.592) */}
          <group position={[-0.592, beamBottomY, 0]}>
            <mesh position={[0, -0.02, 0]} castShadow>
              <cylinderGeometry args={[0.042, 0.042, 0.06, 12]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, -0.065, 0]} castShadow>
              <torusGeometry args={[0.036, 0.011, 8, 16]} />
              <ChromeMaterial />
            </mesh>
          </group>

          {/* Upper fixed redirect pulley (x = +0.152, r = 0.30, groove = 0.26 -> tangents -0.108 & +0.412) */}
          <group position={[0.152, upperSheaveY, 0]}>
            <mesh position={[0, 0.44, 0]} castShadow>
              <cylinderGeometry args={[0.045, 0.045, 0.14, 14]} />
              <BrassMaterial />
            </mesh>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.3} spinAngle={-ropeSpin * 2} mountType="top" />
            <mesh castShadow>
              <torusGeometry args={[0.26, 0.02, 10, 28, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>

          {/* Movable lower pulley (x = -0.35, r = 0.28, groove = 0.242 -> tangents -0.592 & -0.108) */}
          <group position={[-0.35, lowerSheaveY, 0]}>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.28} spinAngle={ropeSpin} mountType="bottom" />
            <mesh rotation={[0, 0, Math.PI]} castShadow>
              <torusGeometry args={[0.242, 0.02, 10, 28, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>

          {/* Strand 1 (ceiling anchor -> lower left), Strand 2 (lower right -> upper left), Effort (upper right -> dyno) */}
          <Rod a={[-0.592, beamBottomY - 0.065, 0]} b={[-0.592, lowerSheaveY, 0]} radius={0.02}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[-0.108, lowerSheaveY, 0]} b={[-0.108, upperSheaveY, 0]} radius={0.02}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[0.412, upperSheaveY, 0]} b={[0.412, dynoTopRingY, 0]} radius={0.02}>
            <RubberMaterial color="#b45309" />
          </Rod>
        </>
      )}

      {/* ==================== MODE 3: KATROL MAJEMUK 3 TALI (KM = 3) ==================== */}
      {isMajemuk3 && (
        <>
          {/* Small upper fixed pulley (x = -0.47, r = 0.145, groove = 0.12 -> tangents -0.59 & -0.35) */}
          <group position={[-0.47, upperSheaveY - 0.12, 0]}>
            <Rod a={[0, 0.26, 0]} b={[0, beamBottomY - (upperSheaveY - 0.12), 0]} radius={0.028}>
              <ChromeMaterial />
            </Rod>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.145} spinAngle={-ropeSpin} mountType="top" />
            <mesh castShadow>
              <torusGeometry args={[0.12, 0.018, 10, 24, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>

          {/* Main upper fixed pulley (x = +0.21, r = 0.36, groove = 0.32 -> tangents -0.11 & +0.53) */}
          <group position={[0.21, upperSheaveY, 0]}>
            <mesh position={[0, 0.46, 0]} castShadow>
              <cylinderGeometry args={[0.048, 0.048, 0.12, 14]} />
              <BrassMaterial />
            </mesh>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.36} spinAngle={-ropeSpin * 3} mountType="top" />
            <mesh castShadow>
              <torusGeometry args={[0.32, 0.02, 10, 28, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>

          {/* Movable lower pulley (x = -0.35, r = 0.28, groove = 0.24 -> tangents -0.59 & -0.11; top eyelet anchors Strand 2) */}
          <group position={[-0.35, lowerSheaveY, 0]}>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.28} spinAngle={ropeSpin * 2} mountType="both" />
            <mesh rotation={[0, 0, Math.PI]} castShadow>
              <torusGeometry args={[0.24, 0.02, 10, 28, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>

          {/* Continuous 3-strand rope: Strand 2 (lower top eyelet -> small upper right), Strand 1 (small upper left -> lower left), Strand 3 (lower right -> main upper left), Effort (main upper right -> dyno) */}
          <Rod a={[-0.35, lowerSheaveY + 0.45, 0]} b={[-0.35, upperSheaveY - 0.12, 0]} radius={0.018}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[-0.59, upperSheaveY - 0.12, 0]} b={[-0.59, lowerSheaveY, 0]} radius={0.019}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[-0.11, lowerSheaveY, 0]} b={[-0.11, upperSheaveY, 0]} radius={0.019}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[0.53, upperSheaveY, 0]} b={[0.53, dynoTopRingY, 0]} radius={0.02}>
            <RubberMaterial color="#b45309" />
          </Rod>
        </>
      )}

      {/* ==================== MODE 4: KATROL MAJEMUK 4 TALI (KM = 4) ==================== */}
      {isMajemuk4 && (
        <>
          {/* Ceiling anchor boss for Strand 2 (x = -0.47) */}
          <group position={[-0.47, beamBottomY, 0]}>
            <mesh position={[0, -0.02, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.04, 0.06, 12]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, -0.065, 0]} castShadow>
              <torusGeometry args={[0.034, 0.01, 8, 16]} />
              <ChromeMaterial />
            </mesh>
          </group>

          {/* Upper Inner Fixed Pulley (x = -0.41, y = upperSheaveY - 0.42, r = 0.21, groove = 0.18 -> tangents -0.59 & -0.23) */}
          <group position={[-0.41, upperSheaveY - 0.42, 0]}>
            <Rod a={[0, 0.32, 0]} b={[0, beamBottomY - (upperSheaveY - 0.42), 0]} radius={0.026}>
              <ChromeMaterial />
            </Rod>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.21} spinAngle={-ropeSpin * 2} mountType="top" />
            <mesh castShadow>
              <torusGeometry args={[0.18, 0.018, 10, 24, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>

          {/* Upper Outer Fixed Pulley (x = +0.21, y = upperSheaveY, r = 0.34, groove = 0.30 -> tangents -0.09 & +0.51) */}
          <group position={[0.21, upperSheaveY, 0]}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <cylinderGeometry args={[0.048, 0.048, 0.14, 14]} />
              <BrassMaterial />
            </mesh>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.34} spinAngle={-ropeSpin * 4} mountType="top" />
            <mesh castShadow>
              <torusGeometry args={[0.3, 0.02, 10, 28, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>

          {/* Lower Movable Block: Lower Outer (x = -0.34, r = 0.29, groove = 0.25 -> -0.59 & -0.09) + Lower Inner (x = -0.35, r = 0.145, groove = 0.12 -> -0.47 & -0.23) */}
          <group position={[-0.34, lowerSheaveY, 0]}>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.29} spinAngle={ropeSpin * 3} mountType="bottom" />
            <mesh rotation={[0, 0, Math.PI]} castShadow>
              <torusGeometry args={[0.25, 0.02, 10, 28, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
            {/* Rigid steel link bar joining Lower Inner & Lower Outer movable block */}
            <Rod a={[0, 0.08, -0.08]} b={[-0.01, 0.48, -0.08]} radius={0.022}>
              <SteelMaterial color="#475569" />
            </Rod>
            <Rod a={[0, 0.08, 0.08]} b={[-0.01, 0.48, 0.08]} radius={0.022}>
              <SteelMaterial color="#475569" />
            </Rod>
          </group>
          <group position={[-0.35, lowerSheaveY + 0.48, 0]}>
            <GroovedPulleySheave position={[0, 0, 0]} radius={0.145} spinAngle={ropeSpin} mountType="none" />
            <mesh rotation={[0, 0, Math.PI]} castShadow>
              <torusGeometry args={[0.12, 0.018, 10, 24, Math.PI]} />
              <RubberMaterial color="#b45309" />
            </mesh>
          </group>

          {/* 4 strictly vertical supporting strands + 1 vertical effort strand */}
          <Rod a={[-0.47, beamBottomY - 0.065, 0]} b={[-0.47, lowerSheaveY + 0.48, 0]} radius={0.017}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[-0.23, lowerSheaveY + 0.48, 0]} b={[-0.23, upperSheaveY - 0.42, 0]} radius={0.017}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[-0.59, upperSheaveY - 0.42, 0]} b={[-0.59, lowerSheaveY, 0]} radius={0.018}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[-0.09, lowerSheaveY, 0]} b={[-0.09, upperSheaveY, 0]} radius={0.019}>
            <RubberMaterial color="#b45309" />
          </Rod>
          <Rod a={[0.51, upperSheaveY, 0]} b={[0.51, dynoTopRingY, 0]} radius={0.02}>
            <RubberMaterial color="#b45309" />
          </Rod>
        </>
      )}

      {/* Lifted Lathed Brass Weight Load Stack cleanly hooked under lower pulley */}
      <group position={[weightX, lowerLoadY, 0]}>
        <MachinedWeight position={[0, 0, 0]} radius={0.31} height={0.56} hooked accentColor="#b45309" />
        <LabLabel position={[0, 0.28, 0.42]} text={`w=${pulleyLoadN} N`} color="#b45309" fontSize={0.17} />
        <ForceVector3D
          visible={showVectors}
          origin={[-0.52, 0.48, 0]}
          direction={[0, -1, 0]}
          length={0.55}
          color="#ef4444"
        />
      </group>

      {/* Strictly Vertical Dynamometer3D directly in-line with effort strand */}
      <Dynamometer3D
        position={[effortX, dynoY, 0]}
        forceN={pulley.effortN}
        maxForceN={200}
        label={`F=${pulley.effortN} N`}
      />
      <ForceVector3D
        visible={showVectors}
        origin={[effortX + 0.46, dynoY - 0.08, 0]}
        direction={[0, -1, 0]}
        length={0.42 + (pulley.effortN / 200) * 0.48}
        color="#0284c7"
      />

      <LabLabel
        position={[0, topBeamY + 0.42, 0]}
        text={`${pulley.title} | KM=${pulley.km} | Tali=${pulley.ropePulledM}m`}
        color="#0369a1"
        fontSize={0.2}
      />

      <MeasuringTools3D visible={showTools} angleDeg={90} timerText={`KM=${pulley.km}`} subLabel="KEUNTUNGAN KM" />
    </group>
  );
};
