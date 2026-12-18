import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  GripVertical,
  Sparkles,
} from 'lucide-react';
import { assetUrl, TIMELINE_SCENARIOS } from '../../data/heritagePresets';
import type { TimelineScenario } from '../../types/heritage';

interface TimeTunnelModuleProps {
  hudHidden: boolean;
}

export function TimeTunnelModule({ hudHidden }: TimeTunnelModuleProps) {
  const [scenarioId, setScenarioId] = useState<TimelineScenario['id']>('arsitektur');
  const [splitPct, setSplitPct] = useState(50);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string>('hs_ars_1');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const draggingRef = useRef(false);
  const frameRef = useRef<HTMLDivElement>(null);

  const scenario = useMemo(
    () => TIMELINE_SCENARIOS.find((s) => s.id === scenarioId) ?? TIMELINE_SCENARIOS[0],
    [scenarioId]
  );

  const activeHotspot = useMemo(() => {
    const found = scenario.hotspots.find((h) => h.id === selectedHotspotId);
    return found ?? scenario.hotspots[0];
  }, [scenario, selectedHotspotId]);

  const updateSplitFromClientX = (clientX: number) => {
    const width = window.innerWidth || 1280;
    const pct = (clientX / width) * 100;
    setSplitPct(Math.max(4, Math.min(96, Math.round(pct))));
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#ebe4d5] select-none">
      {/* True Fullscreen Locked 100vw x 100vh Split-Curtain Diorama */}
      <div
        onPointerMove={(e) => {
          if (draggingRef.current) updateSplitFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerLeave={() => {
          draggingRef.current = false;
        }}
        className="relative h-full w-full flex items-center justify-center overflow-hidden"
      >
        <div
          ref={frameRef}
          className="relative w-[max(100vw,calc(100vh*16/9))] h-[max(100vh,calc(100vw*9/16))] shrink-0 overflow-hidden"
        >
          {/* Base Full Image: MASA KINI (Right side revealed) */}
          <img
            src={assetUrl(scenario.kiniImage)}
            alt={`${scenario.title} — Masa Kini`}
            className="absolute inset-0 h-full w-full object-cover pointer-events-none"
            draggable={false}
          />

          {/* Clipped Overlay Image: MASA LALU (Left side revealed) */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
          >
            <img
              src={assetUrl(scenario.duluImage)}
              alt={`${scenario.title} — Masa Lalu`}
              className="h-full w-full object-cover"
              draggable={false}
            />
          </div>

          {/* SVG History-to-Present Connector Arc from active hotspot across curtain */}
          {activeHotspot && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-15 h-full w-full"
            >
              <path
                d={`M ${Math.max(10, activeHotspot.x - 16)} ${activeHotspot.y} Q ${activeHotspot.x} ${Math.max(
                  12,
                  activeHotspot.y - 16
                )} ${Math.min(90, activeHotspot.x + 16)} ${activeHotspot.y}`}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="0.65"
                strokeDasharray="1.8 1.2"
              />
            </svg>
          )}

          {/* Interactive Cause-Effect Hotspot Pins */}
          {scenario.hotspots.map((hs, idx) => {
            const selected = activeHotspot?.id === hs.id;
            return (
              <button
                key={hs.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedHotspotId(hs.id);
                  setInspectorOpen(true);
                }}
                style={{ left: `${hs.x}%`, top: `${hs.y}%` }}
                className={`touch-target absolute z-20 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-bold shadow-lg transition-all cursor-pointer ${
                  selected
                    ? 'border-slate-900 bg-amber-400 text-slate-950 ring-4 ring-amber-200/80 scale-105'
                    : 'border-white bg-[#fffdf9]/95 text-slate-800 hover:scale-105'
                }`}
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white">
                  {idx + 1}
                </span>
                <span className="whitespace-nowrap">{hs.label}</span>
              </button>
            );
          })}
        </div>

        {/* Fixed Era Corner Badges (always cleanly inside viewport) */}
        <div className="pointer-events-none fixed top-18 left-4 z-15 rounded-xl bg-amber-950/85 px-3 py-1.5 text-xs font-bold text-amber-100 shadow-md backdrop-blur-xs">
          &larr; {scenario.duluBadge}
        </div>
        {(!inspectorOpen || hudHidden) && (
          <div className="pointer-events-none fixed top-18 right-4 z-15 rounded-xl bg-emerald-900/85 px-3 py-1.5 text-xs font-bold text-emerald-50 shadow-md backdrop-blur-xs">
            {scenario.kiniBadge} &rarr;
          </div>
        )}

        {/* Vertical Split Curtain Line + 48x48 Drag Handle (viewport-aligned) */}
        <div
          style={{ left: `${splitPct}%` }}
          className="fixed top-0 bottom-0 z-20 -translate-x-1/2 flex items-center justify-center pointer-events-none"
        >
          <div className="h-full w-1 bg-[#fffdf9] shadow-[0_0_14px_rgba(20,20,19,0.55)]" />
          <button
            type="button"
            aria-label="Geser Tirai Waktu Dulu dan Kini"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              draggingRef.current = true;
            }}
            onPointerMove={(e) => {
              if (draggingRef.current) updateSplitFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            className="pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border-2 border-slate-900 bg-[#fffdf9] text-slate-900 shadow-xl hover:bg-amber-100 cursor-ew-resize"
          >
            <GripVertical className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Bottom-Center Floating Dock: 4 Scenarios + Quick Curtain Scrub */}
      {!hudHidden && (
        <div className="no-print fixed bottom-3 left-1/2 -translate-x-1/2 z-25 flex flex-col items-center gap-1.5 max-w-[94vw]">
          <div className="frosted-hud flex flex-wrap items-center justify-center gap-1.5 rounded-2xl p-1.5">
            {TIMELINE_SCENARIOS.map((sc) => {
              const active = sc.id === scenario.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setScenarioId(sc.id);
                    setSelectedHotspotId(sc.hotspots[0].id);
                  }}
                  className={`touch-target rounded-xl px-3 py-1.5 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-white/80 text-slate-700 hover:bg-white'
                  }`}
                >
                  {sc.shortTitle}
                </button>
              );
            })}
            <div className="hidden md:flex items-center gap-2 pl-2 pr-2 border-l border-slate-300/80">
              <span className="text-[11px] font-bold text-amber-900">Dulu</span>
              <input
                type="range"
                min={4}
                max={96}
                value={splitPct}
                onChange={(e) => setSplitPct(Number(e.target.value))}
                aria-label="Posisi Tirai Waktu"
                className="w-28"
              />
              <span className="text-[11px] font-bold text-emerald-800">Kini</span>
            </div>
          </div>
        </div>
      )}

      {/* Right Floating Inspector Card: History-to-Present Cause & Effect */}
      {!hudHidden && (
        <aside className="no-print inspector-adaptive fixed top-20 right-3 z-25 flex flex-col items-end max-h-[calc(100vh-165px)]">
          {!inspectorOpen ? (
            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Sebab-Akibat Sejarah</span>
            </button>
          ) : (
            <div className="notebook-sheet w-[328px] max-w-[calc(100vw-24px)] flex flex-col max-h-[calc(100vh-175px)]">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-amber-700" />
                  <h2 className="text-base font-bold text-slate-900">Pengaruh Sejarah ke Masa Kini</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  aria-label="Tutup panel lorong waktu"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="lab-scroll flex-1 overflow-y-auto px-4 py-3 space-y-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">{scenario.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-600">{scenario.subtitle}</p>
                </div>

                {/* Hotspot Selector Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {scenario.hotspots.map((hs, idx) => (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => setSelectedHotspotId(hs.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                        activeHotspot?.id === hs.id
                          ? 'border-amber-700 bg-amber-100 text-amber-950'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      Titik {idx + 1}: {hs.label}
                    </button>
                  ))}
                </div>

                {/* Cause -> Effect Connector Card */}
                {activeHotspot && (
                  <div className="space-y-2">
                    <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                        Karena sejarah ini di Masa Lalu:
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-800">{activeHotspot.pastCause}</p>
                    </div>

                    <div className="flex justify-center">
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-0.5 text-[10px] font-bold text-amber-200">
                        <ArrowRight className="h-3 w-3 rotate-90" />
                        Memengaruhi Masa Kini
                      </span>
                    </div>

                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-900">
                        Muncul kebiasaan &amp; manfaat ini Hari Ini:
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-800">{activeHotspot.presentEffect}</p>
                    </div>
                  </div>
                )}

                <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-[11px] text-slate-600 flex items-start gap-2">
                  <Sparkles className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Geser tuas tirai di tengah layar ke kiri &amp; kanan untuk melihat bangunan utama tetap sama sementara kehidupan di sekitarnya berkembang!
                  </span>
                </div>
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
