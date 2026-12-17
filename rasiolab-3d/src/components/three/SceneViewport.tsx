import React, { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useRatio } from '../../store/RatioContext';
import type { CameraPreset } from '../../types/ratio';
import { LabTable, TABLE_SCALE } from './LabTable';
import { HighQualityContext } from './quality';
import { preloadPbrSets } from './pbr/pbrSets';
import { preloadModels } from './TripoModel';

preloadPbrSets();
preloadModels();

const PRESET_DIRECTIONS: Record<CameraPreset, [number, number, number]> = {
  iso: [6.5, 5.4, 10.5],
  front: [0, 1.2, 13.5],
  top: [0, 14, 0.05],
};

const CAMERA_FOV = 32;
const FIT_WIDTH = 15;
const FIT_HEIGHT = 8.8;
const LOOK_AT = new THREE.Vector3(0, 0.4, 0);
/** neutral desk-grey backdrop (the HUD's white paper sits on it) */
const BACKGROUND = '#dad7d2';

function fitDistance(aspect: number) {
  const halfV = THREE.MathUtils.degToRad(CAMERA_FOV / 2);
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  return Math.max(FIT_HEIGHT / 2 / Math.tan(halfV), FIT_WIDTH / 2 / Math.tan(halfH)) * 1.08;
}

function presetPosition(preset: CameraPreset, aspect: number) {
  return new THREE.Vector3(...PRESET_DIRECTIONS[preset]).normalize().multiplyScalar(fitDistance(aspect)).add(LOOK_AT);
}

const CameraRig: React.FC = () => {
  const { cameraPreset, cameraTriggerId } = useRatio();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const animatingRef = useRef(false);
  const targetPosRef = useRef(presetPosition('iso', size.width / Math.max(1, size.height)));

  useEffect(() => {
    targetPosRef.current = presetPosition(cameraPreset, size.width / Math.max(1, size.height));
    animatingRef.current = true;
  }, [cameraPreset, cameraTriggerId, size.width, size.height]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 6);
    camera.position.lerp(targetPosRef.current, t);
    controlsRef.current.target.lerp(LOOK_AT, t);
    controlsRef.current.update();
    if (camera.position.distanceTo(targetPosRef.current) < 0.04 && controlsRef.current.target.distanceTo(LOOK_AT) < 0.02) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={6}
      maxDistance={38}
      minPolarAngle={Math.PI * 0.11}
      maxPolarAngle={Math.PI * 0.44}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};

/**
 * OptikaLab's studio HDR environment built from emissive softboxes: what glass,
 * coins and lacquer reflect, plus soft image-based fill light.
 */
const StudioEnvironment: React.FC = () => (
  <Environment resolution={512} frames={1} environmentIntensity={1}>
    {/* Dim room so glass and polished metal get contrasty light/dark edges */}
    <mesh scale={60}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshBasicMaterial color="#3d3b38" side={THREE.BackSide} />
    </mesh>
    {/* Large overhead softbox, set back and tilted so the Atas view doesn't see its mirror image */}
    <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 9, -9]} rotation={[Math.PI / 2 + 0.6, 0, 0]} scale={[20, 7, 1]} />
    {/* Tall strip softboxes left (cool) and right (warm) */}
    <Lightformer form="rect" intensity={8} color="#eef6ff" position={[-10, 3, 5]} rotation={[0, Math.PI / 2.6, 0]} scale={[1.6, 12, 1]} />
    <Lightformer form="rect" intensity={6} color="#fff2e0" position={[10, 3, -4]} rotation={[0, -Math.PI / 1.6, 0]} scale={[1.6, 12, 1]} />
    {/* Back strips give glass its outline from the default iso view */}
    <Lightformer form="rect" intensity={5} color="#ffffff" position={[-4, 4, -12]} scale={[3, 8, 1]} />
    <Lightformer form="rect" intensity={5} color="#ffffff" position={[6, 4, -12]} scale={[3, 8, 1]} />
    {/* Soft front fill */}
    <Lightformer form="rect" intensity={1.6} color="#ffffff" position={[0, 3, 15]} scale={[18, 5, 1]} />
    {/* Floor bounce */}
    <Lightformer form="rect" intensity={0.8} color="#d5dbe2" position={[0, -8, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[40, 40, 1]} />
  </Environment>
);

/**
 * Fog that starts just beyond the table, measured from the current camera, so only
 * the far edges of the table and the floor fade out whatever the view or zoom.
 */
const DistanceFog: React.FC = () => {
  const fogRef = useRef<THREE.Fog>(null);
  useFrame(({ camera }) => {
    const fog = fogRef.current;
    if (!fog) return;
    const d = camera.position.distanceTo(LOOK_AT);
    fog.near = d + 12 * TABLE_SCALE;
    fog.far = d + 45 * TABLE_SCALE;
  });
  return <fog ref={fogRef} attach="fog" args={[BACKGROUND, 32, 56]} />;
};

/** Key light: the only shadow caster, OptikaLab's direction and softness at this scale. */
const KeyLight: React.FC<{ high: boolean }> = ({ high }) => {
  const s = TABLE_SCALE;
  return (
    <directionalLight
      position={[6 * s, 14 * s, 9 * s]}
      intensity={2.6}
      color="#fffaf2"
      castShadow
      shadow-mapSize-width={high ? 2048 : 1024}
      shadow-mapSize-height={high ? 2048 : 1024}
      shadow-camera-left={-16 * s}
      shadow-camera-right={16 * s}
      shadow-camera-top={14 * s}
      shadow-camera-bottom={-14 * s}
      shadow-camera-near={0.5}
      shadow-camera-far={45}
      shadow-bias={-0.0004}
      shadow-normalBias={0.02}
      shadow-radius={6}
    />
  );
};

export const SceneViewport: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { qualityTier } = useRatio();
  // Drops resolution, AO, refraction and shadow resolution on devices that can't hold the frame rate.
  const [declined, setDeclined] = useState(false);
  useEffect(() => setDeclined(false), [qualityTier]);
  const high = qualityTier === 'high' && !declined;

  return (
    <Canvas
      shadows="soft"
      flat
      dpr={high ? [1, 2] : 1}
      camera={{ position: presetPosition('iso', 16 / 9), fov: CAMERA_FOV, near: 0.3, far: 160 }}
      gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      style={{ background: BACKGROUND }}
    >
      <PerformanceMonitor onDecline={() => setDeclined(true)} flipflops={2} />
      <color attach="background" args={[BACKGROUND]} />
      <DistanceFog />

      <StudioEnvironment />
      <ambientLight intensity={0.08} />
      <KeyLight high={high} />

      <CameraRig />
      <Suspense fallback={null}>
        <LabTable />
      </Suspense>

      <HighQualityContext.Provider value={high}>
        <Suspense fallback={null}>{children}</Suspense>
      </HighQualityContext.Provider>

      <EffectComposer multisampling={0} enableNormalPass={false}>
        {high ? <N8AO aoRadius={0.7} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes /> : <></>}
        {/* Only HDR values (specular glints on glass and coins) exceed the threshold */}
        <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.6} radius={0.65} />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <Vignette offset={0.32} darkness={0.36} />
        <SMAA />
      </EffectComposer>
    </Canvas>
  );
};
