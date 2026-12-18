import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { addSubOutcome, mulRationalByInt } from '../../engine/rationalEngine';
import { usePecah } from '../../store/PecahContext';
import type { CameraPreset } from '../../types/fraction';
import { LabTable, TABLE_SCALE } from './LabTable';
import { HighQualityContext } from './quality';
import { preloadPbrSets } from './pbr/pbrSets';

preloadPbrSets();

const PRESET_DIRECTIONS: Record<CameraPreset, [number, number, number]> = {
  iso: [2.4, 6.6, 7.4],
  front: [0, 2.4, 9.5],
  top: [0, 14, 0.05],
};

const CAMERA_FOV = 32;
/** where the table's fog starts being measured from (the middle of the table) */
const TABLE_CENTER = new THREE.Vector3(0, 1.1, 0);
/** neutral desk-grey backdrop (the HUD's white paper sits on it) */
const BACKGROUND = '#dad7d2';

/** What each scene needs in view: its width/height in world units and the point to look at. */
interface Framing {
  width: number;
  height: number;
  look: THREE.Vector3;
}
const framing = (width: number, height: number, y: number, z = 0, x = 0): Framing => ({
  width,
  height,
  look: new THREE.Vector3(x, y, z),
});
/** The HUD's step sheet covers the top right, so look a little right of the content to keep it left of centre. */
const hud = (width: number) => width * 0.1;

/** The scene's extents (width, height, look height, look z, look x), from what is on the table. */
function useFrameNumbers(): [number, number, number, number, number] {
  const s = usePecah();
  const { activeModule, visualTool, multiplySubLab, divideSubLab, decimalSubLab } = s;

  if (activeModule === 'addsub') {
    const out = addSubOutcome(s.addSubOp, s.fracA, s.fracB, s.addSubSimplified);
    // an answer above one is laid out as a whole vessel plus what is left over: one more row / cup / cake
    const extra = out.pieces >= 2;
    if (visualTool === 'cake') {
      if (!s.addSubCombined) return [7.2, 3.6, 0.2, 0.2, 0.5];
      return extra ? [10.8, 3.6, 0.2, 0.2, 0.35] : [9.4, 3.6, 0.2, 0.2, 0.3];
    }
    if (visualTool === 'beaker') {
      if (!s.addSubCombined) return [6.6, 3.7, 0.7, 0.2, 0.4];
      return extra ? [10.4, 4.0, 0.7, 0.2, 0.3] : [8.4, 3.9, 0.7, 0.2, 0.3];
    }
    // the + / − / = tokens stand left of the name plates, so the bars need a little more room
    if (!s.addSubCombined) return [7.9, 3.5, 0.2, -1.0, 0.75];
    return extra ? [8.9, 5.9, 0.2, 0.35, 0.9] : [8.4, 4.7, 0.2, -0.3, 0.85];
  }

  if (activeModule === 'multiply') {
    const res = mulRationalByInt(s.mulFrac, s.mulWhole);
    if (multiplySubLab === 'scale') {
      const count = s.mulPoured ? Math.max(1, Math.floor(res.simplified.num / res.simplified.den) + (res.simplified.num % res.simplified.den > 0 ? 1 : 0)) : s.mulWhole;
      const cols = count <= 6 ? count : Math.ceil(count / 2);
      const rows = Math.ceil(count / cols);
      const w = cols * 1.6 + 1.6;
      return [w, 3.2 + rows * 1.1, 0.8, 0, hud(w)];
    }
    const b = s.mulFrac.den;
    if (s.mulGrouped && s.mulWhole % b === 0) {
      const perGroup = Math.floor(s.mulWhole / b);
      const cols = Math.min(2, perGroup);
      const rows = Math.ceil(perGroup / cols);
      const trayW = cols * 0.64 + 0.5;
      const trayD = rows * 0.64 + 0.5;
      const perRow = Math.min(b, 4);
      const trayRows = Math.ceil(b / perRow);
      const w = Math.max(6.4, perRow * (trayW + 0.4) + 1.2);
      return [w, 2.2 + trayRows * (trayD + 0.75) * 0.8, 0.3, 0, hud(w)];
    }
    const cols = Math.min(4, s.mulWhole);
    const rows = Math.ceil(s.mulWhole / cols);
    const w = Math.max(6.4, cols * 1.3 + 1.6);
    return [w, 2.4 + rows * 1.0, 0.3, 0, hud(w)];
  }

  if (activeModule === 'divide') {
    if (divideSubLab === 'partitive') return [7.4, 4.4, 0.3, -0.2, hud(7.4)];
    const slots = Math.ceil((s.divWhole * s.divFrac.den) / Math.max(1, s.divFrac.num));
    const cols = Math.min(8, slots);
    const rows = Math.ceil(slots / cols);
    const w = 2.6 + cols * 0.95 + 1.6;
    return [w, 4.0 + rows * 0.8, 0.8, 0.2, hud(w)];
  }

  if (decimalSubLab === 'converter') return [9.0, 2.4 + (s.decWhole + 1) * 1.1, 0.5, 0, hud(9.0)];
  return s.decimalSortOrder !== 'none' ? [8.6, 6.4, 0.5, 0.4, hud(8.6)] : [8.4, 4.0, 0.5, -0.1, hud(8.4)];
}

function useFraming(): Framing {
  const [w, h, y, z, x] = useFrameNumbers();
  return useMemo(() => framing(w, h, y, z, x), [w, h, y, z, x]);
}

function fitDistance(aspect: number, f: Framing) {
  const halfV = THREE.MathUtils.degToRad(CAMERA_FOV / 2);
  const halfH = Math.atan(Math.tan(halfV) * aspect);
  return Math.max(f.height / 2 / Math.tan(halfV), f.width / 2 / Math.tan(halfH)) * 1.08;
}

function presetPosition(preset: CameraPreset, aspect: number, f: Framing) {
  return new THREE.Vector3(...PRESET_DIRECTIONS[preset]).normalize().multiplyScalar(fitDistance(aspect, f)).add(f.look);
}

const CameraRig: React.FC = () => {
  const { cameraPreset, cameraTriggerId } = usePecah();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const animatingRef = useRef(false);
  const frame = useFraming();
  const targetPosRef = useRef(presetPosition('iso', size.width / Math.max(1, size.height), frame));
  const lookRef = useRef(frame.look);

  useEffect(() => {
    lookRef.current = frame.look;
    targetPosRef.current = presetPosition(cameraPreset, size.width / Math.max(1, size.height), frame);
    animatingRef.current = true;
  }, [cameraPreset, cameraTriggerId, size.width, size.height, frame]);

  useFrame((_, delta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const t = Math.min(1, delta * 6);
    camera.position.lerp(targetPosRef.current, t);
    controlsRef.current.target.lerp(lookRef.current, t);
    controlsRef.current.update();
    if (camera.position.distanceTo(targetPosRef.current) < 0.04 && controlsRef.current.target.distanceTo(lookRef.current) < 0.02) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={3}
      maxDistance={32}
      minPolarAngle={Math.PI * 0.08}
      maxPolarAngle={Math.PI * 0.44}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};

/**
 * OptikaLab's studio HDR environment built from emissive softboxes: what glass,
 * lacquer, brass and glossy plastic reflect, plus soft image-based fill light.
 */
const StudioEnvironment: React.FC = () => (
  <Environment resolution={512} frames={1} environmentIntensity={1}>
    {/* Dim room so glass and polished plastic get contrasty light/dark edges */}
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
    const d = camera.position.distanceTo(TABLE_CENTER);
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
  const { qualityTier } = usePecah();
  // Drops resolution, AO, refraction and shadow resolution on devices that can't hold the frame rate.
  const [declined, setDeclined] = useState(false);
  useEffect(() => setDeclined(false), [qualityTier]);
  const high = qualityTier === 'high' && !declined;

  return (
    <div className="fixed inset-0 h-screen w-screen">
      <Canvas
        shadows="soft"
        flat
        dpr={high ? [1, 2] : 1}
        camera={{ position: presetPosition('iso', 16 / 9, framing(7.9, 3.5, 0.2, -1.0, 0.75)), fov: CAMERA_FOV, near: 0.3, far: 160 }}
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
          {/* Only HDR values (specular glints on glass, brass and lacquer) exceed the threshold */}
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.6} radius={0.65} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.32} darkness={0.36} />
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  );
};
