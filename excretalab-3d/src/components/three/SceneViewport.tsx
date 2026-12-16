import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CameraPreset, useExcreta } from '../../store/ExcretaContext';

const PRESET_DIRECTIONS: Record<CameraPreset, [number, number, number]> = {
  iso: [3.2, 2.2, 9.8],
  front: [0, 0.2, 10.6],
  top: [0, 8.6, 5.2],
};

const CAMERA_FOV = 32;
const LOOK_AT = new THREE.Vector3(0.95, 0.58, 0);
/** neutral desk-grey backdrop (the HUD's white paper sits on it) */
const BACKGROUND = '#dad7d2';

function presetPosition(preset: CameraPreset) {
  return new THREE.Vector3(...PRESET_DIRECTIONS[preset]).normalize().multiplyScalar(13.6).add(LOOK_AT);
}

const CameraRig: React.FC = () => {
  const { cameraPreset, cameraNonce } = useExcreta();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const animatingRef = useRef(false);
  const targetPosRef = useRef(presetPosition('iso'));

  useEffect(() => {
    targetPosRef.current = presetPosition(cameraPreset);
    animatingRef.current = true;
  }, [cameraPreset, cameraNonce]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 6);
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
      minDistance={5.5}
      maxDistance={26}
      maxPolarAngle={Math.PI * 0.62}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};

const MedicalStudioEnvironment: React.FC = () => (
  <Environment resolution={512} frames={1} environmentIntensity={0.95}>
    <mesh scale={50}>
      <sphereGeometry args={[1, 24, 12]} />
      <meshBasicMaterial color="#d8e3ee" side={THREE.BackSide} />
    </mesh>
    <Lightformer form="rect" intensity={3.5} color="#ffffff" position={[0, 10, 4]} rotation={[Math.PI / 2, 0, 0]} scale={[18, 10, 1]} />
    <Lightformer form="rect" intensity={4.5} color="#f0f9ff" position={[-9, 3, 6]} rotation={[0, Math.PI / 3, 0]} scale={[3, 10, 1]} />
    <Lightformer form="rect" intensity={3.8} color="#fff7ed" position={[9, 3, 4]} rotation={[0, -Math.PI / 3, 0]} scale={[3, 10, 1]} />
    <Lightformer form="rect" intensity={1.8} color="#e2e8f0" position={[0, -6, 2]} rotation={[-Math.PI / 2, 0, 0]} scale={[25, 25, 1]} />
  </Environment>
);

export const SceneViewport: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [quality, setQuality] = useState<'high' | 'low'>('high');
  const high = quality === 'high';

  return (
    <div className="fixed inset-0 h-screen w-screen" style={{ background: BACKGROUND }}>
      <Canvas
        shadows="soft"
        flat
        dpr={high ? [1, 2] : 1}
        camera={{ position: presetPosition('iso'), fov: CAMERA_FOV, near: 0.4, far: 120 }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      >
        <PerformanceMonitor onDecline={() => setQuality('low')} flipflops={2} />
        <color attach="background" args={[BACKGROUND]} />
        <fog attach="fog" args={[BACKGROUND, 22, 48]} />

        <MedicalStudioEnvironment />
        <ambientLight intensity={0.45} />
        <directionalLight position={[5, 9, 8]} intensity={1.65} color="#fffaf4" castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-6, 4, -5]} intensity={0.65} color="#e0f2fe" />

        {/* Subtle clean medical scanner floor grid (zero WebGL extension warning) */}
        <gridHelper position={[0, -2.55, 0]} args={[28, 36, '#94a3b8', '#cbd5e1']} />

        <CameraRig />
        <Suspense fallback={null}>{children}</Suspense>

        <EffectComposer multisampling={0} enableNormalPass={false}>
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.25} intensity={0.75} radius={0.6} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <SMAA />
        </EffectComposer>
      </Canvas>
      {/* paper grain over the 3D view, under the HUD */}
      <div className="paper-overlay" />
    </div>
  );
};
