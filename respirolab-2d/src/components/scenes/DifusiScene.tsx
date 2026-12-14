import React, { useMemo } from 'react';
import { Stage } from '../canvas/Stage';
import { Pill } from '../canvas/parts';
import { computeDifusi } from '../../math/difusi';
import { useDifusi } from '../../store/difusiStore';
import { useUi } from '../../store/uiStore';
import { ALV_SET, JAR_SET, WORLD, alvLayout, jarLayout, zoneRects } from './difusi/layout';
import { getArt } from './difusi/art';
import { ZoneAlveolus } from './difusi/ZoneAlveolus';
import { ZoneJaringan } from './difusi/ZoneJaringan';
import { DifusiCanvas } from './difusi/DifusiCanvas';

/* ============================================================================
 * Modul 3 — Lab Difusi & Pertukaran Gas. Dual-zone stage: alveolus (top) and
 * tissue (bottom), or one zone filling the artboard.
 * ========================================================================== */

export const DifusiScene: React.FC = () => {
  const zone = useDifusi((s) => s.zone);
  const luas = useDifusi((s) => s.luas);
  const tebal = useDifusi((s) => s.tebal);
  const po2 = useDifusi((s) => s.po2);
  const hb = useDifusi((s) => s.hb);
  const aliran = useDifusi((s) => s.aliran);
  const running = useDifusi((s) => s.running);
  const speed = useDifusi((s) => s.speed);
  const labels = useDifusi((s) => s.labels);
  const simNonce = useDifusi((s) => s.simNonce);
  const resetNonce = useUi((s) => s.resetNonce);
  const alvArt = getArt(ALV_SET);
  const jarArt = getArt(JAR_SET);

  const res = useMemo(() => computeDifusi({ luas, tebal, po2, hb, aliran }), [luas, tebal, po2, hb, aliran]);
  const rects = useMemo(() => zoneRects(zone), [zone]);
  const alv = useMemo(() => (rects.alv && alvArt ? alvLayout(rects.alv, { luas, tebal }, alvArt) : null), [rects, luas, tebal, alvArt]);
  const jar = useMemo(() => (rects.jar && jarArt ? jarLayout(rects.jar, jarArt) : null), [rects, jarArt]);
  const missing = (rects.alv && !alv) || (rects.jar && !jar);

  return (
    <Stage
      world={WORLD}
      overlay={<DifusiCanvas alv={alv} jar={jar} res={res} running={running} speed={speed} simKey={`${zone}-${simNonce}-${resetNonce}`} />}
    >
      {alv && <ZoneAlveolus L={alv} r={res} labels={labels} />}
      {jar && <ZoneJaringan J={jar} r={res} labels={labels} />}
      {alv && jar && <Pill x={WORLD.w / 2} y={470} text="↓ jantung memompa darah kaya O₂ ke seluruh tubuh ↓" color="#9f1239" size={18} />}
      {missing && <Pill x={WORLD.w / 2} y={WORLD.h / 2} text="Ilustrasi berlapis belum tersedia (scripts/generate_layers.py difusi-…)" color="#b45309" size={22} />}
    </Stage>
  );
};
