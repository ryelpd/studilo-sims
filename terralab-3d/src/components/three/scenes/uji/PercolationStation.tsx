import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Label3D } from '../../Label3D';
import { SoilMaterial, useSoilMaps } from '../../textures';
import { GlassMaterial, Graduations, PlasticMaterial, RubberMaterial, SAMPLE_TEX, SelectPad, SteelMaterial, WaterMaterial, funnelGeometry, roundRect, useCanvasTexture, useDisposable, vesselGeometry, SampleTag, StationTitle } from './parts';
import { POUR_HIT, POUR_SEC, PERC_SPEED, getUji, setUji, sim, useUji } from '../../../../store/ujiStore';
import { SAMPLES, SAMPLE_IDS, percolation, stopwatch, type SampleId } from '../../../../science/soilTests';

/* ============================================================================
 * Stasiun 2 — Uji Porositas & Daya Serap Air (perkolasi): 4 funnels with
 * filter paper + soil on a ring stand, a 100 mL measuring cylinder under each.
 * "Tuang 100 mL Air": beakers pour, the stopwatch runs, water drips through at
 * sample-specific rates; passed vs retained water is read off.
 * ========================================================================== */

const SP = 0.95;
// collection cylinder
const R2 = 0.15;
const H2 = 1.0;
const FOOT2 = 0.04;
const BOT2 = FOOT2 + 0.03;
const ML_H = 0.8; // 100 mL height
// funnel (group origin = top of stem)
const FY = 1.22;
const CONE_H = 0.46;
const R_TOP = 0.34;
const R_STEM = 0.03;
const STEM = 0.24;
const RING_Y = 0.3; // local
const coneR = (y: number) => R_STEM + (y / CONE_H) * (R_TOP - R_STEM);
const SOIL_B = 0.1;
const SOIL_T = 0.28;
const HEAD_MAX = 0.13;
const PAPER_H = 0.36;

/** Mutable frustum (bottom at y=0) — vertices rewritten in place, no realloc. */
function makeFrustum() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 40, 1, false);
  const base = (g.attributes.position.array as Float32Array).slice();
  return { g, base };
}
function setFrustum(f: { g: THREE.BufferGeometry; base: Float32Array }, rb: number, rt: number, h: number) {
  const pos = f.g.attributes.position as THREE.BufferAttribute;
  const a = pos.array as Float32Array;
  for (let i = 0; i < a.length; i += 3) {
    const top = f.base[i + 1] > 0;
    const r = top ? rt : rb;
    a[i] = f.base[i] * r;
    a[i + 1] = top ? h : 0;
    a[i + 2] = f.base[i + 2] * r;
  }
  pos.needsUpdate = true;
  f.g.computeBoundingSphere();
}

export const PercolationStation: React.FC<{ focused: boolean }> = ({ focused }) => {
  const sample = useUji((s) => s.sample);
  const phase = useUji((s) => s.percPhase);
  const s = useUji((st) => st.percS);
  return (
    <group>
      <StationTitle station="perkolasi" title="2 · Uji Porositas & Daya Serap Air" sub={phase === 'idle' ? 'Tekan “Tuang 100 mL Air”' : `Stopwatch ${stopwatch(s)}${phase === 'done' ? ' · selesai' : ''}`} color="#1d4ed8" />
      <RingStand />
      {SAMPLE_IDS.map((id, i) => (
        <FunnelSet key={id} id={id} x={(i - 1.5) * SP} selected={sample === id} showLabels={focused} />
      ))}
      <Stopwatch3D position={[2.12, 0, 0.78]} />
    </group>
  );
};

const RingStand: React.FC = () => (
  <group>
    {[-1, 1].map((sx) => (
      <group key={sx} position={[sx * 1.98, 0, -0.42]}>
        <mesh position={[0, 0.015, 0.08]} castShadow receiveShadow>
          <boxGeometry args={[0.32, 0.03, 0.5]} />
          <meshStandardMaterial color="#3a4048" roughness={0.45} metalness={0.6} />
        </mesh>
        <mesh position={[0, 1.0, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 2.0, 16]} />
          <SteelMaterial />
        </mesh>
        {/* boss head clamp */}
        <mesh position={[0, FY + RING_Y, 0]} castShadow>
          <boxGeometry args={[0.07, 0.07, 0.07]} />
          <meshStandardMaterial color="#6b7280" roughness={0.4} metalness={0.7} />
        </mesh>
      </group>
    ))}
    <mesh position={[0, FY + RING_Y, -0.42]} rotation={[0, 0, Math.PI / 2]} castShadow>
      <cylinderGeometry args={[0.013, 0.013, 3.96, 12]} />
      <SteelMaterial />
    </mesh>
  </group>
);

const FunnelSet: React.FC<{ id: SampleId; x: number; selected: boolean; showLabels: boolean }> = ({ id, x, selected, showLabels }) => {
  const smp = SAMPLES[id];
  const vt = SAMPLE_TEX[id];
  const cyl = useDisposable(() => vesselGeometry(R2, H2, 0.01, 0.03, 0.012), []);
  const funnel = useDisposable(() => funnelGeometry(R_TOP, CONE_H, R_STEM, STEM, 0.01), []);
  const beakerG = useDisposable(() => vesselGeometry(0.13, 0.34, 0.01, 0.025, 0.012), []);
  const head = useMemo(makeFrustum, []);
  useEffect(() => () => head.g.dispose(), [head]);
  const soilFr = useMemo(() => {
    const f = makeFrustum();
    setFrustum(f, coneR(SOIL_B) - 0.016, coneR(SOIL_T) - 0.016, SOIL_T - SOIL_B);
    return f;
  }, []);
  useEffect(() => () => soilFr.g.dispose(), [soilFr]);

  const headMesh = useRef<THREE.Mesh>(null);
  const coll = useRef<THREE.Mesh>(null);
  const drops = useRef<THREE.InstancedMesh>(null);
  const stream = useRef<THREE.Mesh>(null);
  const beaker = useRef<THREE.Group>(null);
  const beakerWater = useRef<THREE.Mesh>(null);
  const pourStream = useRef<THREE.Mesh>(null);
  const wetSoil = useRef<THREE.MeshStandardMaterial>(null);
  const dropState = useMemo(() => Array.from({ length: 8 }, () => ({ y: -1, v: 0 })), []);
  const spawn = useRef(0);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const restPos = useMemo(() => new THREE.Vector3(0, 0, -0.85), []);
  const pourPos = useMemo(() => new THREE.Vector3(-0.36, FY + CONE_H + 0.22, 0.02), []);
  const tmpV = useMemo(() => new THREE.Vector3(), []);
  const baseCol = useMemo(() => new THREE.Color(vt.color), [vt.color]);

  useFrame((_, dt) => {
    const st = getUji();
    const running = st.percPhase !== 'idle';
    const s = running ? sim.percS : 0;
    const r = percolation(smp, s);
    const pourFrac = running ? THREE.MathUtils.clamp((sim.pourT - POUR_HIT) / 0.8, 0, 1) : 0;
    const headMl = running ? Math.min(r.head, 100 * pourFrac) : 0;
    // ponded water above the soil
    const hh = (headMl / 100) * HEAD_MAX;
    if (headMesh.current) {
      headMesh.current.visible = hh > 0.002;
      if (hh > 0.002) setFrustum(head, coneR(SOIL_T) - 0.014, coneR(SOIL_T + hh) - 0.014, hh);
    }
    if (wetSoil.current) {
      const wet = running ? Math.min(1, (r.passed + r.retained) / 60 + pourFrac * 0.3) : 0;
      wetSoil.current.color.copy(baseCol).multiplyScalar(1 - 0.38 * wet);
    }
    // collected water
    const lvl = (r.passed / 100) * ML_H;
    if (coll.current) {
      coll.current.visible = lvl > 0.002;
      coll.current.scale.y = Math.max(0.001, lvl);
      coll.current.position.y = BOT2 + lvl / 2;
    }
    const surf = BOT2 + lvl;
    // drips / stream from the stem tip
    const tipY = FY - STEM;
    const flowReal = r.flow * PERC_SPEED; // mL per real second
    if (stream.current) {
      const on = running && flowReal > 40 && !r.done;
      stream.current.visible = on;
      if (on) {
        const len = tipY - surf;
        stream.current.scale.set(Math.min(1, flowReal / 120), len, Math.min(1, flowReal / 120));
        stream.current.position.y = surf + len / 2;
      }
    }
    if (running && !r.done && flowReal > 0.2 && flowReal <= 40) {
      spawn.current -= dt;
      if (spawn.current <= 0) {
        const d = dropState.find((q) => q.y < 0);
        if (d) {
          d.y = tipY;
          d.v = 0;
        }
        spawn.current = Math.max(0.07, 2.2 / flowReal);
      }
    }
    if (drops.current) {
      dropState.forEach((d, i) => {
        if (d.y >= 0) {
          d.v += 9.8 * dt * 0.5;
          d.y -= d.v * dt;
          if (d.y < surf) d.y = -1;
        }
        m4.makeScale(1, d.y >= 0 ? 1.5 : 0.0001, 1).setPosition(0, Math.max(d.y, 0), 0);
        drops.current!.setMatrixAt(i, m4);
      });
      drops.current.instanceMatrix.needsUpdate = true;
    }
    // beaker pouring 100 mL
    if (beaker.current) {
      const t = running ? sim.pourT : 0;
      const lift = THREE.MathUtils.smoothstep(t, 0, 0.55) * (1 - THREE.MathUtils.smoothstep(t, 1.75, POUR_SEC));
      tmpV.copy(restPos).lerp(pourPos, lift);
      tmpV.y += Math.sin(lift * Math.PI) * 0.85;
      beaker.current.position.copy(tmpV);
      const tilt = THREE.MathUtils.smoothstep(t, 0.45, 0.95) * (1 - THREE.MathUtils.smoothstep(t, 1.5, 1.9));
      beaker.current.rotation.z = -tilt * 1.95;
      const left = running ? 1 - THREE.MathUtils.smoothstep(t, 0.75, 1.55) : 1;
      if (beakerWater.current) {
        beakerWater.current.visible = left > 0.02 && tilt < 0.35;
        beakerWater.current.scale.y = Math.max(0.001, 0.24 * left);
        beakerWater.current.position.y = 0.025 + (0.24 * left) / 2;
      }
      if (pourStream.current) pourStream.current.visible = running && t > 0.8 && t < 1.6;
    }
  });

  return (
    <group position={[x, 0, 0]}>
      <group
        onClick={(e) => {
          e.stopPropagation();
          setUji({ sample: id });
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        {/* 100 mL measuring cylinder */}
        <mesh position={[0, FOOT2 / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.22, 0.23, FOOT2, 6]} />
          <PlasticMaterial color="#2f6db5" />
        </mesh>
        <mesh geometry={cyl} position={[0, FOOT2, 0]} castShadow>
          <GlassMaterial />
        </mesh>
        <Graduations r={R2} y0={BOT2} y1={BOT2 + ML_H} count={20} major={5} />
        <mesh ref={coll} renderOrder={2}>
          <cylinderGeometry args={[R2 - 0.014, R2 - 0.014, 1, 32]} />
          <WaterMaterial color="#8fc6ec" opacity={0.55} />
        </mesh>
        {/* funnel with filter paper + soil */}
        <group position={[0, FY, 0]}>
          <mesh geometry={funnel} castShadow>
            <GlassMaterial />
          </mesh>
          <mesh position={[0, 0.03 + (PAPER_H - 0.03) / 2, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[coneR(PAPER_H) - 0.012, PAPER_H - 0.03, 40, 1, true]} />
            <meshStandardMaterial color="#f6f4ef" roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={soilFr.g} position={[0, SOIL_B, 0]} castShadow>
            <SoilMaterial tex={vt.tex} color={vt.color} repeat={[1.4, 0.5]} />
          </mesh>
          {/* darkening as the soil wets: an extra top disc with its own tint */}
          <mesh position={[0, SOIL_T + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[coneR(SOIL_T) - 0.017, 40]} />
            <SoilWet tex={vt.tex} color={vt.color} matRef={wetSoil} />
          </mesh>
          <mesh ref={headMesh} geometry={head.g} position={[0, SOIL_T, 0]} renderOrder={2}>
            <WaterMaterial color="#7fb9e6" opacity={0.5} />
          </mesh>
          {/* ring clamp */}
          <mesh position={[0, RING_Y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[coneR(RING_Y) + 0.012, 0.011, 10, 40]} />
            <SteelMaterial />
          </mesh>
          <mesh position={[0, RING_Y, -0.33]} castShadow>
            <boxGeometry args={[0.02, 0.02, 0.2]} />
            <SteelMaterial />
          </mesh>
        </group>
        <instancedMesh ref={drops} args={[undefined, undefined, 8]} renderOrder={3}>
          <sphereGeometry args={[0.012, 10, 8]} />
          <WaterMaterial color="#cfe6f6" opacity={0.85} />
        </instancedMesh>
        <mesh ref={stream} visible={false}>
          <cylinderGeometry args={[0.007, 0.007, 1, 8]} />
          <WaterMaterial color="#cfe6f6" opacity={0.75} />
        </mesh>
        {/* beaker that pours the 100 mL */}
        <group ref={beaker} position={[0, 0, -0.85]}>
          <mesh geometry={beakerG} castShadow>
            <GlassMaterial />
          </mesh>
          <mesh ref={beakerWater} renderOrder={2} position={[0, 0.145, 0]}>
            <cylinderGeometry args={[0.115, 0.115, 1, 28]} />
            <WaterMaterial color="#bfe0f4" opacity={0.55} />
          </mesh>
        </group>
        <mesh ref={pourStream} visible={false} position={[-0.12, FY + CONE_H + 0.04, 0.02]}>
          <cylinderGeometry args={[0.012, 0.018, 0.32, 10]} />
          <WaterMaterial color="#cfe6f6" opacity={0.7} />
        </mesh>
      </group>
      <SelectPad position={[0, 0.003, 0]} radius={0.27} active={selected} />
      <SampleTag position={[0, FY + CONE_H + 0.32, 0]} side="center" title={smp.short} color={selected ? '#1d4ed8' : '#334155'} small active={selected} onClick={() => setUji({ sample: id })} />
      {showLabels && <CollectReadout id={id} />}
    </group>
  );
};

type SampleTexId = (typeof SAMPLE_TEX)[SampleId]['tex'];

/** Soil top that darkens as it wets (plain standard material so we can tint it per frame). */
const SoilWet: React.FC<{ tex: SampleTexId; color: string; matRef: React.Ref<THREE.MeshStandardMaterial> }> = ({ tex, color, matRef }) => {
  const maps = useSoilMaps(tex, [0.5, 0.5]);
  const base = useMemo(() => new THREE.Color(color), [color]);
  return <meshStandardMaterial ref={matRef} {...maps} color={base} roughness={1} />;
};

const CollectReadout: React.FC<{ id: SampleId }> = ({ id }) => {
  const phase = useUji((s) => s.percPhase);
  const s = useUji((st) => st.percS);
  if (phase === 'idle') return null;
  const r = percolation(SAMPLES[id], s);
  return <Label3D position={[R2 + 0.03, BOT2 + (r.passed / 100) * ML_H, 0]} title={`${Math.round(r.passed)} mL`} sub={r.done ? `lolos · ${SAMPLES[id].physical.percolationSec} s` : 'lolos'} color="#1d4ed8" small />;
};

/* ---------------------------------------------------------- stopwatch --- */

const Stopwatch3D: React.FC<{ position: [number, number, number] }> = ({ position }) => {
  const s = useUji((st) => st.percS);
  const phase = useUji((st) => st.percPhase);
  const text = stopwatch(phase === 'idle' ? 0 : s);
  const tex = useCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w / 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, '#dbe2ea');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = '700 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STOPWATCH', w / 2, 150);
      // LCD
      roundRect(ctx, 70, 200, w - 140, 130, 18);
      ctx.fillStyle = '#b9c7a3';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#475569';
      ctx.stroke();
      ctx.fillStyle = '#1f2a1a';
      ctx.font = '700 92px ui-monospace, "SFMono-Regular", Menlo, monospace';
      ctx.fillText(text, w / 2, 300);
      ctx.fillStyle = phase === 'run' ? '#dc2626' : '#64748b';
      ctx.font = '700 30px system-ui, sans-serif';
      ctx.fillText(phase === 'run' ? '● BERJALAN' : phase === 'done' ? 'BERHENTI' : 'SIAP', w / 2, 390);
      ctx.fillStyle = '#64748b';
      ctx.font = '600 26px system-ui, sans-serif';
      ctx.fillText(`dipercepat ×${PERC_SPEED}`, w / 2, 430);
    },
    [text, phase],
  );
  return (
    <group position={position} rotation={[-0.3, -0.35, 0]}>
      <group position={[0, 0.27, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.24, 0.08, 48]} />
          <SteelMaterial color="#cfd6dd" rough={0.25} />
        </mesh>
        <mesh position={[0, 0, 0.041]}>
          <circleGeometry args={[0.215, 48]} />
          <meshStandardMaterial map={tex} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.043]}>
          <circleGeometry args={[0.215, 48]} />
          <meshPhysicalMaterial transparent opacity={0.12} roughness={0.02} clearcoat={1} color="#ffffff" depthWrite={false} />
        </mesh>
        <mesh position={[0, 0.27, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.06, 16]} />
          <SteelMaterial />
        </mesh>
        <mesh position={[0, 0.315, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.045, 0.03, 20]} />
          <RubberMaterial color="#dc2626" />
        </mesh>
      </group>
      {/* little desk stand */}
      <mesh position={[0, 0.02, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[0.22, 0.04, 0.18]} />
        <PlasticMaterial color="#334155" />
      </mesh>
    </group>
  );
};
