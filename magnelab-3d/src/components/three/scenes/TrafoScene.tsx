import React, { useEffect } from 'react';
import { syncOverlays, useTrafo } from '../../../store/trafoStore';
import { Bengkel } from './trafo/Bengkel';
import { TransmisiDiorama } from './trafo/Transmisi';
import { AdaptorDiorama } from './trafo/Adaptor';
import { LorentzRig } from './trafo/Lorentz';
import { KompasTable } from './trafo/Kompas';

/* Modul 4 — Transformator & Kasus Nyata: 4A Bengkel Transformator, 4B Guided Problem Sandbox (4 cases). */
export const TrafoScene: React.FC = () => {
  const sub = useTrafo((s) => s.sub);
  const kase = useTrafo((s) => s.kase);
  useEffect(() => {
    syncOverlays();
  }, [sub, kase]);
  if (sub === '4a') return <Bengkel />;
  if (kase === 'transmisi') return <TransmisiDiorama />;
  if (kase === 'adaptor') return <AdaptorDiorama />;
  if (kase === 'lorentz') return <LorentzRig />;
  return <KompasTable />;
};
