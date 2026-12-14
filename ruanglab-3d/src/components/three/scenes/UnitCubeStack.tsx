import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three-stdlib';
import { WORLD_PER_CM } from '../../../geometry/solidGeometry';
import { LabLabel } from '../LabLabel';

/* ============================================================================
 * Modul 3A — unit cubes (1 cm³) stacked layer by layer inside a kubus/balok.
 * Rounded toy-block cubes with a thin dark outline (inverted hull), a gap
 * between neighbours, one colour per layer, a drop-in animation for every
 * newly added cube, a soft contact shadow and dimension brackets.
 * ========================================================================== */

const LAYER_COLORS = ['#0ea5e9', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#f97316', '#14b8a6', '#6366f1', '#ef4444', '#84cc16'];
const DROP_TIME = 0.34;
const GAP = 0.9;

const cubeGeo = new RoundedBoxGeometry(1, 1, 1, 3, 0.1);
const hullGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.1);

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

/** Soft square contact shadow (radial gradient on a canvas). */
function useShadowTexture() {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 18, 64, 64, 64);
    grad.addColorStop(0, 'rgba(15,23,42,0.55)');
    grad.addColorStop(0.55, 'rgba(15,23,42,0.22)');
    grad.addColorStop(1, 'rgba(15,23,42,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
}

/** A dimension bracket: line with end ticks between a and b, ticks pointing along `tick`. */
const Bracket: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; tick: THREE.Vector3; color: string; label: string; labelAt: THREE.Vector3 }> = ({ a, b, tick, color, label, labelAt }) => (
  <group>
    <Line points={[a, b]} color={color} lineWidth={2.2} />
    <Line points={[a.clone().sub(tick), a.clone().add(tick)]} color={color} lineWidth={2.2} />
    <Line points={[b.clone().sub(tick), b.clone().add(tick)]} color={color} lineWidth={2.2} />
    <LabLabel position={[labelAt.x, labelAt.y, labelAt.z]} text={label} color={color} fontSize={0.15} />
  </group>
);

export interface UnitCubeStackProps {
  nx: number;
  ny: number;
  nz: number;
  visible: number;
}

export const UnitCubeStack: React.FC<UnitCubeStackProps> = ({ nx, ny, nz, visible }) => {
  const total = nx * ny * nz;
  const perLayer = nx * nz;
  const u = WORLD_PER_CM;
  const cubesRef = useRef<THREE.InstancedMesh>(null);
  const hullRef = useRef<THREE.InstancedMesh>(null);
  /** clock time each cube started dropping; -1 = not placed */
  const appearRef = useRef<Float32Array>(new Float32Array(0));
  const animatingRef = useRef(true);
  const prevVisibleRef = useRef(0);
  const shadowTex = useShadowTexture();

  useEffect(() => () => shadowTex.dispose(), [shadowTex]);

  // schedule drops for newly visible cubes; hide removed ones (resizes on grid change)
  useEffect(() => {
    const now = performance.now() / 1000;
    if (appearRef.current.length !== total) {
      appearRef.current = new Float32Array(total).fill(-1);
      prevVisibleRef.current = 0;
    }
    const arr = appearRef.current;
    const added = Math.max(0, visible - prevVisibleRef.current);
    // stagger so that a big jump takes at most ~0.7 s
    const step = added > 0 ? Math.min(0.035, 0.7 / added) : 0;
    let k = 0;
    for (let i = 0; i < total; i++) {
      if (i < visible) {
        if (arr[i] < 0) arr[i] = now + step * k++;
      } else arr[i] = -1;
    }
    prevVisibleRef.current = visible;
    animatingRef.current = true;
  }, [visible, total]);

  // per-layer colours (the layer being filled is lighter)
  useEffect(() => {
    const cubes = cubesRef.current;
    if (!cubes) return;
    const c = new THREE.Color();
    const white = new THREE.Color('#ffffff');
    const fillingLayer = Math.floor(Math.max(0, visible - 1) / perLayer);
    const layerComplete = visible % perLayer === 0;
    for (let i = 0; i < total; i++) {
      const layer = Math.floor(i / perLayer);
      c.set(LAYER_COLORS[layer % LAYER_COLORS.length]);
      if (layer === fillingLayer && !layerComplete) c.lerp(white, 0.25);
      cubes.setColorAt(i, c);
    }
    if (cubes.instanceColor) cubes.instanceColor.needsUpdate = true;
  }, [visible, total, perLayer]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  const meshSeenRef = useRef<THREE.InstancedMesh | null>(null);

  useFrame(() => {
    const cubes = cubesRef.current;
    const hull = hullRef.current;
    if (!cubes || !hull) return;
    // a freshly created mesh starts with identity matrices: always lay it out once
    if (meshSeenRef.current !== cubes) {
      meshSeenRef.current = cubes;
      animatingRef.current = true;
    }
    if (!animatingRef.current) return;
    const now = performance.now() / 1000;
    const arr = appearRef.current;
    let still = false;
    for (let i = 0; i < total; i++) {
      const t0 = arr[i] ?? -1;
      if (t0 < 0 || now < t0) {
        dummy.position.set(0, -50, 0);
        dummy.scale.setScalar(0.0001);
        if (t0 >= 0) still = true;
      } else {
        const p = (now - t0) / DROP_TIME;
        if (p < 1) still = true;
        const e = ease(p);
        const layer = Math.floor(i / perLayer);
        const rem = i % perLayer;
        const zi = Math.floor(rem / nx);
        const xi = rem % nx;
        const drop = (1 - e) * u * 3.2;
        // small squash on landing
        const squash = p > 0.75 && p < 1 ? 1 - Math.sin(((p - 0.75) / 0.25) * Math.PI) * 0.08 : 1;
        dummy.position.set((-nx / 2 + xi + 0.5) * u, (layer + 0.5) * u + drop, (nz / 2 - zi - 0.5) * u);
        dummy.scale.set(u * GAP * (2 - squash), u * GAP * squash, u * GAP * (2 - squash));
      }
      dummy.updateMatrix();
      cubes.setMatrixAt(i, dummy.matrix);
      dummy.scale.multiplyScalar(1.07);
      dummy.updateMatrix();
      hull.setMatrixAt(i, dummy.matrix);
    }
    cubes.instanceMatrix.needsUpdate = true;
    hull.instanceMatrix.needsUpdate = true;
    animatingRef.current = still;
  });

  const layers = Math.min(ny, Math.ceil(visible / Math.max(1, perLayer)));
  const fullLayers = Math.floor(visible / Math.max(1, perLayer));
  const halfX = (nx * u) / 2;
  const halfZ = (nz * u) / 2;
  const off = 0.16;
  const tk = 0.06;
  const hY = Math.max(layers, 0.001) * u;

  return (
    <group>
      {/* soft contact shadow */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={0}>
        <planeGeometry args={[nx * u * 1.55, nz * u * 1.55]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} opacity={0.65} />
      </mesh>

      <instancedMesh ref={hullRef} args={[hullGeo, undefined, total]} frustumCulled={false} renderOrder={1}>
        <meshBasicMaterial color="#0f172a" side={THREE.BackSide} transparent opacity={0.55} />
      </instancedMesh>
      <instancedMesh ref={cubesRef} args={[cubeGeo, undefined, total]} frustumCulled={false} renderOrder={2}>
        <meshStandardMaterial color="#ffffff" roughness={0.42} metalness={0.02} />
      </instancedMesh>

      {/* dimension brackets: p (front), l (right), layers (vertical) */}
      <Bracket
        a={new THREE.Vector3(-halfX, 0.01, halfZ + off)}
        b={new THREE.Vector3(halfX, 0.01, halfZ + off)}
        tick={new THREE.Vector3(0, 0, tk)}
        color="#0369a1"
        label={`${nx} kubus`}
        labelAt={new THREE.Vector3(0, -0.02, halfZ + off + 0.3)}
      />
      <Bracket
        a={new THREE.Vector3(halfX + off, 0.01, halfZ)}
        b={new THREE.Vector3(halfX + off, 0.01, -halfZ)}
        tick={new THREE.Vector3(tk, 0, 0)}
        color="#0369a1"
        label={`${nz} kubus`}
        labelAt={new THREE.Vector3(halfX + off + 0.42, -0.02, 0)}
      />
      <Bracket
        a={new THREE.Vector3(-halfX - off, 0, -halfZ)}
        b={new THREE.Vector3(-halfX - off, hY, -halfZ)}
        tick={new THREE.Vector3(tk, 0, 0)}
        color="#b45309"
        label={`${layers} lapis`}
        labelAt={new THREE.Vector3(-halfX - off - 0.1, hY + 0.26, -halfZ)}
      />

      {/* first cube callout */}
      <Line
        points={[
          new THREE.Vector3((-nx / 2 + 0.5) * u - 0.36, 0.5 * u, (nz / 2 - 0.5) * u + 0.2),
          new THREE.Vector3((-nx / 2 + 0.5) * u - u * 0.4, 0.5 * u, (nz / 2 - 0.5) * u + u * 0.2),
        ]}
        color="#475569"
        lineWidth={1.6}
      />
      {(
        <LabLabel
          position={[(-nx / 2 + 0.5) * u - 0.55, 0.5 * u, (nz / 2 - 0.5) * u + 0.25]}
          text={'1 kubus = 1 cm^3'}
          color="#475569"
          fontSize={0.14}
        />
      )}

      <LabLabel
        position={[0, ny * u + 0.42, 0]}
        text={`Terisi ${visible} / ${total} kubus satuan · ${fullLayers} lapis penuh`}
        color="#0369a1"
        fontSize={0.18}
      />
      <LabLabel
        position={[0, -0.02, halfZ + off + 0.62]}
        text={`Alas = ${nx} × ${nz} = ${perLayer} kubus/lapis  →  V = ${perLayer} × ${ny} = ${total} cm^3`}
        color="#334155"
        fontSize={0.15}
      />
    </group>
  );
};
