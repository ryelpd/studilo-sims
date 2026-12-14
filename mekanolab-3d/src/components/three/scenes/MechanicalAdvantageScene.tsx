import React from 'react';
import { useMekano } from '../../../store/MekanoContext';
import { KmLeverLab } from './kmLeverLab';
import { KmInclineLab } from './kmInclineLab';
import { KmPulleyLab } from './kmPulleyLab';

/**
 * Modul 4: Lab Percobaan Keuntungan Mekanik Kuantitatif (4A Tuas | 4B Bidang Miring | 4C Katrol)
 * Seluruh instrumen bertumpu langsung di atas LabTable (y = TABLE_TOP_Y = -2.2).
 */
export const MechanicalAdvantageScene: React.FC = () => {
  const { labKmSub } = useMekano();
  if (labKmSub === 'tuas') return <KmLeverLab />;
  if (labKmSub === 'bidang_miring') return <KmInclineLab />;
  return <KmPulleyLab />;
};
