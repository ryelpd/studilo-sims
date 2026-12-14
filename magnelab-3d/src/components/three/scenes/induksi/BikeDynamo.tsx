import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { Label3D } from '../../Label3D';
import { FieldLines } from '../../kit/FieldLines';
import { Wire } from '../../kit/Coil';
import { polesField, ringSeeds } from '../../../../science/field';
import { live, setInduksi, type Part } from '../../../../store/induksiStore';
import { useSpinDrag } from './useSpinDrag';

/* ============================================================================
 * Bicycle wheel on a training stand with a bottle dynamo (Sub-Lab 3B):
 * the knurled roller rides on the tyre sidewall, so it spins R/r times faster
 * than the wheel; inside the chrome body a two-pole cylindrical magnet (rotor)
 * turns inside a fixed coil (stator) with claw-pole iron rings. The body is
 * cut away towards the viewer (X-ray ghosts the rest of it). Grab the tyre to
 * spin the wheel by hand. Origin = bench top under the axle.
 * ========================================================================== */

export const WHEEL_C: [number, number, number] = [0, 1.25, 0];
const TYRE_R = 0.98;
const TYRE_T = 0.075;
const ALPHA = THREE.MathUtils.degToRad(48);
const ROLLER_Y = 0.93;
const ROLLER_R = 0.06;
const DYN_SCALE = 1.45;
const BODY_Z = TYRE_T + ROLLER_R * DYN_SCALE - 0.004;
const BODY_Y0 = 1.1;
const BODY_Y1 = 1.68;
const BODY_R = 0.16;
/** window cut towards +Z (the viewer) */
const CUT0 = Math.PI / 3;
const CUT_LEN = (Math.PI * 4) / 3;

const sel = (p: Part) => (e: ThreeEvent<MouseEvent>) => {
  e.stopPropagation();
  setInduksi({ selected: p });
};

const Strut: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r?: number }> = ({ a, b, r = 0.025 }) => {
  const { pos, quat, len } = useMemo(() => {
    const d = b.clone().sub(a);
    return { pos: a.clone().add(b).multiplyScalar(0.5), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), len: d.length() };
  }, [a, b]);
  return (
    <mesh position={pos} quaternion={quat} castShadow>
      <cylinderGeometry args={[r, r, len, 14]} />
      <PbrMaterial tex="steel" metalness={0.9} roughness={0.32} />
    </mesh>
  );
};

const Stand = React.memo(() => {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  return (
    <group>
      <RoundedBox args={[1.9, 0.08, 1.0]} radius={0.025} smoothness={2} position={[0, 0.04, 0]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" repeat={[1.2, 0.6]} roughness={0.5} />
      </RoundedBox>
      {[1, -1].map((s) => (
        <group key={s}>
          <Strut a={V(0, WHEEL_C[1], s * 0.2)} b={V(-0.65, 0.08, s * 0.34)} />
          <Strut a={V(0, WHEEL_C[1], s * 0.2)} b={V(0.65, 0.08, s * 0.34)} />
        </group>
      ))}
      <mesh position={WHEEL_C} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.018, 0.018, 0.5, 12]} />
        <PbrMaterial tex="steel" metalness={1} roughness={0.25} />
      </mesh>
    </group>
  );
});

const SPOKES = 28;

const Wheel: React.FC<{ onSpin: (d: number) => void; onStart: () => void; onEnd: () => void; worldOffset: [number, number, number] }> = ({ onSpin, onStart, onEnd, worldOffset }) => {
  const g = useRef<THREE.Group>(null);
  const spokes = useRef<THREE.InstancedMesh>(null);
  const spin = useSpinDrag({ center: [worldOffset[0] + WHEEL_C[0], worldOffset[1] + WHEEL_C[1], worldOffset[2]], axis: [0, 0, 1], onStart, onSpin, onEnd });
  useEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * Math.PI * 2;
      const z = (i % 2 ? 1 : -1) * 0.035;
      const hub = new THREE.Vector3(Math.cos(a + (i % 2 ? 0.12 : -0.12)) * 0.05, Math.sin(a + (i % 2 ? 0.12 : -0.12)) * 0.05, z);
      const rim = new THREE.Vector3(Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0);
      const d = rim.clone().sub(hub);
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
      m.compose(hub.clone().add(rim).multiplyScalar(0.5), q, new THREE.Vector3(1, d.length(), 1));
      spokes.current?.setMatrixAt(i, m);
    }
    if (spokes.current) spokes.current.instanceMatrix.needsUpdate = true;
  }, []);
  useFrame(() => {
    if (g.current) g.current.rotation.z = live.wheelTheta;
  });
  return (
    <group position={WHEEL_C}>
      <group ref={g} onClick={sel('roda')}>
        <mesh castShadow receiveShadow>
          <torusGeometry args={[TYRE_R, TYRE_T, 24, 96]} />
          <PbrMaterial tex="rubber" repeat={[24, 1]} roughness={0.85} normalScale={1.2} color="#9aa0a6" />
        </mesh>
        <mesh castShadow>
          <torusGeometry args={[0.9, 0.032, 12, 96]} />
          <PbrMaterial tex="aluminum" metalness={1} roughness={0.25} envMapIntensity={1.3} />
        </mesh>
        <instancedMesh ref={spokes} args={[undefined, undefined, SPOKES]} castShadow>
          <cylinderGeometry args={[0.006, 0.006, 1, 6]} />
          <PbrMaterial tex="steel" metalness={1} roughness={0.2} color="#e5e7eb" />
        </instancedMesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.2, 24]} />
          <PbrMaterial tex="aluminum" metalness={1} roughness={0.3} />
        </mesh>
        {/* valve stem marks rotation */}
        <mesh position={[0, -0.86, 0]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.08, 10]} />
          <PbrMaterial tex="brass" metalness={1} roughness={0.3} />
        </mesh>
      </group>
      {/* grab ring (tyre) */}
      <mesh {...spin.handlers} visible={false}>
        <torusGeometry args={[TYRE_R, 0.16, 8, 48]} />
      </mesh>
    </group>
  );
};

const Dynamo: React.FC<{ xray: boolean; fieldLines: boolean }> = ({ xray, fieldLines }) => {
  const roller = useRef<THREE.Group>(null);
  const rotor = useRef<THREE.Group>(null);
  useFrame(() => {
    if (roller.current) roller.current.rotation.y = -live.theta;
    if (rotor.current) rotor.current.rotation.y = -live.theta;
  });
  const shell = useMemo(() => new THREE.CylinderGeometry(BODY_R, BODY_R, BODY_Y1 - BODY_Y0, 56, 1, true, CUT0 + CUT_LEN * 0, CUT_LEN), []);
  const coilShell = useMemo(() => new THREE.CylinderGeometry(0.125, 0.125, 0.3, 48, 1, true, CUT0, CUT_LEN), []);
  const coilInner = useMemo(() => new THREE.CylinderGeometry(0.092, 0.092, 0.3, 48, 1, true, CUT0, CUT_LEN), []);
  const claw = useMemo(() => new THREE.CylinderGeometry(0.135, 0.135, 0.035, 48, 1, false, CUT0, CUT_LEN), []);
  const halves = useMemo(() => [new THREE.CylinderGeometry(0.075, 0.075, 0.34, 40, 1, false, 0, Math.PI), new THREE.CylinderGeometry(0.075, 0.075, 0.34, 40, 1, false, Math.PI, Math.PI)], []);
  const magnetField = useMemo(
    () =>
      polesField([
        { p: [0.05, 0, 0], q: 1 },
        { p: [-0.05, 0, 0], q: -1 },
      ]),
    [],
  );
  const seeds = useMemo(() => ringSeeds([0.05, 0, 0], 0.03, 6, [1, 0, 0]), []);
  const op = xray ? 0.12 : 1;
  const midY = (BODY_Y0 + BODY_Y1) / 2;
  return (
    <group position={WHEEL_C} rotation={[0, 0, -ALPHA]}>
      <group position={[0, ROLLER_Y, BODY_Z]} scale={DYN_SCALE}>
      <group position={[0, -ROLLER_Y, 0]}>
        {/* roller + shaft */}
        <group ref={roller} position={[0, ROLLER_Y, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[ROLLER_R, ROLLER_R, 0.09, 24]} />
            <PbrMaterial tex="steel" repeat={[3, 0.5]} metalness={1} roughness={0.35} normalScale={1.5} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0, s * 0.03, 0]}>
              <torusGeometry args={[ROLLER_R, 0.006, 6, 24]} />
              <PbrMaterial tex="steel" metalness={1} roughness={0.4} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, (ROLLER_Y + BODY_Y0) / 2 + 0.02, 0]}>
          <cylinderGeometry args={[0.016, 0.016, BODY_Y0 - ROLLER_Y, 10]} />
          <PbrMaterial tex="steel" metalness={1} roughness={0.25} />
        </mesh>
        {/* body (cut away towards the viewer) */}
        <group onClick={sel('stator')}>
          <mesh geometry={shell} position={[0, midY, 0]} castShadow={!xray}>
            <PbrMaterial tex="nickel" metalness={1} roughness={0.18} envMapIntensity={1.4} side={THREE.DoubleSide} transparent={xray} opacity={op} depthWrite={!xray} />
          </mesh>
          <mesh position={[0, BODY_Y0 - 0.02, 0]} castShadow>
            <cylinderGeometry args={[BODY_R, 0.05, 0.08, 40]} />
            <PbrMaterial tex="nickel" metalness={1} roughness={0.2} transparent={xray} opacity={xray ? 0.3 : 1} />
          </mesh>
          <mesh position={[0, BODY_Y1 + 0.03, 0]} castShadow>
            <cylinderGeometry args={[BODY_R * 0.92, BODY_R, 0.06, 40]} />
            <PbrMaterial tex="bakelite" roughness={0.45} />
          </mesh>
          {/* stator coil + claw-pole rings, cut like the body */}
          <mesh geometry={coilShell} position={[0, midY, 0]}>
            <PbrMaterial tex="copper_coil" repeat={[3, 4]} metalness={0.85} roughness={0.3} clearcoat={0.8} side={THREE.DoubleSide} color="#ffd9c2" />
          </mesh>
          <mesh geometry={coilInner} position={[0, midY, 0]}>
            <meshStandardMaterial color="#7c2d12" metalness={0.5} roughness={0.4} side={THREE.DoubleSide} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={claw} position={[0, midY + s * 0.17, 0]}>
              <PbrMaterial tex="soft_iron" metalness={1} roughness={0.3} />
            </mesh>
          ))}
        </group>
        {/* rotor magnet */}
        <group ref={rotor} position={[0, midY, 0]} onClick={sel('rotor')}>
          {halves.map((g, i) => (
            <mesh key={i} geometry={g}>
              <PbrMaterial tex={i === 0 ? 'magnet_red' : 'magnet_blue'} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} normalScale={0.35} />
            </mesh>
          ))}
          {fieldLines && <FieldLines field={magnetField} seeds={seeds} version="dyn" trace={{ step: 0.012, maxSteps: 60, stop: (p) => p.distanceTo(new THREE.Vector3(-0.05, 0, 0)) < 0.02 || Math.hypot(p.x, p.z) > 0.15 }} arrows={1} radius={0.004} />}
        </group>
      </group>
      </group>
    </group>
  );
};

/** Terminal at the top of the dynamo in the bench frame. */
export function dynamoTerminal(): [number, number, number] {
  const r = ROLLER_Y + (BODY_Y1 + 0.06 - ROLLER_Y) * DYN_SCALE;
  return [WHEEL_C[0] + Math.sin(ALPHA) * r, WHEEL_C[1] + Math.cos(ALPHA) * r, BODY_Z];
}

export const BikeDynamo: React.FC<{ xray: boolean; fieldLines: boolean; onSpin: (d: number) => void; onSpinStart: () => void; onSpinEnd: () => void; worldOffset: [number, number, number]; lampAt: [number, number, number]; scopeAt: [number, number, number] }> = ({
  xray,
  fieldLines,
  onSpin,
  onSpinStart,
  onSpinEnd,
  worldOffset,
  lampAt,
  scopeAt,
}) => {
  const t = dynamoTerminal();
  return (
    <group>
      <Stand />
      <Wheel onSpin={onSpin} onStart={onSpinStart} onEnd={onSpinEnd} worldOffset={worldOffset} />
      <Dynamo xray={xray} fieldLines={fieldLines} />
      <Wire color="#b91c1c" points={[[t[0], t[1] + 0.02, t[2]], [t[0] + 0.35, t[1] + 0.1, 0.3], [lampAt[0] - 0.3, 0.6, lampAt[2]], [lampAt[0] - 0.05, 0.05, lampAt[2]]]} />
      <Wire color="#0f766e" points={[[t[0] + 0.02, t[1] + 0.02, t[2] - 0.02], [t[0] + 0.15, t[1] - 0.2, -0.35], [t[0] + 0.3, 0.6, -0.45], [lampAt[0] + 0.2, 0.03, -0.3], [scopeAt[0] - 0.5, 0.03, scopeAt[2] + 0.35], [scopeAt[0], scopeAt[1], scopeAt[2] + 0.04]]} radius={0.016} />
      <Label3D position={[t[0] + 0.12, t[1] + 0.12, t[2]]} title="Dinamo sepeda" sub="magnet berputar, kumparan diam" small color="#334155" side="right" onClick={() => setInduksi({ selected: 'rotor' })} />
      <Label3D position={[-TYRE_R - 0.1, WHEEL_C[1] + 0.2, 0]} title="Roda sepeda" sub="seret ban untuk memutar" small color="#334155" side="left" onClick={() => setInduksi({ selected: 'roda' })} />
    </group>
  );
};
