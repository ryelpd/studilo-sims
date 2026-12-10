import { useCallback, useEffect, useRef, useState } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Drag something along the optical axis (scene x). The camera controls are locked for the
 * duration, and pointer events are tracked on the window so releasing the button anywhere
 * (even outside the canvas) ends the drag. The pointer ray is intersected with the plane
 * that contains the optical axis and faces the camera, so this works in every view
 * (isometric, front and top).
 *
 * `onDrag` receives the pointer's x in scene units; `grabOffset` keeps the item from
 * jumping to the pointer when it is grabbed off-centre.
 */
export function useAxisDrag() {
  const { camera, gl, controls } = useThree();
  const endDragRef = useRef<(() => void) | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);

  // Always release the drag (and re-enable the camera) if the scene unmounts mid-drag.
  useEffect(() => () => endDragRef.current?.(), []);

  const startDrag = useCallback(
    (e: ThreeEvent<PointerEvent>, key: string, currentX: number, onDrag: (x: number) => void) => {
      e.stopPropagation();
      endDragRef.current?.();

      const orbit = controls as unknown as { enabled: boolean } | null;
      if (orbit) orbit.enabled = false;
      setDragging(key);
      document.body.style.cursor = 'ew-resize';

      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      const viewDir = new THREE.Vector3();
      const normal = new THREE.Vector3();
      const plane = new THREE.Plane();
      const hit = new THREE.Vector3();
      const origin = new THREE.Vector3();

      const axisX = (clientX: number, clientY: number): number | null => {
        const rect = gl.domElement.getBoundingClientRect();
        ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
        raycaster.setFromCamera(ndc, camera);
        camera.getWorldDirection(viewDir);
        normal.set(0, viewDir.y, viewDir.z);
        if (normal.lengthSq() < 1e-6) normal.set(0, 0, 1);
        plane.setFromNormalAndCoplanarPoint(normal.normalize(), origin);
        return raycaster.ray.intersectPlane(plane, hit) ? hit.x : null;
      };

      const startX = axisX(e.nativeEvent.clientX, e.nativeEvent.clientY);
      const grabOffset = startX === null ? 0 : currentX - startX;

      const onMove = (ev: PointerEvent) => {
        const x = axisX(ev.clientX, ev.clientY);
        if (x !== null) onDrag(x + grabOffset);
      };

      const onEnd = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        window.removeEventListener('blur', onEnd);
        if (orbit) orbit.enabled = true;
        setDragging(null);
        document.body.style.cursor = 'auto';
        endDragRef.current = null;
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onEnd);
      window.addEventListener('blur', onEnd);
      endDragRef.current = onEnd;
    },
    [camera, controls, gl]
  );

  /** Pointer handlers for a draggable group: hover cursor plus drag start. */
  const handlers = useCallback(
    (key: string, currentX: number, onDrag: (x: number) => void) => ({
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        document.body.style.cursor = 'ew-resize';
      },
      onPointerOut: () => {
        if (!endDragRef.current) document.body.style.cursor = 'auto';
      },
      onPointerDown: (e: ThreeEvent<PointerEvent>) => startDrag(e, key, currentX, onDrag),
    }),
    [startDrag]
  );

  return { dragging, handlers };
}
