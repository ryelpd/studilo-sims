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
import { SHARED_UNIFORMS } from './materials';
import { radialFadeTexture, skyBackdropTexture } from './proceduralTextures';

export const BACKGROUND = '#e6eef2';
/** Key light (sun) position — shared with water glints. */
export const SUN_POSITION: [number, number, number] = [-7.5, 13, 8.5];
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

const SKY_TOP = '#8fbfe3';
const SKY_HORIZON = '#f4efe4';

/** Generated studio-daylight environment: gradient sky dome + soft light cards. */
const DaylightStudio: React.FC = () => {
  const skyMat = React.useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color(SKY_TOP) },
          horizon: { value: new THREE.Color(SKY_HORIZON) },
          ground: { value: new THREE.Color('#b9ad98') },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; varying vec3 vDir;
          void main(){ float h = vDir.y; vec3 c = h > 0.0 ? mix(horizon, top, pow(h, 0.6)) : mix(horizon, ground, pow(-h, 0.45));
          gl_FragColor = vec4(c * 0.85, 1.0); }`,
      }),
    []
  );
  return (
    <Environment resolution={256} frames={1} environmentIntensity={0.85}>
      <mesh scale={60} material={skyMat}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      {/* warm key "sun window" matching the directional light */}
      <Lightformer form="circle" intensity={14} color="#fff1d6" position={[-22, 40, 24]} scale={9} target={[0, 0, 0]} />
      {/* broad overhead softbox */}
      <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[0, 14, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[26, 14, 1]} />
      {/* cool sky fill from the right, warm bounce from the front */}
      <Lightformer form="rect" intensity={2.6} color="#dcecff" position={[16, 6, 4]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 14, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#fff4e2" position={[0, 3, 18]} scale={[22, 5, 1]} />
      {/* thin highlight strips for crisp water/glass reflections */}
      <Lightformer form="rect" intensity={6} color="#ffffff" position={[-6, 9, -14]} rotation={[0.4, 0, 0]} scale={[14, 0.8, 1]} />
      <Lightformer form="rect" intensity={4} color="#ffffff" position={[8, 7, -12]} rotation={[0.3, 0, 0]} scale={[0.8, 10, 1]} />
    </Environment>
  );
};

/** Shadow-catcher floor: the diorama floats on the sky backdrop with a soft shadow + contact blob. */
const Ground: React.FC = () => {
  const blob = radialFadeTexture();
  return (
    <group>
      <mesh position={[0, GROUND_Y - 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[40, 48]} />
        <shadowMaterial transparent opacity={0.2} color="#3d3424" depthWrite={false} />
      </mesh>
      <mesh position={[0, GROUND_Y - 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
        <planeGeometry args={[19, 12]} />
        <meshBasicMaterial color="#4a3d2a" alphaMap={blob} transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </group>
  );
};

/** Drives the shared shader clock (water ripples, groundwater glints). */
const SharedClock: React.FC = () => {
  useFrame((_, dt) => {
    SHARED_UNIFORMS.uTime.value += Math.min(0.05, dt);
  });
  return null;
};

/** Screen-space sky gradient background (cheap, looks right with the paper HUD). */
const SkyBackdrop: React.FC = () => {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const prev = scene.background;
    scene.background = skyBackdropTexture();
    return () => {
      scene.background = prev;
    };
  }, [scene]);
  return null;
};

export const Viewport: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const quality = useUi((s) => s.quality);
  const high = quality === 'high';

  return (
    <div data-viewport className="fixed inset-0 h-screen w-screen" style={{ background: BACKGROUND }}>
      <Canvas
        shadows="percentage"
        flat
        dpr={high ? [1, 2] : 1}
        camera={{ position: [7, 6.5, 13.5], fov: FOV, near: 0.1, far: 200 }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: true }}
      >
        <PerformanceMonitor onDecline={() => setUi({ quality: 'balanced' })} flipflops={2} />
        <SkyBackdrop />
        <SharedClock />
        <DaylightStudio />
        <hemisphereLight args={['#dceefc', '#c8b89c', 0.55]} />
        <directionalLight
          position={SUN_POSITION}
          intensity={3.1}
          color="#fff2dc"
          castShadow
          shadow-mapSize-width={high ? 2048 : 1024}
          shadow-mapSize-height={high ? 2048 : 1024}
          shadow-camera-left={-11}
          shadow-camera-right={11}
          shadow-camera-top={10}
          shadow-camera-bottom={-9}
          shadow-camera-near={2}
          shadow-camera-far={50}
          shadow-bias={-0.0003}
          shadow-normalBias={0.025}
          shadow-radius={high ? 4 : 2.5}
        />
        <CameraRig />
        <LabelProjector />
        <Ground />
        <Suspense fallback={null}>{children}</Suspense>
        <EffectComposer multisampling={0} enableNormalPass={false}>
          {high ? <N8AO aoRadius={0.45} distanceFalloff={0.5} intensity={1.35} quality="medium" halfRes /> : <></>}
          <Bloom mipmapBlur luminanceThreshold={1.45} luminanceSmoothing={0.2} intensity={high ? 0.7 : 0.5} radius={0.72} />
          {/* Khronos PBR Neutral: filmic highlight roll-off while keeping the paper-white backdrop & HUD colours true */}
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.42} darkness={0.18} />
          <SMAA />
        </EffectComposer>
      </Canvas>
      {/* Subtle paper grain overlay under the HUD */}
      <div className="paper-overlay" />
    </div>
  );
};
