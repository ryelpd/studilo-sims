import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { canvasTexture, FONT, redraw } from '../../kit/canvasTex';
import { live } from '../../../../store/induksiStore';
import { fmt } from '../../../../science/induksi';

/* ============================================================================
 * Bench oscilloscope (powder-coated steel case, bakelite front panel, aluminium
 * knobs, BNC input) with a live phosphor screen: a CanvasTexture redrawn
 * ~30×/s from the machine's ε(t) ring buffer (roll mode, newest sample on the
 * right). Fixed V/div and time/div per machine so a faster rotor visibly
 * gives a taller AND denser wave. Front faces +Z, origin = bottom centre.
 * ========================================================================== */

export interface ScopeSetup {
  /** volts per division (8 vertical divisions) */
  vdiv: number;
  /** seconds per division (10 horizontal divisions) */
  tdiv: number;
  label: string;
  /** frequency (Hz) and peak (V) shown in the status line */
  info: () => { f: number; peak: number };
}

const W = 1.6;
const H = 1.0;
const D = 0.95;
const SCREEN_W = 0.88;
const SCREEN_H = 0.66;
const TEX_W = 640;
const TEX_H = 480;

function draw(ctx: CanvasRenderingContext2D, w: number, h: number, s: ScopeSetup) {
  ctx.fillStyle = '#04120d';
  ctx.fillRect(0, 0, w, h);
  const top = h * 0.1;
  const gh = h * 0.8;
  const gw = w;
  // graticule
  ctx.strokeStyle = 'rgba(110,255,190,0.13)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 10; i++) {
    ctx.beginPath();
    ctx.moveTo((gw * i) / 10, top);
    ctx.lineTo((gw * i) / 10, top + gh);
    ctx.stroke();
  }
  for (let j = 0; j <= 8; j++) {
    ctx.beginPath();
    ctx.moveTo(0, top + (gh * j) / 8);
    ctx.lineTo(gw, top + (gh * j) / 8);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(110,255,190,0.32)';
  ctx.beginPath();
  ctx.moveTo(0, top + gh / 2);
  ctx.lineTo(gw, top + gh / 2);
  ctx.moveTo(gw / 2, top);
  ctx.lineTo(gw / 2, top + gh);
  ctx.stroke();
  for (let i = 0; i <= 50; i++) {
    ctx.beginPath();
    ctx.moveTo((gw * i) / 50, top + gh / 2 - 5);
    ctx.lineTo((gw * i) / 50, top + gh / 2 + 5);
    ctx.stroke();
  }
  // zero marker
  ctx.fillStyle = 'rgba(110,255,190,0.7)';
  ctx.font = `700 ${h * 0.04}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('0 V', 6, top + gh / 2 - 14);

  // trace (roll mode)
  const sc = live.scope;
  const win = s.tdiv * 10;
  const tNow = live.simT;
  const N = sc.t.length;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, top, gw, gh);
  ctx.clip();
  ctx.strokeStyle = '#8dffc4';
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(80,255,170,0.85)';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  let first = true;
  for (let k = 0; k < sc.n; k++) {
    const idx = (sc.i - 1 - k + N) % N;
    const age = tNow - sc.t[idx];
    if (age > win) break;
    const x = gw * (1 - age / win);
    const y = top + gh / 2 - (sc.e[idx] / s.vdiv) * (gh / 8);
    if (first) {
      ctx.moveTo(x, y);
      first = false;
    } else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();

  // status lines
  const { f, peak } = s.info();
  ctx.fillStyle = '#c8ffe2';
  ctx.font = `700 ${h * 0.05}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(`CH1  ${fmt(s.vdiv, 0)} V/div`, 12, h * 0.05);
  ctx.textAlign = 'right';
  ctx.fillText(`${fmt(s.tdiv * 1000, 0)} ms/div`, w - 12, h * 0.05);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8dffc4';
  ctx.fillText(s.label, 12, h * 0.95);
  ctx.textAlign = 'right';
  ctx.fillText(`f = ${fmt(f, 1)} Hz   ε̂ = ${fmt(peak, 2)} V`, w - 12, h * 0.95);
}

export const Oscilloscope: React.FC<{ setup: ScopeSetup; onSelect?: () => void } & ThreeElements['group']> = ({ setup, onSelect, ...rest }) => {
  const tex = useMemo(() => canvasTexture(TEX_W, TEX_H, (c, w, h) => draw(c, w, h, setup)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const setupRef = useRef(setup);
  setupRef.current = setup;
  const acc = useRef(1);
  useEffect(() => () => tex.dispose(), [tex]);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 1 / 30) return;
    acc.current = 0;
    redraw(tex, (c, w, h) => draw(c, w, h, setupRef.current));
  });
  const knobs = useRef<THREE.InstancedMesh>(null);
  const knobPos = useMemo(
    () => [
      [0.47, 0.7, 0.07],
      [0.66, 0.7, 0.07],
      [0.47, 0.5, 0.055],
      [0.66, 0.5, 0.055],
      [0.47, 0.32, 0.045],
      [0.66, 0.32, 0.045],
    ],
    [],
  );
  useEffect(() => {
    const m = new THREE.Matrix4();
    knobPos.forEach(([x, y, r], i) => {
      m.compose(new THREE.Vector3(x, y, D / 2 + 0.035), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(r / 0.05, 1, r / 0.05));
      knobs.current?.setMatrixAt(i, m);
    });
    if (knobs.current) knobs.current.instanceMatrix.needsUpdate = true;
  }, [knobPos]);
  const sx = -W / 2 + 0.08 + SCREEN_W / 2;
  return (
    <group {...rest}>
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.();
        }}
      >
        {/* case */}
        <RoundedBox args={[W, H, D]} radius={0.05} smoothness={3} position={[0, H / 2 + 0.04, 0]} castShadow receiveShadow>
          <PbrMaterial tex="induksi_powder" repeat={[1.6, 1]} roughness={0.62} metalness={0.15} clearcoat={0.2} clearcoatRoughness={0.5} />
        </RoundedBox>
        {/* front panel */}
        <RoundedBox args={[W - 0.06, H - 0.06, 0.04]} radius={0.015} smoothness={2} position={[0, H / 2 + 0.04, D / 2]} receiveShadow>
          <PbrMaterial tex="bakelite" repeat={[1.5, 1]} roughness={0.5} />
        </RoundedBox>
        {/* screen bezel + phosphor */}
        <RoundedBox args={[SCREEN_W + 0.07, SCREEN_H + 0.07, 0.03]} radius={0.02} smoothness={2} position={[sx, 0.06 + H / 2 + 0.02, D / 2 + 0.025]}>
          <meshStandardMaterial color="#111418" roughness={0.35} metalness={0.4} />
        </RoundedBox>
        <mesh position={[sx, 0.06 + H / 2 + 0.02, D / 2 + 0.042]}>
          <planeGeometry args={[SCREEN_W, SCREEN_H]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        <mesh position={[sx, 0.06 + H / 2 + 0.02, D / 2 + 0.046]}>
          <planeGeometry args={[SCREEN_W, SCREEN_H]} />
          <meshPhysicalMaterial color="#ffffff" transparent opacity={0.08} roughness={0.05} clearcoat={1} envMapIntensity={1.6} depthWrite={false} />
        </mesh>
        {/* knobs */}
        <instancedMesh ref={knobs} args={[undefined, undefined, knobPos.length]} castShadow position={[0, 0, 0]}>
          <cylinderGeometry args={[0.05, 0.054, 0.06, 28]} />
          <PbrMaterial tex="aluminum" metalness={1} roughness={0.3} />
        </instancedMesh>
        {/* BNC input + power button */}
        <mesh position={[0.56, 0.16, D / 2 + 0.04]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.07, 20]} />
          <PbrMaterial tex="nickel" metalness={1} roughness={0.2} />
        </mesh>
        <mesh position={[0.36, 0.16, D / 2 + 0.03]}>
          <boxGeometry args={[0.08, 0.05, 0.03]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
        {/* carry handle */}
        <mesh position={[0, H + 0.075, 0.3]} rotation={[-Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.45, 0.025, 10, 40, Math.PI]} />
          <PbrMaterial tex="aluminum" metalness={1} roughness={0.35} />
        </mesh>
      </group>
    </group>
  );
};

export const SCOPE_DIMS = { W, H, D };
