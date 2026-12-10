import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { BorosilicateBeaker, BrassMaterial, SteelMaterial } from '../labGlassware';
import { getGranularMaps } from '../pbr/textures';
import { useMateri } from '../../../store/MateriContext';
import { DAILY_COMPOUNDS } from '../../../chemistry/chemistryEngine';

const BondCylinder: React.FC<{
  a: [number, number, number];
  b: [number, number, number];
  order: 1 | 2;
}> = ({ a, b, order }) => {
  const { mid, len, quat, offsetVec } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const length = dir.length();
    const midpoint = new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    const perp = new THREE.Vector3(0, 0, 1).cross(dir);
    if (perp.lengthSq() < 0.001) perp.set(1, 0, 0);
    perp.normalize().multiplyScalar(0.055);
    return { mid: midpoint, len: length, quat: quaternion, offsetVec: perp };
  }, [a, b]);

  if (order === 2) {
    return (
      <group>
        <mesh position={mid.clone().add(offsetVec)} quaternion={quat} castShadow>
          <cylinderGeometry args={[0.036, 0.036, len, 12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.28} />
        </mesh>
        <mesh position={mid.clone().sub(offsetVec)} quaternion={quat} castShadow>
          <cylinderGeometry args={[0.036, 0.036, len, 12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.65} roughness={0.28} />
        </mesh>
      </group>
    );
  }

  return (
    <mesh position={mid} quaternion={quat} castShadow>
      <cylinderGeometry args={[0.048, 0.048, len, 14]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.28} />
    </mesh>
  );
};

export const CompoundDissectScene: React.FC = () => {
  const {
    selectedDailyCompound,
    highlightedElement,
    setHighlightedElement,
    autoRotateMolecule,
  } = useMateri();

  const spec = DAILY_COMPOUNDS[selectedDailyCompound];
  const molGroupRef = useRef<THREE.Group>(null);
  const granSalt = useMemo(() => getGranularMaps('#f8fafc', 0.2), []);
  const granSoda = useMemo(() => getGranularMaps('#f1f5f9', 0.14), []);

  useFrame((_, delta) => {
    if (molGroupRef.current && autoRotateMolecule) {
      molGroupRef.current.rotation.y += Math.min(0.05, delta) * 0.45;
    }
  });

  // Scale large molecules cleanly so Sucrose fits nicely on the pedestal
  const molScale = selectedDailyCompound === 'C12H22O11' ? 0.68 : 1.05;

  return (
    <group>
      {/* Left Macro Sample Display Pedestal */}
      <group position={[-3.6, TABLE_TOP_Y, 0]}>
        <RoundedBox args={[2.1, 0.18, 1.8]} radius={0.04} position={[0, 0.09, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#1e293b" metalness={0.45} roughness={0.5} />
        </RoundedBox>

        {(selectedDailyCompound === 'H2O' || selectedDailyCompound === 'CH3COOH') && (
          <BorosilicateBeaker
            position={[0, 0.18, 0]}
            radius={0.72}
            height={1.55}
            maxMl={250}
            fillFraction={0.65}
            liquidColor={selectedDailyCompound === 'H2O' ? '#bae6fd' : '#fef3c7'}
            liquidOpacity={0.6}
          />
        )}

        {(selectedDailyCompound === 'NaCl' ||
          selectedDailyCompound === 'C12H22O11' ||
          selectedDailyCompound === 'NaHCO3') && (
          <group position={[0, 0.18, 0]}>
            {/* Ceramic Dish + Macro Powder/Crystals */}
            <mesh position={[0, 0.12, 0]} castShadow>
              <cylinderGeometry args={[0.82, 0.62, 0.24, 36]} />
              <meshPhysicalMaterial color="#f8fafc" roughness={0.18} clearcoat={0.8} />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <coneGeometry args={[0.66, 0.36, 32]} />
              <meshStandardMaterial
                map={selectedDailyCompound === 'NaHCO3' ? granSoda.map : granSalt.map}
                normalMap={granSalt.normalMap}
                roughness={0.62}
              />
            </mesh>
          </group>
        )}

        {selectedDailyCompound === 'CO2' && (
          <BorosilicateBeaker
            position={[0, 0.18, 0]}
            radius={0.72}
            height={1.55}
            maxMl={250}
            fillFraction={0.75}
            liquidColor="#e2e8f0"
            liquidOpacity={0.18}
          />
        )}

        <LabLabel position={[0, 2.05, 0]} text={`Sampel Makro: ${spec.formula}`} color="#0369a1" fontSize={0.23} />
      </group>

      {/* Center Molecular Inspection Turntable Pedestal */}
      <group position={[0.8, TABLE_TOP_Y, 0]}>
        <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.9, 2.05, 0.28, 48]} />
          <meshStandardMaterial color="#1e293b" metalness={0.58} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.65, 0.045, 14, 48]} />
          <BrassMaterial />
        </mesh>
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.1, 1.2, 20]} />
          <SteelMaterial roughness={0.22} />
        </mesh>

        {/* Interactive Clickable 3D CPK Molecule */}
        <group ref={molGroupRef} position={[0, 2.35, 0]} scale={molScale}>
          {spec.bonds.map((b, idx) => (
            <BondCylinder key={idx} a={spec.atoms[b.a].pos} b={spec.atoms[b.b].pos} order={b.order} />
          ))}

          {spec.atoms.map((a) => {
            const isHighlighted = highlightedElement === a.symbol;
            const dimmed = highlightedElement !== null && !isHighlighted;
            return (
              <mesh
                key={a.id}
                position={a.pos}
                castShadow
                onClick={(e) => {
                  e.stopPropagation();
                  setHighlightedElement(highlightedElement === a.symbol ? null : a.symbol);
                }}
              >
                <sphereGeometry args={[a.radius, 28, 28]} />
                <meshPhysicalMaterial
                  color={a.color}
                  roughness={0.18}
                  metalness={0.08}
                  clearcoat={0.75}
                  emissive={isHighlighted ? '#f59e0b' : '#000000'}
                  emissiveIntensity={isHighlighted ? 0.9 : 0}
                  transparent={dimmed}
                  opacity={dimmed ? 0.35 : 1}
                />
              </mesh>
            );
          })}
        </group>

        <LabLabel
          position={[0, 4.35, 0]}
          text={`${spec.name} (${spec.formula}) - Klik atom untuk bedah`}
          color="#0f172a"
          fontSize={0.25}
        />
      </group>
    </group>
  );
};
