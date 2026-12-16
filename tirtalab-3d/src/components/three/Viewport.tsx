import React, { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { createStore } from '../../store/createStore';
import { CameraPresetId, setUi, useUi } from '../../store/uiStore';
import { useCycle } from '../../store/cycleStore';
import { dropletPosition } from '../../science/hydrology';
import { LabelProjector } from './Label3D';

export const BACKGROUND = '#dad7d2';
export const GROUND_Y = 0;

export interface CameraGoal {
  target: [number, number, number];
  dir: [number, number, number];
  fit: [number, number];
  minDistance?: number;
  maxDistance?: number;
  maxPolar?: number;
}

const DEFAULT_GOAL: CameraGoal = { target: [0, 1.8, 0], dir: [0.48, 0.44, 1], fit: [12.5, 7.2] };
const cameraStore = createStore<{ goal: CameraGoal; nonce: number }>({ goal: DEFAULT_GOAL, nonce: 0 });

export const SceneCamera: React.FC<CameraGoal> = (goal) => {
  const key = JSON.stringify(goal);
  useEffect(() => {
    cameraStore.set((s) => ({ goal: JSON.parse(key) as CameraGoal, nonce: s.nonce + 1 }));
  }, [key]);
  return null;
};

const FOV = 32;

function fitDistance(fit: [number, number], aspect: number) {
  const halfV = THREE.MathUtils.degToRad(FOV / 2);
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  return Math.max(fit[1] / 2 / Math.tan(halfV), fit[0] / 2 / Math.tan(halfH)) * 1.08;
}

function applyPreset(base: CameraGoal, preset: CameraPresetId): CameraGoal {
  if (preset === 'front') return { ...base, dir: [0, 0.24, 1], fit: [base.fit[0], base.fit[1] * 0.96] };
  if (preset === 'top') return { ...base, dir: [0, 1, 0.14], fit: [base.fit[0] * 1.05, base.fit[1] * 1.1] };
  if (preset === 'aquifer') {
    return {
      target: [0, 0.75, 1.5],
      dir: [0.06, 0.08, 1],
      fit: [10.5, 4.4],
      minDistance: 4,
      maxDistance: 40,
      maxPolar: Math.PI * 0.49,
    };
  }
  return base;
}

const CameraRig: React.FC = () => {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const baseGoal = cameraStore.use((s) => s.goal);
  const nonce = cameraStore.use((s) => s.nonce);
  const cameraPreset = useUi((s) => s.cameraPreset);
  const uiNonce = useUi((s) => s.cameraNonce);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const showHud = useUi((s) => s.showHud);
  const activeModule = useUi((s) => s.activeModule);
  const trackDroplet = useCycle((s) => s.trackDroplet);

  const goal = applyPreset(baseGoal, cameraPreset);
  const anim = useRef(true);
  const shift = inspectorOpen && showHud && size.width > 900 ? 168 : 0;
  const usableW = size.width - shift * 2;
  const dest = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3() });

  useEffect(() => {
    const d = new THREE.Vector3(...goal.dir).normalize();
    const dist = fitDistance(goal.fit, usableW / Math.max(1, size.height));
    dest.current.target.set(...goal.target);
    dest.current.pos.copy(d.multiplyScalar(dist)).add(dest.current.target);
    anim.current = true;
  }, [goal.target[0], goal.target[1], goal.target[2], goal.dir[0], goal.dir[1], goal.dir[2], goal.fit[0], goal.fit[1], nonce, uiNonce, usableW, size.height]);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (shift) cam.setViewOffset(size.width, size.height, shift, 0, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }, [camera, shift, size.width, size.height]);

  const dropVec = useRef(new THREE.Vector3());
  const dropCam = useRef(new THREE.Vector3());

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    const k = 1 - Math.exp(-Math.min(0.05, dt) * 4.5);

    if (activeModule === 'siklus' && trackDroplet) {
      const phase = cyclePhaseSnapshot();
      const [dx, dy, dz] = dropletPosition(phase);
      dropVec.current.set(dx, dy, dz);
      dropCam.current.set(dx + 2.8, Math.max(1.4, dy + 1.85), dz + 5.8);
      camera.position.lerp(dropCam.current, k);
      c.target.lerp(dropVec.current, k);
      c.update();
      return;
    }

    if (!anim.current) return;
    camera.position.lerp(dest.current.pos, k);
    c.target.lerp(dest.current.target, k);
    c.update();
    if (camera.position.distanceTo(dest.current.pos) < 0.02 && c.target.distanceTo(dest.current.target) < 0.01) {
      anim.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={goal.minDistance ?? 3.2}
      maxDistance={goal.maxDistance ?? 48}
      maxPolarAngle={goal.maxPolar ?? Math.PI * 0.485}
      onStart={() => {
        anim.current = false;
      }}
    />
  );
};

// Direct snapshot helper to avoid hook coupling inside useFrame
import { cycleStore } from '../../store/cycleStore';
function cyclePhaseSnapshot() {
  return cycleStore.get().phase;
}

const DaylightStudio: React.FC = () => (
  <Environment resolution={256} frames={1} environmentIntensity={0.92}>
    <mesh scale={60}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshBasicMaterial color="#6d8196" side={THREE.BackSide} />
    </mesh>
    <Lightformer form="rect" intensity={4.2} color="#ffffff" position={[0, 10, -8]} rotation={[Math.PI / 2 + 0.6, 0, 0]} scale={[24, 8, 1]} />
    <Lightformer form="rect" intensity={5.5} color="#e6f4ff" position={[-12, 5, 5]} rotation={[0, Math.PI / 2.5, 0]} scale={[3, 12, 1]} />
    <Lightformer form="rect" intensity={4.8} color="#fff3dc" position={[12, 5, -3]} rotation={[0, -Math.PI / 1.6, 0]} scale={[3, 12, 1]} />
    <Lightformer form="rect" intensity={1.8} color="#ffffff" position={[0, 3, 16]} scale={[20, 6, 1]} />
    <Lightformer form="rect" intensity={1.1} color="#e3e8ed" position={[0, -8, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[40, 40, 1]} />
  </Environment>
);

const Ground: React.FC = () => (
  <mesh position={[0, GROUND_Y - 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <circleGeometry args={[80, 64]} />
    <meshStandardMaterial color="#e3e7ec" roughness={0.94} metalness={0} />
  </mesh>
);

const DynamicFog: React.FC = () => {
  const ref = useRef<THREE.Fog>(null);
  useFrame(({ camera, controls }) => {
    const t = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;
    const d = t ? camera.position.distanceTo(t) : 20;
    if (ref.current) {
      ref.current.near = d + 10;
      ref.current.far = d + 44;
    }
  });
  return <fog ref={ref} attach="fog" args={[BACKGROUND, 30, 72]} />;
};

export const Viewport: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const quality = useUi((s) => s.quality);
  const high = quality === 'high';

  return (
    <div data-viewport className="fixed inset-0 h-screen w-screen" style={{ background: BACKGROUND }}>
      <Canvas
        shadows="soft"
        flat
        dpr={high ? [1, 2] : 1}
        camera={{ position: [7, 6.5, 13.5], fov: FOV, near: 0.1, far: 200 }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: true }}
      >
        <PerformanceMonitor onDecline={() => setUi({ quality: 'balanced' })} flipflops={2} />
        <color attach="background" args={[BACKGROUND]} />
        <DynamicFog />
        <DaylightStudio />
        <ambientLight intensity={0.14} />
        <hemisphereLight args={['#f0f9ff', '#c9beab', 0.3]} />
        <directionalLight
          position={[8, 14, 9]}
          intensity={2.4}
          color="#fff9ef"
          castShadow
          shadow-mapSize-width={high ? 2048 : 1024}
          shadow-mapSize-height={high ? 2048 : 1024}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={12}
          shadow-camera-bottom={-10}
          shadow-camera-near={1}
          shadow-camera-far={48}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          shadow-radius={5}
        />
        <CameraRig />
        <LabelProjector />
        <Ground />
        <Suspense fallback={null}>{children}</Suspense>
        <EffectComposer multisampling={0} enableNormalPass={false}>
          {high ? <N8AO aoRadius={0.55} distanceFalloff={0.6} intensity={1.6} quality="medium" halfRes /> : <></>}
          <Bloom mipmapBlur luminanceThreshold={1.08} luminanceSmoothing={0.22} intensity={0.45} radius={0.55} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.36} darkness={0.26} />
          <SMAA />
        </EffectComposer>
      </Canvas>
      {/* Subtle paper grain overlay under the HUD */}
      <div className="paper-overlay" />
    </div>
  );
};
