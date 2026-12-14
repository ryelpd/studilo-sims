import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMekano } from '../../../store/MekanoContext';
import { computePulleyMA } from '../../../physics/mekanoEngine';
import { TABLE_TOP_Y } from '../SceneViewport';
import { Dynamometer3D, dynamometerHookY } from '../Dynamometer3D';
import { ForceVector3D } from '../ForceVector3D';
import { LabLabel } from '../LabLabel';
import { MeasuringTools3D } from '../MeasuringTools3D';
import {
  ANCHOR_BAR_Y,
  arcAngle,
  BAR,
  BEAM_Y,
  becketTop,
  CORD_R,
  DRUM_R,
  DRUM_CY,
  DYNO_HOOK_BOWL,
  DYNO_HOOK_TUBE,
  DYNO_MAX_N,
  DYNO_RING_TOPBAR,
  DYNO_RING_TUBE,
  HANGER_L,
  hangerOffset,
  type KmPulleyMode,
  liftToRise,
  MOUNT_LEN,
  poseRig,
  pulleyLayout,
  type PulleyLayout,
} from './kmPulleyLayout';
import {
  BeamAnchor,
  BenchWinch,
  HeightCursor,
  PulleyBlock,
  PulleyGantry,
  RopeEye,
  SlottedMassHanger,
} from './kmPulleyParts';
import { makeRopeKit, setStrand } from './kmPulleyMaterials';

/**
 * Modul 4C: Meja Percobaan Katrol — T-slot aluminium pulley demonstration stand.
 * tetap (KM 1) single fixed block; bebas (KM 2) movable block + fixed redirect block;
 * majemuk_3 (KM 3) twin fixed block over a single movable block with becket dead end;
 * majemuk_4 (KM 4) two-sheave tandem blocks, dead end on the crossbeam.
 * The spring balance hangs on the effort strand and is tied off to a bench winch; it
 * travels KM x the load rise (rope length conserved), the braid and sheaves roll with it.
 */
export const KmPulleyLab: React.FC = () => {
  const { pulleyType, pulleyLoadN, pulleyLiftM, showVectors, showTools } = useMekano();

  const pulley = useMemo(
    () => computePulleyMA(pulleyLoadN, pulleyType, pulleyLiftM),
    [pulleyLoadN, pulleyType, pulleyLiftM],
  );
  const layout = pulleyLayout(pulleyType as KmPulleyMode);

  return (
    <group position={[-0.25, 0, 0]}>
      <group position={[0, TABLE_TOP_Y, 0]}>
        <PulleyGantry />
        <PulleyRig
          key={pulleyType}
          L={layout}
          loadN={pulleyLoadN}
          effortN={pulley.effortN}
          liftM={pulleyLiftM}
          showVectors={showVectors}
        />
        <LabLabel
          position={[0, BEAM_Y + 0.5, 0]}
          text={`${pulley.title} | KM=${pulley.km} | Tali=${pulley.ropePulledM}m`}
          color="#0369a1"
          fontSize={0.2}
        />
      </group>

      <MeasuringTools3D visible={showTools} angleDeg={90} timerText={`KM=${pulley.km}`} subLabel="KEUNTUNGAN KM" />
    </group>
  );
};

const PulleyRig: React.FC<{
  L: PulleyLayout;
  loadN: number;
  effortN: number;
  liftM: number;
  showVectors: boolean;
}> = ({ L, loadN, effortN, liftM, showVectors }) => {
  const nStrands = L.chain.filter((e) => e.kind === 'strand').length;
  const kit = useMemo(
    () => makeRopeKit(nStrands, L.sheaves.map((s) => ({ R: s.R, half: s.block === 'upper' ? 'top' : 'bottom' }))),
    [L, nStrands],
  );
  useEffect(() => () => kit.dispose(), [kit]);

  const wheels = useRef<(THREE.Group | null)[]>([]);
  const wheelRefs = useMemo(
    () =>
      L.sheaves.map((_, i) => (g: THREE.Group | null) => {
        wheels.current[i] = g;
      }),
    [L],
  );
  const lowerRef = useRef<THREE.Group>(null);
  const hangerRef = useRef<THREE.Group>(null);
  const dynoRef = useRef<THREE.Group>(null);
  const drumRef = useRef<THREE.Group>(null);
  const cursorRef = useRef<THREE.Group>(null);

  const hookY = dynamometerHookY(effortN, DYNO_MAX_N);
  const target = liftToRise(liftM);
  const dRef = useRef(target);

  const apply = useCallback(
    (d: number) => {
      const p = poseRig(L, d, hookY);
      p.strands.forEach((s, i) => setStrand(kit.strands[i], s.x, s.yBot, s.yTop, s.uBot, s.uTop));
      p.arcs.forEach((a) => {
        kit.arcs[a.sheave].mat.span(a.u0, a.u1);
        const w = wheels.current[a.sheave];
        if (w) w.rotation.z = arcAngle(a.u0, a.u1, L.sheaves[a.sheave].R);
      });
      lowerRef.current?.position.set(L.lower ? L.lower.x : 0, p.lowerY, 0);
      hangerRef.current?.position.set(L.loadX, p.hangerY, 0);
      dynoRef.current?.position.set(L.effortX, p.dynoY, 0);
      cursorRef.current?.position.setY(p.hangerBase);
      setStrand(kit.cord, L.effortX, DRUM_CY, p.cordTop, p.cordLen, 0);
      if (drumRef.current) drumRef.current.rotation.z = p.cordLen / DRUM_R;
    },
    [L, kit, hookY],
  );

  useLayoutEffect(() => apply(dRef.current), [apply]);

  useFrame((_, dt) => {
    const cur = dRef.current;
    if (Math.abs(target - cur) < 1e-5) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4.5);
    const next = Math.abs(target - cur) < 2e-4 ? target : cur + (target - cur) * k;
    dRef.current = next;
    apply(next);
  });

  const upperIdx = L.sheaves.map((s, i) => (s.block === 'upper' ? i : -1)).filter((i) => i >= 0);
  const lowerIdx = L.sheaves.map((s, i) => (s.block === 'lower' ? i : -1)).filter((i) => i >= 0);

  const loadContent = (
    <>
      <SlottedMassHanger loadN={loadN} />
      <LabLabel position={[0, -HANGER_L - 0.13, 0.25]} text={`w=${loadN} N`} color="#b45309" fontSize={0.17} />
      <ForceVector3D visible={showVectors} origin={[-0.3, -0.2, 0]} direction={[0, -1, 0]} length={0.5} color="#ef4444" />
    </>
  );

  return (
    <group>
      {/* fixed block(s) hanging from the crossbeam */}
      <group position={[L.upper.x, L.yU, 0]}>
        <PulleyBlock
          kind="upper"
          R={L.upper.R}
          xs={upperIdx.map((i) => L.sheaves[i].x - L.upper.x)}
          wheelRefs={upperIdx.map((i) => wheelRefs[i])}
          arcs={upperIdx.map((i) => kit.arcs[i].mesh)}
          mountLen={MOUNT_LEN}
        />
      </group>

      {/* dead end on the crossbeam */}
      {L.anchorX !== null && (
        <>
          <BeamAnchor x={L.anchorX} />
          <RopeEye position={[L.anchorX, ANCHOR_BAR_Y - BAR, 0]} dir={-1} plane="xy" />
        </>
      )}

      {/* movable block carrying the slotted-mass hanger, or the hanger alone for KM 1 */}
      {L.lower ? (
        <group ref={lowerRef}>
          <PulleyBlock
            kind="lower"
            R={L.lower.R}
            xs={lowerIdx.map((i) => L.sheaves[i].x - L.lower!.x)}
            wheelRefs={lowerIdx.map((i) => wheelRefs[i])}
            arcs={lowerIdx.map((i) => kit.arcs[i].mesh)}
            becket={L.lower.becket}
          >
            {L.lower.becket && <RopeEye position={[0, becketTop(L.lower.R) + BAR, 0]} dir={1} plane="xy" />}
            <group position={[0, hangerOffset(L.lower.R), 0]}>{loadContent}</group>
          </PulleyBlock>
        </group>
      ) : (
        <group ref={hangerRef}>
          {loadContent}
          <RopeEye position={[0, BAR, 0]} dir={1} plane="xy" />
        </group>
      )}

      {/* rope strands and tie-off cord (posed every frame) */}
      {kit.strands.map((s, i) => (
        <primitive key={i} object={s.mesh} />
      ))}
      <primitive object={kit.cord.mesh} />

      {/* spring balance in line with the effort strand, tied off below to the bench winch */}
      <group ref={dynoRef}>
        <Dynamometer3D position={[0, 0, 0]} forceN={effortN} maxForceN={DYNO_MAX_N} label={`F=${effortN} N`} />
        <RopeEye position={[0, DYNO_RING_TOPBAR + DYNO_RING_TUBE, 0]} dir={1} plane="yz" />
        <RopeEye position={[0, hookY - DYNO_HOOK_BOWL - DYNO_HOOK_TUBE, 0]} dir={-1} plane="yz" rho={CORD_R} />
        <ForceVector3D
          visible={showVectors}
          origin={[0.3, -0.1, 0]}
          direction={[0, -1, 0]}
          length={0.42 + (effortN / DYNO_MAX_N) * 0.48}
          color="#0284c7"
        />
      </group>
      <group position={[L.effortX - DRUM_R, 0, 0]}>
        <BenchWinch drumRef={drumRef} />
      </group>

      <HeightCursor cursorRef={cursorRef} />
    </group>
  );
};
