import React from 'react';
import { CloudSun, Image, Lightbulb, PawPrint, Play, Square, Thermometer, Undo2, Volume2, Wand2 } from 'lucide-react';
import { Blok, Btn, Catatan, Pilihan, Segment } from './ui';
import { Rel } from './Rel';
import { amati, bandingStore, bantuKegiatan, harikuStore, isiJendela, kegiatanStore, ketukLangit, kini, langitStore, lengkap, pilihBentuk, pilihHariku, pilihLensa, putarHari, putarHariku, taruhKegiatan } from '../../store/labStore';
import { AMAT, BENTUK, KEGIATAN, LANGIT, LENSA, SEMUA_LENSA, SEMUA_WAKTU, WAKTU, pilihanWaktu, tampak, type AmatId, type Bentuk, type KegiatanId, type LensaId } from '../../math/langit';
import { sayText } from '../../math/speech';
import { useUi, type ModuleId } from '../../store/uiStore';
import { simpanPoster } from '../scenes/poster';

/* Notebook page (right) and dock (bottom) of every module. */

export const foto = (k: KegiatanId) => `${import.meta.env.BASE_URL}assets/kegiatan/${k}.webp`;
const ic = 'h-6 w-6';

/* ------------------------------------------------- 1 */
const PanelLangit: React.FC = () => {
  const { waktu, ketuk, bentuk } = langitStore.use((s) => s);
  const ada = tampak(WAKTU[waktu].jam);
  const fakta = ketuk ? LANGIT[ketuk].tahu : waktu === 'malam' ? 'Lampu rumah dinyalakan supaya kita bisa melihat.' : 'Coba tarik matahari di langitnya dengan jarimu.';
  return (
    <>
      <Blok title={`${WAKTU[waktu].nama} hari`} say={WAKTU[waktu].kalimat}>
        <div className="mb-1 h-2.5 rounded-full" style={{ background: WAKTU[waktu].warna }} />
        <Catatan>Yang terlihat di langit:</Catatan>
        <div className="grid grid-cols-2 gap-1.5">
          {ada.map((id) => (
            <button key={id} type="button" onClick={() => tampak(kini.jam).includes(id) && ketukLangit(id)} className={`flex h-16 items-center justify-center gap-2 rounded-[10px] text-[16px] font-bold transition ${ketuk === id ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{LANGIT[id].nama}</button>
          ))}
        </div>
      </Blok>
      {waktu === 'malam' && (
        <Blok title="Bentuk bulan" say={BENTUK[bentuk].kalimat}>
          <Segment<Bentuk> value={bentuk} onChange={pilihBentuk} options={(Object.keys(BENTUK) as Bentuk[]).map((id) => ({ id, label: BENTUK[id].nama }))} />
        </Blok>
      )}
      <Blok title={ketuk ? `Tentang ${LANGIT[ketuk].nama.toLowerCase()}` : 'Coba, yuk!'} say={fakta}><Catatan>{fakta}</Catatan></Blok>
    </>
  );
};
const DockLangit: React.FC = () => {
  const main = langitStore.use((s) => s.main);
  return (
    <>
      <Rel />
      <Btn primary onClick={putarHari}>{main ? <Square className="h-5 w-5 shrink-0" fill="currentColor" /> : <Play className={`${ic} shrink-0`} fill="currentColor" />}{main ? 'Berhenti' : 'Putar Sehari'}</Btn>
    </>
  );
};

/* ------------------------------------------------- 2 */
const IKON: Record<LensaId, React.FC<{ className?: string }>> = { benda: CloudSun, cahaya: Lightbulb, udara: Thermometer, suasana: PawPrint };
const Sel: React.FC<{ id: AmatId }> = ({ id }) => {
  const { dilihat, akhir } = bandingStore.use((s) => s);
  const sudah = dilihat.includes(id);
  return (
    <button type="button" disabled={!sudah} onClick={() => sayText(AMAT[id].kalimat)} className={`flex min-h-8 w-full items-center gap-1.5 rounded-[7px] px-1.5 text-left text-[14px] font-bold leading-tight ${sudah ? (akhir === id ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-800 hover:bg-slate-100') : 'text-slate-400'}`}>
      <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border-2 text-[13px] leading-none ${sudah ? 'border-[#2f9468] bg-[#2f9468] text-white' : 'border-slate-300'}`}>{sudah ? '✓' : ''}</span>
      {sudah ? AMAT[id].nama : '…'}
    </button>
  );
};
const PanelBanding: React.FC = () => {
  const { lensa } = bandingStore.use((s) => s);
  return (
    <Blok title="Hasil pengamatanku" say={LENSA[lensa].simpulan}>
      <div className="grid grid-cols-2 gap-x-2 text-center text-[16px] font-bold">
        <span className="rounded-[8px] py-1.5" style={{ background: WAKTU.siang.warna }}>Siang</span>
        <span className="rounded-[8px] py-1.5" style={{ background: WAKTU.malam.warna }}>Malam</span>
      </div>
      {SEMUA_LENSA.map((l) => (
        <div key={l} className={`mt-1.5 rounded-[10px] px-1 pb-1.5 pt-1 ${l === lensa ? 'bg-slate-50 outline outline-2 outline-[var(--mod)]' : ''}`}>
          <p className="px-1.5 text-[14px] font-semibold text-slate-500">{LENSA[l].nama}</p>
          <div className="grid grid-cols-2 gap-x-2">
            <div>{LENSA[l].siang.map((a) => <Sel key={a} id={a} />)}</div>
            <div>{LENSA[l].malam.map((a) => <Sel key={a} id={a} />)}</div>
          </div>
        </div>
      ))}
    </Blok>
  );
};
const DockBanding: React.FC = () => {
  const { lensa, dilihat } = bandingStore.use((s) => s);
  const sisa = [...LENSA[lensa].siang, ...LENSA[lensa].malam].find((a) => !dilihat.includes(a));
  return (
    <>
      <Segment<LensaId> value={lensa} onChange={pilihLensa} options={SEMUA_LENSA.map((id) => { const I = IKON[id]; return { id, label: <><I className={ic} /><span className="max-[900px]:hidden">{LENSA[id].nama}</span></>, title: LENSA[id].nama }; })} />
      <Btn title="Tunjukkan satu" disabled={!sisa} onClick={() => sisa && amati(sisa)}><Wand2 className={ic} /></Btn>
    </>
  );
};

/* ------------------------------------------------- 3 */
const PanelKegiatan: React.FC = () => {
  const { di } = kegiatanStore.use((s) => s);
  return (
    <Blok title="Jadwal harianku">
      {SEMUA_WAKTU.map((w) => {
        const isi = isiJendela(w, di);
        return (
          <button key={w} type="button" onClick={() => sayText(isi.length ? `${WAKTU[w].nama} hari: ${isi.map((k) => KEGIATAN[k].kerja).join(', ')}.` : WAKTU[w].kalimat)} className="mb-1.5 flex min-h-16 w-full items-center gap-2 rounded-[10px] py-1.5 pl-2.5 pr-1 text-left transition hover:brightness-95" style={{ background: `${WAKTU[w].warna}40` }}>
            <span className="w-[52px] shrink-0 text-[16px] font-bold" style={{ color: WAKTU[w].tua }}>{WAKTU[w].nama}</span>
            <span className="flex min-w-0 flex-1 flex-wrap">{isi.map((k) => <img key={k} src={foto(k)} alt={KEGIATAN[k].nama} title={KEGIATAN[k].nama} className="h-11 w-[52px] object-contain" />)}</span>
            <Volume2 className="h-5 w-5 shrink-0 text-slate-400" />
          </button>
        );
      })}
      <Catatan>Mandi, belajar, menyiram tanaman, dan menggosok gigi cocok untuk dua waktu.</Catatan>
    </Blok>
  );
};
const DockKegiatan: React.FC = () => {
  const { di, pilih, akhir } = kegiatanStore.use((s) => s);
  const n = Object.keys(di).length;
  return (
    <>
      <span className="px-4 text-[17px] font-bold text-slate-700">{n} dari 12 kegiatan</span>
      {pilih ? (
        <div className="flex gap-1">{SEMUA_WAKTU.map((w) => <button key={w} type="button" onClick={() => taruhKegiatan(pilih, w)} className="h-16 min-w-20 rounded-[10px] px-3 text-[16px] font-bold text-slate-900 transition active:scale-95" style={{ background: WAKTU[w].warna }}>{WAKTU[w].nama}</button>)}</div>
      ) : (
        <>
          <Btn disabled={!akhir} onClick={() => akhir && taruhKegiatan(akhir, null)}><Undo2 className={ic} />Kembalikan</Btn>
          <Btn disabled={n === 12} onClick={bantuKegiatan}><Wand2 className={ic} />Bantu satu</Btn>
        </>
      )}
    </>
  );
};

/* ------------------------------------------------- 4 */
const PanelHariku: React.FC = () => {
  const { pilih, main } = harikuStore.use((s) => s);
  return (
    <Blok title="Hariku">
      {SEMUA_WAKTU.map((w, i) => {
        const k = pilih[w];
        return (
          <div key={w} className={`mb-1.5 flex min-h-[74px] items-center gap-2 rounded-[10px] px-2.5 transition ${main === i ? 'outline outline-[3px] outline-[var(--mod)]' : ''}`} style={{ background: `${WAKTU[w].warna}40` }}>
            {k ? <img src={foto(k)} alt="" className="h-[66px] w-[80px] object-contain" /> : <span className="flex h-[54px] w-[80px] items-center justify-center rounded-[8px] border-2 border-dashed border-slate-400 text-[22px] font-bold text-slate-400">?</span>}
            <span className="leading-tight"><b className="block text-[15px]" style={{ color: WAKTU[w].tua }}>{WAKTU[w].nama}</b><span className="text-[15px] font-bold text-slate-800">{k ? KEGIATAN[k].nama : 'Belum dipilih'}</span></span>
          </div>
        );
      })}
      <Btn className="w-full" disabled={!lengkap(pilih)} onClick={() => void simpanPoster()}><Image className={ic} />Simpan Poster</Btn>
    </Blok>
  );
};
const DockHariku: React.FC = () => {
  const { pilih, main } = harikuStore.use((s) => s);
  return (
    <>
      {SEMUA_WAKTU.map((w) => <Pilihan<KegiatanId> key={w} label={pilih[w] ? 'Ganti' : 'Pilih'} value={pilih[w] ?? null} tampil={WAKTU[w].nama} options={pilihanWaktu(w).map((k) => ({ id: k, label: KEGIATAN[k].nama, gambar: foto(k) }))} onChange={(k) => pilihHariku(w, k)} />)}
      <Btn primary glow={lengkap(pilih) && main < 0} onClick={putarHariku}>{main >= 0 ? <Square className="h-5 w-5 shrink-0" fill="currentColor" /> : <Play className={`${ic} shrink-0`} fill="currentColor" />}{main >= 0 ? 'Berhenti' : 'Putar Hariku!'}</Btn>
    </>
  );
};
const PANEL: Record<ModuleId, React.FC> = { langit: PanelLangit, banding: PanelBanding, kegiatan: PanelKegiatan, hariku: PanelHariku };
const DOCK: Record<ModuleId, React.FC> = { langit: DockLangit, banding: DockBanding, kegiatan: DockKegiatan, hariku: DockHariku };
export const Panel: React.FC = () => { const P = PANEL[useUi((s) => s.activeModule)]; return <P />; };
export const Dock: React.FC = () => { const D = DOCK[useUi((s) => s.activeModule)]; return <D />; };
