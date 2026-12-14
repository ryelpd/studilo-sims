import React from 'react';
import { useLinear } from '../../store/linearStore';
import { PlaneCanvas } from '../canvas/PlaneCanvas';
import { GraphMethodLayer } from './metode/GraphMethodLayer';
import { SubstitutionBoard } from './metode/SubstitutionBoard';
import { EliminationBoard } from './metode/EliminationBoard';
import { CompareCard, CompareLines } from './metode/CompareBoard';
import { MetodeStyles } from './metode/Tiles';

/**
 * Modul 2 — Lab 3 Metode Penyelesaian. One SPLDV shared by every tab:
 * Grafik (Cartesian canvas + magnifier lens), Substitusi and Eliminasi
 * (algebra blocks on blank dot paper) and Bandingkan (graph + summary card).
 */
export const MetodeScene: React.FC = () => {
  const tab = useLinear((s) => s.methodTab);
  if (tab === 'substitusi' || tab === 'eliminasi') {
    return (
      <PlaneCanvas
        key="algebra"
        blank
        overlay={
          <>
            <MetodeStyles />
            {tab === 'substitusi' ? <SubstitutionBoard /> : <EliminationBoard />}
          </>
        }
      />
    );
  }
  if (tab === 'banding') {
    return (
      <PlaneCanvas
        key="banding"
        overlay={
          <>
            <MetodeStyles />
            <CompareCard />
          </>
        }
      >
        <CompareLines />
      </PlaneCanvas>
    );
  }
  return (
    <PlaneCanvas key="grafik">
      <GraphMethodLayer />
    </PlaneCanvas>
  );
};
