import React from 'react';
import { Check, Columns2, Image, RotateCw, ScanSearch, Scissors, Square, Trash2, Undo2 } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { bebasStore, gantiAturan, gantiDua, gunting, hapus, jenisKarya, kalimatKarya, lensaStore, letakKini, nyalakan, periksa, pilahStore, pilihBahan, pilihCara, pilihPola, polaJadi, polaStore, putarBentuk, satukan, sebutBentuk, uraiStore, warnai } from '../../store/labStore';
import * as T from '../../math/bentuk';
import { simpanKarya } from '../scenes/cetakan';
import { foto } from './foto';
import { Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
/** One of the three shapes as a small drawing. */
const Bangun: React.FC<{ j: T.JenisId; warna?: string; s?: number; className?: string }> = ({ j, warna = 'currentColor', s = 1, className = 'h-7 w-7' }) => (
  <svg viewBox="-12 -12 24 24" className={`shrink-0 ${className}`} aria-hidden="true"><g transform={`scale(${s})`} fill={warna}>{j === 'segitiga' ? <path d="M-10 8.500L10 8.500L0 -9.500Z" /> : j === 'segiempat' ? <rect x="-9" y="-9" width="18" height="18" rx="1" /> : <circle r="9.800" />}</g></svg>
);
/** Picture button of the dock. */
const Gambar: React.FC<{ src: string; label: string; on: boolean; selesai?: boolean; onClick: () => void }> = ({ src, label, on, selesai, onClick }) => {
  const buku = useUi((s) => s.inspectorOpen);
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} onClick={onClick} className={`relative flex h-16 min-w-16 items-center justify-center gap-1.5 rounded-[10px] px-1.5 text-left transition active:scale-[0.98] ${on ? 'bg-[var(--mod)] text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
      <span className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[9px] ${on ? 'bg-white' : ''}`}><img src={src} alt="" draggable={false} className="h-[48px] w-[48px] object-contain" /></span>
      <b className={`whitespace-nowrap pr-1.5 text-[14.5px] ${buku ? 'max-[1280px]:hidden' : 'max-[940px]:hidden'}`}>{label}</b>
      {selesai && <span className="absolute -right-0.5 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>}
    </button>
  );
};
/** How many of every shape there are. */
const Hitungan: React.FC<{ js: T.JenisId[] }> = ({ js }) => (
  <div className="grid grid-cols-3 gap-1.5 pb-2">
    {T.SEMUA_JENIS.map((j) => { const n = js.filter((x) => x === j).length; return (
      <button key={j} type="button" onClick={() => sebutBentuk(j)} aria-label={`${n} ${T.JENIS[j].nama}`} className={`flex flex-col items-center gap-0.5 rounded-[10px] bg-slate-50 pb-1.5 pt-2 transition hover:bg-slate-100 ${n ? 'text-[var(--mod)]' : 'text-slate-300'}`}>
        <Bangun j={j} /><b className="text-[24px] leading-none">{n}</b><span className="text-[12.5px] font-semibold leading-tight text-slate-600">{T.JENIS[j].nama}</span>
      </button>
    ); })}
  </div>
);
const Simpan: React.FC<{ mati: boolean; glow?: boolean; judul: string; kalimat: string }> = ({ mati, glow, judul, kalimat }) => <Btn primary className="mb-3 w-full" disabled={mati} glow={glow} onClick={() => void simpanKarya(judul, kalimat)}><Image className={ic} />Simpan Karya (PNG)</Btn>;

/* ------------------------------------------------- 1 */
const Ciri: React.FC<{ b: T.BendaId }> = ({ b }) => {
  const { nama, j } = T.BENDA[b];
  return (
    <div className="mb-2 flex items-center gap-3 rounded-[10px] bg-slate-50 px-2.5 py-2">
      <img src={foto(`bd-${b}`)} alt="" draggable={false} className="h-16 w-16 shrink-0 object-contain" />
      <div className="min-w-0 leading-snug"><span className="block text-[13px] font-semibold text-slate-500">{nama}</span><b className="flex items-center gap-1.5 text-[17px] text-[var(--mod)]"><Bangun j={j} className="h-5 w-5" />{T.JENIS[j].nama}</b><span className="block text-[13.5px] font-semibold text-slate-700">{j === 'lingkaran' ? 'Sisi melengkung, tanpa pojok' : `${T.JENIS[j].sisi} sisi, ${T.JENIS[j].sisi} pojok`}</span></div>
    </div>
  );
};
const PanelBentuk: React.FC = () => {
  const s = lensaStore.use((x) => x);
  const js = [...new Set(s.isi.map((b) => T.BENDA[b].j))];
  const kawan = js.length === 1 ? T.SEMUA_BENDA.filter((b) => T.BENDA[b].j === js[0] && !s.isi.includes(b)) : [];
  if (!s.lensa) return <Blok title="Kartu ciri bentuk"><Catatan>{s.isi.length ? 'Nyalakan lensa untuk melihat bentuknya.' : 'Taruh satu benda di papan.'}</Catatan></Blok>;
  return (
    <>
      <Blok title="Kartu ciri bentuk">{s.isi.map((b) => <Ciri key={b} b={b} />)}{s.isi.length === 2 && <Catatan>{T.banding(s.isi[0], s.isi[1])}</Catatan>}</Blok>
      {kawan.length > 0 && <Blok title={`${T.JENIS[js[0]].nama} yang lain`}><div className="grid grid-cols-3 gap-1.5 pb-3">{kawan.map((b) => <button key={b} type="button" title={T.BENDA[b].nama} aria-label={T.BENDA[b].nama} onClick={() => periksa(b)} className="flex h-[78px] items-center justify-center rounded-[10px] bg-slate-50 transition hover:bg-slate-100"><img src={foto(`bd-${b}`)} alt="" draggable={false} className="h-16 w-16 object-contain" /></button>)}</div></Blok>}
    </>
  );
};
const pilihanBenda = T.SEMUA_BENDA.map((b) => ({ id: b, label: T.BENDA[b].nama, gambar: foto(`bd-${b}`) }));
const DockBentuk: React.FC = () => {
  const s = lensaStore.use((x) => x);
  return (
    <>
      <Pilihan<T.BendaId> label={s.dua ? 'Benda kiri' : 'Benda'} value={s.isi[0] ?? null} tampil={s.isi[0] ? undefined : 'Pilih'} options={pilihanBenda} onChange={(b) => periksa(b, 0)} />
      {s.dua && <Pilihan<T.BendaId> label="Benda kanan" value={s.isi[1] ?? null} tampil={s.isi[1] ? undefined : 'Pilih'} options={pilihanBenda} onChange={(b) => periksa(b, 1)} />}
      <Btn primary disabled={!s.isi.length} onClick={nyalakan}><ScanSearch className={ic} />{s.lensa ? 'Matikan Lensa' : 'Nyalakan Lensa'}</Btn>
      <Btn onClick={() => gantiDua(!s.dua)} title={s.dua ? 'Lihat 1 Benda' : 'Banding 2 Benda'}>{s.dua ? <Square className={ic} /> : <Columns2 className={ic} />}<span className={s.dua ? 'max-[1360px]:hidden' : ''}>{s.dua ? 'Lihat 1 Benda' : 'Banding 2 Benda'}</span></Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const IkonAturan: React.FC<{ a: T.AturanId }> = ({ a }) => a === 'bentuk' ? <span className="flex"><Bangun j="segitiga" className="h-5 w-5" /><Bangun j="lingkaran" className="h-5 w-5" /></span> : a === 'warna' ? <span className="flex -space-x-1.5">{(['merah', 'kuning', 'biru'] as const).map((w) => <i key={w} className="h-5 w-5 rounded-full border-2 border-white" style={{ background: T.WARNA[w].hex }} />)}</span> : <span className="flex items-end gap-0.5">{[9, 14, 20].map((n) => <i key={n} className="rounded-[2px] bg-current" style={{ width: n, height: n }} />)}</span>;
const PanelPilah: React.FC = () => {
  const s = pilahStore.use((x) => x);
  const n = Object.keys(s.isi).length;
  return (
    <Blok title="Isi keranjang">
      {T.ATURAN[s.aturan].keranjang.map((k) => {
        const isi = Object.keys(s.isi).filter((id) => s.isi[id] === k).map(T.pilahan);
        return (
          <div key={k} className="mb-1.5 rounded-[10px] bg-slate-50 px-3 py-2">
            <div className="flex items-center justify-between text-[15px] font-bold text-slate-800"><span>{T.namaKeranjang(k)}</span><span className="text-[20px] leading-none text-[var(--mod)]">{isi.length}</span></div>
            <div className="mt-1 flex h-9 items-center gap-1.5">{isi.map((p) => <Bangun key={p.id} j={p.bentuk} warna={T.WARNA[p.warna].hex} s={p.ukuran === 'kecil' ? 0.5 : p.ukuran === 'sedang' ? 0.74 : 1} className="h-9 w-9" />)}</div>
          </div>
        );
      })}
      <Catatan>{n === T.PILAHAN.length ? 'Semua keping sudah terpilah. Hebat!' : `${T.PILAHAN.length - n} keping masih di meja.`}</Catatan>
    </Blok>
  );
};
const DockPilah: React.FC = () => {
  const a = pilahStore.use((x) => x.aturan);
  return <Segment<T.AturanId> value={a} options={T.SEMUA_ATURAN.map((x) => ({ id: x, label: <><IkonAturan a={x} />{T.ATURAN[x].nama}</>, title: `Pilah menurut ${T.ATURAN[x].nama.toLowerCase()}` }))} onChange={gantiAturan} />;
};

/* ------------------------------------------------- 3 */
const PanelPola: React.FC = () => {
  const s = polaStore.use((x) => x);
  const { isi, nama } = T.POLA[s.pola];
  const js = Object.values(letakKini(s)).map((j) => T.JENIS_DARI[isi[j].b]);
  const jadi = polaJadi(s);
  const kalimat = `${nama} tersusun dari ${T.sebutHitung(T.jenisPola(s.pola))}.`;
  return (
    <>
      <Blok title="Keping terpasang" say={jadi ? kalimat : undefined}><Hitungan js={js} /><Catatan>{jadi ? kalimat : `${js.length} dari ${isi.length} keping sudah terpasang.`}</Catatan></Blok>
      <Simpan mati={!jadi} glow={jadi} judul={nama} kalimat={kalimat} />
    </>
  );
};
const DockPola: React.FC = () => {
  const s = polaStore.use((x) => x);
  return <>{T.SEMUA_POLA.map((p) => <Gambar key={p} src={foto(`pl-${p}`)} label={T.POLA[p].nama} on={s.pola === p} selesai={polaJadi({ ...s, pola: p })} onClick={() => pilihPola(p)} />)}</>;
};
const PanelBebas: React.FC = () => {
  const s = bebasStore.use((x) => x);
  const js = jenisKarya(s);
  return (
    <>
      <Blok title="Karyaku" say={js.length ? kalimatKarya(js) : undefined}><Hitungan js={js} /><Catatan>{js.length ? kalimatKarya(js) : 'Ambil keping dari baki, lalu taruh di papan.'}</Catatan></Blok>
      <Simpan mati={!js.length} judul="Karyaku" kalimat={js.length ? kalimatKarya(js) : ''} />
    </>
  );
};
const DockBebas: React.FC = () => {
  const s = bebasStore.use((x) => x);
  const kini = s.isi.find((q) => q.id === s.pilih)?.k.warna ?? s.warna;
  return (
    <>
      {T.SEMUA_WARNA.map((w) => <button key={w} type="button" title={T.WARNA[w].nama} aria-label={`Warna ${T.WARNA[w].nama.toLowerCase()}`} aria-pressed={kini === w} onClick={() => warnai(w)} className={`flex h-16 w-16 items-center justify-center rounded-[10px] transition active:scale-[0.96] ${kini === w ? 'bg-slate-200' : 'hover:bg-slate-100'}`}><i className="h-11 w-11 rounded-full shadow-[inset_0_-3px_0_rgba(0,0,0,0.14)]" style={{ background: T.WARNA[w].hex }} /></button>)}
      <Btn disabled={s.pilih === null} onClick={putarBentuk}><RotateCw className={ic} />Putar</Btn>
      <Btn disabled={s.pilih === null} onClick={() => hapus(s.pilih)}><Trash2 className={ic} />Hapus</Btn>
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelUrai: React.FC = () => {
  const s = uraiStore.use((x) => x);
  const selesai = T.selesaiUrai(s.bahan, s.sudah);
  const isi = T.potongan(s.bahan, s.sudah);
  const { cara, nama, utuh } = T.BAHAN[s.bahan];
  const kalimat = selesai ? T.kalimatUrai(s.bahan, s.sudah) : '';
  return (
    <>
      <Blok title={T.tunggal(s.bahan) ? 'Dua cara memotong' : 'Garis potong'}>
        {cara.map((c, i) => { const on = selesai && T.tunggal(s.bahan) ? s.sudah[0] === i : s.cara === i && !selesai; const ok = s.sudah.includes(i); return (
          <button key={c.nama} type="button" aria-pressed={on} onClick={() => pilihCara(i)} className={`mb-1 flex h-16 w-full items-center gap-2.5 rounded-[10px] px-3 text-left text-[15px] font-bold transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-50 text-slate-800 hover:bg-slate-100'}`}><Scissors className={ic} /><span className="flex-1">{c.nama}</span>{ok && <Check className="h-5 w-5 text-emerald-600" strokeWidth={3} />}</button>
        ); })}
      </Blok>
      <Blok title="Hasil guntingan" say={selesai ? kalimat : undefined}>{selesai || !T.tunggal(s.bahan) ? <Hitungan js={isi.map((q) => q.j)} /> : null}<Catatan>{selesai ? kalimat : `${T.besar(T.BILANGAN[utuh.length])} ${T.tunggal(s.bahan) ? `${T.sebut(utuh[0].j)}. Ayo digunting!` : 'keping masih menempel.'}`}</Catatan></Blok>
      <Simpan mati={!selesai} glow={selesai} judul={`Urai ${nama}`} kalimat={kalimat} />
    </>
  );
};
const DockUrai: React.FC = () => {
  const s = uraiStore.use((x) => x);
  const selesai = T.selesaiUrai(s.bahan, s.sudah);
  return (
    <>
      <Pilihan<T.BahanId> label="Bentuk" value={s.bahan} options={T.SEMUA_BAHAN.map((b) => ({ id: b, label: T.BAHAN[b].nama, gambar: foto(`bh-${b}`) }))} onChange={pilihBahan} />
      <Btn primary disabled={selesai || s.jalan} onClick={() => gunting()}><Scissors className={ic} />Gunting Ajaib</Btn>
      <Btn disabled={!s.sudah.length || s.jalan} onClick={satukan}><Undo2 className={ic} />Satukan Lagi</Btn>
    </>
  );
};
const PANEL: Record<string, [React.FC, React.FC]> = { bentuk: [PanelBentuk, DockBentuk], pilah: [PanelPilah, DockPilah], pola: [PanelPola, DockPola], bebas: [PanelBebas, DockBebas], urai: [PanelUrai, DockUrai] };
export const Panel: React.FC = () => { const [P] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <P />; };
export const Dock: React.FC = () => { const [, D] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <D />; };
