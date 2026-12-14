import React from 'react';
import { Stage } from '../canvas/Stage';
import { useSpiro } from '../../store/spiroStore';
import { FreqLab } from './spiro/FreqLab';
import { SpiroLab } from './spiro/SpiroLab';

/* Modul 2 — Lab Frekuensi & Spirometer Sederhana (2A / 2B). */

const WORLD = { w: 1600, h: 1000 };

export const SpiroScene: React.FC = () => {
  const sub = useSpiro((s) => s.sub);
  return <Stage world={WORLD}>{sub === 'freq' ? <FreqLab /> : <SpiroLab />}</Stage>;
};
