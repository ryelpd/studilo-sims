import React, { useEffect, useRef, useState } from 'react';
import { Box, ChartColumn, ChevronsRight, Download, Eye, EyeOff, Grid3x3, Maximize, Minimize, NotebookPen, RotateCcw, Search, Square, Table2, Volume2, VolumeX } from 'lucide-react';
import { INSPECTOR_PX } from '../three/Ruang';
import { MODULE, MODULES, setModule, setPandang, setSub, setUi, useUi, type ModuleId, type Pandang } from '../../store/uiStore';
import { stopSpeech } from '../../math/speech';
import { data, pilihDs, resetData, setTiga, urutkan } from '../../store/labStore';
import { DS_NAMA, URUT, type DsId, type Urut } from '../../math/data';
import { simpanLaporan } from '../scenes/laporan';
import { Btn, Pilihan } from './ui';
import { Dock, Panel } from './panels';

/* Floating paper HUD (PRD §4): modules, sub-labs, camera, tools, notebook, dock. */

const ICON: Record<ModuleId, React.FC<{ className?: string }>> = { tabel: Table2, gambar: Grid3x3, batang: ChartColumn, analisis: Search };
const PANDANG: Array<{ id: Pandang; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'iso', label: 'Meja', Icon: Box },
  { id: 'atas', label: 'Tepat dari atas', Icon: Square },
];
const ic = 'h-5 w-5';

const Notice: React.FC<{ kanan: number }> = ({ kanan }) => {
  const notice = useUi((s) => s.notice);
  const timer = useRef(0);
  useEffect(() => {
    if (!notice) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setUi({ notice: null }), 3000);
  }, [notice]);
  if (!notice) return null;
  return (
    <div className="pointer-events-none fixed bottom-[92px] left-0 z-40 flex justify-center px-4" style={{ right: kanan }}>
      <div key={notice.at} role="status" className="notice-in kertas relative px-7 py-3">
        <span className="washi -top-3 left-1/2 -ml-[52px]" />
        <span className="font-hand text-[20px] font-bold text-slate-900">{notice.text}</span>
      </div>
    </div>
  );
};

const PENDEK: Record<Urut, string> = { naik: 'Kecil → Besar', turun: 'Besar → Kecil', abjad: 'Abjad A–Z' };
/** PRD §4: change the dataset and sort it, from every activity. */
const PilihData: React.FC<{ survei: boolean; urutDiDock: boolean }> = ({ survei, urutDiDock }) => {
  const { ds, urut } = data.use((s) => s);
  return (
    <>
      {!survei && <Pilihan<DsId> bawah label="Data" value={ds} options={(Object.keys(DS_NAMA) as DsId[]).map((id) => ({ id, label: DS_NAMA[id] }))} onChange={pilihDs} />}
      {!urutDiDock && <Pilihan<Urut> bawah label="Urutkan" value={urut} tampil={urut ? PENDEK[urut] : 'Belum diurutkan'} options={(Object.keys(URUT) as Urut[]).map((id) => ({ id, label: URUT[id] }))} onChange={urutkan} />}
      <span className="mx-1 h-8 w-px shrink-0 bg-slate-200" />
    </>
  );
};

export const LabHud: React.FC = () => {
  const { showHud, activeModule: active, inspectorOpen: open, muted, pandang } = useUi((s) => s);
  const sub = useUi((s) => s.sub[active]);
  const tiga = data.use((s) => s.tiga);
  const [fs, setFs] = useState(false);
  useEffect(() => {
    document.body.style.setProperty('--tape', MODULE[active].tape);
  }, [active]);
  useEffect(() => {
    if (window.innerWidth <= 1100) setUi({ inspectorOpen: false });
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  if (!showHud)
    return (
      <div className="kertas fixed right-4 top-3 z-40 p-1">
        <Btn title="Tampilkan HUD" onClick={() => setUi({ showHud: true })}><Eye className={ic} /></Btn>
      </div>
    );
  const kanan = open ? INSPECTOR_PX : 74;
  return (
    <>
      <nav className="kertas fixed left-4 top-3 z-30 flex items-center gap-0.5 p-1" aria-label="Modul">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="DataLab" title="DataLab 2D" className="mx-1.5 h-9 w-9" />
        {MODULES.map((m) => {
          const on = m.id === active;
          const Icon = ICON[m.id];
          return (
            <button key={m.id} type="button" title={m.label} aria-label={m.label} aria-current={on ? 'page' : undefined} onClick={() => setModule(m.id)} className={`flex h-12 min-w-12 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] px-3 text-[15px] font-bold transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-600 hover:bg-slate-100'}`}>
              <Icon className="h-5 w-5 shrink-0" />
              <span className={on ? 'max-[620px]:hidden' : 'max-[1300px]:hidden'}>{m.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="fixed left-4 top-[78px] z-20 flex gap-2">
        <div className="kertas flex p-1" role="tablist" aria-label="Kegiatan">
          {MODULE[active].subs.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === sub} onClick={() => setSub(s.id)} className={`h-12 whitespace-nowrap rounded-[10px] px-3.5 text-[14.5px] font-bold transition ${s.id === sub ? 'bg-[var(--mod)] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="kertas flex p-1" role="group" aria-label="Tampilan data">
          {([false, true] as const).map((t) => (
            <button key={String(t)} type="button" title={t ? 'Data sebagai benda 3D' : 'Data digambar di kertas'} aria-label={t ? 'Tampilan 3D' : 'Tampilan 2D'} aria-pressed={tiga === t} onClick={() => setTiga(t)} className={`h-12 w-12 rounded-[10px] text-[15px] font-bold transition ${tiga === t ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-500 hover:bg-slate-100'}`}>
              {t ? '3D' : '2D'}
            </button>
          ))}
        </div>
        <div className="kertas flex p-1" role="group" aria-label="Sudut pandang">
          {PANDANG.map(({ id, label: biasa, Icon }) => [id, id === 'atas' && tiga && !(active === 'tabel' && sub === 'pilah') ? 'Tepat dari depan' : biasa, Icon] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" title={`Pandangan: ${label}`} aria-label={`Pandangan: ${label}`} aria-pressed={pandang === id} onClick={() => setPandang(id)} className={`flex h-12 w-12 items-center justify-center rounded-[10px] transition ${pandang === id ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-500 hover:bg-slate-100'}`}>
              <Icon className={ic} />
            </button>
          ))}
        </div>
      </div>

      <div className="kertas fixed right-4 top-3 z-30 flex items-center p-1">
        <PilihData survei={active === 'analisis' && sub === 'survei'} urutDiDock={active === 'tabel' && sub === 'frekuensi'} />
        <Btn title={muted ? 'Nyalakan suara' : 'Bisukan suara'} className="!px-0" onClick={() => { if (!muted) stopSpeech(); setUi({ muted: !muted }); }}>
          {muted ? <VolumeX className={`${ic} text-slate-400`} /> : <Volume2 className={ic} />}
        </Btn>
        <Btn title="Reset data" className="!px-0" onClick={resetData}><RotateCcw className={ic} /></Btn>
        <Btn title={fs ? 'Keluar layar penuh' : 'Layar penuh'} className="!px-0 max-[860px]:hidden" onClick={() => void (fs ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>
          {fs ? <Minimize className={ic} /> : <Maximize className={ic} />}
        </Btn>
        <Btn title="Sembunyikan HUD" className="!px-0" onClick={() => setUi({ showHud: false })}><EyeOff className={ic} /></Btn>
      </div>

      {open ? (
        <aside className="inspector-adaptive kertas-buku fixed right-4 top-[86px] z-20 flex max-h-[calc(100vh-106px)] w-[302px] flex-col" aria-label="Buku catatan">
          <span className="washi -top-6 left-1/2 -ml-[52px]" style={{ transform: 'rotate(-2deg)' }} />
          <button type="button" title="Tutup buku catatan" aria-label="Tutup buku catatan" onClick={() => setUi({ inspectorOpen: false })} className="absolute -left-4 top-1/2 z-10 -mt-8 flex h-16 w-8 items-center justify-center rounded-l-[8px] bg-white text-slate-500 hover:text-slate-900">
            <ChevronsRight className={ic} />
          </button>
          <div className="lab-scroll min-h-0 space-y-2 overflow-y-auto px-5 pb-1">
            <Panel />
          </div>
          <div className="mx-5 border-t border-slate-200 pt-1">
            <Btn className="w-full" onClick={() => void simpanLaporan()}><Download className={ic} />Simpan Poster</Btn>
          </div>
        </aside>
      ) : (
        <div className="kertas fixed bottom-4 right-4 z-20 p-1">
          <Btn title="Buka buku catatan" className="!px-0" onClick={() => setUi({ inspectorOpen: true })}><NotebookPen className={`${ic} text-[var(--mod)]`} /></Btn>
        </div>
      )}

      <div className="pointer-events-none fixed bottom-4 left-0 z-30 flex justify-center px-3" style={{ right: kanan }}>
        <div className="kertas pointer-events-auto flex items-center gap-1 p-1"><Dock key={`${active}${sub}`} /></div>
      </div>
      <Notice kanan={kanan} />
    </>
  );
};
