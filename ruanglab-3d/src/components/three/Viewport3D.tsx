import React, { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CameraPreset, useRuang } from '../../store/RuangContext';

const PRESET_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  iso: [7.2, 6.2, 9.4],
  front: [0, 2.2, 13.5],
  top: [0, 14.2, 0.05],
  side: [13.5, 2.2, 0],
};

const LOOK_AT = new THREE.Vector3(0, 1.15, 0);
/** neutral desk-grey backdrop (the HUD's white paper sits on it) */
const BACKGROUND = '#dad7d2';

const CameraRig: React.FC = () => {
  const { cameraPreset, cameraNonce } = useRuang();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const animatingRef = useRef(false);
  const targetPosRef = useRef(new THREE.Vector3(...PRESET_POSITIONS.iso));

  useEffect(() => {
    targetPosRef.current.set(...PRESET_POSITIONS[cameraPreset]);
    animatingRef.current = true;
  }, [cameraPreset, cameraNonce]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 6.5);
    camera.position.lerp(targetPosRef.current, t);
    controlsRef.current.target.lerp(LOOK_AT, t);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(targetPosRef.current) < 0.04 &&
      controlsRef.current.target.distanceTo(LOOK_AT) < 0.02
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={4.5}
      maxDistance={38}
      maxPolarAngle={Math.PI * 0.49}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};

/**
 * Fullscreen Lightweight Clean Geometric 3D Viewport (60 FPS Chromebooks & Smartboards).
 * No heavy shadow maps, postprocessing, or PBR texture overhead.
 */
export const Viewport3D: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { showGrid } = useRuang();

  return (
    <div className="fixed inset-0 h-screen w-screen" style={{ background: BACKGROUND }}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: PRESET_POSITIONS.iso, fov: 32, near: 0.2, far: 160 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={[BACKGROUND]} />
        <ambientLight intensity={0.8} />
        <directionalLight position={[6, 10, 8]} intensity={0.65} color="#ffffff" />
        <hemisphereLight args={['#ffffff', '#cbd5e1', 0.35]} />

        {/* Subtle geometric stage floor disc resting at y = 0 */}
        <mesh position={[0, -0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[9.5, 64]} />
          <meshBasicMaterial color="#eef2f7" />
        </mesh>

        {showGrid && (
          <Grid
            position={[0, 0.002, 0]}
            args={[40, 40]}
            cellSize={0.64}
            cellThickness={0.7}
            cellColor="#d2d6dc"
            sectionSize={3.2}
            sectionThickness={1.2}
            sectionColor="#a9b1bb"
            fadeDistance={36}
            fadeStrength={1.2}
            infiniteGrid
          />
        )}

        <CameraRig />
        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
      {/* paper grain over the 3D view, under the HUD */}
      <div className="paper-overlay" />
    </div>
  );
};
