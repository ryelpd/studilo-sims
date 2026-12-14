import React, { useEffect } from 'react';
import { setOverlaySupport } from '../../../store/uiStore';
import { useElektro } from '../../../store/elektroStore';
import { OerstedLab } from './elektro/OerstedLab';
import { ElektromagnetLab } from './elektro/ElektromagnetLab';
import { LorentzLab } from './elektro/LorentzLab';
import { MotorLab } from './elektro/MotorLab';

/* ============================================================================
 * Modul 2 — Elektromagnet & Gaya Lorentz. One sub-lab is mounted at a time.
 * ========================================================================== */

const FLAT = 'Kaidah telapak tangan kanan: ibu jari = arus I, empat jari = medan B, dorongan telapak = gaya F';

function useOverlayHints() {
  const sub = useElektro((s) => s.sub);
  const conductor = useElektro((s) => s.conductor);
  const mode2b = useElektro((s) => s.mode2b);
  const mode2c = useElektro((s) => s.mode2c);
  useEffect(() => {
    if (sub === '2a')
      setOverlaySupport('elektro', {
        fieldLines: 'Garis gaya magnet B di sekitar penghantar berarus',
        rightHand:
          conductor === 'loop' || conductor === 'solenoida'
            ? 'Kaidah genggaman tangan kanan: lipatan jari = arah arus, ibu jari = arah B (kutub U)'
            : 'Kaidah genggaman tangan kanan: ibu jari = arah arus I, lipatan jari = arah B',
      });
    else if (sub === '2b')
      setOverlaySupport(
        'elektro',
        mode2b === 'eksperimen'
          ? {
              fieldLines: 'Garis gaya elektromagnet (seperti magnet batang)',
              rightHand: 'Genggaman tangan kanan: lipatan jari = arus lilitan, ibu jari = kutub U',
              xray: 'Magnet elementer (domain) di dalam inti besi',
            }
          : mode2b === 'relai'
            ? { fieldLines: 'Garis gaya kumparan relai', xray: 'Bedah relai: kumparan, jangkar, kontak' }
            : mode2b === 'katrol'
              ? { fieldLines: 'Medan magnet pengangkat', xray: 'Bedah magnet pengangkat: kumparan + inti besi' }
              : { xray: 'Bedah bel listrik: kumparan, jangkar, kontak pemutus' },
      );
    else if (sub === '2c')
      setOverlaySupport(
        'elektro',
        mode2c === 'rel'
          ? { fieldLines: 'Medan B di antara kutub magnet ladam', rightHand: FLAT }
          : mode2c === 'motor'
            ? { fieldLines: 'Medan B antar-kutub motor', rightHand: FLAT, xray: 'Bedah motor DC: kumparan, komutator, sikat' }
            : mode2c === 'speaker'
              ? { fieldLines: 'Medan radial di celah magnet speaker', xray: 'Potongan speaker: magnet, kumparan suara, membran' }
              : { fieldLines: 'Medan B antar-kutub galvanometer', rightHand: FLAT, xray: 'Bedah galvanometer: kumparan putar, pegas, jarum' },
      );
    else
      setOverlaySupport('elektro', {
        fieldLines: 'Garis gaya magnet koin',
        rightHand: FLAT,
        xray: 'Sorot lapisan email: bagian tembaga yang terkelupas menyala',
      });
  }, [sub, conductor, mode2b, mode2c]);
}

export const ElektroScene: React.FC = () => {
  const sub = useElektro((s) => s.sub);
  useOverlayHints();
  return (
    <>
      {sub === '2a' && <OerstedLab />}
      {sub === '2b' && <ElektromagnetLab />}
      {sub === '2c' && <LorentzLab />}
      {sub === '2d' && <MotorLab />}
    </>
  );
};
