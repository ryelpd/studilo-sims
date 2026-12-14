import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { BENCH_TOP, Battery, PowerSupply, Readout } from '../../kit/Props';
import { BarMagnet } from '../../kit/BarMagnet';
import { Coil, Wire } from '../../kit/Coil';
import { Arrow3D } from '../../kit/Arrow3D';
import { RightHand } from '../../kit/RightHand';
import { OKABE } from '../../kit/colors';
import { useDrag } from '../../kit/useDrag';
import { PbrMaterial } from '../../textures';
import { polesField, traceLine, type Vec3 } from '../../../../science/field';
import {
  BAR_MATERIALS,
  barPoles,
  clipsHeld,
  endMagnetization,
  glowAmount,
  hammerBlow,
  inductionField,
  netMagnetization,
  rubField,
  solenoidProfile,
  stepDomains,
  stepTemperature,
  thermalAgitation,
  ROOM_C,
  type PoleLabel,
} from '../../../../science/kutub';
import { useUi } from '../../../../store/uiStore';
import { domainsOf, getKutub, kutubLive, logMagnetState, persistDomains, setKutub, useKutub } from '../../../../store/kutubStore';
import { DomainView, Hammer, MergedLines, SpiritBurner, WoodBlock, KnifeSwitch, paperclipGeometry } from './parts';

/* ============================================================================
 * 1B · Membuat & menghilangkan magnet. A bar of besi lunak or baja rests on
 * two wooden blocks (on a rail through the solenoid for the AC method). The
 * X-ray view shows its magnet elementer as small red/blue magnets.
 *   gosok   – drag the tilted rubbing magnet along the bar (it lifts on the
 *             way back = searah), or let it rub automatically 10×
 *   induksi – slide a strong magnet toward the left end
 *   dc      – coil + battery + knife switch (right-hand rule)
 *   pukul   – hammer blows shake the domains loose
 *   panas   – spirit burner heats the bar past the Curie point
 *   ac      – AC solenoid pulled slowly away
 * Paper clips hang from each end in proportion to the end's magnetisation.
 * ========================================================================== */

const BAR_L = 2.4;
const BAR_S = 0.2;
const BY = BENCH_TOP + 0.82;
const TOP = BY + BAR_S / 2;
const END_X = BAR_L / 2;
const AC_F = 2;
const SOL_START = -0.7;
const SOL_END = 3.0;
const CLIPS = 5;

const clipGeo = paperclipGeometry(0.8);

/** Rubbing magnet pose: tip x, lift 0…1. */
interface Rub {
  x: number;
  lift: number;
  liftTarget: number;
  dir: 1 | -1;
  held: boolean;
  phase: 'idle' | 'stroke' | 'back';
}

export const DomainLab: React.FC = () => {
  const material = useKutub((s) => s.material);
  const method = useKutub((s) => s.method);
  const rubPole = useKutub((s) => s.rubPole);
  const inducerPole = useKutub((s) => s.inducerPole);
  const dcOn = useKutub((s) => s.dcOn);
  const dcReverse = useKutub((s) => s.dcReverse);
  const heatOn = useKutub((s) => s.heatOn);
  const acOn = useKutub((s) => s.acOn);
  const hammerNonce = useKutub((s) => s.hammerNonce);
  const inducerGap = useKutub((s) => s.inducerGap);
  const xray = useUi((s) => s.xray);
  const overlay = useUi((s) => s.fieldLines);
  const handOn = useUi((s) => s.rightHand);

  const d = domainsOf(material);
  const mat = BAR_MATERIALS[material];

  const rub = useRef<Rub>({ x: -1.5, lift: 1, liftTarget: 1, dir: 1, held: false, phase: 'idle' });
  const rubG = useRef<THREE.Group>(null);
  const gap = useRef(getKutub().inducerGap);
  const inducerG = useRef<THREE.Group>(null);
  const solX = useRef(getKutub().method === 'ac' ? SOL_START : SOL_START);
  const solG = useRef<THREE.Group>(null);
  const [solXs, setSolXs] = useState(SOL_START);
  const T = useRef(ROOM_C);
  const barMesh = useRef<THREE.Mesh>(null);
  const barG = useRef<THREE.Group>(null);
  const hammerG = useRef<THREE.Group>(null);
  const hammer = useRef({ queue: 0, t: -1, seed: 1, last: hammerNonce, shake: 0 });
  const clips = useRef<THREE.InstancedMesh>(null);
  const clipPos = useRef<THREE.Vector3[]>(Array.from({ length: CLIPS * 2 }, () => new THREE.Vector3()));
  const clipInit = useRef(false);
  const tick = useRef({ live: 0, save: 0, t: 0, lastNet: 0 });
  const [view, setView] = useState<{ left: PoleLabel; right: PoleLabel; pct: number; temp: number; netQ: number }>({ left: '–', right: '–', pct: 0, temp: ROOM_C, netQ: 0 });

  // method switch: park the tools
  useEffect(() => {
    rub.current = { x: -1.5, lift: 1, liftTarget: 1, dir: 1, held: false, phase: 'idle' };
    if (method === 'ac') {
      solX.current = SOL_START;
      setSolXs(SOL_START);
    }
    gap.current = getKutub().inducerGap;
  }, [method]);

  useEffect(() => {
    gap.current = inducerGap;
  }, [inducerGap]);

  useEffect(() => {
    const h = hammer.current;
    const add = hammerNonce - h.last;
    h.last = hammerNonce;
    if (add > 0) h.queue += add;
  }, [hammerNonce]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.04);
    const s = getKutub();
    const tk = tick.current;
    tk.t += dt;
    let H: (i: number) => number = () => 0;
    let agitate = 0;
    let hCentre = 0;

    /* ---------------- rubbing ---------------- */
    if (s.method === 'gosok') {
      const r = rub.current;
      if (!r.held && s.autoRub > 0) {
        if (r.phase === 'idle') r.phase = r.x < -1.3 ? 'stroke' : 'back';
        if (r.phase === 'stroke') {
          r.liftTarget = 0;
          r.dir = 1;
          if (r.lift < 0.2) r.x += dt * 2.2;
          if (r.x >= 1.45) {
            r.phase = 'back';
            const left = s.autoRub - 1;
            setKutub({ autoRub: left });
            if (left === 0) setTimeout(logMagnetState, 400);
          }
        } else {
          r.liftTarget = 1;
          if (r.lift > 0.7) r.x -= dt * 4;
          if (r.x <= -1.5) {
            r.x = -1.5;
            r.phase = getKutub().autoRub > 0 ? 'stroke' : 'idle';
          }
        }
      } else if (!r.held) r.phase = 'idle';
      r.lift += (r.liftTarget - r.lift) * (1 - Math.exp(-dt * 14));
      if (rubG.current) rubG.current.position.set(r.x, TOP + 0.003 + r.lift * 0.22, 0);
      const xn = r.x / END_X;
      if (r.lift < 0.18 && Math.abs(xn) < 1.2) {
        const pole = s.rubPole === 'U' ? 1 : -1;
        H = (i) => rubField(d.u[i], xn, pole as 1 | -1, r.dir);
        hCentre = rubField(0, xn, pole as 1 | -1, r.dir);
      }
    }

    /* ---------------- induction ---------------- */
    if (s.method === 'induksi') {
      const g = gap.current;
      const pole = s.inducerPole === 'U' ? 1 : -1;
      H = (i) => inductionField(d.u[i], g, pole as 1 | -1, BAR_L);
      hCentre = inductionField(0, g, pole as 1 | -1, BAR_L);
      if (inducerG.current) inducerG.current.position.x = -END_X - g - 0.6;
    }

    /* ---------------- DC electromagnet ---------------- */
    if (s.method === 'dc' && s.dcOn) {
      const dir = s.dcReverse ? -1 : 1;
      H = (i) => dir * 1.8 * (0.55 + 0.45 * solenoidProfile(d.u[i] * END_X, 0, 0.45));
      hCentre = dir * 1.8;
    }

    /* ---------------- heat ---------------- */
    T.current = stepTemperature(T.current, s.method === 'panas' && s.heatOn, dt);
    agitate = thermalAgitation(T.current);
    const glow = glowAmount(T.current);
    const bm = barMesh.current?.material as THREE.MeshStandardMaterial | undefined;
    if (bm) {
      bm.emissive.setRGB(1, 0.27 + glow * 0.25, 0.05);
      bm.emissiveIntensity = glow * 2.2;
    }

    /* ---------------- AC solenoid ---------------- */
    if (s.method === 'ac') {
      if (s.acPulling) {
        solX.current = Math.min(SOL_END, solX.current + dt * 0.32);
        if (solX.current >= SOL_END) {
          setKutub({ acPulling: false });
          setTimeout(logMagnetState, 300);
        }
      }
      if (solG.current) solG.current.position.x = solX.current;
      if (s.acOn) {
        const sx = solX.current;
        const w = Math.sin(2 * Math.PI * AC_F * tk.t);
        H = (i) => 1.9 * w * solenoidProfile(d.u[i] * END_X, sx, 0.55);
        hCentre = 1.9 * w * solenoidProfile(0, sx, 0.55);
      }
    }

    /* ---------------- hammer ---------------- */
    const hm = hammer.current;
    if (s.method === 'pukul') {
      if (hm.t < 0 && hm.queue > 0) {
        hm.queue--;
        hm.t = 0;
      }
      let ang = 0.55;
      if (hm.t >= 0) {
        const prev = hm.t;
        hm.t += dt / 0.6;
        const p = hm.t;
        if (p < 0.55) ang = 0.55 + 0.6 * Math.sin((p / 0.55) * Math.PI * 0.5);
        else if (p < 0.72) ang = 1.15 * (1 - (p - 0.55) / 0.17);
        else ang = Math.min(0.55, (p - 0.72) * 2);
        if (prev < 0.72 && p >= 0.72) {
          hammerBlow(d, mat, hm.seed++);
          hm.shake = 1;
        }
        if (p >= 1) {
          hm.t = -1;
          if (hm.queue === 0) setTimeout(logMagnetState, 200);
        }
      }
      if (hammerG.current) hammerG.current.rotation.z = ang;
    }
    hm.shake = Math.max(0, hm.shake - dt * 5);
    if (barG.current) barG.current.position.y = BY + Math.sin(tk.t * 90) * 0.012 * hm.shake;

    stepDomains(d, mat, H, dt, agitate);

    /* ---------------- clips ---------------- */
    const net = netMagnetization(d);
    const mL = endMagnetization(d, 'left');
    const mR = endMagnetization(d, 'right');
    const hideL = s.method === 'induksi';
    const hideR = s.method === 'ac';
    const nL = hideL ? 0 : clipsHeld(mL, CLIPS);
    const nR = hideR ? 0 : clipsHeld(mR, CLIPS);
    const im = clips.current;
    if (im) {
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const one = new THREE.Vector3(1, 1, 1);
      const zero = new THREE.Vector3(0, 0, 0);
      for (let side = 0; side < 2; side++) {
        const x = side === 0 ? -END_X + 0.1 : END_X - 0.1;
        const held = side === 0 ? nL : nR;
        const hidden = side === 0 ? hideL : hideR;
        for (let k = 0; k < CLIPS; k++) {
          const idx = side * CLIPS + k;
          const attached = k < held;
          const target = attached
            ? new THREE.Vector3(x, BY - BAR_S / 2 - 0.1 - k * 0.118, 0.02)
            : new THREE.Vector3(x + Math.cos(k * 2.3 + side) * 0.09, BENCH_TOP + 0.03 + k * 0.006, Math.sin(k * 2.3 + side) * 0.09);
          const cur = clipPos.current[idx];
          if (!clipInit.current) cur.copy(target);
          else cur.lerp(target, 1 - Math.exp(-dt * (attached ? 7 : 11)));
          const hangK = THREE.MathUtils.clamp((cur.y - (BENCH_TOP + 0.06)) / 0.25, 0, 1);
          // lying flat in the dish (yaw only) → hanging: long axis vertical, alternate clips turned
          e.set((Math.PI / 2 + (k % 2) * 0.7) * hangK, k * 1.7 * (1 - hangK), (Math.PI / 2) * hangK, 'ZYX');
          q.setFromEuler(e);
          m.compose(cur, q, hidden ? zero : one);
          im.setMatrixAt(idx, m);
        }
      }
      clipInit.current = true;
      im.instanceMatrix.needsUpdate = true;
    }

    /* ---------------- live readouts / persistence ---------------- */
    tk.live += dt;
    tk.save += dt;
    if (tk.live > 0.15) {
      tk.live = 0;
      kutubLive.set({ net, endL: mL, endR: mR, temp: T.current, hApplied: hCentre });
      const p = barPoles(net);
      const pct = Math.round(Math.abs(net) * 100);
      const temp = Math.round(T.current / 5) * 5;
      const netQ = Math.round(net * 8) / 8;
      setView((v) => (v.left !== p.left || v.right !== p.right || v.pct !== pct || v.temp !== temp || v.netQ !== netQ ? { left: p.left, right: p.right, pct, temp, netQ } : v));
      if (Math.abs(solX.current - solXs) > 0.04) setSolXs(solX.current);
    }
    if (tk.save > 1 && Math.abs(net - tk.lastNet) > 0.01) {
      tk.save = 0;
      tk.lastNet = net;
      persistDomains(material);
    }
  });

  /* ---------------- drags ---------------- */
  const rubDrag = useDrag({
    axis: 'x',
    planeY: TOP + 0.35,
    bounds: [[-1.7, 1.7]],
    getPosition: () => new THREE.Vector3(rub.current.x, TOP + 0.35, 0),
    onStart: () => {
      rub.current.held = true;
      setKutub({ autoRub: 0 });
    },
    onDrag: (p, delta) => {
      const r = rub.current;
      if (delta.x > 0.002) {
        r.liftTarget = 0;
        r.dir = 1;
      } else if (delta.x < -0.002) r.liftTarget = 1;
      r.x = p.x;
    },
    onEnd: () => {
      rub.current.held = false;
      rub.current.liftTarget = 1;
    },
  });
  const inducerDrag = useDrag({
    axis: 'x',
    planeY: BY,
    bounds: [[-END_X - 2.3 - 0.6, -END_X - 0.03 - 0.6]],
    getPosition: () => new THREE.Vector3(-END_X - gap.current - 0.6, BY, 0),
    onDrag: (p) => {
      gap.current = -END_X - 0.6 - p.x;
    },
    onEnd: () => setKutub({ inducerGap: gap.current }),
  });
  const solDrag = useDrag({
    axis: 'x',
    planeY: BY,
    bounds: [[SOL_START, SOL_END]],
    getPosition: () => new THREE.Vector3(solX.current, BY, 0),
    onStart: () => setKutub({ acPulling: false }),
    onDrag: (p) => {
      solX.current = p.x;
    },
  });

  /* ---------------- field lines around the bar ---------------- */
  const lines = useMemo(() => {
    if (!overlay || Math.abs(view.netQ) < 0.12) return [];
    const q = view.netQ;
    const poles = [
      { p: [END_X - 0.08, BY, 0] as Vec3, q },
      { p: [-END_X + 0.08, BY, 0] as Vec3, q: -q },
    ];
    const f = polesField(poles);
    const north = q > 0 ? poles[0] : poles[1];
    const south = q > 0 ? poles[1] : poles[0];
    const out: THREE.Vector3[][] = [];
    const out0 = Math.sign(north.p[0]);
    // seeds leaving the U end sideways (40°–150° from the bar axis, above and below) give compact loops
    const angs = Math.abs(q) > 0.5 ? [42, 62, 85, 112, 145] : [55, 90, 130];
    for (const side of [1, -1])
      for (const deg of angs) {
        const a = (deg * Math.PI) / 180;
        const s: Vec3 = [north.p[0] + Math.cos(a) * 0.1 * out0, BY + side * Math.sin(a) * 0.1, 0];
        out.push(traceLine(f, s, { step: 0.03, maxSteps: 500, stop: (p) => p.distanceTo(new THREE.Vector3(...south.p)) < 0.07 || p.y < BENCH_TOP + 0.02 || Math.abs(p.x) > 4.2 || p.y > BY + 2.2 }));
      }
    return out;
  }, [overlay, view.netQ]);

  const tex = 'soft_iron'; // steel = same maps tinted blue-grey (the 'steel' map reads almost black)
  const poleColor = (p: PoleLabel) => (p === 'U' ? OKABE.N : p === 'S' ? OKABE.S : '#64748b');
  const dcDir = dcReverse ? -1 : 1;
  const camX = method === 'ac' ? 0.9 : method === 'induksi' ? -0.8 : 0;

  // DC circuit wires
  const coilR = 0.17;
  const batX = -0.55;
  const swX = 0.75;
  const frontZ = 0.85;

  return (
    <group>
      <SceneCamera target={[camX, BENCH_TOP + (method === 'gosok' ? 0.85 : 0.62), 0.2]} dir={[0.08, 0.3, 1]} fit={method === 'ac' || method === 'induksi' ? [6.4, 2.3] : method === 'gosok' ? [4.7, 2.7] : [4.7, 2.1]} minDistance={2.2} maxDistance={18} />

      {/* the bar under test */}
      <group ref={barG} position={[0, BY, 0]}>
        <RoundedBox ref={barMesh} args={[BAR_L, BAR_S, BAR_S]} radius={0.018} smoothness={3} castShadow={!xray} receiveShadow onClick={(e) => e.stopPropagation()}>
          <PbrMaterial tex={tex} repeat={[BAR_L / 0.8, 0.3]} metalness={0.8} roughness={material === 'baja' ? 0.38 : 0.3} color={material === 'baja' ? '#b4c2d4' : '#ffffff'} envMapIntensity={1.5} transparent={xray} opacity={xray ? 0.22 : 1} depthWrite={!xray} />
        </RoundedBox>
        <DomainView domains={d} size={[BAR_L, BAR_S, BAR_S]} visible={xray} />
      </group>
      <Label3D position={[-END_X - 0.06, BY + 0.2, 0]} title={view.left === '–' ? 'netral' : view.left} side="left" small color={poleColor(view.left)} />
      <Label3D position={[END_X + 0.06, BY + 0.2, 0]} title={view.right === '–' ? 'netral' : view.right} side="right" small color={poleColor(view.right)} />
      <Label3D position={[method === 'ac' ? 0.9 : method === 'gosok' ? 0.75 : 0, BY + (method === 'pukul' ? 0.75 : method === 'ac' ? 0.55 : 0.42), -0.1]} title={mat.name} sub={`magnet elementer searah: ${view.pct}%`} side="center" small color="#334155" />
      {!xray && <Label3D position={[method === 'ac' ? 1.6 : 0, BY - 0.3, 0.35]} title="Nyalakan X-Ray untuk melihat magnet elementer" side="center" small color="#64748b" />}

      {/* supports */}
      {method !== 'ac' ? (
        [-0.62, 0.62].map((x) => <WoodBlock key={x} size={[0.16, BY - BAR_S / 2 - BENCH_TOP, 0.3]} position={[x, (BY - BAR_S / 2 + BENCH_TOP) / 2, 0]} />)
      ) : (
        <group>
          <WoodBlock size={[5.3, 0.04, 0.12]} position={[1.05, BY - BAR_S / 2 - 0.02, 0]} />
          {[-1.55, 3.65].map((x) => (
            <WoodBlock key={x} size={[0.12, BY - BAR_S / 2 - 0.04 - BENCH_TOP, 0.16]} position={[x, (BY - BAR_S / 2 - 0.04 + BENCH_TOP) / 2, 0]} />
          ))}
        </group>
      )}

      {/* clips + dishes */}
      <instancedMesh ref={clips} args={[clipGeo, undefined, CLIPS * 2]} castShadow frustumCulled={false}>
        <PbrMaterial tex="nickel" metalness={1} roughness={0.25} envMapIntensity={1.2} />
      </instancedMesh>
      {[-1, 1].map((sd) =>
        (sd < 0 && method === 'induksi') || (sd > 0 && method === 'ac') ? null : (
          <mesh key={sd} position={[sd * (END_X - 0.1), BENCH_TOP + 0.018, 0]} receiveShadow>
            <cylinderGeometry args={[0.17, 0.17, 0.036, 40, 1, true]} />
            <meshPhysicalMaterial color="#f4fbff" roughness={0.05} transparent opacity={0.35} side={THREE.DoubleSide} clearcoat={1} />
          </mesh>
        ),
      )}

      {/* ---------------- gosok ---------------- */}
      {method === 'gosok' && (
        <group ref={rubG} position={[rub.current.x, TOP + 0.32, 0]}>
          <group rotation={[0, 0, rubPole === 'U' ? -Math.PI / 2 + 0.44 : Math.PI / 2 + 0.44]}>
            <BarMagnet length={0.9} width={0.22} height={0.15} position={[rubPole === 'U' ? -0.45 : 0.45, 0, 0]} />
          </group>
          <mesh {...rubDrag.handlers} position={[-0.15, 0.4, 0]} visible={false}>
            <boxGeometry args={[0.55, 0.95, 0.4]} />
          </mesh>
          <Label3D position={[0.3, 0.25, 0]} title={`Magnet penggosok (kutub ${rubPole} di bawah)`} sub="seret ke kanan = menggosok · ke kiri = terangkat" side="right" small />
        </group>
      )}

      {/* ---------------- induksi ---------------- */}
      {method === 'induksi' && (
        <group ref={inducerG} position={[-END_X - gap.current - 0.6, 0, 0]}>
          <BarMagnet length={1.2} width={0.32} height={0.22} position={[0, BY, 0]} rotation={[0, inducerPole === 'U' ? 0 : Math.PI, 0]} />
          <WoodBlock size={[1.0, BY - 0.11 - BENCH_TOP, 0.36]} position={[0, (BY - 0.11 + BENCH_TOP) / 2, 0]} />
          <mesh {...inducerDrag.handlers} position={[0, BY - 0.2, 0]} visible={false}>
            <boxGeometry args={[1.25, 0.8, 0.5]} />
          </mesh>
          <Label3D position={[0, BY + 0.32, 0]} title="Magnet induk" sub={`kutub ${inducerPole} menghadap batang · seret`} side="center" small />
        </group>
      )}

      {/* ---------------- DC electromagnet ---------------- */}
      {method === 'dc' && (
        <group>
          <Coil position={[0, BY, 0]} radius={coilR} length={0.9} visualTurns={26} wire={0.016} glow={dcOn ? 0.5 : 0} />
          <Battery position={[batX, BENCH_TOP + 0.07, frontZ]} rotation={[0, dcReverse ? 0 : Math.PI, 0]} />
          <Label3D position={[batX + (dcReverse ? 0.3 : -0.3), BENCH_TOP + 0.2, frontZ]} title="+" side="center" small color="#b91c1c" />
          <KnifeSwitch position={[swX, BENCH_TOP, frontZ]} closed={dcOn} onToggle={() => setKutub({ dcOn: !getKutub().dcOn })} />
          <Wire points={[[-0.45, BY + coilR, 0], [-0.62, BY + 0.05, 0.25], [-0.85, BENCH_TOP + 0.1, frontZ - 0.1], [batX - 0.27, BENCH_TOP + 0.07, frontZ]]} radius={0.011} color="#b91c1c" />
          <Wire points={[[batX + 0.27, BENCH_TOP + 0.07, frontZ], [0.1, BENCH_TOP + 0.03, frontZ + 0.1], [swX - 0.17, BENCH_TOP + 0.1, frontZ]]} radius={0.011} color="#1f2937" />
          <Wire points={[[swX + 0.17, BENCH_TOP + 0.1, frontZ], [0.95, BENCH_TOP + 0.2, frontZ - 0.3], [0.62, BY + 0.05, 0.25], [0.45, BY + coilR, 0]]} radius={0.011} color="#1f2937" />
          <Label3D position={[swX, BENCH_TOP + 0.3, frontZ]} title={dcOn ? 'Sakelar tertutup' : 'Sakelar terbuka'} sub="klik sakelar" side="center" small color={dcOn ? '#047857' : '#475569'} />
          {dcOn && overlay && (
            <>
              <Arrow3D from={dcDir > 0 ? [-0.85, BENCH_TOP + 0.22, frontZ - 0.02] : [-0.66, BY - 0.05, 0.4]} dir={[0.23 * dcDir, (BY - BENCH_TOP - 0.05) * dcDir, -(frontZ - 0.35) * dcDir]} length={0.42} color={OKABE.I} radius={0.016} />
              <Label3D position={[-0.98, BY - 0.3, 0.55]} title="I" sub="arus konvensional" side="left" small color="#b45309" />
              <Arrow3D from={[dcDir > 0 ? -0.6 : 0.6, BY + 0.38, 0]} dir={[dcDir, 0, 0]} length={1.2} color={OKABE.B} radius={0.02} />
            </>
          )}
          {dcOn && handOn && <RightHand mode="grip" gripMeaning="coil" thumb={[dcDir, 0, 0]} fingers={[0, 0, dcDir]} position={[0.05, BY, 0]} scale={0.72} opacity={0.55} labels />}
        </group>
      )}

      {/* ---------------- pukul ---------------- */}
      {method === 'pukul' && (
        <group ref={hammerG} position={[-0.47, BY + BAR_S / 2 + 0.21, 0]} rotation={[0, 0, 0.55]}>
          <Hammer position={[0.82, 0, 0]} />
        </group>
      )}

      {/* ---------------- panas ---------------- */}
      {method === 'panas' && (
        <group>
          <SpiritBurner position={[0, BENCH_TOP, 0]} lit={heatOn} />
          <group position={[1.35, BENCH_TOP, 0.75]} rotation={[0, -0.35, 0]}>
            <RoundedBox args={[0.5, 0.36, 0.16]} radius={0.04} smoothness={3} position={[0, 0.18, 0]} castShadow>
              <meshPhysicalMaterial color="#f59e0b" roughness={0.4} clearcoat={0.5} />
            </RoundedBox>
            <Readout position={[0, 0.22, 0.082]} text={`${view.temp}`} unit="°C" w={0.42} h={0.16} color={view.temp >= 770 ? '#fca5a5' : '#6ee7b7'} />
          </group>
          <Label3D position={[1.35, BENCH_TOP + 0.55, 0.75]} title="Termometer inframerah" sub={view.temp >= 770 ? 'melewati suhu Curie (770 °C)' : 'suhu Curie besi ≈ 770 °C'} side="center" small color={view.temp >= 770 ? '#b91c1c' : '#334155'} />
        </group>
      )}

      {/* ---------------- AC solenoid ---------------- */}
      {method === 'ac' && (
        <group>
          <group ref={solG} position={[solX.current, 0, 0]}>
            <Coil position={[0, BY, 0]} radius={0.3} length={1.0} visualTurns={30} wire={0.02} glow={acOn ? 0.35 : 0} />
            {[-0.42, 0.42].map((x) => (
              <WoodBlock key={x} size={[0.08, BY - 0.33 - BENCH_TOP, 0.5]} position={[x, (BY - 0.33 + BENCH_TOP) / 2, 0]} />
            ))}
            <WoodBlock size={[1.0, 0.04, 0.6]} position={[0, BENCH_TOP + 0.02, 0]} />
            <mesh {...solDrag.handlers} position={[0, BY - 0.1, 0]} visible={false}>
              <boxGeometry args={[1.1, 0.9, 0.8]} />
            </mesh>
            <Label3D position={[0, BENCH_TOP + 0.2, 0.5]} title="Solenoida AC" sub="seret menjauh perlahan" side="center" small />
          </group>
          <PowerSupply position={[-0.1, BENCH_TOP, -1.25]} volts={6} amps={acOn ? 1.2 : 0} mode="AC" on={acOn} />
          <Wire points={[[0.15, BENCH_TOP + 0.18, -0.82], [-0.1, BENCH_TOP + 0.05, -0.55], [solXs - 0.5, BENCH_TOP + 0.1, -0.3], [solXs - 0.5, BY - 0.3, 0]]} radius={0.011} color="#b91c1c" />
          <Wire points={[[0.35, BENCH_TOP + 0.18, -0.82], [0.3, BENCH_TOP + 0.05, -0.6], [solXs + 0.5, BENCH_TOP + 0.1, -0.35], [solXs + 0.5, BY - 0.3, 0]]} radius={0.011} color="#1f2937" />
        </group>
      )}

      {overlay && <MergedLines lines={lines} radius={0.008} />}
    </group>
  );
};
