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
import type { Vec3 } from '../../../../science/field';
import { fmt, lorentzForce } from '../../../../science/elektro';
import { useUi } from '../../../../store/uiStore';
import { getElektro, pushLive, setElektro, useElektro } from '../../../../store/elektroStore';
import { FlowMarkers, HorseshoeMagnet, KnifeSwitch, MergedLines, PolyPath, Selectable, simDt, type TracedLine } from './common';
import { GalvanoLab, MotorLab2C, SpeakerLab } from './DevicesLorentz';

/* ============================================================================
 * Sub-Lab 2C — Gaya Lorentz. Rail experiment: a light aluminium rod lies on
 * two copper rails between the poles of a horseshoe magnet (B vertical).
 * Switch on → current I through the rod → it rolls along F = I L × B with
 * |F| = B·I·L. Flip I (power-supply polarity) or flip B (turn the magnet
 * over) and the rod rolls the other way. Motor / speaker / galvanometer →
 * DevicesLorentz.tsx.
 * ========================================================================== */

const Y0 = BENCH_TOP;
const RAIL_Y = Y0 + 0.36;
const ROD_R = 0.028;
const ROD_Y = RAIL_Y + 0.014 + ROD_R;
const GAP = 0.6;
const THICK = 0.18;
const MAG_Y = Y0 + THICK / 2 + GAP / 2 + THICK / 2;
const POLE_HALF_X = 0.45;
const RAIL_END = 1.25;

export const LorentzLab: React.FC = () => {
  const mode = useElektro((s) => s.mode2c);
  return (
    <>
      {mode === 'rel' && <RailExperiment />}
      {mode === 'motor' && <MotorLab2C />}
      {mode === 'speaker' && <SpeakerLab />}
      {mode === 'galvano' && <GalvanoLab />}
    </>
  );
};

const RailExperiment: React.FC = () => {
  const B = useElektro((s) => s.fieldB);
  const I = useElektro((s) => s.rodCurrent);
  const Lcm = useElektro((s) => s.rodLength);
  const iDir = useElektro((s) => s.iDir);
  const bDir = useElektro((s) => s.bDir);
  const on = useElektro((s) => s.railOn);
  const nonce = useElektro((s) => s.rodNonce);
  const fieldOn = useUi((s) => s.fieldLines);
  const hand = useUi((s) => s.rightHand);
  const showE = useElektro((s) => s.showElectron);
  const Lw = Lcm * 0.045; // rail spacing in world units
  const F = lorentzForce(B, I, Lcm / 100);
  const fDir = iDir * bDir;
  const flowing = on && I > 0;

  const rod = useRef<THREE.Group>(null);
  const roll = useRef<THREE.Mesh>(null);
  const mag = useRef<THREE.Group>(null);
  const fArrow = useRef<THREE.Group>(null);
  const st = useRef({ x: 0, v: 0, rot: bDir > 0 ? 0 : Math.PI });
  const flow = useRef(0);
  useEffect(() => {
    st.current.x = 0;
    st.current.v = 0;
  }, [nonce]);

  useFrame((_, dtRaw) => {
    const dt = simDt(dtRaw);
    const S = getElektro();
    const s = st.current;
    const Fn = S.railOn ? lorentzForce(S.fieldB, S.rodCurrent, S.rodLength / 100) : 0;
    // field only between the pole faces (soft edge)
    const inField = 1 - THREE.MathUtils.smoothstep(Math.abs(s.x), POLE_HALF_X - 0.05, POLE_HALF_X + 0.2);
    const a = Math.min(14, (Fn / 0.03) * 3.2) * inField * S.iDir * S.bDir;
    const fr = 0.55 * Math.sign(s.v);
    s.v += (a - (Math.abs(s.v) > 0.01 ? fr : s.v / Math.max(dt, 1e-3))) * dt;
    s.x += s.v * dt;
    if (Math.abs(s.x) > RAIL_END - 0.12) {
      s.x = Math.sign(s.x) * (RAIL_END - 0.12);
      s.v = -0.25 * s.v;
    }
    if (rod.current) rod.current.position.x = s.x;
    if (roll.current) roll.current.rotation.y = -s.x / ROD_R;
    if (fArrow.current) fArrow.current.visible = inField > 0.05;
    // turn the magnet over when B is flipped
    const goal = S.bDir > 0 ? 0 : Math.PI;
    s.rot += (goal - s.rot) * (1 - Math.exp(-Math.min(dtRaw, 0.05) * 5));
    if (mag.current) {
      mag.current.rotation.z = s.rot;
      mag.current.position.y = MAG_Y + Math.sin(s.rot) * 0.35;
    }
    flow.current = S.railOn ? S.rodCurrent * S.iDir * 0.05 : 0;
    pushLive({ rodX: s.x, rodV: s.v });
  });

  // B overlay: straight lines from the upper to the lower pole face
  const bLines = useMemo<TracedLine[]>(() => {
    const out: TracedLine[] = [];
    const top = MAG_Y + GAP / 2 - 0.01;
    const bot = MAG_Y - GAP / 2 + 0.01;
    const spots: Array<[number, number]> = [];
    for (const x of [-0.34, -0.11, 0.11, 0.34]) for (const z of [-0.4, -0.16]) spots.push([x, z]);
    spots.push([-0.38, 0.42], [0.38, 0.42]);
    for (const [x, z] of spots) {
        const a = new THREE.Vector3(x, bDir > 0 ? top : bot, z);
        const b = new THREE.Vector3(x, bDir > 0 ? bot : top, z);
        out.push({ closed: false, pts: [a, a.clone().lerp(b, 0.5), b] });
      }
    return out;
  }, [bDir]);

  const rodPath = useMemo(() => new PolyPath([[0, ROD_Y, -Lw / 2], [0, ROD_Y, Lw / 2]]), [Lw]);
  const psu: Vec3 = [-1.75, Y0, -0.95];
  const plusRail = iDir > 0 ? -1 : 1; // current enters the rod from this rail (z sign)
  const railEnd = (zs: number): Vec3 => [-RAIL_END + 0.05, RAIL_Y + 0.02, (zs * Lw) / 2];
  const fLen = Math.min(0.75, 0.15 + Math.sqrt(F / 0.03) * 0.2);
  return (
    <>
      <SceneCamera target={[0.0, Y0 + 0.42, 0.1]} dir={[0.3, 0.2, 1]} fit={[3.3, 1.6]} minDistance={1.5} maxDistance={12} />
      <LabBench width={5.6} depth={3.2} />
      {/* rails on bakelite pillars */}
      <Selectable part="rel">
        {[-1, 1].map((zs) => (
          <group key={zs}>
            <mesh position={[0, RAIL_Y, (zs * Lw) / 2]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
              <cylinderGeometry args={[0.014, 0.014, RAIL_END * 2, 16]} />
              <PbrMaterial tex="copper" metalness={1} roughness={0.2} color="#ffd2b8" envMapIntensity={1.3} />
            </mesh>
            {[-RAIL_END, RAIL_END].map((x) => (
              <mesh key={x} position={[x, (RAIL_Y + Y0) / 2, (zs * Lw) / 2]} castShadow>
                <cylinderGeometry args={[0.03, 0.035, RAIL_Y - Y0, 16]} />
                <PbrMaterial tex="bakelite" roughness={0.45} />
              </mesh>
            ))}
            {/* end stops */}
            {[-1, 1].map((sx) => (
              <mesh key={sx} position={[sx * (RAIL_END - 0.06), RAIL_Y + 0.03, (zs * Lw) / 2]} castShadow>
                <boxGeometry args={[0.025, 0.05, 0.05]} />
                <PbrMaterial tex="rubber" roughness={0.85} />
              </mesh>
            ))}
          </group>
        ))}
      </Selectable>
      {/* aluminium rod */}
      <group ref={rod}>
        <Selectable part="batang">
          <mesh ref={roll} position={[0, ROD_Y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[ROD_R, ROD_R, Math.max(1.0, Lw + 0.18), 24]} />
            <PbrMaterial tex="aluminum" metalness={1} roughness={0.28} repeat={[1, 2]} envMapIntensity={1.2} />
          </mesh>
        </Selectable>
        <FlowMarkers path={rodPath} speed={0} speedRef={flow} spacing={0.08} size={0.02} />
        {flowing && (
          <>
            <Arrow3D from={[0, ROD_Y + 0.08, (-iDir * Lw) / 2 * 0.7]} dir={[0, 0, iDir]} length={Lw * 0.7} color={OKABE.I} radius={0.016} />
            {showE && <Arrow3D from={[0, ROD_Y + 0.15, (iDir * Lw) / 2 * 0.7]} dir={[0, 0, -iDir]} length={Lw * 0.7} color={OKABE.e} radius={0.014} dashed />}
            <group ref={fArrow}>
              <Arrow3D from={[0, ROD_Y, 0]} dir={[fDir, 0, 0]} length={fLen} color={OKABE.F} radius={0.026} />
              <Label3D position={[fDir * (fLen + 0.06), ROD_Y + 0.04, 0.1]} title="F" sub="gaya Lorentz" color={OKABE.F} small side={fDir > 0 ? 'right' : 'left'} />
            </group>
            <Label3D position={[-0.06, ROD_Y + 0.1, (iDir * Lw) / 2 * 0.75]} title="I" sub={iDir > 0 ? 'ke arah pengamat' : 'menjauhi pengamat'} color="#b45309" small side="left" />
          </>
        )}
      </group>
      {/* horseshoe magnet: top arm U when bDir = +1 */}
      <group ref={mag} position={[0, MAG_Y, -0.55]}>
        <Selectable part="ladam">
          <HorseshoeMagnet gap={GAP} armLen={1.17} width={POLE_HALF_X * 2} thick={THICK} />
        </Selectable>
      </group>
      {fieldOn && <MergedLines lines={bLines} radius={0.009} speed={0.25} />}
      {!fieldOn && (
        <>
          {[-0.25, 0.25].map((x) => (
            <Arrow3D key={x} from={[x, bDir > 0 ? MAG_Y + 0.2 : MAG_Y - 0.2, 0.42]} dir={[0, -bDir, 0]} length={0.4} color={OKABE.B} radius={0.016} />
          ))}
        </>
      )}
      <Label3D position={[-0.47, MAG_Y + 0.12, 0.55]} side="left" title="B" sub={bDir > 0 ? 'dari U (atas) ke S (bawah)' : 'dari U (bawah) ke S (atas)'} color={OKABE.B} small />
      {/* circuit */}
      <Selectable part="psu">
        <PowerSupply position={psu} rotation={[0, 0.4, 0]} volts={on ? I * 0.8 : 0} amps={on ? I : 0} />
      </Selectable>
      <KnifeSwitch position={[-1.55, Y0, 0.75]} rotation={[0, 0.3, 0]} on={on} onToggle={() => setElektro({ railOn: !getElektro().railOn })} length={0.3} />
      <Label3D position={[-1.55, Y0 + 0.22, 0.75]} title="Sakelar" sub={on ? 'ON' : 'OFF — klik'} small side="center" color={on ? '#15803d' : OKABE.ink} onClick={() => setElektro({ railOn: !getElektro().railOn })} />
      <Wire points={[[psu[0] + 0.42, Y0 + 0.18, psu[2] + 0.45], [psu[0] + 0.6, Y0 + 0.03, psu[2] + 0.7], [-1.5, Y0 + 0.03, railEnd(plusRail)[2] - 0.05], railEnd(plusRail)]} color="#c81e1e" radius={0.014} />
      <Wire points={[[psu[0] + 0.6, Y0 + 0.18, psu[2] + 0.38], [psu[0] + 0.95, Y0 + 0.03, psu[2] + 0.6], [-1.7, Y0 + 0.03, 0.55], [-1.67, Y0 + 0.08, 0.7]]} color="#1f2937" radius={0.014} />
      <Wire points={[[-1.42, Y0 + 0.08, 0.8], [-1.35, Y0 + 0.03, 0.6], railEnd(-plusRail)]} color="#1f2937" radius={0.014} />
      <Readout position={[0.95, Y0 + 0.95, -0.85]} text={on ? fmt(F, 3) : '0,000'} unit="N" w={0.62} h={0.2} color="#fdba74" />
      <RoundedBox args={[0.7, 0.28, 0.08]} radius={0.02} smoothness={2} position={[0.95, Y0 + 0.95, -0.9]} castShadow>
        <PbrMaterial tex="bakelite" roughness={0.45} />
      </RoundedBox>
      <mesh position={[0.95, Y0 + 0.4, -0.92]} castShadow>
        <cylinderGeometry args={[0.02, 0.02, 0.8, 12]} />
        <PbrMaterial tex="steel" metalness={0.9} roughness={0.35} />
      </mesh>
      <Label3D position={[0.95, Y0 + 1.14, -0.85]} title="F = B·I·L" sub={`${fmt(B, 2)} T × ${fmt(I, 1)} A × ${fmt(Lcm / 100, 2)} m`} color={OKABE.F} small side="center" />
      {hand && flowing && (
        <RightHand mode="flat" thumb={[0, 0, iDir]} fingers={[0, -bDir, 0]} position={[0.8, ROD_Y + 0.2, 0.6]} scale={0.42} labels />
      )}
    </>
  );
};
