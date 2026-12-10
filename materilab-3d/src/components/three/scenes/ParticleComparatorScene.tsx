import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { AlnicoBarMagnet, BorosilicateBeaker, BunsenBurner, MicroLensBubble } from '../labGlassware';
import { getGranularMaps } from '../pbr/textures';
import { useMateri } from '../../../store/MateriContext';
import {
  COMPOUNDS_M1,
  ELEMENTS_M1,
  evaluateQuickTest,
  MIXTURES_M1,
} from '../../../chemistry/chemistryEngine';

const VESSEL_X = {
  unsur: -3.6,
  senyawa: 0,
  campuran: 3.6,
} as const;

export const ParticleComparatorScene: React.FC = () => {
  const {
    selectedElement,
    selectedCompoundM1,
    selectedMixtureM1,
    mixtureRatio,
    quickTest,
    microView,
  } = useMateri();

  const elem = ELEMENTS_M1[selectedElement];
  const comp = COMPOUNDS_M1[selectedCompoundM1];
  const mix = MIXTURES_M1[selectedMixtureM1];

  const elemEval = useMemo(
    () => evaluateQuickTest('unsur', selectedElement, quickTest),
    [selectedElement, quickTest],
  );
  const compEval = useMemo(
    () => evaluateQuickTest('senyawa', selectedCompoundM1, quickTest),
    [selectedCompoundM1, quickTest],
  );
  const mixEval = useMemo(
    () => evaluateQuickTest('campuran', selectedMixtureM1, quickTest),
    [selectedMixtureM1, quickTest],
  );

  const elemGran = useMemo(() => getGranularMaps(elem.colorHex, 0.35), [elem.colorHex]);
  const saltGran = useMemo(() => getGranularMaps('#f1f5f9', 0.2), []);
  const sulfurGran = useMemo(() => getGranularMaps('#eab308', 0.25), []);
  const ironGran = useMemo(() => getGranularMaps('#3f4650', 0.38), []);

  const magnetRef = useRef<THREE.Group>(null);
  const microElemRef = useRef<THREE.Group>(null);
  const microCompRef = useRef<THREE.Group>(null);
  const microMixRef = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    if (magnetRef.current) {
      const sweepX = Math.sin(t * 0.9) * 3.8;
      magnetRef.current.position.set(sweepX, TABLE_TOP_Y + 2.55 + Math.sin(t * 2.5) * 0.08, 0);
    }

    if (microElemRef.current) microElemRef.current.rotation.z = t * 0.2;
    if (microCompRef.current) microCompRef.current.rotation.y = t * 0.45;
    if (microMixRef.current) microMixRef.current.rotation.z = -t * 0.25;
  });

  const vesselBaseY = quickTest === 'heat' ? TABLE_TOP_Y + 1.1 : TABLE_TOP_Y;

  const latticeCoords = useMemo(() => {
    const arr: [number, number][] = [];
    for (let gx = -1; gx <= 1; gx++) {
      for (let gy = -1; gy <= 1; gy++) {
        arr.push([gx * 0.34, gy * 0.34]);
      }
    }
    return arr;
  }, []);

  const mixParticleCount = 12;
  const countA = Math.max(1, Math.min(mixParticleCount - 1, Math.round(mixtureRatio * mixParticleCount)));

  return (
    <group>
      {quickTest === 'heat' && (
        <group>
          <BunsenBurner position={[VESSEL_X.unsur, TABLE_TOP_Y, 0]} lit scale={0.95} />
          <BunsenBurner position={[VESSEL_X.senyawa, TABLE_TOP_Y, 0]} lit scale={0.95} />
          <BunsenBurner position={[VESSEL_X.campuran, TABLE_TOP_Y, 0]} lit scale={0.95} />
        </group>
      )}

      {quickTest === 'magnet' && (
        <group ref={magnetRef} position={[0, TABLE_TOP_Y + 2.55, 0]}>
          <AlnicoBarMagnet position={[0, 0, 0]} length={1.9} />
        </group>
      )}

      {/* === WADAH 1: UNSUR === */}
      <group position={[VESSEL_X.unsur, vesselBaseY, 0]}>
        <BorosilicateBeaker
          radius={0.85}
          height={1.85}
          maxMl={250}
          fillFraction={elem.state === 'gas' ? 0.65 : 0}
          liquidColor="#bae6fd"
          liquidOpacity={0.22}
        >
          {elem.state === 'solid' && (
            <mesh position={[0, elemEval.magneticPull ? 0.68 : 0.24, 0]}>
              <cylinderGeometry args={[0.74, 0.78, 0.44, 32]} />
              <meshStandardMaterial
                map={elemGran.map}
                normalMap={elemGran.normalMap}
                roughnessMap={elemGran.roughnessMap}
                metalness={selectedElement === 'C' ? 0.15 : 0.78}
                roughness={selectedElement === 'C' ? 0.85 : 0.35}
              />
            </mesh>
          )}
        </BorosilicateBeaker>

        <LabLabel position={[0, -0.35, 1.05]} text={`UNSUR: ${elem.formula}`} color="#0369a1" fontSize={0.24} />
        {quickTest !== 'none' && (
          <LabLabel
            position={[0, 2.1, 0]}
            text={elemEval.magneticPull ? 'Tertarik Magnet' : 'Tidak Terurai'}
            color={elemEval.magneticPull ? '#059669' : '#475569'}
            fontSize={0.2}
          />
        )}

        {microView && (
          <MicroLensBubble position={[0, 3.15, 0]} radius={0.88} title="Lensa Partikel (Unsur)">
            <group ref={microElemRef}>
              {elem.particleType === 'diatomic'
                ? [
                    [-0.35, 0.32],
                    [0.32, 0.24],
                    [-0.18, -0.32],
                    [0.36, -0.28],
                  ].map(([px, py], i) => (
                    <group key={i} position={[px, py, 0]} rotation={[0, 0, i * 0.7]}>
                      <mesh position={[-0.08, 0, 0]}>
                        <sphereGeometry args={[0.1, 16, 16]} />
                        <meshPhysicalMaterial color="#ef4444" roughness={0.2} clearcoat={0.7} />
                      </mesh>
                      <mesh position={[0.08, 0, 0]}>
                        <sphereGeometry args={[0.1, 16, 16]} />
                        <meshPhysicalMaterial color="#ef4444" roughness={0.2} clearcoat={0.7} />
                      </mesh>
                    </group>
                  ))
                : latticeCoords.map(([lx, ly], i) => (
                    <mesh key={i} position={[lx, ly, 0]}>
                      <sphereGeometry args={[0.13, 18, 18]} />
                      <meshPhysicalMaterial
                        color={elem.colorHex}
                        metalness={selectedElement === 'C' ? 0.2 : 0.85}
                        roughness={0.25}
                        clearcoat={0.5}
                      />
                    </mesh>
                  ))}
            </group>
          </MicroLensBubble>
        )}
      </group>

      {/* === WADAH 2: SENYAWA === */}
      <group position={[VESSEL_X.senyawa, vesselBaseY, 0]}>
        <BorosilicateBeaker
          radius={0.85}
          height={1.85}
          maxMl={250}
          fillFraction={comp.state === 'liquid' ? 0.58 : comp.state === 'gas' ? 0.65 : 0}
          liquidColor="#cbeeff"
          liquidOpacity={comp.state === 'gas' ? 0.16 : 0.58}
        >
          {comp.state === 'solid' && (
            <mesh position={[0, 0.24, 0]}>
              <cylinderGeometry args={[0.74, 0.78, 0.42, 32]} />
              <meshStandardMaterial
                map={saltGran.map}
                normalMap={saltGran.normalMap}
                roughnessMap={saltGran.roughnessMap}
                roughness={0.5}
              />
            </mesh>
          )}
        </BorosilicateBeaker>

        <LabLabel position={[0, -0.35, 1.05]} text={`SENYAWA: ${comp.formula}`} color="#7c3aed" fontSize={0.24} />
        {quickTest !== 'none' && (
          <LabLabel
            position={[0, 2.1, 0]}
            text={compEval.separated ? 'Terpisah' : 'Ikatan Tetap'}
            color="#6d28d9"
            fontSize={0.2}
          />
        )}

        {microView && (
          <MicroLensBubble position={[0, 3.15, 0]} radius={0.88} title="Lensa Partikel (Senyawa)">
            <group ref={microCompRef}>
              {selectedCompoundM1 === 'H2O' &&
                [
                  [-0.36, 0.28],
                  [0.36, 0.2],
                  [-0.25, -0.32],
                  [0.3, -0.3],
                ].map(([px, py], i) => (
                  <group key={i} position={[px, py, 0]} rotation={[0, 0, i * 0.5]}>
                    <mesh>
                      <sphereGeometry args={[0.12, 16, 16]} />
                      <meshPhysicalMaterial color="#ef4444" roughness={0.2} clearcoat={0.6} />
                    </mesh>
                    <mesh position={[-0.12, -0.08, 0]}>
                      <sphereGeometry args={[0.075, 12, 12]} />
                      <meshPhysicalMaterial color="#f8fafc" roughness={0.25} />
                    </mesh>
                    <mesh position={[0.12, -0.08, 0]}>
                      <sphereGeometry args={[0.075, 12, 12]} />
                      <meshPhysicalMaterial color="#f8fafc" roughness={0.25} />
                    </mesh>
                  </group>
                ))}

              {selectedCompoundM1 === 'NaCl' &&
                latticeCoords.map(([lx, ly], i) => {
                  const isNa = i % 2 === 0;
                  return (
                    <mesh key={i} position={[lx, ly, 0]}>
                      <sphereGeometry args={[isNa ? 0.11 : 0.145, 18, 18]} />
                      <meshPhysicalMaterial
                        color={isNa ? '#8b5cf6' : '#10b981'}
                        roughness={0.2}
                        clearcoat={0.6}
                      />
                    </mesh>
                  );
                })}

              {selectedCompoundM1 === 'CO2' &&
                [
                  [-0.32, 0.3],
                  [0.32, -0.22],
                  [0.02, 0.02],
                ].map(([px, py], i) => (
                  <group key={i} position={[px, py, 0]} rotation={[0, 0, i * 0.65]}>
                    <mesh>
                      <sphereGeometry args={[0.11, 16, 16]} />
                      <meshPhysicalMaterial color="#334155" roughness={0.28} />
                    </mesh>
                    <mesh position={[-0.18, 0, 0]}>
                      <sphereGeometry args={[0.095, 16, 16]} />
                      <meshPhysicalMaterial color="#ef4444" roughness={0.2} />
                    </mesh>
                    <mesh position={[0.18, 0, 0]}>
                      <sphereGeometry args={[0.095, 16, 16]} />
                      <meshPhysicalMaterial color="#ef4444" roughness={0.2} />
                    </mesh>
                  </group>
                ))}
            </group>
          </MicroLensBubble>
        )}
      </group>

      {/* === WADAH 3: CAMPURAN === */}
      <group position={[VESSEL_X.campuran, vesselBaseY, 0]}>
        <BorosilicateBeaker
          radius={0.85}
          height={1.85}
          maxMl={250}
          fillFraction={
            mix.state === 'liquid'
              ? mixEval.evaporatesSolvent
                ? 0.14
                : 0.58
              : mix.state === 'gas'
                ? 0.65
                : 0
          }
          liquidColor="#bae6fd"
          liquidOpacity={mix.state === 'gas' ? 0.18 : 0.58}
          sedimentLevel={mixEval.evaporatesSolvent ? 0.85 : 0}
          sedimentColor="#f8fafc"
        >
          {mix.state === 'solid' && (
            <>
              <mesh position={[0, 0.22, 0]}>
                <cylinderGeometry args={[0.74, 0.78, 0.38 * (1 - mixtureRatio * 0.4), 32]} />
                <meshStandardMaterial
                  map={sulfurGran.map}
                  normalMap={sulfurGran.normalMap}
                  roughnessMap={sulfurGran.roughnessMap}
                  roughness={0.85}
                />
              </mesh>
              <mesh position={[0, mixEval.magneticPull ? 1.15 : 0.38, 0]}>
                <cylinderGeometry args={[0.65, 0.72, 0.14 + mixtureRatio * 0.22, 28]} />
                <meshStandardMaterial
                  map={ironGran.map}
                  normalMap={ironGran.normalMap}
                  roughnessMap={ironGran.roughnessMap}
                  metalness={0.82}
                  roughness={0.38}
                />
              </mesh>
            </>
          )}
        </BorosilicateBeaker>

        <LabLabel position={[0, -0.35, 1.05]} text={`CAMPURAN: ${mix.formula}`} color="#059669" fontSize={0.24} />
        {quickTest !== 'none' && (
          <LabLabel
            position={[0, 2.1, 0]}
            text={mixEval.separated ? 'TERPISAH SECARA FISIKA!' : 'Perlu Metode Lain'}
            color={mixEval.separated ? '#059669' : '#d97706'}
            fontSize={0.21}
          />
        )}

        {microView && (
          <MicroLensBubble position={[0, 3.15, 0]} radius={0.88} title="Lensa Partikel (Campuran)">
            <group ref={microMixRef}>
              {Array.from({ length: mixParticleCount }).map((_, idx) => {
                const ang = (idx / mixParticleCount) * Math.PI * 2 + (idx % 2) * 0.3;
                const rad = 0.2 + ((idx * 37) % 100) / 180;
                const px = Math.cos(ang) * rad;
                const py = Math.sin(ang) * rad + (mixEval.magneticPull && idx < countA ? 0.24 : 0);
                const isCompA = idx < countA;

                const colorA =
                  selectedMixtureM1 === 'besi_belerang'
                    ? '#475569'
                    : selectedMixtureM1 === 'air_garam'
                      ? '#10b981'
                      : '#ef4444';
                const colorB =
                  selectedMixtureM1 === 'besi_belerang'
                    ? '#eab308'
                    : selectedMixtureM1 === 'air_garam'
                      ? '#38bdf8'
                      : '#94a3b8';

                return (
                  <mesh key={idx} position={[px, py, 0]}>
                    <sphereGeometry args={[isCompA ? 0.115 : 0.095, 16, 16]} />
                    <meshPhysicalMaterial
                      color={isCompA ? colorA : colorB}
                      metalness={selectedMixtureM1 === 'besi_belerang' && isCompA ? 0.8 : 0.15}
                      roughness={0.25}
                      clearcoat={0.5}
                    />
                  </mesh>
                );
              })}
            </group>
          </MicroLensBubble>
        )}
      </group>
    </group>
  );
};
