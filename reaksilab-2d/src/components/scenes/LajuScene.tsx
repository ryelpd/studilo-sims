import React, { useEffect } from 'react';
import { Stage, useFrame } from '../canvas/Stage';
import { useUi } from '../../store/uiStore';
import { tick, updateHint, useLaju } from '../../store/lajuStore';
import { reactionOf } from '../../science/laju';
import { BenchShadow, LabBackdrop, StandItem } from '../kit/LabBench';
import { WORLD } from './laju/geom';
import { Rig, RigStand } from './laju/Rig';
import { DragGhost, Shelf } from './laju/Shelf';
import { Stopwatch } from './laju/Stopwatch';
import { ChartCard, Whiteboard } from './laju/ChartCard';
import { RigPill, RigSign, Toast } from './laju/InfoCard';
import { LensLegend, ParticleLens } from './laju/ParticleLens';

/* ============================================================================
 * Modul 4 — Lab Kinetika & Praktikum Terkontrol Laju Reaksi (PRD §3 M4).
 * Dual-beaker fair test on the shared lab bench: reagents on the wall shelf
 * (drag & drop onto the flasks) → Wadah A (left) and Wadah B (right, mirrored):
 * erlenmeyer on a hot plate, gas syringe held by a retort-stand clamp → one
 * "Mulai Reaksi Bersamaan" with one stopwatch on the bench → dual real-time
 * chart on the wall data-logger monitor, results / particle diagrams on the
 * whiteboard. Lensa Molekul: particle collisions per flask (round lenses
 * above the flasks), energy distribution / Ea hill diagram on the board.
 * ========================================================================== */

const Loop: React.FC = () => {
  const phase = useLaju((s) => s.phase);
  useFrame((dt) => tick(dt), phase === 'dropping' || phase === 'running');
  return null;
};

export const LajuScene: React.FC = () => {
  const micro = useUi((s) => s.micro);
  const factor = useLaju((s) => s.independent_variable);
  useEffect(() => updateHint(), []);
  return (
    <Stage world={WORLD}>
      <Loop />
      <LabBackdrop />
      <Shelf />
      {/* wall: data-logger monitor, whiteboard, station signs */}
      <ChartCard />
      <Whiteboard />
      {!micro && (
        <>
          <RigSign id="a" />
          <RigSign id="b" />
        </>
      )}
      {/* back of the worktop */}
      <BenchShadow cx={668} y={712} w={56} />
      <StandItem set="m4-meja" id="botol_semprot" cx={668} bottom={712} size={118} />
      <RigStand id="a" />
      <RigStand id="b" />
      <Rig id="a" />
      <Rig id="b" />
      <Stopwatch />
      <BenchShadow cx={948} y={846} w={118} />
      <StandItem set="m4-meja" id="kacamata" cx={948} bottom={846} size={124} />
      {/* bench-front read-out plates */}
      <RigPill id="a" />
      <RigPill id="b" />
      {micro && (
        <>
          <ParticleLens id="a" />
          <ParticleLens id="b" />
          <LensLegend x={598} y={872} reaction={reactionOf(factor)} />
        </>
      )}
      <Toast />
      <DragGhost />
    </Stage>
  );
};
