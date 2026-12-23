import React from 'react';
import { ChartColumn, Crown, Download, Equal, ListChecks, Plus, RectangleHorizontal, RectangleVertical, Rotate3d, ScanEye, Shuffle, Sigma, Star, Undo2 } from 'lucide-react';
import { Blok, Btn, Segment } from './ui';
import { Turus, stikerHref } from '../kit/data';
import { KATS, LENSA, NAMA, SURVEI, SURVEIS, TEMA, TEMAS, baca, kalimat, numberWord, spokenOf, type KatId, type Kumpulan, type Lensa } from '../../math/data';
import * as L from '../../store/labStore';
import type { ModuleId } from '../../store/uiStore';
import { simpanPoster } from '../scenes/poster';

/* The notebook holds only what is NOT already on the paper; the dock holds the themes and one main action. */

const ic = 'h-[22px] w-[22px] shrink-0';

const Pilih: React.FC<{ name: string; on: boolean; onClick: () => void; img: KatId }> = ({ name, on, onClick, img }) => (
  <button type="button" title={name} aria-label={name} aria-pressed={on} onClick={onClick} className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-[10px] transition ${on ? 'bg-[var(--mod-tint)] ring-2 ring-inset ring-[var(--mod)]' : 'hover:bg-slate-100'}`}>
    <img src={stikerHref(img)} alt="" draggable={false} className="h-11 w-11 object-contain" />
  </button>
);
const Batas = () => <span className="mx-1.5 h-9 w-px shrink-0 bg-slate-200" />;

/* ------------------------------------------------------------ notebook */
const DaftarPanel: React.FC = () => {
  const s = L.lab.use((x) => x);
  const m = L.isi(s.tema);
  const n = L.perJenis(s, 'pilah').map((x) => x.length);
  const sisa = s.items.length - s.pilah.length;
  const teks = m.cats.map((k, c) => `${NAMA[k]}: ${n[c]}`).join(', ');
  return (
    <>
      <Blok title="Masih di meja" say={sisa ? `Masih ada ${numberWord(sisa)} benda di meja` : 'Mejanya sudah rapi'}>
        <p className="pb-2 text-[17px] text-slate-700">
          <span className="mr-2 text-[40px] font-bold leading-none tabular-nums text-[var(--mod)]">{sisa}</span>
          {sisa ? 'benda belum dipilah' : 'mejanya sudah rapi'}
        </p>
      </Blok>
      <Blok title="Tulisan daftarnya" say={spokenOf(teks)}>
        <p className="pb-2 text-[19px] font-semibold leading-relaxed text-slate-800">{teks}</p>
      </Blok>
      <Blok title="Coba ini">
        <p className="pb-2 text-[17px] leading-snug text-slate-700">Ketuk gambar di daftar untuk mengembalikannya ke meja.</p>
      </Blok>
    </>
  );
};

const TabelPanel: React.FC = () => {
  const t = L.tabel.use((x) => x);
  return (
    <>
      <Blok title="Satu ikat turus" say="Satu ikat turus berisi lima. Garis kelima miring mengikat empat garis.">
        <div className="flex items-center gap-4 pb-2">
          <svg viewBox="-14 0 116 104" className="h-[92px] w-[104px] shrink-0">
            <Turus n={5} x={0} y={52} />
          </svg>
          <span className="text-[30px] font-bold text-slate-800">
            = <span className="text-[44px] text-[var(--mod)]">5</span>
          </span>
        </div>
        <p className="pb-2 text-[17px] leading-snug text-slate-700">Garis kelima miring, mengikat empat garis.</p>
      </Blok>
      <Blok title="Kolom banyaknya">
        <Segment value={t.sembunyi ? 'tutup' : 'buka'} onChange={(v) => L.setSembunyi(v === 'tutup')} options={[{ id: 'buka', label: 'Terlihat' }, { id: 'tutup', label: 'Ditutup' }]} />
        <p className="py-2 text-[17px] leading-snug text-slate-700">{t.sembunyi ? 'Hitung turusnya dulu, lalu ketuk tanda tanya.' : 'Tutup angkanya supaya anak menghitung turus dulu.'}</p>
      </Blok>
    </>
  );
};

const IKON: Record<Lensa, React.FC<{ className?: string }>> = { most: Crown, least: Star, equal: Equal, total: Sigma };
const LensaPanel: React.FC<{ lensa: Lensa | null; hitung: number; m: Kumpulan; counts: number[]; onPick: (l: Lensa) => void }> = ({ lensa, hitung, m, counts, onPick }) => {
  const { total } = baca(counts);
  const jalan = lensa === 'total' && hitung < total;
  const teks = lensa && !jalan ? kalimat(lensa, m, counts) : null;
  return (
    <>
      <Blok title="Lensa Baca Data" say={teks ? spokenOf(teks) : undefined}>
        <div className="grid grid-cols-2 gap-1.5 pb-2">
          {LENSA.map((l) => {
            const Icon = IKON[l.id];
            const on = lensa === l.id;
            return (
              <button key={l.id} type="button" disabled={!total} aria-pressed={on} onClick={() => onPick(l.id)} className={`flex h-[76px] flex-col items-center justify-center gap-1 rounded-[10px] text-[15px] font-bold transition disabled:opacity-40 ${on ? 'bg-[var(--mod)] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
                <Icon className="h-6 w-6" />
                {l.label}
              </button>
            );
          })}
        </div>
        <p className="min-h-[78px] pb-2 text-[20px] font-bold leading-snug text-slate-800">
          {jalan ? <span className="text-[52px] leading-none tabular-nums text-[var(--mod)]">{hitung}</span> : (teks ?? <span className="text-[17px] font-normal text-slate-600">{total ? 'Pilih satu lensa untuk membaca diagramnya.' : 'Isi dulu diagramnya, lalu baca dengan lensa.'}</span>)}
        </p>
      </Blok>
      <div className="border-t border-slate-200 pt-1">
        <Btn title="Simpan Poster Data (PNG)" className="w-full" disabled={!total} onClick={() => void simpanPoster()}>
          <Download className={ic} />
          Simpan Poster
        </Btn>
      </div>
    </>
  );
};
const DiagramPanel: React.FC = () => {
  const s = L.lab.use((x) => x);
  const d = L.diagram.use((x) => x);
  return <LensaPanel lensa={d.lensa} hitung={d.hitung} m={L.isi(s.tema)} counts={L.perJenis(s, 'susun').map((x) => x.length)} onPick={L.lensaDiagram} />;
};
const SurveiPanel: React.FC = () => {
  const s = L.survei.use((x) => x);
  return (
    <>
      {s.tpl === 'bebas' && (
        <Blok title="Pilih 2 sampai 4">
          <div className="lab-scroll grid max-h-[200px] grid-cols-4 justify-items-center gap-0.5 overflow-y-auto pb-1">
            {KATS.map((k) => (
              <Pilih key={k} name={NAMA[k]} on={s.bebas.includes(k)} img={k} onClick={() => L.ketukBebas(k)} />
            ))}
          </div>
        </Blok>
      )}
      <LensaPanel lensa={s.lensa} hitung={s.hitung} m={L.kumpulanSurvei(s)} counts={L.suara(s)} onPick={L.lensaSurvei} />
    </>
  );
};

export const Panel: React.FC<{ id: ModuleId }> = ({ id }) => (id === 'daftar' ? <DaftarPanel /> : id === 'tabel' ? <TabelPanel /> : id === 'diagram' ? <DiagramPanel /> : <SurveiPanel />);

/* ---------------------------------------------------------------- dock */
const Tema: React.FC = () => {
  const tema = L.lab.use((s) => s.tema);
  return (
    <>
      {TEMAS.map((t) => (
        <Pilih key={t} name={TEMA[t].judul} on={t === tema} img={TEMA[t].cats[0]} onClick={() => L.setTema(t)} />
      ))}
      <Batas />
    </>
  );
};
const Balik: React.FC<{ m: 'pilah' | 'hitung' | 'susun' }> = ({ m }) => {
  const n = L.lab.use((s) => s[m].length);
  return (
    <Btn title="Batalkan satu" disabled={!n} onClick={() => L.kembali(m)}>
      <Undo2 className={ic} />
    </Btn>
  );
};
const Baru = () => (
  <Btn primary onClick={L.kumpulanBaru}>
    <Shuffle className={ic} />
    Kumpulan Baru
  </Btn>
);

const DaftarDock: React.FC = () => {
  const done = L.lab.use((s) => s.pilah.length === s.items.length);
  return (
    <>
      <Tema />
      <Balik m="pilah" />
      {done ? (
        <Baru />
      ) : (
        <Btn primary onClick={() => L.semua('pilah')}>
          <ListChecks className={ic} />
          Pilah Semua
        </Btn>
      )}
    </>
  );
};
const TabelDock: React.FC = () => {
  const done = L.lab.use((s) => s.hitung.length === s.items.length);
  return (
    <>
      <Tema />
      <Balik m="hitung" />
      {done ? (
        <Baru />
      ) : (
        <Btn primary onClick={() => L.satuLagi('hitung')}>
          <Plus className={ic} />
          Hitung Satu
        </Btn>
      )}
    </>
  );
};
const DiagramDock: React.FC = () => {
  const done = L.lab.use((s) => s.susun.length === s.items.length);
  const d = L.diagram.use((x) => x);
  const tegak = d.arah === 'tegak';
  return (
    <>
      <Tema />
      <Btn title={tegak ? 'Ubah menjadi mendatar' : 'Ubah menjadi tegak'} onClick={() => L.setArah(tegak ? 'mendatar' : 'tegak')}>
        {tegak ? <RectangleHorizontal className={ic} /> : <RectangleVertical className={ic} />}
        {tegak ? 'Mendatar' : 'Tegak'}
      </Btn>
      {!done ? (
        <Btn primary onClick={() => L.semua('susun')}>
          <ChartColumn className={ic} />
          Susun Semua
        </Btn>
      ) : d.tab === 'benda' ? (
        <Btn primary glow={d.putar !== 0} onClick={L.dariDepan}>
          {d.putar === 0 ? <Rotate3d className={ic} /> : <ScanEye className={ic} />}
          {d.putar === 0 ? 'Putar Rak' : 'Lihat dari Depan'}
        </Btn>
      ) : (
        <Baru />
      )}
    </>
  );
};
const SurveiDock: React.FC = () => {
  const s = L.survei.use((x) => x);
  return (
    <>
      <Segment
        value={s.tpl}
        onChange={L.setSurvei}
        options={SURVEIS.map((t) => ({ id: t, title: SURVEI[t].judul, label: t === 'bebas' ? <span className="px-2">Bebas</span> : <><img src={stikerHref(SURVEI[t].cats[0])} alt="" draggable={false} className="h-8 w-8 object-contain" /><span className="pr-1 capitalize">{t}</span></> }))}
      />
      <Batas />
      <Btn title="Batalkan pilihan terakhir" disabled={!s.votes.length} onClick={L.batalSuara}>
        <Undo2 className={ic} />
        Batal
      </Btn>
    </>
  );
};

export const Dock: React.FC<{ id: ModuleId }> = ({ id }) => (id === 'daftar' ? <DaftarDock /> : id === 'tabel' ? <TabelDock /> : id === 'diagram' ? <DiagramDock /> : <SurveiDock />);
