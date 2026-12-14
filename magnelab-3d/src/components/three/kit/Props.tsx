import React, { useEffect, useMemo } from 'react';
import type { ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../textures';
import { canvasTexture, FONT, redraw } from './canvasTex';

/* ============================================================================
 * Shared lab props (PBR): bench, retort stand (statif), DC/AC power supply
 * with a live 7-segment-style display, 1.5 V battery, digital multimeter,
 * incandescent bulb, paperclip / nail, alligator clip. Origins sit on y = 0.
 * ========================================================================== */

export const BENCH_TOP = 0.9;

/** Lab bench: epoxy top + steel frame. Everything else stands on y = BENCH_TOP. */
export const LabBench: React.FC<{ width?: number; depth?: number } & ThreeElements['group']> = ({ width = 9, depth = 4.2, ...rest }) => (
  <group {...rest}>
    <RoundedBox args={[width, 0.08, depth]} radius={0.03} smoothness={3} position={[0, BENCH_TOP - 0.04, 0]} receiveShadow castShadow>
      <PbrMaterial tex="bench_top" repeat={[width / 2.2, depth / 2.2]} roughness={0.55} normalScale={0.3} />
    </RoundedBox>
    <mesh position={[0, BENCH_TOP - 0.16, 0]} receiveShadow>
      <boxGeometry args={[width - 0.2, 0.16, depth - 0.2]} />
      <PbrMaterial tex="aluminum" repeat={[4, 1]} metalness={0.9} roughness={0.4} color="#cbd5e1" />
    </mesh>
    {[
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([sx, sz]) => (
      <mesh key={`${sx}${sz}`} position={[sx * (width / 2 - 0.25), (BENCH_TOP - 0.24) / 2, sz * (depth / 2 - 0.25)]} castShadow receiveShadow>
        <boxGeometry args={[0.1, BENCH_TOP - 0.24, 0.1]} />
        <PbrMaterial tex="aluminum" metalness={0.9} roughness={0.35} color="#94a3b8" />
      </mesh>
    ))}
  </group>
);

/** Retort stand: heavy base, vertical rod, horizontal arm at `armY` pointing +X with length `arm`. */
export const Statif: React.FC<{ height?: number; armY?: number; arm?: number } & ThreeElements['group']> = ({ height = 2.2, armY = 2, arm = 0.9, ...rest }) => (
  <group {...rest}>
    <RoundedBox args={[0.9, 0.07, 0.55]} radius={0.02} smoothness={2} position={[0.15, 0.035, 0]} castShadow receiveShadow>
      <PbrMaterial tex="steel" metalness={0.8} roughness={0.45} />
    </RoundedBox>
    <mesh position={[-0.15, height / 2, 0]} castShadow>
      <cylinderGeometry args={[0.025, 0.025, height, 16]} />
      <PbrMaterial tex="soft_iron" metalness={1} roughness={0.25} />
    </mesh>
    <mesh position={[-0.15, armY, 0]} castShadow>
      <boxGeometry args={[0.09, 0.09, 0.09]} />
      <PbrMaterial tex="steel" metalness={0.8} roughness={0.4} />
    </mesh>
    <mesh position={[-0.15 + arm / 2, armY, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.018, 0.018, arm, 12]} />
      <PbrMaterial tex="soft_iron" metalness={1} roughness={0.25} />
    </mesh>
  </group>
);

function lcd(ctx: CanvasRenderingContext2D, w: number, h: number, text: string, unit: string, color: string) {
  ctx.fillStyle = '#0d1f17';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = color;
  ctx.font = `700 ${h * 0.62}px "DSEG7 Classic", "Courier New", monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w * 0.8, h * 0.54);
  ctx.font = `700 ${h * 0.32}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(unit, w * 0.83, h * 0.58);
}

/** Live LCD/LED readout plane (w × h world units), facing +Z. */
export const Readout: React.FC<{ text: string; unit: string; w?: number; h?: number; color?: string } & ThreeElements['group']> = ({ text, unit, w = 0.5, h = 0.18, color = '#6ee7b7', ...rest }) => {
  const tex = useMemo(() => canvasTexture(512, Math.round(512 * (h / w)), (c, W, H) => lcd(c, W, H, '', '', color)), [w, h, color]);
  useEffect(() => {
    redraw(tex, (c, W, H) => lcd(c, W, H, text, unit, color));
  }, [tex, text, unit, color]);
  return (
    <group {...rest}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
};

/** Bench power supply, front faces +Z. `mode` shows DC / AC lamp. */
export const PowerSupply: React.FC<{ volts: number; amps?: number; mode?: 'DC' | 'AC'; on?: boolean } & ThreeElements['group']> = ({ volts, amps, mode = 'DC', on = true, ...rest }) => (
  <group {...rest}>
    <RoundedBox args={[1.2, 0.62, 0.8]} radius={0.04} smoothness={3} position={[0, 0.31, 0]} castShadow receiveShadow>
      <meshPhysicalMaterial color="#e2e8f0" roughness={0.45} clearcoat={0.4} />
    </RoundedBox>
    <mesh position={[0, 0.31, 0.401]}>
      <planeGeometry args={[1.12, 0.54]} />
      <PbrMaterial tex="bakelite" roughness={0.5} />
    </mesh>
    <Readout position={[-0.25, 0.42, 0.405]} text={on ? volts.toFixed(1) : '--'} unit="V" w={0.5} h={0.17} />
    {amps !== undefined && <Readout position={[-0.25, 0.22, 0.405]} text={on ? (Math.abs(amps) < 1 ? amps.toFixed(3) : amps.toFixed(2)) : '--'} unit="A" w={0.5} h={0.17} color="#fca5a5" />}
    {(['DC', 'AC'] as const).map((m, i) => (
      <mesh key={m} position={[0.22 + i * 0.14, 0.45, 0.41]}>
        <circleGeometry args={[0.03, 16]} />
        <meshBasicMaterial color={mode === m && on ? (m === 'DC' ? '#22c55e' : '#f59e0b') : '#334155'} toneMapped={false} />
      </mesh>
    ))}
    {[0.25, 0.45].map((x, i) => (
      <group key={x} position={[x, 0.18, 0.43]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.04, 0.045, 0.06, 18]} />
          <meshStandardMaterial color={i === 0 ? '#dc2626' : '#111827'} roughness={0.35} />
        </mesh>
      </group>
    ))}
  </group>
);

/** AA 1.5 V battery lying along X, + terminal at +X. */
export const Battery: React.FC<ThreeElements['group']> = (props) => (
  <group {...props}>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
      <cylinderGeometry args={[0.07, 0.07, 0.48, 32]} />
      <meshPhysicalMaterial color="#111827" roughness={0.35} clearcoat={0.8} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 2]} position={[0.12, 0, 0]}>
      <cylinderGeometry args={[0.0705, 0.0705, 0.22, 32]} />
      <meshPhysicalMaterial color="#d97706" roughness={0.3} metalness={0.3} clearcoat={0.8} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 2]} position={[0.255, 0, 0]}>
      <cylinderGeometry args={[0.025, 0.025, 0.03, 16]} />
      <PbrMaterial tex="nickel" metalness={1} roughness={0.2} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.243, 0, 0]}>
      <cylinderGeometry args={[0.06, 0.06, 0.008, 24]} />
      <PbrMaterial tex="nickel" metalness={1} roughness={0.2} />
    </mesh>
  </group>
);

/** Small incandescent bulb on a socket; `glow` 0..1 lights the filament (bloom). */
export const Bulb: React.FC<{ glow: number } & ThreeElements['group']> = ({ glow, ...rest }) => (
  <group {...rest}>
    <mesh position={[0, 0.05, 0]} castShadow>
      <cylinderGeometry args={[0.09, 0.1, 0.1, 24]} />
      <PbrMaterial tex="bakelite" roughness={0.5} />
    </mesh>
    <mesh position={[0, 0.14, 0]}>
      <cylinderGeometry args={[0.05, 0.055, 0.08, 20]} />
      <PbrMaterial tex="aluminum" metalness={1} roughness={0.3} />
    </mesh>
    <mesh position={[0, 0.27, 0]}>
      <sphereGeometry args={[0.1, 28, 20]} />
      {/* plain clear-coated glass (no transmission → no second scene pass, keeps draw calls in budget) */}
      <meshPhysicalMaterial color="#fffdf5" roughness={0.05} clearcoat={1} transparent opacity={0.4} depthWrite={false} emissive="#ffcf70" emissiveIntensity={glow * 1.4} />
    </mesh>
    <mesh position={[0, 0.26, 0]}>
      <torusGeometry args={[0.025, 0.004, 6, 16]} />
      <meshBasicMaterial color={glow > 0.02 ? new THREE.Color('#ffd27a').multiplyScalar(1 + glow * 6) : '#57534e'} toneMapped={false} />
    </mesh>
    {glow > 0.05 && <pointLight position={[0, 0.27, 0]} intensity={glow * 1.6} distance={2.2} color="#ffcf7a" />}
  </group>
);

/** Steel paperclip lying flat (≈0.32 long), centred. */
export const Paperclip: React.FC<ThreeElements['group']> = (props) => {
  const geom = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const loop = (cx: number, r: number, a0: number, a1: number) => {
      for (let i = 0; i <= 10; i++) {
        const a = a0 + ((a1 - a0) * i) / 10;
        pts.push(new THREE.Vector3(cx + Math.cos(a) * r, 0, Math.sin(a) * r));
      }
    };
    pts.push(new THREE.Vector3(-0.08, 0, 0.03));
    loop(0.11, 0.045, Math.PI / 2, -Math.PI / 2);
    loop(-0.12, 0.035, -Math.PI / 2, -Math.PI * 1.5);
    pts.push(new THREE.Vector3(0.08, 0, 0.035));
    loop(0.08, 0.025, Math.PI / 2, -Math.PI / 2);
    pts.push(new THREE.Vector3(-0.05, 0, -0.025));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.007, 6, false);
  }, []);
  return (
    <group {...props}>
      <mesh geometry={geom} castShadow>
        <PbrMaterial tex="nickel" metalness={1} roughness={0.25} />
      </mesh>
    </group>
  );
};

/** Iron nail along +X (head at −X), length L. */
export const Nail: React.FC<{ length?: number } & ThreeElements['group']> = ({ length = 0.6, ...rest }) => (
  <group {...rest}>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.018, 0.018, length * 0.9, 12]} />
      <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
    </mesh>
    <mesh rotation={[0, 0, -Math.PI / 2]} position={[length * 0.5, 0, 0]} castShadow>
      <coneGeometry args={[0.018, length * 0.1, 12]} />
      <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 2]} position={[-length * 0.45, 0, 0]} castShadow>
      <cylinderGeometry args={[0.045, 0.045, 0.014, 18]} />
      <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
    </mesh>
  </group>
);
