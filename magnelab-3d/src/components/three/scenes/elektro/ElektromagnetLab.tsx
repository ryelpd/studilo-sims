import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial, usePbrMaps } from '../../textures';
import { BENCH_TOP, LabBench, PowerSupply, Statif } from '../../kit/Props';
import { Coil, Wire } from '../../kit/Coil';
import { Nail } from '../../kit/Props';
import { RightHand } from '../../kit/RightHand';
import { OKABE } from '../../kit/colors';
import { helixPoints, type Vec3 } from '../../../../science/field';
import { clipsLifted, emStrength } from '../../../../science/elektro';
import { useUi } from '../../../../store/uiStore';
import { elektroLive, setElektro, useElektro } from '../../../../store/elektroStore';
import { CopperWire, FlowMarkers, KnifeSwitch, MergedLines, PolyPath, Selectable, traceThrough, type TracedLine } from './common';
import { BellLab, CraneLab, RelayLab } from './DevicesEM';

/* ============================================================================
 * Sub-Lab 2B — Elektromagnet & aplikasinya.
 *   eksperimen  electromagnet (nail or air-core straw) hung from a retort
 *               stand above a dish of paperclips: N, I and core decide how
 *               many clips are lifted (instanced, physically chained).
 *   bel / relai / katrol  → DevicesEM.tsx (exploded / X-ray views)
 * ========================================================================== */

const Y0 = BENCH_TOP;

export const ElektromagnetLab: React.FC = () => {
  const mode = useElektro((s) => s.mode2b);
  return (
    <>
      {mode === 'eksperimen' && <StrengthExperiment />}
      {mode === 'bel' && <BellLab />}
      {mode === 'relai' && <RelayLab />}
      {mode === 'katrol' && <CraneLab />}
    </>
  );
};

/* ------------------------------------------------------------ paperclip --- */

let clipGeom: THREE.BufferGeometry | null = null;
/** steel paperclip (≈ 0.32 long along X, lying in XZ) — same shape as the kit Paperclip */
export function paperclipGeometry() {
  if (clipGeom) return clipGeom;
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
  clipGeom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.0065, 6, false);
  return clipGeom;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------ experiment --- */

const EM = { x: 0.42, z: -0.15, top: Y0 + 1.36, len: 0.6 };
const TIP_Y = EM.top - EM.len + 0.01;
const COIL = { r: 0.048, len: 0.34, cy: EM.top - 0.24 };
const DISH = { x: EM.x, z: EM.z, r: 0.34 };
const CLIPS = 34;

const StrengthExperiment: React.FC = () => {
  const turns = useElektro((s) => s.turns);
  const I = useElektro((s) => s.emCurrent);
  const core = useElektro((s) => s.core);
  const on = useElektro((s) => s.emOn);
  const fieldOn = useUi((s) => s.fieldLines);
  const hand = useUi((s) => s.rightHand);
  const xray = useUi((s) => s.xray);
  const n = on ? clipsLifted(turns, I, core) : 0;
  const strength = on ? emStrength(turns, I, core) : 0;
  const Ion = on ? I : 0;

  // helix path for the current markers (CCW seen from below while running down → tip = U)
  const coilPath = useMemo(() => new PolyPath(helixPoints([EM.x, COIL.cy, EM.z], [0, -1, 0], COIL.r + 0.008, COIL.len, Math.max(4, Math.round(turns / 4)), 20)), [turns]);

  // field lines of the electromagnet (dipole along the nail; shape only)
  const lines = useMemo<TracedLine[]>(() => {
    const L = core === 'besi' ? EM.len * 0.9 : COIL.len;
    const cy = core === 'besi' ? EM.top - EM.len / 2 : COIL.cy;
    const N = new THREE.Vector3(EM.x, cy - L * 0.45, EM.z);
    const S = new THREE.Vector3(EM.x, cy + L * 0.45, EM.z);
    const field = (p: THREE.Vector3, out: THREE.Vector3) => {
      out.set(0, 0, 0);
      const r = new THREE.Vector3();
      for (const [c, q] of [
        [N, 1],
        [S, -1],
      ] as const) {
        r.subVectors(p, c);
        const d2 = r.lengthSq() + 0.002;
        out.addScaledVector(r, q / (d2 * Math.sqrt(d2)));
      }
      return out;
    };
    const box = { min: [EM.x - 1.2, Y0 + 0.02, EM.z - 1.2] as Vec3, max: [EM.x + 1.2, Y0 + 2.2, EM.z + 1.2] as Vec3 };
    const out: TracedLine[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      const seed: Vec3 = [N.x + Math.cos(a) * 0.05, N.y - 0.02, N.z + Math.sin(a) * 0.05];
      out.push(traceThrough(field, seed, { box, step: 0.02, maxSteps: 500, stopIn: (p) => p.distanceTo(S) < 0.035 || p.distanceTo(N) < 0.02 }));
    }
    return out;
  }, [core]);

  const psu: Vec3 = [-1.65, Y0, -0.75];
  const sw: Vec3 = [-0.55, Y0, 0.6];
  const coilTop: Vec3 = [EM.x + COIL.r, COIL.cy + COIL.len / 2, EM.z];
  const coilBot: Vec3 = [EM.x - COIL.r, COIL.cy - COIL.len / 2, EM.z];
  return (
    <>
      <SceneCamera target={[-0.15, Y0 + 0.72, 0]} dir={[0.35, 0.4, 1]} fit={[3.4, 2.0]} minDistance={1.4} maxDistance={12} />
      <LabBench width={6} depth={3.4} />
      <Statif position={[EM.x - 0.72, Y0, EM.z]} height={1.7} armY={EM.top - Y0 + 0.06} arm={0.86} />
      {/* clamp boss holding the electromagnet */}
      <RoundedBox args={[0.12, 0.1, 0.12]} radius={0.015} smoothness={2} position={[EM.x, EM.top + 0.06, EM.z]} castShadow>
        <PbrMaterial tex="steel" metalness={0.85} roughness={0.4} />
      </RoundedBox>
      <Selectable part={core === 'besi' ? 'paku' : 'sedotan'}>
        {core === 'besi' ? (
          <Nail position={[EM.x, EM.top - EM.len / 2, EM.z]} rotation={[0, 0, -Math.PI / 2]} length={EM.len} />
        ) : (
          <mesh position={[EM.x, EM.top - EM.len / 2 + 0.03, EM.z]} renderOrder={2}>
            <cylinderGeometry args={[COIL.r - 0.012, COIL.r - 0.012, EM.len - 0.04, 28, 1, true]} />
            <meshPhysicalMaterial color="#eaf4ff" roughness={0.15} transparent opacity={0.45} side={THREE.DoubleSide} clearcoat={1} depthWrite={false} />
          </mesh>
        )}
      </Selectable>
      <Selectable part="kumparan">
        {xray && core === 'besi' ? (
          <mesh position={[EM.x, COIL.cy, EM.z]} renderOrder={3}>
            <cylinderGeometry args={[COIL.r + 0.006, COIL.r + 0.006, COIL.len, 32, 1, true]} />
            <meshPhysicalMaterial color="#f59e0b" roughness={0.3} metalness={0.6} transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
        ) : (
        <Coil position={[EM.x, COIL.cy, EM.z]} rotation={[0, 0, -Math.PI / 2]} radius={COIL.r} length={COIL.len} visualTurns={Math.max(4, Math.round(turns / 4))} wire={0.0075} glow={on ? Math.min(1, Ion / 2) * 0.5 : 0} />
        )}
      </Selectable>
      <CopperWire points={[coilTop, [coilTop[0] + 0.05, coilTop[1] + 0.12, coilTop[2]], [EM.x + 0.2, EM.top + 0.1, EM.z + 0.05]]} radius={0.006} enamel />
      <CopperWire points={[coilBot, [coilBot[0] - 0.08, coilBot[1] + 0.05, coilBot[2] + 0.04], [EM.x - 0.25, COIL.cy, EM.z + 0.06]]} radius={0.006} enamel />
      <Wire points={[[EM.x + 0.2, EM.top + 0.1, EM.z + 0.05], [EM.x + 0.1, EM.top + 0.25, EM.z - 0.1], [-0.4, EM.top + 0.1, -0.5], [psu[0] + 0.6, Y0 + 0.5, psu[2] + 0.2], [psu[0] + 0.39, Y0 + 0.18, psu[2] + 0.5]]} color="#c81e1e" radius={0.013} />
      <Wire points={[[EM.x - 0.25, COIL.cy, EM.z + 0.06], [EM.x - 0.32, COIL.cy - 0.3, EM.z + 0.15], [EM.x - 0.4, Y0 + 0.03, 0.3], [sw[0] + 0.3, Y0 + 0.03, sw[2] + 0.05], [sw[0] + 0.2, Y0 + 0.1, sw[2]]]} color="#1f2937" radius={0.013} />
      <Wire points={[[sw[0] - 0.2, Y0 + 0.1, sw[2]], [sw[0] - 0.4, Y0 + 0.03, sw[2] - 0.2], [psu[0] + 0.7, Y0 + 0.03, psu[2] + 0.75], [psu[0] + 0.58, Y0 + 0.18, psu[2] + 0.43]]} color="#1f2937" radius={0.013} />
      <Selectable part="sakelar">
        <KnifeSwitch position={sw} on={on} onToggle={() => setElektro({ emOn: !on })} />
      </Selectable>
      <Selectable part="psu">
        <PowerSupply position={psu} rotation={[0, 0.35, 0]} volts={on ? I * 2.4 : 0} amps={Ion} />
      </Selectable>
      <FlowMarkers path={coilPath} speed={Ion * 0.12} spacing={0.06} size={0.012} />
      <Dish />
      <Clips n={n} />
      {fieldOn && strength > 0.005 && <MergedLines lines={lines} opacity={Math.min(0.92, 0.25 + strength * 1.6)} radius={0.008} speed={0.12} />}
      {on && Ion > 0 && (
        <>
          <Label3D position={[EM.x + 0.12, TIP_Y - 0.02, EM.z]} title="U" sub={core === 'besi' ? 'ujung paku' : 'ujung kumparan'} color={OKABE.N} small />
          <Label3D position={[EM.x + 0.12, EM.top - 0.02, EM.z]} title="S" color={OKABE.S} small />
        </>
      )}
      <Label3D position={[sw[0], Y0 + 0.22, sw[2]]} title="Sakelar" sub={on ? 'ON — klik untuk OFF' : 'OFF — klik untuk ON'} color={on ? '#15803d' : OKABE.ink} small side="center" onClick={() => setElektro({ emOn: !on })} />
      <Label3D position={[DISH.x - 0.4, Y0 + 0.08, DISH.z + 0.3]} title="Klip kertas" sub={`${n} terangkat`} small side="left" />
      {xray && core === 'besi' && <Domains aligned={strength} />}
      {hand && on && Ion > 0 && <RightHand mode="grip" gripMeaning="coil" thumb={[0, -1, 0]} fingers={[1, 0, 0]} position={[EM.x, COIL.cy, EM.z]} scale={0.62} labels />}
    </>
  );
};

const Dish: React.FC = () => {
  const high = useUi((s) => s.quality) === 'high';
  const geom = useMemo(() => {
    const pts = [new THREE.Vector2(0, 0.004), new THREE.Vector2(DISH.r - 0.01, 0.004), new THREE.Vector2(DISH.r, 0.012), new THREE.Vector2(DISH.r + 0.002, 0.07), new THREE.Vector2(DISH.r - 0.008, 0.072), new THREE.Vector2(DISH.r - 0.01, 0.016), new THREE.Vector2(0, 0.014)];
    return new THREE.LatheGeometry(pts, 64);
  }, []);
  return (
    <Selectable part="klip">
      <mesh geometry={geom} position={[DISH.x, Y0, DISH.z]} receiveShadow renderOrder={2}>
        {high ? <meshPhysicalMaterial color="#f4fbff" roughness={0.04} transmission={0.92} thickness={0.01} transparent opacity={0.85} clearcoat={1} depthWrite={false} side={THREE.DoubleSide} /> : <meshStandardMaterial color="#e9f4f8" roughness={0.1} transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} />}
      </mesh>
    </Selectable>
  );
};

/** Instanced paperclips: pile in the dish ↔ clustered + chained under the nail tip. */
const Clips: React.FC<{ n: number }> = ({ n }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const maps = usePbrMaps('nickel');
  const data = useMemo(() => {
    const r = rng(42);
    const rest: Array<{ p: THREE.Vector3; q: THREE.Quaternion }> = [];
    for (let i = 0; i < CLIPS; i++) {
      const a = r() * Math.PI * 2;
      const rad = Math.sqrt(r()) * (DISH.r - 0.12);
      const layer = i % 3;
      const p = new THREE.Vector3(DISH.x + Math.cos(a) * rad, Y0 + 0.022 + layer * 0.012 + r() * 0.004, DISH.z + Math.sin(a) * rad);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.25, r() * Math.PI * 2, (r() - 0.5) * 0.25));
      rest.push({ p, q });
    }
    // order: clips nearest to the dish centre are picked first
    const order = rest.map((c, i) => ({ i, d: Math.hypot(c.p.x - DISH.x, c.p.z - DISH.z) - c.p.y * 2 })).sort((a, b) => a.d - b.d).map((o) => o.i);
    // hanging poses: up to 6 clips touch the tip, the rest form chains below them
    const hang: Array<{ p: THREE.Vector3; q: THREE.Quaternion }> = [];
    for (let j = 0; j < CLIPS; j++) {
      const col = j % 6;
      const depth = Math.floor(j / 6);
      const az = (col / 6) * Math.PI * 2 + depth * 0.35;
      const out = 0.045 + depth * 0.012;
      const tilt = 0.25 + 0.06 * depth;
      const p = new THREE.Vector3(EM.x + Math.cos(az) * out, TIP_Y - 0.15 - depth * 0.27, EM.z + Math.sin(az) * out);
      // clip long axis (local X) hanging along −Y, tilted outward
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -az, -Math.PI / 2 + tilt, 'YXZ'));
      hang.push({ p, q });
    }
    return { rest, order, hang, t: new Float32Array(CLIPS), rank: new Int32Array(CLIPS).fill(-1) };
  }, []);
  // rank[i] = index in the hanging arrangement (or −1)
  useEffect(() => {
    data.order.forEach((ci, k) => (data.rank[ci] = k < n ? k : -1));
    elektroLive.set({ lifted: n });
  }, [n, data]);
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), s: new THREE.Vector3(1, 1, 1) }), []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const im = mesh.current;
    if (!im) return;
    for (let i = 0; i < CLIPS; i++) {
      const k = data.rank[i];
      const target = k >= 0 ? 1 : 0;
      // rise quickly (staggered by chain depth), fall with gravity-like ease
      const speed = target ? 3.2 / (1 + Math.floor(k / 6) * 0.35) : 3.6;
      data.t[i] += Math.sign(target - data.t[i]) * Math.min(Math.abs(target - data.t[i]), dt * speed);
      const t = data.t[i];
      const e = target ? 1 - (1 - t) * (1 - t) : t * t;
      const hp = data.hang[Math.max(0, k >= 0 ? k : Math.min(CLIPS - 1, data.order.indexOf(i)))];
      tmp.p.copy(data.rest[i].p).lerp(hp.p, e);
      tmp.q.copy(data.rest[i].q).slerp(hp.q, e);
      tmp.m.compose(tmp.p, tmp.q, tmp.s);
      im.setMatrixAt(i, tmp.m);
    }
    im.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[paperclipGeometry(), undefined, CLIPS]} castShadow frustumCulled={false}>
      <meshStandardMaterial {...maps} color="#e5e7eb" metalness={1} roughness={0.22} envMapIntensity={1.3} />
    </instancedMesh>
  );
};

/** X-ray "magnet elementer" in the soft-iron nail: random when off, aligned (S → U, down) when on. */
const Domains: React.FC<{ aligned: number }> = ({ aligned }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const N = 14;
  const st = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: N }, (_, i) => ({
      p: new THREE.Vector3(EM.x + (r() - 0.5) * 0.01, EM.top - 0.06 - (i / (N - 1)) * (EM.len - 0.14), EM.z + 0.025),
      rand: new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.28, r() * 6.28, r() * 6.28)),
      q: new THREE.Quaternion(),
      th: r(),
    }));
  }, []);
  const down = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0)), []);
  const m = useMemo(() => new THREE.Matrix4(), []);
  const goal = useMemo(() => new THREE.Quaternion(), []);
  useFrame((_, dt) => {
    const im = mesh.current;
    if (!im) return;
    const k = Math.min(1, aligned * 1.5);
    st.forEach((d, i) => {
      const al = k > d.th * 0.8 ? 1 : 0;
      goal.copy(d.rand).slerp(down, al);
      d.q.slerp(goal, 1 - Math.exp(-Math.min(dt, 0.05) * 7));
      m.compose(d.p, d.q, new THREE.Vector3(1, 1, 1));
      im.setMatrixAt(i, m);
    });
    im.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, N]} renderOrder={12} frustumCulled={false}>
        <coneGeometry args={[0.016, 0.04, 8]} />
        <meshBasicMaterial color={OKABE.N} depthTest={false} transparent toneMapped={false} />
      </instancedMesh>
      <Label3D position={[EM.x - 0.1, EM.top - 0.3, EM.z]} title="Magnet elementer" sub={aligned > 0.02 ? 'searah saat arus mengalir' : 'acak tanpa arus'} color={OKABE.N} small side="left" />
    </>
  );
};
