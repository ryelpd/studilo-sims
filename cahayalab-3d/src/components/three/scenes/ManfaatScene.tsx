import React, { useEffect } from 'react';
import { SceneCamera } from '../Viewport';
import { Classroom, TABLE_TOP } from '../kit/props';
import { setRoom } from '../../../store/uiStore';
import { useManfaat } from '../../../store/manfaatStore';
import { PeriskopStation } from './manfaat/PeriskopStation';
import { SpionStation } from './manfaat/SpionStation';
import { LupStation } from './manfaat/LupStation';
import { MatahariStation } from './manfaat/MatahariStation';

/* ============================================================================
 * Modul 4 — Bengkel Pemanfaatan Cahaya Sehari-hari (TP 5): four stations,
 * one at a time on the kid table (station 4 moves out into the school garden).
 * ========================================================================== */

const T = TABLE_TOP;

export const ManfaatScene: React.FC = () => {
  const station = useManfaat((s) => s.station);
  const part = useManfaat((s) => s.part);
  const viewOpen = useManfaat((s) => s.viewOpen);

  // PRD: bright room for mirrors, periscope and the magnifier; the torch reads best in the dark
  useEffect(() => {
    setRoom(station === 'spion' && part === 'senter' ? 'gelap' : 'terang');
  }, [station, part]);

  return (
    <>
      {station === 'periskop' && (
        <>
          <SceneCamera target={[viewOpen ? -0.16 : 0.12, T + 0.26, 0]} dir={[0.1, 0.3, 1]} fit={viewOpen ? [1.95, 0.8] : [1.35, 0.62]} minDistance={0.5} maxDistance={8} />
          <Classroom />
          <PeriskopStation />
        </>
      )}
      {station === 'spion' && (
        <>
          {part === 'spion' ? (
            <SceneCamera target={[-0.6, T + 0.14, -0.16]} dir={[-0.42, 0.78, 1]} fit={[1.3, 1.3]} minDistance={0.5} maxDistance={8} />
          ) : (
            <SceneCamera target={[0.52, T + 0.22, 0.12]} dir={[-0.15, 0.32, 1]} fit={[1.05, 0.62]} minDistance={0.5} maxDistance={8} />
          )}
          <Classroom />
          <SpionStation />
        </>
      )}
      {station === 'lup' && (
        <>
          <SceneCamera target={[0.0, T + 0.04, 0.04]} dir={[0.08, 1.0, 0.8]} fit={[0.7, 0.36]} minDistance={0.25} maxDistance={6} />
          <Classroom />
          <LupStation />
        </>
      )}
      {station === 'matahari' && (
        <>
          <SceneCamera target={[-0.08, T + 0.46, 0]} dir={[0.16, 0.32, 1]} fit={[2.25, 1.6]} minDistance={0.5} maxDistance={9} />
          <MatahariStation />
        </>
      )}
    </>
  );
};
