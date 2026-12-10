import React, { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Grid, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useOptics, type CameraPreset } from '../../store/OpticsContext';

const PRESET_POSITIONS: Record<CameraPreset, [number, number, number]> = {
  iso: [7.5, 5.8, 12.2],
  front: [0, 0.35, 16],
  top: [0, 16, 0.01],
};

const CameraRig: React.FC = () => {
  const { cameraPreset, cameraTriggerId } = useOptics();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const animatingRef = useRef(false);
  const targetPosRef = useRef(new THREE.Vector3(...PRESET_POSITIONS.iso));
  const targetLookRef = useRef(new THREE.Vector3(0, 0.25, 0));
  const targetZoomRef = useRef(54);

  useEffect(() => {
    const baseZoom = Math.max(30, Math.min(72, Math.min(size.width / 19.5, size.height / 11.5)));
    targetZoomRef.current = baseZoom;
    targetPosRef.current.set(...PRESET_POSITIONS[cameraPreset]);
    targetLookRef.current.set(0, 0.25, 0);
    animatingRef.current = true;
  }, [cameraPreset, cameraTriggerId, size.width, size.height]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 7.5);
    camera.position.lerp(targetPosRef.current, t);
    controlsRef.current.target.lerp(targetLookRef.current, t);
    if (camera instanceof THREE.OrthographicCamera) {
      camera.zoom = THREE.MathUtils.lerp(camera.zoom, targetZoomRef.current, t);
      camera.updateProjectionMatrix();
    }
    controlsRef.current.update();
    if (
      camera.position.distanceTo(targetPosRef.current) < 0.04 &&
      controlsRef.current.target.distanceTo(targetLookRef.current) < 0.02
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
      minZoom={22}
      maxZoom={140}
      maxPolarAngle={Math.PI * 0.495}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};

interface SceneViewportProps {
  children: React.ReactNode;
}

export const SceneViewport: React.FC<SceneViewportProps> = ({ children }) => {
  return (
    <div className="fixed inset-0 w-screen h-screen bg-[#F4F7FB]">
      <Canvas
        shadows
        dpr={[1, 2]}
        orthographic
        camera={{
          position: PRESET_POSITIONS.iso,
          zoom: 54,
          near: -120,
          far: 240,
        }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
      >
        <color attach="background" args={['#F4F7FB']} />

        {/* Clean bright laboratory studio lighting */}
        <ambientLight intensity={0.85} />
        <hemisphereLight args={['#ffffff', '#cbd5e1', 0.65]} />
        <directionalLight
          position={[8, 14, 10]}
          intensity={1.35}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
        />
        <directionalLight position={[-10, 6, -6]} intensity={0.45} color="#e0f2fe" />

        {/* Procedural studio environment for realistic mirror, glass, and metal reflections */}
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 8, 2]} scale={[16, 8, 1]} rotation={[Math.PI / 2, 0, 0]} />
          <Lightformer form="rect" intensity={1.4} color="#e0f2fe" position={[-8, 3, 6]} scale={[8, 6, 1]} rotation={[0, Math.PI / 3, 0]} />
          <Lightformer form="rect" intensity={1.2} color="#fef3c7" position={[8, 4, -5]} scale={[8, 6, 1]} rotation={[0, -Math.PI / 3, 0]} />
          <Lightformer form="rect" intensity={0.8} color="#f1f5f9" position={[0, -4, 0]} scale={[20, 20, 1]} rotation={[-Math.PI / 2, 0, 0]} />
        </Environment>

        <CameraRig />

        {/* Subtle optical lab bench floor grid */}
        <Grid
          position={[0, -2.05, 0]}
          args={[32, 24]}
          cellSize={1}
          cellThickness={0.5}
          cellColor="#cbd5e1"
          sectionSize={5}
          sectionThickness={1}
          sectionColor="#94a3b8"
          fadeDistance={36}
          fadeStrength={1}
        />
        <ContactShadows
          position={[0, -2.04, 0]}
          opacity={0.22}
          scale={24}
          blur={2.2}
          far={6}
        />

        <Suspense fallback={null}>{children}</Suspense>
      </Canvas>
    </div>
  );
};
