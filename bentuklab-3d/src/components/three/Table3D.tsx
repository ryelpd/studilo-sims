import React, { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { DOCK_PX, INSPECTOR_PX, TOP_PX } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { getUi, setUi, useUi } from '../../store/uiStore';

/* ============================================================================
 * 3D lab table: the same light-oak table as the 2D modules (CSS background),
 * with a transparent R3F canvas over the free area (left of the inspector,
 * between the top HUD and the dock). Solids stand on y = 0 and drop soft
 * contact shadows on the wood, so 2D and 3D modules look like one lab.
 *
 * Units: 1 = about 10 cm. The camera looks at the table from the front, high.
 * `overlay` is HTML laid over the canvas (paper slips, labels): it covers the
 * same area and lets pointer events through except on its own elements.
 * ========================================================================== */

export interface Table3DProps {
  children: React.ReactNode;
  overlay?: React.ReactNode;
  /** camera position (default [0, 5.2, 9]) */
  camera?: [number, number, number];
  /** point the camera looks at (default [0, 0.7, 0]) */
  target?: [number, number, number];
  fov?: number;
  /** let the child orbit the camera (drag) and zoom a little */
  orbit?: boolean;
  /** soft shadow size (world units across) */
  shadowSize?: number;
  /** contact shadows follow moving objects (re-render every frame) */
  liveShadows?: boolean;
}

/** Free area (CSS px) used by the 3D canvas, same rule as the SVG Stage. */
function useFreeArea() {
  const showHud = useUi((s) => s.showHud);
  const inspectorOpen = useUi((s) => s.inspectorOpen);
  const [size, setSize] = useState({ w: typeof window !== 'undefined' ? window.innerWidth : 1280, h: typeof window !== 'undefined' ? window.innerHeight : 800 });
  useLayoutEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const portrait = size.h > size.w && size.w < 900;
  const freeW = showHud && inspectorOpen && !portrait ? Math.max(320, size.w - INSPECTOR_PX) : size.w;
  const top = showHud ? TOP_PX : 16;
  const bottom = showHud ? DOCK_PX : 16;
  useEffect(() => {
    const p = getUi().plane;
    if (p.w !== size.w || p.h !== size.h || p.freeW !== freeW || p.top !== top) setUi({ plane: { w: size.w, h: size.h, freeW, top } });
  }, [size, freeW, top]);
  return { x: 0, y: top, w: freeW, h: Math.max(200, size.h - top - bottom), screenW: size.w, screenH: size.h };
}

const CameraAim: React.FC<{ target: [number, number, number] }> = ({ target }) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    camera.lookAt(...target);
    camera.updateProjectionMatrix();
  }, [camera, target]);
  return null;
};

/** Soft studio light (like OptikaLab's, lighter for a bright classroom). */
const SoftEnvironment: React.FC = () => (
  <Environment resolution={256} frames={1} environmentIntensity={0.9}>
    <mesh scale={40}>
      <sphereGeometry args={[1, 24, 12]} />
      <meshBasicMaterial color="#8a8680" side={THREE.BackSide} />
    </mesh>
    <Lightformer form="rect" intensity={3.2} color="#ffffff" position={[0, 8, 2]} rotation={[Math.PI / 2, 0, 0]} scale={[16, 8, 1]} />
    <Lightformer form="rect" intensity={2.2} color="#fff4e6" position={[8, 3, 4]} rotation={[0, -Math.PI / 2.4, 0]} scale={[2, 8, 1]} />
    <Lightformer form="rect" intensity={1.8} color="#eef6ff" position={[-8, 3, 4]} rotation={[0, Math.PI / 2.4, 0]} scale={[2, 8, 1]} />
    <Lightformer form="rect" intensity={1.2} color="#ffffff" position={[0, 2, 10]} scale={[14, 4, 1]} />
  </Environment>
);

export const Table3D: React.FC<Table3DProps> = ({ children, overlay, camera = [0, 5.2, 9], target = [0, 0.7, 0], fov = 30, orbit = false, shadowSize = 16, liveShadows = false }) => {
  const area = useFreeArea();
  return (
    <div className="fixed inset-0 h-screen w-screen" style={{ background: MEJA_BG() }}>
      <div className="absolute" style={{ left: area.x, top: area.y, width: area.w, height: area.h }}>
        <Canvas shadows dpr={[1, 2]} gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }} camera={{ position: camera, fov, near: 0.1, far: 100 }} style={{ background: 'transparent', touchAction: 'none' }}>
          <CameraAim target={target} />
          <SoftEnvironment />
          <ambientLight intensity={0.35} />
          <directionalLight position={[4, 9, 6]} intensity={1.6} color="#fffaf2" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} shadow-bias={-0.0005} />
          {/* shadow catcher: invisible floor that only shows shadows on the CSS wood */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
            <planeGeometry args={[40, 40]} />
            <shadowMaterial transparent opacity={0.16} />
          </mesh>
          <ContactShadows position={[0, 0.002, 0]} scale={shadowSize} blur={2.4} far={3} opacity={0.42} resolution={512} color="#3b2a14" frames={liveShadows ? Infinity : 40} />
          <Suspense fallback={null}>{children}</Suspense>
          {orbit && <OrbitControls target={target} enablePan={false} minDistance={5} maxDistance={16} minPolarAngle={0.2} maxPolarAngle={Math.PI / 2.1} />}
        </Canvas>
        {overlay && <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">{overlay}</div>}
      </div>
    </div>
  );
};

/**
 * Turntable: drag anywhere on the canvas (finger or mouse) to rotate the
 * children 360° around Y (left–right) and tilt them a bit (up–down), with a
 * gentle spin-out. `resetKey` changes return it to the start pose.
 */
export const Turntable: React.FC<{ children: React.ReactNode; enabled?: boolean; start?: [number, number]; autoSpin?: boolean; resetKey?: unknown; position?: [number, number, number] }> = ({ children, enabled = true, start = [-0.28, 0.6], autoSpin = false, resetKey, position }) => {
  const group = useRef<THREE.Group>(null);
  const { gl } = useThree();
  const rot = useRef({ x: start[0], y: start[1], vx: 0, vy: 0, drag: false, lx: 0, ly: 0 });
  useEffect(() => {
    rot.current.x = start[0];
    rot.current.y = start[1];
    rot.current.vx = rot.current.vy = 0;
  }, [resetKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!enabled) return;
    const el = gl.domElement;
    const down = (e: PointerEvent) => {
      rot.current.drag = true;
      rot.current.lx = e.clientX;
      rot.current.ly = e.clientY;
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const r = rot.current;
      if (!r.drag) return;
      const dx = e.clientX - r.lx;
      const dy = e.clientY - r.ly;
      r.lx = e.clientX;
      r.ly = e.clientY;
      r.vy = dx * 0.012;
      r.vx = dy * 0.008;
      r.y += r.vy;
      r.x = Math.max(-1.2, Math.min(1.2, r.x + r.vx));
    };
    const up = () => {
      rot.current.drag = false;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
  }, [enabled, gl]);
  useFrame((_, dt) => {
    const r = rot.current;
    if (!r.drag) {
      r.y += r.vy;
      r.x = Math.max(-1.2, Math.min(1.2, r.x + r.vx));
      r.vy *= Math.pow(0.04, dt);
      r.vx *= Math.pow(0.04, dt);
      if (autoSpin && Math.abs(r.vy) < 0.002) r.y += dt * 0.35;
    }
    if (group.current) {
      group.current.rotation.set(r.x, r.y, 0, 'XYZ');
    }
  });
  return (
    <group position={position}>
      <group ref={group}>{children}</group>
    </group>
  );
};
