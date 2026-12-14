import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Label3D } from '../../Label3D';
import { SoilMaterial } from '../../textures';
import { GlassMaterial, PlasticMaterial, SAMPLE_TEX, SelectPad, SteelMaterial, useCanvasTexture, useDisposable, vesselGeometry, SampleTag, StationTitle } from './parts';
import { getUji, setUji, sim, useUji } from '../../../../store/ujiStore';
import { NUTRIENTS, PH_MAX, PH_MIN, SAMPLES, SAMPLE_IDS, availability, fmt, nutrients, type Nutrient, type SampleId } from '../../../../science/soilTests';

/* ============================================================================
 * 3B Stasiun 2 — Ketersediaan hara N-P-K vs pH: a colorimetric soil test kit
 * (3 vials per sample, colour intensity = level) in front of a chart board
 * with the classic availability bands and a marker at the sample's pH.
 * ========================================================================== */

const SP = 0.95;

/** Reagent colours: N → pink/purple, P → blue (molybdenum), K → yellow turbidity. */
const VIAL_COL: Record<Nutrient, [string, string]> = {
  N: ['#f6f0f7', '#9d2a8f'],
  P: ['#eef4fb', '#1f4fb8'],
  K: ['#f8f6ec', '#d4a01c'],
};

export const HaraStation: React.FC<{ focused: boolean }> = ({ focused }) => {
  const sample = useUji((s) => s.sample);
  return (
    <group>
      <StationTitle station="hara" y={2.05} title="2 · Ketersediaan Hara N-P-K vs pH" sub="Kit uji warna + grafik pita hara" color="#2563eb" />
      <ChartBoard ph={SAMPLES[sample].chemical.ph} name={SAMPLES[sample].short} />
      {SAMPLE_IDS.map((id, i) => (
        <KitSet key={id} id={id} x={(i - 1.5) * SP} selected={sample === id} showLabels={focused} />
      ))}
    </group>
  );
};

/** Canvas drawing of the N-P-K availability bands (pH 4–9). */
export function drawHaraChart(ctx: CanvasRenderingContext2D, w: number, h: number, ph: number, name: string) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  const L = 150;
  const R = w - 40;
  const T = 110;
  const B = h - 90;
  const xOf = (p: number) => L + ((p - PH_MIN) / (PH_MAX - PH_MIN)) * (R - L);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 46px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Ketersediaan hara terhadap pH', L, 64);
  // optimum zone
  ctx.fillStyle = 'rgba(34,197,94,0.12)';
  ctx.fillRect(xOf(6), T - 10, xOf(7.2) - xOf(6), B - T + 10);
  ctx.fillStyle = '#15803d';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('optimum 6,0–7,2', (xOf(6) + xOf(7.2)) / 2, T - 18);
  const rowH = (B - T) / NUTRIENTS.length;
  NUTRIENTS.forEach((n, i) => {
    const cy = T + rowH * (i + 0.5);
    ctx.beginPath();
    const steps = 80;
    for (let k = 0; k <= steps; k++) {
      const p = PH_MIN + ((PH_MAX - PH_MIN) * k) / steps;
      const a = availability(n.id, p) * rowH * 0.42;
      if (k === 0) ctx.moveTo(xOf(p), cy - a);
      else ctx.lineTo(xOf(p), cy - a);
    }
    for (let k = steps; k >= 0; k--) {
      const p = PH_MIN + ((PH_MAX - PH_MIN) * k) / steps;
      ctx.lineTo(xOf(p), cy + availability(n.id, p) * rowH * 0.42);
    }
    ctx.closePath();
    ctx.fillStyle = n.color;
    ctx.globalAlpha = 0.85;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(n.id, L - 24, cy + 14);
  });
  // axis
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(L, B);
  ctx.lineTo(R, B);
  ctx.stroke();
  ctx.font = '700 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#334155';
  for (let p = 4; p <= 9; p++) {
    ctx.fillText(String(p), xOf(p), B + 40);
    ctx.beginPath();
    ctx.moveTo(xOf(p), B);
    ctx.lineTo(xOf(p), B + 10);
    ctx.stroke();
  }
  ctx.fillText('pH tanah', (L + R) / 2, B + 80);
  // marker
  const mx = xOf(ph);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 6;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.moveTo(mx, T - 4);
  ctx.lineTo(mx, B);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#dc2626';
  ctx.font = '800 32px system-ui, sans-serif';
  ctx.textAlign = mx > w - 260 ? 'right' : 'left';
  ctx.fillText(`${name} · pH ${fmt(ph)}`, mx + (mx > w - 260 ? -12 : 12), T + 26);
}

const ChartBoard: React.FC<{ ph: number; name: string }> = ({ ph, name }) => {
  const tex = useCanvasTexture(1400, 820, (ctx, w, h) => drawHaraChart(ctx, w, h, ph, name), [ph, name]);
  const BW = 3.3;
  const BH = 1.42;
  const y = 1.05;
  return (
    <group position={[0, 0, -0.85]}>
      <mesh position={[0, y, 0]} castShadow receiveShadow>
        <boxGeometry args={[BW + 0.08, BH + 0.08, 0.04]} />
        <SteelMaterial color="#cbd2d9" rough={0.35} />
      </mesh>
      <mesh position={[0, y, 0.021]}>
        <planeGeometry args={[BW, BH]} />
        <meshPhysicalMaterial map={tex} roughness={0.3} clearcoat={0.5} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (BW / 2 - 0.1), (y - BH / 2) / 2, -0.03]} castShadow>
          <boxGeometry args={[0.04, y - BH / 2, 0.04]} />
          <SteelMaterial />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={`f${s}`} position={[s * (BW / 2 - 0.1), 0.012, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 0.024, 0.4]} />
          <SteelMaterial color="#4b5563" />
        </mesh>
      ))}
    </group>
  );
};

const KitSet: React.FC<{ id: SampleId; x: number; selected: boolean; showLabels: boolean }> = ({ id, x, selected, showLabels }) => {
  const vt = SAMPLE_TEX[id];
  const dish = useDisposable(() => vesselGeometry(0.24, 0.06, 0.008, 0.01, 0.006), []);
  const vial = useDisposable(() => vesselGeometry(0.05, 0.3, 0.007, 0.015, 0.006), []);
  const tested = useUji((s) => s.npkTested.includes(id));
  const res = nutrients(SAMPLES[id]);
  const mats = useRef<Array<THREE.MeshPhysicalMaterial | null>>([]);
  const cols = useMemo(
    () =>
      (['N', 'P', 'K'] as Nutrient[]).map((n) => ({
        from: new THREE.Color(VIAL_COL[n][0]),
        to: new THREE.Color(VIAL_COL[n][0]).lerp(new THREE.Color(VIAL_COL[n][1]), 0.15 + 0.85 * res[n].value),
      })),
    [res],
  );
  useFrame(() => {
    const run = getUji().npkRunning;
    const k = run === id ? THREE.MathUtils.smoothstep(sim.npkT, 0.2, 1.8) : tested ? 1 : 0;
    cols.forEach((c, i) => {
      const m = mats.current[i];
      if (m) {
        m.color.copy(c.from).lerp(c.to, k);
        m.opacity = 0.55 + 0.35 * k;
      }
    });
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
        {/* petri dish with soil */}
        <group position={[0, 0, 0.5]}>
          <mesh geometry={dish} castShadow>
            <GlassMaterial />
          </mesh>
          <mesh position={[0, 0.03, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.04, 32]} />
            <SoilMaterial tex={vt.tex} color={vt.color} repeat={[0.4, 0.4]} />
          </mesh>
        </group>
        {/* mini vial rack */}
        <mesh position={[0, 0.09, 0.02]} castShadow receiveShadow>
          <boxGeometry args={[0.62, 0.025, 0.16]} />
          <PlasticMaterial color="#f8fafc" />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.3, 0.045, 0.02]} castShadow>
            <boxGeometry args={[0.025, 0.09, 0.16]} />
            <PlasticMaterial color="#f8fafc" />
          </mesh>
        ))}
        {(['N', 'P', 'K'] as Nutrient[]).map((n, i) => (
          <group key={n} position={[(i - 1) * 0.17, 0.005, 0.02]}>
            <mesh geometry={vial} castShadow>
              <GlassMaterial />
            </mesh>
            <mesh position={[0, 0.12, 0]} renderOrder={2}>
              <cylinderGeometry args={[0.041, 0.041, 0.2, 20]} />
              <meshPhysicalMaterial ref={(m) => (mats.current[i] = m)} color={VIAL_COL[n][0]} roughness={0.08} transparent opacity={0.55} depthWrite={false} clearcoat={0.5} />
            </mesh>
            <mesh position={[0, 0.33, 0]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.05, 20]} />
              <PlasticMaterial color={NUTRIENTS[i].color} />
            </mesh>
          </group>
        ))}
      </group>
      <SelectPad position={[0, 0.003, 0.25]} radius={0.42} active={selected} color="#3b82f6" />
      <SampleTag position={[0, 0.6, 0.02]} side="center" title={SAMPLES[id].short} sub={showLabels ? `pH ${fmt(SAMPLES[id].chemical.ph)}` : undefined} color={selected ? '#1d4ed8' : '#334155'} small active={selected} onClick={() => setUji({ sample: id })} />
      {showLabels && selected && tested && (
        <Label3D position={[0.34, 0.22, 0.02]} title={`N ${res.N.level} · P ${res.P.level} · K ${res.K.level}`} color="#1e3a8a" small />
      )}
    </group>
  );
};
