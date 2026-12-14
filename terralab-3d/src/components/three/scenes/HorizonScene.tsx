import React, { useEffect } from 'react';
import { Line } from '@react-three/drei';
import { SceneCamera, type CameraGoal } from '../Viewport';
import { Label3D } from '../Label3D';
import { aimLens, pickHorizon, setHorizon, useHorizon } from '../../../store/horizonStore';
import { useUi } from '../../../store/uiStore';
import type { HorizonId } from '../../../science/horizons';
import { Monolith, PROFILE, TOTAL, bandMid } from './horizon/Monolith';
import { LENS_R, Magnifier, justDragged, lensHome, lensWorld } from './horizon/Magnifier';
import { A_TOP, BASE, DW, MicroDiorama, O_TOP } from './horizon/MicroDiorama';

/* ============================================================================
 * Modul 2 — Bedah Horizon & Jaring Kehidupan Organisme Tanah (TP 4 & TP 7)
 *  2A: large O-A-B-C-R monolith with vegetation and exposed roots; click a
 *      horizon to inspect it, exploded view pulls the slabs apart.
 *  2B: hand magnifier over horizons O/A of a smaller monolith → magnified
 *      micro-diorama of soil organisms and the nutrient cycle, with what-if
 *      disturbances. The global "Kaca Pembesar" zooms into the diorama.
 * ========================================================================== */

export const HorizonScene: React.FC = () => {
  const sub = useHorizon((s) => s.sub);
  const lens = useUi((s) => s.lens);
  useEffect(() => {
    if (lens && sub === '2a') setHorizon({ sub: '2b' });
  }, [lens, sub]);
  return sub === '2a' ? <Profile2A /> : <Micro2B lens={lens} />;
};

/* ------------------------------------------------------------------ 2A --- */

const W2A = 6.4;
const D2A = 3;

const Profile2A: React.FC = () => {
  const horizon = useHorizon((s) => s.horizon);
  const explode = useHorizon((s) => s.explode);
  const roots = useHorizon((s) => s.roots);
  let goal: CameraGoal;
  if (horizon) {
    const i = PROFILE.findIndex((p) => p.id === horizon);
    const t = PROFILE[i].t;
    goal = { target: [1.8, bandMid(i, explode), D2A / 2], dir: [0.22, 0.16, 1], fit: [W2A + 4.6, Math.max(3.4, t * 2.6)] };
  } else {
    goal = explode
      ? { target: [0.5, (TOTAL + 2.2 + 2.3) / 2 + 0.1, 0], dir: [0.34, 0.2, 1], fit: [W2A + 4.4, TOTAL + 2.2 + 5.4] }
      : { target: [0.5, (TOTAL + 2.3) / 2, 0], dir: [0.34, 0.2, 1], fit: [W2A + 4.4, TOTAL + 5.6] };
  }
  return (
    <group>
      <SceneCamera {...goal} />
      <Monolith width={W2A} depth={D2A} explode={explode} highlight={horizon} dimOthers={!!horizon} onPick={(id) => pickHorizon(id)} roots={roots} labels="full" ruler />
    </group>
  );
};

/* ------------------------------------------------------------------ 2B --- */

const MONO = { position: [-3.85, 0, 0.2] as [number, number, number], scale: 0.6, W: 4.6, D: 2.4 };
const DIO_X = 1.95;

const Micro2B: React.FC<{ lens: boolean }> = ({ lens }) => {
  const lensOn = useHorizon((s) => s.lensOn);
  const lensPos = useHorizon((s) => s.lensPos);
  const goal: CameraGoal = lens
    ? lensOn === 'O'
      ? { target: [DIO_X, 2.8, 0.3], dir: [0.1, 0.2, 1], fit: [DW + 1.6, 6.0] }
      : { target: [DIO_X, 2.2, 0.3], dir: [0.1, 0.16, 1], fit: [DW + 1.6, 6.0] }
    : { target: [-0.15, 2.2, 0], dir: [0.14, 0.2, 1], fit: [12.2, 7.2] };
  // connector from the lens rim to the focused band of the diorama
  const c = lensWorld(lensPos ?? lensHome(lensOn, MONO.W), MONO, MONO.D / 2 + 0.5);
  const r = LENS_R * MONO.scale;
  const [y0, y1] = lensOn === 'O' ? [A_TOP, O_TOP] : [BASE, A_TOP];
  const left = DIO_X - DW / 2 - 0.02;
  const zf = 0.9;
  return (
    <group>
      <SceneCamera {...goal} />
      <group position={MONO.position} scale={MONO.scale}>
        <Monolith
          width={MONO.W}
          depth={MONO.D}
          onPick={(id: HorizonId) => {
            if ((id === 'O' || id === 'A') && !justDragged()) aimLens(id);
          }}
          labels={lens ? 'none' : 'short'}
          seed={33}
        />
        <Magnifier W={MONO.W} D={MONO.D} label={!lens} />
      </group>
      <Line points={[[c.x + r * 0.7, c.y + r * 0.7, c.z], [left, y1, zf]]} color="#c58a2b" lineWidth={1.2} dashed dashSize={0.1} gapSize={0.07} transparent opacity={0.6} />
      <Line points={[[c.x + r * 0.7, c.y - r * 0.7, c.z], [left, y0, zf]]} color="#c58a2b" lineWidth={1.2} dashed dashSize={0.1} gapSize={0.07} transparent opacity={0.6} />
      <MicroDiorama position={[DIO_X, 0, 0]} />
      {!lens && <Label3D position={[DIO_X, O_TOP + 1.95, 0]} side="center" title={`Perbesaran Horizon ${lensOn} · ± 50×`} sub={lensOn === 'O' ? 'serasah, pengurai, serangga tanah' : 'agregat, pori, akar, cacing, mikroba'} color="#92400e" small />}
    </group>
  );
};
