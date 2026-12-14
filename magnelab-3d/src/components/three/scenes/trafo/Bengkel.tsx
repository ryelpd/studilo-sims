import React, { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import type { ThreeElements, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial, usePbrMaps } from '../../textures';
import { BENCH_TOP, Bulb, LabBench, PowerSupply, Readout } from '../../kit/Props';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { useDrag } from '../../kit/useDrag';
import { OKABE } from '../../kit/colors';
import { useUi } from '../../../../store/uiStore';
import { setTrafo, trafoInput, useTrafo, type TrafoPart } from '../../../../store/trafoStore';
import { fmt, lcd, transformer } from '../../../../science/trafo';
import { AcClock, BindingPosts, FluxPath, LaminatedCore, LeadSet, Winding } from './parts';

/* ============================================================================
 * Sub-lab 4A — Bengkel Transformator.
 * Cutaway lab transformer on a maple base: laminated silicon-steel U-I core,
 * primary coil (left) fed by the AC/DC bench supply, secondary coil (right)
 * driving a load (lamp + slide rheostat = R_beban) through a digital meter.
 * Load-driven model from science/trafo.ts; AC shown slowed down.
 * ========================================================================== */

const Y = BENCH_TOP;
const CORE = { w: 2.0, h: 1.8, d: 0.44, t: 0.34 };
const BASE_H = 0.08;
const CORE_Y = Y + BASE_H + 0.04;
const TZ = -0.1;
const LIMB_X = (CORE.w - CORE.t) / 2;
const COIL = { h: 1.0, rIn: 0.3, rOut: 0.46 };
const COIL_Y = CORE_Y + CORE.h / 2;

const PS_POS: [number, number, number] = [-2.8, Y, 0.3];
const PS_ROT = 0.32;
const METER_POS: [number, number, number] = [2.55, Y, -1.35];
const RHEO_POS: [number, number, number] = [2.3, Y, 1.05];
const LAMP_POS: [number, number, number] = [3.55, Y, -0.25];

/** world position of a point given in a group's local frame (rotation about Y only) */
function at(pos: [number, number, number], rotY: number, p: [number, number, number]): [number, number, number] {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  return [pos[0] + p[0] * c + p[2] * s, pos[1] + p[1], pos[2] - p[0] * s + p[2] * c];
}

/* ---------------------------- R ↔ slider ---------------------------------- */
const R_MIN = 1;
const R_MAX = 1000;
const SLIDE = 0.6;
export const rToU = (R: number) => Math.log(THREE.MathUtils.clamp(R, R_MIN, R_MAX) / R_MIN) / Math.log(R_MAX / R_MIN);
export const uToR = (u: number) => {
  const r = R_MIN * Math.pow(R_MAX / R_MIN, THREE.MathUtils.clamp(u, 0, 1));
  const mag = Math.pow(10, Math.floor(Math.log10(r)));
  return Math.round(r / (mag / 10)) * (mag / 10);
};

/* ------------------------------ meter ------------------------------------- */

const printed = new Map<string, THREE.CanvasTexture>();
function printTex(text: string, color = '#e2e8f0', bg = 'rgba(0,0,0,0)', w = 256, h = 64) {
  const k = `${text}|${color}|${bg}|${w}x${h}`;
  let t = printed.get(k);
  if (!t)
    printed.set(
      k,
      (t = canvasTexture(w, h, (ctx, W, H) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = color;
        ctx.font = `700 ${H * 0.56}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, W / 2, H * 0.54);
      })),
    );
  return t;
}

const Printed: React.FC<{ text: string; w: number; h: number; color?: string; bg?: string } & ThreeElements['group']> = ({ text, w, h, color, bg, ...rest }) => (
  <group {...rest}>
    <mesh>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={printTex(text, color, bg, 256, Math.round(256 * (h / w)))} transparent toneMapped={false} />
    </mesh>
  </group>
);

/** Bench digital meter with two LCD channels (V and A), front +Z, tilted back. */
export const DigitalMeter: React.FC<{ v: string; a: string; title: string; vSym: string; aSym: string; onClick?: (e: ThreeEvent<MouseEvent>) => void } & ThreeElements['group']> = ({ v, a, title, vSym, aSym, onClick, ...rest }) => {
  const rub = usePbrMaps('rubber', [1.5, 1.5]);
  return (
    <group {...rest}>
      <group rotation={[-0.22, 0, 0]} position={[0, 0.02, 0]}>
        <RoundedBox args={[0.98, 1.16, 0.26]} radius={0.06} smoothness={3} position={[0, 0.58, 0]} castShadow receiveShadow onClick={onClick}>
          <meshStandardMaterial normalMap={rub.normalMap} roughnessMap={rub.roughnessMap} color="#f2b705" roughness={0.75} />
        </RoundedBox>
        <RoundedBox args={[0.84, 1.02, 0.08]} radius={0.03} smoothness={2} position={[0, 0.58, 0.11]} onClick={onClick}>
          <PbrMaterial tex="bakelite" color="#30343a" roughness={0.5} />
        </RoundedBox>
        <Printed text={title} w={0.7} h={0.09} position={[0, 1.02, 0.152]} color="#f8fafc" />
        <Printed text={vSym} w={0.16} h={0.08} position={[-0.31, 0.86, 0.152]} color="#86efac" />
        <Readout position={[0.05, 0.78, 0.153]} text={v} unit="V~" w={0.6} h={0.2} />
        <Printed text={aSym} w={0.16} h={0.08} position={[-0.31, 0.57, 0.152]} color="#fca5a5" />
        <Readout position={[0.05, 0.49, 0.153]} text={a} unit="A~" w={0.6} h={0.2} color="#fca5a5" />
        {/* range dial + jacks */}
        <mesh position={[0, 0.24, 0.17]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.11, 0.05, 32]} />
          <PbrMaterial tex="bakelite" color="#111318" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.24, 0.198]} rotation={[0, 0, 0.6]}>
          <boxGeometry args={[0.025, 0.16, 0.01]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.4} />
        </mesh>
        {[-0.3, 0.3].map((x, i) => (
          <mesh key={x} position={[x, 0.2, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.03, 20]} />
            <meshPhysicalMaterial color={i ? '#b91c1c' : '#111827'} roughness={0.35} clearcoat={0.6} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/* ----------------------------- rheostat ----------------------------------- */

const Rheostat: React.FC<{ R: number; onClick?: (e: ThreeEvent<MouseEvent>) => void; heat: number } & ThreeElements['group']> = ({ R, onClick, heat, ...rest }) => {
  const helix = useMemo(() => {
    const turns = 70;
    const pts: THREE.Vector3[] = [];
    const n = turns * 16;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const a = f * turns * Math.PI * 2;
      pts.push(new THREE.Vector3((f - 0.5) * 1.18, Math.cos(a) * 0.118, Math.sin(a) * 0.118));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.0055, 5, false);
  }, []);
  const u = rToU(R);
  const sx = -SLIDE + 2 * SLIDE * u;
  const drag = useDrag({
    axis: 'x',
    planeY: Y + 0.45,
    bounds: [[RHEO_POS[0] - SLIDE, RHEO_POS[0] + SLIDE]],
    getPosition: () => new THREE.Vector3(RHEO_POS[0] + sx, Y + 0.45, RHEO_POS[2]),
    onDrag: (p) => setTrafo({ R: uToR((p.x - RHEO_POS[0] + SLIDE) / (2 * SLIDE)) }),
  });
  return (
    <group {...rest}>
      <RoundedBox args={[1.62, 0.06, 0.4]} radius={0.02} smoothness={2} position={[0, 0.03, 0]} castShadow receiveShadow onClick={onClick}>
        <PbrMaterial tex="wood_base" repeat={[1.4, 0.4]} roughness={0.55} clearcoat={0.4} />
      </RoundedBox>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.72, 0, 0]}>
          <RoundedBox args={[0.07, 0.5, 0.3]} radius={0.015} smoothness={2} position={[0, 0.3, 0]} castShadow>
            <PbrMaterial tex="aluminum" color="#b8c0ca" metalness={0.9} roughness={0.35} />
          </RoundedBox>
          <mesh position={[s * 0.05, 0.12, 0.1]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.06, 16]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
          </mesh>
        </group>
      ))}
      {/* ceramic former + resistance wire */}
      <mesh position={[0, 0.27, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow onClick={onClick}>
        <cylinderGeometry args={[0.11, 0.11, 1.3, 40]} />
        <meshPhysicalMaterial color="#efe9dc" roughness={0.3} clearcoat={0.8} clearcoatRoughness={0.2} />
      </mesh>
      <mesh geometry={helix} position={[0, 0.27, 0]} castShadow onClick={onClick}>
        <PbrMaterial tex="nickel" metalness={1} roughness={0.3} color="#cfd5dc" emissive="#ff4a12" emissiveIntensity={heat} />
      </mesh>
      {/* slider rod + wiper */}
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[1.44, 0.035, 0.035]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.22} />
      </mesh>
      <group position={[sx, 0.45, 0]}>
        <RoundedBox args={[0.13, 0.11, 0.13]} radius={0.025} smoothness={2} castShadow>
          <PbrMaterial tex="bakelite" color="#1f2937" roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, -0.09, 0]}>
          <boxGeometry args={[0.03, 0.08, 0.05]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
        </mesh>
        <mesh position={[0, 0.1, 0]} castShadow>
          <cylinderGeometry args={[0.04, 0.05, 0.1, 20]} />
          <meshPhysicalMaterial color="#dc2626" roughness={0.3} clearcoat={0.8} />
        </mesh>
        {/* generous invisible grab handle */}
        <mesh {...drag.handlers} visible={false}>
          <boxGeometry args={[0.3, 0.4, 0.4]} />
        </mesh>
      </group>
    </group>
  );
};

/** Yoke clamp bars and bolts, instanced (2 draw calls). */
const Clamps: React.FC = () => {
  const bars = React.useRef<THREE.InstancedMesh>(null);
  const bolts = React.useRef<THREE.InstancedMesh>(null);
  React.useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    let k = 0;
    let j = 0;
    for (const yy of [CORE.t / 2, CORE.h - CORE.t / 2])
      for (const sz of [-1, 1]) {
        const y = CORE_Y + yy;
        const z = TZ + sz * (CORE.d / 2 + 0.022);
        bars.current?.setMatrixAt(k++, m.makeTranslation(0, y, z));
        for (const bx of [-0.96, 0.96]) bolts.current?.setMatrixAt(j++, m.compose(new THREE.Vector3(bx, y, z + sz * 0.03), q, new THREE.Vector3(1, 1, 1)));
      }
    [bars.current, bolts.current].forEach((im) => {
      if (!im) return;
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    });
  }, []);
  return (
    <>
      <instancedMesh ref={bars} args={[undefined, undefined, 4]} castShadow>
        <boxGeometry args={[2.1, CORE.t * 0.42, 0.035]} />
        <PbrMaterial tex="aluminum" color="#c3cad3" metalness={0.9} roughness={0.32} />
      </instancedMesh>
      <instancedMesh ref={bolts} args={[undefined, undefined, 8]} castShadow>
        <cylinderGeometry args={[0.032, 0.032, 0.03, 6]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.28} />
      </instancedMesh>
    </>
  );
};

/* ------------------------------ scene ------------------------------------- */

export const Bengkel: React.FC = () => {
  const s = useTrafo((st) => st);
  const fieldLines = useUi((u) => u.fieldLines);
  const xray = useUi((u) => u.xray);
  const r = transformer(trafoInput(s));
  const ac = s.source === 'AC';
  const pick = (p: TrafoPart) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setTrafo({ selected: p });
  };
  // marker amplitudes (log-ish so both small and large currents read)
  const ampOf = (I: number) => (I <= 1e-6 ? 0 : THREE.MathUtils.clamp(0.35 + Math.log10(I + 1) * 0.6, 0.2, 1));
  const lampGlow = ac ? THREE.MathUtils.clamp(Math.sqrt(r.Ps / 60), 0, 1) : 0;
  const dcHeat = ac ? 0 : THREE.MathUtils.clamp(r.Ip / 20, 0.05, 0.9);
  const loadHeat = ac ? THREE.MathUtils.clamp((r.Ps - 150) / 1500, 0, 0.6) : 0;

  const post = {
    P1: [-1.2, Y + BASE_H, TZ + 0.5] as [number, number, number],
    P2: [-0.78, Y + BASE_H, TZ + 0.5] as [number, number, number],
    S1: [0.78, Y + BASE_H, TZ + 0.5] as [number, number, number],
    S2: [1.2, Y + BASE_H, TZ + 0.5] as [number, number, number],
  };
  const top = (p: [number, number, number]): [number, number, number] => [p[0], p[1] + 0.13, p[2]];
  const psRed = at(PS_POS, PS_ROT, [0.25, 0.18, 0.46]);
  const psBlack = at(PS_POS, PS_ROT, [0.45, 0.18, 0.46]);
  const meterIn = [METER_POS[0] + 0.3, Y + 0.22, METER_POS[2] + 0.2] as [number, number, number];
  const meterCom = [METER_POS[0] - 0.3, Y + 0.22, METER_POS[2] + 0.2] as [number, number, number];
  const rheoA = [RHEO_POS[0] - 0.77, Y + 0.12, RHEO_POS[2] + 0.1] as [number, number, number];
  const rheoB = [RHEO_POS[0] + 0.77, Y + 0.12, RHEO_POS[2] + 0.1] as [number, number, number];
  const lampA = [LAMP_POS[0] - 0.22, Y + 0.05, LAMP_POS[2] + 0.12] as [number, number, number];
  const lampB = [LAMP_POS[0] + 0.22, Y + 0.05, LAMP_POS[2] + 0.12] as [number, number, number];
  const sag = (a: [number, number, number], b: [number, number, number], lift = 0.25): Array<[number, number, number]> => [
    a,
    [a[0] + (b[0] - a[0]) * 0.08, Math.max(a[1], b[1]) + lift * 0.4, a[2] + (b[2] - a[2]) * 0.08],
    [a[0] + (b[0] - a[0]) * 0.5, Y + 0.025, a[2] + (b[2] - a[2]) * 0.5 + 0.05],
    [a[0] + (b[0] - a[0]) * 0.92, Math.max(a[1], b[1]) + lift * 0.4, a[2] + (b[2] - a[2]) * 0.92],
    b,
  ];
  const coilLead = (x: number, side: -1 | 1, p: [number, number, number]): Array<[number, number, number]> => [
    [x + side * 0.18, COIL_Y - COIL.h / 2 + 0.06, TZ + COIL.rOut * 0.85],
    [x + side * 0.22, COIL_Y - COIL.h / 2 - 0.12, TZ + 0.5],
    top(p),
  ];

  const typeColor = r.type === 'Step-Up' ? '#b45309' : r.type === 'Step-Down' ? '#1d4ed8' : '#475569';
  const fluxMode = !fieldLines ? 'off' : ac ? 'ac' : 'dc';

  return (
    <>
      <SceneCamera target={[0.3, 1.68, -0.1]} dir={[0.08, 0.36, 1]} fit={[7.7, 3.0]} minDistance={3} maxDistance={24} />
      <AcClock running={ac} />
      <LabBench width={8.6} depth={4.2} />

      {/* ---------- transformer ---------- */}
      <group>
        <RoundedBox args={[2.9, BASE_H, 1.3]} radius={0.025} smoothness={3} position={[0, Y + BASE_H / 2, TZ]} castShadow receiveShadow>
          <PbrMaterial tex="wood_base" repeat={[1.8, 0.8]} roughness={0.5} clearcoat={0.5} clearcoatRoughness={0.25} />
        </RoundedBox>
        {/* rubber feet strips under the core */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * LIMB_X, Y + BASE_H + 0.02, TZ]} castShadow receiveShadow>
            <boxGeometry args={[0.5, 0.04, 0.62]} />
            <PbrMaterial tex="rubber" roughness={0.9} />
          </mesh>
        ))}
        <LaminatedCore {...CORE} plates={18} position={[0, CORE_Y, TZ]} onClick={pick('inti')} />
        {/* clamp bars + bolts on the yokes (instanced) */}
        <Clamps />
        <Winding
          turns={s.Np}
          height={COIL.h}
          rIn={COIL.rIn}
          rOut={COIL.rOut}
          cutAt={0.45}
          current={ampOf(r.Ip)}
          phase={ac ? 'cos' : 'dc'}
          heat={dcHeat}
          ghost={xray}
          position={[-LIMB_X, COIL_Y, TZ]}
          onClick={pick('primer')}
        />
        <Winding
          turns={s.Ns}
          height={COIL.h}
          rIn={COIL.rIn}
          rOut={COIL.rOut}
          cutAt={-0.45}
          current={ac ? ampOf(r.Is) : 0}
          phase="cos"
          ghost={xray}
          position={[LIMB_X, COIL_Y, TZ]}
          onClick={pick('sekunder')}
        />
        {fieldLines && <FluxPath x0={-LIMB_X} y0={CORE.t / 2} x1={LIMB_X} y1={CORE.h - CORE.t / 2} amp={ac ? 1 : 0.8} mode={fluxMode} loops={2} spread={0.11} position={[0, CORE_Y, TZ]} />}
        {/* terminals */}
        <BindingPosts
          posts={[
            { p: post.P1, color: '#b91c1c' },
            { p: post.P2, color: '#111827' },
            { p: post.S1, color: '#b91c1c' },
            { p: post.S2, color: '#111827' },
          ]}
        />
        <Printed text="PRIMER" w={0.5} h={0.09} position={[-0.99, Y + BASE_H + 0.002, TZ + 0.62]} rotation={[-Math.PI / 2, 0, 0]} color="#3b2a1a" />
        <Printed text="SEKUNDER" w={0.6} h={0.09} position={[0.99, Y + BASE_H + 0.002, TZ + 0.62]} rotation={[-Math.PI / 2, 0, 0]} color="#3b2a1a" />
      </group>

      {/* ---------- primary circuit ---------- */}
      <group onClick={pick('sumber')}>
        <PowerSupply position={PS_POS} rotation={[0, PS_ROT, 0]} volts={s.Vp} amps={r.Ip} mode={s.source} />
      </group>

      {/* ---------- secondary circuit ---------- */}
      <DigitalMeter position={METER_POS} v={lcd(r.Vs)} a={lcd(r.Is)} title="SEKUNDER (rms)" vSym="Vs" aSym="Is" onClick={pick('meter')} />
      <Rheostat position={RHEO_POS} R={s.R} heat={loadHeat} onClick={pick('beban')} />
      <group position={LAMP_POS} onClick={pick('beban')}>
        <RoundedBox args={[0.62, 0.07, 0.42]} radius={0.02} smoothness={2} position={[0, 0.035, 0]} castShadow receiveShadow>
          <PbrMaterial tex="wood_base" repeat={[0.6, 0.4]} roughness={0.55} clearcoat={0.4} />
        </RoundedBox>
        <Bulb glow={lampGlow} position={[0, 0.07, -0.02]} scale={2.3} />
      </group>

      <LeadSet
        leads={[
          { points: coilLead(-LIMB_X, -1, post.P1), color: '#c2410c', radius: 0.011 },
          { points: coilLead(-LIMB_X, 1, post.P2), color: '#c2410c', radius: 0.011 },
          { points: coilLead(LIMB_X, -1, post.S1), color: '#c2410c', radius: 0.011 },
          { points: coilLead(LIMB_X, 1, post.S2), color: '#c2410c', radius: 0.011 },
          { points: sag(psRed, top(post.P1)), color: '#dc2626' },
          { points: sag(psBlack, top(post.P2), 0.18), color: '#1f2937' },
          { points: sag(top(post.S1), meterIn, 0.2), color: '#dc2626' },
          { points: sag(meterCom, rheoA, 0.15), color: '#1f2937' },
          { points: sag(rheoB, lampA, 0.15), color: '#1f2937' },
          { points: sag(lampB, top(post.S2), 0.2), color: '#1f2937' },
        ]}
      />

      {/* ---------- labels ---------- */}
      <Label3D position={[-LIMB_X - 0.3, COIL_Y + 0.62, TZ]} side="left" color="#b45309" title="Kumparan Primer" sub={`Np = ${fmt(s.Np, 4)} lilitan`} active={s.selected === 'primer'} onClick={() => setTrafo({ selected: 'primer' })} />
      <Label3D position={[LIMB_X + 0.3, COIL_Y + 0.62, TZ]} side="right" color="#0369a1" title="Kumparan Sekunder" sub={`Ns = ${fmt(s.Ns, 4)} lilitan`} active={s.selected === 'sekunder'} onClick={() => setTrafo({ selected: 'sekunder' })} />
      <Label3D position={[0, CORE_Y + CORE.h + 0.32, TZ]} side="center" color={ac ? typeColor : '#b91c1c'} title={ac ? r.type.toUpperCase() : 'SUMBER DC'} sub={ac ? `Vs/Vp = Ns/Np = ${fmt(r.ratio, 3)}` : 'Fluks tetap → Vs = 0'} active={s.selected === 'inti'} onClick={() => setTrafo({ selected: 'inti' })} />
      <Label3D position={at(PS_POS, PS_ROT, [0, 0.82, 0])} side="center" small color={ac ? '#b45309' : '#15803d'} title={ac ? `Sumber AC ${fmt(s.Vp, 4)} V` : `Sumber DC ${fmt(s.Vp, 4)} V`} sub={`Ip = ${fmt(r.Ip, 3)} A`} />
      <Label3D position={[RHEO_POS[0] - 0.4, Y + 0.85, RHEO_POS[2]]} side="center" small color="#334155" title={`R beban = ${fmt(s.R, 4)} Ω`} sub="geser tuas rheostat" />
      {fieldLines && <Label3D position={[0, CORE_Y + CORE.t / 2 - 0.02, TZ + 0.4]} side="center" small color={OKABE.B} title={ac ? 'Fluks Φ bolak-balik' : 'Fluks Φ tetap'} sub={ac ? 'ΔΦ/Δt ≠ 0 → GGL induksi' : 'ΔΦ/Δt = 0 → tidak ada GGL'} />}
    </>
  );
};
