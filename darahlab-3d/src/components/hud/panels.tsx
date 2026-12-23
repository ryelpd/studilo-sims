import React from 'react';
import { ArrowLeftRight, Check, ChevronRight, Download, ZoomOut } from 'lucide-react';
import { useUi, type ModuleId } from '../../store/uiStore';
import * as S from '../../store/labStore';
import * as D from '../../math/darah';
import { simpanLaporan } from '../scenes/laporan';
import { foto } from './foto';
import { Baris, Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
const Kecil: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="pb-3 text-[12.5px] leading-snug text-slate-500">{children}</p>;
const WARNA_GAS: Record<D.Gas, string> = { o2: '#c2302b', co2: '#1d5fc4', keduanya: '#7a4a9c' };
const NAMA_GAS: Record<D.Gas, string> = { o2: 'Darah kaya O₂', co2: 'Darah kaya CO₂', keduanya: 'Darah kaya O₂ dan kaya CO₂' };
/** A row that can be touched. */
export const Butir: React.FC<{ on?: boolean; sudah?: boolean; ket?: string; no?: number; onClick: () => void; children: React.ReactNode }> = ({ on, sudah, ket, no, onClick, children }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`flex min-h-12 w-full items-center gap-2.5 rounded-[10px] px-3 py-1.5 text-left text-[15px] font-bold leading-tight transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-50 text-slate-700 hover:bg-slate-100'}`}>
    {no !== undefined && <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] ${on ? 'bg-[var(--mod)] text-white' : 'bg-white text-slate-500'}`}>{no}</span>}
    <span className="flex-1">{children}{ket && <span className="block text-[12.5px] font-semibold text-slate-500">{ket}</span>}</span>
    {sudah && <Check className="h-4 w-4 shrink-0 text-emerald-600" aria-label="sudah dilihat" />}
  </button>
);

/* ------------------------------------------------- 1 */
const PanelAnatomi: React.FC = () => {
  const s = S.anatomiStore.use((q) => q);
  const b = s.bagian && D.BAGIAN[s.bagian];
  const p = s.pembuluh && D.PEMBULUH[s.pembuluh];
  return (
    <>
      {b ? (
        <Blok title={b.nama} say={`${b.nama}. ${b.fungsi} ${b.ciri}`}>
          <p className="pb-1 text-[13px] font-bold" style={{ color: WARNA_GAS[b.gas] }}>● {NAMA_GAS[b.gas]}</p>
          <Catatan>{b.fungsi}</Catatan>
          <Catatan>{b.ciri}</Catatan>
          <Catatan><b>{b.alur}</b></Catatan>
        </Blok>
      ) : p ? (
        <Blok title={p.nama} say={`${p.nama}, ${p.lain}. Dinding: ${p.dinding}. Aliran: ${p.aliran}. ${p.khas}.`}>
          <p className="pb-1 text-[13px] font-bold text-slate-500">{p.lain}</p>
          <Catatan><b>Dinding:</b> {p.dinding.toLowerCase()}</Catatan>
          <Catatan><b>Aliran:</b> {p.aliran.toLowerCase()}</Catatan>
          <Catatan><b>Ciri khas:</b> {p.khas.charAt(0).toLowerCase() + p.khas.slice(1)}</Catatan>
        </Blok>
      ) : (
        <Blok title="Satu kali detak" say={S.FASE.join(' ')}>
          <div className="grid gap-1 pb-2">{S.FASE.map((t, i) => <Butir key={t} no={i + 1} on={s.fase === i} onClick={() => S.bacaFase(i)}><span className="font-semibold">{t}</span></Butir>)}</div>
          <Kecil>Detaknya diperlambat supaya mudah diamati. Bagian kanan jantung ada di sebelah kirimu, seperti saat berhadapan dengan teman.</Kecil>
        </Blok>
      )}
      <Blok title="Bagian jantung">
        <div className="grid gap-1 pb-2">{D.SEMUA_BAGIAN.map((k) => <Butir key={k} on={k === s.bagian} sudah={s.dilihat.includes(k)} ket={D.BAGIAN[k].singkat} onClick={() => S.pilihBagian(k)}>{D.BAGIAN[k].nama}</Butir>)}</div>
      </Blok>
      <Blok title="Pembuluh darah">
        <div className="grid gap-1 pb-3">{D.SEMUA_PEMBULUH.map((k) => <Butir key={k} on={k === s.pembuluh} sudah={s.lensa.includes(k)} ket={D.PEMBULUH[k].lain} onClick={() => S.pilihPembuluh(k)}>{D.PEMBULUH[k].nama}</Butir>)}</div>
      </Blok>
    </>
  );
};
const DockAnatomi: React.FC = () => {
  const { bagian, pembuluh } = S.anatomiStore.use((q) => q);
  return (
    <>
      <span className="whitespace-nowrap pl-3 pr-1 text-[13px] font-bold leading-tight text-slate-500 max-[760px]:hidden">Lensa<br />pembuluh</span>
      <Segment<D.PembuluhId | '-'> value={pembuluh ?? '-'} options={D.SEMUA_PEMBULUH.map((id) => ({ id, label: D.PEMBULUH[id].nama, title: `${D.PEMBULUH[id].nama} (${D.PEMBULUH[id].lain.toLowerCase()})` }))} onChange={(p) => S.pilihPembuluh(p as D.PembuluhId)} />
      <Btn primary disabled={!bagian && !pembuluh} onClick={S.lihatSemua}><ZoomOut className={ic} />Lihat Semua</Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const PanelJalur: React.FC = () => {
  const s = S.jalurStore.use((q) => q);
  const a = D.AKTIVITAS[s.aktivitas];
  const dua = s.jalur === 'keduanya';
  return (
    <>
      <Blok title={D.JALUR[s.jalur].nama} say={`${D.JALUR[s.jalur].nama}. ${D.JALUR[s.jalur].kalimat.replaceAll('→', 'ke')}`}>
        {dua ? (
          <>
            <Catatan><b>Kecil:</b> {D.JALUR.kecil.ringkas}. Darah melepas CO₂ dan mengambil O₂.</Catatan>
            <Catatan><b>Besar:</b> {D.JALUR.besar.ringkas}. Darah memberi O₂ dan mengambil CO₂.</Catatan>
            <Catatan>Karena melewati jantung dua kali, namanya <b>peredaran darah ganda</b>.</Catatan>
          </>
        ) : (
          <div className="grid gap-1 pb-3">{D.SINGGAH[s.jalur as 'kecil' | 'besar'].map((q, i) => <Butir key={q.nama} no={i + 1} on={s.singgah === i} ket={q.ket} onClick={() => S.bacaSinggah(s.jalur as 'kecil' | 'besar', i)}>{q.nama}<span className="ml-1.5" style={{ color: WARNA_GAS[q.gas] }} aria-label={NAMA_GAS[q.gas]}>●</span></Butir>)}</div>
        )}
      </Blok>
      <Blok title="Detak jantung" say={`${a.nama}, ${a.bpm} detak per menit. ${a.alasan}`}>
        <Baris label={a.nama} kuat>{a.bpm} BPM</Baris>
        <Catatan>{a.alasan}</Catatan>
        <Kecil>BPM artinya detak per menit. Angkanya contoh; detak setiap orang bisa berbeda.</Kecil>
      </Blok>
    </>
  );
};
const DockJalur: React.FC = () => {
  const s = S.jalurStore.use((q) => q);
  return (
    <>
      <Segment<D.JalurId> value={s.jalur} options={D.SEMUA_JALUR.map((id) => ({ id, label: D.JALUR[id].pendek, title: D.JALUR[id].nama }))} onChange={S.pilihJalur} />
      <span className="mx-1 h-10 w-px bg-slate-200" />
      <Segment<D.AktivitasId> value={s.aktivitas} options={D.SEMUA_AKTIVITAS.map((id) => ({ id, label: D.AKTIVITAS[id].nama, title: `${D.AKTIVITAS[id].nama}, ${D.AKTIVITAS[id].bpm} detak per menit` }))} onChange={S.pilihAktivitas} />
    </>
  );
};

/* ------------------------------------------------- 3 */
const Kotak: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => <div className="mb-1.5 rounded-[10px] border-l-4 border-[var(--mod)] bg-slate-50 px-3 py-2"><b className="block text-[13px] text-slate-500">{label}</b><span className="text-[15px] leading-snug text-slate-800">{children}</span></div>;
const PanelKlinik: React.FC = () => {
  const s = S.klinikStore.use((q) => q);
  const g = D.GANGGUAN[s.kasus];
  const cukup = s.dipakai.includes(g.alat);
  if (s.jawab === s.kasus)
    return (
      <Blok title={g.nama} say={`${g.nama}, ${g.lain}. Penyebab: ${g.penyebab} Pencegahan: ${g.pencegahan}`}>
        <p className="pb-1.5 text-[13px] font-bold text-slate-500">{g.lain}</p>
        <Kotak label="Temuan">{g.hasil[g.alat]}</Kotak>
        <Kotak label="Penyebab">{g.penyebab}</Kotak>
        <Kotak label="Pencegahan">{g.pencegahan}</Kotak>
        <Btn primary className="my-1.5 w-full" onClick={S.kasusBerikut}>Pasien berikutnya<ChevronRight className={ic} /></Btn>
        <Kecil>Kartu ini untuk belajar. Diagnosis yang sebenarnya dilakukan dokter.</Kecil>
      </Blok>
    );
  return (
    <>
      <Blok title={`${g.pasien}, ${g.umur} tahun`} say={g.keluhan}>
        <Catatan>“{g.keluhan}”</Catatan>
        <div className="flex flex-wrap gap-1.5 pb-2">{g.gejala.map((t) => <span key={t} className="rounded-[7px] bg-slate-100 px-2.5 py-1 text-[13px] font-bold text-slate-700">{t}</span>)}</div>
      </Blok>
      <Blok title="Hasil periksa">
        {D.SEMUA_ALAT.map((a) => s.dipakai.includes(a) ? <Kotak key={a} label={D.ALAT[a].nama}>{a === 'tensi' && <b className="block">{g.tensi[0]}/{g.tensi[1]} mmHg · nadi {g.nadi}</b>}{g.hasil[a]}</Kotak> : <Butir key={a} onClick={() => S.pakaiAlat(a)}><span className="text-slate-500">{D.ALAT[a].nama}</span></Butir>)}
      </Blok>
      <Blok title={cukup ? 'Gangguan apa ini?' : 'Kartu analisis'}>
        {s.jawab && cukup && <Catatan><b className="text-[var(--mod)]">{D.tanggapan(s.kasus, s.jawab)}</b></Catatan>}
        <div className="grid gap-1 pb-3">{D.SEMUA_GANGGUAN.map((k) => <Butir key={k} on={s.jawab === k} ket={D.GANGGUAN[k].lain} onClick={() => S.jawabKasus(k)}>{D.GANGGUAN[k].nama}</Butir>)}</div>
      </Blok>
    </>
  );
};
const DockKlinik: React.FC = () => {
  const s = S.klinikStore.use((q) => q);
  return (
    <>
      <Pilihan label="Pasien" value={s.kasus} options={D.SEMUA_GANGGUAN.map((id) => ({ id, label: `${D.GANGGUAN[id].pasien}${s.selesai.includes(id) ? ' ✓' : ''}`, gambar: foto(`p-${id}`) }))} onChange={S.pilihKasus} />
      <Segment<D.AlatId | '-'> value={s.alat ?? '-'} options={D.SEMUA_ALAT.map((id) => ({ id, label: D.ALAT[id].pendek, title: D.ALAT[id].nama }))} onChange={(a) => S.pakaiAlat(a as D.AlatId)} />
      <Btn primary disabled={!s.alat || s.ukur} title={s.banding ? `Lihat ${D.GANGGUAN[s.kasus].pasien}` : 'Bandingkan dengan yang sehat'} onClick={S.gantiBanding}><ArrowLeftRight className={ic} />{s.banding ? 'Lihat Pasien' : 'Lihat Sehat'}</Btn>
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelSehat: React.FC = () => {
  const { aktif, pilih } = S.sehatStore.use((q) => q);
  const n = D.kesehatan(aktif);
  const q = pilih && D.KEBIASAAN[pilih];
  const daftar = (sehat: boolean) => <div className="grid gap-1 pb-2">{D.SEMUA_KEBIASAAN.filter((k) => D.KEBIASAAN[k].sehat === sehat).map((k) => <Butir key={k} on={aktif.includes(k)} sudah={aktif.includes(k) && sehat} onClick={() => S.gantiKebiasaan(k)}>{D.KEBIASAAN[k].nama}</Butir>)}</div>;
  return (
    <>
      <Blok title={D.sebutan(n)} say={`${D.sebutan(n)}. Kesehatan jantung ${n} persen.`}>
        <div className="mb-2 h-4 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-[#ef4444] transition-[width] duration-700" style={{ width: `${n}%` }} /></div>
        <Baris label="Kesehatan jantung" kuat>{n}%</Baris>
        {q && <Catatan><b>{q.nama}{pilih && aktif.includes(pilih) ? '' : ' (dilepas)'}.</b> {q.dampak}</Catatan>}
        <Btn primary className="my-1.5 w-full" onClick={() => void simpanLaporan()}><Download className={ic} />Simpan Laporan</Btn>
      </Blok>
      <Blok title="Menjaga jantung">{daftar(true)}</Blok>
      <Blok title="Membebani jantung">{daftar(false)}<Kecil>Persennya contoh, bukan hasil pemeriksaan. Laporan juga memuat pasien yang sudah kamu kenali.</Kecil></Blok>
    </>
  );
};
const DockSehat: React.FC = () => {
  const aktif = S.sehatStore.use((q) => q.aktif);
  return (
    <>
      {D.SEMUA_KEBIASAAN.map((k, i) => {
        const on = aktif.includes(k);
        return (
          <React.Fragment key={k}>
            {i === 4 && <span className="mx-1 h-12 w-px bg-slate-200" />}
            <button type="button" aria-pressed={on} title={D.KEBIASAAN[k].nama} onClick={() => S.gantiKebiasaan(k)} className={`relative flex h-[68px] w-[90px] flex-col items-center justify-end whitespace-nowrap rounded-[10px] px-1 pb-1.5 text-[12px] font-bold leading-none transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-500 hover:bg-slate-100'}`}>
              <img src={foto(`k-${k}`)} alt="" className={`mb-1 h-11 w-full object-contain transition ${on ? '' : 'opacity-60'}`} />{D.KEBIASAAN[k].pendek}
              {on && <Check className="absolute right-1 top-1 h-4 w-4 rounded-full bg-[var(--mod)] p-0.5 text-white" strokeWidth={4} />}
            </button>
          </React.Fragment>
        );
      })}
    </>
  );
};

const PANEL: Record<ModuleId, React.FC> = { anatomi: PanelAnatomi, jalur: PanelJalur, klinik: PanelKlinik, sehat: PanelSehat };
const DOCK: Record<ModuleId, React.FC> = { anatomi: DockAnatomi, jalur: DockJalur, klinik: DockKlinik, sehat: DockSehat };
export const Panel: React.FC = () => { const C = PANEL[useUi((s) => s.activeModule)]; return <C />; };
export const Dock: React.FC = () => { const C = DOCK[useUi((s) => s.activeModule)]; return <C />; };
