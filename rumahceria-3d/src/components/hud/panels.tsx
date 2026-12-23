import React from 'react';
import { BookOpen, Check, Compass, House, Image, Leaf, Presentation, Square, Trash2, Undo2, Volume2, Wind } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { bandingStore, ceritakanDenah, denahStore, gantiJendela, ketukTempat, ketukTitik, lepaskan, mulaiPresentasi, petaStore, pilihAlat, pilihIbadah, pilihKuas, pilihLensa, pilihStempel, rawatStore, semuaRumah, urung } from '../../store/labStore';
import * as R from '../../math/rumah';
import { simpanDenah } from '../scenes/cetakan';
import { Blok, Btn, Catatan, Pilihan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
export const foto = (id: string) => `${import.meta.env.BASE_URL}assets/gambar/${id}.webp`;
/** Picture button of the dock. */
const Gambar: React.FC<{ src: string; label: string; ket?: string; on: boolean; selesai?: boolean; ajak?: boolean; onClick: () => void; ringkas?: boolean }> = ({ src, label, ket, on, selesai, ajak, onClick, ringkas }) => {
  const buku = useUi((s) => s.inspectorOpen);
  return (
  <button type="button" title={label} aria-label={label} aria-pressed={on} onClick={onClick} className={`relative flex h-16 min-w-16 items-center justify-center gap-2 rounded-[10px] px-2 text-left transition active:scale-[0.98] ${on ? 'bg-[var(--mod)] text-white' : 'text-slate-700 hover:bg-slate-100'} ${ajak ? 'ajak' : ''}`}>
    <span className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[9px] ${on ? 'bg-white' : ''}`}><img src={src} alt="" draggable={false} className="h-[50px] w-[50px] object-contain" /></span>
    <span className={`leading-tight ${ringkas ? (buku ? 'max-[1180px]:hidden' : 'max-[960px]:hidden') : ''}`}><b className="block whitespace-nowrap text-[14.5px]">{label}</b>{ket && <span className={`block whitespace-nowrap text-[12.5px] font-semibold ${on ? 'text-white/85' : 'text-slate-500'}`}>{ket}</span>}</span>
    {selesai && <span className="absolute -right-0.5 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>}
  </button>
  );
};
const Butir: React.FC<{ src?: string; on: boolean; cek: boolean; atas?: string; isi: React.ReactNode; onClick: () => void }> = ({ src, on, cek, atas, isi, onClick }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`mb-0.5 flex min-h-16 w-full items-center gap-2.5 rounded-[10px] px-2 py-1 text-left transition ${on ? 'bg-[var(--mod-tint)]' : 'hover:bg-slate-100'}`}>
    {src && <img src={src} alt="" draggable={false} className="h-12 w-12 shrink-0 object-contain" />}
    <span className="min-w-0 flex-1 leading-tight">{atas && <span className="block text-[13px] font-semibold text-slate-500">{atas}</span>}<b className="block text-[15px] text-slate-900">{isi}</b></span>
    {cek ? <Check className="h-5 w-5 shrink-0 text-emerald-600" strokeWidth={3} /> : <Volume2 className="h-5 w-5 shrink-0 text-slate-400" />}
  </button>
);

/* ------------------------------------------------- 1 */
const PanelBanding: React.FC = () => {
  const { titik, dilihat } = bandingStore.use((s) => s);
  const semua = 'Rumah yang bersih dan rapi membuat keluarga sehat dan nyaman. Ayo merawat rumah bersama!';
  return (
    <>
      <Blok title="Cara merawat rumah">
        {R.SEMUA_TITIK.map((t) => <Butir key={t} src={foto(`tt-${t}`)} on={titik === t} cek={dilihat.includes(t)} atas={R.TITIK[t].nama} isi={dilihat.includes(t) ? R.TITIK[t].rawat : '. . .'} onClick={() => ketukTitik(t)} />)}
      </Blok>
      <Blok title={titik ? 'Supaya apa?' : 'Ingat, ya!'} say={titik ? R.TITIK[titik].untuk : semua}><Catatan>{titik ? R.TITIK[titik].untuk : semua}</Catatan></Blok>
    </>
  );
};
const DockBanding: React.FC = () => {
  const { titik, dilihat } = bandingStore.use((s) => s);
  return (
    <>
      {R.SEMUA_TITIK.map((t) => <Gambar key={t} src={foto(`tt-${t}`)} label={R.TITIK[t].nama} on={titik === t} selesai={dilihat.includes(t)} onClick={() => ketukTitik(t)} ringkas />)}
      <Btn title="Lihat kedua rumah" disabled={!titik} onClick={semuaRumah}><House className={ic} /><span className="max-[1240px]:hidden">Dua rumah</span></Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const gbrAlat = (a: R.AreaId, x: R.AlatId) => foto(`al-${x}${x === 'sapu' || x === 'rak' ? `-${a}` : ''}`);
const PanelRawat: React.FC = () => {
  const a = useUi((s) => s.sub.rawat) as R.AreaId;
  const { alat, beres, jendela } = rawatStore.use((s) => s);
  const habis = !R.sisa(a, beres[a]).length;
  return (
    <>
      <Blok title={`Merawat ${R.AREA[a].nama.toLowerCase()}`}>
        {R.SEMUA_ALAT.map((x) => {
          const n = R.KOTORAN[a].filter((k) => k.alat === x).length;
          const s = R.sisa(a, beres[a], x).length;
          return (
            <button key={x} type="button" aria-pressed={alat === x} onClick={() => pilihAlat(x)} className={`mb-0.5 flex min-h-16 w-full items-center gap-2.5 rounded-[10px] px-2 py-1 text-left transition ${alat === x ? 'bg-[var(--mod-tint)]' : 'hover:bg-slate-100'}`}>
              <img src={gbrAlat(a, x)} alt="" draggable={false} className="h-12 w-12 shrink-0 object-contain" />
              <span className="min-w-0 flex-1 leading-tight">
                <b className="block text-[15px] text-slate-900">{R.AREA[a].alat[x].tugas}</b>
                <span className="mt-1.5 flex gap-1">{Array.from({ length: n }, (_, i) => <span key={i} className={`h-2.5 flex-1 rounded-full transition ${i < n - s ? 'bg-emerald-500' : 'bg-slate-200'}`} />)}</span>
              </span>
              <Check className={`h-5 w-5 shrink-0 ${s ? 'text-slate-200' : 'text-emerald-600'}`} strokeWidth={3} />
            </button>
          );
        })}
      </Blok>
      <Btn className="w-full border-2 border-slate-200" onClick={gantiJendela}><Wind className={ic} />{jendela ? 'Tutup jendela' : 'Buka jendela'}</Btn>
      <Blok title="Mengapa dirawat?" say={habis ? R.AREA[a].hebat : 'Rumah yang bersih membuat kita sehat dan betah.'}><Catatan>{habis ? R.AREA[a].hebat : 'Rumah yang bersih membuat kita sehat dan betah.'}</Catatan></Blok>
    </>
  );
};
const DockRawat: React.FC = () => {
  const a = useUi((s) => s.sub.rawat) as R.AreaId;
  const { alat, beres } = rawatStore.use((s) => s);
  return (
    <>
      {R.SEMUA_ALAT.map((x) => <Gambar key={x} src={gbrAlat(a, x)} label={R.AREA[a].alat[x].nama} on={alat === x} selesai={!R.sisa(a, beres[a], x).length} onClick={() => pilihAlat(x)} ringkas />)}
      <Btn title="Urungkan" className="!px-0" disabled={!beres[a].length} onClick={urung}><Undo2 className={ic} /></Btn>
    </>
  );
};

/* ------------------------------------------------- 3 */
const Nama: React.FC<{ t: R.TempatId; on: boolean; cek: boolean }> = ({ t, on, cek }) => (
  <button type="button" aria-pressed={on} onClick={() => ketukTempat(t)} className={`flex min-h-12 items-center gap-1.5 rounded-[9px] border-2 px-2 text-[14px] font-bold transition ${on ? 'border-[var(--mod)] bg-[var(--mod-tint)] text-[var(--mod)]' : 'border-slate-200 text-slate-800 hover:bg-slate-100'}`}>
    <img src={foto(`tp-${t}`)} alt="" draggable={false} className="h-9 w-9 object-contain" />{R.TEMPAT[t].nama}{cek && <Check className="h-4 w-4 text-emerald-600" strokeWidth={3} />}
  </button>
);
const PanelPeta: React.FC = () => {
  const { lensa, tempat, letak, alam } = petaStore.use((s) => s);
  if (lensa === 'letak')
    return (
      <Blok title="Di sekitar rumahku" say={tempat ? R.kalimatTempat(tempat) : 'Budi menghadap ke rumah. Tangan kanan Budi sama dengan tangan kananmu.'}>
        {R.SEMUA_ARAH.map((a) => (
          <div key={a} className="mb-1.5">
            <p className="mb-0.5 text-[13px] font-bold text-slate-500">{R.ARAH[a].di} rumahku</p>
            <div className="flex flex-wrap gap-1">{R.SEMUA_TEMPAT.filter((t) => t !== 'rumahku' && R.arahTempat(t) === a).map((t) => <Nama key={t} t={t} on={tempat === t} cek={letak.includes(t)} />)}</div>
          </div>
        ))}
        <p className="pb-2 pt-0.5 text-[13px] leading-snug text-slate-500">Budi menghadap ke rumah. Tangan kanan Budi sama dengan tangan kananmu.</p>
      </Blok>
    );
  return (
    <>
      {([true, false] as const).map((q) => (
        <Blok key={String(q)} title={q ? 'Lingkungan alami' : 'Lingkungan buatan'} say={q ? 'Lingkungan alami ada dengan sendirinya. Contohnya pohon, sungai, dan rumput.' : 'Lingkungan buatan dibuat oleh manusia. Contohnya rumah, jalan, sekolah, dan jembatan.'}>
          <p className="mb-1 flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-600"><span className="h-3.5 w-3.5 rounded-full" style={{ background: q ? '#3fb35a' : '#3f8fe0' }} />{q ? 'Ada dengan sendirinya' : 'Dibuat oleh manusia'}</p>
          <div className="flex flex-wrap gap-1 pb-1.5">{R.SEMUA_TEMPAT.filter((t) => R.TEMPAT[t].alami === q).map((t) => <Nama key={t} t={t} on={tempat === t} cek={alam.includes(t)} />)}</div>
        </Blok>
      ))}
    </>
  );
};
const DockPeta: React.FC = () => {
  const { lensa } = petaStore.use((s) => s);
  return <Segment<'letak' | 'alam'> value={lensa} onChange={pilihLensa} options={[{ id: 'letak', title: 'Letak Rumah', label: <><Compass className={ic} />Letak Rumah</> }, { id: 'alam', title: 'Alami atau Buatan', label: <><Leaf className={ic} />Alami atau Buatan</> }]} />;
};

/* ------------------------------------------------- 4 */
const PanelDenah: React.FC = () => {
  const s = denahStore.use((x) => x);
  const q = R.sekitar(s);
  const ada = R.SEMUA_ARAH.some((a) => q[a].length);
  return (
    <>
      <Blok title="Cerita denahku">
        {R.SEMUA_ARAH.map((a) => (
          <p key={a} className="flex min-h-10 items-center gap-2 border-b border-slate-100 py-1 text-[15px] leading-tight last:border-b-0">
            <span className="w-[76px] shrink-0 text-[13px] font-semibold text-slate-500">{R.ARAH[a].nama}</span>
            <b className={q[a].length ? 'text-slate-900' : 'font-normal text-slate-400'}>{q[a].length ? R.daftar(q[a]) : 'belum ada'}</b>
          </p>
        ))}
        {!ada && <Catatan>Tempel gambar atau lukis jalan di sekitar rumahmu.</Catatan>}
      </Blok>
      <Btn primary className="w-full" glow={ada} onClick={mulaiPresentasi}><Presentation className={ic} />Tampilkan Layar Penuh</Btn>
      <Btn className="w-full border-2 border-slate-200" onClick={() => void simpanDenah()}><Image className={ic} />Simpan Denah (PNG)</Btn>
      <p className="pb-2 text-[13px] leading-snug text-slate-500">Seret gambar ke luar kertas untuk melepasnya. Denahmu hanya ada di perangkat ini.</p>
    </>
  );
};
const DockDenah: React.FC = () => {
  const s = denahStore.use((x) => x);
  const kini = s.tempel.find((t) => t.no === s.pilih);
  const ST: R.StempelId[] = ['sekolah', 'tetangga', 'taman', 'toko', 'pohon', 'bunga', ...R.SEMUA_IBADAH];
  return (
    <>
      <div role="group" aria-label="Kuas" className="flex gap-1 rounded-[12px] bg-slate-100 p-1">
        {R.SEMUA_KUAS.map((k) => (
          <button key={k} type="button" title={`Kuas ${R.KUAS[k].nama}`} aria-label={`Kuas ${R.KUAS[k].nama}`} aria-pressed={s.kuas === k} onClick={() => pilihKuas(k)} className={`flex h-16 min-w-16 flex-col items-center justify-center gap-1 rounded-[9px] px-2 text-[13.5px] font-bold transition ${s.kuas === k ? 'bg-white text-[var(--mod)] shadow-[0_1px_3px_rgba(20,20,19,0.25)]' : 'text-slate-600 hover:bg-white/60'}`}>
            <svg width="50" height="22" viewBox="0 0 50 22" aria-hidden="true"><path d="M7 13C16 5 32 19 43 9" fill="none" stroke={R.KUAS[k].warna} strokeWidth="13" strokeLinecap="round" />{k === 'jalan' && <path d="M7 13C16 5 32 19 43 9" fill="none" stroke="#fff" strokeWidth="1.8" strokeDasharray="5 4" />}</svg>
            {R.KUAS[k].nama}
          </button>
        ))}
      </div>
      <Pilihan<R.StempelId> label="Tempel" value={null} tampil={s.stempel ? R.STEMPEL[s.stempel].nama : 'Gambar'} options={ST.map((id) => ({ id, label: R.STEMPEL[id].nama, gambar: foto(`st-${id}`) }))} onChange={(v) => ((R.SEMUA_IBADAH as string[]).includes(v) ? pilihIbadah(v as R.IbadahId) : pilihStempel(v, true))} />
      {kini && kini.id !== 'rumahku' ? <Btn title="Lepas gambar" onClick={() => lepaskan(kini.no)}><Trash2 className={ic} />Lepas</Btn> : <Btn title="Bacakan denahku" onClick={ceritakanDenah}>{s.baca ? <Square className="h-5 w-5" fill="currentColor" /> : <BookOpen className={ic} />}<span className="max-[1100px]:hidden">{s.baca ? 'Berhenti' : 'Bacakan'}</span></Btn>}
      <Btn title="Urungkan" className="!px-0" disabled={!s.lama.length} onClick={urung}><Undo2 className={ic} /></Btn>
    </>
  );
};
const PANEL: Record<string, [React.FC, React.FC]> = { banding: [PanelBanding, DockBanding], ruang: [PanelRawat, DockRawat], halaman: [PanelRawat, DockRawat], peta: [PanelPeta, DockPeta], denah: [PanelDenah, DockDenah] };
export const Panel: React.FC = () => { const [P] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <P />; };
export const Dock: React.FC = () => { const [, D] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <D />; };
