import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../Viewport';
import { Label3D } from '../Label3D';
import { SoilColumn, surfaceY, type SoilLayer } from '../soil/SoilColumn';
import { LeafLitter, Plant, Rain, Rock } from '../soil/Organic';
import { FunctionBlock } from './pembentukan/FunctionBlock';
import { SoilMaterial, type TexId } from '../textures';
import { mulberry32 } from '../soil/noise';
import { pembentukanStore, setPembentukan, usePembentukan } from '../../../store/pembentukanStore';
import { useUi } from '../../../store/uiStore';
import { COMPONENTS, SITES, type ComponentId } from '../../../science/composition';
import { HORIZON_BY_ID } from '../../../science/horizons';
import { formSoil, type ParentMaterial, type Profile } from '../../../science/formation';

/* ============================================================================
 * Modul 1 — Komposisi, Fungsi & Pembentukan Tanah (CLORPT)
 *  1A: soil clod → 3D composition column (mineral / air / udara / humus) and a
 *      living soil block showing the four functions of soil.
 *  1B: weathering simulator — a soil monolith that grows from bare bedrock as
 *      time runs, shaped by climate, organisms, relief and parent material.
 *  Lens: micro view of soil pores (grains, water films, air, humus).
 * ========================================================================== */

export const PembentukanScene: React.FC = () => {
  const sub = usePembentukan((s) => s.sub);
  const lens = useUi((s) => s.lens);
  if (lens) return <MicroPores />;
  return sub === '1a' ? <Komposisi /> : <Pelapukan />;
};

/* ------------------------------------------------------------------ 1A --- */

const COMP_TEX: Record<ComponentId, TexId> = { mineral: 'sand', air: 'silt', udara: 'silt', organik: 'compost' };

const Komposisi: React.FC = () => {
  const site = usePembentukan((s) => s.site);
  const scanned = usePembentukan((s) => s.scanned);
  const comp = usePembentukan((s) => s.component);
  const fn = usePembentukan((s) => s.fn);
  const rain = usePembentukan((s) => s.rain);
  const pct = SITES[site].pct;
  return (
    <group>
      <SceneCamera target={[0.2, 1.9, 0]} dir={[0.3, 0.32, 1]} fit={[15.5, 8.2]} />
      {/* sample dish + clod */}
      <group position={[-4.6, 0, 0.3]}>
        <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.25, 1.1, 0.24, 48]} />
          <meshPhysicalMaterial color="#f4f1ea" roughness={0.35} clearcoat={0.6} />
        </mesh>
        <Clod scanned={scanned} site={site} />
        <Label3D position={[0, 2.25, 0]} side="center" title={`Sampel: ${SITES[site].label}`} sub={scanned ? 'Dipindai → komponen penyusun' : 'Segumpal tanah'} color="#7c4a1e" />
      </group>
      {/* composition column */}
      <CompositionColumn position={[-1.6, 0, 0.3]} pct={pct} scanned={scanned} active={comp} />
      {/* living soil block — four functions */}
      <FunctionBlock position={[3.4, 0, 0]} active={fn} raining={rain} />
    </group>
  );
};

const Clod: React.FC<{ scanned: boolean; site: string }> = ({ scanned, site }) => {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const target = scanned ? 0.55 : 1;
    const s = g.current.scale.x + (target - g.current.scale.x) * (1 - Math.exp(-dt * 5));
    g.current.scale.setScalar(s);
    g.current.rotation.y += dt * 0.15;
  });
  const tex: TexId = site === 'sekolah' ? 'hardpan' : site === 'sungai' ? 'alluvial' : 'horizon_a';
  return (
    <group ref={g} position={[0, 0.95, 0]}>
      <Rock radius={0.78} seed={site.length * 7} tex={tex} lumpy={0.32} squash={0.72} repeat={1.2} />
      {[0, 1, 2, 3, 4].map((i) => (
        <Rock key={i} position={[Math.cos(i * 1.3) * 0.75, -0.45 + (i % 2) * 0.12, Math.sin(i * 1.3) * 0.6]} radius={0.16 + (i % 3) * 0.04} seed={i + 3} tex={tex} lumpy={0.4} />
      ))}
    </group>
  );
};

const CompositionColumn: React.FC<{ position: [number, number, number]; pct: Record<ComponentId, number>; scanned: boolean; active: ComponentId | null }> = ({ position, pct, scanned, active }) => {
  const H = 4.2;
  const W = 1.3;
  const fill = useRef(0);
  const groups = useRef<Array<THREE.Group | null>>([]);
  const order: ComponentId[] = ['mineral', 'organik', 'air', 'udara'];
  useFrame((_, dt) => {
    fill.current += ((scanned ? 1 : 0) - fill.current) * (1 - Math.exp(-dt * 3));
    let y = 0.08;
    order.forEach((id, i) => {
      const h = Math.max(0.0001, (pct[id] / 100) * H * fill.current);
      const gr = groups.current[i];
      if (gr) {
        gr.position.y = y + h / 2;
        gr.scale.y = h;
      }
      y += h;
    });
  });
  let acc = 0.08;
  const mids = order.map((id) => {
    const h = (pct[id] / 100) * H;
    const m = acc + h / 2;
    acc += h;
    return m;
  });
  return (
    <group position={position}>
      {/* acrylic case */}
      <mesh position={[0, H / 2 + 0.08, 0]}>
        <boxGeometry args={[W + 0.08, H + 0.04, W + 0.08]} />
        <meshPhysicalMaterial color="#ffffff" transmission={0.96} thickness={0.05} roughness={0.04} ior={1.45} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.04, 0]} receiveShadow castShadow>
        <boxGeometry args={[W + 0.3, 0.08, W + 0.3]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.4} />
      </mesh>
      {order.map((id, i) => {
        const c = COMPONENTS.find((x) => x.id === id)!;
        const hi = active === id;
        return (
          <group key={id} ref={(el) => (groups.current[i] = el)}>
            {id === 'air' ? (
              <mesh>
                <boxGeometry args={[W, 1, W]} />
                <meshPhysicalMaterial color="#5aa7ff" transmission={0.75} roughness={0.08} thickness={1} transparent opacity={0.8} emissive={hi ? '#60a5fa' : '#000000'} emissiveIntensity={hi ? 0.3 : 0} />
              </mesh>
            ) : id === 'udara' ? (
              <AirBlock w={W} hi={hi} />
            ) : (
              <mesh castShadow>
                <boxGeometry args={[W, 1, W]} />
                <SoilMaterial tex={COMP_TEX[id]} repeat={[1, 1]} color={id === 'mineral' ? '#e6c79a' : '#ffffff'} emissive={hi ? c.color : '#000000'} emissiveIntensity={hi ? 0.25 : 0} />
              </mesh>
            )}
          </group>
        );
      })}
      {scanned &&
        order.map((id, i) => {
          const c = COMPONENTS.find((x) => x.id === id)!;
          return <Label3D key={id} position={[W / 2 + 0.1, mids[i], 0]} title={`${pct[id]}% ${c.label}`} color={c.color === '#94a3b8' ? '#475569' : c.color} active={active === id} onClick={() => setPembentukan({ component: active === id ? null : id })} small={pct[id] < 8} />;
        })}
      {!scanned && <Label3D position={[0, H + 0.5, 0]} side="center" title="Kolom komposisi" sub="Tekan “Pindai Komposisi”" color="#475569" small />}
    </group>
  );
};

/** Air: near-invisible volume filled with rising bubbles (scale.y set by parent). */
const AirBlock: React.FC<{ w: number; hi: boolean }> = ({ w, hi }) => {
  const bubbles = useRef<THREE.InstancedMesh>(null);
  const data = useMemo(() => {
    const r = mulberry32(4);
    return Array.from({ length: 40 }, () => ({ x: (r() - 0.5) * (w - 0.15), z: (r() - 0.5) * (w - 0.15), u: r(), v: 0.08 + r() * 0.1, s: 0.025 + r() * 0.04 }));
  }, [w]);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame((_, dt) => {
    const im = bubbles.current;
    if (!im) return;
    // parent scales y by the block height; undo it for round bubbles
    const sy = Math.max(0.0001, im.parent?.scale.y ?? 1);
    data.forEach((b, i) => {
      b.u = (b.u + b.v * dt) % 1;
      m.makeScale(b.s, b.s / sy, b.s).setPosition(b.x, b.u - 0.5, b.z);
      im.setMatrixAt(i, m);
    });
    im.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <mesh>
        <boxGeometry args={[w, 1, w]} />
        <meshPhysicalMaterial color={hi ? '#e2e8f0' : '#ffffff'} roughness={0.25} transparent opacity={hi ? 0.32 : 0.1} depthWrite={false} />
      </mesh>
      <instancedMesh ref={bubbles} args={[undefined, undefined, data.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 14, 10]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0} transmission={0.9} thickness={0.1} ior={1.1} clearcoat={1} transparent opacity={0.75} envMapIntensity={1.5} />
      </instancedMesh>
    </group>
  );
};

/* ------------------------------------------------------------------ 1B --- */

const CM = 1 / 40; // world units per cm
const COLUMN_H = 5.2;

function parentTex(parent: ParentMaterial): { O: TexId; A: TexId; B: TexId; C: TexId; R: TexId; tintB?: string; tintC?: string } {
  switch (parent) {
    case 'vulkanik':
      return { O: 'horizon_o', A: 'andosol', B: 'horizon_b', C: 'horizon_c', R: 'bedrock_r', tintB: '#d9b48f' };
    case 'kapur':
      return { O: 'horizon_o', A: 'terra_rossa', B: 'terra_rossa', C: 'horizon_c', R: 'limestone', tintB: '#e8b8a0', tintC: '#f1e8d8' };
    case 'aluvial':
      return { O: 'horizon_o', A: 'horizon_a', B: 'alluvial', C: 'alluvial', R: 'bedrock_r', tintC: '#d7d0c4' };
    case 'gambut':
      return { O: 'peat', A: 'horizon_o', B: 'clay', C: 'alluvial', R: 'bedrock_r', tintB: '#b7b2ab' };
  }
}

function topTexFor(p: Profile, organisms: number, parent: ParentMaterial): TexId {
  if (p.stage === 'batuan' || p.stage === 'fisik') return parent === 'kapur' ? 'limestone' : 'bedrock_r';
  if (p.stage === 'kimiawi') return 'horizon_c';
  if (p.stage === 'biologis') return organisms > 20 ? 'lichen_rock' : 'horizon_c';
  if (parent === 'gambut') return 'litter_top';
  return organisms > 35 ? 'grass_top' : 'litter_top';
}

const Pelapukan: React.FC = () => {
  const f = usePembentukan((s) => s.factors);
  const rain = usePembentukan((s) => s.rain);
  const p = formSoil(f);
  const t = parentTex(f.parent);
  // soil above bedrock, scaled to fit the column if needed
  const soil = (p.O + p.A + p.B + p.C) * CM;
  const k = soil > COLUMN_H - 0.6 ? (COLUMN_H - 0.6) / soil : 1;
  const tilt = THREE.MathUtils.degToRad(f.slope) * 0.6;
  const layers: SoilLayer[] = [
    { id: 'O', tex: t.O, thickness: p.O * CM * k, wave: 0.04, topTex: topTexFor(p, f.organisms, f.parent) },
    { id: 'A', tex: t.A, thickness: p.A * CM * k, wave: 0.08 },
    { id: 'B', tex: t.B, thickness: p.B * CM * k, color: t.tintB, wave: 0.1 },
    { id: 'C', tex: t.C, thickness: p.C * CM * k, color: t.tintC, wave: 0.12 },
    { id: 'R', tex: t.R, thickness: COLUMN_H - soil * k },
  ];
  const W = 6.4;
  const D = 3.2;
  const progress = p.progress;
  // early weathering debris + pioneer life
  const debris = p.stage === 'batuan' ? 0 : Math.round(9 * Math.max(0, 1 - progress * 2.2));
  const plants = Math.round(Math.min(1, Math.max(0, progress - 0.12) * 2) * (f.organisms / 100) * 6);
  const ys = (x: number) => surfaceY(COLUMN_H, tilt, x);
  const r = mulberry32(17);
  const plantXs = Array.from({ length: 6 }, (_, i) => -2.5 + i * 1 + (r() - 0.5) * 0.4);
  // labels at the right edge, middle of each visible horizon
  let acc = COLUMN_H;
  const labelY = layers.map((l) => {
    const mid = acc - l.thickness / 2;
    acc -= l.thickness;
    return mid;
  });
  // keep labels of thin horizons apart (min gap, pushed downward, clamped)
  const GAP = 0.44;
  let prev = Infinity;
  layers.forEach((l, i) => {
    if (l.thickness < 0.06) return;
    labelY[i] = Math.min(labelY[i], prev - GAP);
    prev = labelY[i];
  });
  const lowest = Math.min(...labelY.filter((_, i) => layers[i].thickness >= 0.06));
  if (lowest < 0.25) {
    const lift = 0.25 - lowest;
    layers.forEach((l, i) => {
      if (l.thickness >= 0.06) labelY[i] += lift;
    });
  }
  const real = { O: p.O, A: p.A, B: p.B, C: p.C };
  return (
    <group>
      <SceneCamera target={[0.3, 3.3, 0]} dir={[0.42, 0.26, 1]} fit={[13, 9.6]} />
      <SoilColumn layers={layers} width={W} depth={D} tilt={tilt} seed={5} />
      <Cracks visible={p.stage === 'fisik' || p.stage === 'batuan' || p.stage === 'kimiawi'} W={W} D={D} y={ys(0)} tilt={tilt} />
      {Array.from({ length: debris }, (_, i) => {
        const x = -2.6 + (i / Math.max(1, debris - 1)) * 5.2 + (r() - 0.5) * 0.5;
        const z = (r() - 0.5) * 2.4;
        return <Rock key={i} position={[x, ys(x) + 0.05, z]} radius={0.12 + r() * 0.16} seed={i + 30} tex={f.parent === 'kapur' ? 'limestone' : 'bedrock_r'} lumpy={0.45} />;
      })}
      {f.organisms > 50 && progress > 0.4 && f.parent !== 'gambut' && <LeafLitter area={[W - 0.5, D - 0.5]} y={(x) => ys(x) + 0.02} count={Math.round(f.organisms / 4)} seed={8} />}
      {plantXs.slice(0, plants).map((x, i) => (
        <Plant key={i} position={[x, ys(x), i === 0 ? D / 2 - 0.08 : (r() - 0.5) * 2]} height={0.5 + progress * 0.85} rootDepth={Math.min((p.A + p.B * 0.5) * CM * k + 0.2, 2.4)} rootSpread={0.35 + progress * 0.4} rootZ={i === 0 ? 0.1 : 0} showRoots={i === 0} seed={i + 2} vigor={0.5 + progress * 0.5} />
      ))}
      {rain && <Rain area={[W, D]} top={COLUMN_H + 3.2} bottom={COLUMN_H} intensity={Math.min(1.6, f.rain / 2000)} />}
      <DepthRuler x={-W / 2 - 0.45} top={COLUMN_H} cmPerUnit={1 / (CM * k)} />
      {layers.map((l, i) => {
        if (l.thickness < 0.06) return null;
        const h = HORIZON_BY_ID[l.id as 'O'];
        const cm = l.id === 'R' ? null : Math.round(real[l.id as 'O']);
        return <Label3D key={l.id} position={[W / 2, labelY[i] - Math.tan(tilt) * (W / 2) * 0, D / 2]} title={`${h.name} · ${h.alias}`} sub={cm !== null ? `± ${cm} cm` : 'batuan pejal'} color={h.ui} small={l.thickness < 0.3} />;
      })}
    </group>
  );
};

/** Hairline fractures on the exposed rock surface during physical weathering. */
const Cracks: React.FC<{ visible: boolean; W: number; D: number; y: number; tilt: number }> = ({ visible, W, D, y, tilt }) => {
  const lines = useMemo(() => {
    const r = mulberry32(3);
    return Array.from({ length: 9 }, () => {
      const x0 = (r() - 0.5) * (W - 0.6);
      const z0 = (r() - 0.5) * (D - 0.6);
      const pts = [new THREE.Vector3(x0, 0, z0)];
      for (let k = 0; k < 4; k++) {
        const last = pts[pts.length - 1];
        pts.push(new THREE.Vector3(last.x + (r() - 0.5) * 0.8, 0, last.z + (r() - 0.5) * 0.6));
      }
      return new THREE.CatmullRomCurve3(pts);
    });
  }, [W, D]);
  if (!visible) return null;
  return (
    <group position={[0, y + 0.012, 0]} rotation={[0, 0, -tilt]}>
      {lines.map((c, i) => (
        <mesh key={i}>
          <tubeGeometry args={[c, 20, 0.018, 4, false]} />
          <meshStandardMaterial color="#1f2328" roughness={1} />
        </mesh>
      ))}
    </group>
  );
};

/** Vertical depth scale (0 at the surface) in real centimetres. */
const DepthRuler: React.FC<{ x: number; top: number; cmPerUnit: number }> = ({ x, top, cmPerUnit }) => {
  const step = cmPerUnit > 60 ? 50 : 25;
  const ticks: number[] = [];
  for (let cm = 0; cm / cmPerUnit <= top - 0.05; cm += step) ticks.push(cm);
  return (
    <group position={[x, 0, 1.6]}>
      <mesh position={[0, top / 2, 0]} castShadow>
        <boxGeometry args={[0.06, top, 0.06]} />
        <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.5} />
      </mesh>
      {ticks.map((cm) => (
        <group key={cm} position={[0, top - cm / cmPerUnit, 0]}>
          <mesh position={[0.12, 0, 0]}>
            <boxGeometry args={[0.24, 0.025, 0.04]} />
            <meshStandardMaterial color="#1e293b" />
          </mesh>
          <Label3D position={[-0.05, 0, 0]} side="left" title={`${cm} cm`} color="#334155" small />
        </group>
      ))}
    </group>
  );
};

/* ---------------------------------------------------------------- lens --- */

/** Micro view of soil pores: mineral grains, water films, air gaps, humus. */
const MicroPores: React.FC = () => {
  const site = usePembentukan((s) => s.site);
  const pct = SITES[site].pct;
  const grains = useMemo(() => {
    const r = mulberry32(site.length * 31 + 7);
    const out: Array<{ p: [number, number, number]; s: number; kind: 'mineral' | 'organik'; seed: number }> = [];
    const n = Math.round(34 + pct.mineral * 0.4);
    for (let i = 0; i < n; i++) {
      const kind = r() < pct.organik / 22 ? 'organik' : 'mineral';
      out.push({ p: [(r() - 0.5) * 7, 0.4 + r() * 3.4, (r() - 0.5) * 3], s: kind === 'organik' ? 0.22 + r() * 0.15 : 0.3 + r() * 0.35, kind, seed: i });
    }
    return out;
  }, [site, pct.mineral, pct.organik]);
  const water = useMemo(() => {
    const r = mulberry32(5);
    const n = Math.round(pct.air * 0.9);
    return Array.from({ length: n }, () => {
      const a = grains[Math.floor(r() * grains.length)];
      return { p: [a.p[0] + (r() - 0.5) * 0.5, a.p[1] - a.s * 0.6, a.p[2] + (r() - 0.5) * 0.5] as [number, number, number], s: 0.18 + r() * 0.2 };
    });
  }, [grains, pct.air]);
  const bubbles = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!bubbles.current) return;
    bubbles.current.children.forEach((c, i) => {
      c.position.y = 0.6 + ((clock.elapsedTime * 0.25 + i * 0.37) % 1) * 3.4;
    });
  });
  const air = Math.round(pct.udara / 2.5);
  return (
    <group>
      <SceneCamera target={[0, 2.2, 0]} dir={[0.25, 0.25, 1]} fit={[9, 5.2]} />
      {grains.map((g) => (
        <Rock key={g.seed} position={g.p} radius={g.s} seed={g.seed} tex={g.kind === 'organik' ? 'compost' : 'sand'} color={g.kind === 'organik' ? '#ffffff' : '#efe4d2'} lumpy={g.kind === 'organik' ? 0.5 : 0.3} squash={0.85} />
      ))}
      {water.map((w, i) => (
        <mesh key={i} position={w.p} scale={[w.s * 1.5, w.s * 1.1, w.s * 1.3]}>
          <sphereGeometry args={[1, 20, 14]} />
          <meshPhysicalMaterial color="#3b8eea" transmission={0.55} roughness={0.03} thickness={0.8} ior={1.33} transparent opacity={0.9} emissive="#1e40af" emissiveIntensity={0.12} />
        </mesh>
      ))}
      <group ref={bubbles}>
        {Array.from({ length: air }, (_, i) => (
          <mesh key={i} position={[-3 + (i / Math.max(1, air - 1)) * 6, 1, ((i * 0.61) % 1) * 2 - 1]}>
            <sphereGeometry args={[0.09 + (i % 3) * 0.03, 16, 12]} />
            <meshPhysicalMaterial color="#ffffff" transmission={0.95} roughness={0} thickness={0.1} transparent opacity={0.6} />
          </mesh>
        ))}
      </group>
      <Label3D position={[-3.2, 4.4, 0]} side="center" title={`Pori-pori tanah · ${SITES[site].label}`} sub="Perbesaran ± 100×" color="#0f172a" />
      <Label3D position={[2.7, 3.4, 1.2]} title="Butiran mineral" sub={`${pct.mineral}%`} color="#b7833f" small />
      <Label3D position={[2.7, 2.7, 1.2]} title="Lapisan air" sub={`${pct.air}%`} color="#2563eb" small />
      <Label3D position={[2.7, 2.0, 1.2]} title="Gelembung udara" sub={`${pct.udara}%`} color="#475569" small />
      <Label3D position={[2.7, 1.3, 1.2]} title="Humus" sub={`${pct.organik}%`} color="#3f2a1a" small />
    </group>
  );
};

/** Drives the timeline while "play" is on (≈ 8 s from now to 2.000 tahun). */
export const TimePlayer: React.FC = () => {
  const acc = useRef(0);
  useFrame((_, dt) => {
    const s = pembentukanStore.get();
    if (!s.playing) return;
    acc.current += dt;
    if (acc.current < 1 / 24) return;
    const step = acc.current * 250;
    acc.current = 0;
    const y = Math.min(2000, s.factors.years + step);
    setPembentukan({ factors: { ...s.factors, years: y }, playing: y < 2000 });
  });
  return null;
};
