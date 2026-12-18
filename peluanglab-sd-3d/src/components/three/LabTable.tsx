import React from 'react';
import { useWoodTexture } from './pbr/pbrSets';

/**
 * The OptikaLab lab table (same parts, proportions and materials as the other
 * Studilo sims): matte oak top with dark edge banding on a powder-coated steel
 * frame, standing on a matte floor. Modelled at OptikaLab's size and scaled to
 * PeluangLab's scene so the trays, beakers and tracks sit on it like on a real desk.
 * The top surface is at y = 0.
 */

const TABLE_W = 26;
const TABLE_D = 12;
const TABLE_TOP_T = 0.4;
const TABLE_HEIGHT = 15;
/** OptikaLab units → PeluangLab units */
export const TABLE_SCALE = 0.7;
export const TABLE_HALF_W = (TABLE_W / 2) * TABLE_SCALE;
export const TABLE_HALF_D = (TABLE_D / 2) * TABLE_SCALE;
export const FLOOR_Y = -TABLE_HEIGHT * TABLE_SCALE;

export const LabTable: React.FC = () => {
  const wood = useWoodTexture([3, 1.4]);
  const legInset = 0.9;
  const legSize = 0.6;
  const legH = TABLE_HEIGHT - TABLE_TOP_T;
  const apronH = 1.1;
  const frame = { color: '#3b3f45', roughness: 0.6, metalness: 0.35 } as const;

  return (
    <group scale={TABLE_SCALE}>
      {/* Tabletop: oak on top, edge banding on the sides */}
      <mesh position={[0, -TABLE_TOP_T / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TABLE_W, TABLE_TOP_T, TABLE_D]} />
        <meshStandardMaterial attach="material-0" color="#5a4330" roughness={0.75} />
        <meshStandardMaterial attach="material-1" color="#5a4330" roughness={0.75} />
        <meshStandardMaterial attach="material-2" map={wood} roughness={0.8} metalness={0} envMapIntensity={0.6} />
        <meshStandardMaterial attach="material-3" color="#4a3726" roughness={0.85} />
        <meshStandardMaterial attach="material-4" color="#5a4330" roughness={0.75} />
        <meshStandardMaterial attach="material-5" color="#5a4330" roughness={0.75} />
      </mesh>

      {/* Steel apron under the top */}
      {[-1, 1].map((side) => (
        <mesh key={`apron-z${side}`} position={[0, -TABLE_TOP_T - apronH / 2, side * (TABLE_D / 2 - legInset)]} castShadow>
          <boxGeometry args={[TABLE_W - legInset * 2, apronH, 0.15]} />
          <meshStandardMaterial {...frame} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`apron-x${side}`} position={[side * (TABLE_W / 2 - legInset), -TABLE_TOP_T - apronH / 2, 0]} castShadow>
          <boxGeometry args={[0.15, apronH, TABLE_D - legInset * 2]} />
          <meshStandardMaterial {...frame} />
        </mesh>
      ))}

      {/* Legs */}
      {[
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ].map(([sx, sz]) => (
        <mesh
          key={`${sx}${sz}`}
          position={[sx * (TABLE_W / 2 - legInset), -TABLE_TOP_T - legH / 2, sz * (TABLE_D / 2 - legInset)]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[legSize, legH, legSize]} />
          <meshStandardMaterial {...frame} />
        </mesh>
      ))}

      {/* Floor */}
      <mesh position={[0, -TABLE_HEIGHT, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color="#cdc9c3" roughness={0.95} metalness={0} />
      </mesh>
    </group>
  );
};
