import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LIQUID_RENDER_ORDER } from '../labGlassware';

/* ============================================================================
 * Heat test timeline for the 3-container comparator.
 *   0   – 1.2 s  step 0  Nyalakan pembakar (burners ignite)
 *   1.2 – 4.0 s  step 1  Panaskan (thermometers climb)
 *   4.0 – 11  s  step 2  Amati perubahan (boiling, evaporation, melting)
 *   11  s +      step 3  Kesimpulan (result tags)
 * ========================================================================== */

export const HEAT_IGNITE = 1.2;
export const HEAT_CHANGE = 4.0;
export const HEAT_END = 11.0;

export const HEAT_STEPS = ['Nyalakan pembakar', 'Panaskan wadah', 'Amati perubahan', 'Kesimpulan'] as const;

export function heatStepAt(t: number) {
  if (t < HEAT_IGNITE) return 0;
  if (t < HEAT_CHANGE) return 1;
  if (t < HEAT_END) return 2;
  return 3;
}

const smooth = (a: number, b: number, x: number) => {
  const u = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/** Progress 0..1 of the "observe changes" phase. */
export const changeProgress = (t: number) => THREE.MathUtils.clamp((t - HEAT_CHANGE) / (HEAT_END - HEAT_CHANGE), 0, 1);

/**
 * Displayed temperature. Water-containing samples climb to 100 C and stay there while they boil
 * (the boiling plateau); once all water has gone the dry residue heats further.
 */
export function heatTemperature(t: number, kind: 'water' | 'solid' | 'gas', waterGoneAt?: number) {
  if (kind === 'water') {
    const climb = 25 + 75 * smooth(HEAT_IGNITE, HEAT_CHANGE + 0.4, t);
    if (waterGoneAt !== undefined && t > waterGoneAt) return 100 + 140 * smooth(waterGoneAt, HEAT_END + 1, t);
    return climb;
  }
  const top = kind === 'solid' ? 250 : 140;
  return 25 + (top - 25) * smooth(HEAT_IGNITE, HEAT_END, t);
}

/** Heat clock: restarts whenever `resetKey` changes; publishes at 10 Hz and stops after the end. */
export function useHeatClock(active: boolean, resetKey: string) {
  const [t, setT] = useState(0);
  const start = useRef<number | null>(null);
  const last = useRef(-1);
  useEffect(() => {
    start.current = null;
    last.current = -1;
    setT(0);
  }, [active, resetKey]);
  useFrame(({ clock }) => {
    if (!active) return;
    if (start.current === null) start.current = clock.getElapsedTime();
    const e = clock.getElapsedTime() - start.current;
    const q = Math.min(HEAT_END + 1, Math.floor(e * 10) / 10);
    if (q !== last.current) {
      last.current = q;
      setT(q);
    }
  });
  return t;
}

/** Red-hot glow on the wire gauze centre. */
export const GauzeGlow: React.FC<{ position: [number, number, number]; strength: number }> = ({ position, strength }) => {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,150,60,1)');
    g.addColorStop(0.45, 'rgba(255,70,20,0.6)');
    g.addColorStop(1, 'rgba(255,40,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const ref = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.opacity = strength * (0.85 + 0.15 * Math.sin(clock.getElapsedTime() * 9));
  });
  if (strength <= 0.01) return null;
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.25, 1.25]} />
      <meshBasicMaterial ref={ref} map={tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  );
};

/** Boiling: vapour bubbles nucleate on the hot floor and rise through the liquid. */
export const BoilBubbles: React.FC<{ floor: number; level: number; radius: number; intensity: number }> = ({ floor, level, radius, intensity }) => {
  const N = 70;
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(
    () =>
      Array.from({ length: N }, (_, i) => {
        const a = (i * 2.399) % (Math.PI * 2);
        const r = Math.sqrt(((i * 0.618) % 1) * 0.9) * radius;
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, sp: 0.7 + ((i * 0.37) % 1) * 0.9, off: (i * 0.731) % 1, s: 0.025 + ((i * 0.53) % 1) * 0.035 };
      }),
    [radius],
  );
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.getElapsedTime();
    const span = Math.max(0, level - floor - 0.02);
    const live = Math.round(intensity * N);
    for (let i = 0; i < N; i++) {
      const b = seeds[i];
      const p = (t * b.sp + b.off) % 1;
      o.position.set(b.x + Math.sin(t * 7 + i) * 0.012, floor + 0.02 + p * span, b.z);
      o.scale.setScalar(i < live && span > 0.04 ? b.s * (0.5 + p * 0.9) : 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false} renderOrder={LIQUID_RENDER_ORDER + 1}>
      <sphereGeometry args={[1, 10, 8]} />
      <meshPhysicalMaterial color="#ffffff" transparent opacity={0.55} roughness={0} clearcoat={1} ior={1.1} depthWrite={false} />
    </instancedMesh>
  );
};

/** Molten sulfur puddle (S melts at 115 C into an amber-red liquid). */
export const MoltenSulfur: React.FC<{ floor: number; radius: number; melt: number }> = ({ floor, radius, melt }) => {
  if (melt <= 0.02) return null;
  const h = 0.015 + melt * 0.07;
  return (
    <mesh position={[0, floor + h / 2, 0]} receiveShadow>
      <cylinderGeometry args={[radius * (0.55 + melt * 0.4), radius * (0.55 + melt * 0.42), h, 48]} />
      <meshPhysicalMaterial color="#c2561a" emissive="#7a2205" emissiveIntensity={0.35 * melt} roughness={0.08} clearcoat={1} clearcoatRoughness={0.05} />
    </mesh>
  );
};
