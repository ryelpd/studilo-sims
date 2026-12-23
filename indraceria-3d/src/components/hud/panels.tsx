import React from 'react';
import { BookOpen, Check, IdCard, Image, LayoutGrid, Presentation, Square, Volume2 } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { bawaKeKartu, dengarkan, kartuStore, kejadianStore, kenali, kenalStore, mulaiPresentasi, nyalakan, pilihBenda, pilihSubjek, semuaIndra, ujiIndra, ujiStore } from '../../store/labStore';
import * as I from '../../math/indra';
import { simpanKartu } from '../scenes/cetakan';
import { foto } from './foto';
import { Blok, Btn, Catatan, Pilihan } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
/** Picture button of the dock. */
const Gambar: React.FC<{ src: string; label: string; on: boolean; selesai?: boolean; onClick: () => void }> = ({ src, label, on, selesai, onClick }) => {
  const buku = useUi((s) => s.inspectorOpen);
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} onClick={onClick} className={`relative flex h-16 min-w-16 items-center justify-center gap-1.5 rounded-[10px] px-1.5 text-left transition active:scale-[0.98] ${on ? 'bg-[var(--mod)] text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
      <span className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[9px] ${on ? 'bg-white' : ''}`}><img src={src} alt="" draggable={false} className="h-[48px] w-[48px] object-contain" /></span>
      <b className={`whitespace-nowrap text-[14.5px] ${buku ? 'max-[1180px]:hidden' : 'max-[900px]:hidden'}`}>{label}</b>
      {selesai && <span className="absolute -right-0.5 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>}
    </button>
  );
};
const LimaIndra: React.FC<{ on: I.IndraId | null; cek?: I.IndraId[]; onClick: (i: I.IndraId) => void }> = ({ on, cek = [], onClick }) => <>{I.SEMUA_INDRA.map((i) => <Gambar key={i} src={foto(`in-${i}`)} label={I.INDRA[i].nama} on={on === i} selesai={cek.includes(i)} onClick={() => onClick(i)} />)}</>;
const Butir: React.FC<{ src: string; on: boolean; cek: boolean; atas?: string; isi: React.ReactNode; onClick: () => void }> = ({ src, on, cek, atas, isi, onClick }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`mb-0.5 flex min-h-16 w-full items-center gap-2.5 rounded-[10px] px-2 py-1 text-left transition ${on ? 'bg-[var(--mod-tint)]' : 'hover:bg-slate-100'}`}>
    <img src={src} alt="" draggable={false} className="h-12 w-12 shrink-0 object-contain" />
    <span className="min-w-0 flex-1 leading-tight">{atas && <span className="block text-[13px] font-semibold text-slate-500">{atas}</span>}<b className="block text-[15px] text-slate-900">{isi}</b></span>
    {cek ? <Check className="h-5 w-5 shrink-0 text-emerald-600" strokeWidth={3} /> : <Volume2 className="h-5 w-5 shrink-0 text-slate-400" />}
  </button>
);
const PILIH_BENDA = I.SEMUA_BENDA.map((id) => ({ id, label: I.BENDA[id].nama, gambar: foto(`sb-${id}`) }));
const PILIH_SEMUA = I.SEMUA_SUBJEK.map((id) => ({ id, label: I.SUBJEK[id].nama, gambar: foto(`sb-${id}`) }));

/* ------------------------------------------------- 1 */
const PanelKenal: React.FC = () => {
  const { pilih, dilihat } = kenalStore.use((s) => s);
  return (
    <>
      <Blok title="Lima indraku">
        {I.SEMUA_INDRA.map((i) => <Butir key={i} src={foto(`in-${i}`)} on={pilih === i} cek={dilihat.includes(i)} atas={I.INDRA[i].nama} isi={I.INDRA[i].indra} onClick={() => kenali(i)} />)}
      </Blok>
      <Blok title={pilih ? `Guna ${I.INDRA[pilih].nama.toLowerCase()}` : 'Ingat, ya!'} say={pilih ? I.INDRA[pilih].guna : 'Kelima indra membantu kita mengenal sekitar. Ayo kita jaga!'}>
        {pilih ? <div className="flex flex-wrap gap-1.5 pb-2">{I.INDRA[pilih].contoh.map((c) => <span key={c} className="rounded-[9px] bg-slate-100 px-3 py-2 text-[15px] font-bold text-slate-800">{c}</span>)}</div> : <Catatan>Kelima indra membantu kita mengenal sekitar. Ayo kita jaga!</Catatan>}
      </Blok>
    </>
  );
};
const DockKenal: React.FC = () => {
  const { pilih, dilihat } = kenalStore.use((s) => s);
  return <><LimaIndra on={pilih} cek={dilihat} onClick={kenali} /><Btn title="Lihat semua indra" disabled={!pilih} onClick={semuaIndra}><LayoutGrid className={ic} /></Btn></>;
};

/* ------------------------------------------------- 2 and 3 share their page */
const Catatanku: React.FC<{ s: I.SubjekId; on: I.IndraId | null; catat: I.IndraId[]; onClick: (i: I.IndraId) => void }> = ({ s, on, catat, onClick }) => (
  <>
    <Blok title={I.SUBJEK[s].nama}>
      {I.SEMUA_INDRA.map((i) => { const a = I.SUBJEK[s].amat[i]; const ada = catat.includes(i); return <Butir key={i} src={foto(`in-${i}`)} on={on === i} cek={ada} atas={I.INDRA[i].tanya} isi={ada && I.cocok(a) ? I.daftar(a.kata.map((k) => k.replace(/!$/, ''))) : '. . .'} onClick={() => onClick(i)} />; })}
    </Blok>
    <Btn primary className="mb-3 w-full" disabled={!catat.length} onClick={() => bawaKeKartu(s)}><IdCard className={ic} />Jadikan Kartuku</Btn>
  </>
);
const PanelUji: React.FC = () => { const s = ujiStore.use((x) => x); return <Catatanku s={s.benda} on={s.indra} catat={s.catat[s.benda] ?? []} onClick={ujiIndra} />; };
const DockUji: React.FC = () => {
  const s = ujiStore.use((x) => x);
  return <><Pilihan<I.BendaId> label="Benda" value={s.benda} options={PILIH_BENDA} onChange={pilihBenda} /><LimaIndra on={s.indra} cek={s.catat[s.benda]} onClick={ujiIndra} /></>;
};
const PanelKejadian: React.FC = () => { const p = useUi((s) => s.sub.peristiwa) as I.PeristiwaId; const s = kejadianStore.use((x) => x); return <Catatanku s={p} on={s.lensa} catat={s.catat[p] ?? []} onClick={nyalakan} />; };
const DockKejadian: React.FC = () => { const p = useUi((s) => s.sub.peristiwa) as I.PeristiwaId; const s = kejadianStore.use((x) => x); return <LimaIndra on={s.lensa} cek={s.catat[p]} onClick={nyalakan} />; };

/* ------------------------------------------------- 4 */
const PanelKartu: React.FC = () => {
  const s = kartuStore.use((x) => x);
  const isi = I.ceritaKartu(s.subjek, s.tempel);
  return (
    <>
      <Blok title="Ceritaku">
        {isi.length ? isi.map((k, i) => <p key={k} className={`rounded-[8px] px-2 py-1 text-[15px] leading-snug ${s.baca?.i === i ? 'bg-[#fff0b8] font-bold text-slate-900' : 'text-slate-700'}`}>{k}</p>) : <Catatan>Ketuk atau seret stiker ke kartumu. Ceritanya tertulis di sini.</Catatan>}
      </Blok>
      <Btn primary className="w-full" glow={isi.length > 1} onClick={() => void simpanKartu()}><Image className={ic} />Simpan Kartu (PNG)</Btn>
      <Btn className="w-full border-2 border-slate-200" onClick={mulaiPresentasi}><Presentation className={ic} />Tampilkan Layar Penuh</Btn>
      <p className="pb-2 text-[13px] leading-snug text-slate-500">Ketuk stiker di kartu untuk melepasnya.</p>
    </>
  );
};
const DockKartu: React.FC = () => {
  const s = kartuStore.use((x) => x);
  return (
    <>
      <Pilihan<I.SubjekId> label="Yang kuamati" value={s.subjek} options={PILIH_SEMUA} onChange={pilihSubjek} />
      <Btn title="Dengarkan pengamatanku" onClick={dengarkan}>{s.baca ? <Square className="h-5 w-5" fill="currentColor" /> : <BookOpen className={ic} />}{s.baca ? 'Berhenti' : 'Dengarkan Pengamatanku'}</Btn>
    </>
  );
};
const PANEL: Record<string, [React.FC, React.FC]> = { indra: [PanelKenal, DockKenal], benda: [PanelUji, DockUji], hujan: [PanelKejadian, DockKejadian], dapur: [PanelKejadian, DockKejadian], taman: [PanelKejadian, DockKejadian], kartu: [PanelKartu, DockKartu] };
export const Panel: React.FC = () => { const [P] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <P />; };
export const Dock: React.FC = () => { const [, D] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <D />; };
