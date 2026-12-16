import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { CONSERVATION_HOTSPOTS } from '../../../science/hydrology';
import { toggleHotspot, useActionPlan } from '../../../store/actionStore';
import { SceneCamera } from '../Viewport';
import { PbrMaterial } from '../textures';
import { AnimatedWaterMaterial } from '../WaterSurface';
import { Label3D } from '../Label3D';
import { DioramaPlinth, GrassTufts, TreePbr } from '../DioramaParts';
import { CeramicBasin, Puddle, Tap, WaterStream, hollowCylinderGeometry, useGlassMaterial } from '../props';
import { rng } from '../proceduralTextures';

/* ============================================================================
 * Modul 4: Studio 3D Rencana Aksi Hemat Air (Cutaway Rumah 3D & Sekolah 3D)
 * Click-to-Toggle 3D hotspots update water flows & live liter savings.
 * ========================================================================== */

const BASE = 0.24;
const FLOOR_Y = BASE + 0.16;
const YARD_Y = BASE + 0.1;

/** Short object names so two hotspots in the same room are distinguishable. */
const SHORT: Record<string, string> = {
  home_teeth_tap: 'Wastafel',
  home_shower: 'Pancuran',
  home_veggie_basin: 'Cuci Sayur',
  home_laundry: 'Mesin Cuci',
  home_rain_barrel: 'Tong Air Hujan',
  home_biopore: 'Biopori',
  school_wudu_tap: 'Keran',
  school_sink_leak: 'Keran Bocor',
  school_toilet: 'Kloset',
  school_garden_can: 'Menyiram',
  school_shade_tree: 'Pohon Peneduh',
};

/* --------------------------------------------------------------- pins */

/** Friendly glossy action pin: red water-drop → green tick when chosen, gentle bob. */
const ActionPin: React.FC<{ position: [number, number, number]; fixed: boolean; onClick: () => void; seed: number }> = ({
  position,
  fixed,
  onClick,
  seed,
}) => {
  const bob = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (bob.current) {
      bob.current.position.y = Math.sin(t * 2.2 + seed) * 0.035;
      bob.current.rotation.y = fixed ? Math.sin(t * 0.8 + seed) * 0.4 : 0;
    }
    if (halo.current) {
      const k = (t * 0.9 + seed * 0.3) % 1;
      halo.current.scale.setScalar(0.7 + k * 0.8);
      (halo.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.55;
    }
  });
  const col = fixed ? '#22c55e' : '#ef4444';
  const deep = fixed ? '#15803d' : '#b91c1c';
  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')}
      onPointerOut={() => (document.body.style.cursor = '')}
    >
      <group ref={bob}>
        {fixed ? (
          <group>
            <mesh castShadow>
              <sphereGeometry args={[0.13, 28, 20]} />
              <meshPhysicalMaterial color={col} emissive={deep} emissiveIntensity={0.35} roughness={0.18} clearcoat={1} clearcoatRoughness={0.05} />
            </mesh>
            {/* white tick */}
            <group position={[0, 0, 0.125]}>
              <mesh position={[-0.032, -0.01, 0]} rotation={[0, 0, -0.8]}>
                <boxGeometry args={[0.022, 0.07, 0.02]} />
                <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.4} />
              </mesh>
              <mesh position={[0.022, 0.012, 0]} rotation={[0, 0, 0.65]}>
                <boxGeometry args={[0.022, 0.12, 0.02]} />
                <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.4} />
              </mesh>
            </group>
          </group>
        ) : (
          <group rotation={[Math.PI, 0, 0]}>
            {/* inverted water drop (point down) */}
            <mesh position={[0, 0.02, 0]} castShadow>
              <sphereGeometry args={[0.12, 28, 20]} />
              <meshPhysicalMaterial color={col} emissive={deep} emissiveIntensity={0.35} roughness={0.16} clearcoat={1} clearcoatRoughness={0.05} />
            </mesh>
            <mesh position={[0, 0.17, 0]} castShadow>
              <coneGeometry args={[0.105, 0.2, 28, 1, true]} />
              <meshPhysicalMaterial color={col} emissive={deep} emissiveIntensity={0.35} roughness={0.16} clearcoat={1} clearcoatRoughness={0.05} />
            </mesh>
            <mesh position={[-0.04, -0.02, 0.085]}>
              <sphereGeometry args={[0.025, 10, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.85} />
            </mesh>
          </group>
        )}
      </group>
      <mesh ref={halo} position={[0, -0.24, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.12, 0.17, 32]} />
        <meshBasicMaterial color={col} transparent opacity={0.5} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

/* --------------------------------------------------------- shared shell */

const Room: React.FC<{
  backWall: string;
  sideTex: 'brick_wall' | 'wall_plaster';
  sideColor: string;
  partitionX: number;
  floorColor: string;
  roofTex: 'trafo_roof_tile' | 'terracotta';
  roofColor: string;
}> = ({ backWall, sideTex, sideColor, partitionX, floorColor, roofTex, roofColor }) => {
  const glass = useGlassMaterial('#dcefff');
  return (
    <group>
      {/* tiled interior floor */}
      <mesh position={[0, BASE + 0.08, -0.85]} receiveShadow>
        <boxGeometry args={[6.8, 0.16, 2.5]} />
        <PbrMaterial tex="floor_vinyl" repeat={[5, 2]} color={floorColor} roughness={0.42} normalScale={0.8} envMapIntensity={1} />
      </mesh>
      {/* back wall with window */}
      <mesh position={[0, BASE + 1.25, -2.02]} castShadow receiveShadow>
        <boxGeometry args={[6.8, 2.2, 0.16]} />
        <PbrMaterial tex="wall_plaster" repeat={[3.5, 1.2]} color={backWall} roughness={0.88} />
      </mesh>
      <group position={[partitionX + 1.7, BASE + 1.55, -1.93]}>
        <mesh>
          <boxGeometry args={[0.9, 0.62, 0.04]} />
          <meshStandardMaterial color="#f8f6f1" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0, 0.022]} material={glass}>
          <boxGeometry args={[0.8, 0.52, 0.01]} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <boxGeometry args={[0.025, 0.52, 0.012]} />
          <meshStandardMaterial color="#f8f6f1" roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.33, 0.05]}>
          <boxGeometry args={[1.0, 0.04, 0.1]} />
          <meshStandardMaterial color="#e7e1d6" roughness={0.6} />
        </mesh>
      </group>
      {/* skirting */}
      <mesh position={[0, FLOOR_Y + 0.04, -1.93]}>
        <boxGeometry args={[6.5, 0.08, 0.02]} />
        <PbrMaterial tex="painted_wood" color="#8f6f55" roughness={0.6} />
      </mesh>
      {/* side walls + caps */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh position={[sx * 3.32, BASE + 1.25, -0.85]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 2.2, 2.5]} />
            <PbrMaterial tex={sideTex} repeat={[1.6, 1.4]} color={sideColor} roughness={0.85} normalScale={1.3} />
          </mesh>
          <mesh position={[sx * 3.32, BASE + 2.37, -0.85]} castShadow>
            <boxGeometry args={[0.22, 0.05, 2.56]} />
            <PbrMaterial tex="concrete" color="#d8d2c6" roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* interior partition */}
      <mesh position={[partitionX, BASE + 1.15, -0.95]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.0, 2.1]} />
        <PbrMaterial tex="wall_plaster" repeat={[1, 1]} color="#ece6dc" roughness={0.86} />
      </mesh>
      <mesh position={[partitionX, BASE + 2.17, -0.95]}>
        <boxGeometry args={[0.16, 0.04, 2.14]} />
        <PbrMaterial tex="concrete" color="#d8d2c6" roughness={0.8} />
      </mesh>
      {/* cut-away roof (back half) + ridge + gutter */}
      <mesh position={[0, BASE + 2.65, -1.55]} rotation={[-0.38, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.2, 0.1, 1.85]} />
        <PbrMaterial tex={roofTex} repeat={[6, 1.6]} color={roofColor} roughness={0.72} normalScale={1.4} />
      </mesh>
      <mesh position={[0, BASE + 2.98, -0.74]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 7.24, 10]} />
        <PbrMaterial tex="terracotta" color="#9c4a32" roughness={0.7} />
      </mesh>
      <mesh position={[0, BASE + 2.34, -2.38]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 7.24, 10, 1, true]} />
        <PbrMaterial tex="aluminum" color="#9aa5b1" metalness={0.8} roughness={0.35} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const Yard: React.FC<{ color: string }> = ({ color }) => {
  const tufts = useMemo(() => {
    const r = rng(19);
    const out: [number, number, number][] = [];
    for (let x = -3.6; x < 3.6; x += 0.11) {
      out.push([x + (r() - 0.5) * 0.05, YARD_Y, 2.42 - r() * 0.05]);
      if (r() > 0.5) out.push([x, YARD_Y, 0.3 + r() * 0.05]);
    }
    for (let z = 0.35; z < 2.4; z += 0.12) {
      out.push([-3.65 + r() * 0.04, YARD_Y, z]);
      out.push([3.65 - r() * 0.04, YARD_Y, z]);
    }
    return out;
  }, []);
  return (
    <group>
      <mesh position={[0, BASE + 0.05, 1.35]} receiveShadow>
        <boxGeometry args={[7.4, 0.1, 2.2]} />
        <PbrMaterial tex="grass_top" repeat={[4.6, 1.4]} color={color} roughness={0.95} normalScale={1.1} />
      </mesh>
      <GrassTufts points={tufts} />
    </group>
  );
};

/** Stepping-stone path from the yard to the doorway. */
const Path: React.FC = () => (
  <group>
    {[0.55, 1.05, 1.55, 2.05].map((z, i) => (
      <RoundedBox key={z} args={[0.5, 0.04, 0.36]} radius={0.015} smoothness={2} position={[0.1 + (i % 2) * 0.06, YARD_Y + 0.02, z]} receiveShadow castShadow>
        <PbrMaterial tex="concrete" color="#d9d4ca" roughness={0.85} />
      </RoundedBox>
    ))}
  </group>
);

/* --------------------------------------------------------------- rumah */

const RumahCutaway: React.FC<{ fixedSet: Set<string> }> = ({ fixedSet }) => {
  const teethFixed = fixedSet.has('home_teeth_tap');
  const showerFixed = fixedSet.has('home_shower');
  const veggieFixed = fixedSet.has('home_veggie_basin');
  const laundryFixed = fixedSet.has('home_laundry');
  const barrelFixed = fixedSet.has('home_rain_barrel');
  const bioporeFixed = fixedSet.has('home_biopore');
  const screen = useGlassMaterial('#e6f3fb', 0.08);
  const doorGlass = useGlassMaterial('#bfe3f5');
  const barrelGeo = useMemo(() => hollowCylinderGeometry(0.36, 0.86, 0.03, 0.05, 32), []);

  return (
    <group>
      <Yard color="#d2e8a4" />
      <Path />
      <Room
        backWall="#f6f1e7"
        sideTex="brick_wall"
        sideColor="#d98d6c"
        partitionX={0.05}
        floorColor="#efe9df"
        roofTex="trafo_roof_tile"
        roofColor="#c8694a"
      />

      {/* KAMAR MANDI: vanity with ceramic basin + chrome tap + mirror */}
      <group position={[-2.4, FLOOR_Y, -0.9]}>
        <RoundedBox args={[0.74, 0.78, 0.56]} radius={0.03} smoothness={2} position={[0, 0.39, 0]} castShadow receiveShadow>
          <PbrMaterial tex="painted_wood" color="#f4f1ea" roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, 0.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.8, 0.04, 0.6]} />
          <PbrMaterial tex="concrete" color="#ebe8e2" roughness={0.35} />
        </mesh>
        <CeramicBasin position={[0, 0.8, 0.04]} radius={0.2} depth={0.1} />
        <Tap position={[0, 0.82, 0.04]} spout={0.2} riser={0.18} />
        <WaterStream position={[0, 0.96, 0.04]} height={0.16} active={!teethFixed} />
      </group>
      <mesh position={[-2.4, BASE + 1.62, -1.935]}>
        <boxGeometry args={[0.6, 0.5, 0.02]} />
        <meshPhysicalMaterial color="#dfe8ee" metalness={1} roughness={0.04} envMapIntensity={1.4} />
      </mesh>

      {/* Shower stall: tiled back, glass screen, chrome riser + head */}
      <group position={[-1.15, FLOOR_Y, -1.45]}>
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[1.15, 0.06, 0.95]} />
          <PbrMaterial tex="floor_vinyl" repeat={[2, 2]} color="#cfe3ea" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.95, -0.47]} receiveShadow>
          <boxGeometry args={[1.15, 1.9, 0.02]} />
          <PbrMaterial tex="floor_vinyl" repeat={[2, 3]} color="#d7e9ef" roughness={0.3} />
        </mesh>
        <mesh position={[0.56, 0.9, 0]} material={screen} renderOrder={3}>
          <boxGeometry args={[0.015, 1.8, 0.9]} />
        </mesh>
        <mesh position={[0, 0.85, -0.42]} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 1.4, 10]} />
          <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.12} />
        </mesh>
        <mesh position={[0, 1.55, -0.33]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.015, 0.015, 0.18, 10]} />
          <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.12} />
        </mesh>
        <mesh position={[0, 1.53, -0.24]} castShadow>
          <cylinderGeometry args={[0.1, 0.05, 0.05, 20]} />
          <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.12} />
        </mesh>
        <WaterStream position={[0, 1.5, -0.24]} height={1.44} active={!showerFixed} spray />
        {showerFixed && <WaterStream position={[0, 1.5, -0.24]} height={1.44} active thin />}
      </group>

      {/* DAPUR & CUCI: counter + steel sink + tap; basin when fixed */}
      <group position={[1.35, FLOOR_Y, -1.35]}>
        <RoundedBox args={[1.4, 0.84, 0.72]} radius={0.03} smoothness={2} position={[0, 0.42, 0]} castShadow receiveShadow>
          <PbrMaterial tex="painted_wood" color="#c9a986" roughness={0.55} />
        </RoundedBox>
        <mesh position={[0, 0.86, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.46, 0.04, 0.76]} />
          <PbrMaterial tex="concrete" color="#efece6" roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.87, 0.04]}>
          <boxGeometry args={[0.52, 0.012, 0.4]} />
          <PbrMaterial tex="aluminum" color="#c3cad1" metalness={0.9} roughness={0.22} />
        </mesh>
        <Tap position={[0, 0.88, 0.0]} spout={0.18} riser={0.22} />
        {veggieFixed ? (
          <group position={[0, 0.88, 0.05]}>
            <CeramicBasin position={[0, 0, 0]} radius={0.22} depth={0.12} color="#22c55e" />
            <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.2, 24]} />
              <AnimatedWaterMaterial color="#6cc3e8" opacity={0.85} repeat={[0.5, 0.5]} normalScale={0.4} />
            </mesh>
            {[[-0.07, 0.03, '#16a34a'], [0.06, -0.04, '#f97316'], [0.02, 0.08, '#65a30d']].map(([x, z, c], i) => (
              <mesh key={i} position={[x as number, 0.11, z as number]} castShadow>
                <sphereGeometry args={[0.04, 12, 10]} />
                <meshStandardMaterial color={c as string} roughness={0.5} />
              </mesh>
            ))}
          </group>
        ) : (
          <WaterStream position={[0, 1.06, 0.0]} height={0.18} active />
        )}
      </group>

      {/* Washing machine with glass porthole */}
      <group position={[2.55, FLOOR_Y, -1.25]}>
        <RoundedBox args={[0.78, 0.92, 0.72]} radius={0.05} smoothness={3} position={[0, 0.46, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#f7f8f8" roughness={0.28} clearcoat={0.6} />
        </RoundedBox>
        <mesh position={[0, 0.84, 0.362]}>
          <boxGeometry args={[0.7, 0.1, 0.01]} />
          <meshStandardMaterial color="#d9dee3" roughness={0.4} />
        </mesh>
        <mesh position={[0.25, 0.84, 0.37]}>
          <sphereGeometry args={[0.025, 10, 8]} />
          <meshStandardMaterial color={laundryFixed ? '#22c55e' : '#38bdf8'} emissive={laundryFixed ? '#22c55e' : '#38bdf8'} emissiveIntensity={1.2} />
        </mesh>
        <mesh position={[0, 0.44, 0.362]}>
          <torusGeometry args={[0.24, 0.035, 12, 36]} />
          <meshStandardMaterial color="#cfd6dc" metalness={1} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.44, 0.355]}>
          <circleGeometry args={[0.22, 32]} />
          <meshStandardMaterial color={laundryFixed ? '#5aa1c9' : '#9fd3ec'} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.44, 0.38]} rotation={[Math.PI / 2, 0, 0]} material={doorGlass}>
          <cylinderGeometry args={[0.215, 0.215, 0.03, 32]} />
        </mesh>
      </group>

      {/* HALAMAN: rain barrel (fixed) or wasted run-off puddle */}
      <group position={[1.95, YARD_Y, 1.45]}>
        {barrelFixed ? (
          <group>
            <mesh geometry={barrelGeo} castShadow receiveShadow>
              <meshPhysicalMaterial color="#1f78c1" roughness={0.38} clearcoat={0.5} />
            </mesh>
            <mesh position={[0, 0.8, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.33, 28]} />
              <AnimatedWaterMaterial color="#4fb3e0" opacity={0.92} repeat={[0.5, 0.5]} normalScale={0.5} />
            </mesh>
            <mesh position={[0, 0.9, 0]} castShadow>
              <torusGeometry args={[0.35, 0.025, 8, 32]} />
              <meshPhysicalMaterial color="#1a64a3" roughness={0.4} />
            </mesh>
            <mesh position={[0.3, 0.12, 0.2]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.025, 0.025, 0.14, 10]} />
              <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.15} />
            </mesh>
          </group>
        ) : (
          <Puddle position={[0, 0.003, 0]} radius={0.62} seed={2} />
        )}
        <TreePbr position={[0.95, 0, -0.15]} scale={0.78} variant={1} />
      </group>

      {/* Biopore holes (fixed) vs sealed paved patch */}
      <group position={[-1.75, YARD_Y, 1.55]}>
        {bioporeFixed ? (
          [-0.45, 0, 0.45].map((bx, idx) => (
            <group key={idx} position={[bx, 0.005, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <ringGeometry args={[0.07, 0.13, 24]} />
                <PbrMaterial tex="concrete" color="#8fa3a0" roughness={0.6} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.07, 20]} />
                <PbrMaterial tex="horizon_a" color="#9a8a78" roughness={0.95} />
              </mesh>
              <mesh position={[0, 0.03, 0]}>
                <torusGeometry args={[0.1, 0.012, 6, 24]} />
                <meshStandardMaterial color="#0f766e" roughness={0.5} />
              </mesh>
            </group>
          ))
        ) : (
          <group>
            {Array.from({ length: 12 }, (_, i) => {
              const ix = i % 4;
              const iz = Math.floor(i / 4);
              return (
                <RoundedBox
                  key={i}
                  args={[0.37, 0.035, 0.27]}
                  radius={0.01}
                  smoothness={1}
                  position={[-0.6 + ix * 0.4, 0.018, -0.3 + iz * 0.3]}
                  receiveShadow
                >
                  <PbrMaterial tex="concrete" color={i % 3 === 0 ? '#c9c4bb' : '#d8d4cc'} roughness={0.88} />
                </RoundedBox>
              );
            })}
          </group>
        )}
      </group>
    </group>
  );
};

/* ------------------------------------------------------------- sekolah */

const SekolahCutaway: React.FC<{ fixedSet: Set<string> }> = ({ fixedSet }) => {
  const wuduFixed = fixedSet.has('school_wudu_tap');
  const leakFixed = fixedSet.has('school_sink_leak');
  const toiletFixed = fixedSet.has('school_toilet');
  const gardenFixed = fixedSet.has('school_garden_can');
  const treeFixed = fixedSet.has('school_shade_tree');

  const toiletGeo = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.0001, 0),
          new THREE.Vector2(0.13, 0),
          new THREE.Vector2(0.15, 0.2),
          new THREE.Vector2(0.24, 0.38),
          new THREE.Vector2(0.25, 0.44),
          new THREE.Vector2(0.2, 0.44),
          new THREE.Vector2(0.12, 0.3),
          new THREE.Vector2(0.0001, 0.28),
        ],
        36
      ),
    []
  );

  const plants = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: 26 }, () => [-0.8 + r() * 1.6, YARD_Y + 0.16, -0.45 + r() * 0.9] as [number, number, number]);
  }, []);

  return (
    <group>
      <Yard color={treeFixed ? '#d2e8a4' : '#e4dc9c'} />
      <Path />
      <Room
        backWall="#f3f0e8"
        sideTex="brick_wall"
        sideColor="#c97f62"
        partitionX={0.45}
        floorColor="#e6edf3"
        roofTex="terracotta"
        roofColor="#b4593a"
      />

      {/* 1. TEMPAT WUDU: concrete trough + 3 chrome taps on a wall pipe */}
      <group position={[-2.15, FLOOR_Y, -1.35]}>
        <RoundedBox args={[1.7, 0.36, 0.6]} radius={0.03} smoothness={2} position={[0, 0.18, 0.35]} castShadow receiveShadow>
          <PbrMaterial tex="concrete" color="#cfd6da" roughness={0.6} />
        </RoundedBox>
        <mesh position={[0, 0.355, 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.5, 0.42]} />
          <PbrMaterial tex="floor_vinyl" repeat={[3, 1]} color="#a9c7d3" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.98, -0.52]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.6, 10]} />
          <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.15} />
        </mesh>
        {[-0.52, 0, 0.52].map((fx, idx) => (
          <group key={idx} position={[fx, 0.8, -0.3]}>
            <Tap position={[0, 0, 0.0]} spout={0.2} riser={0.18} />
            <WaterStream position={[0, 0.14, 0.0]} height={0.58} active={!wuduFixed} />
            {wuduFixed && idx === 1 && <WaterStream position={[0, 0.14, 0.0]} height={0.58} active thin />}
          </group>
        ))}
      </group>

      {/* 2. WASTAFEL KELAS: pedestal sink, leaking tap + floor puddle */}
      <group position={[-0.45, FLOOR_Y, -1.45]}>
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.09, 0.12, 0.72, 20]} />
          <meshPhysicalMaterial color="#fbfbf8" roughness={0.2} clearcoat={1} />
        </mesh>
        <CeramicBasin position={[0, 0.72, 0.04]} radius={0.24} depth={0.14} />
        <Tap position={[0, 0.86, 0.04]} spout={0.2} riser={0.16} />
        <WaterStream position={[0, 0.98, 0.04]} height={0.16} active={!leakFixed} thin />
        {!leakFixed && <Puddle position={[0.05, 0.003, 0.55]} radius={0.36} seed={5} />}
      </group>

      {/* 3. TOILET SEKOLAH + wastebin */}
      <group position={[1.75, FLOOR_Y, -1.35]}>
        <mesh geometry={toiletGeo} position={[0, 0, 0.15]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#fdfdfb" roughness={0.15} clearcoat={1} clearcoatRoughness={0.05} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.405, 0.15]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.13, 24]} />
          <AnimatedWaterMaterial color="#a9dcf3" opacity={0.9} repeat={[0.4, 0.4]} normalScale={0.3} />
        </mesh>
        <RoundedBox args={[0.52, 0.5, 0.22]} radius={0.04} smoothness={2} position={[0, 0.7, -0.18]} castShadow>
          <meshPhysicalMaterial color="#fdfdfb" roughness={0.18} clearcoat={1} />
        </RoundedBox>
        <mesh position={[0.12, 0.97, -0.18]}>
          <cylinderGeometry args={[0.035, 0.035, 0.02, 16]} />
          <meshStandardMaterial color="#e9eef2" metalness={1} roughness={0.15} />
        </mesh>
        <mesh position={[0.72, 0.24, 0.1]} castShadow receiveShadow>
          <cylinderGeometry args={[0.18, 0.14, 0.48, 20, 1]} />
          <meshPhysicalMaterial color={toiletFixed ? '#16a34a' : '#94a3b8'} roughness={0.4} clearcoat={0.4} />
        </mesh>
      </group>

      {/* 4. TAMAN SEKOLAH: raised garden bed; watering can vs running hose puddle */}
      <group position={[1.7, YARD_Y, 1.4]}>
        <RoundedBox args={[1.9, 0.18, 1.2]} radius={0.03} smoothness={2} position={[0, 0.09, 0]} castShadow receiveShadow>
          <PbrMaterial tex="brick_wall" repeat={[2, 0.4]} color="#b9775b" roughness={0.85} />
        </RoundedBox>
        <mesh position={[0, 0.181, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1.76, 1.06]} />
          <PbrMaterial tex="horizon_a" color={gardenFixed ? '#d4c6b4' : '#8d7a66'} roughness={gardenFixed ? 0.95 : 0.4} />
        </mesh>
        {gardenFixed ? (
          <group position={[-0.62, 0.32, 0.35]} rotation={[0, 0.5, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.13, 0.15, 0.26, 18]} />
              <meshPhysicalMaterial color="#16a34a" roughness={0.35} clearcoat={0.6} />
            </mesh>
            <mesh position={[0.2, 0.05, 0]} rotation={[0, 0, -0.9]} castShadow>
              <cylinderGeometry args={[0.018, 0.03, 0.34, 10]} />
              <meshPhysicalMaterial color="#16a34a" roughness={0.35} />
            </mesh>
            <mesh position={[0.33, 0.15, 0]} rotation={[0, 0, -0.9]}>
              <cylinderGeometry args={[0.045, 0.02, 0.05, 12]} />
              <meshStandardMaterial color="#14532d" roughness={0.5} />
            </mesh>
            <mesh position={[-0.02, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.09, 0.015, 8, 20, Math.PI]} />
              <meshPhysicalMaterial color="#15803d" roughness={0.35} />
            </mesh>
          </group>
        ) : (
          <group>
            <Puddle position={[0.05, 0.19, 0]} radius={0.5} seed={8} />
            {/* green garden hose coil */}
            <group position={[-0.95, 0.02, 0.55]}>
              {[0, 1, 2].map((k) => (
                <mesh key={k} position={[0, 0.02 + k * 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
                  <torusGeometry args={[0.16 - k * 0.015, 0.018, 8, 28]} />
                  <meshStandardMaterial color="#22a04b" roughness={0.45} />
                </mesh>
              ))}
            </group>
            <WaterStream position={[-0.3, 0.42, 0.1]} height={0.24} active />
          </group>
        )}
        <GrassTufts points={plants} color="#9fdc7c" scale={1.4} />
      </group>

      {/* 5. Shade Tree in School Yard */}
      <TreePbr position={[-1.7, YARD_Y, 1.55]} scale={treeFixed ? 1.1 : 0.55} stump={!treeFixed} variant={2} />
    </group>
  );
};

export const ConservationScene: React.FC = () => {
  const location = useActionPlan((s) => s.location);
  const fixedIds = useActionPlan((s) => s.fixedIds);
  const fixedSet = new Set(fixedIds);
  const siteHotspots = CONSERVATION_HOTSPOTS.filter((h) => h.site === location);

  return (
    <group>
      <SceneCamera target={[0, 1.45, 0]} dir={[0.34, 0.46, 1]} fit={[9.6, 6.2]} />
      <DioramaPlinth width={7.6} depth={4.8} height={0.24} title={location === 'rumah' ? 'Rumah Hemat Air' : 'Sekolah Hemat Air'} />

      {location === 'rumah' ? <RumahCutaway fixedSet={fixedSet} /> : <SekolahCutaway fixedSet={fixedSet} />}

      {siteHotspots.map((h, i) => {
        const fixed = fixedSet.has(h.id);
        return (
          <React.Fragment key={h.id}>
            <ActionPin position={h.pos3D} fixed={fixed} onClick={() => toggleHotspot(h.id)} seed={i * 1.3} />
            <Label3D
              position={[h.pos3D[0], h.pos3D[1] + 0.16, h.pos3D[2]]}
              title={`${h.room}: ${SHORT[h.id] ?? ''}`.replace(/: $/, '')}
              ipa={fixed ? `Hemat ${h.savingLitersPerDay} L/hari` : 'Klik untuk Hemat Air'}
              color={fixed ? '#16a34a' : '#dc2626'}
              active={fixed}
              done={fixed}
              onClick={() => toggleHotspot(h.id)}
              small
            />
          </React.Fragment>
        );
      })}
    </group>
  );
};
