import React, { useEffect } from 'react';
import { setRoom } from '../../../store/uiStore';
import { useWarna } from '../../../store/warnaStore';
import { PrismBench } from './warna/PrismBench';
import { RainbowField } from './warna/RainbowField';
import { NewtonDiscBench } from './warna/NewtonDisc';
import { ColorObjectsBench } from './warna/ColorObjects';

/* ============================================================================
 * Modul 3 — Lab Prisma Pelangi & Rahasia Warna Benda (TP 4).
 *  3A Penguraian Cahaya: Prisma Kaca (gelap) · Pelangi Alami (terang, luar
 *     ruangan) · Cakram Newton (terang)
 *  3B Mengapa Benda Tampak Berwarna? (gelap): senter + roda filter warna,
 *     apel, daun, balok biru, kertas putih, model mata
 * ========================================================================== */

export const WarnaScene: React.FC = () => {
  const sub = useWarna((s) => s.sub);
  const act = useWarna((s) => s.act);
  const station = sub === 'benda' ? 'benda' : act;

  // suggest the room each experiment works best in (students can still flip it)
  useEffect(() => {
    setRoom(station === 'prisma' || station === 'benda' ? 'gelap' : 'terang');
  }, [station]);

  return (
    <>
      {station === 'prisma' && <PrismBench />}
      {station === 'pelangi' && <RainbowField />}
      {station === 'newton' && <NewtonDiscBench />}
      {station === 'benda' && <ColorObjectsBench />}
    </>
  );
};
