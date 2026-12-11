import { useCallback, useRef } from 'react';
import { ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useToFrame } from './scaledFrame';

/**
 * Drag an object along one world axis with the pointer (raycast onto a camera-facing plane).
 * `onDrag` receives the scene-space coordinate along `axis` under the pointer (world space unless inside a
 * ScaledFrame); clamp it yourself. Use useToFrame() to convert e.point in your own pointer handlers.
 * OrbitControls are paused while dragging so the camera does not move.
 *
 *   const drag = useAxisDrag('y', (y) => setBaro({ probeDepthCm: ... }));
 *   <mesh {...drag} />            // spread the returned handlers onto the grab handle
 */
export function useAxisDrag(axis: 'x' | 'y' | 'z', onDrag: (value: number) => void, onEnd?: () => void) {
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const active = useRef(false);
  const plane = useRef(new THREE.Plane());
  const hit = useRef(new THREE.Vector3());
  const offset = useRef(0);
  const toFrame = useToFrame();

  const project = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!e.ray.intersectPlane(plane.current, hit.current)) return null;
      return toFrame(hit.current)[axis];
    },
    [axis, toFrame],
  );

  const onPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      // Plane through the grab point that contains the drag axis and faces the camera as much as possible
      const axisVec = new THREE.Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0);
      const toCam = camera.position.clone().sub(e.point).normalize();
      const normal = toCam.sub(axisVec.clone().multiplyScalar(toCam.dot(axisVec))).normalize();
      if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1);
      plane.current.setFromNormalAndCoplanarPoint(normal, e.point);
      const v = project(e);
      offset.current = v === null ? 0 : toFrame(e.point)[axis] - v;
      active.current = true;
      if (controls) controls.enabled = false;
      (e.target as Element | null)?.setPointerCapture?.(e.pointerId);
      gl.domElement.style.cursor = 'grabbing';
    },
    [axis, camera, controls, gl, project, toFrame],
  );

  const onPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!active.current) return;
      e.stopPropagation();
      const v = project(e);
      if (v !== null) onDrag(v + offset.current);
    },
    [onDrag, project],
  );

  const end = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!active.current) return;
      active.current = false;
      if (controls) controls.enabled = true;
      (e.target as Element | null)?.releasePointerCapture?.(e.pointerId);
      gl.domElement.style.cursor = 'grab';
      onEnd?.();
    },
    [controls, gl, onEnd],
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: end,
    onPointerCancel: end,
    onPointerOver: () => {
      gl.domElement.style.cursor = 'grab';
    },
    onPointerOut: () => {
      if (!active.current) gl.domElement.style.cursor = 'auto';
    },
  };
}
