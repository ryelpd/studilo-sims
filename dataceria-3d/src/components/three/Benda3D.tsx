import React, { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { MATERIAL, geometri, tinggi, type ModelId } from './model';
import { NAIK, meja } from './Panggung3D';

/* One object on the table. It moves by itself to each new pose (a jump with one turn), without React re-renders. */

export interface Pose3 {
  /** artboard point where the object stands */
  x: number;
  y: number;
  /** size: 1 = 100 artboard units */
  s: number;
  yaw?: number;
}
/** Where an object must stand so that its picture is centred on (x, y). */
export const tengah = (id: ModelId, x: number, y: number, s: number): Pose3 => ({ x, y: y + (tinggi(id) * s * NAIK) / 2, s });

const bayang = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    r.addColorStop(0, 'rgba(42,28,12,0.5)');
    r.addColorStop(0.55, 'rgba(42,28,12,0.22)');
    r.addColorStop(1, 'rgba(42,28,12,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    return (t = new THREE.CanvasTexture(c));
  };
})();

export interface Benda3DProps {
  id: ModelId;
  to: Pose3;
  /** first pose, for an object that appears in flight */
  from?: Pose3;
  /** gone once it has arrived (it became a picture) */
  hilang?: boolean;
  /** follow `to` at once, held up in the air (being dragged) */
  pegang?: boolean;
  delay?: number;
  dur?: number;
  /** a new value makes it hop on the spot */
  lompat?: number;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const Benda3D: React.FC<Benda3DProps> = ({ id, to, from, hilang = false, pegang = false, delay = 0, dur = 0.62, lompat }) => {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Mesh>(null);
  const alas = useRef<THREE.Mesh>(null);
  const { invalidate } = useThree();
  const st = useRef<{ cur: Required<Pose3>; a: Required<Pose3>; b: Required<Pose3>; t: number; wait: number; hop: number; held: boolean } | null>(null);
  const full = (p: Pose3): Required<Pose3> => ({ yaw: 0, ...p });
  if (!st.current) {
    const p = full(from ?? to);
    st.current = { cur: p, a: p, b: p, t: 1, wait: 0, hop: 1, held: false };
  }
  const tampil = (p: Required<Pose3>, h: number, spin: number, squash = 1) => {
    if (!root.current || !body.current || !alas.current) return;
    root.current.position.set(...meja(p.x, p.y));
    body.current.position.y = h;
    body.current.rotation.y = p.yaw + spin;
    body.current.scale.set(p.s / Math.sqrt(squash), p.s * squash, p.s / Math.sqrt(squash));
    alas.current.scale.setScalar(p.s * (1 + h * 0.25));
    (alas.current.material as THREE.MeshBasicMaterial).opacity = 0.85 / (1 + h * 2.2);
  };
  const seen = useRef(lompat);
  useLayoutEffect(() => {
    const s = st.current!;
    const b = full(to);
    const lain = b.x !== s.b.x || b.y !== s.b.y || b.s !== s.b.s || b.yaw !== s.b.yaw;
    if (pegang) {
      s.cur = s.a = s.b = b;
      s.t = 1;
      s.held = true;
      root.current!.visible = true;
      tampil(b, 0.55, 0);
    } else if (lain && hilang && s.t >= 1 && !root.current!.visible) {
      s.cur = s.a = s.b = b; // already a picture: follow the layout unseen
    } else if (lain || s.held) {
      s.held = false;
      s.a = { ...s.cur };
      s.b = b;
      s.t = 0;
      s.wait = delay;
      root.current!.visible = true;
    } else if (s.t >= 1) {
      tampil(s.b, 0, 0);
      root.current!.visible = !hilang;
    }
    if (lompat !== seen.current) {
      seen.current = lompat;
      s.hop = 0;
    }
    invalidate();
  });
  useFrame((_, raw) => {
    const s = st.current!;
    const dt = Math.min(raw, 0.12);
    if (s.t < 1) {
      if (s.wait > 0) s.wait -= dt;
      else {
        s.t = Math.min(1, s.t + dt / dur);
        const k = ease(s.t);
        const m = (p: number, q: number) => p + (q - p) * k;
        s.cur = { x: m(s.a.x, s.b.x), y: m(s.a.y, s.b.y), s: m(s.a.s, s.b.s), yaw: m(s.a.yaw, s.b.yaw) };
        const jauh = Math.hypot(s.a.x - s.b.x, s.a.y - s.b.y);
        tampil(s.cur, Math.min(1.5, 0.25 + jauh / 420) * 4 * k * (1 - k), jauh > 60 ? k * Math.PI * 2 : 0);
        if (s.t >= 1 && hilang) root.current!.visible = false;
      }
      invalidate();
    } else if (s.hop < 1) {
      s.hop = Math.min(1, s.hop + dt / 0.55);
      const h = Math.max(0, Math.sin(Math.min(1, s.hop / 0.7) * Math.PI)) * 0.42;
      tampil(s.b, h, 0, s.hop > 0.7 ? 1 - 0.14 * Math.sin(((s.hop - 0.7) / 0.3) * Math.PI) : 1 + h * 0.12);
      invalidate();
    }
  });
  return (
    <group ref={root}>
      <mesh ref={alas} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} renderOrder={-1}>
        <planeGeometry args={[1.05, 0.85]} />
        <meshBasicMaterial map={bayang()} transparent depthWrite={false} />
      </mesh>
      <mesh ref={body} geometry={geometri(id)} material={MATERIAL} castShadow receiveShadow />
    </group>
  );
};
