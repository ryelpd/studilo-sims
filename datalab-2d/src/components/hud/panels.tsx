import React from 'react';
import { ArrowDownAZ, ArrowDownNarrowWide, ArrowDownWideNarrow, ChartBar, ChartColumn, Equal, Eraser, Grid3x3, Info, PencilLine, Plus, RotateCcw, Search, SplitSquareVertical, Table2, Trash2, Undo2, WandSparkles } from 'lucide-react';
import { Baris, Blok, Btn, Catatan, Segment } from './ui';
import { useUi } from '../../store/uiStore';
import { jumlah, kalimat, sebut, type IkonId, type Urut } from '../../math/data';
import * as L from '../../store/labStore';

/* The notebook: what can be read from the data. The dock: the actions of this activity. */

const ic = 'h-5 w-5 shrink-0';
const Batas = () => <span className="mx-1 h-8 w-px shrink-0 bg-slate-200 max-[1100px]:mx-0" />;
const isian = 'w-full rounded-[10px] border border-slate-300 bg-white px-3 text-[15px] font-semibold text-slate-800 outline-none focus:border-[var(--mod)]';

/* ------------------------------------------------------------ notebook */
const Interpretasi: React.FC = () => {
  const { id } = L.useDs();
  const t = L.data.use((s) => s.catatan[id]);
  return (
    <Blok title="Catatanku" say={t || undefined}>
      <textarea value={t} rows={4} maxLength={260} aria-label="Catatan interpretasi" placeholder="Tulis 2–3 kalimat: apa yang kamu baca dari data ini?" onChange={(e) => L.setCatatan(e.target.value)} className={`${isian} mb-1 resize-none py-2 font-normal leading-snug`} />
    </Blok>
  );
};
const PanelPilah: React.FC = () => {
  const isi = L.useDs();
  const p = L.pilah.use((s) => s);
  const tiga = L.data.use((s) => s.tiga);
  const sudah = p.masuk.filter(Boolean).length;
  const penuh = p.kartu.length > 0 && sudah === p.kartu.length;
  return (
    <>
      <Blok title="Kemajuan">
        <Baris label="Sudah masuk tabel" kuat>{sudah} dari {p.kartu.length}</Baris>
        <div className="mb-2 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[var(--mod)] transition-all" style={{ width: `${(100 * sudah) / Math.max(1, p.kartu.length)}%` }} /></div>
      </Blok>
      {penuh ? (
        <Blok title="Hasilnya" say={kalimat(isi.d, isi.v).total()}><Catatan>{kalimat(isi.d, isi.v).total()} Sama banyak dengan data mentahnya.</Catatan></Blok>
      ) : (
        <Blok title="Cara mencatat" say="Satu data dicatat satu turus. Turus kelima dicoret miring supaya mudah dihitung.">
          <Catatan>Satu data dicatat satu turus. Turus kelima dicoret miring, jadi tiap ikat berisi 5.</Catatan>
          <Catatan>{tiga ? 'Ketuk bendanya, atau seret ke kotak yang tepat.' : 'Ketuk kartunya, atau seret ke baris yang tepat.'}</Catatan>
        </Blok>
      )}
    </>
  );
};
const PanelRingkas: React.FC = () => {
  const { d, v } = L.useDs();
  const k = kalimat(d, v);
  if (!jumlah(v)) return <Blok title="Ringkasan"><Catatan>Datanya masih kosong.</Catatan></Blok>;
  const s = [k.ekstrem('maks'), k.ekstrem('min'), k.total()];
  return <Blok title="Ringkasan" say={s.join(' ')}>{s.map((t) => <Catatan key={t}>{t}</Catatan>)}</Blok>;
};
const PanelBaca: React.FC = () => {
  const j = useUi((s) => s.activeModule) as L.Diagram;
  const sub = useUi((s) => s.sub[j]);
  const { d, v } = L.useDs();
  const s = L.draf.use((x) => x);
  const arah = L.data.use((x) => x.arah);
  const nilai = sub === 'susun' ? s[j] : v;
  const k = s.sel !== null && s.sel < d.kat.length ? s.sel : null;
  const n = k === null ? 0 : (nilai[k] ?? 0);
  const nm = k === null ? '' : sebut(d.kat[k]);
  const teks =
    k === null
      ? j === 'gambar' ? 'Ketuk kotak di diagram: isinya bertambah sampai kotak itu. Ketuk isi yang terakhir untuk mengambilnya.' : `Tarik ujung batang, atau ketuk garis angka yang dituju.`
      : j === 'gambar' ? `${nm} ada ${n} gambar, artinya ${n} ${d.satuan}.` : `Ujung batang ${nm} sejajar dengan angka ${n}, artinya ${n} ${d.satuan}.`;
  const cocok = nilai.filter((x, i) => x === v[i]).length;
  return (
    <>
      <Blok title={k === null ? 'Cara mengisi' : 'Cara membaca'} say={teks}><Catatan>{teks}</Catatan></Blok>
      {sub === 'susun' ? (
        <Blok title="Bagian diagram">
          <Baris label="Cocok dengan tabel" kuat>{cocok} dari {v.length}</Baris>
          <Baris label="Arah">{arah === 'tegak' ? 'Tegak' : 'Mendatar'}</Baris>
          {j === 'gambar' ? <Baris label="1 gambar">1 {d.satuan}</Baris> : <Baris label="1 kotak garis">1 {d.satuan}</Baris>}
        </Blok>
      ) : (
        <>
          <PanelRingkas />
          <Interpretasi />
        </>
      )}
    </>
  );
};
const LENSA: Array<{ id: L.LensaMode; label: string }> = [
  { id: 'maks', label: 'Paling Besar' },
  { id: 'min', label: 'Paling Kecil' },
  { id: 'selisih', label: 'Selisih' },
  { id: 'total', label: 'Jumlah' },
];
const PanelLensa: React.FC = () => {
  const { d, v, ord } = L.useDs();
  const l = L.lensa.use((s) => s);
  const cat = L.data.use((s) => s.catatan);
  const { id } = L.useDs();
  const k = kalimat(d, v);
  const jadi =
    l.mode === 'maks' || l.mode === 'min' ? k.ekstrem(l.mode)
      : l.mode === 'selisih' && l.a !== null && l.b !== null ? k.selisih(l.a, l.b)
        : l.mode === 'total' && l.langkah >= ord.length ? k.total() : '';
  const petunjuk = l.mode === 'selisih' ? (l.a === null ? 'Ketuk kategori pertama.' : `${sebut(d.kat[l.a])} dipilih. Ketuk satu lagi.`) : l.mode === 'total' ? 'Menjumlahkan satu per satu…' : 'Pilih satu lensa untuk membaca data.';
  return (
    <>
      <Blok title="Lensa" say={jadi || petunjuk}>
        <div className="grid grid-cols-2 gap-1.5">
          {LENSA.map((o) => (
            <button key={o.id} type="button" aria-pressed={l.mode === o.id} onClick={() => L.setLensa(o.id)} className={`h-12 rounded-[10px] text-[15px] font-bold transition ${l.mode === o.id ? 'bg-[var(--mod)] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{o.label}</button>
          ))}
        </div>
        <p className={`min-h-[52px] py-2 text-[15px] leading-snug ${jadi ? 'font-bold text-[var(--mod)]' : 'text-slate-600'}`}>{jadi || petunjuk}</p>
        {jadi && !cat[id].includes(jadi) && <Btn className="-mt-1 w-full" onClick={() => L.setCatatan(`${cat[id]} ${jadi}`.trim().slice(0, 260))}><PencilLine className={ic} />Tulis ke catatan</Btn>}
      </Blok>
      <Interpretasi />
    </>
  );
};
const gambarIkon = (id: IkonId) => `${import.meta.env.BASE_URL}assets/layers/ikon/${id}.webp`;
const PanelSurvei: React.FC = () => {
  const { survei, nilai } = L.data.use((s) => s);
  return (
    <>
      <Blok title="Judul survei">
        <input value={survei.judul} maxLength={28} aria-label="Judul survei" onChange={(e) => L.setJudulSurvei(e.target.value)} className={`${isian} mb-2 h-12`} />
      </Blok>
      <Blok title="Pilihan">
        <div className="space-y-1.5">
          {survei.kat.map((k, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <button type="button" title="Ganti gambar" aria-label={`Ganti gambar ${k.label}`} onClick={() => L.gantiIkon(i)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-slate-100 hover:bg-slate-200"><img src={gambarIkon(k.ikon)} alt="" className="max-h-9 max-w-9" /></button>
              <input value={k.label} maxLength={16} aria-label={`Nama pilihan ${i + 1}`} onChange={(e) => L.ubahKat(i, { label: e.target.value })} className={`${isian} h-12 min-w-0 flex-1`} />
              {survei.kat.length > 3 && <button type="button" title="Hapus pilihan" aria-label={`Hapus ${k.label}`} onClick={() => L.hapusKat(i)} className="flex h-12 w-9 shrink-0 items-center justify-center rounded-[10px] text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Trash2 className="h-4 w-4" /></button>}
            </div>
          ))}
        </div>
        {survei.kat.length < 6 && <Btn className="mt-1 w-full" onClick={L.tambahKat}><Plus className={ic} />Tambah pilihan</Btn>}
      </Blok>
      <Blok title="Suara masuk"><Baris label="Jumlah suara" kuat>{jumlah(nilai.survei)}</Baris></Blok>
    </>
  );
};
export const Panel: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  const sub = useUi((s) => s.sub[m]);
  if (m === 'tabel') return sub === 'pilah' ? <PanelPilah /> : <><PanelRingkas /><Interpretasi /></>;
  if (m === 'analisis') return sub === 'lensa' ? <PanelLensa /> : <PanelSurvei />;
  return <PanelBaca />;
};

/* ------------------------------------------------------------ dock */
const Arah: React.FC = () => {
  const arah = L.data.use((s) => s.arah);
  return <Segment value={arah} options={[{ id: 'tegak', label: <><ChartColumn className={`${ic} max-[1100px]:hidden`} />Tegak</> }, { id: 'datar', label: <><ChartBar className={`${ic} max-[1100px]:hidden`} />Mendatar</> }]} onChange={L.setArah} />;
};
const Lihat: React.FC = () => {
  const lihat = L.data.use((s) => s.lihat);
  const t = 'max-[1240px]:hidden';
  return (
    <>
      <Segment<L.Lihat> value={lihat} options={[{ id: 'tabel', title: 'Tabel', label: <><Table2 className={ic} /><span className={t}>Tabel</span></> }, { id: 'gambar', title: 'Diagram gambar', label: <><Grid3x3 className={ic} /><span className={t}>Gambar</span></> }, { id: 'batang', title: 'Diagram batang', label: <><ChartColumn className={ic} /><span className={t}>Batang</span></> }]} onChange={L.setLihat} />
      {lihat !== 'tabel' && <Arah />}
    </>
  );
};
const DockPilah: React.FC = () => {
  const p = L.pilah.use((s) => s);
  const penuh = p.masuk.length > 0 && p.masuk.every(Boolean);
  return (
    <>
      <Btn title="Keluarkan semua data lagi" disabled={!p.masuk.some(Boolean)} onClick={L.ulangPilah}><RotateCcw className={ic} />Ulang</Btn>
      <Btn disabled={penuh || !p.kartu.length} onClick={L.pilahSatu}><Plus className={ic} />Masukkan 1</Btn>
      <Btn primary disabled={penuh || !p.kartu.length} onClick={L.pilahSemua}><WandSparkles className={ic} />Pilah Semua</Btn>
    </>
  );
};
const URUTAN: Array<{ id: Urut; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'naik', label: 'Kecil ke Besar', Icon: ArrowDownNarrowWide },
  { id: 'turun', label: 'Besar ke Kecil', Icon: ArrowDownWideNarrow },
  { id: 'abjad', label: 'Abjad A–Z', Icon: ArrowDownAZ },
];
const DockUrut: React.FC = () => {
  const urut = L.data.use((s) => s.urut);
  return <Segment<Urut | ''> value={urut ?? ''} options={URUTAN.map(({ id, label, Icon }) => ({ id, label: <><Icon className={`${ic} max-[1100px]:hidden`} />{label}</> }))} onChange={(u) => u && L.urutkan(u)} />;
};
const DockDiagram: React.FC = () => {
  const j = useUi((s) => s.activeModule) as L.Diagram;
  const sub = useUi((s) => s.sub[j]);
  const bantu = L.data.use((s) => s.bantu);
  const s = L.draf.use((x) => x);
  const { v } = L.useDs();
  const isi = s[j] ?? [];
  return (
    <>
      <Arah />
      {j === 'batang' && <Btn title="Garis bantu" onClick={L.toggleBantu} className={bantu ? '!text-[var(--mod)]' : '!text-slate-400'}><Info className={`${ic} max-[1240px]:hidden`} />Garis Bantu</Btn>}
      {sub === 'susun' && (
        <>
          <Batas />
          <Btn title="Kosongkan diagram" disabled={!isi.some((n) => n > 0)} onClick={L.kosongkanDraf} className="!px-0"><Eraser className={ic} /></Btn>
          <Btn primary disabled={isi.every((n, i) => n === v[i])} onClick={L.samakan}><Equal className={ic} />Samakan</Btn>
        </>
      )}
    </>
  );
};
const DockLensa: React.FC = () => {
  const mode = L.lensa.use((s) => s.mode);
  return (
    <>
      <Lihat />
      <Batas />
      <Btn primary onClick={() => L.setLensa('selisih')}><SplitSquareVertical className={ic} />{mode === 'selisih' ? 'Selesai' : 'Bandingkan 2'}</Btn>
    </>
  );
};
const DockSurvei: React.FC = () => {
  const n = L.data.use((s) => jumlah(s.nilai.survei));
  return (
    <>
      <Lihat />
      <Batas />
      <Btn title="Urungkan suara terakhir" disabled={!n} onClick={L.urungSuara} className="!px-0"><Undo2 className={ic} /></Btn>
      <Btn primary disabled={!n} onClick={L.analisisSurvei}><Search className={ic} />Analisis</Btn>
    </>
  );
};
export const Dock: React.FC = () => {
  const m = useUi((s) => s.activeModule);
  const sub = useUi((s) => s.sub[m]);
  if (m === 'tabel') return sub === 'pilah' ? <DockPilah /> : <DockUrut />;
  if (m === 'analisis') return sub === 'lensa' ? <DockLensa /> : <DockSurvei />;
  return <DockDiagram />;
};
