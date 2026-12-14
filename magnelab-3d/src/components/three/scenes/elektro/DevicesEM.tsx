import React, { useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial, usePbrMaps } from '../../textures';
import { BENCH_TOP, Battery, Bulb, LabBench } from '../../kit/Props';
import { Coil, CoilBlock, Wire } from '../../kit/Coil';
import { OKABE } from '../../kit/colors';
import type { Vec3 } from '../../../../science/field';
import { useUi } from '../../../../store/uiStore';
import { getElektro, pushLive, setElektro, useElektro } from '../../../../store/elektroStore';
import { BindingPost, CopperWire, FlowMarkers, KnifeSwitch, MergedLines, PolyPath, Selectable, simDt, Spark, type TracedLine } from './common';

/* ============================================================================
 * Sub-Lab 2B — technology that uses electromagnets, each with an X-ray /
 * exploded view (global `xray` flag): bel listrik (slow motion 0.1× shows
 * the interrupter contact breaking and making), relai (small current
 * switching a big lamp circuit), katrol elektromagnetik besi tua.
 * ========================================================================== */

const Y0 = BENCH_TOP;

/** Shell that is opaque normally and a faint ghost (lifted / exploded) in X-ray mode. */
const Housing: React.FC<{ xray: boolean; children: React.ReactNode; explode?: Vec3 }> = ({ xray, children, explode = [0, 0, 0.25] }) => {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!g.current) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 6);
    const t = xray ? 1 : 0;
    g.current.position.x += (explode[0] * t - g.current.position.x) * k;
    g.current.position.y += (explode[1] * t - g.current.position.y) * k;
    g.current.position.z += (explode[2] * t - g.current.position.z) * k;
  });
  return <group ref={g}>{children}</group>;
};

const shellMat = (xray: boolean, color = '#1f2328') =>
  xray ? <meshPhysicalMaterial color="#dbeafe" roughness={0.1} transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} clearcoat={1} /> : <meshPhysicalMaterial color={color} roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.3} />;

/* =============================================================== BEL ==== */

const BELL = { K: 2200, FM: 1150, C: 2.5, BREAK: 0.022, HIT: 0.095 };

export const BellLab: React.FC = () => {
  const bellOn = useElektro((s) => s.bellOn);
  const xray = useUi((s) => s.xray);
  const fieldOn = useUi((s) => s.fieldLines);
  const spring = useRef<THREE.Group>(null);
  const gong = useRef<THREE.Group>(null);
  const waves = useRef<THREE.Group>(null);
  const st = useRef({ th: 0, w: 0, ring: 0, closed: false, phase: -1, waveT: 0, coilGlow: 0 });
  const flow = useRef(0);
  const sparkRef = useRef<THREE.Group>(null);
  const coilMat = useRef<THREE.Group>(null);

  const gongGeom = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      pts.push(new THREE.Vector2(0.02 + 0.2 * Math.sin((t * Math.PI) / 2), 0.11 * Math.cos((t * Math.PI) / 2)));
    }
    pts.push(new THREE.Vector2(0.226, -0.004));
    return new THREE.LatheGeometry(pts, 64);
  }, []);

  useFrame((_, dtRaw) => {
    const dt = simDt(dtRaw);
    const s = st.current;
    const on = getElektro().bellOn;
    const n = Math.max(1, Math.ceil(dt / 0.0004));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      s.closed = on && s.th < BELL.BREAK;
      const a = (s.closed ? BELL.FM : 0) - BELL.K * s.th - BELL.C * s.w;
      s.w += a * h;
      s.th += s.w * h;
      if (s.th >= BELL.HIT) {
        s.th = BELL.HIT;
        if (s.w > 0) {
          s.ring = 1;
          s.waveT = 0;
          s.w = -0.42 * s.w;
        }
      }
      if (s.th < 0) {
        s.th = 0;
        if (s.w < 0) s.w = -0.2 * s.w;
      }
    }
    s.ring *= Math.exp(-dt * 2.5);
    s.waveT += dt;
    flow.current = s.closed ? 0.18 : 0;
    if (spring.current) spring.current.rotation.z = s.th;
    if (gong.current) {
      const wob = s.ring * 0.012 * Math.sin(performance.now() * (getElektro().slowMo ? 0.006 : 0.06));
      gong.current.scale.set(1 + wob, 1 + wob, 1);
    }
    if (waves.current)
      waves.current.children.forEach((c, i) => {
        const t = ((s.waveT * 1.6 + i / 3) % 1) as number;
        c.scale.setScalar(1 + t * 1.6);
        ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = s.ring * (1 - t) * 0.55;
      });
    if (sparkRef.current) sparkRef.current.visible = on && !s.closed && s.th < BELL.BREAK * 1.8 && s.w > 0;
    s.coilGlow = s.closed ? Math.min(1, s.coilGlow + dt * 30) : Math.max(0, s.coilGlow - dt * 30);
    const phase = !on ? 0 : s.closed ? (s.th < 0.006 ? 0 : 1) : s.w > 0 || s.th > BELL.HIT - 0.004 ? 2 : 3;
    if (phase !== s.phase) {
      s.phase = phase;
      pushLive({ bellPhase: phase, bellContact: s.closed }, getElektro().slowMo || !on);
    }
  });

  const B: Vec3 = [0, Y0, 0];
  // internal wiring (board coordinates): post A → coil 1 → coil 2 → spring → contact screw → post B
  const wirePts: Array<Array<[number, number, number]>> = [
    [
      [-0.4, 0.1, 0.06],
      [-0.38, 0.2, 0.1],
      [-0.26, 0.2, 0.12],
    ],
    [
      [-0.26, 0.36, 0.12],
      [-0.3, 0.42, 0.13],
      [-0.26, 0.47, 0.12],
    ],
    [
      [-0.26, 0.5, 0.12],
      [-0.36, 0.52, 0.08],
      [-0.4, 0.3, 0.06],
      [-0.1, 0.06, 0.06],
      [0.1, 0.07, 0.07],
    ],
    [
      [0.25, 0.16, 0.07],
      [0.27, 0.08, 0.06],
      [-0.1, 0.03, 0.05],
      [-0.25, 0.08, 0.06],
    ],
  ];
  const flowPath = useMemo(() => new PolyPath([[-0.4, 0.1, 0.07], [-0.33, 0.21, 0.14], [-0.1, 0.21, 0.14], [-0.1, 0.42, 0.14], [-0.3, 0.42, 0.14], [-0.4, 0.3, 0.07], [-0.1, 0.06, 0.07], [0.1, 0.08, 0.08], [0.105, 0.16, 0.08], [0.24, 0.16, 0.08], [0.27, 0.08, 0.07], [-0.25, 0.06, 0.07]]), []);
  const fieldLines = useMemo<TracedLine[]>(() => {
    // horseshoe-like loop through yoke, both cores and the armature
    const out: TracedLine[] = [];
    [0.0, 0.03].forEach((dz) => {
      out.push({ closed: true, pts: [[-0.28, 0.28], [-0.28, 0.42], [0.06, 0.42], [0.075, 0.35], [0.06, 0.28]].map(([x, y]) => new THREE.Vector3(x, y, 0.1 + dz)) });
    });
    return out;
  }, []);

  return (
    <>
      <SceneCamera target={[-0.1, Y0 + 0.45, 0.15]} dir={[0.2, 0.26, 1]} fit={[2.5, 1.35]} minDistance={1.2} maxDistance={10} />
      <LabBench width={5} depth={3} />
      <group position={B}>
        <Selectable part="bel">
          {/* backboard + foot */}
          <RoundedBox args={[1.1, 1.0, 0.05]} radius={0.015} smoothness={2} position={[0, 0.5, -0.03]} castShadow receiveShadow>
            <PbrMaterial tex="wood_base" repeat={[1.2, 1]} roughness={0.55} />
          </RoundedBox>
          <RoundedBox args={[1.1, 0.04, 0.4]} radius={0.012} smoothness={2} position={[0, 0.02, 0.12]} castShadow receiveShadow>
            <PbrMaterial tex="wood_base" repeat={[1.2, 0.5]} roughness={0.55} />
          </RoundedBox>
          {/* gong */}
          <group ref={gong} position={[-0.08, 0.7, 0.13]}>
            <mesh geometry={gongGeom} rotation={[-Math.PI / 2, 0, 0]} castShadow>
              <PbrMaterial tex="brass" metalness={1} roughness={0.2} envMapIntensity={1.4} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0, -0.08]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 0.2, 12]} />
              <PbrMaterial tex="steel" metalness={0.9} roughness={0.35} />
            </mesh>
          </group>
          <group ref={waves} position={[-0.08, 0.7, 0.2]}>
            {[0, 1, 2].map((i) => (
              <mesh key={i}>
                <torusGeometry args={[0.24, 0.006, 6, 48]} />
                <meshBasicMaterial color="#f59e0b" transparent opacity={0} depthWrite={false} toneMapped={false} />
              </mesh>
            ))}
          </group>
          {/* electromagnet: yoke + 2 coils with soft-iron cores */}
          <mesh position={[-0.27, 0.35, 0.11]} castShadow>
            <boxGeometry args={[0.04, 0.26, 0.1]} />
            <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
          </mesh>
          <group ref={coilMat}>
            {[0.28, 0.42].map((y) => (
              <group key={y}>
                <CoilBlock position={[-0.12, y, 0.11]} radius={0.055} inner={0.022} length={0.2} turnsLook={26} />
                <mesh position={[-0.11, y, 0.11]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.022, 0.022, 0.3, 18]} />
                  <PbrMaterial tex="soft_iron" metalness={1} roughness={0.3} />
                </mesh>
              </group>
            ))}
          </group>
          {/* contact screw on its bracket */}
          <Selectable part="bel-kontak">
            <mesh position={[0.27, 0.09, 0.08]} castShadow>
              <boxGeometry args={[0.05, 0.18, 0.06]} />
              <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
            </mesh>
            <mesh position={[0.18, 0.16, 0.08]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.012, 0.012, 0.15, 12]} />
              <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
            </mesh>
            <group ref={sparkRef} position={[0.108, 0.16, 0.08]}>
              <Spark on />
            </group>
          </Selectable>
          {/* armature on leaf spring, pivot at the bottom */}
          <Selectable part="bel-jangkar">
            <group ref={spring} position={[0.1, 0.07, 0.08]}>
              <mesh position={[0, 0.28, 0]} castShadow>
                <boxGeometry args={[0.008, 0.56, 0.05]} />
                <PbrMaterial tex="steel" metalness={0.9} roughness={0.3} />
              </mesh>
              <mesh position={[-0.02, 0.28, 0.03]} castShadow>
                <boxGeometry args={[0.03, 0.26, 0.09]} />
                <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
              </mesh>
              <mesh position={[0.008, 0.09, 0]}>
                <sphereGeometry args={[0.009, 10, 8]} />
                <PbrMaterial tex="nickel" metalness={1} roughness={0.2} />
              </mesh>
              {/* hammer arm + ball */}
              <mesh position={[0.07, 0.58, 0.03]} rotation={[0, 0, -1.05]} castShadow>
                <cylinderGeometry args={[0.008, 0.008, 0.17, 10]} />
                <PbrMaterial tex="steel" metalness={0.9} roughness={0.3} />
              </mesh>
              <mesh position={[0.14, 0.62, 0.05]} castShadow>
                <sphereGeometry args={[0.035, 20, 16]} />
                <PbrMaterial tex="steel" metalness={1} roughness={0.25} />
              </mesh>
            </group>
          </Selectable>
          {wirePts.map((p, i) => (
            <CopperWire key={i} points={p} radius={0.006} enamel />
          ))}
          <BindingPost position={[-0.4, 0.04, 0.06]} color="red" />
          <BindingPost position={[-0.25, 0.04, 0.06]} color="black" />
          {/* cover over the mechanism */}
          <Housing xray={xray} explode={[0, 0.05, 0.35]}>
            <RoundedBox args={[0.66, 0.5, 0.2]} radius={0.05} smoothness={4} position={[-0.04, 0.32, 0.14]} castShadow={!xray}>
              {shellMat(xray, '#334155')}
            </RoundedBox>
          </Housing>
        </Selectable>
        <FlowMarkers path={flowPath} speed={0} speedRef={flow} spacing={0.07} size={0.012} />
        {fieldOn && <MergedLines lines={fieldLines} radius={0.006} speed={0.1} opacity={0.7} />}
      </group>
      {/* battery pack + bell push on the bench */}
      <Battery position={[-0.95, Y0 + 0.07, 0.42]} />
      <Battery position={[-0.95, Y0 + 0.07, 0.58]} rotation={[0, 0, Math.PI]} />
      <mesh position={[-1.2, Y0 + 0.07, 0.5]}>
        <boxGeometry args={[0.012, 0.05, 0.2]} />
        <PbrMaterial tex="nickel" metalness={1} roughness={0.25} />
      </mesh>
      <BellPush position={[-0.42, Y0, 0.55]} pressed={bellOn} onToggle={() => setElektro({ bellOn: !getElektro().bellOn })} />
      <Wire points={[[-0.69, Y0 + 0.07, 0.42], [-0.58, Y0 + 0.03, 0.47], [-0.47, Y0 + 0.06, 0.55]]} color="#c81e1e" radius={0.01} />
      <Wire points={[[-0.37, Y0 + 0.06, 0.52], [-0.4, Y0 + 0.02, 0.3], [-0.4, Y0 + 0.11, 0.06]]} color="#c81e1e" radius={0.01} />
      <Wire points={[[-0.7, Y0 + 0.07, 0.58], [-0.6, Y0 + 0.02, 0.75], [-0.25, Y0 + 0.02, 0.4], [-0.25, Y0 + 0.11, 0.06]]} color="#1f2937" radius={0.01} />
      <Label3D position={[-0.42, Y0 + 0.14, 0.55]} title="Tombol bel" sub={bellOn ? 'ditekan — klik untuk lepas' : 'klik untuk menekan'} color={bellOn ? '#15803d' : OKABE.ink} small side="center" onClick={() => setElektro({ bellOn: !getElektro().bellOn })} />
      <Label3D position={[-0.32, Y0 + 0.84, 0.15]} title="Lonceng" small side="left" />
      <Label3D position={[0.32, Y0 + 0.16, 0.1]} title="Kontak pemutus" sub="sekrup kontak" small />
      <Label3D position={[0.22, Y0 + 0.45, 0.14]} title="Jangkar + pegas" small />
      <Label3D position={[-0.36, Y0 + 0.4, 0.2]} title="Elektromagnet" small side="left" />
    </>
  );
};

const BellPush: React.FC<{ pressed: boolean; onToggle: () => void } & JSX_Group> = ({ pressed, onToggle, ...rest }) => (
  <group
    {...rest}
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
  >
    <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.08, 0.09, 0.06, 32]} />
      <meshPhysicalMaterial color="#f1f5f9" roughness={0.35} clearcoat={0.6} />
    </mesh>
    <mesh position={[0, pressed ? 0.062 : 0.075, 0]} castShadow>
      <cylinderGeometry args={[0.035, 0.035, 0.03, 24]} />
      <meshPhysicalMaterial color={pressed ? '#16a34a' : '#dc2626'} roughness={0.3} clearcoat={0.8} />
    </mesh>
  </group>
);
type JSX_Group = Omit<ThreeElements['group'], 'children'>;

/* ============================================================== RELAI ==== */

export const RelayLab: React.FC = () => {
  const on = useElektro((s) => s.relayOn);
  const xray = useUi((s) => s.xray);
  const fieldOn = useUi((s) => s.fieldLines);
  const arm = useRef<THREE.Group>(null);
  const st = useRef({ a: 0.14, glow: 0 });
  const small = useRef(0);
  const big = useRef(0);
  const [glow, setGlow] = React.useState(0);
  useFrame((_, dtRaw) => {
    const dt = simDt(dtRaw);
    const s = st.current;
    const target = getElektro().relayOn ? 0 : 0.14;
    s.a += (target - s.a) * (1 - Math.exp(-dt * 18));
    if (arm.current) arm.current.rotation.z = s.a;
    const closed = s.a < 0.02;
    small.current = getElektro().relayOn ? 0.05 : 0;
    big.current = closed ? 0.22 : 0;
    const g = closed ? 1 : 0;
    if (Math.abs(g - s.glow) > 0.01) {
      s.glow += (g - s.glow) * Math.min(1, dt * 10);
      setGlow(Math.round(s.glow * 20) / 20);
    }
  });
  const R: Vec3 = [0, Y0, 0];
  const y = Y0;
  const W = useMemo(() => {
    const P = (a: Array<[number, number, number]>) => a.map(([x, yy, z]) => [x, y + yy, z] as [number, number, number]);
    return {
      s1: P([[-0.925, 0.07, 0.42], [-0.82, 0.03, 0.5], [-0.74, 0.09, 0.58]]),
      s2: P([[-0.5, 0.09, 0.58], [-0.4, 0.02, 0.42], [-0.3, 0.12, 0.2]]),
      sIn: P([[-0.3, 0.12, 0.2], [-0.22, 0.12, 0.12], [-0.12, 0.13, 0.09], [-0.06, 0.2, 0.08], [-0.12, 0.3, 0.09], [-0.17, 0.18, 0.13], [-0.18, 0.12, 0.2]]),
      s3: P([[-0.18, 0.12, 0.2], [-0.2, 0.02, 0.5], [-0.75, 0.02, 0.72], [-0.937, 0.07, 0.58]]),
      b1: P([[1.15, 0.44, -0.55], [0.8, 0.45, -0.5], [0.4, 0.03, -0.35], [0.18, 0.12, -0.2]]),
      bIn: P([[0.18, 0.12, -0.2], [0.2, 0.1, -0.06], [0.235, 0.2, 0.0], [0.235, 0.376, 0.0], [0.17, 0.392, 0.0], [0.1, 0.395, 0.0]]),
      braid: P([[0.1, 0.395, 0.0], [0.3, 0.3, -0.08], [0.3, 0.12, -0.2]]),
      b2: P([[0.3, 0.12, -0.2], [0.55, 0.03, 0.1], [1.0, 0.03, 0.45], [1.15, 0.12, 0.55]]),
      b3: P([[1.35, 0.12, 0.55], [1.6, 0.03, 0.2], [1.6, 0.2, -0.4], [1.45, 0.44, -0.55]]),
    };
  }, [y]);
  const smallPath = useMemo(() => new PolyPath([...W.s1, ...W.s2, ...W.sIn, ...W.s3], true), [W]);
  const bigPath = useMemo(() => new PolyPath([...W.b1, ...W.bIn, ...W.braid, ...W.b2, [1.25, y + 0.3, 0.55], ...W.b3], true), [W, y]);
  const lines = useMemo<TracedLine[]>(
    () => [
      { closed: true, pts: [[-0.1, 0.06], [-0.1, 0.36], [-0.22, 0.38], [-0.22, 0.06]].map(([x, yy]) => new THREE.Vector3(x, yy, 0.02)) },
      { closed: true, pts: [[-0.06, 0.06], [-0.06, 0.37], [-0.24, 0.39], [-0.24, 0.05]].map(([x, yy]) => new THREE.Vector3(x, yy, -0.02)) },
    ],
    [],
  );
  return (
    <>
      <SceneCamera target={[0.05, Y0 + 0.3, 0.1]} dir={[0.25, 0.55, 1]} fit={[3.4, 1.7]} minDistance={1.2} maxDistance={10} />
      <LabBench width={5.4} depth={3} />
      <group position={R}>
        <Selectable part="relai">
          <RoundedBox args={[0.75, 0.05, 0.5]} radius={0.012} smoothness={2} position={[0, 0.025, 0]} castShadow receiveShadow>
            <PbrMaterial tex="bakelite" roughness={0.45} />
          </RoundedBox>
          {/* coil on iron core (vertical) */}
          <CoilBlock position={[-0.1, 0.2, 0]} rotation={[0, 0, Math.PI / 2]} radius={0.085} inner={0.034} length={0.26} turnsLook={34} glow={on ? 0.35 : 0} />
          <mesh position={[-0.1, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.034, 0.034, 0.32, 20]} />
            <PbrMaterial tex="soft_iron" metalness={1} roughness={0.3} />
          </mesh>
          {/* L yoke */}
          <mesh position={[-0.23, 0.2, 0]} castShadow>
            <boxGeometry args={[0.03, 0.32, 0.14]} />
            <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
          </mesh>
          <mesh position={[-0.16, 0.055, 0]} castShadow>
            <boxGeometry args={[0.17, 0.02, 0.14]} />
            <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
          </mesh>
          {/* armature hinged at the yoke top + moving contact leaf */}
          <group ref={arm} position={[-0.235, 0.37, 0]}>
            <mesh position={[0.17, 0.0, 0]} castShadow>
              <boxGeometry args={[0.34, 0.022, 0.13]} />
              <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
            </mesh>
            <mesh position={[0.4, 0.03, 0]} castShadow>
              <boxGeometry args={[0.14, 0.008, 0.05]} />
              <PbrMaterial tex="copper" metalness={1} roughness={0.25} color="#ffd2b8" />
            </mesh>
            <mesh position={[0.47, 0.018, 0]}>
              <cylinderGeometry args={[0.018, 0.018, 0.012, 16]} />
              <PbrMaterial tex="nickel" metalness={1} roughness={0.2} />
            </mesh>
          </group>
          {/* return spring */}
          <Coil position={[0.08, 0.26, 0.05]} rotation={[0, 0, Math.PI / 2]} radius={0.014} length={0.2} visualTurns={10} wire={0.003} />
          {/* fixed NO contact */}
          <mesh position={[0.235, 0.2, 0]} castShadow>
            <boxGeometry args={[0.03, 0.34, 0.05]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
          </mesh>
          <mesh position={[0.235, 0.372, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.01, 16]} />
            <PbrMaterial tex="nickel" metalness={1} roughness={0.2} />
          </mesh>
          <Housing xray={xray} explode={[0, 0.38, 0]}>
            <RoundedBox args={[0.66, 0.46, 0.34]} radius={0.03} smoothness={3} position={[0, 0.28, 0]} castShadow={!xray}>
              {shellMat(xray, '#1e3a8a')}
            </RoundedBox>
          </Housing>
          {[-0.3, -0.18].map((x, i) => (
            <BindingPost key={x} position={[x, 0.05, 0.2]} color={i === 0 ? 'red' : 'black'} />
          ))}
          {[0.18, 0.3].map((x) => (
            <BindingPost key={x} position={[x, 0.05, -0.2]} color="black" />
          ))}
        </Selectable>
        {fieldOn && on && <MergedLines lines={lines} radius={0.006} speed={0.1} />}
      </group>
      {/* control circuit: 2 AA cells + small switch */}
      <Battery position={[-1.18, Y0 + 0.07, 0.42]} />
      <Battery position={[-1.18, Y0 + 0.07, 0.58]} rotation={[0, 0, Math.PI]} />
      <KnifeSwitch position={[-0.62, Y0, 0.58]} on={on} onToggle={() => setElektro({ relayOn: !getElektro().relayOn })} length={0.24} />
      <Wire points={W.s1} color="#c81e1e" radius={0.008} />
      <Wire points={W.s2} color="#c81e1e" radius={0.008} />
      <Wire points={W.s3} color="#1f2937" radius={0.008} />
      <CopperWire points={W.sIn} radius={0.005} enamel />
      <mesh position={[-1.43, Y0 + 0.07, 0.5]}>
        <boxGeometry args={[0.012, 0.05, 0.2]} />
        <PbrMaterial tex="nickel" metalness={1} roughness={0.25} />
      </mesh>
      {/* power circuit: 12 V accumulator + big lamp */}
      <CarBattery position={[1.3, Y0, -0.55]} />
      <group position={[1.25, Y0, 0.55]} scale={2.1}>
        <Bulb glow={glow} />
      </group>
      <Wire points={W.b1} color="#c81e1e" radius={0.02} />
      <Wire points={W.b2} color="#c81e1e" radius={0.02} />
      <Wire points={W.b3} color="#1f2937" radius={0.02} />
      <CopperWire points={W.braid} radius={0.008} />
      <FlowMarkers path={smallPath} speed={0} speedRef={small} spacing={0.22} size={0.011} />
      <FlowMarkers path={bigPath} speed={0} speedRef={big} spacing={0.11} size={0.022} />
      <Label3D position={[-0.95, Y0 + 0.28, 0.65]} title="Rangkaian kendali" sub="arus kecil ± 0,05 A" color="#b45309" small side="center" onClick={() => setElektro({ relayOn: !getElektro().relayOn })} />
      <Label3D position={[1.3, Y0 + 0.75, -0.2]} title="Rangkaian daya" sub="aki 12 V + lampu, arus besar" color="#b45309" small side="center" />
      <Label3D position={[-0.3, Y0 + 0.5, 0]} title="Kumparan relai" small side="left" />
      <Label3D position={[0.36, Y0 + 0.4, 0.05]} title="Kontak" sub={on ? 'tertutup' : 'terbuka'} small />
    </>
  );
};

const CarBattery: React.FC<JSX_Group> = (props) => (
  <group {...props}>
    <RoundedBox args={[0.5, 0.36, 0.3]} radius={0.025} smoothness={3} position={[0, 0.18, 0]} castShadow receiveShadow>
      <meshPhysicalMaterial color="#1f2937" roughness={0.5} clearcoat={0.3} />
    </RoundedBox>
    <mesh position={[0, 0.3, 0.151]}>
      <planeGeometry args={[0.36, 0.08]} />
      <meshStandardMaterial color="#f8fafc" roughness={0.6} />
    </mesh>
    {[-0.15, 0.15].map((x, i) => (
      <mesh key={x} position={[x, 0.39, 0]} castShadow>
        <cylinderGeometry args={[0.025, 0.03, 0.06, 16]} />
        <PbrMaterial tex={i === 0 ? 'copper' : 'steel'} metalness={1} roughness={0.3} color={i === 0 ? '#ffb4a0' : '#cbd5e1'} />
      </mesh>
    ))}
  </group>
);

/* ============================================================= KATROL ==== */

type ScrapKind = 'rod' | 'plate' | 'nut' | 'disc' | 'can' | 'pipe';
interface Piece {
  kind: ScrapKind;
  ferrous: boolean;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  vel: THREE.Vector3;
  state: 'rest' | 'attached' | 'fall';
  off: THREE.Vector3;
  half: number;
  inBin: boolean;
}

const CR = { colX: -1.75, jibY: Y0 + 1.78, pileX: -0.55, binX: 0.95, z: -0.25, hookUp: Y0 + 1.15, hookDown: Y0 + 0.32 };
const BIN = { x: CR.binX, z: CR.z, w: 0.7, d: 0.62, h: 0.24 };

function rnd(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** rest orientation of each shape: rods & pipes lie down, nuts lie flat */
const BASE_Q: Record<ScrapKind, THREE.Quaternion> = {
  rod: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)),
  pipe: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)),
  nut: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
  plate: new THREE.Quaternion(),
  disc: new THREE.Quaternion(),
  can: new THREE.Quaternion(),
};

const SCRAP_SPEC: Array<{ kind: ScrapKind; n: number; ferrous: boolean; half: number }> = [
  { kind: 'rod', n: 8, ferrous: true, half: 0.022 },
  { kind: 'plate', n: 7, ferrous: true, half: 0.012 },
  { kind: 'nut', n: 6, ferrous: true, half: 0.016 },
  { kind: 'disc', n: 4, ferrous: true, half: 0.018 },
  { kind: 'can', n: 3, ferrous: false, half: 0.045 },
  { kind: 'pipe', n: 3, ferrous: false, half: 0.02 },
];

export const CraneLab: React.FC = () => {
  const on = useElektro((s) => s.craneOn);
  const xray = useUi((s) => s.xray);
  const fieldOn = useUi((s) => s.fieldLines);
  const trolley = useRef<THREE.Group>(null);
  const magnet = useRef<THREE.Group>(null);
  const cable = useRef<THREE.Mesh>(null);
  const meshes = useRef<Partial<Record<ScrapKind, THREE.InstancedMesh | null>>>({});
  const pos = useRef({ x: CR.pileX, y: CR.hookUp });
  const rust = usePbrMaps('elektro_rust_scrap', [0.4, 0.4]);

  const pieces = useMemo<Piece[]>(() => {
    const r = rnd(17);
    const out: Piece[] = [];
    SCRAP_SPEC.forEach((s) => {
      for (let i = 0; i < s.n; i++) {
        const a = r() * Math.PI * 2;
        const rad = Math.sqrt(r()) * 0.36;
        const y = Y0 + s.half + (0.36 - rad) * 0.22 * r();
        out.push({
          kind: s.kind,
          ferrous: s.ferrous,
          pos: new THREE.Vector3(CR.pileX + Math.cos(a) * rad, y, CR.z + Math.sin(a) * rad * 0.85),
          quat: new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6)).multiply(BASE_Q[s.kind]),
          vel: new THREE.Vector3(),
          state: 'rest',
          off: new THREE.Vector3(),
          half: s.half,
          inBin: false,
        });
      }
    });
    return out;
  }, []);

  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), s: new THREE.Vector3(1, 1, 1), M: new THREE.Vector3(), t: new THREE.Vector3() }), []);
  useFrame((_, dtRaw) => {
    const dt = simDt(dtRaw);
    const S = getElektro();
    const p = pos.current;
    const tx = THREE.MathUtils.lerp(CR.pileX, CR.binX, S.craneX);
    const ty = S.craneDown ? CR.hookDown : CR.hookUp;
    p.x += THREE.MathUtils.clamp(tx - p.x, -dt * 0.8, dt * 0.8);
    p.y += THREE.MathUtils.clamp(ty - p.y, -dt * 0.7, dt * 0.7);
    if (trolley.current) trolley.current.position.x = p.x;
    if (magnet.current) magnet.current.position.set(p.x, p.y, CR.z);
    if (cable.current) {
      const len = CR.jibY - 0.06 - (p.y + 0.2);
      cable.current.scale.y = Math.max(0.01, len);
      cable.current.position.set(p.x, p.y + 0.2 + len / 2, CR.z);
    }
    tmp.M.set(p.x, p.y - 0.06, CR.z); // magnet bottom face
    let attached = 0;
    let sorted = 0;
    const counts: Partial<Record<ScrapKind, number>> = {};
    const binCount = pieces.filter((q) => q.inBin && q.state === 'rest').length;
    for (const q of pieces) {
      if (S.craneOn && q.ferrous && q.state !== 'attached') {
        const dx = q.pos.x - tmp.M.x;
        const dz = q.pos.z - tmp.M.z;
        const dy = tmp.M.y - q.pos.y;
        if (dx * dx + dz * dz < 0.3 * 0.3 && dy < 0.3 && dy > -0.05) {
          q.state = 'attached';
          const k = pieces.filter((o) => o.state === 'attached').length;
          q.off.set(THREE.MathUtils.clamp(dx, -0.17, 0.17), -q.half - 0.008 - (k % 3) * 0.022, THREE.MathUtils.clamp(dz, -0.17, 0.17));
          q.inBin = false;
        }
      }
      if (!S.craneOn && q.state === 'attached') {
        q.state = 'fall';
        q.vel.set(0, 0, 0);
      }
      if (q.state === 'attached') {
        tmp.t.copy(tmp.M).add(q.off);
        q.pos.lerp(tmp.t, 1 - Math.exp(-dt * 10));
        attached++;
      } else if (q.state === 'fall') {
        q.vel.y -= 9.8 * dt * 0.7;
        q.pos.addScaledVector(q.vel, dt);
        const inBin = Math.abs(q.pos.x - BIN.x) < BIN.w / 2 - 0.04 && Math.abs(q.pos.z - BIN.z) < BIN.d / 2 - 0.04;
        const ground = inBin ? Y0 + 0.03 + q.half + Math.min(0.12, binCount * 0.008) : Y0 + q.half;
        if (q.pos.y <= ground) {
          q.pos.y = ground;
          q.state = 'rest';
          q.inBin = inBin;
        }
      }
      if (q.inBin && q.state === 'rest') sorted++;
      const im = meshes.current[q.kind];
      if (im) {
        const i = counts[q.kind] ?? 0;
        counts[q.kind] = i + 1;
        tmp.m.compose(q.pos, q.quat, tmp.s);
        im.setMatrixAt(i, tmp.m);
      }
    }
    Object.values(meshes.current).forEach((im) => im && (im.instanceMatrix.needsUpdate = true));
    pushLive({ carried: attached, sorted });
  });

  const disc = useMemo<TracedLine[]>(() => {
    const out: TracedLine[] = [];
    for (let k = 0; k < 6; k++) {
      const az = (k / 6) * Math.PI * 2;
      out.push({ closed: false, pts: Array.from({ length: 16 }, (_, i) => { const t = i / 15; const r = 0.05 + 0.17 * t; return new THREE.Vector3(Math.cos(az) * r, -0.07 - Math.sin(Math.PI * t) * 0.12, Math.sin(az) * r); }) });
    }
    return out;
  }, []);

  const count = (k: ScrapKind) => SCRAP_SPEC.find((s) => s.kind === k)!.n;
  const yellow = <PbrMaterial tex="elektro_crane_paint" repeat={[0.5, 2]} roughness={0.5} metalness={0.3} clearcoat={0.4} />;
  return (
    <>
      <SceneCamera target={[-0.4, Y0 + 0.95, -0.1]} dir={[0.3, 0.32, 1]} fit={[4.3, 2.5]} minDistance={1.5} maxDistance={12} />
      <LabBench width={5.6} depth={3} />
      {/* rubber mat under the scrap pile */}
      <mesh position={[CR.pileX, Y0 + 0.003, CR.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.48, 48]} />
        <PbrMaterial tex="rubber" repeat={[1.2, 1.2]} roughness={0.9} />
      </mesh>
      {/* crane: base, column, mast, jib, tie, counterweight */}
      <group>
        <RoundedBox args={[0.5, 0.06, 0.5]} radius={0.015} smoothness={2} position={[CR.colX, Y0 + 0.03, CR.z]} castShadow receiveShadow>
          {yellow}
        </RoundedBox>
        <mesh position={[CR.colX, Y0 + 0.95, CR.z]} castShadow>
          <boxGeometry args={[0.14, 1.9, 0.14]} />
          {yellow}
        </mesh>
        <mesh position={[(CR.colX + CR.binX + 0.4) / 2 - 0.15, CR.jibY, CR.z]} castShadow>
          <boxGeometry args={[CR.binX + 0.4 - CR.colX + 0.3, 0.1, 0.12]} />
          {yellow}
        </mesh>
        <mesh position={[(CR.colX + CR.binX + 0.3) / 2, (CR.jibY + Y0 + 1.95 + 0.25) / 2, CR.z]} rotation={[0, 0, Math.atan2(-(CR.binX + 0.3 - CR.colX), CR.jibY - (Y0 + 2.2))]}>
          <cylinderGeometry args={[0.01, 0.01, Math.hypot(CR.binX + 0.3 - CR.colX, Y0 + 2.2 - CR.jibY), 8]} />
          <PbrMaterial tex="steel" metalness={0.9} roughness={0.35} />
        </mesh>
        <mesh position={[CR.colX, Y0 + 2.07, CR.z]} castShadow>
          <boxGeometry args={[0.1, 0.32, 0.1]} />
          {yellow}
        </mesh>
        <RoundedBox args={[0.3, 0.22, 0.22]} radius={0.02} smoothness={2} position={[CR.colX - 0.32, CR.jibY - 0.02, CR.z]} castShadow>
          <PbrMaterial tex="concrete" roughness={0.85} />
        </RoundedBox>
        <group ref={trolley} position={[CR.pileX, 0, 0]}>
          <RoundedBox args={[0.2, 0.08, 0.2]} radius={0.015} smoothness={2} position={[0, CR.jibY - 0.09, CR.z]} castShadow>
            <PbrMaterial tex="steel" metalness={0.8} roughness={0.4} />
          </RoundedBox>
          <mesh position={[0, CR.jibY - 0.08, CR.z + 0.105]}>
            <sphereGeometry args={[0.015, 12, 10]} />
            <meshBasicMaterial color={on ? new THREE.Color('#4ade80').multiplyScalar(3) : '#334155'} toneMapped={false} />
          </mesh>
        </group>
        <mesh ref={cable} castShadow>
          <cylinderGeometry args={[0.006, 0.006, 1, 8]} />
          <PbrMaterial tex="steel" metalness={1} roughness={0.3} />
        </mesh>
      </group>
      {/* lifting electromagnet */}
      <group ref={magnet} position={[CR.pileX, CR.hookUp, CR.z]}>
        <Selectable part="katrol">
          {[0, 1, 2].map((k) => {
            const a = (k / 3) * Math.PI * 2;
            return (
              <mesh key={k} position={[Math.cos(a) * 0.08, 0.11, Math.sin(a) * 0.08]} rotation={[Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55]}>
                <cylinderGeometry args={[0.006, 0.006, 0.19, 6]} />
                <PbrMaterial tex="steel" metalness={1} roughness={0.35} />
              </mesh>
            );
          })}
          <mesh position={[0, 0.0, 0]} castShadow={!xray}>
            <cylinderGeometry args={[0.24, 0.24, 0.12, 48, 1, xray]} />
            {xray ? <meshPhysicalMaterial color="#cbd5e1" transparent opacity={0.15} depthWrite={false} side={THREE.DoubleSide} /> : <PbrMaterial tex="steel" metalness={0.9} roughness={0.38} />}
          </mesh>
          <mesh position={[0, 0.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.1, 0.24, 48]} />
            <PbrMaterial tex="elektro_crane_paint" roughness={0.5} metalness={0.3} side={THREE.DoubleSide} />
          </mesh>
          {/* inside: copper winding around the soft-iron core */}
          <mesh position={[0, -0.005, 0]} rotation={[Math.PI / 2, 0, 0]} visible={xray}>
            <torusGeometry args={[0.14, 0.04, 14, 48]} />
            <PbrMaterial tex="copper_coil" metalness={0.9} roughness={0.3} emissive="#ff7a1a" emissiveIntensity={on ? 0.35 : 0} />
          </mesh>
          <mesh position={[0, -0.005, 0]} visible={xray}>
            <cylinderGeometry args={[0.07, 0.07, 0.11, 28]} />
            <PbrMaterial tex="soft_iron" metalness={1} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.061, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.07, 0.1, 40]} />
            <meshStandardMaterial color="#111827" roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
        </Selectable>
        {fieldOn && on && <MergedLines lines={disc} radius={0.006} speed={0.12} />}
        {xray && <Label3D position={[0.26, 0.0, 0.05]} title="Kumparan + inti besi" sub={on ? 'arus ON → magnet kuat' : 'arus OFF → bukan magnet'} small color={on ? OKABE.N : OKABE.ink} />}
      </group>
      {/* sorting bin */}
      <group position={[BIN.x, Y0, BIN.z]}>
        <mesh position={[0, 0.012, 0]} receiveShadow castShadow>
          <boxGeometry args={[BIN.w, 0.024, BIN.d]} />
          <PbrMaterial tex="steel" metalness={0.8} roughness={0.45} />
        </mesh>
        {[
          [0, BIN.d / 2, BIN.w, 0.02],
          [0, -BIN.d / 2, BIN.w, 0.02],
          [BIN.w / 2, 0, 0.02, BIN.d],
          [-BIN.w / 2, 0, 0.02, BIN.d],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} position={[x, BIN.h / 2, z]} castShadow receiveShadow>
            <boxGeometry args={[w, BIN.h, d]} />
            <PbrMaterial tex="steel" repeat={[1, 0.4]} roughness={0.55} metalness={0.35} color="#b6c4d4" />
          </mesh>
        ))}
      </group>
      {/* scrap (instanced per shape) */}
      <Selectable part="rongsokan">
        {(['rod', 'plate', 'nut', 'disc'] as ScrapKind[]).map((k) => (
          <instancedMesh key={k} ref={(el) => void (meshes.current[k] = el)} args={[undefined, undefined, count(k)]} castShadow receiveShadow frustumCulled={false}>
            {k === 'rod' && <cylinderGeometry args={[0.02, 0.02, 0.26, 10]} />}
            {k === 'plate' && <boxGeometry args={[0.17, 0.024, 0.12]} />}
            {k === 'nut' && <torusGeometry args={[0.035, 0.016, 8, 6]} />}
            {k === 'disc' && <cylinderGeometry args={[0.07, 0.07, 0.035, 10]} />}
            <meshStandardMaterial {...rust} color="#ffffff" metalness={0.55} roughness={0.85} />
          </instancedMesh>
        ))}
        <instancedMesh ref={(el) => void (meshes.current.can = el)} args={[undefined, undefined, count('can')]} castShadow frustumCulled={false}>
          <cylinderGeometry args={[0.045, 0.045, 0.13, 20]} />
          <PbrMaterial tex="aluminum" metalness={1} roughness={0.3} color="#e2e8f0" />
        </instancedMesh>
        <instancedMesh ref={(el) => void (meshes.current.pipe = el)} args={[undefined, undefined, count('pipe')]} castShadow frustumCulled={false}>
          <cylinderGeometry args={[0.02, 0.02, 0.22, 14, 1, true]} />
          <PbrMaterial tex="copper" metalness={1} roughness={0.3} color="#ffc6a8" side={THREE.DoubleSide} />
        </instancedMesh>
      </Selectable>
      <Label3D position={[CR.pileX - 0.35, Y0 + 0.2, CR.z + 0.35]} title="Tumpukan besi tua" sub="ada juga aluminium & tembaga" small side="left" />
      <Label3D position={[BIN.x + 0.3, Y0 + 0.3, BIN.z + 0.3]} title="Area pemilahan" small />
      <Label3D position={[CR.colX + 0.1, Y0 + 1.25, CR.z]} title="Katrol elektromagnetik" sub={on ? 'magnet ON' : 'magnet OFF'} color={on ? '#15803d' : OKABE.ink} small onClick={() => setElektro({ craneOn: !getElektro().craneOn })} />
    </>
  );
};
