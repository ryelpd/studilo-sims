import React, { useEffect, useRef } from 'react';
import { ArrowLeftRight, Check, ChevronRight, Download, Eraser, NotebookPen, Pause, Play, ZoomIn, ZoomOut } from 'lucide-react';
import { useUi, type ModuleId } from '../../store/uiStore';
import * as S from '../../store/labStore';
import * as N from '../../math/napas';
import { simpanLaporan } from '../scenes/laporan';
import { foto } from './foto';
import { Baris, Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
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
  const o = s.organ && N.ORGAN[s.organ];
  const m = N.MODE[s.mode];
  return (
    <>
      {o ? (
        <Blok title={o.nama} say={`${o.nama}. ${o.singkat}. ${o.fungsi} ${o.ciri}`}>
          <p className="pb-1 text-[13px] font-bold text-slate-500">{o.singkat}</p>
          <Catatan>{o.fungsi}</Catatan>
          <Catatan>{o.ciri}</Catatan>
        </Blok>
      ) : s.zoom ? (
        <Blok title="Pertukaran gas" say="Oksigen dari udara menembus dinding alveolus yang tipis lalu masuk ke darah. Karbon dioksida dari darah masuk ke alveolus lalu dihembuskan.">
          <Catatan><b className="text-[#1d6fc4]">Oksigen (O₂)</b> menembus dinding alveolus yang tipis, lalu masuk ke darah.</Catatan>
          <Catatan><b className="text-[#b04a77]">Karbon dioksida (CO₂)</b> keluar dari darah ke alveolus, lalu dihembuskan.</Catatan>
          <Catatan>Darah menjadi merah cerah setelah mengambil oksigen.</Catatan>
        </Blok>
      ) : (
        <Blok title={s.fase === 'inspirasi' ? 'Inspirasi (tarik)' : 'Ekspirasi (embus)'} say={`${s.fase}. ${m[s.fase].join(' ')}`}>
          <div className="grid gap-1 pb-2">{m[s.fase].map((t, i) => <Butir key={t} no={i + 1} onClick={() => S.bacaMekanisme(i)}><span className="font-semibold">{t}</span></Butir>)}</div>
          <Catatan><b>Ingat:</b> paru-paru tidak punya otot sendiri. {m.otot} yang menggerakkannya.</Catatan>
        </Blok>
      )}
      <Blok title="Jalan udara">
        <div className="grid gap-1 pb-3">{N.SEMUA_ORGAN.map((k, i) => <Butir key={k} no={k === 'diafragma' ? undefined : i + 1} on={k === s.organ} sudah={s.dilihat.includes(k)} ket={k === 'diafragma' ? 'Otot yang menggerakkan udara' : undefined} onClick={() => S.pilihOrgan(k)}>{N.ORGAN[k].nama}</Butir>)}</div>
      </Blok>
    </>
  );
};
/** The slider follows the breath by itself while nobody holds it. */
const GeserNapas: React.FC = () => {
  const el = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let id = 0;
    const jalan = () => { if (el.current && S.anatomiStore.get().otomatis) el.current.value = String(Math.round(S.napas.v * 100)); id = requestAnimationFrame(jalan); };
    jalan();
    return () => cancelAnimationFrame(id);
  }, []);
  const fase = S.anatomiStore.use((q) => q.fase);
  return (
    <div className="w-[230px] px-2 max-[1100px]:w-[190px]">
      <div className="flex justify-between text-[13px] font-bold leading-none"><span className={fase === 'ekspirasi' ? 'text-[#b04a77]' : 'text-slate-400'}>Ekspirasi</span><span className={fase === 'inspirasi' ? 'text-[#1d6fc4]' : 'text-slate-400'}>Inspirasi</span></div>
      <input ref={el} type="range" min={0} max={100} defaultValue={0} aria-label="Geser napas dari ekspirasi ke inspirasi" className="geser" onChange={(e) => S.geserNapas(Number(e.target.value) / 100)} />
    </div>
  );
};
const DockAnatomi: React.FC = () => {
  const { mode, otomatis, zoom, organ } = S.anatomiStore.use((q) => q);
  return (
    <>
      <Segment<N.ModeNapas> value={mode} options={[{ id: 'dada', label: 'Dada', title: 'Pernapasan Dada' }, { id: 'perut', label: 'Perut', title: 'Pernapasan Perut' }]} onChange={S.pilihMode} />
      <GeserNapas />
      <Btn title={otomatis ? 'Hentikan napas otomatis' : 'Napas otomatis'} onClick={S.gantiOtomatis}>{otomatis ? <Pause className={ic} /> : <Play className={ic} />}<span className="max-[1100px]:hidden">Otomatis</span></Btn>
      <Btn primary title={zoom || organ ? 'Lihat semua' : 'Zoom Alveolus'} onClick={() => (organ ? S.pilihOrgan(null) : S.gantiZoom())}>{zoom || organ ? <ZoomOut className={ic} /> : <ZoomIn className={ic} />}{zoom || organ ? 'Lihat Semua' : 'Zoom Alveolus'}</Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const pilihan = <T extends string>(l: T[], d: Record<T, { nama: string }>) => l.map((id) => ({ id, label: d[id].nama, gambar: foto(`f-${id}`) }));
const PanelFaktor: React.FC = () => {
  const { faktor: f, uji } = S.faktorStore.use((q) => q);
  const n = N.frekuensi(f);
  const [a, b] = [uji[uji.length - 2], uji[uji.length - 1]];
  const kunci = ['aktivitas', 'usia', 'posisi', 'kondisi'] as Array<keyof N.Faktor>;
  return (
    <>
      <Blok title="Mengapa begitu?" say={`${n} napas per menit. ${kunci.map((k) => N.alasanFaktor(k, f)).join(' ')}`}>
        {kunci.map((k) => <div key={k} className="pb-1.5"><b className="block text-[13px] text-slate-500">{N.NAMA_FAKTOR[k]}</b><span className="block text-[15px] leading-snug text-slate-800">{N.alasanFaktor(k, f)}</span></div>)}
      </Blok>
      {a && b && <Blok title="Bandingkan" say={S.bandingkan(a, b)}><Baris label="Uji sebelumnya">{a.n}</Baris><Baris label="Uji terakhir" kuat>{b.n}</Baris><Catatan>{S.bandingkan(a, b)}</Catatan></Blok>}
      <Blok title="Uji yang adil">
        <Catatan>Ubah <b>satu faktor</b> saja, lalu catat. Dengan begitu kamu tahu penyebab perubahannya.</Catatan>
        {uji.length > 0 && <Btn className="mb-2 w-full" onClick={S.hapusUji}><Eraser className={ic} />Kosongkan catatan</Btn>}
        <p className="pb-3 text-[12.5px] leading-snug text-slate-500">Angkanya contoh untuk membandingkan. Napas setiap orang bisa berbeda.</p>
      </Blok>
    </>
  );
};
const DockFaktor: React.FC = () => {
  const f = S.faktorStore.use((q) => q.faktor);
  return (
    <>
      <Pilihan label="Aktivitas" value={f.aktivitas} options={pilihan(N.SEMUA_AKTIVITAS, N.AKTIVITAS)} onChange={(aktivitas) => S.ubah({ aktivitas })} />
      <Pilihan label="Usia" value={f.usia} options={pilihan(N.SEMUA_USIA, N.USIA)} onChange={(usia) => S.ubah({ usia })} />
      <Pilihan label="Posisi" value={f.posisi} options={pilihan(N.SEMUA_POSISI, N.POSISI)} onChange={(posisi) => S.ubah({ posisi })} />
      <Pilihan label="Kondisi" value={f.kondisi} options={pilihan(N.SEMUA_KONDISI, N.KONDISI)} onChange={(kondisi) => S.ubah({ kondisi })} />
      <Btn primary onClick={S.catatUji}><NotebookPen className={ic} />Catat</Btn>
    </>
  );
};

/* ------------------------------------------------- 3 */
const Kotak: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => <div className="mb-1.5 rounded-[10px] border-l-4 border-[var(--mod)] bg-slate-50 px-3 py-2"><b className="block text-[13px] text-slate-500">{label}</b><span className="text-[15px] leading-snug text-slate-800">{children}</span></div>;
const PanelKlinik: React.FC = () => {
  const s = S.klinikStore.use((q) => q);
  const g = N.GANGGUAN[s.kasus];
  const cocok = s.jawab === s.kasus;
  const kena = s.tempat === g.tempat;
  if (cocok)
    return (
      <Blok title={g.nama} say={`${g.nama}. Penyebab: ${g.penyebab} Organ terdampak: ${N.TEMPAT[g.tempat]}. ${g.terlihat} Penanganan awal: ${g.penanganan}`}>
        <Kotak label="Penyebab">{g.penyebab}</Kotak>
        <Kotak label={`Organ terdampak: ${N.TEMPAT[g.tempat]}`}>{g.terlihat}</Kotak>
        <Kotak label="Penanganan awal">{g.penanganan}</Kotak>
        <Kotak label="Apakah menular?">{g.menular ? 'Bisa menular, terutama yang disebabkan kuman.' : 'Tidak menular.'}</Kotak>
        <Btn primary className="my-1.5 w-full" onClick={S.kasusBerikut}>Pasien berikutnya<ChevronRight className={ic} /></Btn>
        <p className="pb-3 text-[12.5px] leading-snug text-slate-500">Kartu ini untuk belajar. Diagnosis yang sebenarnya dilakukan dokter.</p>
      </Blok>
    );
  return (
    <>
      <Blok title={`${g.pasien}, ${g.umur} tahun`} say={g.keluhan}>
        <Catatan>“{g.keluhan}”</Catatan>
        <div className="flex flex-wrap gap-1.5 pb-2">{g.gejala.map((t) => <span key={t} className="rounded-[7px] bg-slate-100 px-2.5 py-1 text-[13px] font-bold text-slate-700">{t}</span>)}</div>
      </Blok>
      <Blok title={kena ? 'Gangguan apa ini?' : 'Pindai dulu'}>
        {kena ? <Catatan>{g.terlihat}</Catatan> : <Catatan>Geser lensa ke empat tempat, atau pakai tombol di bawah. Cari yang tidak sehat.</Catatan>}
        {s.jawab && kena && <Catatan><b className="text-[var(--mod)]">{N.tanggapan(s.kasus, s.jawab)}</b></Catatan>}
        <div className="grid gap-1 pb-3">{N.SEMUA_GANGGUAN.map((k) => <Butir key={k} on={s.jawab === k} ket={`Di ${N.TEMPAT[N.GANGGUAN[k].tempat].toLowerCase()}`} onClick={() => S.jawabKasus(k)}>{N.GANGGUAN[k].nama}</Butir>)}</div>
      </Blok>
    </>
  );
};
const PINDAI: N.TempatId[] = ['hidung', 'bronkus', 'bronkiolus', 'alveolus'];
const DockKlinik: React.FC = () => {
  const s = S.klinikStore.use((q) => q);
  const kena = s.tempat === N.GANGGUAN[s.kasus].tempat;
  return (
    <>
      <Pilihan label="Pasien" value={s.kasus} options={N.SEMUA_GANGGUAN.map((id) => ({ id, label: `${N.GANGGUAN[id].pasien}${s.selesai.includes(id) ? ' ✓' : ''}`, gambar: foto(`p-${id}`) }))} onChange={S.pilihKasus} />
      <Segment<N.TempatId | '-'> value={s.tempat ?? '-'} options={PINDAI.map((id) => ({ id, label: id === 'hidung' ? 'Hidung' : N.TEMPAT[id], title: `Pindai ${N.TEMPAT[id].toLowerCase()}` }))} onChange={(t) => S.pindai(t as N.TempatId)} />
      <Btn primary disabled={!kena} title={s.banding ? `Lihat ${N.GANGGUAN[s.kasus].pasien}` : 'Bandingkan dengan yang sehat'} onClick={S.gantiBanding}><ArrowLeftRight className={ic} />{s.banding ? 'Lihat Pasien' : 'Lihat Sehat'}</Btn>
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelSehat: React.FC = () => {
  const { aktif, pilih } = S.sehatStore.use((q) => q);
  const n = N.kesegaran(aktif);
  const q = pilih && N.KEBIASAAN[pilih];
  const on = !!pilih && aktif.includes(pilih);
  return (
    <>
      <Blok title={N.sebutan(n)} say={`${N.sebutan(n)}. Kesegaran ${n} persen.`}>
        <div className="mb-2 h-4 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-[#2f8fef] transition-[width] duration-700" style={{ width: `${n}%` }} /></div>
        <Baris label="Kesegaran" kuat>{n}%</Baris>
        {q && <Catatan><b className={on ? 'text-emerald-700' : 'text-slate-700'}>{on ? q.nama : q.risiko}.</b> {on ? q.dampak : q.dampakRisiko}</Catatan>}
      </Blok>
      <Blok title="Kebiasaanku">
        <div className="grid gap-1 pb-2">{N.SEMUA_KEBIASAAN.map((k) => <Butir key={k} on={aktif.includes(k)} sudah={aktif.includes(k)} onClick={() => S.gantiKebiasaan(k)}>{N.KEBIASAAN[k].nama}</Butir>)}</div>
        <Btn primary className="mb-2 w-full" onClick={() => void simpanLaporan()}><Download className={ic} />Simpan Laporan</Btn>
        <p className="pb-3 text-[12.5px] leading-snug text-slate-500">Persennya contoh, bukan hasil pemeriksaan. Laporan juga memuat uji napas dan pasien yang sudah kamu kenali.</p>
      </Blok>
    </>
  );
};
const DockSehat: React.FC = () => {
  const aktif = S.sehatStore.use((q) => q.aktif);
  return (
    <>
      {N.SEMUA_KEBIASAAN.map((k) => {
        const on = aktif.includes(k);
        return (
          <button key={k} type="button" aria-pressed={on} title={N.KEBIASAAN[k].nama} onClick={() => S.gantiKebiasaan(k)} className={`relative flex h-[68px] w-[92px] flex-col items-center justify-end rounded-[10px] px-1 pb-1.5 text-[12.5px] font-bold leading-none transition whitespace-nowrap max-[1100px]:w-[88px] ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-500 hover:bg-slate-100'}`}>
            <img src={foto(`k-${k}`)} alt="" className={`mb-1 h-11 w-full object-contain transition ${on ? '' : 'opacity-60'}`} />{N.KEBIASAAN[k].pendek}
            {on && <Check className="absolute right-1 top-1 h-4 w-4 rounded-full bg-emerald-600 p-0.5 text-white" strokeWidth={4} />}
          </button>
        );
      })}
    </>
  );
};

const PANEL: Partial<Record<ModuleId, React.FC>> = { anatomi: PanelAnatomi, faktor: PanelFaktor, klinik: PanelKlinik, sehat: PanelSehat };
const DOCK: Partial<Record<ModuleId, React.FC>> = { anatomi: DockAnatomi, faktor: DockFaktor, klinik: DockKlinik, sehat: DockSehat };
export const Panel: React.FC = () => { const C = PANEL[useUi((s) => s.activeModule)] ?? PanelAnatomi; return <C />; };
export const Dock: React.FC = () => { const C = DOCK[useUi((s) => s.activeModule)] ?? DockAnatomi; return <C />; };
