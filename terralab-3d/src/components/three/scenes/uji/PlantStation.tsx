import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Label3D } from '../../Label3D';
import { SoilMaterial } from '../../textures';
import { CropPlant } from './CropPlant';
import { mulberry32 } from '../../soil/noise';
import { GlassMaterial, PlasticMaterial, SAMPLE_TEX, SelectPad, WaterMaterial, SampleTag, StationTitle } from './parts';
import { setUji, useUji } from '../../../../store/ujiStore';
import { SAMPLES, SAMPLE_IDS, plantResponse, type SampleId } from '../../../../science/soilTests';

/* ============================================================================
 * Stasiun 3 — Daya Dukung Tanaman: 4 root-observation boxes (rhizobox, clear
 * acrylic front) with the same plant species on each sample. Time-lapse
 * Hari 0 → 30: wilting on sand, waterlogged rotting roots on clay, optimal on
 * loam / humus. Roots grow along the clear front wall so students see them.
 * ========================================================================== */

const SP = 0.95;
const W = 0.72;
const D = 0.3;
const BASE = 0.05;
const SOIL_H = 0.7;
const WALL_H = 0.84;
const CM = 0.025; // world units per cm

export const PlantStation: React.FC<{ focused: boolean }> = ({ focused }) => {
  const sample = useUji((s) => s.sample);
  const day = useUji((s) => Math.round(s.day));
  return (
    <group>
      <StationTitle station="tanaman" title="3 · Daya Dukung Tanaman" sub={`Hari ke-${day} · tanaman sejenis, penyiraman sama`} color="#15803d" />
      {SAMPLE_IDS.map((id, i) => (
        <RhizoBox key={id} id={id} x={(i - 1.5) * SP} day={day} selected={sample === id} showLabels={focused} />
      ))}
    </group>
  );
};

const RhizoBox: React.FC<{ id: SampleId; x: number; day: number; selected: boolean; showLabels: boolean }> = ({ id, x, day, selected, showLabels }) => {
  const smp = SAMPLES[id];
  const vt = SAMPLE_TEX[id];
  const r = plantResponse(smp, day);
  const top = BASE + SOIL_H;
  // soil look: sand dries out pale, clay goes grey (gley) when waterlogged
  const soilTint = useMemo(() => {
    const c = new THREE.Color(vt.color);
    if (r.drought > 0.3) c.lerp(new THREE.Color('#fff6e0'), 0.25 * Math.min(1, day / 10));
    if (r.waterlogged) c.lerp(new THREE.Color('#8a9696'), 0.35 * Math.min(1, day / 15));
    return '#' + c.getHexString();
  }, [vt.color, r.drought, r.waterlogged, day]);
  const vigorQ = Math.round(r.vigor * 20) / 20;
  const stressQ = Math.round(Math.max(r.stress, r.rootRot * 0.8) * 20) / 20;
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
        {/* drip tray */}
        <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
          <boxGeometry args={[W + 0.08, 0.04, D + 0.1]} />
          <PlasticMaterial color="#3f4a56" rough={0.6} />
        </mesh>
        {/* acrylic walls */}
        <mesh position={[0, BASE + WALL_H / 2 - 0.01, D / 2]} castShadow>
          <boxGeometry args={[W, WALL_H, 0.012]} />
          <GlassMaterial />
        </mesh>
        <mesh position={[0, BASE + WALL_H / 2 - 0.01, -D / 2]}>
          <boxGeometry args={[W, WALL_H, 0.012]} />
          <GlassMaterial />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[(s * W) / 2, BASE + WALL_H / 2 - 0.01, 0]} castShadow>
            <boxGeometry args={[0.03, WALL_H, D + 0.012]} />
            <PlasticMaterial color="#e5e7eb" rough={0.4} />
          </mesh>
        ))}
        {/* soil */}
        <mesh position={[0, BASE + SOIL_H / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[W - 0.035, SOIL_H, D - 0.02]} />
          <SoilMaterial tex={vt.tex} color={soilTint} repeat={[0.9, 0.9]} />
        </mesh>
        {/* standing water on waterlogged clay */}
        {r.waterlogged && day >= 2 && (
          <mesh position={[0, top + 0.025, 0]} renderOrder={2}>
            <boxGeometry args={[W - 0.036, 0.05, D - 0.022]} />
            <WaterMaterial color="#7f9fb3" opacity={0.78} />
          </mesh>
        )}
        <CropPlant position={[0, top, 0]} height={Math.max(0.1, r.heightCm * CM)} vigor={vigorQ} stress={stressQ} leaves={day < 4 ? 4 : 8} seed={11} />
        <Roots seed={id.length * 13 + 3} depth={Math.round(r.rootDepthCm) * CM} spread={W / 2 - 0.06} rot={Math.round(r.rootRot * 10) / 10} dense={r.drought > 0.3 ? 0.55 : 1} y={top} z={(D - 0.02) / 2 + 0.004} />
      </group>
      <SelectPad position={[0, 0.003, 0]} radius={0.5} active={selected} color="#16a34a" />
      <SampleTag position={[0, BASE + WALL_H + 0.62, 0]} side="center" title={smp.short} sub={showLabels ? r.status : undefined} color={r.tone === 'bad' ? '#b91c1c' : r.tone === 'warn' ? '#b45309' : '#15803d'} small active={selected} onClick={() => setUji({ sample: id })} />
      {showLabels && selected && (
        <>
          <Label3D position={[W / 2 + 0.02, top - r.rootDepthCm * CM, D / 2]} title={`Akar ${Math.round(r.rootDepthCm)} cm`} color={r.rootRot > 0.3 ? '#7c2d12' : '#92400e'} small />
          <Label3D position={[W / 2 + 0.02, top + r.heightCm * CM * 0.7, 0]} title={`Tinggi ${Math.round(r.heightCm)} cm`} color="#15803d" small />
        </>
      )}
    </group>
  );
};

/** Root system pressed against the clear front wall. */
const Roots: React.FC<{ seed: number; depth: number; spread: number; rot: number; dense: number; y: number; z: number }> = ({ seed, depth, spread, rot, dense, y, z }) => {
  const curves = useMemo(() => {
    const rnd = mulberry32(seed);
    const out: Array<{ curve: THREE.CatmullRomCurve3; r: number }> = [];
    const n = Math.max(3, Math.round(9 * dense));
    for (let i = 0; i < n; i++) {
      const main = i === 0;
      const dir = main ? 0 : (rnd() - 0.5) * 2;
      const d = depth * (main ? 1 : 0.35 + rnd() * 0.55);
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 7; k++) {
        const t = k / 7;
        pts.push(new THREE.Vector3(THREE.MathUtils.clamp(dir * spread * Math.pow(t, 0.6) * Math.min(1, depth / 0.4) + (rnd() - 0.5) * 0.04, -spread, spread), -0.01 - d * t, 0));
      }
      out.push({ curve: new THREE.CatmullRomCurve3(pts), r: main ? 0.011 : 0.006 + rnd() * 0.003 });
      // fine laterals
      if (!main) continue;
      for (let j = 0; j < Math.round(6 * dense); j++) {
        const t0 = 0.2 + (j / 6) * 0.7;
        const p0 = out[0].curve.getPoint(t0);
        const sgn = j % 2 ? 1 : -1;
        const len = (0.06 + rnd() * 0.12) * Math.min(1, depth / 0.3);
        out.push({ curve: new THREE.CatmullRomCurve3([p0, new THREE.Vector3(p0.x + sgn * len * 0.6, p0.y - len * 0.3, 0), new THREE.Vector3(p0.x + sgn * len, p0.y - len * 0.6, 0)]), r: 0.004 });
      }
    }
    return out;
  }, [seed, depth, spread, dense]);
  const color = new THREE.Color('#efe2c6').lerp(new THREE.Color('#3b2a1a'), Math.min(1, rot * 1.4)).getStyle();
  if (depth < 0.02) return null;
  return (
    <group position={[0, y, z]}>
      {curves.map((c, i) => (
        <mesh key={`${i}-${depth}`}>
          <tubeGeometry args={[c.curve, 20, c.r, 5, false]} />
          <SoilMaterial tex="root_bark" repeat={[1, 3]} color={color} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
};
