import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { smoothstep } from '../pbr/canvas';

/** Height above the resting position `t` (0–1) into a throw: one fall, then a few shrinking bounces. */
function heightAbove(t: number, fromHeight: number, amp: number) {
  const fall = 0.3;
  if (t < fall) {
    const u = t / fall;
    return fromHeight * (1 - u * u);
  }
  let start = fall;
  let len = 0.3;
  let a = amp * 0.5;
  for (let k = 0; k < 4; k++) {
    if (t < start + len) {
      const u = (t - start) / len;
      return 4 * a * u * (1 - u);
    }
    start += len;
    len *= 0.62;
    a *= 0.4;
  }
  return 0;
}

interface TumbleProps {
  /** bump to throw again */
  trigger: number;
  /** orientation to settle in (what the roll came up as) */
  rest: THREE.Quaternion;
  home: [number, number, number];
  /** where the throw starts, relative to `home` (x is mirrored at random) */
  start?: [number, number, number];
  /** random landing jitter (x, z) */
  scatter?: [number, number];
  bounce?: number;
  /** radians of tumbling before it settles */
  spin?: number;
  /** spin about the x axis only (a flipped coin) */
  flip?: boolean;
  duration?: number;
  hovered?: boolean;
  children: React.ReactNode;
}

/** Throws whatever it holds: it arcs in, bounces, tumbles and settles with `rest` up. */
export const Tumble: React.FC<TumbleProps> = ({
  trigger,
  rest,
  home,
  start = [1.4, 1.6, 0.9],
  scatter = [0.4, 0.2],
  bounce = 0.9,
  spin = 16,
  flip = false,
  duration = 1.55,
  hovered = false,
  children,
}) => {
  const group = useRef<THREE.Group>(null);
  const restRef = useRef(rest);
  restRef.current = rest;
  const run = useRef({
    t: 1,
    seen: trigger,
    origin: new THREE.Vector3(...home),
    apex: new THREE.Vector3(),
    to: new THREE.Vector3(...home),
    q0: new THREE.Quaternion(),
    qf: new THREE.Quaternion(),
    axis: new THREE.Vector3(0, 1, 0),
    spin: 0,
  });
  const tmp = useMemo(() => new THREE.Quaternion(), []);

  useLayoutEffect(() => {
    if (!group.current) return;
    group.current.position.set(...home);
    group.current.quaternion.copy(restRef.current);
  }, []);

  useFrame((_, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 0.05);
    const r = run.current;
    if (r.seen !== trigger) {
      r.seen = trigger;
      r.t = 0;
      const side = Math.random() < 0.5 ? -1 : 1;
      r.origin.copy(g.position);
      r.apex.set(
        home[0] + side * Math.min(0.35, start[0] * 0.25),
        home[1] + start[1],
        home[2] + Math.min(0.28, start[2] * 0.3),
      );
      r.to.set(home[0] + (Math.random() * 2 - 1) * scatter[0], home[1], home[2] + (Math.random() * 2 - 1) * scatter[1]);
      r.q0.copy(g.quaternion);
      r.qf.copy(restRef.current);
      if (flip) r.axis.set(1, 0, 0);
      else r.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      r.spin = spin * (0.85 + Math.random() * 0.3);
    }
    const LIFT_END = 0.24;
    if (r.t < 1) {
      r.t = Math.min(1, r.t + dt / duration);
      const t = r.t;
      if (t < LIFT_END) {
        const u = t / LIFT_END;
        const e = smoothstep(0, 1, u);
        g.position.set(
          THREE.MathUtils.lerp(r.origin.x, r.apex.x, e),
          THREE.MathUtils.lerp(r.origin.y, r.apex.y, Math.sin(u * Math.PI * 0.5)),
          THREE.MathUtils.lerp(r.origin.z, r.apex.z, e),
        );
        tmp.setFromAxisAngle(r.axis, r.spin * 0.15 * e);
        g.quaternion.copy(r.q0).multiply(tmp);
      } else {
        const u = (t - LIFT_END) / (1 - LIFT_END);
        const p = 1 - Math.pow(1 - u, 2.2);
        g.position.set(
          THREE.MathUtils.lerp(r.apex.x, r.to.x, p),
          r.to.y + heightAbove(u, r.apex.y - r.to.y, bounce),
          THREE.MathUtils.lerp(r.apex.z, r.to.z, p),
        );
        tmp.setFromAxisAngle(r.axis, r.spin * (0.15 + 0.85 * (1 - Math.pow(1 - u, 2))));
        g.quaternion.copy(r.q0).multiply(tmp).slerp(r.qf, smoothstep(0.55, 0.96, u));
        if (t >= 1) {
          g.position.copy(r.to);
          g.quaternion.copy(r.qf);
        }
      }
    } else {
      // outcome shown changed without a throw (e.g. another event pair): turn to it
      g.quaternion.slerp(restRef.current, 1 - Math.exp(-9 * dt));
    }
    const s = g.scale.x + ((hovered ? 1.08 : 1) - g.scale.x) * Math.min(1, dt * 12);
    g.scale.setScalar(s);
  });

  return (
    <group ref={group} position={home}>
      {children}
    </group>
  );
};
