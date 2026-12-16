import React, { useEffect } from 'react';
import { SceneCamera } from '../Viewport';
import { Classroom, TABLE_TOP } from '../kit/props';
import { setRoom } from '../../../store/uiStore';
import { useBayangan } from '../../../store/bayanganStore';
import { ShadowStage } from './bayangan/ShadowStage';
import { SunYard } from './bayangan/SunYard';
import { MirrorRoom } from './bayangan/MirrorRoom';

/* ============================================================================
 * Modul 2 — Studio Bayangan & Eksperimen Cermin.
 *  2A Panggung Bayangan: 1 jarak benda–senter (dark room), 2 matahari pagi–
 *     siang–sore (school yard, bright), 3 jenis bahan benda (dark room)
 *  2B Ruang Cermin: datar / cembung / cekung (bright room)
 * ========================================================================== */

export const BayanganScene: React.FC = () => {
  const sub = useBayangan((s) => s.sub);
  const exp = useBayangan((s) => s.exp);
  const station = sub === 'b' ? 'cermin' : exp;

  useEffect(() => {
    setRoom(station === 'jarak' || station === 'bahan' ? 'gelap' : 'terang');
  }, [station]);

  if (station === 'matahari')
    return (
      <>
        <SceneCamera target={[0, 1.3, 0.2]} dir={[0.18, 0.36, 1]} fit={[7.4, 4.5]} minDistance={2} maxDistance={14} />
        <SunYard />
      </>
    );

  if (station === 'cermin')
    return (
      <>
        <SceneCamera target={[0.02, TABLE_TOP + 0.17, -0.14]} dir={[0.5, 0.55, 1]} fit={[1.2, 0.7]} minDistance={0.6} maxDistance={6} />
        <Classroom table />
        <MirrorRoom />
      </>
    );

  return (
    <>
      <SceneCamera target={[0.02, TABLE_TOP + 0.26, 0.02]} dir={[-0.3, 0.42, 1]} fit={[1.95, 1.0]} minDistance={0.7} maxDistance={7} />
      <Classroom />
      <ShadowStage key={station} mode={station} />
    </>
  );
};
