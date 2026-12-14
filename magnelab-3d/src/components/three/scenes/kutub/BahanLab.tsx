import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { BENCH_TOP } from '../../kit/Props';
import { BarMagnet } from '../../kit/BarMagnet';
import { Arrow3D } from '../../kit/Arrow3D';
import { OKABE } from '../../kit/colors';
import { useDrag } from '../../kit/useDrag';
import { PbrMaterial, type TexId } from '../../textures';
import { barMagnetPoles, polesField, traceLine, type Vec3 } from '../../../../science/field';
import { BAR, CLASS_INFO, MATERIALS, MATERIAL_IDS, samplePull, type MaterialId } from '../../../../science/kutub';
import { useUi } from '../../../../store/uiStore';
import { getKutub, kutubLive, markTested, setKutub, useKutub } from '../../../../store/kutubStore';
import { MergedLines, WoodBlock } from './parts';

/* ============================================================================
 * 1A · Uji sifat bahan: ten samples hang on cotton threads from a wooden
 * rack. Slide the magnet (on its wooden carriage, XZ drag) toward a sample:
 * feromagnetik samples swing in and stick, paramagnetik ones lean in very
 * slightly, diamagnetik bismuth leans away a little, the rest do not react.
 * Weak (para/dia) responses are drawn ×10 so the eye can see them.
 * ========================================================================== */

const PIVOT_Y = BENCH_TOP + 1.55;
const THREAD = 0.95;
const SAMPLE_H = 0.2;
const SAMPLE_R = 0.085;
const SAMPLE_Y = PIVOT_Y - THREAD - SAMPLE_H / 2;
const XS = MATERIAL_IDS.map((_, i) => -2.88 + i * 0.64);
const MAG_Y = SAMPLE_Y;
const CARRIAGE_H = MAG_Y - BAR.height / 2 - BENCH_TOP;
const G = 9.8;

const TEX: Record<MaterialId, TexId | null> = {
  besi: 'soft_iron',
  baja: 'soft_iron', // tinted tool-steel (the 'steel' map is too dark to read at this size)
  nikel: 'nickel',
  kobalt: 'm1_cobalt',
  aluminium: 'aluminum',
  platina: 'm1_platinum',
  tembaga: 'copper',
  kayu: 'wood_base',
  plastik: null,
  bismut: 'm1_bismuth',
};

const SampleBody: React.FC<{ id: MaterialId; glow: boolean }> = ({ id, glow }) => {
  const emissive = glow ? '#1d4ed8' : '#000000';
  const ei = glow ? 0.25 : 0;
  if (id === 'kayu')
    return (
      <RoundedBox args={[0.16, SAMPLE_H, 0.16]} radius={0.012} smoothness={2} castShadow>
        <PbrMaterial tex="wood_base" repeat={[0.4, 0.5]} roughness={0.6} emissive={emissive} emissiveIntensity={ei} />
      </RoundedBox>
    );
  if (id === 'plastik')
    return (
      <RoundedBox args={[0.16, SAMPLE_H, 0.16]} radius={0.03} smoothness={3} castShadow>
        <meshPhysicalMaterial color="#38bdf8" roughness={0.28} clearcoat={0.8} clearcoatRoughness={0.2} emissive={emissive} emissiveIntensity={ei} />
      </RoundedBox>
    );
  const tex = TEX[id]!;
  const metal = id !== 'bismut';
  return (
    <mesh castShadow>
      <cylinderGeometry args={[SAMPLE_R, SAMPLE_R, SAMPLE_H, 32]} />
      <PbrMaterial tex={tex} repeat={[0.6, 0.4]} metalness={metal ? 1 : 0.8} roughness={id === 'besi' || id === 'baja' ? 0.32 : 0.22} envMapIntensity={1.2} color={id === 'tembaga' ? '#ffd2b8' : id === 'baja' ? '#a9b7c9' : '#ffffff'} emissive={emissive} emissiveIntensity={ei} />
    </mesh>
  );
};

interface SampleState {
  dx: number;
  dz: number;
  vx: number;
  vz: number;
  stuck: boolean;
  near: number;
}

export const BahanLab: React.FC = () => {
  const sel = useKutub((s) => s.sample);
  const tested = useKutub((s) => s.tested);
  const overlay = useUi((s) => s.fieldLines);
  const mag = useRef(new THREE.Vector2(-1.6, 1.85));
  const magG = useRef<THREE.Group>(null);
  const sample = useRef<SampleState[]>(MATERIAL_IDS.map(() => ({ dx: 0, dz: 0, vx: 0, vz: 0, stuck: false, near: 0 })));
  const sg = useRef<Array<THREE.Group | null>>([]);
  const threads = useRef<Array<THREE.Mesh | null>>([]);
  const [ver, setVer] = useState(0);
  const verKey = useRef('');
  const live = useRef(0);
  const [arrows, setArrows] = useState<Array<{ i: number; pull: number }>>([]);

  const tip = () => new THREE.Vector3(mag.current.x, MAG_Y, mag.current.y - BAR.length * 0.42);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.03);
    const pole = tip();
    let best: { i: number; d: number } | null = null;
    const arr: Array<{ i: number; pull: number }> = [];
    MATERIAL_IDS.forEach((id, i) => {
      const s = sample.current[i];
      const rest = new THREE.Vector3(XS[i], SAMPLE_Y, 0);
      const pos = rest.clone().add(new THREE.Vector3(s.dx, 0, s.dz));
      const to = pole.clone().sub(pos);
      to.y = 0;
      const d = Math.max(0.05, to.length());
      const dir = to.clone().normalize();
      const pull = samplePull(MATERIALS[id].k, d);
      // small-angle pendulum: a = −(g/L)·x + pull·g, damped
      const ax = -(G / THREAD) * s.dx + pull * G * dir.x - 1.6 * s.vx;
      const az = -(G / THREAD) * s.dz + pull * G * dir.z - 1.6 * s.vz;
      s.vx += ax * dt;
      s.vz += az * dt;
      s.dx += s.vx * dt;
      s.dz += s.vz * dt;
      // contact with the magnet's end face
      const face = new THREE.Vector3(mag.current.x, MAG_Y, mag.current.y - BAR.length / 2);
      const contact = SAMPLE_R + 0.012;
      const p2 = rest.clone().add(new THREE.Vector3(s.dx, 0, s.dz));
      const t2 = face.clone().sub(p2);
      t2.y = 0;
      const disp = Math.hypot(s.dx, s.dz);
      if (t2.length() < contact && MATERIALS[id].k > 0.1) {
        if (disp < THREAD * 0.62) {
          const fix = p2.clone().sub(face).setY(0).setLength(contact).add(face);
          s.dx = fix.x - rest.x;
          s.dz = fix.z - rest.z;
          s.vx = 0;
          s.vz = 0;
          s.stuck = true;
        } else s.stuck = false;
      } else if (t2.length() > contact + 0.02) s.stuck = false;
      if (disp > THREAD * 0.7) {
        s.dx *= (THREAD * 0.7) / disp;
        s.dz *= (THREAD * 0.7) / disp;
      }
      const g = sg.current[i];
      if (g) {
        g.position.set(XS[i] + s.dx, SAMPLE_Y, s.dz);
        g.rotation.set(Math.asin(Math.max(-1, Math.min(1, s.dz / THREAD))), 0, -Math.asin(Math.max(-1, Math.min(1, s.dx / THREAD))));
      }
      const th = threads.current[i];
      if (th) {
        const top = new THREE.Vector3(XS[i], PIVOT_Y, 0);
        const bot = new THREE.Vector3(XS[i] + s.dx, SAMPLE_Y + SAMPLE_H / 2, s.dz);
        th.position.copy(top).add(bot).multiplyScalar(0.5);
        th.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize());
        th.scale.set(1, top.distanceTo(bot), 1);
      }
      if (!best || d < best.d) best = { i, d };
      if (d < 0.9 && Math.abs(pull) > 0.0008) arr.push({ i, pull });
      // log a test once the magnet has been near for a moment
      s.near = d < 0.42 ? s.near + dt : 0;
      if (s.near > 0.9 && !getKutub().tested.includes(id)) markTested(id, (Math.atan(disp / THREAD) * 180) / Math.PI * Math.sign(pull || 1), s.stuck);
    });
    live.current += dt;
    if (live.current > 0.15 && best) {
      live.current = 0;
      const b = best as { i: number; d: number };
      const s = sample.current[b.i];
      const id = MATERIAL_IDS[b.i];
      const disp = Math.hypot(s.dx, s.dz);
      const sign = Math.sign(samplePull(MATERIALS[id].k, b.d)) || 1;
      kutubLive.set({ nearSample: b.d < 1 ? { id, deg: (sign * Math.atan(disp / THREAD) * 180) / Math.PI, stuck: s.stuck } : null });
      const key = arr.map((a) => `${a.i}:${a.pull.toFixed(3)}`).join('|');
      if (key !== verKey.current) {
        verKey.current = key;
        setArrows(arr.sort((a, b2) => Math.abs(b2.pull) - Math.abs(a.pull)).slice(0, 3));
      }
    }
    magG.current?.position.set(mag.current.x, 0, mag.current.y);
  });

  const drag = useDrag({
    axis: 'xz',
    planeY: MAG_Y,
    bounds: [
      [-3.2, 3.2],
      [0.98, 2.0],
    ],
    getPosition: () => new THREE.Vector3(mag.current.x, MAG_Y, mag.current.y),
    onDrag: (p) => {
      mag.current.set(p.x, p.z);
    },
    onEnd: () => setVer((v) => v + 1),
  });

  const lines = useMemo(() => {
    if (!overlay) return [];
    const c: Vec3 = [mag.current.x, MAG_Y, mag.current.y];
    const poles = barMagnetPoles(c, [0, 0, -1], BAR.length);
    const f = polesField(poles);
    const out: THREE.Vector3[][] = [];
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + 0.26;
      const s: Vec3 = [poles[0].p[0] + Math.cos(a) * 0.07, MAG_Y, poles[0].p[2] + Math.sin(a) * 0.07];
      out.push(traceLine(f, s, { step: 0.03, maxSteps: 220, planeY: MAG_Y, stop: (p) => p.distanceTo(new THREE.Vector3(...poles[1].p)) < 0.06 || p.distanceTo(new THREE.Vector3(...c)) > 2.2 }));
    }
    return out;
  }, [overlay, ver]); // eslint-disable-line react-hooks/exhaustive-deps

  const pole = tip();
  return (
    <group>
      <SceneCamera target={[0, BENCH_TOP + 0.6, 0.55]} dir={[0.0, 0.55, 1]} fit={[7.4, 3.2]} minDistance={2.5} maxDistance={20} />
      {/* wooden rack */}
      {[-3.4, 3.4].map((x) => (
        <group key={x}>
          <WoodBlock size={[0.09, 1.6, 0.09]} position={[x, BENCH_TOP + 0.8, 0]} />
          <WoodBlock size={[0.12, 0.05, 0.6]} position={[x, BENCH_TOP + 0.025, 0]} />
        </group>
      ))}
      <WoodBlock size={[6.95, 0.07, 0.09]} position={[0, PIVOT_Y + 0.035, 0]} />
      {MATERIAL_IDS.map((id, i) => {
        const info = MATERIALS[id];
        const done = tested.includes(id);
        return (
          <group key={id}>
            <mesh ref={(el) => (threads.current[i] = el)} position={[XS[i], PIVOT_Y - THREAD / 2, 0]}>
              <cylinderGeometry args={[0.0035, 0.0035, 1, 5]} />
              <meshStandardMaterial color="#f5f0e6" roughness={0.9} />
            </mesh>
            <mesh position={[XS[i], PIVOT_Y - 0.005, 0]}>
              <torusGeometry args={[0.018, 0.005, 6, 14]} />
              <meshStandardMaterial color="#cbd5e1" metalness={1} roughness={0.3} />
            </mesh>
            <group
              ref={(el) => (sg.current[i] = el)}
              position={[XS[i], SAMPLE_Y, 0]}
              onClick={(e) => {
                e.stopPropagation();
                setKutub({ sample: id });
              }}
            >
              <SampleBody id={id} glow={sel === id} />
            </group>
            <Label3D
              position={[XS[i], BENCH_TOP + 0.04, -0.25]}
              title={info.name}
              sub={done ? CLASS_INFO[info.cls].label : undefined}
              side="center"
              small
              color={done ? CLASS_INFO[info.cls].color : '#64748b'}
              active={sel === id}
              onClick={() => setKutub({ sample: id })}
            />
          </group>
        );
      })}
      {/* magnet on its carriage (U end faces the samples) */}
      <group ref={magG} position={[mag.current.x, 0, mag.current.y]}>
        <WoodBlock size={[0.42, CARRIAGE_H, 1.1]} position={[0, BENCH_TOP + CARRIAGE_H / 2, 0.15]} />
        <BarMagnet position={[0, MAG_Y, 0]} rotation={[0, Math.PI / 2, 0]} />
        <mesh {...drag.handlers} position={[0, MAG_Y - 0.1, 0.1]} visible={false}>
          <boxGeometry args={[0.6, CARRIAGE_H + 0.3, 1.8]} />
        </mesh>
        <Label3D position={[0.3, MAG_Y + 0.1, 0.5]} title="Magnet" sub="seret mendekati sampel" side="right" small />
      </group>
      {overlay && (
        <group>
          <MergedLines lines={lines} radius={0.007} />
          {arrows.map(({ i, pull }) => {
            const s = sample.current[i];
            const from: [number, number, number] = [XS[i] + s.dx, SAMPLE_Y + 0.2, s.dz];
            const d = new THREE.Vector3(pole.x - from[0], 0, pole.z - from[2]).normalize().multiplyScalar(Math.sign(pull));
            return <Arrow3D key={i} from={from} dir={[d.x, 0, d.z]} length={Math.min(0.55, 0.12 + Math.log10(1 + Math.abs(pull) * 200) * 0.14)} color={OKABE.F} radius={0.016} />;
          })}
        </group>
      )}
      <Label3D position={[0, PIVOT_Y + 0.25, 0]} title="Rak sampel bahan" sub="simpangan bahan para- & diamagnetik diperbesar 10×" side="center" small color="#334155" />
    </group>
  );
};
