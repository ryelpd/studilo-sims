import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMekano } from '../../../store/MekanoContext';
import { ChromeMaterial, RetortStand, Rod } from '../labMaterials';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { SpecimenTurntable, SteelScissors } from './scissorsModel';
import { LeadScrew, LoadingRampTruck, MountainSwitchback, SplittingAxe, poseMountainCar, poseScrew, poseSplitter } from './inclineModels';
import { PULLEY_MARKERS, PulleyRig } from './pulleyModels';
import {
  BicycleDrivetrain,
  CHAIN_R1,
  LATCH_TRAVEL,
  LEVER_SWING,
  LeverDoorSection,
  SCREW_PITCH,
  SCREW_TURNS,
  ScrewdriverRig,
  SteeringWheelAssembly,
  WA_PINS,
} from './wheelAxleModels';
import { AnatomicalArm, CastNutcracker, LabTweezers, PlaygroundSeesaw, Wheelbarrow } from './leverModels';

const STATION_TITLE: Record<string, string> = {
  tuas: 'TUAS',
  bidang_miring: 'BIDANG MIRING',
  katrol: 'KATROL',
  roda_berporos: 'RODA BERPOROS',
};

const PinMarker: React.FC<{
  visible: boolean;
  position: [number, number, number];
  text: string;
  color: string;
  labelY?: number;
}> = ({ visible, position, text, color, labelY = 0.28 }) => {
  if (!visible) return null;
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[0.075, 16, 16]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.65} roughness={0.2} />
      </mesh>
      <LabLabel position={[0, labelY, 0.14]} text={text} color={color} fontSize={0.18} />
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

    // 7. Splitting axe driving down; log halves pivot apart on their outer bottom edges (inclineModels)
    poseSplitter(t, axeRef.current, logLeftRef.current, logRightRef.current);

    // 8. Lead screw turned by the crank; brass nut climbs one pitch per turn (inclineModels)
    poseScrew(t, screwRef.current, screwNutRef.current);

    // 9. Mountain car climbing the spiral road on the left lane (inclineModels)
    if (mountainCarRef.current && machineStation === 'bidang_miring' && selectedExampleId === 'jalan_gunung') {
      poseMountainCar(mountainCarRef.current, t);
    }

    // 10. Truck ramp crate
    if (crateRampRef.current) crateRampRef.current.position.x = -1.05 + t * 1.95;

    // 11. Steering wheel, door handle + retracting chrome latch, screwdriver
    if (steeringRef.current) steeringRef.current.rotation.z = (t - 0.5) * 2.2;
    if (doorHandleRef.current) doorHandleRef.current.rotation.z = t * LEVER_SWING;
    if (doorLatchRef.current) doorLatchRef.current.position.x = -t * LATCH_TRAVEL;
    if (screwdriverRef.current) {
      // driver + screw turn clockwise (seen from the handle) and advance one pitch per turn
      screwdriverRef.current.rotation.x = t * SCREW_TURNS * Math.PI * 2;
      screwdriverRef.current.position.x = t * SCREW_TURNS * SCREW_PITCH;
    }

    // 12. Pulleys: kinematics live in PulleyRig (pulleyModels.tsx), driven by animClockRef.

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
      <group position={[0, TABLE_TOP_Y, 0]}>
        <SpecimenTurntable title={STATION_TITLE[machineStation] ?? ''} />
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

              <SteelScissors pieceARef={scissorPieceARef} pieceBRef={scissorPieceBRef} />

              <PinMarker visible={highlightMachineParts} position={[0, 0.24, 0.16]} text="T (Tumpu)" color="#dc2626" />
              <PinMarker visible={highlightMachineParts} position={[1.38, 0.34, 0.16]} text="B (Beban)" color="#d97706" />
              <PinMarker visible={highlightMachineParts} position={[-0.88, 0.68, 0.16]} text="K (Kuasa)" color="#0284c7" />
            </group>
          )}

          {selectedExampleId === 'jungkat_jungkit' && (
            <group>
              {/* Playground seesaw: painted A-frame + pillow-block bearings (T), weights on the seats (B / K) */}
              <PlaygroundSeesaw seesawRef={seesawRef}>
                <PinMarker visible={highlightMachineParts} position={[-1.9, 0.75, 0.3]} text="B (Beban)" color="#d97706" />
                <PinMarker visible={highlightMachineParts} position={[1.9, 0.66, 0.3]} text="K (Kuasa)" color="#0284c7" />
              </PlaygroundSeesaw>
              <PinMarker visible={highlightMachineParts} position={[0, 0.98, 0.64]} text="T (Tumpu)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'gerobak_dorong' && (
            <Wheelbarrow wheelbarrowRef={wheelbarrowRef}>
              {/* Ref group pivots about the wheel axle (local origin) = T (Roda) */}
              <PinMarker visible={highlightMachineParts} position={[0, 0.5, 0.32]} text="T (Roda)" color="#dc2626" />
              <PinMarker visible={highlightMachineParts} position={[1.25, 1.25, 0.3]} text="B (Bak)" color="#d97706" />
              <PinMarker visible={highlightMachineParts} position={[3.4, 0.6, 0.4]} text="K (Gagang)" color="#0284c7" />
            </Wheelbarrow>
          )}

          {selectedExampleId === 'pemecah_kemiri' && (
            <group position={[-1.4, 1.08, 0]}>
              {/* Satin-nickel cast nutcracker with knurled grips; kemiri shell splits near full squeeze */}
              <CastNutcracker nutTopRef={nutTopRef} nutBotRef={nutBotRef} />
              <PinMarker visible={highlightMachineParts} position={[0, 0.3, 0.24]} text="T (Engsel)" color="#dc2626" />
              <PinMarker visible={highlightMachineParts} position={[0.72, 0.42, 0.28]} text="B (Kemiri)" color="#d97706" labelY={0.62} />
              <PinMarker visible={highlightMachineParts} position={[2.6, 0.55, 0.26]} text="K (Tangan)" color="#0284c7" />
            </group>
          )}

          {selectedExampleId === 'pinset' && (
            <group position={[-1.4, 1.08, 0]}>
              {/* Brushed-stainless lab tweezers; 1 g brass weight rides the lower tip and is clamped at full squeeze */}
              <LabTweezers tweezerTopRef={tweezerTopRef} tweezerBotRef={tweezerBotRef} />
              <PinMarker visible={highlightMachineParts} position={[0.06, 0.22, 0.2]} text="T (Pangkal)" color="#dc2626" />
              <PinMarker visible={highlightMachineParts} position={[1.3, 0.32, 0.22]} text="K (Jepitan)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[2.6, 0.3, 0.2]} text="B (Ujung)" color="#d97706" />
            </group>
          )}

          {selectedExampleId === 'lengan_manusia' && (
            <group position={[-1.0, 0.85, 0]}>
              {/* Anatomical arm on a stand: humerus, radius/ulna, hand bones, striated biceps/triceps, live tendons */}
              <AnatomicalArm armRef={armRef} bicepRef={bicepRef}>
                {/* forearm-frame markers (rotate with the forearm) */}
                <PinMarker visible={highlightMachineParts} position={[0.3, 0.16, 0.25]} text="K (Bisep)" color="#0284c7" />
                <PinMarker visible={highlightMachineParts} position={[1.97, 0.45, 0.3]} text="B (Beban)" color="#d97706" />
              </AnatomicalArm>
              <PinMarker visible={highlightMachineParts} position={[0, -0.3, 0.3]} text="T (Siku)" color="#dc2626" />
            </group>
          )}
        </group>
      )}

      {/* ==================== 2. BIDANG MIRING ==================== */}
      {machineStation === 'bidang_miring' && (
        <group position={[0, PED_TOP, 0]}>
          {selectedExampleId === 'papan_truk' && (
            <group>
              {/* Light truck with dropped tailgate, aluminium tread-plate ramp and sliding slatted crate */}
              <LoadingRampTruck crateRef={crateRampRef} />
              <PinMarker visible={highlightMachineParts} position={[-1.1, 0.72, 0.5]} text="Panjang s" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[0.12, 0.5, 0.78]} text="Tinggi h" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'jalan_gunung' && (
            <group>
              {/* Mountain diorama: spiral asphalt road, retaining wall, guard rail, pines, snow cap, climbing car */}
              <MountainSwitchback carRef={mountainCarRef} />
              <PinMarker visible={highlightMachineParts} position={[0, 1.08, 1.34]} text="Lintasan Berkelok (s)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[0, 2.95, 0]} text="Puncak (h)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'kapak_baji' && (
            <group scale={1.65}>
              {/* Forged splitting axe (pins ride with the head; origin = cutting edge) and split log on a chopping block */}
              <SplittingAxe
                axeRef={axeRef}
                logLeftRef={logLeftRef}
                logRightRef={logRightRef}
                axeChildren={
                  <>
                    <PinMarker visible={highlightMachineParts} position={[0.2, 0.2, 0.16]} text="Sisi Baji (s)" color="#0284c7" />
                    <PinMarker visible={highlightMachineParts} position={[0, 0.7, 0.16]} text="Tebal Punggung (h)" color="#dc2626" />
                  </>
                }
              />
            </group>
          )}

          {selectedExampleId === 'sekrup' && (
            <group>
              {/* Stainless lead screw turned by a crank; brass nut climbs along the guide rod */}
              <LeadScrew screwRef={screwRef} nutRef={screwNutRef} />
              <PinMarker visible={highlightMachineParts} position={[-0.3, 1.3, 0.12]} text="Alur Ulir (s)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={[-0.3, 0.6, 0.12]} text="Jarak Pitch (h)" color="#dc2626" />
            </group>
          )}
        </group>
      )}

      {/* ==================== 3. KATROL ==================== */}
      {machineStation === 'katrol' && (
        <group position={[0, PED_TOP, 0]}>
          {/* Aluminium gantry, pulley blocks, braided rope, slotted-mass load, spring balance + hand winch */}
          <PulleyRig variant={selectedExampleId} clockRef={animClockRef} />
          <PinMarker
            visible={highlightMachineParts}
            position={(PULLEY_MARKERS[selectedExampleId] ?? PULLEY_MARKERS.katrol_tetap).wheel}
            text="Roda Beralur & Poros"
            color="#dc2626"
          />
          <PinMarker
            visible={highlightMachineParts}
            position={(PULLEY_MARKERS[selectedExampleId] ?? PULLEY_MARKERS.katrol_tetap).rope}
            text={selectedExampleId === 'katrol_tetap' ? '1 Tali (KM=1)' : selectedExampleId === 'katrol_bebas' ? '2 Tali (KM=2)' : 'Banyak Tali (KM>=3)'}
            color="#0284c7"
          />
        </group>
      )}

      {/* ==================== 4. RODA BERPOROS ==================== */}
      {machineStation === 'roda_berporos' && (
        <group position={[0, PED_TOP, 0]}>
          {selectedExampleId === 'gir_sepeda' && (
            <group>
              {/* Bicycle drivetrain on a stand: 36T chainring + crank + pedal, 20T cog, meshed 54-link roller chain */}
              <BicycleDrivetrain bigGearRef={bigGearRef} smallGearRef={smallGearRef} pedalRef={pedalRef} chainDistRef={chainDistRef} />
              <PinMarker visible={highlightMachineParts} position={WA_PINS.gir.big} text="Gir Besar (R)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={WA_PINS.gir.small} text="Poros / Gir Kecil (r)" color="#dc2626" />
            </group>
          )}

          {selectedExampleId === 'setir_mobil' && (
            <group>
              {/* Leather-wrapped steering wheel on its column (shaft + U-joint exposed) */}
              <SteeringWheelAssembly steeringRef={steeringRef} />
              <PinMarker visible={highlightMachineParts} position={WA_PINS.setir.rim} text="Lingkar Setir (R)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={WA_PINS.setir.shaft} text="Kolom Poros (r)" color="#dc2626" labelY={-0.32} />
            </group>
          )}

          {selectedExampleId === 'gagang_pintu' && (
            <group>
              {/* Lever handle on a panelled oak door section; latch bolt retracts out of the strike box */}
              <LeverDoorSection doorHandleRef={doorHandleRef} doorLatchRef={doorLatchRef} />
              <PinMarker visible={highlightMachineParts} position={WA_PINS.pintu.lever} text="Gagang (R)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={WA_PINS.pintu.spindle} text="Poros Kunci (r)" color="#dc2626" labelY={-0.36} />
            </group>
          )}

          {selectedExampleId === 'obeng' && (
            <group>
              {/* Bi-material Phillips screwdriver driving a wood screw into a block */}
              <ScrewdriverRig screwdriverRef={screwdriverRef} />
              <PinMarker visible={highlightMachineParts} position={WA_PINS.obeng.handle} text="Gagang (R)" color="#0284c7" />
              <PinMarker visible={highlightMachineParts} position={WA_PINS.obeng.shaft} text="Batang Poros (r)" color="#dc2626" />
            </group>
          )}
        </group>
      )}
    </group>
  );
};
