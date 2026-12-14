import React, { useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { Label3D } from '../../Label3D';
import { poleLetter } from '../../kit/BarMagnet';
import { Arrow3D } from '../../kit/Arrow3D';
import { FieldLines } from '../../kit/FieldLines';
import { RightHand } from '../../kit/RightHand';
import { Wire } from '../../kit/Coil';
import { OKABE } from '../../kit/colors';
import { uniformField, type Vec3 } from '../../../../science/field';
import { live, setInduksi, type Part } from '../../../../store/induksiStore';
import { useSpinDrag } from './useSpinDrag';

/* ============================================================================
 * Demonstration generator (Sub-Lab 3B): a C-frame permanent magnet (U pole on
 * top, S below → B points down) inside a cut-away powder-coated housing, an
 * armature coil turning about the X shaft, and either two slip rings (AC) or
 * one split-ring commutator (DC) with spring-loaded carbon brushes. Turn the
 * crank by hand or let the motor drive it. Origin = bench top, shaft at
 * height SH along X.
 * ========================================================================== */

export const SH = 1.2;
const COIL_R = 0.34;
const COIL_HX = 0.44;
const SHELL_R = 1.08;
const SHELL_L = 1.24;
const POLE_GAP = 0.46;
const RING_R = 0.13;
const RING_X = [0.8, 0.98];
const COMM_X = 0.89;
const BRUSH_Z = RING_R + 0.075;
const CRANK_X = -1.02;
const CRANK_R = 0.38;

const sel = (p: Part) => (e: ThreeEvent<MouseEvent>) => {
  e.stopPropagation();
  setInduksi({ selected: p });
};

/** Multi-turn rectangular armature coil (one tube): sides along X at z = ±r, short sides hop over the shaft. */
function armatureGeometry(kind: 'ac' | 'dc') {
  const pts: THREE.Vector3[] = [];
  const turns = 6;
  const leadX = kind === 'ac' ? RING_X : [COMM_X - 0.04, COMM_X + 0.04];
  // lead A from ring / segment 1 to the coil
  pts.push(new THREE.Vector3(leadX[0], kind === 'ac' ? RING_R - 0.01 : RING_R - 0.02, kind === 'ac' ? 0 : 0.02));
  pts.push(new THREE.Vector3(0.68, 0.07, 0.03));
  pts.push(new THREE.Vector3(COIL_HX + 0.04, 0.02, COIL_R * 0.6));
  for (let k = 0; k < turns; k++) {
    const r = COIL_R + (k - 2.5) * 0.02;
    const hx = COIL_HX + (k - 2.5) * 0.012;
    const side = (x0: number, x1: number, z: number) => {
      for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3(x0 + ((x1 - x0) * i) / 6, 0, z));
    };
    const short = (x: number, z0: number, z1: number) => {
      for (let i = 1; i < 12; i++) {
        const z = z0 + ((z1 - z0) * i) / 12;
        const y = Math.abs(z) < 0.07 ? Math.sqrt(0.07 * 0.07 - z * z) : 0;
        pts.push(new THREE.Vector3(x, y, z));
      }
    };
    side(hx, -hx, r);
    short(-hx, r, -r);
    side(-hx, hx, -r);
    short(hx, -r, r);
  }
  pts.push(new THREE.Vector3(COIL_HX + 0.05, -0.03, COIL_R * 0.5));
  pts.push(new THREE.Vector3(0.7, -0.07, -0.02));
  pts.push(new THREE.Vector3(leadX[1], kind === 'ac' ? -(RING_R - 0.01) : -(RING_R - 0.02), kind === 'ac' ? 0 : -0.02));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  return new THREE.TubeGeometry(curve, pts.length * 4, 0.017, 8, false);
}

/** Cylinder (axis X) shell, front half cut away (a little lip kept top and bottom). */
const LIP = 0.28;
function cutShell(r: number, len: number) {
  const g = new THREE.CylinderGeometry(r, r, len, 72, 1, true, Math.PI / 2 - LIP, Math.PI + 2 * LIP);
  g.rotateZ(-Math.PI / 2);
  return g;
}

const Housing = React.memo<{ xray: boolean }>(({ xray }) => {
  const shell = useMemo(() => cutShell(SHELL_R, SHELL_L), []);
  const rim = useMemo(() => {
    const g = new THREE.RingGeometry(SHELL_R - 0.04, SHELL_R + 0.02, 72, 1, -Math.PI / 2 - LIP, Math.PI + 2 * LIP);
    g.rotateY(Math.PI / 2);
    return g;
  }, []);
  const op = xray ? 0.12 : 1;
  return (
    <group position={[0, SH, 0]} onClick={sel('stator')}>
      <mesh geometry={shell} castShadow={!xray} receiveShadow>
        <PbrMaterial tex="induksi_powder" repeat={[2, 2]} color="#c9d3dc" roughness={0.55} metalness={0.3} side={THREE.DoubleSide} transparent={xray} opacity={op} depthWrite={!xray} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} geometry={rim} position={[(s * SHELL_L) / 2, 0, 0]}>
          <PbrMaterial tex="aluminum" metalness={0.9} roughness={0.35} side={THREE.DoubleSide} transparent={xray} opacity={op} depthWrite={!xray} />
        </mesh>
      ))}
    </group>
  );
});

const Stator = React.memo(() => (
  <group position={[0, SH, 0]} onClick={sel('stator')}>
    {[1, -1].map((s) => (
      <group key={s}>
        <RoundedBox args={[1.1, 0.3, 0.8]} radius={0.03} smoothness={3} position={[0, s * (POLE_GAP + 0.15), 0]} castShadow receiveShadow>
          <PbrMaterial tex={s > 0 ? 'magnet_red' : 'magnet_blue'} repeat={[1.4, 0.6]} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} normalScale={0.35} envMapIntensity={1.1} />
        </RoundedBox>
        <mesh position={[-0.38, s * (POLE_GAP + 0.15), 0.402]}>
          <planeGeometry args={[0.2, 0.2]} />
          <meshBasicMaterial map={poleLetter(s > 0 ? 'U' : 'S')} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
    ))}
    {/* back yoke */}
    <RoundedBox args={[1.1, 2 * (POLE_GAP + 0.3), 0.2]} radius={0.03} smoothness={2} position={[0, 0, -0.52]} castShadow receiveShadow>
      <PbrMaterial tex="steel" repeat={[1.2, 1.4]} metalness={0.8} roughness={0.4} />
    </RoundedBox>
  </group>
));

const Frame = React.memo(() => (
  <group>
    <RoundedBox args={[2.7, 0.12, 1.5]} radius={0.03} smoothness={3} position={[0.15, 0.06, 0]} castShadow receiveShadow>
      <PbrMaterial tex="wood_base" repeat={[1.6, 0.9]} roughness={0.5} />
    </RoundedBox>
    {[-0.8, 1.22].map((x) => (
      <group key={x} position={[x, 0, 0]}>
        <RoundedBox args={[0.14, SH - 0.08, 0.34]} radius={0.02} smoothness={2} position={[0, 0.12 + (SH - 0.12) / 2 - 0.04, 0]} castShadow receiveShadow>
          <PbrMaterial tex="aluminum" metalness={0.85} roughness={0.35} />
        </RoundedBox>
        <mesh position={[0, SH, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.18, 32]} />
          <PbrMaterial tex="steel" metalness={0.9} roughness={0.3} />
        </mesh>
      </group>
    ))}
  </group>
));

const Brush: React.FC<{ x: number; z: number }> = ({ x, z }) => {
  const s = Math.sign(z);
  return (
    <group onClick={sel('sikat')}>
      {/* graphite block pressed on the ring */}
      <mesh position={[x, SH, z]} castShadow>
        <boxGeometry args={[0.07, 0.07, 0.13]} />
        <PbrMaterial tex="induksi_graphite" metalness={0.35} roughness={0.55} />
      </mesh>
      {/* brass holder + spring post */}
      <mesh position={[x, SH, z + s * 0.1]} castShadow>
        <boxGeometry args={[0.1, 0.1, 0.08]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.28} />
      </mesh>
      <mesh position={[x, (SH + 0.12) / 2, z + s * 0.1]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, SH - 0.12, 14]} />
        <PbrMaterial tex="brass" metalness={1} roughness={0.28} />
      </mesh>
      <mesh position={[x, 0.15, z + s * 0.1]} castShadow>
        <cylinderGeometry args={[0.06, 0.07, 0.05, 20]} />
        <PbrMaterial tex="bakelite" roughness={0.45} />
      </mesh>
    </group>
  );
};

const Rings = React.memo<{ kind: 'ac' | 'dc' }>(({ kind }) => {
  const halves = useMemo(() => {
    const gap = 0.09;
    const mk = (start: number) => {
      const g = new THREE.CylinderGeometry(RING_R, RING_R, 0.2, 40, 1, false, start + gap, Math.PI - 2 * gap);
      g.rotateZ(-Math.PI / 2);
      return g;
    };
    return [mk(Math.PI), mk(0)];
  }, []);
  if (kind === 'ac')
    return (
      <group onClick={sel('cincin')}>
        <mesh position={[0.89, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.09, 0.09, 0.34, 28]} />
          <PbrMaterial tex="bakelite" roughness={0.45} />
        </mesh>
        {RING_X.map((x) => (
          <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[RING_R, RING_R, 0.09, 48]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.22} envMapIntensity={1.3} />
          </mesh>
        ))}
      </group>
    );
  return (
    <group onClick={sel('cincin')}>
      <mesh position={[COMM_X, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[RING_R - 0.01, RING_R - 0.01, 0.2, 36]} />
        <PbrMaterial tex="bakelite" roughness={0.45} />
      </mesh>
      {halves.map((g, i) => (
        <mesh key={i} geometry={g} position={[COMM_X, 0, 0]} castShadow>
          <PbrMaterial tex="copper" metalness={1} roughness={0.22} color="#ffcfb0" envMapIntensity={1.3} />
        </mesh>
      ))}
    </group>
  );
});

export const RotaryGenerator: React.FC<{ kind: 'ac' | 'dc'; xray: boolean; fieldLines: boolean; rightHand: boolean; onSpin: (d: number) => void; onSpinStart: () => void; onSpinEnd: () => void; worldOffset: [number, number, number]; yaw: number; scopeAt: [number, number, number] }> = ({
  kind,
  xray,
  fieldLines,
  rightHand,
  onSpin,
  onSpinStart,
  onSpinEnd,
  worldOffset,
  yaw,
  scopeAt,
}) => {
  const rotor = useRef<THREE.Group>(null);
  const sideA = useRef<THREE.Group>(null);
  const sideB = useRef<THREE.Group>(null);
  const ext = useRef<THREE.Group>(null);
  const coil = useMemo(() => armatureGeometry(kind), [kind]);
  const spin = useSpinDrag({
    center: [worldOffset[0] + CRANK_X * Math.cos(yaw), worldOffset[1] + SH, worldOffset[2] - CRANK_X * Math.sin(yaw)],
    axis: [Math.cos(yaw), 0, -Math.sin(yaw)],
    onStart: onSpinStart,
    onSpin,
    onEnd: onSpinEnd,
  });

  useFrame(() => {
    const th = live.theta;
    if (rotor.current) rotor.current.rotation.x = th;
    const s = Math.sin(th) * Math.sign(live.omega);
    const k = Math.min(1, live.genPeak / 3) * Math.abs(Math.sin(th));
    const on = k > 0.06;
    // side at local +z: v × B ∝ −sin θ · ω along X
    if (sideA.current) {
      sideA.current.visible = on;
      sideA.current.rotation.y = s > 0 ? Math.PI : 0;
      sideA.current.scale.setScalar(0.5 + 0.5 * k);
    }
    if (sideB.current) {
      sideB.current.visible = on;
      sideB.current.rotation.y = s > 0 ? 0 : Math.PI;
      sideB.current.scale.setScalar(0.5 + 0.5 * k);
    }
    if (ext.current) {
      const outSign = kind === 'dc' ? 1 : Math.sign(live.genEmf);
      ext.current.visible = Math.abs(live.genEmf) > 0.06 * Math.max(0.3, live.genPeak) && live.genPeak > 0.15;
      ext.current.rotation.y = outSign > 0 ? 0 : Math.PI;
    }
  });

  const seeds = useMemo<Vec3[]>(() => {
    const out: Vec3[] = [];
    for (const x of [-0.4, -0.14, 0.14, 0.4]) for (const z of [-0.22, 0.2]) out.push([x, SH + POLE_GAP - 0.01, z]);
    return out;
  }, []);
  const field = useMemo(() => uniformField([0, -1, 0]), []);
  const brushes: Array<[number, number]> = kind === 'ac' ? RING_X.map((x) => [x, BRUSH_Z] as [number, number]) : [[COMM_X, BRUSH_Z], [COMM_X, -BRUSH_Z]];

  // leads: brush posts → lamp (x≈2.05, z 0.5) and → oscilloscope (world right)
  const postA = brushes[0];
  const postB = brushes[1];
  const pz = (z: number) => z + Math.sign(z) * 0.1;

  return (
    <group>
      <Frame />
      <Stator />
      <Housing xray={xray} />
      {brushes.map(([x, z]) => (
        <Brush key={`${x}${z}`} x={x} z={z} />
      ))}
      <Wire color="#b91c1c" points={[[postA[0], 0.18, pz(postA[1])], [postA[0] + 0.3, 0.14, 0.62], [1.7, 0.13, 0.62], [2.05, 0.03, 0.5]]} />
      <Wire color="#1f2937" points={[[postB[0], 0.18, pz(postB[1])], [postB[0] + 0.45, 0.14, postB[1] < 0 ? -0.2 : 0.5], [1.75, 0.13, 0.36], [2.1, 0.03, 0.42]]} />
      <Wire color="#0f766e" points={[[2.12, 0.03, 0.46], [2.6, 0.02, 0.36], [scopeAt[0] - 0.3, 0.03, scopeAt[2] + 0.25], [scopeAt[0], scopeAt[1], scopeAt[2] + 0.04]]} radius={0.016} />
      <group ref={ext} position={[1.55, 0.26, 0.62]} visible={false}>
        <Arrow3D from={[-0.22, 0, 0]} dir={[1, 0, 0]} length={0.44} color={OKABE.I} radius={0.022} />
      </group>

      {/* rotor: shaft, armature, rings, crank */}
      <group ref={rotor} position={[0, SH, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[0.1, 0, 0]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 2.4, 20]} />
          <PbrMaterial tex="steel" metalness={1} roughness={0.25} />
        </mesh>
        <mesh geometry={coil} castShadow onClick={sel('rotor')}>
          <PbrMaterial tex="copper" metalness={1} roughness={0.22} clearcoat={0.8} clearcoatRoughness={0.1} color="#ffd2b8" envMapIntensity={1.3} />
        </mesh>
        <Rings kind={kind} />
        {/* crank */}
        <group position={[CRANK_X, 0, 0]} onClick={sel('engkol')}>
          <RoundedBox args={[0.05, CRANK_R + 0.08, 0.09]} radius={0.02} smoothness={2} position={[0, CRANK_R / 2, 0]} castShadow>
            <PbrMaterial tex="steel" metalness={0.9} roughness={0.3} />
          </RoundedBox>
          <mesh position={[-0.12, CRANK_R, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.22, 20]} />
            <PbrMaterial tex="wood_base" roughness={0.45} clearcoat={0.6} />
          </mesh>
          <mesh position={[-0.12, CRANK_R, 0]} {...spin.handlers} visible={false}>
            <sphereGeometry args={[0.22, 12, 8]} />
          </mesh>
        </group>
        {/* induced current in the two long sides */}
        <group position={[0, 0, COIL_R + 0.09]}>
          <group ref={sideA} visible={false}>
            <Arrow3D from={[-0.3, 0, 0]} dir={[1, 0, 0]} length={0.6} color={OKABE.I} radius={0.024} />
          </group>
        </group>
        <group position={[0, 0, -COIL_R - 0.09]}>
          <group ref={sideB} visible={false}>
            <Arrow3D from={[-0.3, 0, 0]} dir={[1, 0, 0]} length={0.6} color={OKABE.I} radius={0.024} />
          </group>
        </group>
      </group>

      {fieldLines && <FieldLines field={field} seeds={seeds} version="gen" trace={{ step: 0.05, maxSteps: 22, stop: (p) => p.y < SH - POLE_GAP + 0.02 }} arrows={2} radius={0.01} opacity={0.85} />}
      {rightHand && (
        <group position={[-0.35, SH + 1.38, 0.45]}>
          <RightHand mode="flat" thumb={[0, 0, 1]} fingers={[0, -1, 0]} arrows={false} scale={0.55} />
          <Arrow3D from={[0, 0, 0]} dir={[0, 0, 1]} length={0.5} color={OKABE.v} radius={0.02} />
          <Arrow3D from={[0, 0, 0]} dir={[0, -1, 0]} length={0.45} color={OKABE.B} radius={0.02} />
          <Arrow3D from={[0, 0, 0]} dir={[1, 0, 0]} length={0.5} color={OKABE.I} radius={0.02} />
          <Label3D position={[0.55, 0.05, 0]} title="Sisi atas kumparan" sub="v (hijau) × B (biru) → I (jingga)" small color="#334155" />
        </group>
      )}
      <Label3D position={[0.5, SH + POLE_GAP + 0.3, 0.4]} title="Magnet tetap (stator)" sub="U di atas, S di bawah" small color="#334155" side="right" onClick={() => setInduksi({ selected: 'stator' })} />
      <Label3D position={[CRANK_X - 0.25, SH - CRANK_R - 0.12, 0.1]} title="Engkol" sub="seret untuk memutar" small color="#334155" side="left" onClick={() => setInduksi({ selected: 'engkol' })} />
      <Label3D
        position={[kind === 'ac' ? 0.9 : COMM_X, SH - 0.3, BRUSH_Z + 0.2]}
        title={kind === 'ac' ? '2 cincin luncur' : 'Cincin belah (komutator)'}
        sub="+ sikat karbon"
        small
        color="#92400e"
        side="right"
        onClick={() => setInduksi({ selected: 'cincin' })}
      />
    </group>
  );
};

export const GEN_LAMP: [number, number, number] = [2.1, 0, 0.45];
