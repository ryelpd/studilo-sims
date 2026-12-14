import React, { useState } from 'react';
import { Stage, useFrame } from '../canvas/Stage';
import { useUi } from '../../store/uiStore';
import { clock, usePartikel } from '../../store/partikelStore';
import { BandingView, PartikelDefs, WORLD } from './partikel/Banding';
import { SifatView } from './partikel/Sifat';

/* Modul 1 — Lab Partikel: unsur, senyawa & campuran (makro + mikro). */
export const PartikelScene: React.FC = () => {
  const s = usePartikel((x) => x);
  const micro = useUi((u) => u.microView);
  const [t, setT] = useState(0);
  useFrame((_dt, tt) => setT(tt));
  const now = clock();
  return (
    <Stage world={WORLD}>
      <PartikelDefs />
      {s.view === 'banding' ? <BandingView s={s} now={now} t={t} micro={micro} /> : <SifatView s={s} now={now} t={t} micro={micro} />}
    </Stage>
  );
};
