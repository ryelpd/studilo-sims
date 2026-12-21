import React, { useMemo } from 'react';
import * as THREE from 'three';
import { BOARD, boardBottomX, boardHeight, boardSlopeLen } from '../../../math/banding';
import { Wood } from './rig';

/* ============================================================================
 * The tilted wooden board (Papan Miring): a plank whose lower end is cut
 * flush with the table, a low rail on both long edges, a stop block at the
 * top, two legs and a brace underneath, and start spots for three lanes.
 * ========================================================================== */

const T = 0.08; // plank thickness

export const Board: React.FC<{ deg: number; free: boolean[] }> = ({ deg, free }) => {
  const th = (deg * Math.PI) / 180;
  const H = boardHeight(deg);
  const L = boardSlopeLen(deg);
  const xB = boardBottomX();
  const W = BOARD.width;

  const plank = useMemo(() => {
    const s = new THREE.Shape();
    const ux = BOARD.xTop + T * Math.sin(th);
    const uy = H - T * Math.cos(th);
    const xU = ux + uy / Math.tan(th);
    s.moveTo(BOARD.xTop, H);
    s.lineTo(xB, 0);
    s.lineTo(xU, 0);
    s.lineTo(ux, uy);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false });
    g.translate(0, 0, -W / 2);
    // UVs: map world x / z to the grain so it runs down the slope
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - BOARD.xTop) / 4.6 + pos.getY(i) * 0.05, pos.getZ(i) / 3 + 0.5);
    uv.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, [th, H, xB, W]);

  const side = useMemo(() => {
    const ux = BOARD.xTop + T * Math.sin(th);
    const uy = H - T * Math.cos(th);
    const xU = ux + uy / Math.tan(th);
    const sh = new THREE.Shape();
    sh.moveTo(BOARD.xTop + 0.01, 0);
    sh.lineTo(BOARD.xTop + 0.01, Math.max(0.01, uy - 0.003));
    sh.lineTo(xU - 0.02, 0);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false });
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - BOARD.xTop) / 4.6, pos.getY(i) / 2 + pos.getZ(i));
    g.computeVertexNormals();
    return g;
  }, [th, H]);
  // underside height at x
  const under = (x: number) => H - T / Math.cos(th) - (x - BOARD.xTop) * Math.tan(th);
  const legH = Math.max(0.05, under(BOARD.xTop + 0.09));
  const mid = { x: (BOARD.xTop + xB) / 2, y: H / 2 };
  const rail = (zSide: number) => (
    <mesh position={[mid.x + Math.sin(th) * 0.07, mid.y + Math.cos(th) * 0.07, zSide]} rotation={[0, 0, -th]} castShadow receiveShadow>
      <boxGeometry args={[L - 0.04, 0.14, 0.07]} />
      <Wood repeat={[3, 0.2]} tint="#c99a68" />
    </mesh>
  );
  const spot = (z: number, i: number) => {
    if (!free[i]) return null;
    const c = BOARD.start;
    const x = BOARD.xTop + Math.cos(th) * c + Math.sin(th) * 0.004;
    const y = H - Math.sin(th) * c + Math.cos(th) * 0.004;
    return (
      <group key={i} position={[x, y, z]} rotation={[0, 0, -th]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.36, 0.43, 48]} />
          <meshBasicMaterial color={free[i] ? '#db2777' : '#ffffff'} transparent opacity={free[i] ? 0.75 : 0.35} />
        </mesh>
      </group>
    );
  };
  return (
    <group>
      <mesh geometry={plank} castShadow receiveShadow>
        <Wood repeat={[1, 1]} tint="#f5e6d3" />
      </mesh>
      {rail(-W / 2 - 0.035)}
      {rail(W / 2 + 0.035)}
      {/* stop block at the top */}
      <mesh position={[BOARD.xTop - 0.05, H + 0.06, 0]} rotation={[0, 0, -th]} castShadow>
        <boxGeometry args={[0.12, 0.24, W + 0.14]} />
        <Wood repeat={[0.3, 1.5]} tint="#c99a68" />
      </mesh>
      {/* triangular side boards under the plank */}
      {[-W / 2 + 0.04, W / 2 - 0.1].map((z) => (
        <mesh key={z} geometry={side} position={[0, 0, z]} castShadow receiveShadow>
          <Wood repeat={[1, 1]} tint="#e2c39c" />
        </mesh>
      ))}
      {/* back board at the high end */}
      <mesh position={[BOARD.xTop + 0.05, legH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.08, legH, W - 0.1]} />
        <Wood repeat={[0.2, 2]} tint="#d6b083" />
      </mesh>
      {BOARD.lanes.map((z, i) => spot(z, i))}
    </group>
  );
};
