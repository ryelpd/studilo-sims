import React, { useEffect, useRef, useState } from 'react';
import { Boxes, Building2, ChevronsRight, Eye, EyeOff, Map as Peta, Maximize, Minimize, NotebookPen, Repeat, RotateCcw, ScanEye, ScanSearch, Volume2, VolumeX } from 'lucide-react';
import { INSPECTOR_PX } from '../three/Ruang';
import { MODULE, MODULES, setModule, setUi, useUi, type ModuleId, type Pandang } from '../../store/uiStore';
import { stopSpeech, ulangUcapan } from '../../math/speech';
import { gantiXray, pilihKamera, resetMeja, useKalimat } from '../../store/labStore';
import { Btn } from './ui';
import { Dock, Panel } from './panels';

/* Floating paper HUD (PRD §4): modules, sub-labs, camera, tools, notebook, dock. */

const ICON: Record<ModuleId, React.FC<{ className?: string }>> = { susun: Boxes, tampak: ScanSearch, peta: Peta, kota: Building2 };
const ic = 'h-5 w-5';

const KAMERA: Array<[Pandang, string, string]> = [['iso', 'Isometrik', 'Isometrik: reset sudut pandang'], ['depan', 'Depan', 'Lihat dari depan'], ['atas', 'Atas', 'Lihat dari atas'], ['samping', 'Samping', 'Lihat dari samping']];
/** The sentence of the moment. The model can be turned all the way round, so the words stay on the glass. */
const Kalimat: React.FC = () => {
  const t = useKalimat();
  return (
    <div className="kertas relative max-w-full px-7 py-2.5" role="status" aria-live="polite">
      <span className="washi -top-3 left-1/2 -ml-[52px]" />
      <p className="text-center font-hand text-[25px] font-bold leading-tight text-[#26477d] max-[1100px]:text-[22px]">{t}</p>
    </div>
  );
};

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
    <div className="pointer-events-none fixed bottom-[176px] left-0 z-40 flex justify-center px-4" style={{ right: kanan }}>
      <div key={notice.at} role="status" className="notice-in kertas relative px-7 py-3">
        <span className="washi -top-3 left-1/2 -ml-[52px]" />
        <span className="font-hand text-[20px] font-bold text-slate-900">{notice.text}</span>
      </div>
    </div>
  );
};

export const LabHud: React.FC = () => {
  const { showHud, activeModule: active, inspectorOpen: open, muted, xray, pandang } = useUi((s) => s);
  const sub = useUi((s) => s.sub[active]);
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
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="KubusLab" title="KubusLab 3D" className="mx-1.5 h-9 w-9" />
        {MODULES.map((m) => {
          const on = m.id === active;
          const Icon = ICON[m.id];
          return (
            <button key={m.id} type="button" title={m.label} aria-label={m.label} aria-current={on ? 'page' : undefined} onClick={() => setModule(m.id)} className={`flex h-16 min-w-16 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] px-3 text-[15px] font-bold transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-600 hover:bg-slate-100'}`}>
              <Icon className="h-5 w-5 shrink-0" />
              <span className={on ? 'max-[620px]:hidden' : 'max-[1290px]:hidden'}>{m.label}</span>
            </button>
          );
        })}
      </nav>
      <div className="kertas fixed left-4 top-[94px] z-20 flex p-1" role="group" aria-label="Arah kamera">
        {KAMERA.map(([id, nama, judul]) => {
          const on = id === pandang || (id === 'samping' && pandang === 'kiri');
          return <button key={id} type="button" title={judul} aria-label={judul} aria-pressed={on} onClick={() => pilihKamera(id)} className={`h-12 whitespace-nowrap rounded-[10px] px-3.5 text-[14px] font-bold transition ${on ? 'bg-[var(--mod)] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{nama}</button>;
        })}
      </div>

      <div className="kertas fixed right-4 top-3 z-30 flex items-center p-1">
        {(active === 'susun' || active === 'tampak') && <Btn title={xray ? 'Matikan X-Ray' : 'Nyalakan X-Ray'} className={xray ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : ''} onClick={gantiXray}><ScanEye className={ic} />X-Ray</Btn>}
        <Btn title="Putar ulang suara" className="!px-0" disabled={muted} onClick={ulangUcapan}><Repeat className={ic} /></Btn>
        <Btn title={muted ? 'Nyalakan suara' : 'Bisukan suara'} className="!px-0" onClick={() => { if (!muted) stopSpeech(); setUi({ muted: !muted }); }}>
          {muted ? <VolumeX className={`${ic} text-slate-400`} /> : <Volume2 className={ic} />}
        </Btn>
        <Btn title="Reset lab" className="!px-0" onClick={resetMeja}><RotateCcw className={ic} /></Btn>
        <Btn title={fs ? 'Keluar layar penuh' : 'Layar penuh'} className="!px-0 max-[860px]:hidden" onClick={() => void (fs ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>
          {fs ? <Minimize className={ic} /> : <Maximize className={ic} />}
        </Btn>
        <Btn title="Sembunyikan HUD" className="!px-0" onClick={() => setUi({ showHud: false })}><EyeOff className={ic} /></Btn>
      </div>

      {open ? (
        <aside className="inspector-adaptive kertas-buku fixed right-4 top-[108px] z-20 flex max-h-[calc(100vh-128px)] w-[302px] max-[1280px]:max-h-[calc(100vh-284px)] flex-col" aria-label="Buku catatan">
          <span className="washi -top-6 left-1/2 -ml-[52px]" style={{ transform: 'rotate(-2deg)' }} />
          <button type="button" title="Tutup buku catatan" aria-label="Tutup buku catatan" onClick={() => setUi({ inspectorOpen: false })} className="absolute -left-4 top-1/2 z-10 -mt-8 flex h-16 w-8 items-center justify-center rounded-l-[8px] bg-white text-slate-500 hover:text-slate-900 after:absolute after:inset-y-0 after:-left-8 after:right-0 after:content-['']">
            <ChevronsRight className={ic} />
          </button>
          <div className="lab-scroll min-h-0 space-y-2 overflow-y-auto px-5 pb-1">
            <Panel />
          </div>
        </aside>
      ) : (
        <div className="kertas fixed bottom-4 right-4 z-20 p-1">
          <Btn title="Buka buku catatan" className="!px-0" onClick={() => setUi({ inspectorOpen: true })}><NotebookPen className={`${ic} text-[var(--mod)]`} /></Btn>
        </div>
      )}

      <div className={`pointer-events-none fixed bottom-4 left-0 z-30 flex flex-col items-center gap-3 px-3 ${open ? 'max-[1280px]:!right-0' : ''}`} style={{ right: kanan }}>
        <Kalimat />
        <div className="kertas pointer-events-auto flex items-center gap-1 p-1"><Dock key={sub} /></div>
      </div>
      <Notice kanan={kanan} />
    </>
  );
};
