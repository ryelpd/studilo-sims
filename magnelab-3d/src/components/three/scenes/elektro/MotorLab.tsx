import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial } from '../../textures';
import { BENCH_TOP, Battery, LabBench } from '../../kit/Props';
import { RightHand } from '../../kit/RightHand';
import { Arrow3D } from '../../kit/Arrow3D';
import { OKABE } from '../../kit/colors';
import { motorContact, motorTorque, rpmOf, stepMotor, type MotorSim, type StripMode } from '../../../../science/elektro';
import { useUi } from '../../../../store/uiStore';
import { assemble, getElektro, pushLive, useElektro } from '../../../../store/elektroStore';
import { FlowMarkers, MergedLines, PolyPath, Selectable, simDt, Spark, type TracedLine } from './common';

/* ============================================================================
 * Sub-Lab 2D — Rakit Motor Sederhana (homopolar-style "beat" motor):
 * D-cell 1,5 V lying on its side, neodymium coin magnet(s) on top, two safety
 * pins (peniti) taped to the terminals as bearings, and an enamelled copper
 * coil whose straight ends (axle) rest in the pin eyes.
 *
 * Coil frame: loop in the local XY plane, axle = local X. φ = 0 → coil plane
 * vertical with the lower segment closest to the magnet; group rotation.x = −φ.
 * The half-stripped axle has its bare half at local −Y (contact while cos φ > 0).
 * ========================================================================== */

const Y0 = BENCH_TOP;
const BAT_R = 0.172;
const BAT_Y = Y0 + BAT_R;
const PIN_X = 0.655;
const AXLE_Y = Y0 + 0.76;
const COIL_R = 0.24;
const AXLE_END = 0.75;
const MAG_R = 0.12;
const MAG_H = 0.045;

const ENAMEL = '#9a3412';

type Pose = { p: [number, number, number]; r: [number, number, number] };
const lerpPose = (g: THREE.Object3D | null, t: Pose, k: number) => {
  if (!g) return;
  g.position.x += (t.p[0] - g.position.x) * k;
  g.position.y += (t.p[1] - g.position.y) * k;
  g.position.z += (t.p[2] - g.position.z) * k;
  g.rotation.x += (t.r[0] - g.rotation.x) * k;
  g.rotation.y += (t.r[1] - g.rotation.y) * k;
  g.rotation.z += (t.r[2] - g.rotation.z) * k;
};

/* ------------------------------------------------------------ geometry --- */

function coilBundle() {
  // ~7 turns wound around a battery: a slightly loose bundle
  const pts: THREE.Vector3[] = [];
  const turns = 7;
  const n = turns * 64;
  for (let i = 0; i <= n; i++) {
    const a = (i / 64) * Math.PI * 2;
    const k = i / n;
    const r = COIL_R + Math.sin(a * 3 + k * 9) * 0.004 + (k - 0.5) * 0.01;
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (k - 0.5) * 0.03 + Math.sin(a * 2 + k * 5) * 0.004));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, 0.0085, 6, false);
}

/** the two tie-wraps where the ends leave the bundle */
function tieWraps() {
  const gs: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 16) * Math.PI * 2;
      pts.push(new THREE.Vector3(sx * (COIL_R + 0.004) + sx * (i / 48) * 0.03, Math.cos(a) * 0.022, Math.sin(a) * 0.022));
    }
    gs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.0075, 6, false));
  }
  return gs;
}

/** safety pin standing upright: eye (spring coil) at the top, clasp at the bottom; local origin = eye centre */
function pinGeometry() {
  const H = AXLE_Y - BAT_Y + 0.02;
  const pts: THREE.Vector3[] = [];
  // spring coil (eye) — 2 turns around local X
  for (let i = 0; i <= 64; i++) {
    const a = (i / 32) * Math.PI * 2 - Math.PI / 2;
    pts.push(new THREE.Vector3((i / 64 - 0.5) * 0.02, Math.sin(a) * 0.026, Math.cos(a) * 0.026));
  }
  const body = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 128, 0.0055, 6, false);
  const legA = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.01, -0.026, -0.006), new THREE.Vector3(0.008, -0.2, -0.022), new THREE.Vector3(0.006, -H + 0.08, -0.03), new THREE.Vector3(0.004, -H + 0.02, -0.03)]), 24, 0.0055, 6, false);
  const legB = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.01, -0.026, 0.006), new THREE.Vector3(-0.008, -0.2, 0.022), new THREE.Vector3(-0.006, -H + 0.08, 0.03), new THREE.Vector3(-0.004, -H + 0.05, 0.03)]), 24, 0.0055, 6, false);
  return { wire: [body, legA, legB], H };
}

/* ---------------------------------------------------------------- parts --- */

const AxleEnd: React.FC<{ side: 1 | -1; mode: StripMode; xray: boolean }> = ({ side, mode, xray }) => {
  const len = AXLE_END - COIL_R;
  const cx = side * (COIL_R + len / 2);
  const bareLen = 0.26;
  const bx = side * (AXLE_END - bareLen / 2 - 0.01);
  const enamel = (
    <meshPhysicalMaterial color={ENAMEL} roughness={0.22} metalness={0.35} clearcoat={1} clearcoatRoughness={0.1} transparent={xray} opacity={xray ? 0.45 : 1} />
  );
  const bare = <PbrMaterial tex="copper" metalness={1} roughness={0.16} color="#ffd2b0" emissive="#f59e0b" emissiveIntensity={xray ? 0.6 : 0} />;
  return (
    <group>
      {/* inner part: always enamelled */}
      <mesh position={[side * (COIL_R + (len - bareLen) / 2), 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.0085, 0.0085, len - bareLen, 10]} />
        {enamel}
      </mesh>
      {/* outer part: depends on the strip mode */}
      {mode === 'half_stripped' ? (
        <>
          {/* bare half faces local −Y */}
          <mesh position={[bx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.0088, 0.0088, bareLen, 12, 1, false, Math.PI / 2, Math.PI]} />
            {bare}
          </mesh>
          <mesh position={[bx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.009, 0.009, bareLen, 12, 1, false, -Math.PI / 2, Math.PI]} />
            {enamel}
          </mesh>
        </>
      ) : (
        <mesh position={[bx, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0086, 0.0086, bareLen, 12]} />
          {mode === 'fully_stripped' ? bare : enamel}
        </mesh>
      )}
      <mesh position={[cx, 0, 0]} visible={false}>
        <boxGeometry args={[len, 0.05, 0.05]} />
      </mesh>
    </group>
  );
};

/* ================================================================ lab === */

export const MotorLab: React.FC = () => {
  const step = useElektro((s) => s.step);
  const mode = useElektro((s) => s.stripMode);
  const mags = useElektro((s) => s.magnetCount);
  const flip = useElektro((s) => s.batteryFlip);
  const kick = useElektro((s) => s.kickNonce);
  const xray = useUi((s) => s.xray);
  const fieldOn = useUi((s) => s.fieldLines);
  const hand = useUi((s) => s.rightHand);

  const magnet = useRef<THREE.Group>(null);
  const pinL = useRef<THREE.Group>(null);
  const pinR = useRef<THREE.Group>(null);
  const coil = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const paper = useRef<THREE.Group>(null);
  const fGroup = useRef<THREE.Group>(null);
  const iGroup = useRef<THREE.Group>(null);
  const sparkL = useRef(false);
  const sparkGroup = useRef<THREE.Group>(null);
  const sim = useRef<MotorSim>({ phi: 0.35, omega: 0 });
  const rpmF = useRef(0);
  const flow = useRef(0);
  const t = useRef(0);

  const geo = useMemo(() => ({ coil: coilBundle(), ties: tieWraps(), pin: pinGeometry() }), []);
  useEffect(
    () => () => {
      geo.coil.dispose();
      geo.ties.forEach((g) => g.dispose());
      geo.pin.wire.forEach((g) => g.dispose());
    },
    [geo],
  );

  // reset the coil when it is (re)placed; a kick nudges it along the drive sense
  useEffect(() => {
    if (step >= 4) sim.current = { phi: 0.35, omega: 0 };
  }, [step]);
  useEffect(() => {
    if (kick) sim.current.omega += 7 * getElektro().batteryFlip;
  }, [kick]);

  const stackTop = BAT_Y + BAT_R + mags * MAG_H;
  const poses = useMemo(() => {
    const placed = step >= 4;
    return {
      magnet: step >= 1 ? { p: [0, BAT_Y + BAT_R - 0.004, 0], r: [0, 0, 0] } : { p: [-0.8, Y0 + 0.012, 0.58], r: [0, 0, 0] },
      pinL: step >= 2 ? { p: [-PIN_X, AXLE_Y + 0.017, 0], r: [0, 0, 0] } : { p: [-0.05, Y0 + 0.02, 0.62], r: [0, 0, -Math.PI / 2] },
      pinR: step >= 2 ? { p: [PIN_X, AXLE_Y + 0.017, 0], r: [0, 0, 0] } : { p: [-0.05, Y0 + 0.02, 0.8], r: [0, 0, -Math.PI / 2] },
      coil: placed ? { p: [0, AXLE_Y, 0], r: [0, 0, 0] } : step === 3 ? { p: [-0.1, Y0 + 0.66, 1.0], r: [0, 0, 0] } : { p: [0.75, Y0 + 0.022, 0.62], r: [-Math.PI / 2, 0, 0.75] },
      paper: step === 3 ? { p: [0.5, Y0 + 0.66, 0.98], r: [0, 0, 0.25] } : { p: [0.95, Y0 + 0.016, -0.4], r: [-Math.PI / 2, 0, 0.3] },
    } as Record<string, Pose>;
  }, [step]);

  // first mount: jump straight to the current assembly state
  useLayoutEffect(() => {
    lerpPose(magnet.current, poses.magnet, 1);
    lerpPose(pinL.current, poses.pinL, 1);
    lerpPose(pinR.current, poses.pinR, 1);
    lerpPose(coil.current, poses.coil, 1);
    lerpPose(paper.current, poses.paper, 1);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dtRaw) => {
    const S = getElektro();
    const k = 1 - Math.exp(-Math.min(dtRaw, 0.2) * 6);
    lerpPose(magnet.current, poses.magnet, k);
    lerpPose(pinL.current, poses.pinL, k);
    lerpPose(pinR.current, poses.pinR, k);
    lerpPose(coil.current, poses.coil, k);
    lerpPose(paper.current, poses.paper, k);
    t.current += dtRaw;
    if (S.step === 3 && paper.current) paper.current.position.x = 0.5 + Math.sin(t.current * 9) * 0.05;

    const dt = simDt(dtRaw);
    let contact = false;
    let tau = 0;
    if (S.step >= 4) {
      const p = { mode: S.stripMode, magnets: S.magnetCount, sense: S.batteryFlip };
      const n = Math.max(1, Math.ceil(dt / (1 / 480)));
      for (let i = 0; i < n; i++) sim.current = stepMotor(sim.current, dt / n, p);
      contact = motorContact(sim.current.phi, S.stripMode);
      tau = motorTorque(sim.current.phi, p);
    } else {
      sim.current.omega = 0;
    }
    const phi = sim.current.phi;
    if (spin.current) spin.current.rotation.x = S.step >= 4 ? -phi : 0;
    rpmF.current += (rpmOf(sim.current.omega) - rpmF.current) * Math.min(1, dtRaw * 4);
    const c = Math.cos(phi);
    // current inside the coil (local frame) — conventional, from (+) pin
    flow.current = contact ? 0.35 * S.batteryFlip : 0;
    // arrows on the segment nearest the magnet (world bottom of the loop)
    const s = S.batteryFlip * Math.sign(c || 1);
    if (fGroup.current) {
      fGroup.current.visible = contact && Math.abs(tau) > 1 && Math.abs(c) > 0.45;
      fGroup.current.rotation.y = s > 0 ? 0 : Math.PI;
    }
    if (iGroup.current) {
      iGroup.current.visible = contact && Math.abs(c) > 0.45;
      iGroup.current.rotation.y = s > 0 ? 0 : Math.PI;
    }
    sparkL.current = contact && Math.abs(sim.current.omega) > 2 && Math.sin(t.current * 50) > 0.2;
    if (sparkGroup.current) sparkGroup.current.visible = sparkL.current;
    pushLive({ rpm: S.step >= 4 ? rpmF.current : 0, contact: S.step >= 4 && contact, phiDeg: ((((phi * 180) / Math.PI) % 360) + 360) % 360 });
  });

  const click = (need: number) => (e: ThreeEvent<MouseEvent>) => {
    if (getElektro().step === need - 1) {
      e.stopPropagation();
      assemble(need);
    }
  };

  // dipole field of the coin stack (lines in two vertical planes)
  const bLines = useMemo<TracedLine[]>(() => {
    const out: TracedLine[] = [];
    const yc = BAT_Y + BAT_R + (mags * MAG_H) / 2;
    for (let az = 0; az < 4; az++) {
      const a = (az / 4) * Math.PI * 2 + Math.PI / 4;
      const d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      for (const sz of [0.16, 0.3]) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 24; i++) {
          const th = (i / 24) * Math.PI; // 0 = top
          const r = MAG_R * 0.6 + Math.sin(th) * sz * 1.3;
          const y = yc + Math.cos(th) * (sz * 0.9 + mags * MAG_H * 0.5);
          if (y < BAT_Y + BAT_R - 0.01 && th > Math.PI / 2) break;
          pts.push(d.clone().multiplyScalar(r).add(new THREE.Vector3(0, y, 0)));
        }
        // field leaves the N (top) face → runs from top outward/down
        out.push({ closed: false, pts });
      }
    }
    return out;
  }, [mags]);

  const coilPath = useMemo(() => {
    const pts: THREE.Vector3[] = [new THREE.Vector3(AXLE_END, 0, 0), new THREE.Vector3(COIL_R, 0, 0)];
    for (let i = 1; i <= 48 + 24; i++) {
      const a = (i / 48) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * COIL_R, Math.sin(a) * COIL_R, 0.012));
    }
    pts.push(new THREE.Vector3(-AXLE_END, 0, 0));
    return new PolyPath(pts);
  }, []);

  const placed = step >= 4;
  const nextHint = ['Klik magnet koin', 'Klik peniti', 'Klik kumparan untuk diamplas', 'Klik kumparan untuk dipasang'][step] ?? '';
  return (
    <>
      <SceneCamera target={[-0.02, Y0 + 0.42, 0.25]} dir={[0.3, 0.42, 1]} fit={[2.7, 1.45]} minDistance={1} maxDistance={9} />
      <LabBench width={4.6} depth={3} />
      {/* felt mat */}
      <RoundedBox args={[2.9, 0.012, 1.85]} radius={0.006} smoothness={2} position={[0.1, Y0 + 0.006, 0.12]} receiveShadow>
        <meshStandardMaterial color="#334155" roughness={0.95} />
      </RoundedBox>
      {/* D-cell on two wooden chocks */}
      <Selectable part="baterai">
        <group position={[0, BAT_Y, 0]} rotation={[0, flip > 0 ? 0 : Math.PI, 0]}>
          <Battery scale={2.45} />
        </group>
        {[-0.38, 0.38].map((x) => (
          <mesh key={x} position={[x, Y0 + 0.045, 0]} castShadow>
            <boxGeometry args={[0.1, 0.07, 0.32]} />
            <PbrMaterial tex="wood_base" roughness={0.6} />
          </mesh>
        ))}
      </Selectable>
      <Label3D position={[flip > 0 ? 0.42 : -0.42, BAT_Y - 0.02, 0.24]} title="+" sub="1,5 V" color="#b91c1c" small side="center" />
      {/* coin magnet(s) */}
      <group ref={magnet} onClick={click(1)}>
        <Selectable part="magnetkoin">
          {Array.from({ length: mags }, (_, i) => (
            <mesh key={i} position={[0, MAG_H / 2 + i * MAG_H, 0]} castShadow>
              <cylinderGeometry args={[MAG_R, MAG_R, MAG_H - 0.002, 40]} />
              <PbrMaterial tex="nickel" metalness={1} roughness={0.16} />
            </mesh>
          ))}
          <mesh position={[0, mags * MAG_H + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.03, 24]} />
            <meshStandardMaterial color={OKABE.N} roughness={0.5} />
          </mesh>
        </Selectable>
      </group>
      {/* safety pins */}
      {[pinL, pinR].map((ref, i) => (
        <group key={i} ref={ref} onClick={click(2)}>
          <Selectable part="peniti">
            {geo.pin.wire.map((g, j) => (
              <mesh key={j} geometry={g} castShadow>
                <PbrMaterial tex="nickel" metalness={1} roughness={0.2} />
              </mesh>
            ))}
            {/* clasp head */}
            <mesh position={[0, -geo.pin.H + 0.05, 0]} castShadow>
              <boxGeometry args={[0.022, 0.07, 0.09]} />
              <PbrMaterial tex="nickel" metalness={1} roughness={0.25} />
            </mesh>
            {/* tape holding it to the terminal */}
            {step >= 2 && (
              <mesh position={[(i ? 1 : -1) * 0.008, -geo.pin.H + 0.06, 0]}>
                <boxGeometry args={[0.03, 0.12, 0.2]} />
                <meshPhysicalMaterial color="#fef3c7" roughness={0.4} transparent opacity={0.45} depthWrite={false} />
              </mesh>
            )}
          </Selectable>
        </group>
      ))}
      {/* coil */}
      <group ref={coil} onClick={click(step === 2 ? 3 : 4)}>
        <Selectable part="kumparanmotor">
          <group ref={spin}>
            <mesh geometry={geo.coil} castShadow>
              <meshPhysicalMaterial color={ENAMEL} roughness={0.25} metalness={0.45} clearcoat={1} clearcoatRoughness={0.12} transparent={xray} opacity={xray ? 0.55 : 1} />
            </mesh>
            {geo.ties.map((g, j) => (
              <mesh key={j} geometry={g}>
                <meshPhysicalMaterial color={ENAMEL} roughness={0.25} metalness={0.45} clearcoat={1} />
              </mesh>
            ))}
            <AxleEnd side={1} mode={step >= 3 ? mode : 'not_stripped'} xray={xray} />
            <AxleEnd side={-1} mode={step >= 3 ? mode : 'not_stripped'} xray={xray} />
            {placed && <FlowMarkers path={coilPath} speed={0} speedRef={flow} spacing={0.07} size={0.016} />}
          </group>
        </Selectable>
      </group>
      {/* sandpaper */}
      <group ref={paper} onClick={click(3)}>
        <Selectable part="amplas">
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.34, 0.24, 0.006]} />
            <meshStandardMaterial color="#c2a477" roughness={1} />
          </mesh>
        </Selectable>
      </group>
      {/* sparks at the (+) pin eye while the contact closes/opens */}
      <group ref={sparkGroup} position={[PIN_X, AXLE_Y - 0.01, 0]}>
        <Spark on size={0.03} />
      </group>
      {/* force + current on the segment nearest the magnet */}
      {placed && (
        <>
          <group ref={iGroup} position={[0, AXLE_Y - COIL_R - 0.05, 0]}>
            <Arrow3D from={[-0.14, 0, 0]} dir={[1, 0, 0]} length={0.28} color={OKABE.I} radius={0.012} />
          </group>
          <group ref={fGroup} position={[0, AXLE_Y - COIL_R, 0]}>
            <Arrow3D from={[0, 0, 0.03]} dir={[0, 0, 1]} length={0.32} color={OKABE.F} radius={0.016} />
          </group>
          {!fieldOn && <Arrow3D from={[-0.2, stackTop + 0.01, 0.0]} dir={[0, 1, 0]} length={0.14} color={OKABE.B} radius={0.012} />}
        </>
      )}
      {fieldOn && <MergedLines lines={bLines} radius={0.006} speed={0.12} opacity={0.85} />}
      {/* labels */}
      <Label3D position={step >= 1 ? [-0.32, stackTop + 0.03, 0.16] : [-0.8, Y0 + 0.12, 0.58]} title="Magnet koin" sub={`${mags} × neodimium, U di atas`} small side="left" color={step === 0 ? '#0f766e' : undefined} onClick={step === 0 ? () => assemble(1) : undefined} />
      <Label3D position={step >= 2 ? [-PIN_X - 0.04, AXLE_Y - 0.42, 0.1] : [-0.05, Y0 + 0.1, 0.9]} title="Peniti" sub={step >= 2 ? 'penyangga + kontak' : '2 buah'} small side="left" color={step === 1 ? '#0f766e' : undefined} onClick={step === 1 ? () => assemble(2) : undefined} />
      <Label3D position={placed ? [0.36, AXLE_Y + 0.22, 0.05] : [step === 3 ? -0.1 : 0.75, step === 3 ? Y0 + 0.98 : Y0 + 0.12, step === 3 ? 1.0 : 0.62]} title="Kumparan email" sub={step >= 3 ? STRIP_SHORT[mode] : 'kawat tembaga berlapis email'} small side="center" color={step === 2 || step === 3 ? '#0f766e' : undefined} onClick={step === 2 || step === 3 ? () => assemble(step + 1) : undefined} />
      {step === 3 && <Label3D position={[0.72, Y0 + 0.8, 0.98]} title="Amplas" sub="mengelupas lapisan email" small />}
      {placed && <Label3D position={[PIN_X + 0.12, AXLE_Y + 0.08, 0]} title="Kontak" sub={mode === 'half_stripped' ? 'putus–sambung tiap ½ putaran' : mode === 'fully_stripped' ? 'selalu tersambung' : 'terisolasi email'} small />}
      {step < 4 && <Label3D position={[-0.2, Y0 + 0.9, -0.3]} title={`Langkah ${step + 1}`} sub={nextHint} color="#0f766e" side="center" />}
      {hand && placed && <RightHand mode="flat" thumb={[flip, 0, 0]} fingers={[0, 1, 0]} position={[-1.2, AXLE_Y + 0.05, 0.1]} scale={0.32} labels />}
    </>
  );
};

const STRIP_SHORT: Record<StripMode, string> = {
  not_stripped: 'ujung tidak diamplas',
  fully_stripped: 'ujung diamplas penuh',
  half_stripped: 'diamplas ½ keliling',
};
