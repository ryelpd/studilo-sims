import React from 'react';
import { Stage } from '../canvas/Stage';
import { usePisah } from '../../store/pemisahanStore';
import { UjiMetode } from './pemisahan/UjiMetode';
import { StudiKasus } from './pemisahan/StudiKasus';
import { H, W } from './pemisahan/common';

/* Modul 4 — Lab Pemisahan Campuran & Analisis Dampak (TP 5 & TP 6). */
export const PemisahanScene: React.FC = () => {
  const sub = usePisah((s) => s.sub);
  return <Stage world={WORLD}>{sub === 'uji' ? <UjiMetode /> : <StudiKasus />}</Stage>;
};

const WORLD = { w: W, h: H };
