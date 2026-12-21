import React from 'react';
import { useSusun } from '../../store/susunStore';
import { StudioSusun } from './susun/StudioSusun';
import { GuntingAjaib } from './susun/GuntingAjaib';

/** Modul 3 Susun & Urai: 3A Studio Susun (tangram) · 3B Meja Gunting Ajaib. */
export const SusunScene: React.FC = () => {
  const lab = useSusun((s) => s.lab);
  return lab === 'studio' ? <StudioSusun /> : <GuntingAjaib />;
};
