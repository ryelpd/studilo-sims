import React, { useEffect } from 'react';
import { LabBench } from '../kit/Props';
import { setOverlaySupport } from '../../../store/uiStore';
import { useKutub } from '../../../store/kutubStore';
import { InteraksiLab } from './kutub/InteraksiLab';
import { GantungLab } from './kutub/GantungLab';
import { PotongLab } from './kutub/PotongLab';
import { BahanLab } from './kutub/BahanLab';
import { DomainLab } from './kutub/DomainLab';
import { BumiLab } from './kutub/BumiLab';

/* ============================================================================
 * Modul 1 — Lab Kutub Magnet, Pembuatan Magnet & Kemagnetan Bumi (TP 1–3)
 *  1A Sifat kutub: interaksi (2 magnet + kompas mini + serbuk besi),
 *     magnet gantung, potong magnet, uji sifat bahan
 *  1B Membuat & menghilangkan magnet (magnet elementer, X-ray)
 *  1C Globe kemagnetan Bumi (cutaway, magnetosfer, deklinasi/inklinasi)
 * ========================================================================== */

export const KutubScene: React.FC = () => {
  const sub = useKutub((s) => s.sub);
  const mode = useKutub((s) => s.mode);
  const method = useKutub((s) => s.method);

  useEffect(() => {
    if (sub === '1a') {
      const hints: Record<typeof mode, Parameters<typeof setOverlaySupport>[1]> = {
        interaksi: { fieldLines: 'Serbuk besi di atas pelat & garis gaya di sekitar kedua magnet' },
        gantung: { fieldLines: 'Garis gaya magnet gantung & arah medan magnet Bumi' },
        potong: { fieldLines: 'Garis gaya setiap potongan magnet', xray: 'Magnet elementer tetap searah di setiap potongan' },
        bahan: { fieldLines: 'Garis gaya magnet & arah gaya pada sampel' },
      };
      setOverlaySupport('kutub', hints[mode]);
    } else if (sub === '1b') {
      setOverlaySupport('kutub', {
        xray: 'Magnet elementer (domain) di dalam batang',
        fieldLines: 'Garis gaya di sekitar batang yang menjadi magnet',
        ...(method === 'dc' ? { rightHand: 'Kaidah tangan kanan pada kumparan (sakelar tertutup)' } : {}),
      });
    } else {
      setOverlaySupport('kutub', { fieldLines: 'Garis gaya magnet Bumi, magnetosfer & angin matahari', xray: 'Bumi tembus pandang: magnet batang imajiner di intinya' });
    }
  }, [sub, mode, method]);

  if (sub === '1c') return <BumiLab />;
  return (
    <>
      <LabBench width={sub === '1b' ? 9.5 : 9} />
      {sub === '1a' && mode === 'interaksi' && <InteraksiLab />}
      {sub === '1a' && mode === 'gantung' && <GantungLab />}
      {sub === '1a' && mode === 'potong' && <PotongLab />}
      {sub === '1a' && mode === 'bahan' && <BahanLab />}
      {sub === '1b' && <DomainLab />}
    </>
  );
};
