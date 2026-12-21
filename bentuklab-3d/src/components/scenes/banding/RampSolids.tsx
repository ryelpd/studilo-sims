import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { SolidModel, solidDims, INK3 } from '../../three/Solid3D';
import type { SolidId } from '../../../math/solids';
import { BOARD, OUTCOME_LABEL, boardBottomX, boardHeight, coneSweep, distAt, motionPlan, poseAt, type Outcome, type RampAngle } from '../../../math/banding';
import { Blob, Label } from './rig';

/* ============================================================================
 * Solids on the tilted board (2B). Each one follows its scripted motion plan
 * after Lepaskan!: bola and tabung roll straight (turning by distance / radius),
 * kerucut swings round its apex, kubus and balok slide or stay.
 * Thin seam lines on the round solids make the rolling visible.
 * ========================================================================== */

export const S = BOARD.size;

/** Centre height above the surface and half length along the slope. */
export function liftOf(id: SolidId): { lift: number; half: number } {
  const d = solidDims(id, S);
  if (id === 'bola') return { lift: d.r, half: d.r };
  if (id === 'tabung') return { lift: d.r, half: d.r };
  return { lift: d.h / 2, half: d.w / 2 };
}

const circle = (r: number, axis: 'x' | 'y' | 'z', n = 48): [number, number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a) * r;
    const s = Math.sin(a) * r;
    return axis === 'y' ? [c, 0, s] : axis === 'x' ? [0, c, s] : [c, s, 0];
  });

const BallSeams: React.FC<{ r: number }> = ({ r }) => (
  <>
    <Line points={circle(r * 1.004, 'y')} color={INK3} lineWidth={1.6} transparent opacity={0.55} />
    <Line points={circle(r * 1.004, 'x')} color={INK3} lineWidth={1.6} transparent opacity={0.55} />
  </>
);

/** Straight stripes along a lying can (axis z) so rolling shows. */
const CanStripes: React.FC<{ r: number; h: number }> = ({ r, h }) => (
  <>
    {[0, 1, 2].map((k) => {
      const a = (k / 3) * Math.PI * 2;
      const x = Math.cos(a) * r * 1.01;
      const y = Math.sin(a) * r * 1.01;
      return <Line key={k} points={[[x, y, -h / 2], [x, y, h / 2]]} color={INK3} lineWidth={1.6} transparent opacity={0.5} />;
    })}
  </>
);

export interface RampSolidProps {
  id: SolidId;
  lane: number;
  angle: RampAngle;
  /** board angle shown before release (animated) */
  degNow: number;
  releasedAt: number | null;
  /** outcome once it has come to rest (shows a tag) */
  result?: Outcome | null;
  onTap?: (e: ThreeEvent<PointerEvent>) => void;
}

export const RampSolid: React.FC<RampSolidProps> = ({ id, lane, angle, degNow, releasedAt, result, onTap }) => {
  return (
    <>
      {id === 'kerucut' ? <RampCone lane={lane} angle={angle} degNow={degNow} releasedAt={releasedAt} onTap={onTap} /> : <RampBody id={id} lane={lane} angle={angle} degNow={degNow} releasedAt={releasedAt} onTap={onTap} />}
      {result && <ResultTag id={id} lane={lane} angle={angle} outcome={result} />}
    </>
  );
};

const SHORT_REASON: Record<Outcome, string> = { menggelinding: 'punya sisi lengkung', melingkar: 'sisi lengkung + titik puncak', meluncur: 'hanya sisi datar, papan curam', diam: 'hanya sisi datar' };

export const OUTCOME_COLOR: Record<Outcome, string> = { menggelinding: '#ea580c', melingkar: '#d97706', meluncur: '#2563eb', diam: '#16a34a' };

/** Tag over a solid where it came to rest. */
const ResultTag: React.FC<{ id: SolidId; lane: number; angle: RampAngle; outcome: Outcome }> = ({ id, lane, angle, outcome }) => {
  const plan = motionPlan(id, angle);
  const th = (plan.deg * Math.PI) / 180;
  let x: number;
  let y: number;
  if (id === 'kerucut') {
    const c = BOARD.start - 0.25 + plan.dist + 0.35;
    x = BOARD.xTop + Math.cos(th) * c;
    y = boardHeight(plan.deg) - Math.sin(th) * c + 0.95;
  } else {
    const { lift, half } = liftOf(id);
    const p = poseAt(id, plan.deg, distAt(plan, plan.duration), lift, half);
    x = p.x;
    y = p.y + lift + 0.55;
  }
  // back lanes lift their tag a little higher so tags never cover each other
  const stay = outcome === 'diam' || outcome === 'melingkar';
  y += stay ? (2 - lane) * 0.38 - 0.25 : (2 - lane) * 0.3;
  return (
    <Label position={[x, y, BOARD.lanes[lane]]} center zIndexRange={[6, 0]} style={{ pointerEvents: 'none' }}>
      <div className="notice-bounce relative whitespace-nowrap rounded-md border-t-[5px] bg-white px-3 pb-1.5 pt-1 text-center shadow-[0_2px_3px_rgba(20,20,19,0.14),0_8px_14px_-8px_rgba(20,20,19,0.4)]" style={{ borderColor: OUTCOME_COLOR[outcome] }}>
        <div className="font-hand text-[18px] font-bold leading-tight" style={{ color: OUTCOME_COLOR[outcome] }}>
          {OUTCOME_LABEL[outcome]}
        </div>
        <div className="text-[12px] font-semibold leading-tight text-slate-600">{SHORT_REASON[outcome]}</div>
      </div>
    </Label>
  );
};

const RampBody: React.FC<RampSolidProps> = ({ id, lane, angle, degNow, releasedAt, onTap }) => {
  const g = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Group>(null);
  const plan = useMemo(() => motionPlan(id, angle), [id, angle]);
  const { lift, half } = liftOf(id);
  const z = BOARD.lanes[lane];
  const d = solidDims(id, S);
  const place = (t: number) => {
    const deg = releasedAt ? plan.deg : degNow;
    const s = releasedAt ? distAt(plan, t) : 0;
    const p = poseAt(id, deg, s, lift, half);
    // a tiny settle wobble for solids that stay
    const wob = releasedAt && plan.outcome === 'diam' && t < 0.8 ? Math.sin(t * 22) * 0.025 * (1 - t / 0.8) : 0;
    return { p, wob };
  };
  useFrame(() => {
    if (!g.current) return;
    const t = releasedAt ? (Date.now() - releasedAt) / 1000 : 0;
    const { p, wob } = place(t);
    g.current.position.set(p.x, p.y, z);
    g.current.rotation.set(0, 0, (id === 'bola' || id === 'tabung' ? p.roll : p.tilt) + wob);
    if (shadow.current) {
      const deg = releasedAt ? plan.deg : degNow;
      const th = (deg * Math.PI) / 180;
      const xB = boardBottomX();
      const onBoard = p.x < xB;
      const ys = onBoard ? (boardHeight(deg) * (xB - p.x)) / BOARD.lenX : 0;
      shadow.current.position.set(p.x, ys + 0.006, z);
      shadow.current.rotation.set(0, 0, onBoard ? -th : 0);
    }
  });
  const init = place(0).p;
  const blobR = id === 'balok' ? 0.5 : 0.36;
  return (
    <>
    <group ref={shadow}>
      <group scale={[id === 'balok' ? 1.4 : id === 'tabung' ? 0.9 : 1, 1, id === 'tabung' ? 1.5 : 1]}>
        <Blob r={blobR} />
      </group>
    </group>
    <group ref={g} position={[init.x, init.y, z]} rotation={[0, 0, init.tilt]} onPointerDown={onTap}>
      {id === 'tabung' ? (
        <>
          <group rotation={[Math.PI / 2, 0, 0]}>
            <SolidModel kind="tabung" size={S} anchor="center" xray={false} />
          </group>
          <CanStripes r={d.r} h={d.h} />
        </>
      ) : (
        <>
          <SolidModel kind={id} size={S} anchor="center" xray={false} />
          {id === 'bola' && <BallSeams r={d.r} />}
        </>
      )}
    </group>
    </>
  );
};

/** Kerucut lying on its side, rolling round its apex. */
const RampCone: React.FC<Omit<RampSolidProps, 'id'>> = ({ lane, angle, degNow, releasedAt, onTap }) => {
  const frame = useRef<THREE.Group>(null);
  const yaw = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const plan = useMemo(() => motionPlan('kerucut', angle), [angle]);
  const d = solidDims('kerucut', S);
  const alpha = Math.atan(d.r / d.h);
  const slant = Math.hypot(d.r, d.h);
  const z = BOARD.lanes[lane];
  const sign: 1 | -1 = z < -0.5 ? -1 : 1;
  useFrame(() => {
    const deg = releasedAt ? plan.deg : degNow;
    const th = (deg * Math.PI) / 180;
    const t = releasedAt ? (Date.now() - releasedAt) / 1000 : 0;
    const { creep, psi } = coneSweep(plan, t, sign);
    if (frame.current) {
      frame.current.position.set(BOARD.xTop, boardHeight(deg), z);
      frame.current.rotation.set(0, 0, -th);
    }
    if (yaw.current) {
      yaw.current.position.set(BOARD.start - 0.25 + creep, 0, 0);
      yaw.current.rotation.set(0, psi, 0);
    }
    if (spin.current) spin.current.rotation.set(0, (slant * (psi - sign * -0.3)) / d.r, 0);
  });
  return (
    <group ref={frame} onPointerDown={onTap}>
      <group ref={yaw}>
        <group position={[slant * 0.55, 0.006, 0]} scale={[1.7, 1, 0.8]}>
          <Blob r={0.36} />
        </group>
        <group rotation={[0, 0, Math.PI / 2 + alpha]}>
          <group ref={spin}>
            <group position={[0, -d.h / 2, 0]}>
              <SolidModel kind="kerucut" size={S} anchor="center" xray={false} />
              <Line points={[[0, d.h / 2, 0], [d.r * 1.01, -d.h / 2, 0]]} color={INK3} lineWidth={1.6} transparent opacity={0.5} />
              <Line points={[[0, d.h / 2, 0], [-d.r * 1.01, -d.h / 2, 0]]} color={INK3} lineWidth={1.6} transparent opacity={0.5} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};
