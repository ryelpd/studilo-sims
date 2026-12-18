import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as T from "three";

export const reduce =
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Drops its children onto the table whenever it is (re)mounted. */
export function Place({ children }: { children: ReactNode }) {
  const ref = useRef<T.Group>(null!);
  useFrame(({ invalidate }, dt) => {
    dt = Math.min(dt, 0.05);
    const y = ref.current.position.y;
    if (y < 0.002) {
      ref.current.position.y = 0;
      return;
    }
    ref.current.position.y = T.MathUtils.damp(y, 0, 9, dt);
    invalidate();
  });
  return (
    <group ref={ref} position-y={reduce ? 0 : 1.1}>
      {children}
    </group>
  );
}

/** Eases its children sideways when `x` changes. */
export function Slide({ x, children }: { x: number; children: ReactNode }) {
  const g = useRef<T.Group>(null!),
    first = useRef(x);
  useFrame(({ invalidate }, dt) => {
    dt = Math.min(dt, 0.05);
    if (Math.abs(g.current.position.x - x) < 0.001) {
      g.current.position.x = x;
      return;
    }
    g.current.position.x = T.MathUtils.damp(
      g.current.position.x,
      x,
      reduce ? 1000 : 8,
      dt,
    );
    invalidate();
  });
  return (
    <group ref={g} position-x={first.current}>
      {children}
    </group>
  );
}
