import React from 'react';
import { useKelompok } from '../../store/kelompokStore';
import { RakScene } from './kelompok/RakScene';
import { PodiumScene } from './kelompok/PodiumScene';

/** Modul 4: 4A Rak Kelompok (2D shelf) or 4B Podium Urutkan (3D table). */
export const KelompokScene: React.FC = () => {
  const sub = useKelompok((s) => s.sub);
  return sub === 'rak' ? <RakScene /> : <PodiumScene />;
};
