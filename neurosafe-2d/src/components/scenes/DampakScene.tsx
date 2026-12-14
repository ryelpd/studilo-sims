import React from 'react';
import { Stage, useFrame } from '../canvas/Stage';
import { getDampak, profileOf, setDampak, useDampak } from '../../store/dampakStore';
import { WEEKS } from '../../science/dampak';
import { BodyScanner } from './dampak/BodyScanner';
import { OrganChart, PsychCard, SocialCard } from './dampak/ImpactCards';
import { Comparator } from './dampak/Comparator';

/* ============================================================================
 * Modul 3 — Simulator Dampak Fisiologis, Psikologis & Sosial.
 *  - Pemindai Tubuh & Pikiran: zat × lama paparan → organ, ekspresi, sosial.
 *  - Komparator Dosis & Risiko: medis terkontrol vs penyalahgunaan.
 * ========================================================================== */

const Player: React.FC = () => {
  const playing = useDampak((s) => s.playing);
  useFrame((dt) => {
    const s = getDampak();
    if (s.view === 'pemindai') {
      const t = Math.min(1, s.t + dt / 9);
      setDampak({ t, playing: t < 1 });
    } else {
      const week = Math.min(WEEKS, s.week + dt * 1.2);
      setDampak({ week, playing: week < WEEKS });
    }
  }, playing);
  return null;
};

export const DampakScene: React.FC = () => {
  const view = useDampak((s) => s.view);
  const profile = useDampak(profileOf);
  const t = useDampak((s) => s.t);
  const week = useDampak((s) => s.week);
  return (
    <Stage world={{ w: 1600, h: 1000 }}>
      <Player />
      {view === 'pemindai' ? (
        <g>
          <BodyScanner profile={profile} t={t} />
          <OrganChart profile={profile} t={t} />
          <PsychCard profile={profile} t={t} />
          <SocialCard profile={profile} t={t} />
        </g>
      ) : (
        <Comparator week={week} />
      )}
    </Stage>
  );
};
