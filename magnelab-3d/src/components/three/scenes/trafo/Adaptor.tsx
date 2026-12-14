import React, { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import type { ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial, usePbrMaps } from '../../textures';
import { BENCH_TOP, LabBench } from '../../kit/Props';
import { canvasTexture, FONT, redraw } from '../../kit/canvasTex';
import { useUi } from '../../../../store/uiStore';
import { useTrafo } from '../../../../store/trafoStore';
import { adaptor, fmt } from '../../../../science/trafo';
import { AcClock, FluxPath, LaminatedCore, Lead, Winding } from './parts';

/* ============================================================================
 * 4B · Kasus 2 — Adaptor & charger (model diperbesar, cutaway):
 * wall socket 220 V → plug pins → iron-core step-down transformer (Np, Ns)
 * → diode bridge + smoothing capacitor on a PCB → DC output cable → phone.
 * X-ray shows the full housing as tinted glass; B overlay shows the flux.
 * ========================================================================== */

const Y = BENCH_TOP;
const AX = -0.2; // adaptor centre x
const HW = 1.9; // housing width (x)
const HH = 1.2; // housing height
const HD = 1.15; // housing depth (z)

const Socket: React.FC<ThreeElements['group']> = (props) => (
  <group {...props}>
    {/* wall panel */}
    <RoundedBox args={[1.3, 1.7, 0.12]} radius={0.03} smoothness={2} position={[0, 0.85, 0]} castShadow receiveShadow>
      <PbrMaterial tex="concrete" repeat={[0.8, 1]} color="#f4efe6" roughness={0.9} />
    </RoundedBox>
    <RoundedBox args={[0.62, 0.62, 0.06]} radius={0.06} smoothness={3} position={[0, 0.95, 0.08]} castShadow>
      <meshPhysicalMaterial color="#f8fafc" roughness={0.3} clearcoat={0.6} />
    </RoundedBox>
    <mesh position={[0, 0.95, 0.105]} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.22, 0.22, 0.02, 40]} />
      <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
    </mesh>
  </group>
);

const Phone: React.FC<{ volts: number; amps: number } & ThreeElements['group']> = ({ volts, amps, ...rest }) => {
  const tex = useMemo(() => canvasTexture(256, 512, () => {}), []);
  useEffect(() => {
    redraw(tex, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0f172a');
      g.addColorStop(1, '#1e3a5f');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#86efac';
      ctx.lineWidth = 10;
      ctx.strokeRect(w * 0.3, h * 0.3, w * 0.4, h * 0.3);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(w * 0.42, h * 0.27, w * 0.16, h * 0.03);
      ctx.fillRect(w * 0.33, h * 0.47, w * 0.34, h * 0.1);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `700 ${h * 0.06}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Mengisi daya', w / 2, h * 0.7);
      ctx.font = `600 ${h * 0.05}px ${FONT}`;
      ctx.fillStyle = '#93c5fd';
      ctx.fillText(`${fmt(volts)} V · ${fmt(amps)} A`, w / 2, h * 0.78);
    });
  }, [tex, volts, amps]);
  return (
    <group {...rest}>
      <RoundedBox args={[0.42, 0.04, 0.84]} radius={0.018} smoothness={3} position={[0, 0.02, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#1f2937" roughness={0.25} metalness={0.4} clearcoat={1} />
      </RoundedBox>
      <mesh position={[0, 0.041, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.38, 0.78]} />
        <meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.7} roughness={0.08} />
      </mesh>
    </group>
  );
};

/** Diode (black body, silver cathode band) lying along X. */
const Diode: React.FC<ThreeElements['group']> = (props) => (
  <group {...props}>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.03, 0.03, 0.12, 14]} />
      <meshPhysicalMaterial color="#111827" roughness={0.3} clearcoat={0.6} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 2]} position={[0.045, 0, 0]}>
      <cylinderGeometry args={[0.031, 0.031, 0.018, 14]} />
      <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.3} />
    </mesh>
    <mesh rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.005, 0.005, 0.24, 6]} />
      <PbrMaterial tex="nickel" metalness={1} roughness={0.3} />
    </mesh>
  </group>
);

const Abs: React.FC<{ ghost?: boolean }> = ({ ghost }) => {
  const m = usePbrMaps('bakelite', [1, 1]);
  return <meshPhysicalMaterial normalMap={m.normalMap} roughnessMap={m.roughnessMap} color="#e9ecef" roughness={0.55} clearcoat={0.3} transparent={ghost} opacity={ghost ? 0.16 : 1} depthWrite={!ghost} />;
};

export const AdaptorDiorama: React.FC = () => {
  const ad = useTrafo((s) => s.ad);
  const fieldLines = useUi((u) => u.fieldLines);
  const xray = useUi((u) => u.xray);
  const r = adaptor({ Vp: ad.Vp, Vs: ad.Vs, Np: ad.Np, Is: ad.Is, eta: ad.etaPct / 100 });
  const Ns = Math.max(1, Math.round(r.Ns));
  const base = Y + 0.06;
  const core = { w: 0.98, h: 0.9, d: 0.28, t: 0.17 };
  const cx = AX - 0.38;
  const coreY = base + 0.08;
  const coilY = coreY + core.h / 2;
  const limb = (core.w - core.t) / 2;
    const ampOf = (I: number) => THREE.MathUtils.clamp(0.35 + Math.log10(I + 1) * 1.2, 0.2, 1);

  return (
    <>
      <SceneCamera target={[0.3, 1.42, 0.1]} dir={[0.12, 0.46, 1]} fit={[5.1, 2.2]} minDistance={2.5} maxDistance={20} />
      <AcClock />
      <LabBench width={8.4} depth={4.2} />
      <Socket position={[AX - HW / 2 - 0.62, Y, 0]} rotation={[0, Math.PI / 2, 0]} />

      {/* ---------- housing (cutaway: front wall and lid removed) ---------- */}
      <group position={[AX, 0, 0]}>
        <RoundedBox args={[HW, 0.06, HD]} radius={0.02} smoothness={2} position={[0, Y + 0.03, 0]} castShadow receiveShadow>
          <Abs />
        </RoundedBox>
        <RoundedBox args={[HW, HH, 0.06]} radius={0.02} smoothness={2} position={[0, Y + HH / 2, -HD / 2 + 0.03]} castShadow receiveShadow>
          <Abs />
        </RoundedBox>
        <RoundedBox args={[0.06, HH, HD]} radius={0.02} smoothness={2} position={[-HW / 2 + 0.03, Y + HH / 2, 0]} castShadow receiveShadow>
          <Abs />
        </RoundedBox>
        <RoundedBox args={[0.06, HH, HD]} radius={0.02} smoothness={2} position={[HW / 2 - 0.03, Y + HH / 2, 0]} castShadow receiveShadow>
          <Abs ghost={xray} />
        </RoundedBox>
        {xray && (
          <>
            <mesh position={[0, Y + HH / 2, HD / 2 - 0.03]}>
              <boxGeometry args={[HW, HH, 0.05]} />
              <meshPhysicalMaterial color="#334155" roughness={0.15} transparent opacity={0.16} depthWrite={false} />
            </mesh>
            <mesh position={[0, Y + HH - 0.03, 0]}>
              <boxGeometry args={[HW, 0.05, HD]} />
              <meshPhysicalMaterial color="#334155" roughness={0.15} transparent opacity={0.16} depthWrite={false} />
            </mesh>
          </>
        )}
        {/* plug pins out of the left wall into the socket */}
        {[-0.12, 0.12].map((z) => (
          <mesh key={z} position={[-HW / 2 - 0.25, Y + 0.95, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, 0.5, 16]} />
            <PbrMaterial tex="nickel" metalness={1} roughness={0.22} />
          </mesh>
        ))}
      </group>

      {/* ---------- transformer inside ---------- */}
      <LaminatedCore {...core} plates={12} position={[cx, coreY, 0.05]} />
      <Winding turns={ad.Np} div={14} height={0.44} rIn={0.13} rOut={0.2} cutAt={0.45} current={ampOf(r.Ip)} phase="cos" position={[cx - limb, coilY, 0.05]} />
      <Winding turns={Ns} div={4} height={0.44} rIn={0.13} rOut={0.2} cutAt={-0.45} current={ampOf(ad.Is)} phase="cos" position={[cx + limb, coilY, 0.05]} />
      {fieldLines && <FluxPath x0={-limb} y0={core.t / 2} x1={limb} y1={core.h - core.t / 2} amp={1} mode="ac" loops={1} position={[cx, coreY, 0.05]} />}

      {/* ---------- PCB: rectifier + capacitor ---------- */}
      <group position={[AX + 0.6, base, 0.05]}>
        <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.6, 0.03, 0.9]} />
          <PbrMaterial tex="trafo_pcb" repeat={[0.6, 0.9]} roughness={0.5} />
        </mesh>
        {[
          [-0.12, -0.25, 0],
          [0.12, -0.25, 0],
          [-0.12, -0.05, Math.PI],
          [0.12, -0.05, Math.PI],
        ].map(([x, z, ry], i) => (
          <Diode key={i} position={[x, 0.07, z]} rotation={[0, ry + Math.PI / 2, 0]} />
        ))}
        {/* electrolytic capacitor */}
        <group position={[0.02, 0.03, 0.25]}>
          <mesh position={[0, 0.17, 0]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 0.34, 32]} />
            <meshPhysicalMaterial color="#1e40af" roughness={0.3} clearcoat={0.8} />
          </mesh>
          <mesh position={[0, 0.345, 0]}>
            <cylinderGeometry args={[0.096, 0.096, 0.012, 32]} />
            <PbrMaterial tex="aluminum" metalness={1} roughness={0.3} />
          </mesh>
          <mesh position={[-0.09, 0.17, 0.02]} rotation={[0, -0.2, 0]}>
            <boxGeometry args={[0.03, 0.34, 0.03]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
          </mesh>
        </group>
        {/* LED */}
        <mesh position={[0.2, 0.08, 0.38]}>
          <sphereGeometry args={[0.035, 16, 12]} />
          <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={3} toneMapped={false} />
        </mesh>
      </group>
      {/* internal leads: secondary → PCB, PCB → output cable */}
      <Lead points={[[cx + limb + 0.1, coilY - 0.26, 0.28], [AX + 0.25, base + 0.12, 0.25], [AX + 0.46, base + 0.08, -0.15]]} color="#c2410c" radius={0.009} />
      <Lead points={[[cx + limb + 0.16, coilY - 0.26, 0.2], [AX + 0.3, base + 0.1, 0.0], [AX + 0.46, base + 0.08, -0.05]]} color="#c2410c" radius={0.009} />
      <Lead points={[[cx - limb - 0.1, coilY - 0.26, 0.28], [AX - HW / 2 + 0.25, base + 0.4, 0.1], [AX - HW / 2 + 0.06, Y + 0.95, 0.0]]} color="#c2410c" radius={0.009} />
      {/* output cable to phone */}
      <Lead points={[[AX + HW / 2 - 0.05, Y + 0.25, 0.3], [AX + HW / 2 + 0.4, Y + 0.12, 0.5], [1.5, Y + 0.03, 1.0], [2.0, Y + 0.03, 0.95], [2.15, Y + 0.025, 0.72]]} color="#111827" radius={0.022} />
      <Phone position={[2.25, Y, 0.15]} rotation={[0, -0.35, 0]} scale={1.35} volts={ad.Vs} amps={ad.Is} />

      {/* ---------- labels ---------- */}
      <Label3D position={[AX - HW / 2 - 0.6, Y + 1.85, 0]} side="center" small color="#b45309" title={`Stopkontak ${fmt(ad.Vp)} V AC`} sub={`Ip = ${fmt(r.Ip, 3)} A`} />
      <Label3D position={[cx - limb, coilY + 0.42, 0.05]} side="left" color="#b45309" title="Primer" sub={`Np = ${fmt(ad.Np, 4)} lilitan`} />
      <Label3D position={[cx + limb, coilY + 0.42, 0.05]} side="right" color="#0369a1" title="Sekunder" sub={`Ns ≈ ${fmt(r.Ns, 4)} lilitan`} />
      <Label3D position={[AX + 0.6, base + 0.55, 0.3]} side="right" small color="#334155" title="Penyearah + kapasitor" sub="AC → DC rata" />
      <Label3D position={[2.25, Y + 0.55, 0.15]} side="center" color="#15803d" title={`Keluaran ${fmt(ad.Vs)} V`} sub={`Ps = ${fmt(r.Ps)} W · Pp = ${fmt(r.Pp)} W`} />
      <Label3D position={[AX, Y + HH + 0.25, -HD / 2]} side="center" small color="#64748b" title="Model adaptor diperbesar" sub="rumah dibuka (cutaway)" />
    </>
  );
};
