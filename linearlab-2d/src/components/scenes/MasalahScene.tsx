import React, { useEffect, useRef } from 'react';
import { animateBoardView, getLinear } from '../../store/linearStore';
import { MasalahDerived, setStage, useMasalah, useModel } from '../../store/modelStore';
import { PlaneCanvas } from '../canvas/PlaneCanvas';
import { MasalahGraph } from './masalah/MasalahGraph';
import { StoryOverlay } from './masalah/StoryStage';
import { fitView, framePoints, graphEquations, graphInsets } from './masalah/artModel';

/* ============================================================================
 * Modul 3 — Studio Pemodelan & Masalah Sehari-hari.
 * The fullscreen canvas shows the story as a 2D illustration (steps 1–2) and
 * blends to the Cartesian graph of the student's own equations once they are
 * assembled; after solving, the answer is drawn back into the illustration.
 * ========================================================================== */

/** Switches the canvas view at the natural moments of the 3-step flow. */
function useStageAutomation(d: MasalahDerived) {
  const prev = useRef({ id: d.id, assembled: d.assembled, step: d.step, solved: d.solved });
  useEffect(() => {
    const p = prev.current;
    prev.current = { id: d.id, assembled: d.assembled, step: d.step, solved: d.solved };
    if (p.id !== d.id) return; // scenario switches pick their own view (selectScenario)
    if (d.solved && !p.solved) {
      // the graph method ends on the graph (with a shortcut to the illustration)
      if (d.progress.method !== 'grafik') setStage('ilustrasi');
      return;
    }
    if ((d.assembled && !p.assembled) || (d.step === 3 && p.step !== 3 && !d.solved)) setStage('grafik');
  }, [d.id, d.assembled, d.step, d.solved, d.progress.method]);
}

/** Frames the drawn lines and their intersection whenever the graph is shown or changes. */
function useAutoFrame(d: MasalahDerived, active: boolean) {
  const frameNonce = useModel((s) => s.frameNonce);
  const eqs = graphEquations(d);
  const key = eqs.map((e) => (e ? `${e.a},${e.b},${e.c}` : '-')).join('|');
  const sol = d.analysis?.type === 'unique' ? d.analysis.solution : null;
  const latest = useRef({ eqs, sol });
  latest.current = { eqs, sol };
  // the board window is shared by all modules: give back the one we found when leaving
  const framed = useRef(false);
  useEffect(() => {
    const before = getLinear().view;
    return () => {
      if (framed.current) animateBoardView(before);
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    const pts = framePoints(latest.current.eqs, latest.current.sol);
    if (!pts.length) return;
    framed.current = true;
    const { plane, inspectorOpen, showHud } = getLinear();
    animateBoardView(fitView(pts, plane, graphInsets(plane, inspectorOpen && showHud)));
  }, [active, key, frameNonce]);
}

export const MasalahScene: React.FC = () => {
  const d = useMasalah();
  const stage = useModel((s) => s.stage);
  useStageAutomation(d);
  useAutoFrame(d, stage === 'grafik');
  return (
    <PlaneCanvas interactive={stage === 'grafik'} overlay={<StoryOverlay d={d} stage={stage} />}>
      <MasalahGraph d={d} />
    </PlaneCanvas>
  );
};
