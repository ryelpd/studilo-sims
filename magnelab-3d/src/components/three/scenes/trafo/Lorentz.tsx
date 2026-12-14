import React, { useMemo, useRef } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial } from '../../textures';
import { BENCH_TOP, LabBench, PowerSupply } from '../../kit/Props';
import { Arrow3D } from '../../kit/Arrow3D';
import { RightHand } from '../../kit/RightHand';
import { poleLetter } from '../../kit/BarMagnet';
import { OKABE } from '../../kit/colors';
import { useUi } from '../../../../store/uiStore';
import { useTrafo } from '../../../../store/trafoStore';
import { fmt, lorentz } from '../../../../science/trafo';
import { Lead } from './parts';

/* ============================================================================
 * 4B · Kasus 3 — Eksplorator gaya Lorentz F = B·I·L ("kawat ayun").
 * A horseshoe magnet lies on its side (N arm below, S arm above → B up), a
 * copper swing rod hangs in the gap with conventional current along +X, so
 * F = I·L × B points +Z: the swing is pushed out of the gap toward the
 * viewer. The magnet width shows L (wire length inside the field); the
 * swing settles at tan θ = F / W with a damped spring.
 * ========================================================================== */

const Y = BENCH_TOP;
const RO = 0.5;
const RI = 0.2;
const ARM = 0.72;
const MZ = -0.1; // magnet origin z
const C = -0.55; // arc centre (magnet local z)
const GAP_Y = Y + 0.25 + RO;
const PIVOT_Y = Y + 2.05;
const ROD_Z = MZ + C + ARM * 0.5;
const HANG = PIVOT_Y - GAP_Y;
const W = 1.0; // swing weight (N) used for the equilibrium angle (tan θ = F/W)

function halfU(sign: 1 | -1, depth: number) {
  const s = new THREE.Shape();
  const v = (y: number) => sign * y;
  s.moveTo(C + ARM, v(RI));
  s.lineTo(C, v(RI));
  // inner arc to (C − RI, 0), outer arc back
  const n = 16;
  for (let i = 1; i <= n; i++) {
    const a = Math.PI / 2 + (i / n) * (Math.PI / 2);
    s.lineTo(C + Math.cos(a) * RI, v(Math.sin(a) * RI));
  }
  s.lineTo(C - RO, 0);
  for (let i = 1; i <= n; i++) {
    const a = Math.PI - (i / n) * (Math.PI / 2);
    s.lineTo(C + Math.cos(a) * RO, v(Math.sin(a) * RO));
  }
  s.lineTo(C + ARM, v(RO));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 4 });
  g.rotateY(-Math.PI / 2);
  g.translate(depth / 2, 0, 0);
  return g;
}

const Horseshoe: React.FC<{ width: number; flip: boolean } & ThreeElements['group']> = ({ width, flip, ...rest }) => {
  const geo = useMemo(() => ({ top: halfU(1, width), bottom: halfU(-1, width) }), [width]);
  const rep = useMemo<[number, number]>(() => [1.2, 1.2], []);
  // default: N (U, red) is the lower arm, S (blue) the upper arm → B points up in the gap
  const upper = flip ? 'magnet_red' : 'magnet_blue';
  const lower = flip ? 'magnet_blue' : 'magnet_red';
  return (
    <group {...rest}>
      <mesh geometry={geo.top} castShadow receiveShadow>
        <PbrMaterial tex={upper} repeat={rep} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} normalScale={0.35} envMapIntensity={1.1} />
      </mesh>
      <mesh geometry={geo.bottom} castShadow receiveShadow>
        <PbrMaterial tex={lower} repeat={rep} metalness={0.55} roughness={0.32} clearcoat={1} clearcoatRoughness={0.12} normalScale={0.35} envMapIntensity={1.1} />
      </mesh>
      {/* engraved letters on the pole ends */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, s * (RI + RO) * 0.5, C + ARM + 0.017]}>
          <planeGeometry args={[0.2, 0.2]} />
          <meshBasicMaterial map={poleLetter((s > 0) !== flip ? 'S' : 'U')} transparent toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
};

export const LorentzRig: React.FC = () => {
  const lo = useTrafo((s) => s.lo);
  const fieldLines = useUi((u) => u.fieldLines);
  const rightHand = useUi((u) => u.rightHand);
  const v = lorentz(lo, lo.ask);
  const sI = lo.flipI ? -1 : 1;
  const sB = lo.flipB ? -1 : 1;
  const sF = sI * sB; // F = I L × B: (+X) × (+Y) = +Z
  const target = sF * Math.min(Math.atan(v.F / W), THREE.MathUtils.degToRad(55));
  const magW = THREE.MathUtils.clamp(v.L * 3.3, 0.12, 1.0);

  const swing = useRef<THREE.Group>(null);
  const st = useRef({ a: 0, w: 0 });
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    s.w += ((target - s.a) * 22 - s.w * 3.4) * dt;
    s.a += s.w * dt;
    // rotation about −X swings the rod toward +Z for positive angles
    if (swing.current) swing.current.rotation.x = -s.a;
  });

  const fLen = 0.4 + 0.5 * Math.min(1, v.F / 1.2);
  return (
    <>
      <SceneCamera target={[-0.3, 1.45, 0]} dir={[0.8, 0.55, 1]} fit={[5.0, 3.0]} minDistance={2} maxDistance={18} />
      <LabBench width={7.6} depth={4} />
      {/* magnet on a maple block */}
      <RoundedBox args={[1.2, 0.25, 1.3]} radius={0.02} smoothness={2} position={[0, Y + 0.125, MZ - 0.25]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" repeat={[0.8, 0.8]} roughness={0.55} clearcoat={0.4} />
      </RoundedBox>
      <Horseshoe width={magW} flip={lo.flipB} position={[0, GAP_Y, MZ]} />

      {/* swing supports */}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 0.9, Y, ROD_Z]}>
          <RoundedBox args={[0.34, 0.06, 0.5]} radius={0.015} smoothness={2} position={[0, 0.03, 0]} castShadow receiveShadow>
            <PbrMaterial tex="steel" color="#9aa3ad" metalness={0.8} roughness={0.4} />
          </RoundedBox>
          <mesh position={[0, (PIVOT_Y - Y) / 2, 0]} castShadow>
            <cylinderGeometry args={[0.022, 0.022, PIVOT_Y - Y, 16]} />
            <PbrMaterial tex="brass" metalness={1} roughness={0.25} />
          </mesh>
          <mesh position={[0, 0.12, 0.12]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 0.06, 16]} />
            <meshPhysicalMaterial color={sx < 0 ? '#b91c1c' : '#111827'} roughness={0.35} clearcoat={0.6} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, PIVOT_Y, ROD_Z]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.016, 0.016, 1.86, 16]} />
        <PbrMaterial tex="steel" color="#cbd5e1" metalness={0.9} roughness={0.3} />
      </mesh>

      {/* the swing (pivots about the crossbar) */}
      <group ref={swing} position={[0, PIVOT_Y, ROD_Z]}>
        {[-0.66, 0.66].map((x) => (
          <group key={x}>
            <mesh position={[x, -HANG / 2, 0]} castShadow>
              <cylinderGeometry args={[0.007, 0.007, HANG, 8]} />
              <PbrMaterial tex="copper" metalness={1} roughness={0.25} color="#ffc6a6" />
            </mesh>
            <mesh position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.03, 0.007, 8, 20]} />
              <PbrMaterial tex="copper" metalness={1} roughness={0.25} color="#ffc6a6" />
            </mesh>
          </group>
        ))}
        <mesh position={[0, -HANG, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 1.36, 20]} />
          <PbrMaterial tex="copper" metalness={1} roughness={0.2} clearcoat={0.6} color="#ffc6a6" envMapIntensity={1.3} />
        </mesh>
        {/* I along the rod (conventional current, solid) */}
        <Arrow3D from={[-sI * 0.5, -HANG + 0.075, 0]} dir={[sI, 0, 0]} length={1.0} color={OKABE.I} radius={0.018} />
        {/* F on the rod */}
        <Arrow3D from={[0, -HANG, 0.03 * sF]} dir={[0, 0, sF]} length={fLen} color={OKABE.F} radius={0.032} />
        {rightHand && <RightHand mode="flat" thumb={[sI, 0, 0]} fingers={[0, sB, 0]} position={[1.3, -HANG + 0.02, 0.12 * sF]} scale={0.5} arrows={false} />}
        <Label3D position={[0, -HANG - 0.06, (0.08 + fLen) * sF]} side="left" small color={OKABE.F} title={`F = ${fmt(v.F)} N`} sub={sF > 0 ? 'keluar dari celah' : 'masuk ke celah'} />
      </group>

      {/* B arrows in the gap */}
      {fieldLines &&
        [-0.3, 0, 0.3]
          .filter((x) => Math.abs(x) < magW / 2 + 0.01)
          .flatMap((x) =>
            [-0.15, 0.15].map((dz) => (
              <Arrow3D key={`${x}${dz}`} from={[x, GAP_Y - sB * 0.18, ROD_Z + dz]} dir={[0, sB, 0]} length={0.36} color={OKABE.B} radius={0.014} />
            )),
          )}

      {/* DC supply + leads to the supports */}
      <PowerSupply position={[-2.5, Y, 0.35]} rotation={[0, 0.45, 0]} volts={v.I * 1.5} amps={v.I} mode="DC" />
      <Lead points={[[-2.3, Y + 0.18, 0.75], [-1.7, Y + 0.05, 0.6], [-1.2, Y + 0.03, ROD_Z + 0.35], [-0.9, Y + 0.12, ROD_Z + 0.12]]} color={lo.flipI ? '#1f2937' : '#dc2626'} />
      <Lead points={[[-2.12, Y + 0.18, 0.67], [-1.2, Y + 0.03, 1.1], [0.6, Y + 0.03, 1.0], [0.9, Y + 0.12, ROD_Z + 0.12]]} color={lo.flipI ? '#dc2626' : '#1f2937'} />

      <Label3D position={[-0.2, GAP_Y + RO + 0.1, MZ + C - 0.3]} side="left" color={OKABE.B} title={`Magnet U · B = ${fmt(v.B)} T`} sub={lo.flipB ? 'U di atas, S di bawah → B ke bawah' : 'U di bawah, S di atas → B ke atas'} />
      <Label3D position={[-0.66, PIVOT_Y - 0.4, ROD_Z]} side="left" small color={OKABE.I} title={`I = ${fmt(v.I)} A`} sub={`kawat ayun · L = ${fmt(v.L)} m dalam medan`} />
    </>
  );
};
