import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import {
  BorosilicateBeaker,
  Glass,
  GLASS_RENDER_ORDER,
  GranularPile,
  LIQUID_RENDER_ORDER,
  LiquidMaterial,
  liquidLathe,
  SteelMaterial,
  thickLathe,
} from '../labGlassware';
import { useMateri } from '../../../store/MateriContext';
import { DAILY_COMPOUNDS } from '../../../chemistry/chemistryEngine';

const T = TABLE_TOP_Y;

/** Ball-and-stick model kit bond: glossy grey plastic rods. */
const BondCylinder: React.FC<{
  a: [number, number, number];
  b: [number, number, number];
  order: 1 | 2;
}> = ({ a, b, order }) => {
  const { mid, len, quat, offsetVec } = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const perp = new THREE.Vector3(0, 0, 1).cross(dir);
    if (perp.lengthSq() < 0.001) perp.set(1, 0, 0);
    perp.normalize().multiplyScalar(0.055);
    return {
      mid: new THREE.Vector3().addVectors(va, vb).multiplyScalar(0.5),
      len: dir.length(),
      quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
      offsetVec: perp,
    };
  }, [a, b]);

  const mat = <meshPhysicalMaterial color="#b9c0c8" roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.15} />;
  if (order === 2) {
    return (
      <group>
        {[1, -1].map((s) => (
          <mesh key={s} position={mid.clone().addScaledVector(offsetVec, s)} quaternion={quat} castShadow>
            <cylinderGeometry args={[0.03, 0.03, len, 14]} />
            {mat}
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <mesh position={mid} quaternion={quat} castShadow>
      <cylinderGeometry args={[0.042, 0.042, len, 16]} />
      {mat}
    </mesh>
  );
};

/** Watch glass (shallow glass dish) holding a crystal or powder sample. */
const WatchGlass: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const geo = useMemo(() => {
    const outer: [number, number][] = [[0, 0]];
    for (let i = 1; i <= 12; i++) {
      const a = (i / 12) * 0.55;
      outer.push([Math.sin(a) * 1.55, (1 - Math.cos(a)) * 1.55]);
    }
    return thickLathe(outer, 0.025, 56);
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group>
      {children}
      <mesh geometry={geo} renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.12} />
      </mesh>
    </group>
  );
};

/** Clear reagent bottle with ground stopper and a paper label. */
const ReagentBottle: React.FC<{ liquid: string; label: string }> = ({ liquid, label }) => {
  const outer = useMemo<[number, number][]>(
    () => [
      [0, 0],
      [0.52, 0],
      [0.56, 0.05],
      [0.56, 1.05],
      [0.48, 1.22],
      [0.2, 1.38],
      [0.18, 1.6],
      [0.21, 1.66],
    ],
    [],
  );
  const inner = useMemo<[number, number][]>(
    () => [
      [0.04, 0.5],
      [1.0, 0.52],
      [1.2, 0.44],
    ],
    [],
  );
  const wall = useMemo(() => thickLathe(outer, 0.035, 56), [outer]);
  const liq = useMemo(() => liquidLathe(inner, 0.04, 0.82), [inner]);
  useEffect(() => () => wall.dispose(), [wall]);
  useEffect(() => () => liq.dispose(), [liq]);
  return (
    <group>
      <mesh geometry={liq} renderOrder={LIQUID_RENDER_ORDER}>
        <LiquidMaterial color={liquid} opacity={0.45} />
      </mesh>
      {/* Paper label wrapped on the front */}
      <mesh position={[0, 0.55, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
        <cylinderGeometry args={[0.563, 0.563, 0.5, 40, 1, true, -0.75, 1.5]} />
        <meshStandardMaterial color="#f3ecd9" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <Text position={[0, 0.6, 0.575]} fontSize={0.12} color="#1f2937" anchorX="center" anchorY="middle">
        {label}
      </Text>
      <Text position={[0, 0.44, 0.575]} fontSize={0.065} color="#7f1d1d" anchorX="center" anchorY="middle">
        ASAM CUKA 5%
      </Text>
      <mesh geometry={wall} renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.1} />
      </mesh>
      {/* Ground-glass stopper */}
      <mesh position={[0, 1.76, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.2, 0.16, 0.22, 24]} />
        <Glass opacity={0.25} />
      </mesh>
      <mesh position={[0, 1.92, 0]} scale={[1, 0.45, 1]} renderOrder={GLASS_RENDER_ORDER}>
        <sphereGeometry args={[0.2, 24, 16]} />
        <Glass opacity={0.25} />
      </mesh>
    </group>
  );
};

export const CompoundDissectScene: React.FC = () => {
  const { selectedDailyCompound, highlightedElement, setHighlightedElement, autoRotateMolecule } = useMateri();
  const spec = DAILY_COMPOUNDS[selectedDailyCompound];
  const molGroupRef = useRef<THREE.Group>(null);
  const platterRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (autoRotateMolecule) {
      const d = Math.min(0.05, delta) * 0.45;
      if (molGroupRef.current) molGroupRef.current.rotation.y += d;
      if (platterRef.current) platterRef.current.rotation.y += d;
    }
  });

  const molScale = selectedDailyCompound === 'C12H22O11' ? 0.68 : 1.05;
  const turntableBase = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0, 0],
          [1.75, 0],
          [1.8, 0.04],
          [1.78, 0.2],
          [1.7, 0.26],
          [0, 0.26],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        72,
      ),
    [],
  );
  useEffect(() => () => turntableBase.dispose(), [turntableBase]);

  const SAMPLE_TOP = 0.32; // top of the display riser

  return (
    <group>
      {/* ===== Macro sample on a slate display riser ===== */}
      <group position={[-3.7, T, 0]}>
        <RoundedBox args={[2.5, 0.3, 2.0]} radius={0.04} smoothness={4} position={[0, 0.15, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#2a2f35" roughness={0.6} clearcoat={0.4} clearcoatRoughness={0.5} />
        </RoundedBox>
        <mesh position={[0, 0.305, 0.99]}>
          <boxGeometry args={[2.3, 0.012, 0.02]} />
          <SteelMaterial roughness={0.25} />
        </mesh>

        <group position={[0, SAMPLE_TOP, 0]}>
          {selectedDailyCompound === 'H2O' && (
            <BorosilicateBeaker radius={0.72} height={1.55} maxMl={250} fillFraction={0.62} liquidColor="#dff3fd" liquidOpacity={0.38} />
          )}
          {selectedDailyCompound === 'CH3COOH' && <ReagentBottle liquid="#f6efd2" label="CH3COOH" />}
          {selectedDailyCompound === 'CO2' && (
            <group>
              <BorosilicateBeaker radius={0.72} height={1.55} maxMl={250} />
              <mesh position={[0, 1.57, 0]} renderOrder={GLASS_RENDER_ORDER}>
                <boxGeometry args={[1.7, 0.03, 1.7]} />
                <Glass opacity={0.16} edge={0.4} />
              </mesh>
              <LabLabel position={[0, 0.75, 0.85]} text="gas tak berwarna" color="#64748b" fontSize={0.15} />
            </group>
          )}
          {selectedDailyCompound === 'NaCl' && (
            <WatchGlass>
              <GranularPile
                position={[0, 0.03, 0]}
                radius={0.62}
                height={0.3}
                colors={['#f8fafc', '#eef2f6', '#ffffff']}
                shape="cube"
                size={0.075}
                roughness={0.3}
                count={420}
                seed={41}
              />
            </WatchGlass>
          )}
          {selectedDailyCompound === 'C12H22O11' && (
            <WatchGlass>
              <GranularPile
                position={[0, 0.03, 0]}
                radius={0.62}
                height={0.34}
                colors={['#fbfbf8', '#f3f1ea', '#ffffff']}
                shape="grain"
                size={0.07}
                roughness={0.22}
                count={480}
                seed={43}
              />
            </WatchGlass>
          )}
          {selectedDailyCompound === 'NaHCO3' && (
            <WatchGlass>
              <GranularPile
                position={[0, 0.03, 0]}
                radius={0.62}
                height={0.26}
                colors={['#f4f5f6', '#eceef0']}
                shape="grain"
                size={0.03}
                roughness={0.95}
                count={700}
                seed={47}
              />
            </WatchGlass>
          )}
        </group>

        <LabLabel position={[0, 2.35, 0]} text={`Sampel Makro: ${spec.formula}`} color="#0369a1" fontSize={0.23} />
      </group>

      {/* ===== Molecule on a display turntable ===== */}
      <group position={[0.8, T, 0]}>
        <mesh geometry={turntableBase} castShadow receiveShadow>
          <meshPhysicalMaterial color="#1b1e22" roughness={0.45} clearcoat={0.6} clearcoatRoughness={0.3} />
        </mesh>
        <group ref={platterRef} position={[0, 0.26, 0]}>
          <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[1.55, 1.55, 0.06, 72]} />
            <meshPhysicalMaterial color="#b9bfc6" metalness={1} roughness={0.32} clearcoat={0.3} />
          </mesh>
          <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.38, 1.42, 72]} />
            <meshStandardMaterial color="#d6a23e" metalness={1} roughness={0.25} />
          </mesh>
        </group>
        {/* Clear acrylic support rod */}
        <mesh position={[0, 0.95, 0]} renderOrder={GLASS_RENDER_ORDER}>
          <cylinderGeometry args={[0.06, 0.08, 1.3, 24]} />
          <Glass opacity={0.22} edge={0.6} />
        </mesh>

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
                onPointerOver={() => (document.body.style.cursor = 'pointer')}
                onPointerOut={() => (document.body.style.cursor = '')}
              >
                <sphereGeometry args={[a.radius, 40, 28]} />
                <meshPhysicalMaterial
                  color={a.color}
                  roughness={0.22}
                  metalness={0}
                  clearcoat={1}
                  clearcoatRoughness={0.08}
                  emissive={isHighlighted ? '#f59e0b' : '#000000'}
                  emissiveIntensity={isHighlighted ? 0.6 : 0}
                  transparent={dimmed}
                  opacity={dimmed ? 0.3 : 1}
                />
              </mesh>
            );
          })}
        </group>

        <LabLabel position={[0, 4.35, 0]} text={`${spec.name} (${spec.formula}) - Klik atom untuk bedah`} color="#0f172a" fontSize={0.25} />
      </group>
    </group>
  );
};
