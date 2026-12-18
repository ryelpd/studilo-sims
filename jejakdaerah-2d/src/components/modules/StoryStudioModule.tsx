import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  LayoutGrid,
  Printer,
  Volume2,
  X,
} from 'lucide-react';
import {
  assetUrl,
  PRESERVATION_SCENES,
  STORY_TEMPLATES,
} from '../../data/heritagePresets';
import {
  playPageTurnChime,
  speakStoryText,
  stopStorySpeech,
} from '../../engine/audioSynth';
import { simulatePreservation } from '../../engine/preservationSim';
import { PreservationDiorama25D } from './PreservationDiorama25D';
import type {
  PreservationMode,
  PreservationSceneId,
  StoryboardDocument,
} from '../../types/heritage';

interface StoryStudioModuleProps {
  storyboard: StoryboardDocument;
  onUpdateStoryboard: (doc: StoryboardDocument) => void;
  muted: boolean;
  hudHidden: boolean;
}

type SubLab = '4a' | '4b';

export function StoryStudioModule({
  storyboard,
  onUpdateStoryboard,
  muted,
  hudHidden,
}: StoryStudioModuleProps) {
  const [subLab, setSubLab] = useState<SubLab>('4a');

  // --- Sub-Lab 4A State (Fullscreen Minimalist 30-Year Preservation Simulator) ---
  const [sceneId, setSceneId] = useState<PreservationSceneId>('candi');
  const [mode, setMode] = useState<PreservationMode>('dijaga');
  const [year, setYear] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const activeScene = useMemo(
    () => PRESERVATION_SCENES.find((s) => s.id === sceneId) ?? PRESERVATION_SCENES[0],
    [sceneId]
  );

  const simResult = useMemo(
    () =>
      simulatePreservation({
        mode,
        year,
        kesadaranMasyarakat: 92,
        perawatanRutin: 90,
        dokumentasiSekolah: 88,
      }),
    [mode, year]
  );

  useEffect(() => {
    if (!isPlaying || subLab !== '4a') return;
    const interval = window.setInterval(() => {
      setYear((prev) => {
        if (prev >= 30) {
          setIsPlaying(false);
          return 30;
        }
        return prev + 1;
      });
    }, 240);
    return () => window.clearInterval(interval);
  }, [isPlaying, subLab]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (year >= 30) setYear(0);
    setIsPlaying(true);
  };

  // --- Sub-Lab 4B State (Fullscreen Zero-Typing Visual Story Theater) ---
  const [activePanelIdx, setActivePanelIdx] = useState(0);
  const [activeTemplateId, setActiveTemplateId] = useState<string>('tpl_candi');
  const [comicModalOpen, setComicModalOpen] = useState(false);
  const [isReadingAloud, setIsReadingAloud] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);

  const currentPanel = storyboard.panels[activePanelIdx] ?? storyboard.panels[0];

  useEffect(() => {
    return () => stopStorySpeech();
  }, []);

  const applyStoryTemplate = (templateId: string) => {
    const tpl = STORY_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    stopStorySpeech();
    setIsReadingAloud(false);
    setActiveTemplateId(templateId);
    setActivePanelIdx(0);
    playPageTurnChime(muted);
    onUpdateStoryboard({
      ...storyboard,
      title: tpl.title,
      panels: tpl.panels.map((p) => ({
        ...p,
        stickers: [],
        bubbles: (p.bubbles ?? []).map((b) => ({ ...b })),
      })),
    });
  };

  const goToPanel = (idx: number) => {
    stopStorySpeech();
    setIsReadingAloud(false);
    playPageTurnChime(muted);
    setActivePanelIdx(Math.max(0, Math.min(3, idx)));
  };

  const handleToggleReadAloud = () => {
    if (isReadingAloud) {
      stopStorySpeech();
      setIsReadingAloud(false);
      return;
    }
    const bubblesText = (currentPanel.bubbles ?? []).map((b) => b.text).join('. ');
    const fullText = `Panel ${currentPanel.panelNo}, ${currentPanel.stage}. ${bubblesText} ${currentPanel.caption}`;
    setIsReadingAloud(true);
    speakStoryText(fullText, muted, () => setIsReadingAloud(false));
  };

  // Export 4-Panel Storybook as crisp PNG via HTML5 Canvas 2D
  const handleExportPng = async () => {
    setExportingPng(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 1120;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#f6f2e9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = '#22211e';
      ctx.font = 'bold 38px "Google Sans", sans-serif';
      ctx.fillText(storyboard.title || 'Buku Cerita Pelestarian Budaya Daerahku', 56, 74);

      ctx.fillStyle = '#757067';
      ctx.font = '600 20px "Google Sans", sans-serif';
      ctx.fillText(`JejakDaerah 2D • ${storyboard.regionName || 'Indonesia'}`, 56, 110);

      const loadImage = (src: string) =>
        new Promise<HTMLImageElement | null>((resolve) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      const positions = [
        { x: 56, y: 145 },
        { x: 824, y: 145 },
        { x: 56, y: 630 },
        { x: 824, y: 630 },
      ];

      for (let i = 0; i < 4; i++) {
        const panel = storyboard.panels[i];
        const pos = positions[i];
        const cardW = 720;
        const cardH = 450;
        const imgH = 315;

        ctx.fillStyle = '#fffdf9';
        ctx.strokeStyle = '#d6cfc0';
        ctx.lineWidth = 3;
        ctx.fillRect(pos.x, pos.y, cardW, cardH);
        ctx.strokeRect(pos.x, pos.y, cardW, cardH);

        const bgImg = await loadImage(assetUrl(panel.backdrop));
        if (bgImg) {
          ctx.drawImage(bgImg, pos.x + 12, pos.y + 12, cardW - 24, imgH);
        }

        for (const bub of panel.bubbles ?? []) {
          const bx = pos.x + 12 + ((cardW - 24) * bub.x) / 100;
          const by = pos.y + 12 + (imgH * bub.y) / 100;
          ctx.save();
          ctx.font = 'bold 14px "Google Sans", sans-serif';
          const textW = Math.min(260, ctx.measureText(bub.text).width + 24);
          const boxH = 36;
          ctx.fillStyle = bub.variant === 'banner' ? '#fef3c7' : '#fffdf9';
          ctx.strokeStyle = bub.variant === 'banner' ? '#b45309' : '#22211e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(bx - textW / 2, by - boxH / 2, textW, boxH, 12);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#22211e';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(bub.text.slice(0, 38), bx, by);
          ctx.restore();
        }

        ctx.fillStyle = '#22211e';
        ctx.fillRect(pos.x + 22, pos.y + 22, 195, 34);
        ctx.fillStyle = '#fef3c7';
        ctx.font = 'bold 17px "Google Sans", sans-serif';
        ctx.fillText(`Panel ${panel.panelNo}: ${panel.stage}`, pos.x + 34, pos.y + 45);

        ctx.fillStyle = '#22211e';
        ctx.font = '500 18px "Google Sans", sans-serif';
        const words = (panel.caption || '').split(' ');
        let line = '';
        let lineY = pos.y + imgH + 46;
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > cardW - 44) {
            ctx.fillText(line, pos.x + 22, lineY);
            line = word;
            lineY += 26;
          } else {
            line = test;
          }
        }
        if (line) ctx.fillText(line, pos.x + 22, lineY);
      }

      const link = document.createElement('a');
      link.download = 'buku-cerita-jejakdaerah.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExportingPng(false);
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden paper-desk select-none">
      {/* SUB-LAB 4A: True Fullscreen Minimalist 2.5D 30-Year Preservation Simulator */}
      {subLab === '4a' && (
        <PreservationDiorama25D
          scene={activeScene}
          onSelectScene={(nextId) => {
            setIsPlaying(false);
            setSceneId(nextId);
          }}
          mode={mode}
          onSelectMode={(nextMode) => {
            setIsPlaying(false);
            setMode(nextMode);
          }}
          simResult={simResult}
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          onChangeYear={(nextYear) => {
            setIsPlaying(false);
            setYear(nextYear);
          }}
          hudHidden={hudHidden}
        />
      )}

      {/* SUB-LAB 4B: Fullscreen Visual Story Theater (Zero Typing) */}
      {subLab === '4b' && (
        <div className="no-print fixed inset-0 h-screen w-screen overflow-hidden bg-[#eae3d3]">
          {/* Locked 100vw x 100vh Fullscreen Diorama Backdrop */}
          <div className="relative h-full w-full flex items-center justify-center overflow-hidden">
            <div className="relative w-[max(100vw,calc(100vh*16/9))] h-[max(100vh,calc(100vw*9/16))] shrink-0 overflow-hidden">
              <img
                key={currentPanel.backdrop}
                src={assetUrl(currentPanel.backdrop)}
                alt={`Latar Panel ${currentPanel.panelNo}`}
                className="h-full w-full object-cover pointer-events-none"
                draggable={false}
              />

              {/* Subtle Paper-Craft Story Speech Bubbles */}
              {(currentPanel.bubbles ?? []).map((bub, bIdx) => (
                <div
                  key={bub.uid}
                  style={{
                    left: `${bub.x}%`,
                    top: `${bub.y}%`,
                    animationDelay: `${bIdx * 90}ms`,
                  }}
                  className={`animate-popup-enter pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 max-w-[38vw] rounded-2xl border-2 px-4 py-2 text-sm sm:text-base font-bold shadow-lg ${
                    bub.variant === 'banner'
                      ? 'border-amber-700 bg-amber-100/95 text-amber-950'
                      : bub.variant === 'thought'
                        ? 'border-sky-800 border-dashed bg-[#fffdf9]/95 text-slate-900'
                        : 'border-slate-900 bg-[#fffdf9]/95 text-slate-900'
                  }`}
                >
                  {bub.text}
                </div>
              ))}
            </div>
          </div>

          {/* Top Floating Story Theme & Utility Bar */}
          {!hudHidden && (
            <div className="fixed top-17 left-1/2 -translate-x-1/2 z-25 flex flex-wrap items-center justify-center gap-1.5 w-[min(95vw,920px)]">
              {/* 4 Story Theme Pills */}
              <div className="frosted-hud flex flex-wrap items-center justify-center gap-1 rounded-2xl p-1">
                {STORY_TEMPLATES.map((tpl) => {
                  const active = activeTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyStoryTemplate(tpl.id)}
                      className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-amber-800 text-amber-50 shadow-2xs'
                          : 'text-slate-700 hover:bg-white/90'
                      }`}
                    >
                      {tpl.label}
                    </button>
                  );
                })}
              </div>

              {/* 4-Panel Comic View & PNG/PDF Export Pills */}
              <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
                <button
                  type="button"
                  onClick={() => setComicModalOpen(true)}
                  className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-white cursor-pointer"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-amber-700" />
                  <span>4 Panel</span>
                </button>
                <button
                  type="button"
                  disabled={exportingPng}
                  onClick={handleExportPng}
                  title="Simpan Poster Cerita (PNG)"
                  className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-white cursor-pointer disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{exportingPng ? '...' : 'PNG'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Cetak Buku Cerita (PDF)"
                  className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-white cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">PDF</span>
                </button>
              </div>
            </div>
          )}

          {/* Bottom Floating Story Narration Subtitle Card (Zero Typing, Pure Storytelling) */}
          {!hudHidden && (
            <div className="fixed bottom-19 left-1/2 -translate-x-1/2 z-25 w-[min(94vw,760px)] frosted-hud rounded-2xl px-4 py-3 shadow-xl space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* 4-Stage Stepper Pills */}
                <div className="flex items-center gap-1">
                  {storyboard.panels.map((p, idx) => {
                    const active = idx === activePanelIdx;
                    return (
                      <button
                        key={p.panelNo}
                        type="button"
                        onClick={() => goToPanel(idx)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-amber-100 shadow-2xs'
                            : 'bg-white/80 text-slate-600 hover:bg-white'
                        }`}
                      >
                        {p.panelNo}. {p.stage}
                      </button>
                    );
                  })}
                </div>

                {/* Read-Aloud & Prev/Next Controls */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleToggleReadAloud}
                    className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer ${
                      isReadingAloud
                        ? 'bg-emerald-700 text-white'
                        : 'bg-amber-100 text-amber-950 hover:bg-amber-200'
                    }`}
                  >
                    <Volume2 className={`h-3.5 w-3.5 ${isReadingAloud ? 'animate-pulse' : ''}`} />
                    <span>{isReadingAloud ? 'Berhenti' : 'Bacakan'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={activePanelIdx === 0}
                    onClick={() => goToPanel(activePanelIdx - 1)}
                    aria-label="Panel Sebelumnya"
                    className="rounded-lg border border-slate-200 bg-white p-1 text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={activePanelIdx === 3}
                    onClick={() => goToPanel(activePanelIdx + 1)}
                    aria-label="Panel Berikutnya"
                    className="rounded-lg bg-slate-900 p-1 text-white disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm sm:text-base font-medium leading-snug text-slate-900">
                &ldquo;{currentPanel.caption}&rdquo;
              </p>
            </div>
          )}

          {/* 4-Panel Comic Book Overview Modal */}
          {comicModalOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
              role="dialog"
              aria-modal="true"
            >
              <div className="paper-taped relative w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#fffdf9] border border-slate-300 p-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5 mb-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{storyboard.title}</h2>
                    <p className="text-xs text-slate-500">Klik panel mana saja untuk melihatnya layar penuh.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setComicModalOpen(false)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                    aria-label="Tutup tampilan 4 panel"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="lab-scroll grid grid-cols-1 sm:grid-cols-2 gap-3 overflow-y-auto pr-1">
                  {storyboard.panels.map((p, idx) => (
                    <button
                      key={p.panelNo}
                      type="button"
                      onClick={() => {
                        goToPanel(idx);
                        setComicModalOpen(false);
                      }}
                      className="rounded-xl border border-slate-200 bg-[#faf7f0] p-2.5 text-left hover:border-amber-600 hover:shadow-md transition-all cursor-pointer"
                    >
                      <span className="inline-block rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-amber-200 mb-1.5">
                        Panel {p.panelNo}: {p.stage}
                      </span>
                      <div className="relative w-full aspect-[16/9] rounded-lg overflow-hidden border border-slate-200">
                        <img src={assetUrl(p.backdrop)} alt="" className="h-full w-full object-cover" />
                        {(p.bubbles ?? []).map((bub) => (
                          <div
                            key={bub.uid}
                            style={{ left: `${bub.x}%`, top: `${bub.y}%` }}
                            className="absolute -translate-x-1/2 -translate-y-1/2 max-w-[48%] rounded-xl border border-slate-800 bg-[#fffdf9] px-2 py-0.5 text-[9px] font-bold shadow-sm"
                          >
                            {bub.text}
                          </div>
                        ))}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-800 line-clamp-2">{p.caption}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Center Floating Dock: Switch Sub-Lab 4A vs 4B */}
      {!hudHidden && (
        <div className="no-print fixed bottom-3 left-1/2 -translate-x-1/2 z-25 frosted-hud flex items-center gap-1.5 rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => {
              stopStorySpeech();
              setIsReadingAloud(false);
              setSubLab('4a');
            }}
            className={`touch-target flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              subLab === '4a' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
            }`}
          >
            <Heart className="h-4 w-4 text-rose-400" />
            <span>4A. Simulator 30 Tahun</span>
          </button>
          <button
            type="button"
            onClick={() => setSubLab('4b')}
            className={`touch-target flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
              subLab === '4b' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-700 hover:bg-white'
            }`}
          >
            <BookOpen className="h-4 w-4 text-amber-300" />
            <span>4B. Buku Cerita 4 Panel</span>
          </button>
        </div>
      )}

      {/* Dedicated Printable PDF Sheet (hidden on screen, shown on window.print()) */}
      <div className="print-only-storybook hidden p-6 bg-white text-slate-900">
        <h1 className="text-2xl font-bold">{storyboard.title}</h1>
        <p className="text-sm text-slate-600 mb-4">
          JejakDaerah 2D &bull; Daerah: {storyboard.regionName}
        </p>
        <div className="grid grid-cols-2 gap-4">
          {storyboard.panels.map((p) => (
            <div key={p.panelNo} className="border border-slate-300 rounded-xl p-3">
              <div className="text-xs font-bold uppercase text-amber-800 mb-1">
                Panel {p.panelNo}: {p.stage}
              </div>
              <div className="relative aspect-[16/9] overflow-hidden rounded-lg border border-slate-200 mb-2">
                <img src={assetUrl(p.backdrop)} alt="" className="h-full w-full object-cover" />
                {(p.bubbles ?? []).map((bub) => (
                  <div
                    key={bub.uid}
                    style={{ left: `${bub.x}%`, top: `${bub.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 max-w-[46%] rounded-xl border border-slate-800 bg-[#fffdf9] px-2 py-0.5 text-[10px] font-bold"
                  >
                    {bub.text}
                  </div>
                ))}
              </div>
              <p className="text-sm leading-snug">{p.caption}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
