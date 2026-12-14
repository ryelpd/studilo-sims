import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial } from '../../textures';
import { BENCH_TOP, LabBench, PowerSupply, Readout } from '../../kit/Props';
import { Wire } from '../../kit/Coil';
import { RightHand } from '../../kit/RightHand';
import { Arrow3D } from '../../kit/Arrow3D';
import { OKABE } from '../../kit/colors';
import { canvasTexture, FONT, redraw } from '../../kit/canvasTex';
import { dcMotorTorque, fmt, galvanometerAngle } from '../../../../science/elektro';
import { useUi } from '../../../../store/uiStore';
import { getElektro, pushLive, useElektro } from '../../../../store/elektroStore';
import { BindingPost, FlowMarkers, MergedLines, PolyPath, Selectable, simDt, type TracedLine } from './common';

/* ============================================================================
 * Sub-Lab 2C — "bedah" (exploded / X-ray) of everyday Lorentz-force devices:
 *   motor DC + kipas   rectangular coil between U/S pole pieces, split-ring
 *                      commutator + carbon brushes, fan on the axle
 *   speaker            ring magnet, pole piece, voice coil, paper cone;
 *                      AC signal → cone vibrates (cutaway in X-ray)
 *   galvanometer       moving coil on a soft-iron core, hairspring, needle
 * ========================================================================== */

const Y0 = BENCH_TOP;

/** Ghost / exploded housing (X-ray) */
const Shell: React.FC<{ xray: boolean; explode: [number, number, number]; children: React.ReactNode }> = ({ xray, explode, children }) => {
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
const ghost = <meshPhysicalMaterial color="#dbeafe" roughness={0.1} transparent opacity={0.13} depthWrite={false} side={THREE.DoubleSide} clearcoat={1} />;

/** Annular-sector pole piece (concave face toward the axis), extruded along Z. */
function poleGeom(rIn: number, rOut: number, a0: number, a1: number, depth: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, a0, a1, false);
  s.absarc(0, 0, rIn, a1, a0, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** rectangle coil (several turns) in the XZ plane of its group: sides along Z at x = ±w/2 */
function rectCoilPoints(w: number, l: number, y = 0): THREE.Vector3[] {
  const r = 0.03;
  const pts: THREE.Vector3[] = [];
  const corner = (cx: number, cz: number, a0: number) => {
    for (let i = 0; i <= 4; i++) {
      const a = a0 + (i / 4) * (Math.PI / 2);
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
    }
  };
  corner(w / 2 - r, l / 2 - r, 0);
  corner(-w / 2 + r, l / 2 - r, Math.PI / 2);
  corner(-w / 2 + r, -l / 2 + r, Math.PI);
  corner(w / 2 - r, -l / 2 + r, Math.PI * 1.5);
  pts.push(pts[0].clone());
  return pts;
}

/* =========================================================== MOTOR DC === */

const MC = { y: Y0 + 0.62, w: 0.48, l: 0.56 };

export const MotorLab2C: React.FC = () => {
  const on = useElektro((s) => s.motorOn);
  const V = useElektro((s) => s.motorVolt);
  const dir = useElektro((s) => s.motorDir);
  const xray = useUi((s) => s.xray);
  const fieldOn = useUi((s) => s.fieldLines);
  const hand = useUi((s) => s.rightHand);
  const rotor = useRef<THREE.Group>(null);
  const fR = useRef<THREE.Group>(null);
  const fL = useRef<THREE.Group>(null);
  const st = useRef({ th: 0.4, w: 0, rpmF: 0 });
  const flow = useRef(0);

  const coilGeom = useMemo(() => {
    const turns: THREE.BufferGeometry[] = [];
    const pts = rectCoilPoints(MC.w, MC.l);
    const out = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1), 160, 0.026, 10, true);
    turns.push(out);
    return out;
  }, []);
  const coilPath = useMemo(() => new PolyPath(rectCoilPoints(MC.w, MC.l, 0.0).map((p) => p.clone().multiplyScalar(1.0)).map((p) => new THREE.Vector3(p.x, p.y + 0.0, p.z))), []);
  const poles = useMemo(() => ({ n: poleGeom(0.38, 0.52, Math.PI - 0.7, Math.PI + 0.7, 0.62), s: poleGeom(0.38, 0.52, -0.7, 0.7, 0.62) }), []);

  useFrame((_, dtRaw) => {
    const dt = simDt(dtRaw);
    const S = getElektro();
    const s = st.current;
    const volts = S.motorOn ? S.motorVolt : 0;
    const n = Math.max(1, Math.ceil(dt / 0.004));
    for (let i = 0; i < n; i++) {
      const tau = dcMotorTorque(s.th, 13 * volts) * S.motorDir;
      s.w += (tau - 2 * s.w) * (dt / n);
      if (!volts && Math.abs(s.w) < 0.05) s.w = 0;
      s.th += s.w * (dt / n);
    }
    if (rotor.current) rotor.current.rotation.z = s.th;
    // current direction in the rotor frame flips every half turn (commutator)
    const c = Math.cos(s.th);
    flow.current = volts ? Math.sign(c || 1) * S.motorDir * 0.25 : 0;
    // force arrows on the two active sides (world: right side up, left side down for dir = +1)
    const show = volts > 0;
    const x = MC.w / 2;
    const px = Math.cos(s.th) * x;
    const py = Math.sin(s.th) * x;
    if (fR.current) {
      fR.current.visible = show;
      fR.current.position.set(Math.abs(px), MC.y + Math.sign(px || 1) * py, 0.36);
      fR.current.rotation.z = S.motorDir > 0 ? 0 : Math.PI;
    }
    if (fL.current) {
      fL.current.visible = show;
      fL.current.position.set(-Math.abs(px), MC.y - Math.sign(px || 1) * py, 0.36);
      fL.current.rotation.z = S.motorDir > 0 ? Math.PI : 0;
    }
    s.rpmF += ((Math.abs(s.w) * 60) / (2 * Math.PI) - s.rpmF) * Math.min(1, dtRaw * 3);
    pushLive({ motorRpm: s.rpmF, motorCurrentSign: Math.sign(c) });
  });

  const bLines = useMemo<TracedLine[]>(() => {
    const out: TracedLine[] = [];
    for (const y of [-0.22, -0.08, 0.08, 0.22])
      for (const z of [-0.18, 0.16]) out.push({ closed: false, pts: [new THREE.Vector3(-0.4, MC.y + y, z), new THREE.Vector3(0, MC.y + y, z), new THREE.Vector3(0.4, MC.y + y, z)] });
    return out;
  }, []);

  const fanBlades = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0.05, -0.03);
    s.bezierCurveTo(0.2, -0.1, 0.42, -0.08, 0.46, 0.02);
    s.bezierCurveTo(0.42, 0.11, 0.2, 0.1, 0.05, 0.03);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 2 });
    return g;
  }, []);

  return (
    <>
      <SceneCamera target={[0, MC.y - 0.1, 0.05]} dir={[0.42, 0.95, 0.85]} fit={[2.9, 1.9]} minDistance={1.2} maxDistance={10} />
      <LabBench width={5} depth={3} />
      <RoundedBox args={[1.7, 0.06, 1.5]} radius={0.015} smoothness={2} position={[0, Y0 + 0.03, 0]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" repeat={[1.4, 1.2]} roughness={0.55} />
      </RoundedBox>
      <Selectable part="motor">
        {/* pole pieces: U (left, red) and S (right, blue) on a steel yoke */}
        <mesh geometry={poles.n} position={[0, MC.y, 0]} castShadow>
          <PbrMaterial tex="magnet_red" metalness={0.55} roughness={0.32} clearcoat={1} />
        </mesh>
        <mesh geometry={poles.s} position={[0, MC.y, 0]} castShadow>
          <PbrMaterial tex="magnet_blue" metalness={0.55} roughness={0.32} clearcoat={1} />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.52, (MC.y + Y0) / 2 - 0.02, 0]} castShadow>
            <boxGeometry args={[0.1, MC.y - Y0 - 0.3, 0.5]} />
            <PbrMaterial tex="steel" metalness={0.85} roughness={0.4} />
          </mesh>
        ))}
        {/* bearing posts */}
        {[-0.48, 0.62].map((z) => (
          <group key={z} position={[0, Y0, z]}>
            <mesh position={[0, (MC.y - Y0) / 2, 0]} castShadow>
              <boxGeometry args={[0.08, MC.y - Y0, 0.05]} />
              <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
            </mesh>
          </group>
        ))}
        {/* rotor: axle + coil + commutator + fan */}
        <group ref={rotor} position={[0, MC.y, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 1.55, 14]} />
            <PbrMaterial tex="steel" metalness={1} roughness={0.25} />
          </mesh>
          <mesh geometry={coilGeom} rotation={[0, 0, 0]} castShadow>
            <PbrMaterial tex="copper_coil" repeat={[8, 1]} metalness={0.9} roughness={0.28} clearcoat={0.9} />
          </mesh>
          {/* coil frame spokes */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.012, 0.012, MC.w, 8]} />
            <PbrMaterial tex="bakelite" roughness={0.5} />
          </mesh>
          <FlowMarkers path={coilPath} speed={0} speedRef={flow} spacing={0.09} size={0.018} />
          {/* split-ring commutator */}
          <group position={[0, 0, 0.5]}>
            <Selectable part="komutator">
              {[0, Math.PI].map((a) => (
                <mesh key={a} rotation={[Math.PI / 2, a, 0]}>
                  <cylinderGeometry args={[0.065, 0.065, 0.12, 24, 1, false, 0.12, Math.PI - 0.24]} />
                  <PbrMaterial tex="copper" metalness={1} roughness={0.22} color="#ffcfb0" side={THREE.DoubleSide} />
                </mesh>
              ))}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.055, 0.055, 0.118, 20]} />
                <PbrMaterial tex="bakelite" roughness={0.5} />
              </mesh>
            </Selectable>
          </group>
          {/* fan (kipas) on the back end */}
          <group position={[0, 0, -0.7]}>
            {[0, 1, 2, 3].map((k) => (
              <mesh key={k} geometry={fanBlades} rotation={[0.25, 0, (k * Math.PI) / 2]} castShadow>
                <meshPhysicalMaterial color="#38bdf8" roughness={0.25} clearcoat={0.8} transparent opacity={0.85} />
              </mesh>
            ))}
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.06, 0.06, 0.06, 20]} />
              <meshPhysicalMaterial color="#0f172a" roughness={0.35} clearcoat={0.6} />
            </mesh>
          </group>
        </group>
        {/* carbon brushes on springs */}
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.11, MC.y, 0.5]}>
            <mesh castShadow>
              <boxGeometry args={[0.09, 0.04, 0.05]} />
              <PbrMaterial tex="bakelite" roughness={0.75} color="#4b5563" />
            </mesh>
            <mesh position={[sx * 0.1, 0, 0]}>
              <boxGeometry args={[0.11, 0.06, 0.07]} />
              <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
            </mesh>
          </group>
        ))}
        <Shell xray={xray} explode={[0, 0.75, 0]}>
          <mesh position={[0, MC.y, 0.02]} rotation={[Math.PI / 2, 0, 0]} castShadow={!xray}>
            <cylinderGeometry args={[0.64, 0.64, 0.74, 48, 1, true]} />
            {xray ? ghost : <PbrMaterial tex="steel" metalness={0.8} roughness={0.4} side={THREE.DoubleSide} />}
          </mesh>
        </Shell>
      </Selectable>
      {/* supply */}
      <Selectable part="psu">
        <PowerSupply position={[-1.65, Y0, 0.25]} rotation={[0, 0.7, 0]} volts={on ? V : 0} amps={on ? V * 0.15 : 0} />
      </Selectable>
      <Wire points={[[-1.25, Y0 + 0.18, 0.55], [-0.8, Y0 + 0.06, 0.8], [-0.35, MC.y - 0.2, 0.55], [-0.26, MC.y, 0.5]]} color={dir > 0 ? '#c81e1e' : '#1f2937'} radius={0.013} />
      <Wire points={[[-1.1, Y0 + 0.18, 0.42], [-0.3, Y0 + 0.06, 0.95], [0.35, MC.y - 0.2, 0.55], [0.26, MC.y, 0.5]]} color={dir > 0 ? '#1f2937' : '#c81e1e'} radius={0.013} />
      {fieldOn && <MergedLines lines={bLines} radius={0.008} speed={0.25} opacity={0.75} />}
      <group ref={fR}>
        <Arrow3D from={[0, 0, 0]} dir={[0, 1, 0]} length={0.32} color={OKABE.F} radius={0.02} />
      </group>
      <group ref={fL}>
        <Arrow3D from={[0, 0, 0]} dir={[0, 1, 0]} length={0.32} color={OKABE.F} radius={0.02} />
      </group>
      <Label3D position={[-0.55, MC.y + 0.3, 0.3]} title="U" sub="kutub magnet" color={OKABE.N} small side="left" />
      <Label3D position={[0.55, MC.y + 0.3, 0.3]} title="S" sub="kutub magnet" color={OKABE.S} small />
      <Label3D position={[0.2, MC.y - 0.12, 0.62]} title="Komutator + sikat" sub="membalik arus tiap ½ putaran" small />
      <Label3D position={[0.5, MC.y + 0.1, -0.72]} title="Kipas" sub="ikut berputar" small />
      <Label3D position={[0.05, MC.y + 0.32, 0.3]} title="Kumparan" small side="center" />
      {hand && on && V > 0 && <RightHand mode="flat" thumb={[0, 0, dir]} fingers={[1, 0, 0]} position={[1.05, MC.y + 0.12, 0.3]} scale={0.5} labels />}
    </>
  );
};

/* ============================================================ SPEAKER === */

function lathe(points: Array<[number, number]>, xray: boolean, seg = 64) {
  return new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
    xray ? Math.PI * 0.85 : 0,
    xray ? Math.PI * 1.3 : Math.PI * 2,
  );
}

export const SpeakerLab: React.FC = () => {
  const on = useElektro((s) => s.speakerOn);
  const xray = useUi((s) => s.xray);
  const fieldOn = useUi((s) => s.fieldLines);
  const cone = useRef<THREE.Group>(null);
  const fArrow = useRef<THREE.Group>(null);
  const t = useRef(0);
  const flow = useRef(0);
  const scope = useMemo(() => canvasTexture(512, 256, () => {}), []);
  const lastDraw = useRef(0);

  const g = useMemo(
    () => ({
      back: lathe([[0, -0.36], [0.42, -0.36], [0.42, -0.31], [0.11, -0.31], [0.11, -0.04], [0, -0.04]], xray),
      magnet: lathe([[0.2, -0.31], [0.42, -0.31], [0.42, -0.13], [0.2, -0.13], [0.2, -0.31]], xray),
      top: lathe([[0.15, -0.13], [0.42, -0.13], [0.42, -0.075], [0.15, -0.075], [0.15, -0.13]], xray),
      coil: lathe([[0.125, -0.14], [0.138, -0.14], [0.138, -0.03], [0.125, -0.03], [0.125, -0.14]], xray, 48),
      former: lathe([[0.128, -0.03], [0.134, -0.03], [0.134, 0.02], [0.128, 0.02]], xray, 48),
      spider: lathe(Array.from({ length: 12 }, (_, i) => [0.135 + i * 0.013, 0.01 + Math.sin(i * 1.6) * 0.008] as [number, number]), xray),
      cone: lathe(Array.from({ length: 14 }, (_, i) => { const u = i / 13; return [0.134 + 0.43 * u, 0.02 + 0.34 * Math.pow(u, 1.25)] as [number, number]; }), xray, 72),
      surround: lathe(Array.from({ length: 10 }, (_, i) => { const a = (i / 9) * Math.PI; return [0.6 + Math.cos(Math.PI - a) * 0.035, 0.36 + Math.sin(a) * 0.035] as [number, number]; }), xray),
      cap: lathe(Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * (Math.PI / 2); return [Math.cos(a) * 0.135, 0.02 + Math.sin(a) * 0.06] as [number, number]; }), xray, 48),
      frame: lathe([[0.42, -0.07], [0.46, -0.07], [0.68, 0.36], [0.68, 0.39], [0.64, 0.39], [0.42, -0.05]], xray),
    }),
    [xray],
  );
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g]);

  const ringPath = useMemo(() => new PolyPath(Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [Math.cos(a) * 0.145, -0.085, -Math.sin(a) * 0.145] as [number, number, number]; })), []);

  useFrame((_, dtRaw) => {
    const S = getElektro();
    const dt = simDt(dtRaw);
    t.current += dt;
    const i = S.speakerOn ? Math.sin(2 * Math.PI * S.speakerFreq * t.current) * S.speakerVol : 0;
    if (cone.current) cone.current.position.y = i * 0.05;
    flow.current = i * 0.35;
    if (fArrow.current) {
      fArrow.current.visible = Math.abs(i) > 0.05;
      fArrow.current.scale.set(1, Math.max(0.05, Math.abs(i)), 1);
      fArrow.current.rotation.x = i >= 0 ? 0 : Math.PI;
    }
    const now = performance.now();
    if (now - lastDraw.current > 60) {
      lastDraw.current = now;
      redraw(scope, (ctx, w, h) => {
        ctx.fillStyle = '#0b1a14';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(110,231,183,0.18)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= w; x += w / 8) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
        ctx.strokeStyle = '#6ee7b7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        const span = 2 / Math.max(0.5, S.speakerFreq); // seconds shown
        for (let k = 0; k <= 200; k++) {
          const tt = t.current - span + (k / 200) * span;
          const v = S.speakerOn ? Math.sin(2 * Math.PI * S.speakerFreq * tt) * S.speakerVol : 0;
          const x = (k / 200) * w;
          const y = h / 2 - v * h * 0.4;
          if (k) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = '#6ee7b7';
        ctx.font = `700 ${h * 0.12}px ${FONT}`;
        ctx.fillText('ARUS SINYAL AC', 12, h * 0.16);
      });
    }
  });

  const radial = useMemo<TracedLine[]>(() => {
    const out: TracedLine[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      if (xray && a > Math.PI * 0.75 - 1e-3 && a < Math.PI * 2.25 - Math.PI * 1.5) continue;
      out.push({ closed: false, pts: [0.112, 0.13, 0.148].map((r) => new THREE.Vector3(Math.cos(a) * r, -0.1, -Math.sin(a) * r)) });
    }
    return out;
  }, [xray]);

  const steel = <PbrMaterial tex="steel" metalness={0.9} roughness={0.38} side={THREE.DoubleSide} />;
  return (
    <>
      <SceneCamera target={[-0.25, Y0 + 0.5, 0.05]} dir={[0.8, 0.38, 1]} fit={[3.0, 1.55]} minDistance={1.2} maxDistance={10} />
      <LabBench width={5} depth={3} />
      {/* stand */}
      <RoundedBox args={[0.9, 0.06, 0.7]} radius={0.015} smoothness={2} position={[0, Y0 + 0.03, -0.1]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" repeat={[0.8, 0.6]} roughness={0.55} />
      </RoundedBox>
      <mesh position={[0, Y0 + 0.2, -0.35]} castShadow>
        <boxGeometry args={[0.12, 0.3, 0.12]} />
        <PbrMaterial tex="steel" metalness={0.8} roughness={0.4} />
      </mesh>
      {/* speaker: axis along +Z (cone faces the viewer) */}
      <group rotation={[0, -0.55, 0]}>
      <group position={[0, Y0 + 0.62, 0]} rotation={[Math.PI / 2, 0, 0]} scale={0.72}>
        <Selectable part="speaker">
          <mesh geometry={g.back} castShadow>
            {steel}
          </mesh>
          <mesh geometry={g.magnet} castShadow>
            <PbrMaterial tex="bakelite" roughness={0.55} metalness={0.2} color="#6b7280" side={THREE.DoubleSide} />
          </mesh>
          <mesh geometry={g.top} castShadow>
            {steel}
          </mesh>
          <mesh geometry={g.frame} castShadow>
            <PbrMaterial tex="steel" metalness={0.8} roughness={0.42} color="#94a3b8" side={THREE.DoubleSide} />
          </mesh>
          <group ref={cone}>
            <mesh geometry={g.coil}>
              <PbrMaterial tex="copper_coil" repeat={[6, 1]} metalness={0.9} roughness={0.28} side={THREE.DoubleSide} emissive="#ff7a1a" emissiveIntensity={on ? 0.25 : 0} />
            </mesh>
            <mesh geometry={g.former}>
              <meshStandardMaterial color="#f5deb3" roughness={0.8} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={g.spider}>
              <meshStandardMaterial color="#e7d3a8" roughness={0.9} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={g.cone} castShadow>
              <PbrMaterial tex="elektro_cone_paper" repeat={[3, 1]} roughness={0.9} side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={g.cap}>
              <PbrMaterial tex="elektro_cone_paper" roughness={0.8} color="#cbd5e1" side={THREE.DoubleSide} />
            </mesh>
            <mesh geometry={g.surround}>
              <PbrMaterial tex="rubber" roughness={0.85} side={THREE.DoubleSide} />
            </mesh>
            <FlowMarkers path={ringPath} speed={0} speedRef={flow} spacing={0.08} size={0.014} />
            <group ref={fArrow} position={[0.15, -0.05, 0]}>
              <Arrow3D from={[0, 0, 0]} dir={[0, 1, 0]} length={0.32} color={OKABE.F} radius={0.016} />
            </group>
          </group>
          {fieldOn && <MergedLines lines={radial} radius={0.006} speed={0.08} />}
        </Selectable>
      </group>
      {/* signal generator with a scope trace */}
      <group position={[-1.25, Y0, 0.2]} rotation={[0, 0.5, 0]}>
        <RoundedBox args={[0.8, 0.46, 0.5]} radius={0.03} smoothness={3} position={[0, 0.23, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial color="#e2e8f0" roughness={0.45} clearcoat={0.4} />
        </RoundedBox>
        <mesh position={[-0.08, 0.25, 0.252]}>
          <planeGeometry args={[0.52, 0.28]} />
          <meshBasicMaterial map={scope} toneMapped={false} />
        </mesh>
        {[0.27, 0.27].map((x, i) => (
          <mesh key={i} position={[x, 0.32 - i * 0.14, 0.26]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.04, 0.045, 0.04, 20]} />
            <meshStandardMaterial color="#111827" roughness={0.4} />
          </mesh>
        ))}
      </group>
      <Wire points={[[-0.92, Y0 + 0.2, 0.42], [-0.6, Y0 + 0.05, 0.4], [-0.3, Y0 + 0.5, 0.05], [-0.1, Y0 + 0.62, -0.24]]} color="#c81e1e" radius={0.01} />
      <Wire points={[[-0.9, Y0 + 0.12, 0.36], [-0.5, Y0 + 0.04, 0.2], [-0.2, Y0 + 0.4, -0.1], [-0.06, Y0 + 0.58, -0.24]]} color="#1f2937" radius={0.01} />
      <Label3D position={[0.32, Y0 + 0.92, 0.2]} title="Membran (kerucut)" sub="bergetar → bunyi" small />
      <Label3D position={[0.26, Y0 + 0.5, -0.17]} title="Magnet permanen" small />
      <Label3D position={[0.1, Y0 + 0.68, -0.03]} title="Kumparan suara" sub="arus AC bolak-balik" color="#b45309" small />
      </group>
      <Label3D position={[-1.25, Y0 + 0.62, 0.2]} title="Sumber sinyal audio" small side="center" />
    </>
  );
};

/* ======================================================= GALVANOMETER === */

let galvoScale: THREE.CanvasTexture | null = null;
function scaleTexture() {
  if (galvoScale) return galvoScale;
  galvoScale = canvasTexture(1024, 512, (ctx, w, h) => {
    ctx.fillStyle = '#fbfaf6';
    ctx.fillRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h * 1.02;
    const R = h * 0.86;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, cy, R, -Math.PI / 2 - 0.8, -Math.PI / 2 + 0.8);
    ctx.stroke();
    ctx.font = `700 ${h * 0.08}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = -10; i <= 10; i++) {
      const a = -Math.PI / 2 + (i / 10) * 0.785;
      const major = i % 5 === 0;
      ctx.lineWidth = major ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (R - (major ? h * 0.09 : h * 0.05)), cy + Math.sin(a) * (R - (major ? h * 0.09 : h * 0.05)));
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
      if (major) {
        ctx.fillStyle = i === 0 ? '#b91c1c' : '#0f172a';
        ctx.fillText(String(i / 10), cx + Math.cos(a) * (R - h * 0.17), cy + Math.sin(a) * (R - h * 0.17));
      }
    }
    ctx.fillStyle = '#475569';
    ctx.font = `700 ${h * 0.07}px ${FONT}`;
    ctx.fillText('mA', cx, h * 0.55);
  });
  return galvoScale;
}

export const GalvanoLab: React.FC = () => {
  const I = useElektro((s) => s.galvoCurrent);
  const xray = useUi((s) => s.xray);
  const fieldOn = useUi((s) => s.fieldLines);
  const hand = useUi((s) => s.rightHand);
  const rot = useRef<THREE.Group>(null);
  const spring = useRef<THREE.Mesh>(null);
  const st = useRef({ a: 0, w: 0 });
  const CY = Y0 + 0.5;
  const poles = useMemo(() => ({ n: poleGeom(0.2, 0.32, Math.PI - 0.8, Math.PI + 0.8, 0.3), s: poleGeom(0.2, 0.32, -0.8, 0.8, 0.3) }), []);
  const coil = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rectCoilPoints(0.34, 0.26), true, 'catmullrom', 0.1), 120, 0.018, 8, true), []);
  const hair = useMemo(() => {
    const pts = Array.from({ length: 120 }, (_, i) => {
      const a = (i / 119) * Math.PI * 7;
      const r = 0.012 + (i / 119) * 0.055;
      return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.0025, 5, false);
  }, []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30);
    const s = st.current;
    const target = (galvanometerAngle(getElektro().galvoCurrent, 1, 45) * Math.PI) / 180;
    s.w += ((target - s.a) * 60 - s.w * 6) * dt;
    s.a += s.w * dt;
    // positive current → needle to the right (clockwise seen from the front)
    if (rot.current) rot.current.rotation.z = -s.a;
    if (spring.current) spring.current.rotation.z = -s.a * 0.6;
  });
  const bLines = useMemo<TracedLine[]>(() => [-0.1, 0, 0.1].map((y) => ({ closed: false, pts: [new THREE.Vector3(-0.2, CY + y, 0.17), new THREE.Vector3(0, CY + y, 0.17), new THREE.Vector3(0.2, CY + y, 0.17)] })), [CY]);
  const showF = Math.abs(I) > 0.02;
  return (
    <>
      <SceneCamera target={[0, Y0 + 0.64, 0.1]} dir={[0.3, 0.28, 1]} fit={[2.7, 1.8]} minDistance={1} maxDistance={8} />
      <LabBench width={4.6} depth={3} />
      <RoundedBox args={[1.1, 0.06, 0.7]} radius={0.015} smoothness={2} position={[0, Y0 + 0.03, 0]} castShadow receiveShadow>
        <PbrMaterial tex="bakelite" roughness={0.5} />
      </RoundedBox>
      <Selectable part="galvano">
        {/* horseshoe yoke + curved pole pieces */}
        <mesh position={[0, Y0 + 0.13, 0]} castShadow>
          <boxGeometry args={[0.74, 0.1, 0.3]} />
          <PbrMaterial tex="steel" metalness={0.85} roughness={0.4} />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.33, Y0 + 0.31, 0]} castShadow>
            <boxGeometry args={[0.08, 0.34, 0.3]} />
            <PbrMaterial tex={sx < 0 ? 'magnet_red' : 'magnet_blue'} metalness={0.55} roughness={0.32} clearcoat={1} />
          </mesh>
        ))}
        <mesh geometry={poles.n} position={[0, CY, 0]} castShadow>
          <PbrMaterial tex="magnet_red" metalness={0.55} roughness={0.32} clearcoat={1} />
        </mesh>
        <mesh geometry={poles.s} position={[0, CY, 0]} castShadow>
          <PbrMaterial tex="magnet_blue" metalness={0.55} roughness={0.32} clearcoat={1} />
        </mesh>
        {/* soft-iron core */}
        <mesh position={[0, CY, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.12, 0.24, 32]} />
          <PbrMaterial tex="soft_iron" metalness={1} roughness={0.32} />
        </mesh>
        {/* moving coil + needle */}
        <group ref={rot} position={[0, CY, 0]}>
          <mesh geometry={coil} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <PbrMaterial tex="copper_coil" repeat={[8, 1]} metalness={0.9} roughness={0.28} clearcoat={0.9} emissive="#ff7a1a" emissiveIntensity={Math.abs(I) * 0.3} />
          </mesh>
          <mesh position={[0, 0.42, 0.19]}>
            <boxGeometry args={[0.008, 0.62, 0.006]} />
            <meshStandardMaterial color="#111827" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.72, 0.19]}>
            <coneGeometry args={[0.012, 0.05, 8]} />
            <meshStandardMaterial color="#b91c1c" roughness={0.4} />
          </mesh>
          {showF && (
            <>
              <Arrow3D from={[0.19, 0, 0.18]} dir={[0, I > 0 ? -1 : 1, 0]} length={0.08 + Math.abs(I) * 0.18} color={OKABE.F} radius={0.012} />
              <Arrow3D from={[-0.19, 0, 0.18]} dir={[0, I > 0 ? 1 : -1, 0]} length={0.08 + Math.abs(I) * 0.18} color={OKABE.F} radius={0.012} />
            </>
          )}
        </group>
        {/* hairspring */}
        <mesh ref={spring} geometry={hair} position={[0, CY, 0.2]}>
          <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
        </mesh>
        {/* scale plate */}
        <mesh position={[0, CY + 0.66, 0.15]}>
          <planeGeometry args={[0.9, 0.45]} />
          <meshStandardMaterial map={scaleTexture()} roughness={0.7} />
        </mesh>
        {[-0.42, 0.42].map((x) => (
          <mesh key={x} position={[x, (CY + 0.66 + Y0) / 2, 0.14]} castShadow>
            <cylinderGeometry args={[0.012, 0.012, CY + 0.66 - Y0, 10]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
          </mesh>
        ))}
        <Shell xray={xray} explode={[0, 0.85, 0.2]}>
          <RoundedBox args={[1.04, 1.12, 0.5]} radius={0.04} smoothness={3} position={[0, Y0 + 0.6, 0.02]} castShadow={!xray}>
            {xray ? ghost : <meshPhysicalMaterial color="#e0f2fe" roughness={0.05} clearcoat={1} transparent opacity={0.2} depthWrite={false} />}
          </RoundedBox>
        </Shell>
        <BindingPost position={[-0.4, Y0 + 0.06, 0.26]} color="red" />
        <BindingPost position={[0.4, Y0 + 0.06, 0.26]} color="black" />
      </Selectable>
      <Readout position={[-1.1, Y0 + 0.3, 0.3]} rotation={[0, 0.4, 0]} text={fmt(I, 2)} unit="mA" w={0.5} h={0.17} color="#fdba74" />
      <RoundedBox args={[0.6, 0.4, 0.3]} radius={0.03} smoothness={3} position={[-1.15, Y0 + 0.2, 0.18]} rotation={[0, 0.4, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#e2e8f0" roughness={0.45} clearcoat={0.4} />
      </RoundedBox>
      <Wire points={[[-0.88, Y0 + 0.2, 0.3], [-0.6, Y0 + 0.04, 0.45], [-0.4, Y0 + 0.12, 0.26]]} color="#c81e1e" radius={0.01} />
      <Wire points={[[-0.92, Y0 + 0.12, 0.38], [-0.3, Y0 + 0.03, 0.6], [0.4, Y0 + 0.12, 0.26]]} color="#1f2937" radius={0.01} />
      {fieldOn && <MergedLines lines={bLines} radius={0.006} speed={0.2} />}
      <Label3D position={[-0.5, CY + 0.05, 0.2]} title="U" color={OKABE.N} small side="left" />
      <Label3D position={[0.5, CY + 0.05, 0.2]} title="S" color={OKABE.S} small />
      <Label3D position={[0.28, CY - 0.2, 0.25]} title="Kumparan putar" sub="pada inti besi lunak" small />
      <Label3D position={[0.07, CY - 0.02, 0.24]} title="Pegas spiral" small />
      <Label3D position={[-1.15, Y0 + 0.5, 0.2]} title="Sumber arus" small side="center" />
      {hand && showF && <RightHand mode="flat" thumb={[0, 0, I > 0 ? -1 : 1]} fingers={[1, 0, 0]} position={[0.75, CY, 0.25]} scale={0.42} labels />}
    </>
  );
};
