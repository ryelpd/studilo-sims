import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Label3D } from '../../Label3D';
import { SoilColumn, type SoilLayer } from '../../soil/SoilColumn';
import { CropPlant } from './CropPlant';
import { Earthworm } from '../../soil/Fauna';
import { PlasticMaterial, SampleTag, StationTitle } from './parts';
import { useUji } from '../../../../store/ujiStore';
import { PRACTICES, fmt, longTerm, type Practice } from '../../../../science/soilTests';

/* ============================================================================
 * 3B Stasiun 3 — Evaluasi keberlanjutan pertanian: two long-term field plots
 * (soil monoliths in trays) side by side, Tahun 0 → 10:
 *  - pupuk kimia tunggal: humus thins, a hardpan (lapisan olah padat) grows,
 *    crusted surface, fewer worms, crop declines after a few years
 *  - pemupukan organik berimbang: compost layer and dark humus topsoil
 *    thicken, crumbly, more worms, steady yield.
 * ========================================================================== */

const W = 1.9;
const D = 1.1;
const TOTAL = 0.95;
const BASE = 0.06;

function plotLayers(p: Practice, year: number): SoilLayer[] {
  const r = longTerm(p, year);
  if (p === 'kimia') {
    const topT = 0.12 + 0.2 * (r.organicPct / 3);
    const pan = 0.02 + 0.2 * r.compaction;
    const pale = new THREE.Color('#ffffff').lerp(new THREE.Color('#e6d3b8'), Math.min(1, year / 10)).getStyle();
    return [
      { id: 'olah', tex: 'horizon_a', thickness: topT, color: pale, topTex: r.compaction > 0.45 ? 'hardpan' : 'horizon_a', wave: 0.04 },
      { id: 'pan', tex: 'hardpan', thickness: pan, wave: 0.02 },
      { id: 'bawah', tex: 'horizon_b', thickness: Math.max(0.05, TOTAL - topT - pan), wave: 0.05 },
    ];
  }
  const o = 0.03 + 0.012 * year;
  const topT = 0.12 + 0.2 * (r.organicPct / 3) * 0.9;
  return [
    { id: 'kompos', tex: 'compost', thickness: o, topTex: 'mulch', wave: 0.03 },
    { id: 'olah', tex: 'horizon_a', thickness: topT, color: '#d8cfc4', wave: 0.06 },
    { id: 'bawah', tex: 'horizon_b', thickness: Math.max(0.05, TOTAL - topT - o), wave: 0.06 },
  ];
}

export const LestariStation: React.FC<{ focused: boolean }> = ({ focused }) => {
  const year = useUji((s) => Math.round(s.year));
  return (
    <group>
      <StationTitle station="lestari" y={2.6} title="3 · Evaluasi Keberlanjutan Pertanian" sub={`Tahun ke-${year} · uji jangka panjang`} color="#15803d" />
      <Plot practice="kimia" x={-1.08} year={year} focused={focused} />
      <Plot practice="organik" x={1.08} year={year} focused={focused} />
    </group>
  );
};

const Plot: React.FC<{ practice: Practice; x: number; year: number; focused: boolean }> = ({ practice, x, year, focused }) => {
  const r = longTerm(practice, year);
  const layers = useMemo(() => plotLayers(practice, year), [practice, year]);
  const top = BASE + layers.reduce((a, l) => a + l.thickness, 0);
  const nWorms = Math.min(4, Math.round(r.worms / 16));
  const front = D / 2 + 0.015;
  const worms = useMemo(
    () =>
      Array.from({ length: 4 }, (_, i) => {
        const y0 = BASE + 0.15 + (i % 2) * 0.22;
        const x0 = -0.7 + i * 0.38;
        return [new THREE.Vector3(x0, y0, front), new THREE.Vector3(x0 + 0.15, y0 + 0.06, front), new THREE.Vector3(x0 + 0.3, y0 - 0.02, front), new THREE.Vector3(x0 + 0.45, y0 + 0.05, front)];
      }),
    [front],
  );
  const vigor = Math.min(1, r.yieldTon / 6.8);
  const stress = practice === 'kimia' ? Math.min(1, Math.max(0, (6.0 - r.ph) / 1.0) * 0.8) : 0;
  const col = PRACTICES[practice].color;
  return (
    <group position={[x, 0, 0]}>
      {/* plot tray */}
      <mesh position={[0, BASE / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.1, BASE, D + 0.1]} />
        <PlasticMaterial color="#475569" rough={0.6} />
      </mesh>
      <SoilColumn layers={layers} width={W} depth={D} position={[0, BASE, 0]} seed={practice === 'kimia' ? 5 : 9} animate />
      {/* crop row */}
      {[-0.6, 0, 0.6].map((px, i) => (
        <CropPlant key={px} position={[px, top - 0.01, -0.1]} height={0.45 + 0.6 * vigor} vigor={Math.round(Math.min(1, vigor + 0.25) * 20) / 20} stress={Math.round(stress * 20) / 20} seed={i * 5 + (practice === 'kimia' ? 2 : 7)} leaves={8} />
      ))}
      {worms.slice(0, nWorms).map((p, i) => (
        <Earthworm key={i} path={p} length={0.28} radius={0.022} speed={0.05} phase={i * 0.3} />
      ))}
      <SampleTag position={[0, top + 1.2, 0]} side="center" title={PRACTICES[practice].short} sub={`pH ${fmt(r.ph)} · BO ${fmt(r.organicPct)}% · ${fmt(r.yieldTon)} t/ha`} color={col} />
      {focused && (
        <>
          <Label3D position={[W / 2 + 0.06, BASE + TOTAL - layers[0].thickness / 2, D / 2]} title={practice === 'kimia' ? 'Lapisan olah' : 'Kompos + mulsa'} sub={practice === 'kimia' ? r.structure : 'Sangat remah'} color="#7c4a1e" small />
          {practice === 'kimia' && layers[1].thickness > 0.06 && <Label3D position={[-W / 2 - 0.06, BASE + TOTAL - layers[0].thickness - layers[1].thickness / 2, D / 2]} side="left" title="Lapisan keras (hardpan)" color="#57534e" small />}
          <Label3D position={[-W / 2 - 0.06, BASE + 0.25, D / 2]} side="left" title={`Cacing ${r.worms} ekor/m²`} color="#be185d" small />
        </>
      )}
    </group>
  );
};
