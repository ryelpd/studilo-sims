import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, ArrowLeftRight, ArrowUpNarrowWide, ChevronsRight, Eye, EyeOff, Lightbulb, Maximize, Minimize, NotebookPen, Repeat2, RotateCcw, Rows2, Ruler, Volume2, VolumeX } from 'lucide-react';
import { MODULE, MODULES, resetModule, setModule, setUi, useUi, type ModuleId } from '../../store/uiStore';
import { replay, sayText, stopSpeech } from '../../math/speech';
import { Btn } from './ui';
import { Dock, Panel } from './panels';
import { arahStore, balikArah } from '../../store/labStore';

/* Floating HUD (PRD §4): module pill, narrator cluster, notebook inspector, dock. */

const ICON: Record<ModuleId, React.FC<{ className?: string }>> = { banding: Rows2, urutkan: ArrowUpNarrowWide, ukur: Ruler, tebak: Lightbulb };

const Notice: React.FC = () => {
  const notice = useUi((s) => s.notice);
  const free = useUi((s) => s.plane.freeW);
  const timer = useRef(0);
  useEffect(() => {
    if (!notice) return;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setUi({ notice: null }), 2600);
  }, [notice]);
  if (!notice) return null;
  return (
    <div className="pointer-events-none fixed bottom-[108px] left-0 z-40 flex justify-center" style={{ width: free }}>
      <div key={notice.at} role="status" className="notice-in kertas relative px-8 py-3.5">
        <span className="washi -top-3 left-1/2 -ml-[52px]" />
        <span className="font-hand text-[24px] font-bold text-slate-900">{notice.text}</span>
      </div>
    </div>
  );
};

export const UkurHud: React.FC = () => {
  const showHud = useUi((s) => s.showHud);
  const active = useUi((s) => s.activeModule);
  const open = useUi((s) => s.inspectorOpen);
  const muted = useUi((s) => s.muted);
  const free = useUi((s) => s.plane.freeW);
  const arah = arahStore.use((s) => s.arah);
  const [fs, setFs] = useState(false);

  useEffect(() => {
    document.body.style.setProperty('--tape', MODULE[active].tape);
  }, [active]);
  useEffect(() => {
    if (window.innerWidth < 1100) setUi({ inspectorOpen: false });
    const on = () => setFs(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, []);

  if (!showHud)
    return (
      <div className="kertas fixed right-4 top-3 z-40">
        <Btn title="Tampilkan HUD" onClick={() => setUi({ showHud: true })}>
          <Eye className="h-5 w-5" />
        </Btn>
      </div>
    );

  return (
    <>
      <nav data-hud className="kertas fixed left-4 top-3 z-30 flex items-center gap-0.5 p-1">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="UkurCeria" title="UkurCeria 2D" className="mx-2 h-10 w-10" />
        {MODULES.map((m) => {
          const on = m.id === active;
          const Icon = ICON[m.id];
          return (
            <button
              key={m.id}
              type="button"
              title={m.label}
              aria-label={m.label}
              aria-current={on ? 'page' : undefined}
              onClick={() => {
                setModule(m.id);
                sayText(m.label.replace('&', 'dan'));
              }}
              className={`flex h-16 min-w-16 items-center justify-center gap-2 rounded-[10px] px-3.5 text-[15px] font-bold transition ${on ? 'bg-[var(--mod-tint)] text-[var(--mod)]' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <Icon className="h-[22px] w-[22px] shrink-0" />
              <span className={on ? '' : 'max-[1100px]:hidden'}>{m.label}</span>
            </button>
          );
        })}
      </nav>

      <div data-hud className="kertas fixed right-4 top-3 z-30 flex items-center p-1">
        <Btn title="Putar ulang suara narator" onClick={replay} disabled={muted}>
          <Repeat2 className="h-[22px] w-[22px]" />
        </Btn>
        <Btn
          title={muted ? 'Nyalakan suara narator' : 'Bisukan narator'}
          onClick={() => {
            if (!muted) stopSpeech();
            setUi({ muted: !muted });
          }}
        >
          {muted ? <VolumeX className="h-[22px] w-[22px] text-slate-400" /> : <Volume2 className="h-[22px] w-[22px] text-[var(--mod)]" />}
        </Btn>
        <span className="mx-1 h-8 w-px bg-slate-200" />
        {(active === 'banding' || active === 'urutkan') && (
          <Btn title={arah === 'mendatar' ? 'Ubah arah menjadi tegak' : 'Ubah arah menjadi mendatar'} onClick={balikArah}>
            {arah === 'mendatar' ? <ArrowLeftRight className="h-[22px] w-[22px]" /> : <ArrowDownUp className="h-[22px] w-[22px]" />}
          </Btn>
        )}
        <Btn title="Reset Meja" onClick={resetModule}>
          <RotateCcw className="h-[22px] w-[22px]" />
        </Btn>
        <Btn title={fs ? 'Keluar layar penuh' : 'Layar penuh'} className="max-[860px]:hidden" onClick={() => void (fs ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>
          {fs ? <Minimize className="h-[22px] w-[22px]" /> : <Maximize className="h-[22px] w-[22px]" />}
        </Btn>
        <Btn title="Sembunyikan HUD" onClick={() => setUi({ showHud: false })}>
          <EyeOff className="h-[22px] w-[22px]" />
        </Btn>
      </div>

      {open ? (
        <aside data-hud className="inspector-adaptive kertas-buku fixed right-4 top-[96px] z-20 flex max-h-[calc(100vh-116px)] w-[302px] flex-col">
          <span className="washi -top-6 left-1/2 -ml-[52px]" style={{ transform: 'rotate(-2deg)' }} />
          <button type="button" title="Tutup buku catatan" aria-label="Tutup buku catatan" onClick={() => setUi({ inspectorOpen: false })} className="absolute -left-4 top-1/2 z-10 -mt-8 flex h-16 w-8 items-center justify-center rounded-l-[8px] bg-white text-slate-500 hover:text-slate-900">
            <ChevronsRight className="h-5 w-5" />
          </button>
          <div className="lab-scroll min-h-0 space-y-2 overflow-y-auto px-5 pb-3">
            <Panel id={active} />
          </div>
        </aside>
      ) : (
        <div data-hud className="kertas fixed bottom-4 right-4 z-20 p-1">
          <Btn title="Buka buku catatan" onClick={() => setUi({ inspectorOpen: true })}>
            <NotebookPen className="h-[22px] w-[22px] text-[var(--mod)]" />
          </Btn>
        </div>
      )}

      <div className="pointer-events-none fixed bottom-4 left-0 z-20 flex justify-center" style={{ width: open ? free : free - 88 }}>
        <div data-hud className="kertas pointer-events-auto flex min-w-0 max-w-[calc(100%-32px)] items-center gap-1 p-1">
          <Dock id={active} />
        </div>
      </div>
      <Notice />
    </>
  );
};
