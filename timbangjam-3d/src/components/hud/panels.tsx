import React from 'react';
import { ArrowRight, Check, Eraser, ImageDown, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { BARANG, DIUKUR, SATUAN, SEMUA_SATUAN, SET, URUT, banding, besar, kecil, salahUrut, terkecoh, ukuran, type BarangId, type SetId, type UrutId } from '../../math/berat';
import { DIBANDING, KEGIATAN, SEHARI, URUT_LAMA, bagianHari, digital, lamanya, sebut, sebutLewat, sedang, type KegiatanId, type UrutLamaId } from '../../math/jam';
import {
  ambilSatuan, aturUkur, cekTulis, diPiring, diTangga, geserJam, jamLain, kalimatJam, kalimatLamanya, kalimatTimbang, kalimatTulis, kalimatUkuran, kalimatUrut, kalimatUrutLama, keKegiatan, kosongkanTimbang, langkahJam, pilihLama, pilihSet, pilihUrut, pilihUrutLama, putarLama, putarSehari, putarUrutLama, soal, tambahSatuan, ubahTulis, ulangLama,
  useJam, useLama, useTimbang, useTulis, useUkur, useUrut, useUrutLama, type Langkah,
} from '../../store/labStore';
import { simpanKartu } from '../scenes/kartu';
import { Baris, Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of each activity. */

const ic = 'h-5 w-5';
const gambar = (id: string) => `${import.meta.env.BASE_URL}assets/benda/${id}.webp`;
const Gbr: React.FC<{ id: string; besar?: boolean }> = ({ id, besar: b }) => <img src={gambar(id)} alt="" draggable={false} className={`${b ? 'h-[68px] w-[68px]' : 'h-9 w-9'} object-contain`} />;

/* --- weight -------------------------------------------------------------------- */
const TimbangPanel: React.FC = () => {
  const s = useTimbang((v) => v);
  const b = banding(s.kiri, s.kanan);
  const ada = s.tenang && (b === 'kiri' || b === 'kanan' || b === 'sama');
  const sisi = (l: BarangId[]) => <span className="flex min-w-[84px] items-center justify-center -space-x-5">{l.length ? l.map((x) => <Gbr key={x} id={x} besar />) : <span className="text-[30px] font-bold text-slate-300">?</span>}</span>;
  return (
    <>
      <Blok title="Yang terlihat" say={kalimatTimbang(s).suara || undefined}>
        <div className="flex min-h-[92px] items-center justify-between">
          {sisi(s.kiri)}
          <span className="text-[34px] font-bold text-[var(--mod)]">{!ada ? '…' : b === 'sama' ? '=' : b === 'kiri' ? '>' : '<'}</span>
          {sisi(s.kanan)}
        </div>
        <Baris label="Piring kiri" kuat={ada && b === 'kiri'}>{!ada ? '…' : b === 'sama' ? 'sama berat' : b === 'kiri' ? 'lebih berat' : 'lebih ringan'}</Baris>
        <Baris label="Piring kanan" kuat={ada && b === 'kanan'}>{!ada ? '…' : b === 'sama' ? 'sama berat' : b === 'kanan' ? 'lebih berat' : 'lebih ringan'}</Baris>
      </Blok>
      <Blok title="Ingat">
        <Catatan>{ada && terkecoh(s.kiri, s.kanan) ? <>Yang lebih besar ternyata <b>lebih ringan</b>. Besar belum tentu berat!</> : <>Piring yang <b>turun</b> berisi benda yang lebih berat.</>}</Catatan>
        <Catatan>Coba cari dua benda ringan yang sama berat dengan satu benda.</Catatan>
      </Blok>
    </>
  );
};
const Peringkat: React.FC<{ urut: string[] | null; label: [string, string]; nama: (k: string) => string; pic?: boolean }> = ({ urut, label, nama, pic }) => (
  <>{[label[0], 'di tengah', label[1]].map((t, i) => <Baris key={t} label={t} kuat={!!urut}>{urut ? <span className="flex items-center gap-2">{pic && <Gbr id={urut[i]} />}{nama(urut[i])}</span> : '…'}</Baris>)}</>
);
const UrutPanel: React.FC = () => {
  const s = useUrut((v) => v);
  const k = kalimatUrut(s);
  const u = diTangga(s.letak);
  return (
    <>
      <Blok title="Urutan berat" say={k.suara || undefined}><Peringkat urut={k.benar ? u : null} label={['teringan', 'terberat']} nama={(x) => kecil(x as BarangId)} pic /></Blok>
      <Blok title="Caranya">
        <Catatan>Timbang dua benda. Yang turun lebih berat.</Catatan>
        <Catatan>Ganti satu benda, lalu timbang lagi sampai ketiganya bisa diurutkan.</Catatan>
      </Blok>
    </>
  );
};
const UkurPanel: React.FC = () => {
  const s = useUkur((v) => v);
  const k = kalimatUkuran(s);
  const h = s.hasil[s.benda] ?? {};
  return (
    <>
      <Blok title={besar(kecil(s.benda))} say={k.suara || undefined}>
        <div className="flex min-h-[92px] items-center gap-3">
          <Gbr id={s.benda} besar />
          <span className="text-[34px] font-bold text-[var(--mod)]">{k.pas ? '=' : '?'}</span>
          <span className="text-[46px] font-bold leading-none text-[var(--mod)]">{s.di.length}</span>
          <Gbr id={`s-${s.satuan}`} />
        </div>
      </Blok>
      <Blok title="Beda satuan, beda angka">
        {SEMUA_SATUAN.map((u) => <Baris key={u} label={<span className="flex items-center gap-2"><Gbr id={`s-${u}`} />{SATUAN[u].nama}</span>} kuat={h[u] !== undefined}>{h[u] ?? (ukuran(s.benda, u) === null ? 'tidak pas' : '…')}</Baris>)}
        <Catatan>Bendanya sama, tetapi angkanya berbeda karena <b>satuannya berbeda</b>.</Catatan>
      </Blok>
    </>
  );
};

/* --- clock ----------------------------------------------------------------------- */
const Angka: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="py-1 text-[58px] font-bold leading-none tabular-nums text-[var(--mod)]">{children}</p>;
const PutarPanel: React.FC = () => {
  const s = useJam((v) => v);
  const m = s.t % 60;
  const h = Math.floor(s.t / 60);
  const j12 = ((h + 11) % 12) + 1;
  return (
    <>
      <Blok title="Waktunya" say={kalimatJam(s).suara || undefined}>
        <Angka>{digital(s.t)}</Angka>
        <p className="min-h-[44px] text-[15px] leading-snug text-slate-700"><b className="text-[17px] text-slate-900">{s.main ? besar(bagianHari(s.t)) : besar(sebut(s.t))}</b>{m === 30 && !s.main && <><br />atau {sebutLewat(s.t)}</>}</p>
      </Blok>
      <Blok title="Lihat jarumnya">
        <Baris label="Jarum pendek" warna="#d8413a">{m ? `antara ${j12} dan ${(j12 % 12) + 1}` : `tepat di ${j12}`}</Baris>
        <Baris label="Jarum panjang" warna="#2f74cf">{m % 5 === 0 ? `di angka ${m / 5 || 12}` : ''}</Baris>
      </Blok>
      <Blok title={besar(bagianHari(s.t))}>
        <Baris label="Saatnya">{KEGIATAN[sedang(s.t)].nama}</Baris>
        {h > 12 && <Catatan>Sehari ada 24 jam. Jadi pukul {j12} {bagianHari(s.t)} juga ditulis <b>{digital(s.t)}</b>.</Catatan>}
      </Blok>
    </>
  );
};
const TulisPanel: React.FC = () => {
  const s = useTulis((v) => v);
  const t = soal(s);
  const ok = s.cek === 'cocok';
  return (
    <>
      <Blok title="Tulisanmu" say={kalimatTulis(s).suara}>
        <Angka>{String(s.j).padStart(2, '0')}.{String(s.m).padStart(2, '0')}</Angka>
        <p className="min-h-[24px] text-[17px] font-bold text-slate-900">{ok ? besar(sebut(t)) : ''}</p>
      </Blok>
      <Blok title="Cara membaca">
        <Baris label="Jarum pendek" warna="#d8413a">jam</Baris>
        <Baris label="Jarum panjang" warna="#2f74cf">menit</Baris>
        <Catatan>Panjang di <b>12</b> artinya 00. Panjang di <b>6</b> artinya 30.</Catatan>
        {ok && t >= 780 && <Catatan>Ini waktu {bagianHari(t)}, jadi boleh juga ditulis <b>{digital(t)}</b>.</Catatan>}
      </Blok>
    </>
  );
};

/* --- duration -------------------------------------------------------------------------- */
const LamaPanel: React.FC = () => {
  const s = useLama((v) => v);
  const usai = s.fase === 'selesai';
  const maks = Math.max(KEGIATAN[s.a].lama, KEGIATAN[s.b].lama);
  const blok = (k: KegiatanId, warna: string) => (
    <Blok title={KEGIATAN[k].nama}>
      <Baris label="Mulai">{digital(KEGIATAN[k].mulai)}</Baris>
      <Baris label="Selesai">{digital(KEGIATAN[k].mulai + KEGIATAN[k].lama)}</Baris>
      <Baris label="Lamanya" warna={warna} kuat={usai && KEGIATAN[k].lama === maks}>{usai ? lamanya(KEGIATAN[k].lama) : '…'}</Baris>
    </Blok>
  );
  return (
    <>
      {blok(s.a, '#ef8a34')}
      {blok(s.b, '#3f7fd0')}
      <Blok title="Ingat" say={kalimatLamanya(s).suara || undefined}><Catatan>{usai && KEGIATAN[s.a].mulai !== KEGIATAN[s.b].mulai ? 'Mulainya boleh berbeda. Yang dibandingkan adalah lamanya, dari mulai sampai selesai.' : 'Pita yang lebih panjang artinya kegiatan yang lebih lama.'}</Catatan></Blok>
    </>
  );
};
const UrutLamaPanel: React.FC = () => {
  const s = useUrutLama((v) => v);
  const k = kalimatUrutLama(s);
  const u = diTangga(s.letak);
  return (
    <>
      <Blok title="Urutan lama" say={k.suara || undefined}><Peringkat urut={k.benar ? u : null} label={['tersebentar', 'terlama']} nama={(x) => KEGIATAN[x as KegiatanId].nama} /></Blok>
      <Blok title="Lamanya">{URUT_LAMA[s.set].isi.map((x, i) => <Baris key={x} label={KEGIATAN[x].nama} warna={['#ef8a34', '#3f7fd0', '#46a35c'][i]}>{s.fase === 'selesai' ? lamanya(KEGIATAN[x].lama) : '…'}</Baris>)}</Blok>
      <Blok title="Ingat"><Catatan>Semua jam pasir dibalik bersama. Yang habis paling akhir adalah yang <b>terlama</b>.</Catatan></Blok>
    </>
  );
};

const PANEL: Record<string, React.FC> = { timbang: TimbangPanel, urutberat: UrutPanel, ukur: UkurPanel, putar: PutarPanel, tulis: TulisPanel, banding: LamaPanel, urutlama: UrutLamaPanel };
export const Panel: React.FC = () => {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Isi = PANEL[sub] ?? TimbangPanel;
  return (
    <>
      <Isi />
      <div className="border-t border-slate-200 pt-2"><Btn className="w-full bg-slate-100" onClick={() => void simpanKartu()}><ImageDown className={ic} />Simpan Kartu</Btn></div>
    </>
  );
};

/* --- docks ------------------------------------------------------------------------------- */
const TimbangDock: React.FC = () => {
  const s = useTimbang((v) => v);
  return (
    <>
      <Pilihan label="Benda di nampan" value={s.set} options={(Object.keys(SET) as SetId[]).map((id) => ({ id, label: SET[id].nama, gambar: gambar(SET[id].contoh) }))} onChange={pilihSet} />
      <Btn disabled={!s.kiri.length && !s.kanan.length} onClick={kosongkanTimbang}><Eraser className={ic} />Kosongkan Piring</Btn>
    </>
  );
};
const UrutDock: React.FC = () => {
  const s = useUrut((v) => v);
  const [a, b] = [diPiring(s.letak, 'kiri'), diPiring(s.letak, 'kanan')];
  const u = diTangga(s.letak) as BarangId[] | null;
  return (
    <>
      <Pilihan label="Tiga benda" value={s.set} options={(Object.keys(URUT) as UrutId[]).map((id) => ({ id, label: URUT[id].nama }))} onChange={pilihUrut} />
      <span className="px-3 text-[15px] font-semibold text-slate-600">{u ? (salahUrut(u.map((x) => BARANG[x].w)) ? 'Seret untuk menukar tempat' : 'Urutannya sudah tepat') : a.length && b.length ? 'Ketuk benda di piring untuk memindahkannya' : 'Ketuk atau seret bendanya'}</span>
    </>
  );
};
const UkurDock: React.FC = () => {
  const s = useUkur((v) => v);
  return (
    <>
      <Pilihan label="Benda" value={s.benda} options={DIUKUR.map((id) => ({ id, label: BARANG[id].nama, gambar: gambar(id) }))} onChange={(benda) => aturUkur({ benda })} />
      <Segment value={s.satuan} options={SEMUA_SATUAN.map((id) => ({ id, title: besar(SATUAN[id].nama), label: <><Gbr id={`s-${id}`} /><span className="max-[1240px]:hidden">{besar(id)}</span></> }))} onChange={(satuan) => aturUkur({ satuan })} />
      <Btn title="Ambil satu" className="!px-0" disabled={!s.di.length} onClick={ambilSatuan}><Minus className={ic} /></Btn>
      <Btn primary title="Tambah satu" onClick={tambahSatuan}><Plus className={ic} />Tambah 1</Btn>
    </>
  );
};
const Tambah: React.FC<{ label: string; nama: string; onChange: (k: -1 | 1) => void }> = ({ label, nama, onChange }) => (
  <div className="flex items-center rounded-[12px] bg-slate-100 p-1">
    <button type="button" aria-label={`Kurangi ${nama}`} onClick={() => onChange(-1)} className="flex h-14 w-14 items-center justify-center rounded-[9px] bg-white text-[var(--mod)] active:scale-95"><Minus className={ic} /></button>
    <span className="min-w-[72px] px-1.5 text-center text-[15px] font-bold text-slate-700">{label}</span>
    <button type="button" aria-label={`Tambah ${nama}`} onClick={() => onChange(1)} className="flex h-14 w-14 items-center justify-center rounded-[9px] bg-white text-[var(--mod)] active:scale-95"><Plus className={ic} /></button>
  </div>
);
const PutarDock: React.FC = () => {
  const s = useJam((v) => v);
  return (
    <>
      <Pilihan label="Kegiatan" value={s.main ? null : (SEHARI.find((k) => KEGIATAN[k].mulai === s.t) ?? null)} tampil={KEGIATAN[sedang(s.t)].nama} options={SEHARI.map((id) => ({ id, label: KEGIATAN[id].nama, ket: digital(KEGIATAN[id].mulai), gambar: gambar(`k-${id}`) }))} onChange={keKegiatan} />
      <Segment value={s.langkah} options={([60, 30, 5] as Langkah[]).map((id) => ({ id, title: `Jarum melompat ${id === 60 ? '1 jam' : `${id} menit`}`, label: id === 60 ? '1 jam' : `${id} menit` }))} onChange={langkahJam} />
      <Tambah label={s.langkah === 60 ? '1 jam' : `${s.langkah} menit`} nama="waktu" onChange={(k) => geserJam(k * s.langkah)} />
      <Btn primary onClick={putarSehari} title={s.main ? 'Berhenti' : 'Putar sehari'}>{s.main ? <Pause className={ic} /> : <Play className={ic} />}<span className="max-[1100px]:hidden">{s.main ? 'Berhenti' : 'Putar Sehari'}</span></Btn>
    </>
  );
};
const TulisDock: React.FC = () => {
  const s = useTulis((v) => v);
  const ok = s.cek === 'cocok';
  return (
    <>
      <Tambah label="Jam" nama="jam" onChange={(k) => ubahTulis(k, 0)} />
      <Tambah label="Menit" nama="menit" onChange={(k) => ubahTulis(0, k * 30)} />
      <Btn className={ok ? '!bg-[var(--mod)] !px-5 !text-white' : ''} onClick={jamLain}>Jam Lain<ArrowRight className={ic} /></Btn>
      {!ok && <Btn primary onClick={cekTulis}><Check className={ic} />Cocokkan</Btn>}
    </>
  );
};
const LamaDock: React.FC = () => {
  const s = useLama((v) => v);
  const opsi = DIBANDING.map((id) => ({ id, label: KEGIATAN[id].nama, gambar: gambar(`k-${id}`) }));
  return (
    <>
      <Pilihan label="Kegiatan kiri" value={s.a} options={opsi} onChange={(a) => pilihLama({ a })} />
      <Pilihan label="Kegiatan kanan" value={s.b} options={opsi} onChange={(b) => pilihLama({ b })} />
      {s.fase === 'selesai' && <Btn title="Kembali ke awal" className="!px-0" onClick={ulangLama}><RotateCcw className={ic} /></Btn>}
      <Btn primary glow={s.fase === 'siap'} disabled={s.fase === 'jalan'} onClick={putarLama}><Play className={ic} />{s.fase === 'selesai' ? 'Putar Lagi' : 'Putar Waktu'}</Btn>
    </>
  );
};
const UrutLamaDock: React.FC = () => {
  const s = useUrutLama((v) => v);
  return (
    <>
      <Pilihan label="Tiga kegiatan" value={s.set} options={(Object.keys(URUT_LAMA) as UrutLamaId[]).map((id) => ({ id, label: URUT_LAMA[id].nama }))} onChange={pilihUrutLama} />
      <Btn primary glow={s.fase === 'siap'} disabled={s.fase === 'jalan'} onClick={putarUrutLama}><Play className={ic} />{s.fase === 'selesai' ? 'Putar Lagi' : 'Putar Waktu'}</Btn>
    </>
  );
};
const DOCK: Record<string, React.FC> = { timbang: TimbangDock, urutberat: UrutDock, ukur: UkurDock, putar: PutarDock, tulis: TulisDock, banding: LamaDock, urutlama: UrutLamaDock };
export const Dock: React.FC = () => {
  const sub = useUi((s) => s.sub[s.activeModule]);
  const Isi = DOCK[sub] ?? TimbangDock;
  return <Isi />;
};
