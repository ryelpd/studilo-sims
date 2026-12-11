import React, { createContext, useContext, useRef } from 'react';
import * as THREE from 'three';
import { TABLE_TOP_Y } from './SceneViewport';

/**
 * Space in which scene code is written. Inside a ScaledFrame the apparatus is enlarged around a pivot on
 * the table, but drags still report coordinates in the original (unscaled) scene space.
 */
export const FrameContext = createContext<React.RefObject<THREE.Object3D | null> | null>(null);

export const ScaledFrame: React.FC<{ scale: number; pivotX?: number; children: React.ReactNode }> = ({ scale, pivotX = 0, children }) => {
  const inner = useRef<THREE.Group>(null);
  return (
    <group position={[pivotX, TABLE_TOP_Y, 0]} scale={scale}>
      <group ref={inner} position={[-pivotX, -TABLE_TOP_Y, 0]}>
        <FrameContext.Provider value={inner}>{children}</FrameContext.Provider>
      </group>
    </group>
  );
};

/** Converts a world-space point into the current scene frame (identity outside a ScaledFrame). */
export function useToFrame() {
  const frame = useContext(FrameContext);
  return (p: THREE.Vector3) => (frame?.current ? frame.current.worldToLocal(p.clone()) : p.clone());
}
