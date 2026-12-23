import React from 'react';
import { Stage } from '../canvas/Stage';
import { MEJA_BG } from '../kit/Meja';
import { ACC, H, INK, ISI, W } from '../kit/token';
import { Judul, Lembar, Selotip, Teks } from '../kit/lembar';
import { AlasDaftar, AlasDiagram, AlasTabel, DaftarView, DiagramView, TabelView, banyakSel, sel, slotDaftar, slotTabel } from '../kit/data';
import { Benda3D, tengah, type Pose3 } from '../three/Benda3D';
import { Depan, Hiasan } from '../three/Rak3D';
import { AlasKertas } from '../three/Panggung3D';
import { Petunjuk } from './meja';
import { hiasan } from './BendaScene';
import { NAMA, sorotan } from '../../math/data';
import { kumpulanSurvei, pilihSuara, setSurveiTab, suara, survei } from '../../store/labStore';

/* Module 4: every child taps a big 3D object; the vote flies into all three papers at once. */

const WORLD = { w: W, h: H };
const TEMPAT: Record<number, Array<[number, number]>> = {
  2: [[265, 330], [265, 710]],
  3: [[142, 330], [390, 330], [266, 710]],
  4: [[142, 330], [390, 330], [142, 710], [390, 710]],
};
const BESAR = 1.95;

const Tiga: React.FC = () => {
  const s = survei.use((x) => x);
  const m = kumpulanSurvei(s);
  const counts = suara(s);
  const n = m.cats.length;
  const R = banyakSel(counts);
  const besar = (c: number): Pose3 => tengah(m.cats[c], ...TEMPAT[n][c], BESAR);
  const tujuan = (c: number, i: number): Pose3 => {
    if (s.tab === 'daftar') {
      const q = slotDaftar(n, R, c, i);
      return tengah(m.cats[c], q.x, q.y, q.size / 100);
    }
    if (s.tab === 'tabel') return { ...slotTabel(n, c), s: 0.2 };
    const q = sel(n, R, 'tegak', c, i);
    return tengah(m.cats[c], q.x, q.y, (q.size / 100) * 0.82);
  };
  return (
    <>
      <AlasKertas />
      {m.cats.map((k, c) => (
        <Benda3D key={k} id={k} to={besar(c)} lompat={counts[c]} />
      ))}
      {/* only the newest votes are still objects */}
      {s.votes.map((c, v) => (v < s.votes.length - 5 ? null : <Benda3D key={`${s.tpl}${v}`} id={m.cats[c]} from={besar(c)} to={tujuan(c, s.votes.slice(0, v).filter((x) => x === c).length)} hilang />))}
      {s.tab === 'diagram' &&
        hiasan(s.lensa, counts).map(({ c, id }) => {
          const q = sel(n, R, 'tegak', c, counts[c]);
          return (
            <Depan key={`${id}${c}`} x={q.x} y={q.y}>
              <Hiasan id={id} x={0} y={0} s={(q.size / 100) * 0.76} />
            </Depan>
          );
        })}
    </>
  );
};

const Atas: React.FC = () => {
  const s = survei.use((x) => x);
  const m = kumpulanSurvei(s);
  const counts = suara(s);
  const n = m.cats.length;
  const baru = s.votes.length && !s.lensa ? s.votes[s.votes.length - 1] : null;
  const view = { cats: m.cats, counts, baru };
  return (
    <>
      <Petunjuk text="Ketuk pilihanmu!" />
      <Judul x={ISI.x} y={160} text={m.judul} />
      <Teks x={ISI.x + ISI.w} y={160} anchor="end" size={26} weight={700} color={ACC}>
        {s.votes.length ? `${s.votes.length} anak` : ''}
      </Teks>
      {s.tab === 'daftar' && <DaftarView {...view} />}
      {s.tab === 'tabel' && <TabelView {...view} />}
      {s.tab === 'diagram' && <DiagramView {...view} arah="tegak" lit={sorotan(s.lensa, counts)} />}
      {m.cats.map((k, c) => {
        const [x, y] = TEMPAT[n][c];
        const w = NAMA[k].length * 17 + 60;
        return (
          <g key={k} onClick={() => pilihSuara(c)} role="button" aria-label={`Pilih ${NAMA[k]}`} style={{ cursor: 'pointer' }}>
            <rect x={x - 118} y={y - 130} width={236} height={310} fill="transparent" />
            <rect x={x - w / 2} y={y + 108} width={w} height={56} rx={6} fill="#fff" filter="url(#kartu-shadow)" />
            <Teks x={x} y={y + 137} size={29} weight={700} color={INK}>
              {NAMA[k]}
            </Teks>
          </g>
        );
      })}
    </>
  );
};

/** What is printed on the paper, below the 3D objects. */
const Cetak: React.FC = () => {
  const s = survei.use((x) => x);
  const counts = suara(s);
  if (s.tab === 'daftar') return <AlasDaftar n={counts.length} />;
  if (s.tab === 'tabel') return <AlasTabel n={counts.length} />;
  return <AlasDiagram counts={counts} arah="tegak" lit={sorotan(s.lensa, counts)} hitung={s.lensa === 'total' ? s.hitung || -1 : 0} />;
};

export const SurveiScene: React.FC = () => {
  const tab = survei.use((s) => s.tab);
  return (
    <Stage
      world={WORLD}
      bg={MEJA_BG()}
      back={
        <>
        <Lembar
          tabs={[
            { id: 'daftar', label: 'Daftar' },
            { id: 'tabel', label: 'Tabel & Turus' },
            { id: 'diagram', label: 'Diagram' },
          ]}
          active={tab}
          onTab={setSurveiTab}
        />
        <Cetak />
        </>
      }
      tiga={<Tiga />}
    >
      <Atas />
      <Selotip />
    </Stage>
  );
};
