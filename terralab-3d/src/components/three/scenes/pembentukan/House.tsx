import React, { useMemo } from 'react';
import * as THREE from 'three';
import { SoilMaterial } from '../../textures';

/* ============================================================================
 * Small Indonesian house in PBR: plastered walls, clay roof tiles (instanced
 * barrel tiles), timber door & frames, glass windows, a concrete plinth and
 * foundation piles reaching into the soil — "tanah sebagai penopang".
 * Origin = ground level at the house centre.
 * ========================================================================== */

const W = 1.05;
const D = 0.8;
const H = 0.62;

function RoofSide({ side }: { side: 1 | -1 }) {
  const pitch = 0.58;
  const run = D / 2 + 0.16;
  const len = run / Math.cos(pitch);
  const rows = 7;
  const cols = 13;
  const tiles = useMemo(() => {
    const out: Array<[number, number]> = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([(c / (cols - 1) - 0.5) * (W + 0.22), (r + 0.5) / rows]);
    return out;
  }, []);
  return (
    <group position={[0, H + 0.02 + (D / 2) * Math.tan(pitch), 0]} rotation={[side * pitch, 0, 0]}>
      {/* underlay */}
      <mesh position={[0, 0.005, (side * len) / 2]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.26, 0.02, len]} />
        <meshStandardMaterial color="#6b3420" roughness={0.8} />
      </mesh>
      {tiles.map(([x, t], i) => (
        <mesh key={i} position={[x, 0.016, side * t * len]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.75]} castShadow>
          <cylinderGeometry args={[0.044, 0.05, len / rows + 0.025, 12]} />
          <SoilMaterial tex="terra_rossa" color="#e48a60" roughness={0.5} repeat={[0.2, 0.2]} />
        </mesh>
      ))}
    </group>
  );
}

export const House: React.FC<{ pileDepth?: number; frontZ?: number }> = ({ pileDepth = 0.9, frontZ }) => (
  <group>
    {/* concrete plinth */}
    <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
      <boxGeometry args={[W + 0.12, 0.12, D + 0.12]} />
      <meshStandardMaterial color="#a7a39b" roughness={0.9} />
    </mesh>
    {/* foundation piles into the soil (front ones sit on the cut face) */}
    {[-1, 1].map((sx) =>
      [-1, 1].map((sz) => (
        <mesh key={`${sx}${sz}`} position={[(sx * W) / 2, -pileDepth / 2, sz === 1 && frontZ !== undefined ? frontZ : (sz * D) / 2]} castShadow>
          <boxGeometry args={[0.11, pileDepth, 0.11]} />
          <meshStandardMaterial color="#9c988f" roughness={0.85} />
        </mesh>
      )),
    )}
    {/* plastered walls */}
    <mesh position={[0, 0.11 + H / 2, 0]} castShadow receiveShadow>
      <boxGeometry args={[W, H, D]} />
      <SoilMaterial tex="limestone" color="#fff4e2" roughness={0.92} repeat={[0.5, 0.5]} normalScale={0.5} />
    </mesh>
    {/* skirting */}
    <mesh position={[0, 0.15, 0]}>
      <boxGeometry args={[W + 0.01, 0.08, D + 0.01]} />
      <meshStandardMaterial color="#8d8a84" roughness={0.8} />
    </mesh>
    {/* gable triangles */}
    {[-1, 1].map((sx) => (
      <mesh key={sx} position={[(sx * W) / 2, 0.11 + H, 0]} rotation={[0, (sx * Math.PI) / 2, 0]} castShadow>
        <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(-D / 2, 0), new THREE.Vector2(D / 2, 0), new THREE.Vector2(0, (D / 2) * Math.tan(0.58))])]} />
        <SoilMaterial tex="limestone" color="#fff4e2" roughness={0.92} repeat={[0.5, 0.5]} side={THREE.DoubleSide} />
      </mesh>
    ))}
    <group position={[0, 0.11, 0]}>
      <RoofSide side={1} />
      <RoofSide side={-1} />
      {/* ridge */}
      <mesh position={[0, H + 0.06 + (D / 2) * Math.tan(0.58), 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.055, 0.055, W + 0.3, 12]} />
        <meshStandardMaterial color="#a64b2a" roughness={0.55} />
      </mesh>
    </group>
    {/* door with frame */}
    <mesh position={[-0.2, 0.11 + 0.24, D / 2 + 0.012]} castShadow>
      <boxGeometry args={[0.26, 0.46, 0.03]} />
      <SoilMaterial tex="bench_wood" color="#7a4a26" roughness={0.6} repeat={[0.25, 0.5]} />
    </mesh>
    <mesh position={[-0.2, 0.11 + 0.24, D / 2 + 0.005]}>
      <boxGeometry args={[0.31, 0.5, 0.02]} />
      <meshStandardMaterial color="#efe7d8" roughness={0.5} />
    </mesh>
    <mesh position={[-0.13, 0.11 + 0.24, D / 2 + 0.03]}>
      <sphereGeometry args={[0.012, 8, 8]} />
      <meshStandardMaterial color="#c9a227" metalness={1} roughness={0.25} />
    </mesh>
    {/* windows */}
    {[
      [0.22, 0.11 + 0.36, D / 2 + 0.008, 0],
      [W / 2 + 0.008, 0.11 + 0.36, 0, Math.PI / 2],
    ].map(([x, y, z, ry], i) => (
      <group key={i} position={[x, y, z]} rotation={[0, ry, 0]}>
        <mesh>
          <boxGeometry args={[0.3, 0.24, 0.02]} />
          <meshStandardMaterial color="#f3efe6" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, 0.012]}>
          <boxGeometry args={[0.25, 0.19, 0.005]} />
          <meshPhysicalMaterial color="#a9cfe8" roughness={0.04} metalness={0.2} clearcoat={1} envMapIntensity={1.4} />
        </mesh>
        <mesh position={[0, 0, 0.016]}>
          <boxGeometry args={[0.012, 0.19, 0.006]} />
          <meshStandardMaterial color="#f3efe6" roughness={0.45} />
        </mesh>
        <mesh position={[0, -0.135, 0.02]}>
          <boxGeometry args={[0.33, 0.025, 0.05]} />
          <meshStandardMaterial color="#e7e0d2" roughness={0.6} />
        </mesh>
      </group>
    ))}
    {/* stepping stones */}
    {[0, 1, 2].map((i) => (
      <mesh key={i} position={[-0.2 + i * 0.05, 0.012, D / 2 + 0.2 + i * 0.17]} rotation={[0, i * 0.4, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.08, 0.085, 0.025, 14]} />
        <SoilMaterial tex="bedrock_r" color="#d8d4cc" repeat={[0.15, 0.15]} />
      </mesh>
    ))}
  </group>
);
