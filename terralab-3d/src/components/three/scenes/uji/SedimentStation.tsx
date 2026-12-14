import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Label3D } from '../../Label3D';
import { SoilMaterial, useSoilMaps } from '../../textures';
import { rockGeometry } from '../../soil/Organic';
import { mulberry32 } from '../../soil/noise';
import { GlassMaterial, Graduations, PlasticMaterial, RubberMaterial, SAMPLE_TEX, SelectPad, WaterMaterial, useDisposable, vesselGeometry, SampleTag, StationTitle } from './parts';
import { SHAKE_SEC, getUji, setUji, sim, useUji } from '../../../../store/ujiStore';
import { SAMPLES, SAMPLE_IDS, hoursLabel, sediment, type SampleId } from '../../../../science/soilTests';

/* ============================================================================
 * Stasiun 1 — Uji Tekstur (sedimentasi): 4 measuring cylinders with soil and
 * water. Shake → turbid → sand settles first, then silt, then clay; humus
 * floats. Layer heights follow each sample's composition.
 * ========================================================================== */

const R = 0.2;
const H = 1.6;
const FOOT = 0.05;
const BOTTOM = FOOT + 0.03;
const RI = R - 0.016;
const SOIL_H = 0.5;
const WATER_TOP = BOTTOM + 1.3;
const SPACING = 1.0;

export const SedimentStation: React.FC<{ focused: boolean }> = ({ focused }) => {
  const sample = useUji((s) => s.sample);
  const phase = useUji((s) => s.sedPhase);
  const u = useUji((s) => s.sedU);
  const r = sediment(SAMPLES.pasir, phase === 'idle' ? 0 : u);
  const sub = phase === 'idle' ? 'Tekan “Kocok Tabung Sedimen”' : phase === 'shake' ? 'Mengocok…' : `Waktu pengendapan: ${hoursLabel(r.hours)}${phase === 'done' ? ' · selesai' : ''}`;
  return (
    <group>
      <StationTitle station="tekstur" title="1 · Uji Tekstur (Sedimentasi)" sub={sub} color="#92400e" />
      {SAMPLE_IDS.map((id, i) => (
        <SedimentTube key={id} id={id} x={(i - 1.5) * SPACING} selected={sample === id} showLabels={focused} />
      ))}
    </group>
  );
};

const SedimentTube: React.FC<{ id: SampleId; x: number; selected: boolean; showLabels: boolean }> = ({ id, x, selected, showLabels }) => {
  const smp = SAMPLES[id];
  const vt = SAMPLE_TEX[id];
  const pivot = useRef<THREE.Group>(null);
  const mixed = useRef<THREE.Mesh>(null);
  const sand = useRef<THREE.Mesh>(null);
  const silt = useRef<THREE.Mesh>(null);
  const clay = useRef<THREE.Mesh>(null);
  const water = useRef<THREE.Mesh>(null);
  const waterMat = useRef<THREE.MeshPhysicalMaterial>(null);
  const bits = useRef<THREE.InstancedMesh>(null);
  const glass = useDisposable(() => vesselGeometry(R, H, 0.012, 0.03, 0.014), []);
  const bitGeom = useDisposable(() => rockGeometry(0.022, 3, 0.45, 1, 0.6), []);
  const compost = useSoilMaps('compost', [0.4, 0.4]);
  const nBits = Math.max(2, Math.round(smp.physical.organicMatterPct * 3));
  const bitSeeds = useMemo(() => {
    const rnd = mulberry32(id.length * 31 + 7);
    return Array.from({ length: nBits }, () => ({ a: rnd() * Math.PI * 2, r: Math.sqrt(rnd()) * (RI - 0.03), y: rnd(), s: 0.7 + rnd() * 0.7, ph: rnd() * 6 }));
  }, [id, nBits]);
  const turbid = useMemo(() => new THREE.Color(smp.color).lerp(new THREE.Color('#b89a74'), 0.35), [smp.color]);
  const clear = useMemo(() => new THREE.Color('#d4e9f6'), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);

  useFrame(({ clock }) => {
    const st = getUji();
    const phase = st.sedPhase;
    // shaking (inverting the stoppered cylinder)
    if (pivot.current) {
      if (phase === 'shake') {
        const t = sim.shakeT;
        const env = Math.sin(Math.PI * Math.min(1, t / SHAKE_SEC));
        pivot.current.rotation.z = Math.sin(t * Math.PI * 2 * 1.6 + x) * 0.75 * env;
        pivot.current.position.y = H / 2 + 0.12 * env;
      } else {
        pivot.current.rotation.z *= 0.8;
        pivot.current.position.y += (H / 2 - pivot.current.position.y) * 0.2;
      }
    }
    const idle = phase === 'idle';
    const shaking = phase === 'shake';
    const res = sediment(smp, idle || shaking ? 0 : sim.sedU);
    if (mixed.current) mixed.current.visible = idle;
    let y = BOTTOM;
    const place = (m: THREE.Mesh | null, h: number) => {
      if (!m) return;
      m.visible = !idle && h > 0.002;
      m.scale.y = Math.max(h, 0.001);
      m.position.y = y + h / 2;
      y += h;
    };
    place(sand.current, res.layers.sand * SOIL_H);
    place(silt.current, res.layers.silt * SOIL_H);
    place(clay.current, res.layers.clay * SOIL_H);
    if (idle) y = BOTTOM + SOIL_H * 0.92;
    const wh = WATER_TOP - y;
    if (water.current) {
      water.current.scale.y = wh;
      water.current.position.y = y + wh / 2;
    }
    if (waterMat.current) {
      const k = idle ? 0.05 : shaking ? Math.min(1, sim.shakeT / 0.6) : res.turbidity;
      waterMat.current.color.copy(tmp.copy(clear).lerp(turbid, Math.min(1, k * 1.1)));
      waterMat.current.opacity = 0.38 + 0.58 * k;
    }
    // humus bits: mixed while shaking, rising to float at the surface
    if (bits.current) {
      const rise = idle ? 1 : shaking ? 0 : Math.min(1, sim.sedU / 0.12);
      bitSeeds.forEach((b, i) => {
        const sy = idle ? WATER_TOP - 0.01 : THREE.MathUtils.lerp(y + 0.05 + b.y * (WATER_TOP - y - 0.1), WATER_TOP - 0.012, rise * rise * (3 - 2 * rise));
        const bob = Math.sin(clock.elapsedTime * 1.4 + b.ph) * 0.004;
        e.set(b.ph, b.ph * 2, 0);
        q.setFromEuler(e);
        m4.compose(new THREE.Vector3(Math.cos(b.a) * b.r, sy + bob, Math.sin(b.a) * b.r), q, new THREE.Vector3(b.s, b.s, b.s));
        bits.current!.setMatrixAt(i, m4);
      });
      bits.current.instanceMatrix.needsUpdate = true;
    }
  });

  // layer labels for the selected cylinder (10 Hz from the store)
  const phase = useUji((s) => s.sedPhase);
  const u = useUji((s) => s.sedU);
  const res = sediment(smp, phase === 'idle' || phase === 'shake' ? 0 : u);
  const mids: Array<{ y: number; title: string; color: string; show: boolean }> = [];
  {
    let y = BOTTOM;
    const add = (h: number, title: string, color: string) => {
      mids.push({ y: y + h / 2, title, color, show: h > 0.02 });
      y += h;
    };
    add(res.layers.sand * SOIL_H, `Pasir ${Math.round(res.readPct.sand)}%`, '#b45309');
    add(res.layers.silt * SOIL_H, `Debu ${Math.round(res.readPct.silt)}%`, '#78716c');
    add(res.layers.clay * SOIL_H, `Liat ${Math.round(res.readPct.clay)}%`, '#9a3412');
  }

  return (
    <group position={[x, 0, 0]}>
      <group
        onClick={(ev) => {
          ev.stopPropagation();
          setUji({ sample: id });
        }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        {/* hexagonal plastic foot */}
        <mesh position={[0, FOOT / 2, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.3, 0.31, FOOT, 6]} />
          <PlasticMaterial color="#2f6db5" />
        </mesh>
        <group ref={pivot} position={[0, H / 2, 0]}>
          <group position={[0, -H / 2, 0]}>
            <mesh geometry={glass} position={[0, FOOT, 0]} castShadow>
              <GlassMaterial />
            </mesh>
            <Graduations r={R} y0={BOTTOM + 0.05} y1={WATER_TOP + 0.08} count={25} major={5} />
            {/* rubber stopper */}
            <mesh position={[0, FOOT + H + 0.04, 0]} castShadow>
              <cylinderGeometry args={[R + 0.01, R - 0.025, 0.12, 32]} />
              <RubberMaterial color="#c2410c" />
            </mesh>
            {/* contents */}
            <mesh ref={mixed} position={[0, BOTTOM + (SOIL_H * 0.92) / 2, 0]} castShadow>
              <cylinderGeometry args={[RI, RI, SOIL_H * 0.92, 32]} />
              <SoilMaterial tex={vt.tex} color={vt.color} repeat={[1.5, 0.6]} />
            </mesh>
            <mesh ref={sand}>
              <cylinderGeometry args={[RI, RI, 1, 32]} />
              <SoilMaterial tex="sand" repeat={[1.5, 0.35]} />
            </mesh>
            <mesh ref={silt}>
              <cylinderGeometry args={[RI, RI, 1, 32]} />
              <SoilMaterial tex="silt" repeat={[1.5, 0.35]} color="#d6cdbf" />
            </mesh>
            <mesh ref={clay}>
              <cylinderGeometry args={[RI, RI, 1, 32]} />
              <SoilMaterial tex="clay" repeat={[1.5, 0.35]} roughness={0.8} />
            </mesh>
            <mesh ref={water} renderOrder={2}>
              <cylinderGeometry args={[RI, RI, 1, 32]} />
              <WaterMaterial matRef={waterMat} />
            </mesh>
            <instancedMesh ref={bits} args={[bitGeom, undefined, nBits]} castShadow>
              <meshStandardMaterial {...compost} color="#6b4a2e" roughness={0.95} />
            </instancedMesh>
          </group>
        </group>
      </group>
      <SelectPad position={[0, 0.003, 0]} radius={0.34} active={selected} />
      <SampleTag position={[0, H + 0.42, 0]} side="center" title={smp.short} color={selected ? '#b45309' : '#334155'} small active={selected} onClick={() => setUji({ sample: id })} />
      {selected && showLabels && phase !== 'idle' && phase !== 'shake' && (
        <>
          {mids.map((m) => (m.show ? <Label3D key={m.title.split(' ')[0]} position={[R + 0.04, m.y, 0]} title={m.title} color={m.color} small /> : null))}
          {u > 0.1 && <Label3D position={[R + 0.04, WATER_TOP - 0.01, 0]} title={`Humus mengapung · ${smp.physical.organicMatterPct.toLocaleString('id-ID')}%`} color="#3f2a1a" small />}
        </>
      )}
    </group>
  );
};
