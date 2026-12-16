import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, PerformanceMonitor, useTexture } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useOptics, type CameraPreset } from '../../store/OpticsContext';
import { TABLE_TOP_BY_MODULE } from './tableLayout';

/** View directions (normalised later); distance is fitted to the viewport. */
const PRESET_DIRECTIONS: Record<CameraPreset, [number, number, number]> = {
  iso: [7.5, 5.8, 12.2],
  front: [0, 0.35, 16],
  top: [0, 16, 0.01],
};

const CAMERA_FOV = 30;
/** Scene region (in units) that must stay in frame: the optical bench is ~19.5 × 11.5. */
const FIT_WIDTH = 19.5;
const FIT_HEIGHT = 11.5;
const LOOK_AT = new THREE.Vector3(0, 0.25, 0);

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
  const { cameraPreset, cameraTriggerId } = useOptics();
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
      minDistance={8}
      maxDistance={80}
      maxPolarAngle={Math.PI * 0.485}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};

/**
 * Studio HDR environment built from emissive softboxes. It is what glass,
 * mirrors and metal reflect, and provides soft image-based fill light.
 */
const StudioEnvironment: React.FC = () => (
  <Environment resolution={512} frames={1} environmentIntensity={1}>
    {/* Dim room so glass and polished metal get contrasty light/dark edges */}
    <mesh scale={60}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshBasicMaterial color="#3d3b38" side={THREE.BackSide} />
    </mesh>
    {/* Large overhead softbox, set back and tilted towards the bench so a camera looking
        straight down (Atas view) doesn't see its mirror reflection in the steel table */}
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

/** Table dimensions in scene units (1 unit = 5 cm): a 130 × 60 cm lab table, 75 cm tall. */
const TABLE_W = 26;
const TABLE_D = 12;
const TABLE_TOP_T = 0.4;
const TABLE_HEIGHT = 15;

/**
 * Lab table: matte oak top with dark edge banding on a powder-coated steel frame,
 * standing on a matte floor. Deliberately rough and non-metallic so it doesn't mirror
 * the studio lights.
 */
const LabTable: React.FC = () => {
  const { activeModule } = useOptics();
  const topY = TABLE_TOP_BY_MODULE[activeModule];
  const woodSrc = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);

  // Own copy: the same cached texture is used elsewhere with different tiling.
  const wood = useMemo(() => {
    const t = woodSrc.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1.4);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [woodSrc]);
  useEffect(() => () => wood.dispose(), [wood]);

  const legInset = 0.9;
  const legSize = 0.6;
  const legH = TABLE_HEIGHT - TABLE_TOP_T;
  const floorY = topY - TABLE_HEIGHT;
  const apronH = 1.1;
  const frame = { color: '#3b3f45', roughness: 0.6, metalness: 0.35 } as const;

  return (
    <group>
      {/* Tabletop: oak on top, edge banding on the sides */}
      <mesh position={[0, topY - TABLE_TOP_T / 2, 0]} castShadow receiveShadow>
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
        <mesh
          key={`apron-z${side}`}
          position={[0, topY - TABLE_TOP_T - apronH / 2, side * (TABLE_D / 2 - legInset)]}
          castShadow
        >
          <boxGeometry args={[TABLE_W - legInset * 2, apronH, 0.15]} />
          <meshStandardMaterial {...frame} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh
          key={`apron-x${side}`}
          position={[side * (TABLE_W / 2 - legInset), topY - TABLE_TOP_T - apronH / 2, 0]}
          castShadow
        >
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
          position={[sx * (TABLE_W / 2 - legInset), topY - TABLE_TOP_T - legH / 2, sz * (TABLE_D / 2 - legInset)]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[legSize, legH, legSize]} />
          <meshStandardMaterial {...frame} />
        </mesh>
      ))}

      {/* Floor */}
      <mesh position={[0, floorY, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color="#cdc9c3" roughness={0.95} metalness={0} />
      </mesh>
    </group>
  );
};

/**
 * Fog that starts just beyond the scene, measured from the current camera, so only the far
 * edges of the table fade out whatever the view (iso, front, top) or zoom level.
 */
const DistanceFog: React.FC = () => {
  const fogRef = useRef<THREE.Fog>(null);
  useFrame(({ camera }) => {
    const fog = fogRef.current;
    if (!fog) return;
    const d = camera.position.distanceTo(LOOK_AT);
    fog.near = d + 12;
    fog.far = d + 45;
  });
  return <fog ref={fogRef} attach="fog" args={[BACKGROUND, 45, 80]} />;
};

type Quality = 'high' | 'low';

interface SceneViewportProps {
  children: React.ReactNode;
}

export const SceneViewport: React.FC<SceneViewportProps> = ({ children }) => {
  // Drops resolution, AO and shadow resolution on devices that can't hold the frame rate.
  const [quality, setQuality] = useState<Quality>('high');
  const high = quality === 'high';

  return (
    <div className="fixed inset-0 w-screen h-screen" style={{ background: BACKGROUND }}>
      <Canvas
        shadows="soft"
        flat
        dpr={high ? [1, 2] : 1}
        camera={{ position: presetPosition('iso', 16 / 9), fov: CAMERA_FOV, near: 0.5, far: 200 }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
      >
        <PerformanceMonitor onDecline={() => setQuality('low')} flipflops={2} />
        <color attach="background" args={[BACKGROUND]} />
        <DistanceFog />

        <StudioEnvironment />
        <ambientLight intensity={0.08} />
        {/* Key light: the only shadow caster, soft PCF shadows on the breadboard */}
        <directionalLight
          position={[6, 14, 9]}
          intensity={2.6}
          color="#fffaf2"
          castShadow
          shadow-mapSize-width={high ? 2048 : 1024}
          shadow-mapSize-height={high ? 2048 : 1024}
          shadow-camera-left={-16}
          shadow-camera-right={16}
          shadow-camera-top={14}
          shadow-camera-bottom={-14}
          shadow-camera-near={1}
          shadow-camera-far={60}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          shadow-radius={6}
        />

        <CameraRig />
        <Suspense fallback={null}>
          <LabTable />
        </Suspense>

        <Suspense fallback={null}>{children}</Suspense>

        <EffectComposer multisampling={0} enableNormalPass={false}>
          {high ? <N8AO aoRadius={0.9} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes /> : <></>}
          {/* Only HDR values (laser cores, flames, specular glints) exceed the threshold */}
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.85} radius={0.7} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.32} darkness={0.38} />
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  );
};
