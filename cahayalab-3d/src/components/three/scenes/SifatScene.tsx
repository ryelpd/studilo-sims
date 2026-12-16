import React from 'react';
import { Classroom } from '../kit/props';
import { useSifat } from '../../../store/sifatStore';
import { MataLab } from './sifat/MataLab';
import { StationLab } from './sifat/StationLab';

/* Modul 1 — Lab Penglihatan & Pembuktian Sifat Cahaya */
export const SifatScene: React.FC = () => {
  const sub = useSifat((s) => s.sub);
  return (
    <>
      <Classroom />
      {sub === '1a' ? <MataLab /> : <StationLab />}
    </>
  );
};
