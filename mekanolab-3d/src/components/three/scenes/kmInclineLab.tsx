import React, { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useMekano } from '../../../store/MekanoContext';
import { computeInclinedPlaneMA } from '../../../physics/mekanoEngine';
import { TABLE_TOP_Y } from '../SceneViewport';
import { Dynamometer3D, DYNO_TOP_RING_Y, dynamometerHookY } from '../Dynamometer3D';
import { ForceVector3D } from '../ForceVector3D';
import { LabLabel } from '../LabLabel';
import { MeasuringTools3D } from '../MeasuringTools3D';
import {
  AXIS_Y,
  Bar,
  BOARD_HALF_T,
  BOARD_OVERHANG,
  BOARD_START,
  BOARD_TOP,
  ClevisAnchor,
  DECK_BOTTOM,
  DECK_H,
  DECK_HALF_W,
  DECK_TOP,
  DIM_Z,
  DimensionLine,
  FrictionSled,
  getRampScaleTexture,
  HallsCarriage,
  HingeAndDial,
  HingeMovingParts,
  JackSupport,
  LevelingFoot,
  LIP_TOP,
  LIP_W,
  LIP_Z,
  MAT_T,
  ROLLER_R,
  SCALE_RAIL_W,
  SCALE_RAIL_Z,
  SpiritLevel,
  STRING_Y,
  TOW_EYE_X,
  useInclineMaterials,
  type V3,
} from './kmInclineParts';

const DYNO_MAX_N = 120;
/** Inner radius of the dynamometer top ring minus the anchor pin radius (ring rests on the pin). */
const RING_ON_PIN = 0.043;

/**
 * Modul 4B: Percobaan Bidang Miring kuantitatif.
 * Anodised aluminium ramp on a piano hinge with quadrant protractor, resting on the roller of a
 * screw-jack support at exactly s (slope length) from the hinge; Hall's carriage (or rubber-padded
 * sled on emery cloth when friction is on) with slotted masses = w, pulled up the slope through an
 * in-line spring balance anchored to a clevis post at the top of the board.
 */
export const KmInclineLab: React.FC = () => {
  const { leverLoadN, inclineLengthM, inclineHeightM, inclineFrictionOn, showVectors, showTools } = useMekano();
  const m = useInclineMaterials();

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

  // Exact geometric angle (asin(h/s)) so the drawn triangle matches s and h.
  const sinT = Math.min(0.999, incline.clampedHeightM / Math.max(1, inclineLengthM));
  const theta = Math.asin(sinT);
  const cosT = Math.cos(theta);

  /* ---- Layout (group-local, y measured from the table top) ---- */
  const L = 2.6 + (inclineLengthM / 5) * 2.6; // hinge axis -> support contact, scene units
  const kPerM = L / inclineLengthM;
  const axisX = -(L - 0.12) / 2;
  const deckX0 = axisX - 0.62;
  const deckX1 = axisX + L + 0.5;
  const deckLen = deckX1 - deckX0;
  const deckCx = (deckX0 + deckX1) / 2;
  const boardEnd = L + BOARD_OVERHANG;
  const hVis = L * sinT;

  // Support roller centre: tangent to the board underside at ramp-local x = L.
  const rollerOff = BOARD_HALF_T + ROLLER_R;
  const rollerX = axisX + L * cosT + rollerOff * sinT;
  const rollerY = AXIS_Y + L * sinT - rollerOff * cosT;

  // Pull chain along the slope (ramp-local x).
  const pinX = boardEnd - 0.12;
  const dynoX = pinX - RING_ON_PIN - DYNO_TOP_RING_Y;
  const hookBowlX = dynoX + dynamometerHookY(incline.actualEffortN, DYNO_MAX_N) - 0.05;
  const cordLen = 0.25 + Math.max(0, L - 3.38) * 0.5;
  const eyeX = hookBowlX - 0.022 - cordLen;
  const cx = eyeX - TOW_EYE_X;
  const bodyBaseY = inclineFrictionOn ? BOARD_TOP + MAT_T : BOARD_TOP;

  const stripX0 = 0.07;
  const stripLen = L + 0.17;
  const scaleTex = useMemo(
    () => getRampScaleTexture(inclineLengthM, kPerM, stripX0, stripLen),
    [inclineLengthM, kPerM, stripLen],
  );

  const ribLen = L - 0.2 - 0.6;
  const feetX = [axisX - 0.45, axisX + L + 0.35, ...(L > 4 ? [axisX + L / 2 - 0.08] : [])];

  const topWorld = AXIS_Y + boardEnd * sinT + (STRING_Y + 0.25) * cosT;
  const labelY = Math.max(3.45, topWorld + 0.65);

  const hx = rollerX + 0.42;
  const P: V3 = [axisX + L * cosT, AXIS_Y + hVis, DIM_Z];

  return (
    <group position={[-0.35, TABLE_TOP_Y, 0]}>
      {/* ============ Levelled anodised base deck ============ */}
      {feetX.map((x) =>
        [-0.56, 0.56].map((z) => <LevelingFoot key={`${x}${z}`} position={[x, 0, z]} m={m} />),
      )}
      <RoundedBox
        args={[deckLen, DECK_H, DECK_HALF_W * 2]}
        radius={0.025}
        smoothness={3}
        position={[deckCx, DECK_BOTTOM + DECK_H / 2, 0]}
        material={m.aluDark}
        castShadow
        receiveShadow
      />
      {/* T-slots */}
      <mesh position={[axisX + (0.35 + L + 0.42) / 2, DECK_TOP - 0.001, 0]} material={m.slot} receiveShadow>
        <boxGeometry args={[L + 0.07, 0.01, 0.06]} />
      </mesh>
      {[-0.36, 0.36].map((z) => (
        <mesh key={z} position={[deckCx, DECK_TOP - 0.001, z]} material={m.slot} receiveShadow>
          <boxGeometry args={[deckLen - 0.3, 0.01, 0.035]} />
        </mesh>
      ))}
      {/* Engraved brass nameplate on the deck front */}
      <mesh position={[deckCx, DECK_BOTTOM + DECK_H / 2, DECK_HALF_W + 0.004]} material={m.nameplate} castShadow>
        <boxGeometry args={[Math.min(2.2, deckLen - 0.8), 0.072, 0.008]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[deckCx + s * (Math.min(2.2, deckLen - 0.8) / 2 + 0.05), DECK_BOTTOM + DECK_H / 2, DECK_HALF_W + 0.004]}
          rotation={[Math.PI / 2, 0, 0]}
          material={m.brass}
        >
          <cylinderGeometry args={[0.018, 0.018, 0.008, 16]} />
        </mesh>
      ))}
      <SpiritLevel position={[axisX + L + 0.3, DECK_TOP, 0.52]} m={m} />

      {/* ============ Piano hinge + quadrant protractor ============ */}
      <group position={[axisX, AXIS_Y, 0]}>
        <HingeAndDial m={m} />
      </group>

      {/* ============ Screw-jack roller support (meets the board underside exactly at s) ============ */}
      <JackSupport x={rollerX} rollerY={rollerY} m={m} />

      {/* ============ Height h dimension (vertical rise of the support point) ============ */}
      <DimensionLine a={[hx, AXIS_Y, DIM_Z]} b={[hx, AXIS_Y + hVis, DIM_Z]} material={m.dimH} />
      <Bar a={P} b={[hx + 0.07, P[1], DIM_Z]} r={0.004} material={m.dimH} shadow={false} />
      <Bar a={[axisX, AXIS_Y, DIM_Z]} b={[hx + 0.07, AXIS_Y, DIM_Z]} r={0.004} material={m.dimH} shadow={false} />
      <LabLabel
        position={[hx + 0.42, AXIS_Y + hVis / 2, DIM_Z]}
        text={`h = ${incline.clampedHeightM.toFixed(2)} m`}
        color="#6d28d9"
        fontSize={0.16}
      />

      {/* ============ Tilting ramp (ramp-local frame on the hinge axis) ============ */}
      <group position={[axisX, AXIS_Y, 0]} rotation={[0, 0, theta]}>
        <HingeMovingParts m={m} />

        {/* Anodised aluminium board, side rails, end cap, underside ribs */}
        <mesh position={[(BOARD_START + boardEnd) / 2, 0, 0]} material={m.aluBoard} castShadow receiveShadow>
          <boxGeometry args={[boardEnd - BOARD_START, BOARD_HALF_T * 2, 0.98]} />
        </mesh>
        {[
          { z: -LIP_Z, w: LIP_W },
          { z: SCALE_RAIL_Z, w: SCALE_RAIL_W },
        ].map(({ z, w }) => (
          <RoundedBox
            key={z}
            args={[boardEnd - BOARD_START - 0.004, LIP_TOP + 0.036, w]}
            radius={0.012}
            smoothness={3}
            position={[(BOARD_START + boardEnd) / 2, (LIP_TOP - 0.036) / 2, z]}
            material={m.aluSatin}
            castShadow
            receiveShadow
          />
        ))}
        <RoundedBox
          args={[0.026, LIP_TOP + 0.05, 1.08]}
          radius={0.008}
          smoothness={2}
          position={[boardEnd + 0.011, (LIP_TOP - 0.045) / 2, 0.005]}
          material={m.plastic}
          castShadow
        />
        {[-0.3, 0.3].map((z) => (
          <mesh key={z} position={[0.6 + ribLen / 2, -BOARD_HALF_T - 0.0125, z]} material={m.aluDark} castShadow>
            <boxGeometry args={[ribLen, 0.025, 0.02]} />
          </mesh>
        ))}

        {/* Laser-engraved length scale (0 at hinge axis, red index at s) */}
        <mesh
          position={[stripX0 + stripLen / 2, LIP_TOP + 0.004, SCALE_RAIL_Z]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <planeGeometry args={[stripLen, 0.08]} />
          <meshPhysicalMaterial map={scaleTex} metalness={0.5} roughness={0.42} clearcoat={0.3} clearcoatRoughness={0.3} />
        </mesh>

        {/* Emery-cloth friction strip */}
        {inclineFrictionOn && (
          <mesh
            position={[(BOARD_START + 0.1 + L + 0.06) / 2, BOARD_TOP + MAT_T / 2, 0]}
            material={m.sand}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[L + 0.06 - BOARD_START - 0.1, MAT_T, 0.6]} />
          </mesh>
        )}

        {/* Slope-length s dimension */}
        <DimensionLine a={[0, 0.17, DIM_Z]} b={[L, 0.17, DIM_Z]} material={m.dimS} />
        <Bar a={[0, 0.02, DIM_Z]} b={[0, 0.23, DIM_Z]} r={0.004} material={m.dimS} shadow={false} />
        <Bar a={[L, 0.02, DIM_Z]} b={[L, 0.23, DIM_Z]} r={0.004} material={m.dimS} shadow={false} />
        <LabLabel
          position={[L * 0.3, 0.36, DIM_Z]}
          text={`s = ${inclineLengthM.toFixed(1)} m`}
          color="#b45309"
          fontSize={0.16}
        />

        {/* Hall's carriage / friction sled with slotted masses */}
        <group position={[cx, bodyBaseY, 0]}>
          {inclineFrictionOn ? (
            <FrictionSled eyeY={STRING_Y - bodyBaseY} weightN={leverLoadN} m={m} />
          ) : (
            <HallsCarriage eyeY={STRING_Y - bodyBaseY} weightN={leverLoadN} m={m} />
          )}
        </group>

        {/* Braided cord: carriage eye -> spring-balance hook (parallel to the slope) */}
        <Bar a={[eyeX + 0.02, STRING_Y, 0]} b={[hookBowlX - 0.02, STRING_Y, 0]} r={0.0065} material={m.cord} />
        <mesh position={[eyeX + 0.02, STRING_Y, 0]} material={m.cord} castShadow>
          <torusGeometry args={[0.014, 0.0055, 8, 18]} />
        </mesh>
        <mesh position={[hookBowlX, STRING_Y, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.cord} castShadow>
          <torusGeometry args={[0.022, 0.0055, 8, 20]} />
        </mesh>

        {/* In-line spring balance hung on the clevis pin at the top of the board */}
        <ClevisAnchor x={pinX} pinY={STRING_Y} m={m} />
        <Dynamometer3D
          position={[dynoX, STRING_Y, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          forceN={incline.actualEffortN}
          maxForceN={DYNO_MAX_N}
          label={`F=${incline.actualEffortN} N`}
        />

        <ForceVector3D
          visible={showVectors}
          origin={[eyeX + 0.06, STRING_Y + 0.34, 0.32]}
          direction={[1, 0, 0]}
          length={0.75}
          color="#0284c7"
          label={`F=${incline.actualEffortN} N`}
        />
      </group>

      <LabLabel
        position={[0, labelY, 0]}
        text={`Bidang Miring: KM=${incline.actualMA} | s=${inclineLengthM.toFixed(1)}m | h=${incline.clampedHeightM}m`}
        color="#0369a1"
        fontSize={0.2}
      />

      <group position={[0, -TABLE_TOP_Y, 0]}>
        <MeasuringTools3D
          visible={showTools}
          angleDeg={incline.angleDeg}
          timerText={`KM=${incline.actualMA}`}
          subLabel="KEUNTUNGAN KM"
        />
      </group>
    </group>
  );
};
