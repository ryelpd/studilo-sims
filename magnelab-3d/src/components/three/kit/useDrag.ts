import { useMemo, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { setUi } from '../../../store/uiStore';

/* ============================================================================
 * Axis-locked dragging (PRD §4): while an object is held the orbit camera is
 * locked, the pointer ray is intersected with a horizontal plane (y = planeY)
 * and the result is constrained to an axis ('x' | 'z') or to the XZ plane,
 * then clamped to `bounds`. Spread the returned handlers on the grab mesh:
 *
 *   const drag = useDrag({ axis: 'x', planeY: 0.2, bounds: [[-3, 3]], onDrag: (p) => set({ x: p.x }) });
 *   <mesh {...drag.handlers} />
 *
 * `offset` keeps the grab point under the cursor (no jump on pick-up).
 * ========================================================================== */

export interface DragOptions {
  axis?: 'x' | 'z' | 'xz';
  planeY?: number;
  /** [[minX,maxX],[minZ,maxZ]] */
  bounds?: [[number, number], [number, number]?];
  onStart?: () => void;
  onDrag: (p: THREE.Vector3, delta: THREE.Vector3) => void;
  onEnd?: () => void;
  /** current object position (to keep the grab offset) */
  getPosition?: () => THREE.Vector3 | [number, number, number];
  disabled?: boolean;
}

export function useDrag(o: DragOptions) {
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const gl = useThree((s) => s.gl);
  const opts = useRef(o);
  opts.current = o;
  const st = useRef({ active: false, offset: new THREE.Vector3(), last: new THREE.Vector3() });
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);

  const project = (ray: THREE.Ray) => {
    plane.constant = -(opts.current.planeY ?? 0);
    return ray.intersectPlane(plane, hit) ? hit : null;
  };

  const handlers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      if (opts.current.disabled) return;
      e.stopPropagation();
      (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
      const p = project(e.ray);
      if (!p) return;
      const g = opts.current.getPosition?.();
      const cur = g ? (Array.isArray(g) ? new THREE.Vector3(...g) : g.clone()) : p.clone();
      st.current.offset.copy(cur).sub(p);
      st.current.offset.y = 0;
      st.current.last.copy(cur);
      st.current.active = true;
      if (controls) controls.enabled = false;
      gl.domElement.style.cursor = 'grabbing';
      setUi({ dragging: true });
      opts.current.onStart?.();
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!st.current.active) return;
      e.stopPropagation();
      const p = project(e.ray);
      if (!p) return;
      const next = p.clone().add(st.current.offset);
      const ax = opts.current.axis ?? 'xz';
      if (ax === 'x') next.z = st.current.last.z;
      if (ax === 'z') next.x = st.current.last.x;
      const b = opts.current.bounds;
      if (b?.[0]) next.x = THREE.MathUtils.clamp(next.x, b[0][0], b[0][1]);
      if (b?.[1]) next.z = THREE.MathUtils.clamp(next.z, b[1][0], b[1][1]);
      next.y = st.current.last.y;
      const delta = next.clone().sub(st.current.last);
      st.current.last.copy(next);
      opts.current.onDrag(next, delta);
    },
    onPointerUp: (e: ThreeEvent<PointerEvent>) => {
      if (!st.current.active) return;
      e.stopPropagation();
      (e.target as unknown as Element).releasePointerCapture?.(e.pointerId);
      st.current.active = false;
      if (controls) controls.enabled = true;
      gl.domElement.style.cursor = '';
      setUi({ dragging: false });
      opts.current.onEnd?.();
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      if (opts.current.disabled) return;
      e.stopPropagation();
      if (!st.current.active) gl.domElement.style.cursor = 'grab';
    },
    onPointerOut: () => {
      if (!st.current.active) gl.domElement.style.cursor = '';
    },
  };
  return { handlers, active: () => st.current.active };
}
