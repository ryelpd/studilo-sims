import { useMemo, useRef } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { setUi } from '../../../../store/uiStore';

/* ============================================================================
 * Crank / wheel turning (PRD §4 "putaran engkol"): while the handle is held
 * the orbit camera is locked; the pointer ray is intersected with the plane
 * ⟂ `axis` through `center` and the change of angle around the axis is
 * reported (right-handed about `axis`). Spread `handlers` on the grab mesh.
 * ========================================================================== */

export interface SpinOptions {
  center: [number, number, number];
  axis: [number, number, number];
  onStart?: () => void;
  onSpin: (dAngle: number) => void;
  onEnd?: () => void;
}

export function useSpinDrag(o: SpinOptions) {
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null;
  const gl = useThree((s) => s.gl);
  const opts = useRef(o);
  opts.current = o;
  const st = useRef({ active: false, angle: 0 });
  const tmp = useMemo(() => ({ plane: new THREE.Plane(), hit: new THREE.Vector3(), c: new THREE.Vector3(), ax: new THREE.Vector3(), u: new THREE.Vector3(), v: new THREE.Vector3() }), []);

  const angleOf = (ray: THREE.Ray): number | null => {
    const { plane, hit, c, ax, u, v } = tmp;
    c.set(...opts.current.center);
    ax.set(...opts.current.axis).normalize();
    plane.setFromNormalAndCoplanarPoint(ax, c);
    if (!ray.intersectPlane(plane, hit)) return null;
    u.set(Math.abs(ax.y) < 0.9 ? 0 : 1, Math.abs(ax.y) < 0.9 ? 1 : 0, 0).cross(ax).normalize();
    v.crossVectors(ax, u);
    hit.sub(c);
    return Math.atan2(hit.dot(v), hit.dot(u));
  };

  const handlers = {
    onPointerDown: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      const a = angleOf(e.ray);
      if (a === null) return;
      (e.target as unknown as Element).setPointerCapture?.(e.pointerId);
      st.current = { active: true, angle: a };
      if (controls) controls.enabled = false;
      gl.domElement.style.cursor = 'grabbing';
      setUi({ dragging: true });
      opts.current.onStart?.();
    },
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      if (!st.current.active) return;
      e.stopPropagation();
      const a = angleOf(e.ray);
      if (a === null) return;
      let d = a - st.current.angle;
      if (d > Math.PI) d -= Math.PI * 2;
      if (d < -Math.PI) d += Math.PI * 2;
      st.current.angle = a;
      opts.current.onSpin(d);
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
      e.stopPropagation();
      if (!st.current.active) gl.domElement.style.cursor = 'grab';
    },
    onPointerOut: () => {
      if (!st.current.active) gl.domElement.style.cursor = '';
    },
  };
  return { handlers, active: () => st.current.active };
}
