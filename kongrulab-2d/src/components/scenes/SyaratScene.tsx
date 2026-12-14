import React, { useEffect } from 'react';
import { PlaneCanvas } from '../canvas/PlaneCanvas';
import { clearAnims, frameSyarat } from '../../store/syaratStore';
import { SyaratBoard } from './syarat/SyaratBoard';

/* Modul 2 — Lab Uji Dalil Kekongruenan Segitiga (canvas). */
export const SyaratScene: React.FC = () => {
  useEffect(() => {
    frameSyarat();
    return () => clearAnims();
  }, []);
  return (
    <PlaneCanvas>
      <SyaratBoard />
    </PlaneCanvas>
  );
};
