import React, { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { createStore } from '../../store/createStore';
import { getUi, setUi, useUi } from '../../store/uiStore';
import { LabelProjector } from './Label3D';

/* ============================================================================
 * Fullscreen R3F viewport shared by all modules: bright studio environment,
 * soft key light with shadows, light ground (scenes add a LabBench), orbit camera that flies to the
 * framing each scene declares with <SceneCamera>, AO + tone mapping.
 * The projection centre is shifted left while the 330 px inspector is open so
 * the subject never hides behind it.
 * ========================================================================== */

export /** neutral desk-grey backdrop (the HUD's white paper sits on it) */
const BACKGROUND = '#dad7d2';
export const GROUND_Y = 0;

export interface CameraGoal {
  target: [number, number, number];
  /** direction from target to camera (normalised internally) */
  dir: [number, number, number];
  /** world extent that must fit on screen */
  fit: [number, number];
  minDistance?: number;
  maxDistance?: number;
  /** max polar angle; default just above the ground */
  maxPolar?: number;
}

const DEFAULT_GOAL: CameraGoal = { target: [0, 1.5, 0], dir: [0.55, 0.42, 1], fit: [12, 7] };
const cameraStore = createStore<{ goal: CameraGoal; nonce: number }>({ goal: DEFAULT_GOAL, nonce: 0 });

/** Declare the framing for the current scene; re-flies when values change. */
export const SceneCamera: React.FC<CameraGoal> = (goal) => {
  const key = JSON.stringify(goal);
  useEffect(() => {
    cameraStore.set((s) => ({ goal: JSON.parse(key) as CameraGoal, nonce: s.nonce + 1 }));
  }, [key]);
  return null;
};

/** Imperatively fly the camera (e.g. a "zoom to horizon" button). */
export function flyCamera(goal: CameraGoal) {
  cameraStore.set((s) => ({ goal, nonce: s.nonce + 1 }));
}

const FOV = 32;

function fitDistance(fit: [number, number], aspect: number) {
  const halfV = THREE.MathUtils.degToRad(FOV / 2);
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  return Math.max(fit[1] / 2 / Math.tan(halfV), fit[0] / 2 / Math.tan(halfH)) * 1.06;
}

const CameraRig: React.FC = () => {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const goal = cameraStore.use((s) => s.goal);
  const nonce = cameraStore.use((s) => s.nonce);
  const uiNonce = useUi((s) => s.cameraNonce);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const showHud = useUi((s) => s.showHud);
  const dragging = useUi((s) => s.dragging);
  const anim = useRef(true);
  const shift = inspectorOpen && showHud && size.width > 900 ? 170 : 0;
  // usable aspect excludes the inspector strip
  const usableW = size.width - shift * 2;
  const dest = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3() });

  useEffect(() => {
    const d = new THREE.Vector3(...goal.dir).normalize();
    const dist = fitDistance(goal.fit, usableW / Math.max(1, size.height));
    dest.current.target.set(...goal.target);
    dest.current.pos.copy(d.multiplyScalar(dist)).add(dest.current.target);
    anim.current = true;
  }, [goal, nonce, uiNonce, usableW, size.height]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (shift) cam.setViewOffset(size.width, size.height, shift, 0, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }, [camera, shift, size.width, size.height]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!anim.current || !c) return;
    const k = 1 - Math.exp(-dt * 4.5);
    camera.position.lerp(dest.current.pos, k);
    c.target.lerp(dest.current.target, k);
    c.update();
    if (camera.position.distanceTo(dest.current.pos) < 0.02 && c.target.distanceTo(dest.current.target) < 0.01) anim.current = false;
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={goal.minDistance ?? 2}
      maxDistance={goal.maxDistance ?? 60}
      maxPolarAngle={goal.maxPolar ?? Math.PI * 0.49}
      enabled={!dragging}
      onStart={() => {
        anim.current = false;
      }}
    />
  );
};

const Studio: React.FC = () => (
  <Environment resolution={256} frames={1} environmentIntensity={0.9}>
    <mesh scale={60}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshBasicMaterial color="#59616b" side={THREE.BackSide} />
    </mesh>
    <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 10, -8]} rotation={[Math.PI / 2 + 0.6, 0, 0]} scale={[22, 8, 1]} />
    <Lightformer form="rect" intensity={6} color="#eef6ff" position={[-11, 4, 5]} rotation={[0, Math.PI / 2.6, 0]} scale={[2, 12, 1]} />
    <Lightformer form="rect" intensity={5} color="#fff1dc" position={[11, 4, -3]} rotation={[0, -Math.PI / 1.6, 0]} scale={[2, 12, 1]} />
    <Lightformer form="rect" intensity={1.8} color="#ffffff" position={[0, 3, 16]} scale={[20, 6, 1]} />
    <Lightformer form="rect" intensity={1} color="#dfe5ea" position={[0, -8, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[40, 40, 1]} />
  </Environment>
);

const Ground: React.FC = () => (
  <group>
    <mesh position={[0, GROUND_Y - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[80, 64]} />
      <meshStandardMaterial color="#e3e8ed" roughness={0.95} metalness={0} />
    </mesh>
  </group>
);

const Fog: React.FC = () => {
  const ref = useRef<THREE.Fog>(null);
  useFrame(({ camera, controls }) => {
    const t = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    const d = t ? camera.position.distanceTo(t) : 20;
    if (ref.current) {
      ref.current.near = d + 8;
      ref.current.far = d + 40;
    }
  });
  return <fog ref={ref} attach="fog" args={[BACKGROUND, 30, 70]} />;
};

export const Viewport: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const high = useUi((s) => s.quality) === 'high';
  return (
    <div data-viewport className="fixed inset-0 h-screen w-screen" style={{ background: BACKGROUND }}>
      <Canvas
        shadows="soft"
        flat
        dpr={high ? [1, 2] : 1}
        camera={{ position: [6, 5, 12], fov: FOV, near: 0.1, far: 200 }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: true }}
      >
        {/* PRD §5: drop to Balanced below ~45 fps (no AO / glass refraction, 1 500 filings) */}
        <PerformanceMonitor
          bounds={() => [45, 58]}
          flipflops={2}
          onDecline={() => {
            if (getUi().quality === 'high') setUi({ quality: 'balanced', autoBalanced: true });
          }}
        />
        <color attach="background" args={[BACKGROUND]} />
        <Fog />
        <Studio />
        <ambientLight intensity={0.12} />
        <hemisphereLight args={['#ffffff', '#c8b89a', 0.25]} />
        <directionalLight
          position={[7, 13, 9]}
          intensity={2.5}
          color="#fff8ee"
          castShadow
          shadow-mapSize-width={high ? 2048 : 1024}
          shadow-mapSize-height={high ? 2048 : 1024}
          shadow-camera-left={-14}
          shadow-camera-right={14}
          shadow-camera-top={14}
          shadow-camera-bottom={-10}
          shadow-camera-near={1}
          shadow-camera-far={50}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          shadow-radius={6}
        />
        <CameraRig />
        <LabelProjector />
        <Ground />
        <Suspense fallback={null}>{children}</Suspense>
        <EffectComposer multisampling={0} enableNormalPass={false}>
          {high ? <N8AO aoRadius={0.6} distanceFalloff={0.6} intensity={1.8} quality="medium" halfRes /> : <></>}
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.6} radius={0.6} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.35} darkness={0.3} />
          <SMAA />
        </EffectComposer>
      </Canvas>
      {/* paper grain over the 3D view, under the HUD */}
      <div className="paper-overlay" />
    </div>
  );
};
