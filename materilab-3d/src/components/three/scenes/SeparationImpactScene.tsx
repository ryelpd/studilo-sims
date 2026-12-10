import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import {
  AlnicoBarMagnet,
  BorosilicateBeaker,
  BunsenBurner,
  ErlenmeyerFlask,
  EvaporatingDish,
  Glass,
  GLASS_RENDER_ORDER,
  GlassTube,
  GranularPile,
  Hose,
  LIQUID_RENDER_ORDER,
  LiquidMaterial,
  liquidLathe,
  MagneticFilings,
  MagnetPull,
  MicroLensBubble,
  NeckClamp,
  Puffs,
  RetortStand,
  RingClamp,
  RoundBottomFlask,
  SteelMaterial,
  thickLathe,
  Thermometer,
  TripodGauze,
} from '../labGlassware';
import { getFilterPaperMaps, getGranularMaps } from '../pbr/textures';
import { useMateri } from '../../../store/MateriContext';
import { CityAirDiorama } from './cityDiorama';
import { evaluateImpactMetrics, evaluateSeparation, IMPACT_CASES, SEPARATION_CASES } from '../../../chemistry/chemistryEngine';

const T = TABLE_TOP_Y;
type V3 = [number, number, number];

const Drip: React.FC<{ from: V3; to: number; active: boolean; color: string; rate?: number }> = ({ from, to, active, color, rate = 1.8 }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    m.visible = active;
    if (!active) return;
    const p = (clock.getElapsedTime() * rate) % 1;
    const e = p * p;
    m.position.set(from[0], from[1] - (from[1] - to) * e, from[2]);
    m.scale.set(1, 1 + e * 0.6, 1);
  });
  return (
    <mesh ref={ref} position={from} visible={false} renderOrder={LIQUID_RENDER_ORDER}>
      <sphereGeometry args={[0.035, 12, 10]} />
      <LiquidMaterial color={color} opacity={0.75} />
    </mesh>
  );
};

/* ============================================================================
 * 4A-1 FILTRATION
 * ========================================================================== */

const FUNNEL_OUTER: [number, number][] = [
  [0.05, -0.75],
  [0.055, -0.05],
  [0.09, 0.02],
  [0.66, 0.72],
  [0.69, 0.77],
];
const FUNNEL_INNER: [number, number][] = [
  [0.05, 0.05],
  [0.72, 0.62],
];

const FiltrationApparatus: React.FC = () => {
  const { sepCase, sepProgress, sepRunning, microView } = useMateri();
  const cSpec = SEPARATION_CASES[sepCase];
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'filtrasi'), [sepCase]);
  const paper = useMemo(() => getFilterPaperMaps(), []);
  const funnel = useMemo(() => thickLathe(FUNNEL_OUTER, 0.025, 48, null, false), []);
  useEffect(() => () => funnel.dispose(), [funnel]);

  const FUNNEL_Y = T + 2.45;
  const flowing = sepRunning || (sepProgress > 0.02 && sepProgress < 0.98);
  const filtrateColor = evalSep.effective ? '#e2f3fb' : cSpec.liquidHex;
  const filtrateFill = Math.min(0.62, 0.04 + sepProgress * 0.55);
  // Muddy water still standing in the paper cone
  const standing = 0.58 - sepProgress * 0.45;
  const standingGeo = useMemo(() => (standing > 0.1 ? liquidLathe(FUNNEL_INNER, 0.12, standing) : null), [standing]);
  useEffect(() => () => standingGeo?.dispose(), [standingGeo]);
  const residueH = evalSep.effective ? 0.05 + sepProgress * 0.12 : 0;

  return (
    <group>
      <RetortStand x={-1.35} z={-0.45} height={3.6} baseOffsetX={-0.25} baseZ={0.25} />
      <RingClamp rod={[-1.35, -0.45]} y={FUNNEL_Y + 0.35} centre={[0, 0]} radius={0.38} />

      <group position={[0, FUNNEL_Y, 0]}>
        {/* Folded filter paper cone */}
        <mesh position={[0, 0.42, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.6, 0.62, 8, 1, true]} />
          <meshStandardMaterial map={paper.map} normalMap={paper.normalMap} roughness={0.95} side={THREE.DoubleSide} />
        </mesh>
        {residueH > 0.02 && (
          <mesh position={[0, 0.14 + residueH / 2, 0]}>
            <coneGeometry args={[0.1 + residueH * 0.9, residueH, 20]} />
            <meshStandardMaterial color={cSpec.solidHex} roughness={0.95} />
          </mesh>
        )}
        {standingGeo && (
          <mesh geometry={standingGeo} renderOrder={LIQUID_RENDER_ORDER}>
            <LiquidMaterial color={cSpec.liquidHex} opacity={0.82} roughness={0.15} />
          </mesh>
        )}
        <mesh geometry={funnel} renderOrder={GLASS_RENDER_ORDER}>
          <Glass />
        </mesh>
      </group>

      <Drip from={[0, FUNNEL_Y - 0.78, 0]} to={T + 0.1 + filtrateFill * 1.25} active={flowing} color={filtrateColor} />
      <ErlenmeyerFlask position={[0, T, 0]} fillFraction={filtrateFill} liquidColor={filtrateColor} liquidOpacity={evalSep.effective ? 0.35 : 0.75} />

      {/* Beaker with the remaining mixture */}
      <BorosilicateBeaker
        position={[1.75, T, 0.9]}
        radius={0.55}
        height={1.2}
        maxMl={250}
        fillFraction={Math.max(0.05, 0.6 - sepProgress * 0.55)}
        liquidColor={cSpec.liquidHex}
        liquidOpacity={0.82}
        sedimentLevel={sepCase === 'air_berpasir' ? 0.3 : 0}
        sedimentColor={cSpec.solidHex}
      />

      <LabLabel
        position={[0, T + 3.95, 0]}
        text={evalSep.effective ? 'Filtrasi Efektif: Residu Tertahan' : 'Filtrasi Gagal: Partikel Lolos Pori!'}
        color={evalSep.effective ? '#059669' : '#dc2626'}
        fontSize={0.23}
      />
      <LabLabel position={[0.95, T + 2.6, 0]} text="residu" color="#92400e" fontSize={0.17} />
      <LabLabel position={[0.85, T + 0.55, 0]} text="filtrat" color="#0369a1" fontSize={0.17} />

      {microView && (
        <MicroLensBubble position={[3.1, T + 2.55, -0.6]} radius={0.95} title="Pori Kertas Saring (Mikro)">
          {[-0.45, 0, 0.45].map((yPos) => (
            <mesh key={yPos} position={[0, yPos, 0]}>
              <boxGeometry args={[1.55, 0.07, 0.07]} />
              <meshStandardMaterial color="#efe9da" roughness={0.9} />
            </mesh>
          ))}
          {evalSep.effective
            ? [
                [-0.38, 0.58],
                [0.05, 0.6],
                [0.4, 0.56],
                [-0.18, 0.24],
                [0.24, 0.22],
              ].map(([gx, gy], idx) => (
                <mesh key={idx} position={[gx, gy, 0.06]}>
                  <dodecahedronGeometry args={[0.13, 0]} />
                  <meshStandardMaterial color={cSpec.solidHex} roughness={0.85} />
                </mesh>
              ))
            : [
                [-0.35, 0.4],
                [0.2, 0.3],
                [-0.2, -0.15],
                [0.35, -0.22],
                [0, -0.58],
                [-0.4, -0.62],
              ].map(([ix, iy], idx) => (
                <mesh key={idx} position={[ix, iy, 0.06]}>
                  <sphereGeometry args={[0.055, 14, 10]} />
                  <meshPhysicalMaterial color={idx % 2 === 0 ? '#8b5cf6' : '#10b981'} roughness={0.25} clearcoat={0.6} />
                </mesh>
              ))}
        </MicroLensBubble>
      )}
    </group>
  );
};

/* ============================================================================
 * 4A-2 EVAPORATION
 * ========================================================================== */

const EvaporationApparatus: React.FC = () => {
  const { sepCase, sepProgress, sepRunning } = useMateri();
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'evaporasi'), [sepCase]);
  const cSpec = SEPARATION_CASES[sepCase];
  const DISH_R = 0.72;
  const GAUZE = 1.38;
  const dishProfile = useMemo<[number, number][]>(() => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * (Math.PI / 2) * 0.92;
      pts.push([(1 - Math.cos(a)) * DISH_R * 0.5 + 0.035, Math.sin(a) * DISH_R - 0.035]);
    }
    return pts;
  }, []);
  const level = 0.06 + (1 - sepProgress) * 0.22;
  const liq = useMemo(() => (sepProgress < 0.97 ? liquidLathe(dishProfile, 0.04, level) : null), [dishProfile, level, sepProgress]);
  useEffect(() => () => liq?.dispose(), [liq]);
  const crystal = evalSep.effective ? Math.max(0, (sepProgress - 0.25) / 0.75) : 0;

  return (
    <group>
      <BunsenBurner position={[0, T, 0]} lit={sepRunning} />
      <TripodGauze position={[0, T, 0]} height={GAUZE} />
      <EvaporatingDish position={[0, T + GAUZE + 0.005, 0]} radius={DISH_R}>
        {crystal > 0.02 && (
          <GranularPile
            position={[0, 0.04, 0]}
            radius={0.2 + crystal * 0.32}
            height={0.04 + crystal * 0.1}
            colors={[cSpec.solidHex, '#ffffff', '#eef2f5']}
            shape="cube"
            size={0.05}
            roughness={0.3}
            count={Math.round(60 + crystal * 260)}
            seed={51}
          />
        )}
        {liq && (
          <mesh geometry={liq} renderOrder={LIQUID_RENDER_ORDER}>
            <LiquidMaterial color={cSpec.liquidHex} opacity={0.6} />
          </mesh>
        )}
      </EvaporatingDish>
      <group position={[0, T + GAUZE + 0.3, 0]}>
        <Puffs active={sepRunning} count={12} height={1.6} spread={0.4} opacity={0.32} size={0.5} />
      </group>
      {/* Crucible tongs resting on the bench */}
      <group position={[1.35, T + 0.03, 0.75]} rotation={[0, 0.5, 0]}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0, s * 0.04]} rotation={[0, s * 0.05, 0]} castShadow>
            <boxGeometry args={[1.3, 0.03, 0.035]} />
            <SteelMaterial roughness={0.3} />
          </mesh>
        ))}
      </group>
      <LabLabel
        position={[0, T + 3.45, 0]}
        text={evalSep.effective ? 'Evaporasi: Pelarut Menguap, Kristal Tertinggal' : 'Metode Evaporasi Kurang Tepat'}
        color={evalSep.effective ? '#059669' : '#d97706'}
        fontSize={0.23}
      />
    </group>
  );
};

/* ============================================================================
 * 4A-3 DISTILLATION
 * ========================================================================== */

const FLASK_X = -2.55;
const FLASK_R = 0.6;
const GAUZE_H = 1.12;
const FLASK_Y = T + GAUZE_H + FLASK_R + 0.02;
const NECK_LEN = 0.85;
const ARM_Y = FLASK_Y + FLASK_R + NECK_LEN * 0.55;
const C0 = new THREE.Vector3(FLASK_X + 0.95, ARM_Y - 0.46, 0);
const C1 = new THREE.Vector3(1.05, T + 2.05, 0);
const RECEIVER_X = 1.55;

const DistillationApparatus: React.FC = () => {
  const { sepCase, sepProgress, sepRunning } = useMateri();
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'destilasi'), [sepCase]);
  const cSpec = SEPARATION_CASES[sepCase];
  const currentTemp = Math.round(25 + sepProgress * (evalSep.targetTempC - 25));

  const dir = C1.clone().sub(C0).normalize();
  const up = new THREE.Vector3(-dir.y, dir.x, 0);
  const len = C1.distanceTo(C0);
  const mid = C0.clone().add(C1).multiplyScalar(0.5);
  const angle = Math.atan2(dir.y, dir.x);
  const at = (s: number, n: number): V3 => {
    const p = C0.clone().addScaledVector(dir, s).addScaledVector(up, n);
    return [p.x, p.y, p.z];
  };
  const inlet = at(len - 0.35, -0.2);
  const outlet = at(0.35, 0.2);
  const dripping = evalSep.effective && (sepRunning || (sepProgress > 0.15 && sepProgress < 0.98));

  return (
    <group>
      {/* Heating */}
      <BunsenBurner position={[FLASK_X, T, 0]} lit={sepRunning} />
      <TripodGauze position={[FLASK_X, T, 0]} height={GAUZE_H} />

      {/* Distilling flask clamped at the neck */}
      <RetortStand x={FLASK_X - 1.0} z={-0.6} height={3.8} baseOffsetX={0.5} baseZ={0.4} />
      <NeckClamp rod={[FLASK_X - 1.0, -0.6]} y={FLASK_Y + FLASK_R + 0.25} centre={[FLASK_X, 0]} grip={0.2} />
      <RoundBottomFlask
        position={[FLASK_X, FLASK_Y, 0]}
        radius={FLASK_R}
        neckLen={NECK_LEN}
        fillColor={cSpec.liquidHex}
        fillFraction={Math.max(0.18, 0.55 - sepProgress * 0.3)}
        sideArm
        stopper
      />
      {/* Thermometer through the stopper: bulb level with the side arm */}
      <Thermometer position={[FLASK_X, ARM_Y - 0.05, 0]} length={1.55} reading={0.15 + (currentTemp / 110) * 0.6} />
      {sepRunning && (
        <group position={[FLASK_X, FLASK_Y - 0.1, 0]}>
          {/* Boiling bubbles */}
          <Puffs active count={8} height={0.35} spread={0.3} opacity={0.5} size={0.08} />
        </group>
      )}

      {/* Liebig condenser */}
      <GlassTube points={[at(-0.1, 0), at(len + 0.1, 0)]} radius={0.055} />
      <group position={[mid.x, mid.y, 0]} rotation={[0, 0, angle - Math.PI / 2]}>
        <mesh renderOrder={GLASS_RENDER_ORDER}>
          <cylinderGeometry args={[0.17, 0.17, len - 0.35, 32, 1, true]} />
          <Glass opacity={0.1} />
        </mesh>
        <mesh renderOrder={LIQUID_RENDER_ORDER}>
          <cylinderGeometry args={[0.158, 0.158, len - 0.38, 32, 1, true]} />
          <LiquidMaterial color="#cfeaf8" opacity={0.28} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, s * ((len - 0.35) / 2), 0]} renderOrder={GLASS_RENDER_ORDER}>
            <cylinderGeometry args={[0.17, 0.06, 0.06, 32, 1, true]} />
            <Glass opacity={0.16} />
          </mesh>
        ))}
      </group>
      {/* Water nozzles + hoses (in low, out high) */}
      <GlassTube points={[at(len - 0.35, -0.16), inlet]} radius={0.04} />
      <GlassTube points={[at(0.35, 0.16), outlet]} radius={0.04} />
      <Hose points={[inlet, [inlet[0] + 0.1, inlet[1] - 0.5, 0.2], [inlet[0] + 0.3, T + 0.05, -0.9], [inlet[0] + 0.6, T + 0.04, -2.2]]} color="#7fb5d6" opacity={0.85} />
      <Hose points={[outlet, [outlet[0] - 0.1, outlet[1] + 0.45, -0.2], [outlet[0] + 0.4, outlet[1] + 0.3, -1.3], [outlet[0] + 1.2, T + 0.04, -2.3]]} color="#7fb5d6" opacity={0.85} />
      <LabLabel position={[inlet[0] + 0.55, inlet[1] - 0.2, 0.3]} text="air masuk" color="#0284c7" fontSize={0.15} />
      <LabLabel position={[outlet[0] - 0.1, outlet[1] + 0.5, 0]} text="air keluar" color="#0284c7" fontSize={0.15} />

      {/* Condenser clamp */}
      <RetortStand x={mid.x + 0.2} z={-0.75} height={mid.y - T + 0.5} baseOffsetX={0.3} baseZ={0.35} />
      <NeckClamp rod={[mid.x + 0.2, -0.75]} y={mid.y + 0.04} centre={[mid.x + 0.05, 0]} grip={0.18} />

      {/* Delivery adapter into the receiver */}
      <GlassTube points={[at(len + 0.05, 0), [RECEIVER_X - 0.15, T + 1.95, 0], [RECEIVER_X, T + 1.7, 0]]} radius={0.05} />
      <Drip from={[RECEIVER_X, T + 1.66, 0]} to={T + 0.15} active={dripping} color="#e2f3fb" rate={2.2} />
      <ErlenmeyerFlask
        position={[RECEIVER_X, T, 0]}
        fillFraction={evalSep.effective ? Math.min(0.6, 0.03 + sepProgress * 0.5) : 0.02}
        liquidColor="#e2f3fb"
        liquidOpacity={0.35}
      />

      <LabLabel position={[FLASK_X + 0.85, ARM_Y + 1.15, 0]} text={`${currentTemp} °C`} color="#b91c1c" fontSize={0.24} />
      <LabLabel position={[RECEIVER_X + 0.95, T + 0.5, 0]} text="destilat" color="#0369a1" fontSize={0.17} />
      <LabLabel
        position={[-0.3, T + 4.6, 0]}
        text={evalSep.effective ? `Destilasi Efektif: Destilat Mendidih pada ${evalSep.targetTempC} °C` : 'Destilasi Tidak Sesuai untuk Campuran Padat Ini'}
        color={evalSep.effective ? '#059669' : '#d97706'}
        fontSize={0.22}
      />
    </group>
  );
};

/* ============================================================================
 * 4A-4 PAPER CHROMATOGRAPHY
 * ========================================================================== */

function drawChromatogram(ctx: CanvasRenderingContext2D, progress: number, effective: boolean, inkHex: string) {
  const W = 256;
  const H = 768;
  ctx.fillStyle = '#f7f4ec';
  ctx.fillRect(0, 0, W, H);
  // Fibre speckle
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = `rgba(150,140,120,${Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 1);
  }
  const base = H - 110;
  const front = base - progress * (base - 70);
  // Wet region
  const wet = ctx.createLinearGradient(0, front, 0, H);
  wet.addColorStop(0, 'rgba(160,190,210,0.28)');
  wet.addColorStop(0.03, 'rgba(160,190,210,0.16)');
  wet.addColorStop(1, 'rgba(160,190,210,0.2)');
  ctx.fillStyle = wet;
  ctx.fillRect(0, front, W, H - front);
  ctx.strokeStyle = 'rgba(120,150,175,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 8) ctx.lineTo(x, front + Math.sin(x * 0.08) * 2);
  ctx.stroke();
  // Pencil baseline
  ctx.strokeStyle = 'rgba(70,70,70,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, base + 22);
  ctx.lineTo(W - 18, base + 22);
  ctx.stroke();

  const spot = (y: number, color: string, rx: number, ry: number, a: number) => {
    const g = ctx.createRadialGradient(W / 2, y, 1, W / 2, y, Math.max(rx, ry));
    g.addColorStop(0, color.replace('A', `${a}`));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.save();
    ctx.translate(W / 2, y);
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.translate(-W / 2, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(W / 2, y, Math.max(rx, ry), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  if (effective) {
    const travel = base - front;
    spot(base - travel * 0.22, 'rgba(219,39,119,A)', 34, 20, 0.85);
    spot(base - travel * 0.55, 'rgba(234,179,8,A)', 36, 22, 0.8);
    spot(base - travel * 0.85, 'rgba(2,132,199,A)', 38, 22, 0.85);
    if (progress < 0.25) spot(base, 'rgba(49,46,129,A)', 26, 22, 0.9 - progress * 3);
  } else {
    const c = new THREE.Color(inkHex);
    spot(base, `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},A)`, 22, 20, 0.85);
  }
}

const ChromatographyApparatus: React.FC = () => {
  const { sepCase, sepProgress } = useMateri();
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'kromatografi'), [sepCase]);
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 768;
    return c;
  }, []);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [canvas]);
  useEffect(() => () => tex.dispose(), [tex]);
  const step = Math.round(sepProgress * 60);
  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawChromatogram(ctx, step / 60, evalSep.effective, SEPARATION_CASES[sepCase].solidHex);
    tex.needsUpdate = true;
  }, [step, evalSep.effective, sepCase, canvas, tex]);

  const JAR_H = 2.8;
  const STRIP_H = 2.4;
  return (
    <group>
      <BorosilicateBeaker position={[0, T, 0]} radius={0.95} height={JAR_H} maxMl={1000} fillFraction={0.07} liquidColor="#e6f2f8" liquidOpacity={0.35}>
        <mesh position={[0, 0.12 + STRIP_H / 2, 0]} castShadow>
          <boxGeometry args={[0.62, STRIP_H, 0.006]} />
          <meshStandardMaterial attach="material-0" color="#f3efe4" />
          <meshStandardMaterial attach="material-1" color="#f3efe4" />
          <meshStandardMaterial attach="material-2" color="#f3efe4" />
          <meshStandardMaterial attach="material-3" color="#f3efe4" />
          <meshStandardMaterial attach="material-4" map={tex} roughness={0.95} />
          <meshStandardMaterial attach="material-5" color="#f3efe4" />
        </mesh>
      </BorosilicateBeaker>
      {/* Glass rod across the rim and a binder clip holding the strip */}
      <mesh position={[0, T + JAR_H + 0.06, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
        <capsuleGeometry args={[0.035, 2.3, 6, 16]} />
        <Glass opacity={0.3} edge={0.6} />
      </mesh>
      <group position={[0, T + JAR_H - 0.12, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.36, 0.2, 0.09]} />
          <meshPhysicalMaterial color="#15171a" roughness={0.35} clearcoat={0.6} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0.14, s * 0.04]} rotation={[s * 0.4, 0, 0]} castShadow>
            <torusGeometry args={[0.1, 0.008, 6, 16, Math.PI]} />
            <SteelMaterial />
          </mesh>
        ))}
      </group>
      {/* Lid plate pushed aside */}
      <mesh position={[0.15, T + JAR_H + 0.13, -0.25]} rotation={[0, 0.2, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <boxGeometry args={[2.0, 0.03, 1.6]} />
        <Glass opacity={0.14} edge={0.4} />
      </mesh>
      <LabLabel position={[1.45, T + 0.55, 0]} text="pelarut (eluen)" color="#0369a1" fontSize={0.16} />
      <LabLabel position={[1.45, T + 1.0 + sepProgress * 1.6, 0]} text="garis depan pelarut" color="#64748b" fontSize={0.15} />
      <LabLabel
        position={[0, T + 3.55, 0]}
        text={evalSep.effective ? 'Kromatografi Efektif: Pigmen Merah, Kuning & Biru Terpisah' : 'Kromatografi Gagal: Sampel Bukan Campuran Pigmen Terlarut'}
        color={evalSep.effective ? '#059669' : '#dc2626'}
        fontSize={0.22}
      />
    </group>
  );
};

/* ============================================================================
 * 4A-5 MAGNETIC SEPARATION
 * ========================================================================== */

const MagneticApparatus: React.FC = () => {
  const { sepCase, sepProgress } = useMateri();
  const evalSep = useMemo(() => evaluateSeparation(sepCase, 'magnetik'), [sepCase]);
  const cSpec = SEPARATION_CASES[sepCase];
  const hasIron = sepCase === 'besi_pasir';
  const magnetRef = useRef<THREE.Group>(null);
  const pull = useRef<MagnetPull>({ on: false, x: 0, y: 0, z: 0, mode: 'face', span: 1.4 });
  const DISH_TOP = 0.2;

  // Magnet sweeps down to the pile and back up across the run
  const dip = Math.sin(Math.min(1, sepProgress * 1.6) * Math.PI * 0.5);
  const lift = sepProgress > 0.6 ? (sepProgress - 0.6) / 0.4 : 0;
  const magnetBottom = THREE.MathUtils.lerp(1.6, DISH_TOP + 0.36, dip) + lift * 1.1;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (magnetRef.current) magnetRef.current.position.set(Math.sin(t * 0.8) * 0.12, T + magnetBottom + 0.12, 0);
    pull.current = {
      on: evalSep.effective && hasIron && sepProgress > 0.3,
      x: Math.sin(t * 0.8) * 0.12,
      y: magnetBottom - DISH_TOP - 0.02,
      z: 0,
      mode: 'face',
      span: 1.5,
    };
  });

  const liquidCase = sepCase !== 'besi_pasir';
  return (
    <group>
      {/* Petri-style glass dish on the bench */}
      <group position={[0, T, 0]}>
        <BorosilicateBeaker radius={1.25} height={0.32} maxMl={100} graduations={false} spout={false} fillFraction={liquidCase ? 0.6 : 0} liquidColor={cSpec.liquidHex} liquidOpacity={0.75}>
          {!liquidCase && (
            <group position={[0, 0.037, 0]}>
              <GranularPile radius={1.12} height={0.14} colors={['#d6b47c', '#c9a46a', '#e0c08c']} shape="grain" size={0.045} roughness={0.92} count={700} seed={61} />
              <MagneticFilings radius={1.0} height={0.16} count={340} pull={pull} />
            </group>
          )}
        </BorosilicateBeaker>
      </group>
      <group ref={magnetRef} position={[0, T + 1.8, 0]}>
        <AlnicoBarMagnet position={[0, 0, 0]} length={2.0} width={0.3} />
      </group>
      <LabLabel
        position={[0, T + 3.25, 0]}
        text={evalSep.effective ? 'Pemisahan Magnetik Efektif: Serbuk Besi Terangkat!' : 'Pemisahan Magnetik Gagal: Tidak Ada Logam Feromagnetik'}
        color={evalSep.effective ? '#059669' : '#dc2626'}
        fontSize={0.23}
      />
    </group>
  );
};

/* ============================================================================
 * 4B IMPACT DIORAMAS
 * ========================================================================== */

function useRustMaps() {
  return useMemo(() => {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#6f6a64';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 4 + Math.random() * 26;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const hue = 18 + Math.random() * 14;
      g.addColorStop(0, `hsla(${hue}, 70%, ${28 + Math.random() * 14}%, 0.9)`);
      g.addColorStop(1, `hsla(${hue}, 70%, 30%, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }, []);
}

const WaterFilterDiorama: React.FC<{ quality: number }> = ({ quality }) => {
  const outColor = new THREE.Color('#7a5f3d').lerp(new THREE.Color('#dff1fa'), quality).getStyle();
  const gravel = useMemo(() => getGranularMaps('#7d8288', 0.5, [2, 1]), []);
  const sand = useMemo(() => getGranularMaps('#d4b47e', 0.3, [3, 1]), []);
  const charcoal = useMemo(() => getGranularMaps('#202326', 0.45, [3, 1]), []);
  const COL_Y = T + 1.45;
  const layers = [
    { h: 0.32, map: null, color: '#f4f4f1', label: 'kapas' },
    { h: 0.5, map: charcoal.map, color: '#ffffff', label: 'arang aktif' },
    { h: 0.5, map: sand.map, color: '#ffffff', label: 'pasir silika' },
    { h: 0.45, map: gravel.map, color: '#ffffff', label: 'kerikil' },
  ];
  let y = 0.06;
  return (
    <group>
      <RetortStand x={-1.35} z={-0.6} height={4.3} baseOffsetX={0.45} baseZ={0.4} />
      <RingClamp rod={[-1.35, -0.6]} y={COL_Y + 0.05} centre={[0, 0]} radius={0.82} />
      <RingClamp rod={[-1.35, -0.6]} y={COL_Y + 2.2} centre={[0, 0]} radius={0.82} />
      <BorosilicateBeaker position={[0, COL_Y, 0]} radius={0.8} height={2.7} maxMl={1000} graduations={false} spout={false} fillFraction={0}>
        {layers.map((l) => {
          const yy = y;
          y += l.h;
          return (
            <group key={l.label}>
              <mesh position={[0, yy + l.h / 2, 0]}>
                <cylinderGeometry args={[0.76, 0.76, l.h, 40]} />
                <meshStandardMaterial map={l.map} color={l.color} roughness={0.95} />
              </mesh>
              <LabLabel position={[1.5, yy + l.h / 2, 0]} text={l.label} color="#475569" fontSize={0.15} />
            </group>
          );
        })}
        <GranularPile position={[0, y - 0.05, 0]} radius={0.74} height={0.1} colors={['#7d8288', '#9aa0a6', '#5e6369']} shape="lump" size={0.13} roughness={0.8} count={120} seed={71} />
        <mesh position={[0, y + 0.3, 0]} renderOrder={LIQUID_RENDER_ORDER}>
          <cylinderGeometry args={[0.76, 0.76, 0.5, 40]} />
          <LiquidMaterial color="#7a5f3d" opacity={0.85} roughness={0.2} />
        </mesh>
      </BorosilicateBeaker>
      <Drip from={[0, COL_Y - 0.05, 0]} to={T + 0.6} active color={outColor} rate={1.6} />
      <BorosilicateBeaker position={[0, T, 0]} radius={0.68} height={1.15} maxMl={250} fillFraction={0.6} liquidColor={outColor} liquidOpacity={0.85 - quality * 0.45} />
      <LabLabel position={[0, T + 4.65, 0]} text={`Penjernihan Air Berlapis — Kejernihan: ${Math.round(quality * 100)}%`} color="#0369a1" fontSize={0.24} />
    </group>
  );
};

const AlloyDiorama: React.FC<{ quality: number }> = ({ quality }) => {
  const rust = useRustMaps();
  const steel = useMemo(() => getGranularMaps('#9aa0a6', 0.12, [2, 1]), []);
  return (
    <group>
      {[-1.6, 1.6].map((x) => (
        <group key={x} position={[x, T, 0]}>
          <RoundedBox args={[2.4, 0.18, 1.3]} radius={0.03} position={[0, 0.09, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial color="#5b3a22" roughness={0.55} clearcoat={0.3} />
          </RoundedBox>
        </group>
      ))}
      <RoundedBox args={[2.0, 0.42, 0.7]} radius={0.04} smoothness={4} position={[-1.6, T + 0.4, 0]} castShadow receiveShadow>
        <meshStandardMaterial map={rust} roughness={0.92} metalness={0.25} />
      </RoundedBox>
      <RoundedBox args={[2.0, 0.42, 0.7]} radius={0.04} smoothness={4} position={[1.6, T + 0.4, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#a9b0b8" metalness={1} roughness={0.2 + (1 - quality) * 0.2} normalMap={steel.normalMap} normalScale={new THREE.Vector2(0.15, 0.15)} clearcoat={0.4} />
      </RoundedBox>
      {[
        { x: -1.6, t: 'Fe MURNI', c: '#7c2d12' },
        { x: 1.6, t: 'BAJA TAHAN KARAT (Fe+Cr+Ni)', c: '#0f172a' },
      ].map((p) => (
        <group key={p.x} position={[p.x, T + 0.19, 0.66]}>
          <mesh>
            <boxGeometry args={[1.5, 0.15, 0.01]} />
            <meshStandardMaterial color="#d6a23e" metalness={1} roughness={0.3} />
          </mesh>
          <Text position={[0, 0, 0.007]} fontSize={0.075} color={p.c} anchorX="center" anchorY="middle">
            {p.t}
          </Text>
        </group>
      ))}
      <LabLabel position={[-1.6, T + 1.05, 0]} text="Besi Murni (Lunak/Berkarat)" color="#7c2d12" fontSize={0.21} />
      <LabLabel position={[1.6, T + 1.05, 0]} text={`Aloi Baja/Krom (Kekuatan ${Math.round(quality * 100)}%)`} color="#059669" fontSize={0.21} />
    </group>
  );
};

const OralitDiorama: React.FC<{ quality: number }> = ({ quality }) => {
  const sachetTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 160;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#f5f7fa';
    ctx.fillRect(0, 0, 256, 160);
    ctx.fillStyle = '#0e7490';
    ctx.fillRect(0, 0, 256, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px "Google Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ORALIT 200', 128, 32);
    ctx.fillStyle = '#334155';
    ctx.font = '18px "Google Sans", system-ui, sans-serif';
    ctx.fillText('NaCl  KCl  Na-sitrat', 128, 84);
    ctx.fillText('Glukosa', 128, 110);
    ctx.fillText('Larutkan dlm 200 mL air', 128, 140);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <group>
      <BorosilicateBeaker position={[0, T, 0]} radius={1.0} height={2.2} maxMl={500} fillFraction={0.62} liquidColor="#eef7f2" liquidOpacity={0.28 + (1 - quality) * 0.15} />
      <group position={[-2.0, T + 0.03, 0.7]} rotation={[-Math.PI / 2, 0, 0.35]}>
        <RoundedBox args={[1.3, 0.85, 0.05]} radius={0.02} castShadow receiveShadow>
          <meshStandardMaterial color="#f5f7fa" roughness={0.45} metalness={0.2} />
        </RoundedBox>
        <mesh position={[0, 0, 0.027]}>
          <planeGeometry args={[1.25, 0.8]} />
          <meshStandardMaterial map={sachetTex} roughness={0.4} metalness={0.15} />
        </mesh>
      </group>
      {/* Teaspoon */}
      <group position={[1.65, T + 0.03, 0.8]} rotation={[0, 0.5, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.0, 0.02, 0.07]} />
          <SteelMaterial roughness={0.15} />
        </mesh>
        <mesh position={[-0.6, 0.02, 0]} scale={[1.3, 0.3, 1]} castShadow>
          <sphereGeometry args={[0.13, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <SteelMaterial roughness={0.15} />
        </mesh>
      </group>
      <LabLabel position={[0, T + 2.85, 0]} text={`Larutan Oralit Homogen — Ketepatan Isotonik: ${Math.round(quality * 100)}%`} color="#0284c7" fontSize={0.24} />
    </group>
  );
};

/** Sand bed with scattered pebbles filling a rectangle. */
const PebbleBed: React.FC<{ w: number; d: number; y: number; count?: number }> = ({ w, d, y, count = 220 }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const sand = useMemo(() => getGranularMaps('#9a8462', 0.35, [6, 3]), []);
  useEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    const c = new THREE.Color();
    let seed = 99;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < count; i++) {
      o.position.set((rnd() - 0.5) * (w - 0.2), y + 0.02 + rnd() * 0.04, (rnd() - 0.5) * (d - 0.2));
      o.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      const s = 0.5 + rnd() * 0.9;
      o.scale.set(s * (1 + rnd() * 0.5), s * 0.6, s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      c.set(['#8a7353', '#6f6a62', '#a08a66', '#5e5a55'][i % 4]).offsetHSL(0, 0, (rnd() - 0.5) * 0.1);
      m.setColorAt(i, c);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [w, d, y, count]);
  return (
    <group>
      <mesh position={[0, y - 0.09, 0]} receiveShadow>
        <boxGeometry args={[w, 0.18, d]} />
        <meshStandardMaterial map={sand.map} normalMap={sand.normalMap} roughness={0.95} />
      </mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, count]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.07, 1]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
    </group>
  );
};

const RiverDiorama: React.FC<{ quality: number; title: string; statusColor: string; score: number }> = ({ quality, title, statusColor, score }) => {
  const waterCol = new THREE.Color('#5b5a3c').lerp(new THREE.Color('#7cc4e4'), quality).getStyle();
  const W = 5.6;
  const D = 2.4;
  const H = 2.0;
  const fishRefs = useRef<THREE.Group[]>([]);
  const fishCount = Math.round(quality * 5);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    fishRefs.current.forEach((f, i) => {
      if (!f) return;
      const a = t * (0.35 + i * 0.07) + i * 1.7;
      f.position.set(Math.sin(a) * (1.8 - i * 0.2), T + 0.9 + (i % 3) * 0.28 + Math.sin(t * 2 + i) * 0.05, Math.cos(a * 0.7) * 0.6);
      f.rotation.y = Math.atan2(Math.cos(a), 0) > 0 ? 0 : Math.PI;
    });
  });
  return (
    <group>
      {/* Tank frame */}
      <mesh position={[0, T + 0.04, 0]} receiveShadow castShadow>
        <boxGeometry args={[W + 0.14, 0.08, D + 0.14]} />
        <meshStandardMaterial color="#202429" roughness={0.5} metalness={0.4} />
      </mesh>
      <PebbleBed w={W - 0.06} d={D - 0.06} y={T + 0.26} />
      {/* Plants */}
      {[-2.2, -1.6, 1.8, 2.3].map((x, i) => (
        <group key={x} position={[x, T + 0.25, (i % 2 ? -0.7 : 0.6)]}>
          {[0, 1, 2].map((k) => (
            <mesh key={k} position={[k * 0.08 - 0.08, 0.45, 0]} rotation={[0, k, (k - 1) * 0.15]}>
              <boxGeometry args={[0.06, 0.9 + k * 0.15, 0.01]} />
              <meshStandardMaterial color={new THREE.Color('#2f7d32').lerp(new THREE.Color('#6b6a3a'), 1 - quality)} roughness={0.7} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      ))}
      {Array.from({ length: fishCount }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            if (el) fishRefs.current[i] = el;
          }}
        >
          <mesh scale={[1, 0.45, 0.3]}>
            <sphereGeometry args={[0.13, 16, 12]} />
            <meshPhysicalMaterial color={i % 2 ? '#f59e0b' : '#e2e8f0'} roughness={0.3} clearcoat={0.8} />
          </mesh>
          <mesh position={[-0.15, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.3]}>
            <coneGeometry args={[0.07, 0.1, 8]} />
            <meshStandardMaterial color={i % 2 ? '#ea580c' : '#cbd5e1'} />
          </mesh>
        </group>
      ))}
      {/* Water */}
      <mesh position={[0, T + 0.08 + (H - 0.2) / 2, 0]} renderOrder={LIQUID_RENDER_ORDER}>
        <boxGeometry args={[W - 0.04, H - 0.2, D - 0.04]} />
        <LiquidMaterial color={waterCol} opacity={0.82 - quality * 0.35} roughness={0.1} />
      </mesh>
      {/* Oil / detergent slick with iridescent sheen */}
      {quality < 0.85 && (
        <mesh position={[-0.8, T + H - 0.11, 0]} rotation={[-Math.PI / 2, 0, 0.3]} scale={[1.4, 0.62, 1]} renderOrder={LIQUID_RENDER_ORDER + 1}>
          <circleGeometry args={[1.4 * (1 - quality) + 0.3, 40]} />
          <meshPhysicalMaterial
            color="#5a4a22"
            transparent
            opacity={0.5}
            roughness={0.08}
            metalness={0.2}
            iridescence={1}
            iridescenceIOR={1.6}
            iridescenceThicknessRange={[200, 800]}
            depthWrite={false}
          />
        </mesh>
      )}
      {/* Glass walls */}
      <mesh position={[0, T + 0.08 + H / 2, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <boxGeometry args={[W, H, D]} />
        <Glass opacity={0.08} edge={0.35} />
      </mesh>
      {/* Effluent pipe pouring in */}
      <mesh position={[-W / 2 - 0.15, T + H + 0.25, 0]} rotation={[0, 0, Math.PI / 2 - 0.2]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 1.0, 20]} />
        <meshStandardMaterial color="#6b7280" roughness={0.6} metalness={0.4} />
      </mesh>
      {quality < 0.9 && (
        <mesh position={[-W / 2 + 0.38, T + H - 0.05, 0]} renderOrder={LIQUID_RENDER_ORDER + 1}>
          <cylinderGeometry args={[0.05, 0.08, 0.55, 12]} />
          <LiquidMaterial color="#4d4a2e" opacity={0.8} />
        </mesh>
      )}
      <LabLabel position={[0, T + H + 0.75, 0]} text={`${title} — Kualitas Air & Oksigen: ${score}%`} color={statusColor} fontSize={0.23} />
    </group>
  );
};

const ImpactDiorama: React.FC = () => {
  const { impactCase, impactIntensity, mitigationLevel } = useMateri();
  const cSpec = IMPACT_CASES[impactCase];
  const metrics = useMemo(() => evaluateImpactMetrics(impactCase, impactIntensity, mitigationLevel), [impactCase, impactIntensity, mitigationLevel]);
  const q = metrics.qualityScorePct / 100;
  const statusColor = metrics.statusColor === 'emerald' ? '#059669' : metrics.statusColor === 'amber' ? '#d97706' : '#dc2626';

  if (impactCase === 'filter_air') return <WaterFilterDiorama quality={q} />;
  if (impactCase === 'aloi_logam') return <AlloyDiorama quality={q} />;
  if (impactCase === 'oralit_medis') return <OralitDiorama quality={q} />;
  if (impactCase === 'polusi_udara')
    return (
      <CityAirDiorama
        quality={q}
        intensity={impactIntensity}
        mitigation={mitigationLevel}
        label={metrics.statusLabel}
        statusColor={statusColor}
        score={metrics.qualityScorePct}
      />
    );
  return <RiverDiorama quality={q} title={cSpec.title} statusColor={statusColor} score={metrics.qualityScorePct} />;
};

/* ============================================================================
 * ROOT MODULE 4 SCENE
 * ========================================================================== */

export const SeparationImpactScene: React.FC = () => {
  const { m4View, sepMethod, sepRunning, setSepProgress, setSepRunning } = useMateri();

  useFrame((_, delta) => {
    if (m4View !== 'pemisahan' || !sepRunning) return;
    setSepProgress((prev) => {
      const next = prev + Math.min(0.05, delta) * 0.28;
      if (next >= 1) {
        setSepRunning(false);
        return 1;
      }
      return next;
    });
  });

  if (m4View === 'dampak') return <ImpactDiorama />;

  return (
    <group>
      {sepMethod === 'filtrasi' && <FiltrationApparatus />}
      {sepMethod === 'evaporasi' && <EvaporationApparatus />}
      {sepMethod === 'destilasi' && <DistillationApparatus />}
      {sepMethod === 'kromatografi' && <ChromatographyApparatus />}
      {sepMethod === 'magnetik' && <MagneticApparatus />}
    </group>
  );
};
