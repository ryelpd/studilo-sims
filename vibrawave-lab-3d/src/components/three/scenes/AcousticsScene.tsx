import React from 'react';
import { useVibra } from '../../../store/VibraContext';
import { VacuumBellScene } from './VacuumBellScene';
import { AirColumnScene, MediumRaceScene, SpectrumSpeakerScene, TuningForksScene } from './acousticsLabs';

export const AcousticsScene: React.FC = () => {
  const { acousticsLab } = useVibra();

  return (
    <group>
      {acousticsLab === 'vakum' && <VacuumBellScene />}
      {acousticsLab === 'medium' && <MediumRaceScene />}
      {acousticsLab === 'spektrum' && <SpectrumSpeakerScene />}
      {acousticsLab === 'garpu' && <TuningForksScene />}
      {acousticsLab === 'kolom' && <AirColumnScene />}
    </group>
  );
};
