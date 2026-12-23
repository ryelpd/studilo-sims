import React, { useLayoutEffect } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import type { StageMap } from '../canvas/Stage';

/* ============================================================================
 * The 3D layer of the stage: a transparent canvas between the paper (SVG
 * below) and the drawing / touch layer (SVG above). An orthographic camera
 * looks down on the table at PITCH and is locked to the artboard, so a point
 * (x, y) of the SVG and a point of the table are the same pixel, and the
 * shadows of the objects fall on the wood and on the paper alike.
 *
 * 1 three.js unit = 100 artboard units. Rendering is on demand.
 * ========================================================================== */

export const PITCH = 0.72;
const S = Math.sin(PITCH);
const C = Math.cos(PITCH);
export const DIR = new THREE.Vector3(0, S, C);

/** Table point under artboard point (x, y). */
export const meja = (x: number, y: number): [number, number, number] => [(x - 700) / 100, 0, (y - 480) / 100 / S];
/** How far up the artboard a height of 1 unit goes. */
export const NAIK = 100 * C;

const Kamera: React.FC<{ map: StageMap }> = ({ map }) => {
  const { camera, invalidate } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    const [cx, cy] = map.toWorld(map.w / 2, map.h / 2);
    const t = new THREE.Vector3(...meja(cx, cy));
    cam.position.copy(t).addScaledVector(DIR, 40);
    cam.lookAt(t);
    cam.zoom = map.s * 100;
    cam.near = 0.1;
    cam.far = 100;
    cam.updateProjectionMatrix();
    invalidate();
  }, [camera, map, invalidate]);
  return null;
};

/** Invisible table top (x0…x1) that only shows shadows. */
const Alas: React.FC<{ x0: number; x1: number }> = ({ x0, x1 }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + x1) / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[x1 - x0, 40]} />
    <shadowMaterial transparent opacity={0.2} color="#2a1c0c" />
  </mesh>
);
const BATAS = -1.5;
/** The same for the sheet of paper; left out while the rack is held up in front of it. */
export const AlasKertas = () => <Alas x0={BATAS} x1={20} />;

export const Panggung3D: React.FC<{ map: StageMap; children: React.ReactNode }> = ({ map, children }) => (
  <Canvas orthographic shadows dpr={[1, 2]} frameloop="demand" gl={{ alpha: true, antialias: true, toneMapping: THREE.NeutralToneMapping }} className="!absolute inset-0" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
    <Kamera map={map} />
    <Environment resolution={128} frames={1} environmentIntensity={0.85}>
      <mesh scale={40}>
        <sphereGeometry args={[1, 24, 12]} />
        <meshBasicMaterial color="#a09c96" side={THREE.BackSide} />
      </mesh>
      <Lightformer form="rect" intensity={3} position={[-3, 8, 4]} rotation={[Math.PI / 2, 0, 0]} scale={[10, 7, 1]} />
      <Lightformer form="rect" intensity={1.6} color="#fff4e6" position={[8, 3, 4]} rotation={[0, -Math.PI / 2.4, 0]} scale={[2, 8, 1]} />
      <Lightformer form="rect" intensity={1.4} color="#eef6ff" position={[-8, 3, 4]} rotation={[0, Math.PI / 2.4, 0]} scale={[2, 8, 1]} />
    </Environment>
    <ambientLight intensity={0.3} />
    <directionalLight position={[-7, 15, 8]} intensity={1.7} color="#fffaf2" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-11} shadow-camera-right={11} shadow-camera-top={11} shadow-camera-bottom={-11} shadow-camera-far={45} shadow-bias={-0.0006} shadow-normalBias={0.012} shadow-radius={5} />
    <Alas x0={-20} x1={BATAS} />
    {children}
  </Canvas>
);
