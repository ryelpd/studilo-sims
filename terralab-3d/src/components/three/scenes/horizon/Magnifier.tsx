import React, { useMemo, useRef } from 'react';
import { useFBO } from '@react-three/drei';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { Label3D } from '../../Label3D';
import { horizonStore, setHorizon, useHorizon, type LensTarget } from '../../../../store/horizonStore';
import { BOUNDS, PROFILE } from './Monolith';
import { MagnifierModel } from './Machines';

/* ============================================================================
 * Draggable hand magnifier in front of the monolith (monolith-local coords).
 * Drag it over the upper profile; its centre decides whether it points at
 * horizon O or A. Chips in the nav snap it to a horizon.
 * ========================================================================== */

export const LENS_R = 0.62;

let dragEnd = 0;
/** True right after a magnifier drag (the release must not count as a click on the soil). */
export function justDragged() {
  return performance.now() - dragEnd < 300;
}
/** optical magnification shown inside the lens */
const MAG = 2.6;

export function lensHome(t: LensTarget, W: number): [number, number] {
  return t === 'O' ? [W * 0.08, BOUNDS[0] - PROFILE[0].t / 2] : [W * 0.08, (BOUNDS[1] + BOUNDS[2]) / 2];
}

export function lensWorld(pos: [number, number], parent: { position: [number, number, number]; scale: number }, z: number): THREE.Vector3 {
  return new THREE.Vector3(parent.position[0] + pos[0] * parent.scale, parent.position[1] + pos[1] * parent.scale, parent.position[2] + z * parent.scale);
}

export const Magnifier: React.FC<{ W: number; D: number; label?: boolean }> = ({ W, D, label = true }) => {
  const lensOn = useHorizon((s) => s.lensOn);
  const lensPos = useHorizon((s) => s.lensPos);
  const goal = lensPos ?? lensHome(lensOn, W);
  const g = useRef<THREE.Group>(null);
  const dragging = useRef(false);
  const plane = useRef(new THREE.Plane());
  const hit = useRef(new THREE.Vector3());
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const z = D / 2 + 0.5;
  const fbo = useFBO(320, 320, { samples: 0 });
  const cam = useMemo(() => new THREE.PerspectiveCamera(12, 1, 0.02, 40), []);
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const tick = useRef(0);
  const wp = useMemo(() => new THREE.Vector3(), []);
  const ws = useMemo(() => new THREE.Vector3(), []);
  const face = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, dt) => {
    const grp = g.current;
    if (!grp) return;
    const k = dragging.current ? 1 : 1 - Math.exp(-dt * 8);
    grp.position.x += (goal[0] - grp.position.x) * k;
    grp.position.y += (goal[1] - grp.position.y) * k;
    grp.position.z = z;
    // magnified view of the cut face behind the lens (every other frame)
    if (tick.current++ % 2 !== 0 || !grp.parent) return;
    grp.getWorldPosition(wp);
    const s = grp.getWorldScale(ws).x;
    grp.parent.localToWorld(face.set(grp.position.x, grp.position.y, D / 2));
    cam.position.set(wp.x, wp.y, wp.z + 1.6 * s);
    cam.lookAt(face);
    const dist = cam.position.distanceTo(face);
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan((LENS_R * s * 0.95) / MAG / dist));
    cam.updateProjectionMatrix();
    const auto = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false;
    grp.visible = false;
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(fbo);
    gl.clear();
    gl.render(scene, cam);
    gl.setRenderTarget(prev);
    grp.visible = true;
    gl.shadowMap.autoUpdate = auto;
  });

  const camera = useThree((s) => s.camera);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const ndc = useMemo(() => new THREE.Vector2(), []);

  const moveTo = (clientX: number, clientY: number) => {
    const parent = g.current?.parent;
    if (!parent) return;
    const rect = gl.domElement.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(plane.current, hit.current)) return;
    const p = parent.worldToLocal(hit.current.clone());
    const x = THREE.MathUtils.clamp(p.x, -W / 2 + 0.4, W / 2 - 0.4);
    const y = THREE.MathUtils.clamp(p.y, BOUNDS[2] + 0.25, BOUNDS[0] + 0.1);
    const on: LensTarget = y > BOUNDS[1] - 0.04 ? 'O' : 'A';
    setHorizon(horizonStore.get().lensOn !== on ? { lensOn: on, lensPos: [x, y] } : { lensPos: [x, y] });
  };

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const parent = g.current?.parent;
    if (!parent) return;
    dragging.current = true;
    if (controls) controls.enabled = false;
    const wz = parent.localToWorld(new THREE.Vector3(0, 0, z)).z;
    plane.current.set(new THREE.Vector3(0, 0, 1), -wz);
    document.body.style.cursor = 'grabbing';
    const move = (ev: PointerEvent) => moveTo(ev.clientX, ev.clientY);
    const up = () => {
      dragging.current = false;
      dragEnd = performance.now();
      if (controls) controls.enabled = true;
      document.body.style.cursor = '';
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return (
    <group ref={g} position={[goal[0], goal[1], z]}>
      <group
        onPointerDown={onDown}
        onClick={(e) => e.stopPropagation()}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (!dragging.current) document.body.style.cursor = 'grab';
        }}
        onPointerOut={() => {
          if (!dragging.current) document.body.style.cursor = '';
        }}
      >
        <MagnifierModel radius={LENS_R} glow view={fbo.texture} />
      </group>
      {label && <Label3D position={[0, -LENS_R - 0.2, 0]} side="center" title={`Kaca pembesar → Horizon ${lensOn}`} sub="seret untuk memindahkan" color="#b45309" small />}
    </group>
  );
};
