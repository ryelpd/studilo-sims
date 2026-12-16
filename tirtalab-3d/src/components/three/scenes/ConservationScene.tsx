import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CONSERVATION_HOTSPOTS } from '../../../science/hydrology';
import { toggleHotspot, useActionPlan } from '../../../store/actionStore';
import { SceneCamera } from '../Viewport';
import { PbrMaterial } from '../textures';
import { AnimatedWaterMaterial } from '../WaterSurface';
import { Label3D } from '../Label3D';
import { DioramaPlinth, TreePbr } from '../DioramaParts';

/* ============================================================================
 * Modul 4: Studio 3D Rencana Aksi Hemat Air (Cutaway Rumah 3D & Sekolah 3D)
 * Click-to-Toggle 3D hotspots update water flows & live liter savings.
 * ========================================================================== */

const WaterStreamFx: React.FC<{
  position: [number, number, number];
  height: number;
  active: boolean;
  thin?: boolean;
}> = ({ position, height, active, thin = false }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 12) * 0.14;
    ref.current.scale.set(pulse, 1, pulse);
  });
  if (!active) return null;
  const r = thin ? 0.022 : 0.055;
  return (
    <mesh ref={ref} position={[position[0], position[1] - height * 0.5, position[2]]}>
      <cylinderGeometry args={[r * 0.85, r * 1.15, height, 10]} />
      <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.35} transparent opacity={0.82} roughness={0.1} />
    </mesh>
  );
};

const HotspotBeacon: React.FC<{
  position: [number, number, number];
  fixed: boolean;
  onClick: () => void;
}> = ({ position, fixed, onClick }) => {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    if (!ringRef.current) return;
    const s = 1 + Math.sin(state.clock.elapsedTime * 4) * 0.14;
    ringRef.current.scale.set(s, s, 1);
  });
  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      <mesh>
        <sphereGeometry args={[0.13, 18, 14]} />
        <meshStandardMaterial
          color={fixed ? '#16a34a' : '#ef4444'}
          emissive={fixed ? '#15803d' : '#dc2626'}
          emissiveIntensity={0.95}
          roughness={0.25}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[0.16, 0.24, 24]} />
        <meshBasicMaterial color={fixed ? '#22c55e' : '#f87171'} transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const RumahCutaway: React.FC<{ fixedSet: Set<string> }> = ({ fixedSet }) => {
  const BASE = 0.24;
  const teethFixed = fixedSet.has('home_teeth_tap');
  const showerFixed = fixedSet.has('home_shower');
  const veggieFixed = fixedSet.has('home_veggie_basin');
  const laundryFixed = fixedSet.has('home_laundry');
  const barrelFixed = fixedSet.has('home_rain_barrel');
  const bioporeFixed = fixedSet.has('home_biopore');

  return (
    <group>
      {/* Front Yard Grass Slab */}
      <mesh position={[0, BASE + 0.05, 1.35]} receiveShadow>
        <boxGeometry args={[7.4, 0.1, 2.2]} />
        <PbrMaterial tex="grass_top" repeat={[3, 1]} color="#7ba65b" roughness={0.86} />
      </mesh>

      {/* Interior Tiled Floor */}
      <mesh position={[0, BASE + 0.08, -0.85]} receiveShadow>
        <boxGeometry args={[6.8, 0.16, 2.5]} />
        <PbrMaterial tex="floor_vinyl" repeat={[4, 2]} color="#ede9e0" roughness={0.6} />
      </mesh>

      {/* Back Wall + Left/Right Walls + Center Partition (Cutaway front!) */}
      <mesh position={[0, BASE + 1.25, -2.02]} castShadow receiveShadow>
        <boxGeometry args={[6.8, 2.2, 0.16]} />
        <PbrMaterial tex="wall_plaster" repeat={[3, 1]} color="#f6f2ea" roughness={0.85} />
      </mesh>
      <mesh position={[-3.32, BASE + 1.25, -0.85]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 2.2, 2.5]} />
        <PbrMaterial tex="brick_wall" repeat={[2, 1]} color="#c4785b" roughness={0.85} />
      </mesh>
      <mesh position={[3.32, BASE + 1.25, -0.85]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 2.2, 2.5]} />
        <PbrMaterial tex="brick_wall" repeat={[2, 1]} color="#c4785b" roughness={0.85} />
      </mesh>
      <mesh position={[0.05, BASE + 1.15, -0.95]} castShadow receiveShadow>
        <boxGeometry args={[0.12, 2.0, 2.1]} />
        <PbrMaterial tex="wall_plaster" color="#e8e2d7" roughness={0.85} />
      </mesh>

      {/* Cutaway Terracotta Roof (Back Half Only so rooms stay visible) */}
      <mesh position={[0, BASE + 2.65, -1.55]} rotation={[-0.38, 0, 0]} castShadow>
        <boxGeometry args={[7.2, 0.14, 1.85]} />
        <PbrMaterial tex="trafo_roof_tile" repeat={[4, 1]} color="#b85735" roughness={0.78} />
      </mesh>

      {/* KAMAR MANDI (Left Room): Sink + Shower */}
      <group position={[-2.4, BASE + 0.16, -0.9]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.72, 0.9, 0.56]} />
          <PbrMaterial tex="painted_wood" color="#f8fafc" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.96, -0.18]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.22, 10]} />
          <PbrMaterial tex="aluminum" metalness={0.8} roughness={0.2} />
        </mesh>
        <WaterStreamFx position={[0, 0.96, -0.05]} height={0.26} active={!teethFixed} />
      </group>

      {/* Shower Stall */}
      <group position={[-1.15, BASE + 0.16, -1.45]}>
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <boxGeometry args={[1.15, 0.08, 0.95]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.55, -0.35]} castShadow>
          <cylinderGeometry args={[0.12, 0.06, 0.08, 16]} />
          <PbrMaterial tex="aluminum" metalness={0.85} roughness={0.2} />
        </mesh>
        <WaterStreamFx position={[0, 1.48, -0.25]} height={1.38} active={!showerFixed} />
        {showerFixed && <WaterStreamFx position={[0, 1.48, -0.25]} height={1.38} active thin />}
      </group>

      {/* DAPUR & CUCI (Right Room): Veggie Sink + Washing Machine */}
      <group position={[1.35, BASE + 0.16, -1.35]}>
        <mesh position={[0, 0.44, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.4, 0.88, 0.72]} />
          <PbrMaterial tex="painted_wood" color="#d9c7ad" roughness={0.65} />
        </mesh>
        {/* Basin appears when veggieFixed! */}
        {veggieFixed ? (
          <group position={[0, 0.96, 0.05]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.26, 0.2, 0.16, 20]} />
              <meshStandardMaterial color="#10b981" roughness={0.4} />
            </mesh>
            <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.23, 20]} />
              <AnimatedWaterMaterial color="#38bdf8" opacity={0.88} />
            </mesh>
          </group>
        ) : (
          <WaterStreamFx position={[0, 1.08, 0.02]} height={0.22} active />
        )}
      </group>

      {/* Washing Machine */}
      <group position={[2.55, BASE + 0.16, -1.25]}>
        <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.78, 0.92, 0.72]} />
          <meshStandardMaterial color={laundryFixed ? '#f0fdf4' : '#f8fafc'} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.48, 0.37]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.04, 24]} />
          <meshStandardMaterial color={laundryFixed ? '#22c55e' : '#38bdf8'} metalness={0.3} roughness={0.2} />
        </mesh>
      </group>

      {/* HALAMAN: Rain Barrel & Biopore Holes */}
      <group position={[1.95, BASE + 0.1, 1.45]}>
        {barrelFixed ? (
          <group>
            <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.38, 0.36, 0.92, 24]} />
              <meshStandardMaterial color="#0284c7" roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.93, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.34, 24]} />
              <AnimatedWaterMaterial color="#38bdf8" opacity={0.9} />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.68, 24]} />
            <AnimatedWaterMaterial color="#38bdf8" opacity={0.62} />
          </mesh>
        )}
        <TreePbr position={[0.95, 0, -0.15]} scale={0.78} />
      </group>

      {/* Biopore Absorption Rings in Front Yard */}
      <group position={[-1.75, BASE + 0.11, 1.55]}>
        {bioporeFixed ? (
          [-0.45, 0, 0.45].map((bx, idx) => (
            <group key={idx} position={[bx, 0.02, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.11, 0.18, 20]} />
                <meshStandardMaterial color="#0f766e" roughness={0.5} side={THREE.DoubleSide} />
              </mesh>
              <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.11, 16]} />
                <meshStandardMaterial color="#3b2f24" roughness={0.95} />
              </mesh>
            </group>
          ))
        ) : (
          <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.6, 0.9]} />
            <PbrMaterial tex="concrete" color="#cbd5e1" roughness={0.9} />
          </mesh>
        )}
      </group>
    </group>
  );
};

const SekolahCutaway: React.FC<{ fixedSet: Set<string> }> = ({ fixedSet }) => {
  const BASE = 0.24;
  const wuduFixed = fixedSet.has('school_wudu_tap');
  const leakFixed = fixedSet.has('school_sink_leak');
  const toiletFixed = fixedSet.has('school_toilet');
  const gardenFixed = fixedSet.has('school_garden_can');
  const treeFixed = fixedSet.has('school_shade_tree');

  return (
    <group>
      {/* School Courtyard Grass + Paving */}
      <mesh position={[0, BASE + 0.05, 1.35]} receiveShadow>
        <boxGeometry args={[7.4, 0.1, 2.2]} />
        <PbrMaterial tex="grass_top" repeat={[3, 1]} color={treeFixed ? '#6da04d' : '#a8a265'} roughness={0.86} />
      </mesh>

      {/* School Facility Floor & Walls */}
      <mesh position={[0, BASE + 0.08, -0.85]} receiveShadow>
        <boxGeometry args={[6.8, 0.16, 2.5]} />
        <PbrMaterial tex="floor_vinyl" repeat={[4, 2]} color="#e6edf5" roughness={0.55} />
      </mesh>
      <mesh position={[0, BASE + 1.25, -2.02]} castShadow receiveShadow>
        <boxGeometry args={[6.8, 2.2, 0.16]} />
        <PbrMaterial tex="wall_plaster" color="#f5f3ed" roughness={0.85} />
      </mesh>
      <mesh position={[-3.32, BASE + 1.25, -0.85]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 2.2, 2.5]} />
        <PbrMaterial tex="brick_wall" color="#b86b4f" roughness={0.85} />
      </mesh>
      <mesh position={[3.32, BASE + 1.25, -0.85]} castShadow receiveShadow>
        <boxGeometry args={[0.16, 2.2, 2.5]} />
        <PbrMaterial tex="brick_wall" color="#b86b4f" roughness={0.85} />
      </mesh>
      <mesh position={[0.45, BASE + 1.1, -0.95]} castShadow>
        <boxGeometry args={[0.12, 1.9, 2.0]} />
        <PbrMaterial tex="wall_plaster" color="#e2e8f0" />
      </mesh>

      {/* Cutaway School Roof */}
      <mesh position={[0, BASE + 2.62, -1.55]} rotation={[-0.36, 0, 0]} castShadow>
        <boxGeometry args={[7.2, 0.14, 1.85]} />
        <PbrMaterial tex="terracotta" repeat={[4, 1]} color="#9a3412" roughness={0.78} />
      </mesh>

      {/* 1. TEMPAT WUDU (3 taps along left wall) */}
      <group position={[-2.15, BASE + 0.16, -1.35]}>
        <mesh position={[0, 0.18, 0.35]} receiveShadow>
          <boxGeometry args={[1.7, 0.36, 0.65]} />
          <PbrMaterial tex="concrete" color="#cbd5e1" roughness={0.75} />
        </mesh>
        {[-0.52, 0, 0.52].map((fx, idx) => (
          <group key={idx} position={[fx, 0.95, -0.3]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, 0.24, 10]} />
              <PbrMaterial tex="aluminum" metalness={0.8} roughness={0.2} />
            </mesh>
            <WaterStreamFx position={[0, -0.02, 0.1]} height={0.58} active={!wuduFixed} />
            {wuduFixed && idx === 1 && <WaterStreamFx position={[0, -0.02, 0.1]} height={0.58} active thin />}
          </group>
        ))}
      </group>

      {/* 2. WASTAFEL KELAS (Leaking Tap vs Repaired) */}
      <group position={[-0.45, BASE + 0.16, -1.45]}>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.85, 0.9, 0.58]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.35} />
        </mesh>
        <WaterStreamFx position={[0, 1.04, 0.05]} height={0.22} active={!leakFixed} />
        {!leakFixed && (
          <mesh position={[0, 0.02, 0.55]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.42, 20]} />
            <AnimatedWaterMaterial color="#38bdf8" opacity={0.72} />
          </mesh>
        )}
      </group>

      {/* 3. TOILET SEKOLAH + Wastebin */}
      <group position={[1.75, BASE + 0.16, -1.35]}>
        <mesh position={[0, 0.34, 0.15]} castShadow receiveShadow>
          <cylinderGeometry args={[0.26, 0.22, 0.46, 20]} />
          <meshStandardMaterial color="#ffffff" roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.68, -0.18]} castShadow>
          <boxGeometry args={[0.52, 0.54, 0.24]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </mesh>
        {/* Wastebin for tissue/trash (highlighted green when fixed) */}
        <mesh position={[0.72, 0.24, 0.1]} castShadow>
          <cylinderGeometry args={[0.18, 0.14, 0.48, 16]} />
          <meshStandardMaterial color={toiletFixed ? '#16a34a' : '#94a3b8'} roughness={0.5} />
        </mesh>
      </group>

      {/* 4. TAMAN SEKOLAH: Watering Can (Gembor) vs Wasted Hose Puddle */}
      <group position={[1.7, BASE + 0.1, 1.4]}>
        <mesh position={[0, 0.08, 0]} receiveShadow>
          <boxGeometry args={[1.8, 0.16, 1.1]} />
          <PbrMaterial tex="horizon_a" color="#5c4632" roughness={0.92} />
        </mesh>
        {gardenFixed ? (
          /* Neat Green Watering Can (Gembor) */
          <group position={[-0.35, 0.34, 0.1]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.16, 0.18, 0.32, 16]} />
              <meshStandardMaterial color="#16a34a" roughness={0.45} />
            </mesh>
            <mesh position={[0.22, 0.06, 0]} rotation={[0, 0, -0.75]} castShadow>
              <cylinderGeometry args={[0.025, 0.04, 0.34, 10]} />
              <meshStandardMaterial color="#16a34a" roughness={0.45} />
            </mesh>
          </group>
        ) : (
          <mesh position={[0, 0.17, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.58, 22]} />
            <AnimatedWaterMaterial color="#38bdf8" opacity={0.74} />
          </mesh>
        )}
      </group>

      {/* 5. Shade Tree in School Yard */}
      <TreePbr position={[-1.7, BASE + 0.1, 1.55]} scale={treeFixed ? 1.1 : 0.55} stump={!treeFixed} />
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
      <DioramaPlinth width={7.6} depth={4.8} height={0.24} />

      {location === 'rumah' ? <RumahCutaway fixedSet={fixedSet} /> : <SekolahCutaway fixedSet={fixedSet} />}

      {siteHotspots.map((h) => {
        const fixed = fixedSet.has(h.id);
        return (
          <React.Fragment key={h.id}>
            <HotspotBeacon position={h.pos3D} fixed={fixed} onClick={() => toggleHotspot(h.id)} />
            <Label3D
              position={[h.pos3D[0], h.pos3D[1] + 0.36, h.pos3D[2]]}
              title={h.room}
              ipa={fixed ? `Hemat ${h.savingLitersPerDay} L/hari ✓` : 'Klik untuk Hemat Air'}
              color={fixed ? '#15803d' : '#dc2626'}
              active={fixed}
              onClick={() => toggleHotspot(h.id)}
              small
            />
          </React.Fragment>
        );
      })}
    </group>
  );
};
