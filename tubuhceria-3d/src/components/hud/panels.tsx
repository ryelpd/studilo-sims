import React from 'react';
import { BookOpen, Check, Image, Play, Shuffle, Square, Undo2, Volume2, ZoomIn, ZoomOut } from 'lucide-react';
import { useUi } from '../../store/uiStore';
import { acakBagian, aturTempo, bacakanPoster, gerakStore, gunaStore, kenali, kenalStore, lihatGerak, pakaiBenda, pilihKartu, posterStore, putarIrama, simpanBenda, zoomWajah } from '../../store/labStore';
import * as T from '../../math/tubuh';
import { simpanPoster } from '../scenes/cetakan';
import { foto } from './foto';
import { Blok, Btn, Catatan, Segment } from './ui';

/* Notebook page and dock of every module. */

const ic = 'h-5 w-5 shrink-0';
/** Picture button of the dock. */
const Gambar: React.FC<{ src: string; label: string; on: boolean; selesai?: boolean; onClick: () => void }> = ({ src, label, on, selesai, onClick }) => {
  const buku = useUi((s) => s.inspectorOpen);
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={on} onClick={onClick} className={`relative flex h-16 min-w-16 items-center justify-center gap-1.5 rounded-[10px] px-1.5 text-left transition active:scale-[0.98] ${on ? 'bg-[var(--mod)] text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
      <span className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[9px] ${on ? 'bg-white' : ''}`}><img src={src} alt="" draggable={false} className="h-[48px] w-[48px] object-contain" /></span>
      <b className={`whitespace-nowrap text-[14.5px] ${buku ? 'max-[1700px]:hidden' : 'max-[1360px]:hidden'}`}>{label}</b>
      {selesai && <span className="absolute -right-0.5 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white"><Check className="h-4 w-4" strokeWidth={3} /></span>}
    </button>
  );
};
const Butir: React.FC<{ src: string; on: boolean; cek: boolean; atas?: string; isi: React.ReactNode; onClick: () => void }> = ({ src, on, cek, atas, isi, onClick }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`mb-0.5 flex min-h-16 w-full items-center gap-2.5 rounded-[10px] px-2 py-1 text-left transition ${on ? 'bg-[var(--mod-tint)]' : 'hover:bg-slate-100'}`}>
    <img src={src} alt="" draggable={false} className="h-12 w-12 shrink-0 object-contain" />
    <span className="min-w-0 flex-1 leading-tight">{atas && <span className="block text-[13px] font-semibold text-slate-500">{atas}</span>}<b className="block text-[15px] text-slate-900">{isi}</b></span>
    {cek ? <Check className="h-5 w-5 shrink-0 text-emerald-600" strokeWidth={3} /> : <Volume2 className="h-5 w-5 shrink-0 text-slate-400" />}
  </button>
);
const Chip: React.FC<{ children: React.ReactNode }> = ({ children }) => <span className="rounded-[9px] bg-slate-100 px-3 py-2 text-[15px] font-bold text-slate-800">{children}</span>;

/* ------------------------------------------------- 1 */
const PanelKenal: React.FC = () => {
  const { pilih, dikenal } = kenalStore.use((s) => s);
  return (
    <>
      {pilih && <Blok title={T.BAGIAN[pilih].nama} say={T.ucapan(pilih)}><Catatan>{T.BAGIAN[pilih].guna}</Catatan><div className="flex flex-wrap gap-1.5 pb-2">{T.BAGIAN[pilih].contoh.map((c) => <Chip key={c}>{c}</Chip>)}</div></Blok>}
      <Blok title="Bagian tubuhku">
        <div className="grid grid-cols-2 gap-1 pb-2">
          {T.SEMUA_BAGIAN.map((b) => (
            <button key={b} type="button" aria-pressed={pilih === b} onClick={() => kenali(b)} className={`flex h-16 items-center justify-between gap-1 rounded-[10px] px-3 text-left text-[15px] font-bold leading-tight transition ${pilih === b ? 'bg-[var(--mod)] text-white' : 'bg-slate-50 text-slate-800 hover:bg-slate-100'}`}>
              {T.BAGIAN[b].nama}{dikenal.includes(b) && <Check className={`h-5 w-5 shrink-0 ${pilih === b ? 'text-white' : 'text-emerald-600'}`} strokeWidth={3} />}
            </button>
          ))}
        </div>
      </Blok>
    </>
  );
};
const DockKenal: React.FC = () => {
  const { pilih, zoom } = kenalStore.use((s) => s);
  return <><Btn primary onClick={zoomWajah}>{zoom ? <ZoomOut className={ic} /> : <ZoomIn className={ic} />}{zoom ? 'Seluruh Tubuh' : 'Zoom Wajah'}</Btn><Btn disabled={!pilih} onClick={() => pilih && kenali(pilih)}><Volume2 className={ic} />Dengar Lagi</Btn></>;
};

/* ------------------------------------------------- 2 */
const PanelGuna: React.FC = () => {
  const s = gunaStore.use((x) => x);
  return (
    <Blok title="Yang sudah kucoba">
      {T.SEMUA_BENDA.map((b) => <Butir key={b} src={foto(`bd-${b}`)} on={s.benda === b} cek={s.coba.includes(b)} atas={T.BENDA[b].nama} isi={s.coba.includes(b) ? T.daftar(T.BENDA[b].bagian.map((x) => T.BAGIAN[x].nama)) : '. . .'} onClick={() => pakaiBenda(b)} />)}
    </Blok>
  );
};
const DockGuna: React.FC = () => {
  const s = gunaStore.use((x) => x);
  return <>{T.SEMUA_BENDA.map((b) => <Gambar key={b} src={foto(`bd-${b}`)} label={T.BENDA[b].nama} on={s.benda === b} selesai={s.coba.includes(b)} onClick={() => pakaiBenda(b)} />)}<Btn title="Kembalikan benda" disabled={!s.benda} onClick={simpanBenda}><Undo2 className={ic} /></Btn></>;
};

/* ------------------------------------------------- 3 */
const PanelGerak: React.FC = () => {
  const s = gerakStore.use((x) => x);
  const anak = useUi((x) => x.anak);
  return (
    <>
      <Blok title="Tempo"><div className="pb-2"><Segment<T.Tempo> value={s.tempo} options={[{ id: 'lambat', label: 'Lambat' }, { id: 'sedang', label: 'Sedang' }]} onChange={aturTempo} /></div></Blok>
      <Blok title="Urutan gerak">
        {s.urutan.map((b, i) => <Butir key={b} src={foto(`bg-${b}-${anak}`)} on={s.i === i && s.main} cek={false} isi={`${i + 1}. ${T.sebut(b)}`} onClick={() => lihatGerak(i)} />)}
      </Blok>
    </>
  );
};
const DockGerak: React.FC = () => {
  const main = gerakStore.use((x) => x.main);
  return <><Btn primary onClick={putarIrama}>{main ? <Square className="h-5 w-5" fill="currentColor" /> : <Play className="h-5 w-5" fill="currentColor" />}{main ? 'Berhenti' : 'Putar Irama'}</Btn><Btn onClick={acakBagian}><Shuffle className={ic} />Acak Bagian</Btn></>;
};

/* ------------------------------------------------- 4 */
const PanelPoster: React.FC = () => {
  const s = posterStore.use((x) => x);
  const p = useUi((x) => x.sub.poster) as T.PosterId;
  const [n, semua] = [s.isi[p].length, T.labelPoster(p).length];
  return (
    <>
      <Blok title="Posterku"><Catatan>{n === semua ? 'Semua kartu nama sudah terpasang.' : `${n} dari ${semua} kartu nama sudah terpasang.`}</Catatan></Blok>
      <Btn primary className="w-full" glow={n === semua} onClick={() => void simpanPoster()}><Image className={ic} />Simpan Poster (PNG)</Btn>
      <Btn className="mb-3 w-full border-2 border-slate-200" disabled={!n} onClick={bacakanPoster}>{s.baca ? <Square className="h-5 w-5" fill="currentColor" /> : <BookOpen className={ic} />}{s.baca ? 'Berhenti' : 'Bacakan Posterku'}</Btn>
    </>
  );
};
const DockPoster: React.FC = () => {
  const s = posterStore.use((x) => x);
  const p = useUi((x) => x.sub.poster) as T.PosterId;
  return <>{T.kartuPoster(p).map((b) => { const ada = s.isi[p].includes(b); return <button key={b} type="button" aria-pressed={s.pilih === b} onClick={() => pilihKartu(b)} className={`flex h-16 min-w-16 items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 text-[15px] font-bold transition ${s.pilih === b ? 'bg-[var(--mod)] text-white' : ada ? 'text-emerald-700' : 'text-slate-800 hover:bg-slate-100'}`}>{ada ? <Check className="h-4 w-4" strokeWidth={3} /> : <Volume2 className="h-4 w-4 opacity-60 max-[1180px]:hidden" />}{T.BAGIAN[b].nama}</button>; })}</>;
};
const PANEL: Record<string, [React.FC, React.FC]> = { kenali: [PanelKenal, DockKenal], guna: [PanelGuna, DockGuna], gerak: [PanelGerak, DockGerak], tubuh: [PanelPoster, DockPoster], wajah: [PanelPoster, DockPoster] };
export const Panel: React.FC = () => { const [P] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <P />; };
export const Dock: React.FC = () => { const [, D] = PANEL[useUi((s) => s.sub[s.activeModule])]; return <D />; };
