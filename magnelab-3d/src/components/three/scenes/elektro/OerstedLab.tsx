import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial } from '../../textures';
import { BENCH_TOP, LabBench, PowerSupply } from '../../kit/Props';
import { Compass } from '../../kit/Compass';
import { Coil, Wire } from '../../kit/Coil';
import { RightHand } from '../../kit/RightHand';
import { Arrow3D } from '../../kit/Arrow3D';
import { OKABE } from '../../kit/colors';
import { helixPoints, loopPoints, pathField, sumFields, uniformField, wireField, type FieldFn, type Vec3 } from '../../../../science/field';
import { headingFromDeflection, oersted } from '../../../../science/elektro';
import { useUi } from '../../../../store/uiStore';
import { useElektro, type Conductor } from '../../../../store/elektroStore';
import { BindingPost, CopperWire, FineFilings, FlowMarkers, GlassPlate, MergedLines, PolyPath, Selectable, traceThrough, type TracedLine } from './common';

/* ============================================================================
 * Sub-Lab 2A — Medan magnet di sekitar kawat berarus (Oersted) & kaidah
 * tangan kanan. Four conductor set-ups share one power supply:
 *   vertikal   straight wire through a glass board with iron filings and
 *              four mini compasses (concentric circles)
 *   horizontal straight wire along U–S with a compass under / over it
 *              (needle deflects west / east, SNOW rule)
 *   loop       circular loop through the board (field concentrated, straight
 *              through the centre)
 *   solenoida  coil through the board (bar-magnet pattern, U/S ends)
 * Field strength, filings alignment and compass response scale with I.
 * ========================================================================== */

const Y0 = BENCH_TOP;
const BOARD_Y = Y0 + 0.6;
const BOARD_Z = 0.1;
/** Earth's horizontal field in scene units (points north, −Z) */
const EARTH: FieldFn = uniformField([0, 0, -0.3]);

const PSU_POS: Vec3 = [-1.85, Y0, -1.05];
const PSU_ROT = 0.45;
function psuTerminal(i: 0 | 1): Vec3 {
  const lx = i === 0 ? 0.25 : 0.45;
  const lz = 0.47;
  const c = Math.cos(PSU_ROT);
  const s = Math.sin(PSU_ROT);
  return [PSU_POS[0] + lx * c + lz * s, Y0 + 0.18, PSU_POS[2] - lx * s + lz * c];
}

/** insulated lead from a to b with a soft sag onto the bench */
function leadPts(a: Vec3, b: Vec3, lift = 0.1): Array<[number, number, number]> {
  const m: Vec3 = [(a[0] + b[0]) / 2, Y0 + 0.022, (a[2] + b[2]) / 2];
  return [a, [a[0] + (m[0] - a[0]) * 0.12, a[1] + lift * 0.4, a[2] + (m[2] - a[2]) * 0.12], m, [b[0] + (m[0] - b[0]) * 0.15, b[1] + lift, b[2] + (m[2] - b[2]) * 0.15], b];
}

/** exact circle around an axis (current along `d`, CCW seen from the tip of d) */
function ring(c: Vec3, d: Vec3, r: number, n = 72): TracedLine {
  const D = new THREE.Vector3(...d).normalize();
  const e1 = Math.abs(D.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
  e1.addScaledVector(D, -e1.dot(D)).normalize();
  const e2 = new THREE.Vector3().crossVectors(D, e1);
  const C = new THREE.Vector3(...c);
  return { closed: true, pts: Array.from({ length: n }, (_, i) => C.clone().addScaledVector(e1, Math.cos((i / n) * Math.PI * 2) * r).addScaledVector(e2, Math.sin((i / n) * Math.PI * 2) * r)) };
}

const CAM: Record<Conductor, { target: Vec3; dir: Vec3; fit: [number, number] }> = {
  vertikal: { target: [-0.3, Y0 + 0.62, 0.05], dir: [0.3, 0.62, 1], fit: [4.0, 2.3] },
  horizontal: { target: [-0.1, Y0 + 0.32, -0.2], dir: [0.95, 0.85, 0.62], fit: [3.4, 2.0] },
  loop: { target: [-0.3, Y0 + 0.6, 0.05], dir: [0.7, 0.62, 1], fit: [3.8, 2.3] },
  solenoida: { target: [-0.3, Y0 + 0.6, 0.05], dir: [0.3, 0.7, 1], fit: [3.9, 2.3] },
};

export const OerstedLab: React.FC = () => {
  const conductor = useElektro((s) => s.conductor);
  const current = useElektro((s) => s.current);
  const polarity = useElektro((s) => s.polarity);
  const cam = CAM[conductor];
  const I = current * polarity;
  return (
    <>
      <SceneCamera target={cam.target} dir={cam.dir} fit={cam.fit} minDistance={1.5} maxDistance={14} />
      <LabBench width={6.4} depth={3.6} />
      <Selectable part="psu">
        <PowerSupply position={PSU_POS} rotation={[0, PSU_ROT, 0]} volts={current * 1.2} amps={current} />
      </Selectable>
      <Label3D position={[PSU_POS[0], Y0 + 0.78, PSU_POS[2]]} title="Catu daya" sub={polarity > 0 ? '(+) merah → penghantar → (−)' : 'polaritas dibalik'} color={OKABE.ink} small side="center" />
      {conductor === 'vertikal' && <VerticalWire I={I} />}
      {conductor === 'horizontal' && <HorizontalWire I={I} />}
      {conductor === 'loop' && <LoopConductor I={I} />}
      {conductor === 'solenoida' && <SolenoidConductor I={I} />}
    </>
  );
};

/* ------------------------------------------------------------ helpers --- */

const BoardStand: React.FC<{ size: [number, number]; legs?: Array<[number, number]> }> = ({ size, legs }) => {
  const L = legs ?? [
    [-size[0] / 2 + 0.1, -size[1] / 2 + 0.1],
    [size[0] / 2 - 0.1, -size[1] / 2 + 0.1],
    [-size[0] / 2 + 0.1, size[1] / 2 - 0.1],
    [size[0] / 2 - 0.1, size[1] / 2 - 0.1],
  ];
  return (
    <Selectable part="papan">
      <GlassPlate size={size} position={[0, BOARD_Y, BOARD_Z]} />
      {L.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, Y0, BOARD_Z + z]}>
          <mesh position={[0, (BOARD_Y - Y0 - 0.02) / 2, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.026, BOARD_Y - Y0 - 0.02, 16]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.006, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.05, 0.055, 0.012, 20]} />
            <PbrMaterial tex="rubber" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </Selectable>
  );
};

const TerminalBlock: React.FC<{ position: Vec3; rotY?: number }> = ({ position, rotY = 0 }) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <RoundedBox args={[0.36, 0.09, 0.22]} radius={0.02} smoothness={2} position={[0, 0.045, 0]} castShadow receiveShadow>
      <PbrMaterial tex="bakelite" roughness={0.45} />
    </RoundedBox>
  </group>
);

function useFieldOn() {
  return useUi((s) => s.fieldLines);
}

/** current direction arrows (solid conventional, dashed electrons) */
const CurrentArrows: React.FC<{ from: Vec3; dir: Vec3; len?: number; side: Vec3; I: number }> = ({ from, dir, len = 0.42, side, I }) => {
  const showE = useElektro((s) => s.showElectron);
  if (Math.abs(I) < 1e-3) return null;
  const s = Math.sign(I);
  const d: Vec3 = [dir[0] * s, dir[1] * s, dir[2] * s];
  const a: Vec3 = s > 0 ? from : [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len];
  const eFrom: Vec3 = [a[0] + side[0] + d[0] * len, a[1] + side[1] + d[1] * len, a[2] + side[2] + d[2] * len];
  return (
    <>
      <Arrow3D from={a} dir={d} length={len} color={OKABE.I} radius={0.018} />
      <Label3D position={[a[0] + d[0] * len * 1.15, a[1] + d[1] * len * 1.15 + 0.04, a[2] + d[2] * len * 1.15]} title="I" sub="arus konvensional (+ → −)" color="#b45309" small />
      {showE && (
        <>
          <Arrow3D from={eFrom} dir={[-d[0], -d[1], -d[2]]} length={len} color={OKABE.e} radius={0.016} dashed />
          <Label3D position={[eFrom[0] - d[0] * len * 1.15, eFrom[1] - d[1] * len * 1.15 - 0.04, eFrom[2] - d[2] * len * 1.15]} title="e⁻" sub="aliran elektron (− → +)" color="#0369a1" small side="left" />
        </>
      )}
    </>
  );
};

/* ------------------------------------------------------- 1. vertikal --- */

const VerticalWire: React.FC<{ I: number }> = ({ I }) => {
  const fieldOn = useFieldOn();
  const hand = useUi((s) => s.rightHand);
  const X = 0;
  const Z = BOARD_Z;
  const top = Y0 + 1.42;
  const wf = useMemo(() => wireField([X, 0, Z], [0, 1, 0], I, 0.2), [I, Z]);
  const compassField = useMemo(() => sumFields([wf, EARTH]), [wf]);
  const rings = useMemo<TracedLine[]>(() => {
    if (Math.abs(I) < 1e-3) return [];
    const d: Vec3 = [0, Math.sign(I), 0];
    const out: TracedLine[] = [];
    [BOARD_Y + 0.03].forEach((y) => [0.24, 0.42, 0.78].forEach((r) => out.push(ring([X, y, Z], d, r))));
    [Y0 + 1.3, Y0 + 0.3].forEach((y) => [0.22, 0.4].forEach((r) => out.push(ring([X, y, Z], d, r))));
    return out;
  }, [I, Z]);
  // circuit: + → lead → bottom post → rod up → top clip → lead → −
  const a = psuTerminal(I >= 0 ? 0 : 1);
  const b = psuTerminal(I >= 0 ? 1 : 0);
  const base: Vec3 = [X + 0.2, Y0 + 0.11, Z + 0.02];
  const rodPath = useMemo(() => new PolyPath([[X, Y0 + 0.06, Z], [X, top, Z]]), [top, Z]);
  const topLead = useMemo(() => [[X, top, Z], [X - 0.06, top + 0.05, Z - 0.08], [-0.55, top - 0.25, -0.75], [b[0] + 0.25, Y0 + 0.3, b[2] + 0.05], b] as Array<[number, number, number]>, [top, Z, b]);
  const comp = [45, 135, 225, 315].map((deg) => [X + Math.cos((deg * Math.PI) / 180) * 0.62, Z - Math.sin((deg * Math.PI) / 180) * 0.62] as [number, number]);
  return (
    <>
      <BoardStand size={[2.3, 1.7]} />
      <TerminalBlock position={[X + 0.08, Y0, Z + 0.02]} />
      <BindingPost position={[base[0], Y0 + 0.09, base[2]]} color={I >= 0 ? 'red' : 'black'} />
      <Selectable part="kawat">
        <mesh position={[X, (Y0 + 0.06 + top) / 2, Z]} castShadow>
          <cylinderGeometry args={[0.024, 0.024, top - Y0 - 0.06, 20]} />
          <PbrMaterial tex="copper" metalness={1} roughness={0.2} color="#ffd2b8" envMapIntensity={1.3} />
        </mesh>
        {/* crocodile-clip style top terminal */}
        <mesh position={[X, top + 0.01, Z]} castShadow>
          <sphereGeometry args={[0.04, 20, 14]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
        </mesh>
      </Selectable>
      <Wire points={leadPts(a, [base[0], Y0 + 0.16, base[2]])} color={I >= 0 ? '#c81e1e' : '#1f2937'} radius={0.016} />
      <Wire points={topLead} color={I >= 0 ? '#1f2937' : '#c81e1e'} radius={0.016} tension={0.4} />
      <FlowMarkers path={rodPath} speed={I * 0.12} size={0.03} />
      <FineFilings field={wf} version={`v${I.toFixed(2)}`} size={[2.2, 1.6]} center={[0, BOARD_Y + 0.001, Z]} ref0={0.85} holes={[[-0.05, -0.05, 0.05, 0.05]]} seed={7} />
      <Selectable part="kompas">
        {comp.map(([x, z]) => (
          <Compass key={`${x}${z}`} mini radius={0.12} position={[x, BOARD_Y + 0.002, z]} field={compassField} glass={false} />
        ))}
      </Selectable>
      {fieldOn && <MergedLines lines={rings} speed={0.25 * Math.min(1, Math.abs(I) / 2 + 0.2)} />}
      <CurrentArrows from={[X + 0.16, Y0 + 0.95, Z + 0.05]} dir={[0, 1, 0]} side={[-0.32, 0, 0]} I={I} />
      <Label3D position={[0.95, BOARD_Y + 0.05, Z + 0.75]} title="Papan kaca + serbuk besi" sub="lingkaran-lingkaran sepusat" small />
      <Label3D position={[comp[3][0] + 0.15, BOARD_Y + 0.1, comp[3][1]]} title="Kompas kecil" sub={Math.abs(I) < 0.05 ? 'menunjuk utara' : 'menyinggung lingkaran'} small />
      {hand && Math.abs(I) > 0.01 && <RightHand mode="grip" thumb={[0, Math.sign(I), 0]} fingers={[1, 0, 0]} position={[X, Y0 + 0.98, Z]} scale={0.8} labels />}
    </>
  );
};

/* ------------------------------------------------------ 2. horizontal --- */

const HorizontalWire: React.FC<{ I: number }> = ({ I }) => {
  const fieldOn = useFieldOn();
  const hand = useUi((s) => s.rightHand);
  const pos = useElektro((s) => s.compassPos);
  const current = Math.abs(I);
  const pol = (Math.sign(I) || 1) as 1 | -1;
  const H = Y0 + 0.42;
  const res = oersted(current, pos, pol);
  const heading = headingFromDeflection(res.deg);
  const compRef = useRef<THREE.Group>(null);
  const yAbove = H + 0.075;
  const yBelow = Y0 + 0.215;
  useFrame((_, dt) => {
    const g = compRef.current;
    if (!g) return;
    const target = pos === 'atas' ? yAbove : yBelow;
    g.position.y += (target - g.position.y) * (1 - Math.exp(-Math.min(dt, 0.05) * 6));
  });
  const rings = useMemo<TracedLine[]>(() => {
    if (current < 1e-3) return [];
    const d: Vec3 = [0, 0, -Math.sign(I)];
    const out: TracedLine[] = [];
    [-0.6, 0.6].forEach((z) => [0.12, 0.22].forEach((r) => out.push(ring([0, H, z], d, r))));
    return out;
  }, [I, H, current]);
  const north: Vec3 = [0, H, -0.92];
  const south: Vec3 = [0, H, 0.92];
  const path = useMemo(() => new PolyPath([south, north]), [H]); // eslint-disable-line react-hooks/exhaustive-deps
  const a = psuTerminal(I >= 0 ? 0 : 1);
  const b = psuTerminal(I >= 0 ? 1 : 0);
  // B of the wire at the compass (east/west) and the Earth's field (north)
  const bDir = res.deg >= 0 ? 1 : -1;
  const compY = pos === 'atas' ? yAbove : yBelow;
  return (
    <>
      {/* posts */}
      {[0.95, -0.95].map((z) => (
        <group key={z} position={[0, Y0, z]}>
          <RoundedBox args={[0.18, 0.08, 0.18]} radius={0.02} smoothness={2} position={[0, 0.04, 0]} castShadow receiveShadow>
            <PbrMaterial tex="bakelite" roughness={0.45} />
          </RoundedBox>
          <mesh position={[0, (H - Y0) / 2, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.04, H - Y0, 18]} />
            <PbrMaterial tex="bakelite" roughness={0.4} />
          </mesh>
          <mesh position={[0, H - Y0, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 0.06, 18]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
          </mesh>
        </group>
      ))}
      <Selectable part="kawat">
        <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 1.96, 16]} />
          <PbrMaterial tex="copper" metalness={1} roughness={0.2} color="#ffd2b8" envMapIntensity={1.3} />
        </mesh>
      </Selectable>
      <Wire points={leadPts(a, [south[0], H, south[2]], 0.05)} color={I >= 0 ? '#c81e1e' : '#1f2937'} radius={0.016} />
      <Wire points={leadPts(b, [north[0], H, north[2]], 0.05)} color={I >= 0 ? '#1f2937' : '#c81e1e'} radius={0.016} />
      <FlowMarkers path={path} speed={(I >= 0 ? 1 : -1) * current * 0.12} size={0.024} />
      {/* wooden riser (compass under the wire) and clear acrylic bridge (compass over the wire) */}
      <RoundedBox args={[0.7, 0.21, 0.7]} radius={0.02} smoothness={2} position={[0, Y0 + 0.105, 0]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" roughness={0.6} repeat={[0.6, 0.3]} />
      </RoundedBox>
      <group position={[0, H + 0.06, 0]}>
        <mesh position={[0, 0.0, 0]} renderOrder={2}>
          <boxGeometry args={[0.95, 0.014, 0.72]} />
          <meshPhysicalMaterial color="#eef7fb" roughness={0.05} transparent opacity={0.3} clearcoat={1} depthWrite={false} />
        </mesh>
        {[-0.44, 0.44].map((x) => (
          <mesh key={x} position={[x, -(H + 0.06 - Y0 - 0.21) / 2, 0]} renderOrder={2}>
            <boxGeometry args={[0.03, H + 0.06 - Y0 - 0.21, 0.6]} />
            <meshPhysicalMaterial color="#eef7fb" roughness={0.05} transparent opacity={0.25} clearcoat={1} depthWrite={false} />
          </mesh>
        ))}
      </group>
      <group ref={compRef} position={[0, pos === 'atas' ? yAbove : yBelow, 0]}>
        <Selectable part="kompas">
          <Compass radius={0.25} heading={heading} />
        </Selectable>
      </group>
      {fieldOn && <MergedLines lines={rings} speed={0.2} />}
      {current > 0.01 && (
        <>
          <Arrow3D from={[0, compY + 0.16, 0]} dir={[bDir, 0, 0]} length={0.18 + 0.32 * Math.min(1, current / 5)} color={OKABE.B} radius={0.014} />
          <Label3D position={[bDir * 0.55, compY + 0.18, 0]} title="B kawat" sub={bDir > 0 ? 'ke Timur' : 'ke Barat'} color={OKABE.B} small side={bDir > 0 ? 'right' : 'left'} />
        </>
      )}
      <Arrow3D from={[0.36, compY + 0.16, 0.25]} dir={[0, 0, -1]} length={0.4} color="#64748b" radius={0.01} />
      <Label3D position={[0.36, compY + 0.16, -0.22]} title="U" sub="medan Bumi" color="#475569" small />
      <Label3D position={[0.32, compY + 0.02, 0.3]} title={pos === 'atas' ? 'Kompas DI ATAS kawat' : 'Kompas DI BAWAH kawat'} sub={res.toward ? `jarum menyimpang ${Math.abs(res.deg).toFixed(0)}° ke ${res.toward}` : 'tanpa arus: jarum menunjuk utara'} small side="right" color={OKABE.ink} />
      <CurrentArrows from={[0.0, H + 0.08, 0.92]} dir={[0, 0, -1]} len={0.32} side={[0, 0.12, 0]} I={I} />
      {hand && current > 0.01 && <RightHand mode="grip" thumb={[0, 0, -Math.sign(I)]} fingers={[1, 0, 0]} position={[0, H, 0.55]} scale={0.62} labels />}
    </>
  );
};

/* ------------------------------------------------------------ 3. loop --- */

const LOOP_R = 0.5;

const LoopConductor: React.FC<{ I: number }> = ({ I }) => {
  const fieldOn = useFieldOn();
  const hand = useUi((s) => s.rightHand);
  const quality = useUi((s) => s.quality);
  const C: Vec3 = [0, BOARD_Y, BOARD_Z];
  const pts = useMemo(() => loopPoints(C, [1, 0, 0], LOOP_R, 96), []); // eslint-disable-line react-hooks/exhaustive-deps
  const field = useMemo(() => pathField(pts, I, 0.05), [pts, I]);
  const sign = Math.sign(I);
  const lines = useMemo<TracedLine[]>(() => {
    if (!sign) return [];
    const f = pathField(pts, sign * 3, 0.05);
    const box = { min: [-1.2, BOARD_Y - 0.9, BOARD_Z - 0.88] as Vec3, max: [1.2, BOARD_Y + 0.9, BOARD_Z + 0.88] as Vec3 };
    const base = [-0.4, -0.3, -0.18, 0, 0.18, 0.3, 0.4].map((dz) => traceThrough(f, [0, BOARD_Y + 0.02, BOARD_Z + dz], { box, planeY: BOARD_Y + 0.02, step: 0.025, maxSteps: 700 }));
    if (quality !== 'high') return base;
    // the same pattern rotated about the loop axis (vertical plane) for a 3D impression
    const rot = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const c = new THREE.Vector3(...C);
    const vert = base.filter((l) => l.closed).map((l) => ({ closed: l.closed, pts: l.pts.map((p) => p.clone().sub(c).applyMatrix4(rot).add(c)) }));
    return [...base, ...vert];
  }, [sign, pts, quality]); // eslint-disable-line react-hooks/exhaustive-deps
  // tube of the loop with a small gap at the bottom for the leads
  const loopGeom = useMemo(() => {
    const p = Array.from({ length: 97 }, (_, i) => {
      const a = -Math.PI / 2 + 0.12 + (i / 96) * (Math.PI * 2 - 0.24);
      return new THREE.Vector3(0, BOARD_Y + Math.sin(a) * LOOP_R, BOARD_Z + Math.cos(a) * LOOP_R);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 160, 0.024, 10, false);
  }, []);
  const yb = BOARD_Y - LOOP_R;
  // flow path: up from the + lead, around the loop (CCW seen from +X when I > 0), down to the − lead
  const flowPath = useMemo(() => {
    const p: Vec3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = -Math.PI / 2 + 0.12 + (i / 96) * (Math.PI * 2 - 0.24);
      // loopPoints(+X) is CCW seen from +X: position = −Z cos t + Y sin t
      p.push([0, BOARD_Y + Math.sin(a) * LOOP_R, BOARD_Z + Math.cos(a) * LOOP_R]);
    }
    // param a here goes +Z → +Y → −Z: that is from (−Z·cos t) with t=a+π … CW seen from +X → reverse for CCW
    return new PolyPath(p.reverse());
  }, []);
  const a = psuTerminal(I >= 0 ? 0 : 1);
  const b = psuTerminal(I >= 0 ? 1 : 0);
  const leadL: Vec3 = [0, yb + 0.02, BOARD_Z - 0.06];
  const leadR: Vec3 = [0, yb + 0.02, BOARD_Z + 0.06];
  const uSide = sign >= 0 ? 1 : -1;
  return (
    <>
      <BoardStand size={[2.3, 1.7]} />
      <Selectable part="loop">
        <mesh geometry={loopGeom} castShadow>
          <PbrMaterial tex="copper" metalness={1} roughness={0.2} color="#ffd2b8" envMapIntensity={1.3} />
        </mesh>
        {/* two short legs into the terminal block */}
        {[-0.06, 0.06].map((dz) => (
          <mesh key={dz} position={[0, (yb + Y0 + 0.1) / 2 + 0.03, BOARD_Z + dz]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, yb - Y0 - 0.04, 12]} />
            <PbrMaterial tex="copper" metalness={1} roughness={0.2} color="#ffd2b8" />
          </mesh>
        ))}
      </Selectable>
      <TerminalBlock position={[0, Y0, BOARD_Z]} rotY={Math.PI / 2} />
      <Wire points={leadPts(a, [leadL[0], Y0 + 0.12, leadL[2] - 0.1])} color={I >= 0 ? '#c81e1e' : '#1f2937'} radius={0.016} />
      <Wire points={leadPts(b, [leadR[0], Y0 + 0.12, leadR[2] + 0.1])} color={I >= 0 ? '#1f2937' : '#c81e1e'} radius={0.016} />
      <FlowMarkers path={flowPath} speed={I * 0.12} size={0.028} />
      <FineFilings field={field} version={`l${I.toFixed(2)}`} size={[2.2, 1.6]} center={[0, BOARD_Y + 0.001, BOARD_Z]} ref0={0.55} holes={[[-0.05, -LOOP_R - 0.04, 0.05, -LOOP_R + 0.04], [-0.05, LOOP_R - 0.04, 0.05, LOOP_R + 0.04]]} seed={11} />
      {fieldOn && <MergedLines lines={lines} speed={0.3} />}
      {sign !== 0 && (
        <>
          <Label3D position={[uSide * 0.32, BOARD_Y + 0.55, BOARD_Z]} title="U" sub="medan keluar" color={OKABE.N} small side="center" />
          <Label3D position={[-uSide * 0.32, BOARD_Y + 0.55, BOARD_Z]} title="S" sub="medan masuk" color={OKABE.S} small side="center" />
          <Arrow3D from={[-uSide * 0.35, BOARD_Y + 0.05, BOARD_Z]} dir={[uSide, 0, 0]} length={0.7} color={OKABE.B} radius={0.02} />
        </>
      )}
      <CurrentArrows from={[0.06, BOARD_Y + LOOP_R + 0.1, BOARD_Z - 0.2]} dir={[0, 0, 1]} len={0.38} side={[0, 0.1, 0]} I={I} />
      <Label3D position={[0, BOARD_Y + LOOP_R + 0.06, BOARD_Z + 0.35]} title="Kawat melingkar" sub="medan memusat di tengah" small />
      {hand && sign !== 0 && <RightHand mode="grip" gripMeaning="coil" thumb={[sign, 0, 0]} fingers={[0, 0, 1]} position={[0, BOARD_Y, BOARD_Z]} scale={0.95} labels />}
    </>
  );
};

/* ------------------------------------------------------- 4. solenoida --- */

const SOL = { R: 0.27, L: 1.3, turns: 12 };

const SolenoidConductor: React.FC<{ I: number }> = ({ I }) => {
  const fieldOn = useFieldOn();
  const hand = useUi((s) => s.rightHand);
  const quality = useUi((s) => s.quality);
  const C: Vec3 = [0, BOARD_Y, BOARD_Z];
  const helix = useMemo(() => helixPoints(C, [1, 0, 0], SOL.R, SOL.L, SOL.turns, 24), []); // eslint-disable-line react-hooks/exhaustive-deps
  const field = useMemo(() => pathField(helix, I, 0.012), [helix, I]);
  const compassField = useMemo(() => sumFields([field, uniformField([0, 0, -0.06])]), [field]);
  const sign = Math.sign(I);
  const lines = useMemo<TracedLine[]>(() => {
    if (!sign) return [];
    const f = pathField(helix, sign * 3, 0.012);
    const box = { min: [-1.6, BOARD_Y - 1.0, BOARD_Z - 1.05] as Vec3, max: [1.6, BOARD_Y + 1.0, BOARD_Z + 1.05] as Vec3 };
    const base = [-0.2, -0.1, 0, 0.1, 0.2].map((dz) => traceThrough(f, [0, BOARD_Y + 0.02, BOARD_Z + dz], { box, planeY: BOARD_Y + 0.02, step: 0.03, maxSteps: 700 }));
    if (quality !== 'high') return base;
    const rot = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const c = new THREE.Vector3(...C);
    return [...base, ...base.filter((l) => l.closed).map((l) => ({ closed: l.closed, pts: l.pts.map((p) => p.clone().sub(c).applyMatrix4(rot).add(c)) }))];
  }, [sign, helix, quality]); // eslint-disable-line react-hooks/exhaustive-deps
  // the kit Coil winds Y→Z (CCW seen from +X) like helixPoints: current entering at −X flows CCW → U at +X
  const coilPath = useMemo(() => {
    const n = SOL.turns * 28;
    return new PolyPath(Array.from({ length: n + 1 }, (_, i) => {
      const f = i / n;
      const t = f * SOL.turns * Math.PI * 2;
      return [C[0] + (f - 0.5) * SOL.L, C[1] + Math.cos(t) * (SOL.R + 0.022), C[2] + Math.sin(t) * (SOL.R + 0.022)] as Vec3;
    }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const a = psuTerminal(I >= 0 ? 0 : 1);
  const b = psuTerminal(I >= 0 ? 1 : 0);
  const endL: Vec3 = [C[0] - SOL.L / 2, C[1] + SOL.R, C[2]];
  const endR: Vec3 = [C[0] + SOL.L / 2, C[1] + SOL.R, C[2]];
  const uX = sign >= 0 ? 1 : -1;
  return (
    <>
      <BoardStand size={[2.6, 1.7]} />
      <Selectable part="solenoida">
        <Coil position={C} radius={SOL.R} length={SOL.L} visualTurns={SOL.turns} wire={0.022} glow={Math.min(1, Math.abs(I) / 5) * 0.4} />
        {/* clear acrylic former */}
        <mesh position={C} rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
          <cylinderGeometry args={[SOL.R - 0.025, SOL.R - 0.025, SOL.L + 0.12, 40, 1, true]} />
          <meshPhysicalMaterial color="#f1f7fa" roughness={0.12} transparent opacity={0.22} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        {[-1, 1].map((s) => (
          <RoundedBox key={s} args={[0.14, BOARD_Y - SOL.R - Y0 + 0.04, 0.42]} radius={0.02} smoothness={2} position={[s * (SOL.L / 2 + 0.1), Y0 + (BOARD_Y - SOL.R - Y0 + 0.04) / 2, C[2]]} castShadow receiveShadow>
            <PbrMaterial tex="bakelite" roughness={0.45} />
          </RoundedBox>
        ))}
      </Selectable>
      <CopperWire points={[endL, [endL[0] - 0.12, endL[1] + 0.1, endL[2]], [endL[0] - 0.2, Y0 + 0.4, endL[2] - 0.2]]} radius={0.014} enamel />
      <CopperWire points={[endR, [endR[0] + 0.12, endR[1] + 0.1, endR[2]], [endR[0] + 0.2, Y0 + 0.4, endR[2] - 0.2]]} radius={0.014} enamel />
      <Wire points={leadPts(a, [endL[0] - 0.2, Y0 + 0.4, endL[2] - 0.2], 0.05)} color={I >= 0 ? '#c81e1e' : '#1f2937'} radius={0.016} />
      <Wire points={[[endR[0] + 0.2, Y0 + 0.4, endR[2] - 0.2], [endR[0] + 0.3, Y0 + 0.2, endR[2] - 0.5], [0.4, Y0 + 0.02, -0.9], [b[0] + 0.3, Y0 + 0.05, b[2] + 0.1], b]} color={I >= 0 ? '#1f2937' : '#c81e1e'} radius={0.016} />
      <FlowMarkers path={coilPath} speed={I * 0.16} spacing={0.2} size={0.022} />
      <FineFilings field={field} version={`s${I.toFixed(2)}`} size={[2.5, 1.6]} center={[0, BOARD_Y + 0.001, BOARD_Z]} ref0={0.35} holes={[[-SOL.L / 2 - 0.03, -SOL.R - 0.035, SOL.L / 2 + 0.03, -SOL.R + 0.035], [-SOL.L / 2 - 0.03, SOL.R - 0.035, SOL.L / 2 + 0.03, SOL.R + 0.035]]} seed={5} />
      <Selectable part="kompas">
        {[-1, 1].map((s) => (
          <Compass key={s} mini radius={0.12} position={[s * 1.02, BOARD_Y + 0.002, BOARD_Z]} field={compassField} glass={false} />
        ))}
      </Selectable>
      {fieldOn && <MergedLines lines={lines} speed={0.35} />}
      {sign !== 0 && (
        <>
          <Label3D position={[uX * (SOL.L / 2 + 0.08), BOARD_Y + 0.42, BOARD_Z]} title="U" sub="kutub utara" color={OKABE.N} side="center" />
          <Label3D position={[-uX * (SOL.L / 2 + 0.08), BOARD_Y + 0.42, BOARD_Z]} title="S" sub="kutub selatan" color={OKABE.S} side="center" />
        </>
      )}
      <Label3D position={[0.2, BOARD_Y + SOL.R + 0.12, BOARD_Z + 0.2]} title="Solenoida" sub="pola mirip magnet batang" small />
      {hand && sign !== 0 && <RightHand mode="grip" gripMeaning="coil" thumb={[sign, 0, 0]} fingers={[0, 0, 1]} position={[0, BOARD_Y, BOARD_Z]} scale={1.85} labels opacity={0.3} />}
    </>
  );
};
