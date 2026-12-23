import React, { useEffect, useRef, useState } from 'react';
import { BookHeart, BookOpen, ChevronsRight, Eye, EyeOff, House, IdCard, Maximize, Minimize, NotebookPen, Repeat, RotateCcw, Square, UserRound, Volume2, VolumeX, X } from 'lucide-react';
import { INSPECTOR_PX } from '../three/Ruang';
import { MODULE, MODULES, setModule, setSub, setUi, useUi, type ModuleId } from '../../store/uiStore';
import { stopSpeech, ulangUcapan } from '../../math/speech';
import { bacakanCerita, ceritaStore, resetMeja, selesaiPresentasi } from '../../store/labStore';
import { Btn } from './ui';
import { Dock, Panel } from './panels';

/* Floating paper HUD (PRD §4): modules, sub-labs, camera, tools, notebook, dock. */

const ICON: Record<ModuleId, React.FC<{ className?: string }>> = { identitas: UserRound, kartu: IdCard, rumah: House, cerita: BookHeart };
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
    <div className="pointer-events-none fixed bottom-[122px] left-0 z-40 flex justify-center px-4" style={{ right: kanan }}>
      <div key={notice.at} role="status" className="notice-in kertas relative px-7 py-3">
        <span className="washi -top-3 left-1/2 -ml-[52px]" />
        <span className="font-hand text-[20px] font-bold text-slate-900">{notice.text}</span>
      </div>
    </div>
  );
};

export const LabHud: React.FC = () => {
  const { showHud, activeModule: active, inspectorOpen: open, muted } = useUi((s) => s);
  const presentasi = ceritaStore.use((s) => s.presentasi);
  const baca = ceritaStore.use((s) => !!s.baca);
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

  // leaving the full screen with Escape also ends the presentation
  useEffect(() => {
    const on = () => !document.fullscreenElement && selesaiPresentasi();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && selesaiPresentasi();
    document.addEventListener('fullscreenchange', on);
    window.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('fullscreenchange', on);
      window.removeEventListener('keydown', esc);
    };
  }, []);

  if (presentasi)
    return (
      <div className="kertas fixed bottom-4 right-4 z-40 flex gap-1 p-1">
        <Btn onClick={bacakanCerita}>{baca ? <Square className="h-5 w-5" fill="currentColor" /> : <BookOpen className={ic} />}{baca ? 'Berhenti' : 'Bacakan'}</Btn>
        <Btn title="Selesai bercerita" onClick={selesaiPresentasi}><X className={ic} />Selesai</Btn>
      </div>
    );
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
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="KeluargaCeria" title="KeluargaCeria 2D–3D" className="mx-1.5 h-9 w-9" />
        {MODULES.map((m) => {
          const on = m.id === active;
          const Icon = ICON[m.id];
          return (
            <button key={m.id} type="button" title={m.label} aria-label={m.label} aria-current={on ? 'page' : undefined} onClick={() => setModule(m.id)} className={`flex h-16 min-w-16 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] px-3 text-[15px] font-bold transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-600 hover:bg-slate-100'}`}>
              <Icon className="h-5 w-5 shrink-0" />
              <span className={on ? 'max-[620px]:hidden' : 'max-[1120px]:hidden'}>{m.label}</span>
            </button>
          );
        })}
      </nav>
      {MODULE[active].subs.length > 1 && (
        <div className="kertas fixed left-4 top-[94px] z-20 flex p-1" role="tablist" aria-label="Kegiatan">
          {MODULE[active].subs.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === sub} onClick={() => setSub(s.id)} className={`h-16 whitespace-nowrap rounded-[10px] px-4 text-[15px] font-bold transition ${s.id === sub ? 'bg-[var(--mod)] text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {s.label}
            </button>
          ))}
        </div>
      )}

      <div className="kertas fixed right-4 top-3 z-30 flex items-center p-1">
        <Btn title="Putar ulang suara" className="!px-0" disabled={muted} onClick={ulangUcapan}><Repeat className={ic} /></Btn>
        <Btn title={muted ? 'Nyalakan suara' : 'Bisukan suara'} className="!px-0" onClick={() => { if (!muted) stopSpeech(); setUi({ muted: !muted }); }}>
          {muted ? <VolumeX className={`${ic} text-slate-400`} /> : <Volume2 className={ic} />}
        </Btn>
        <Btn title="Reset meja" className="!px-0" onClick={resetMeja}><RotateCcw className={ic} /></Btn>
        <Btn title={fs ? 'Keluar layar penuh' : 'Layar penuh'} className="!px-0 max-[860px]:hidden" onClick={() => void (fs ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>
          {fs ? <Minimize className={ic} /> : <Maximize className={ic} />}
        </Btn>
        <Btn title="Sembunyikan HUD" className="!px-0" onClick={() => setUi({ showHud: false })}><EyeOff className={ic} /></Btn>
      </div>

      {open ? (
        <aside className="inspector-adaptive kertas-buku fixed right-4 top-[108px] z-20 flex max-h-[calc(100vh-128px)] w-[302px] flex-col" aria-label="Buku catatan">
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

      <div className="pointer-events-none fixed bottom-4 left-0 z-30 flex justify-center px-3" style={{ right: kanan }}>
        <div className="kertas pointer-events-auto flex items-center gap-1 p-1"><Dock key={sub} /></div>
      </div>
      <Notice kanan={kanan} />
    </>
  );
};
