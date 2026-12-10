import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Eye,
  Hammer,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { getAsset } from '../../data/assetManifest';
import { HUMAN_SYSTEMS, PLANT_SYSTEM } from '../../data/biologyData';
import { useLab } from '../../store/LabContext';
import type { HumanSystemId, OrganItemData } from '../../types/lab';
import { hitTestLayerStack, preloadHitMaps } from '../../utils/pixelHitTest';
import { HoverLabel } from '../common/HoverLabel';
import { InteractiveCanvas } from '../canvas/InteractiveCanvas';

export const OrganSystemModule: React.FC = () => {
  const {
    specimen,
    organSubMode,
    setOrganSubMode,
    humanSystemId,
    setHumanSystemId,
    hudHidden,
    setInspector,
    progress,
    recordSystemOrganPlaced,
    resetSystemAssembly,
    recordWrongAttempt,
    labMode,
  } = useLab();

  const isPlant = specimen === 'plant';
  const currentSystem = useMemo(() => {
    if (isPlant) return PLANT_SYSTEM;
    return HUMAN_SYSTEMS.find((s) => s.id === humanSystemId) ?? HUMAN_SYSTEMS[0];
  }, [isPlant, humanSystemId]);

  const placedOrganIds = progress.assembledSystems[currentSystem.id] ?? [];
  const allAssembled = currentSystem.organs.every((o) => placedOrganIds.includes(o.id));
  const showFlow = organSubMode === 'explore' || allAssembled;

  const [selectedOrganId, setSelectedOrganId] = useState<string | null>(null);
  const [hoveredOrgan, setHoveredOrgan] = useState<{
    organ: OrganItemData;
    x: number;
    y: number;
  } | null>(null);
  const [flowPlaying, setFlowPlaying] = useState(true);
  const [assemblyFeedback, setAssemblyFeedback] = useState<string | null>(null);
  const [dragOverBody, setDragOverBody] = useState(false);
  const bodyStageRef = useRef<HTMLDivElement>(null);

  // Preload RGBA hit-maps for visible organs in current system
  useEffect(() => {
    const urls = currentSystem.organs.map((o) => getAsset(o.assetKey).url);
    void preloadHitMaps(urls);
  }, [currentSystem]);

  const nextMissingOrgan = useMemo(
    () =>
      [...currentSystem.organs]
        .sort((a, b) => a.orderIndex - b.orderIndex)
        .find((o) => !placedOrganIds.includes(o.id)) ?? null,
    [currentSystem, placedOrganIds]
  );

  const handleInspectOrgan = (org: OrganItemData) => {
    setSelectedOrganId(org.id);
    const entry = getAsset(org.assetKey);
    setInspector({
      title: org.name,
      subtitle: currentSystem.name,
      badge: isPlant ? 'Organ Tumbuhan' : 'Organ Manusia',
      badgeColor: isPlant ? 'green' : 'rose',
      imageUrl: entry.thumbUrl ?? entry.url,
      sections: [
        { label: 'Struktur Anatomi', content: org.structure },
        { label: 'Peran dalam Sistem', content: org.role },
      ],
      actionHint: currentSystem.summary,
    });
  };

  const hitTestVisibleOrgan = (
    e: React.PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>
  ): OrganItemData | null => {
    const el = bodyStageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const visibleOrgans = currentSystem.organs.filter(
      (o) => organSubMode === 'explore' || placedOrganIds.includes(o.id)
    );
    const topToBottom = [...visibleOrgans]
      .map((o) => ({
        id: o.id,
        url: getAsset(o.assetKey).url,
      }))
      .reverse();

    const hitId = hitTestLayerStack(topToBottom, nx, ny, 24);
    if (!hitId) return null;
    return currentSystem.organs.find((o) => o.id === hitId) ?? null;
  };

  const handlePlaceOrgan = (organ: OrganItemData) => {
    if (placedOrganIds.includes(organ.id)) return;
    if (nextMissingOrgan && organ.id === nextMissingOrgan.id) {
      recordSystemOrganPlaced(currentSystem.id, organ.id);
      setAssemblyFeedback(`Tepat! ${organ.name} terpasang pada urutan ke-${organ.orderIndex}.`);
    } else if (nextMissingOrgan) {
      const tries = recordWrongAttempt(`organ_${currentSystem.id}_${nextMissingOrgan.id}`);
      setAssemblyFeedback(
        tries >= 2 && labMode === 'mission'
          ? `Petunjuk: ${nextMissingOrgan.hint}`
          : `Urutan belum tepat — pasang "${nextMissingOrgan.name}" terlebih dahulu (${nextMissingOrgan.hint}).`
      );
    }
  };

  const highlightedOrganId = hoveredOrgan?.organ.id ?? selectedOrganId;

  return (
    <>
      {/* 1. HERO CENTERED ANATOMICAL SILHOUETTE (DIRECT PIXEL-HIT, ZERO DOT PINS) */}
      <InteractiveCanvas>
        <div
          ref={bodyStageRef}
          data-no-pan={organSubMode === 'assemble' ? 'true' : undefined}
          onPointerMove={(e) => {
            const hit = hitTestVisibleOrgan(e);
            if (hit) {
              setHoveredOrgan({ organ: hit, x: e.clientX, y: e.clientY });
            } else {
              setHoveredOrgan(null);
            }
          }}
          onPointerLeave={() => setHoveredOrgan(null)}
          onClick={(e) => {
            const hit = hitTestVisibleOrgan(e);
            if (hit) handleInspectOrgan(hit);
          }}
          onDragOver={(e) => {
            if (organSubMode !== 'assemble') return;
            e.preventDefault();
            setDragOverBody(true);
          }}
          onDragLeave={() => setDragOverBody(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOverBody(false);
            if (organSubMode !== 'assemble') return;
            const id = e.dataTransfer.getData('text/plain');
            const found = currentSystem.organs.find((o) => o.id === id);
            if (found) handlePlaceOrgan(found);
          }}
          className={`relative -mt-3 h-[min(calc(100vh-250px),620px)] aspect-[3/4] rounded-3xl transition-all ${
            dragOverBody ? 'ring-4 ring-dashed ring-rose-400/70 bg-rose-50/30' : ''
          } ${hoveredOrgan ? 'cursor-pointer' : ''}`}
        >
          {!isPlant ? (
            <img
              src={getAsset('organs/human/body-base').url}
              alt="Siluet Tubuh Manusia"
              draggable={false}
              className="pointer-events-none absolute inset-0 w-full h-full object-contain opacity-90"
            />
          ) : (
            <img
              src={getAsset('organs/plant/master').url}
              alt="Siluet Tumbuhan"
              draggable={false}
              style={{
                opacity: organSubMode === 'assemble' && !allAssembled ? 0.16 : 0.25,
                filter: organSubMode === 'assemble' ? 'grayscale(1)' : undefined,
              }}
              className="pointer-events-none absolute inset-0 w-full h-full object-contain"
            />
          )}

          {currentSystem.organs.map((org) => {
            const visible = organSubMode === 'explore' || placedOrganIds.includes(org.id);
            if (!visible) return null;
            const isSel = highlightedOrganId === org.id;
            return (
              <motion.img
                key={org.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                src={getAsset(org.assetKey).url}
                alt={org.name}
                draggable={false}
                style={{
                  filter: isSel
                    ? isPlant
                      ? 'drop-shadow(0 0 14px rgba(22, 163, 74, 0.7)) brightness(1.06)'
                      : 'drop-shadow(0 0 14px rgba(225, 29, 72, 0.65)) brightness(1.06)'
                    : undefined,
                }}
                className="pointer-events-none absolute inset-0 w-full h-full object-contain transition-all duration-150"
              />
            );
          })}

          {/* Clean Animated SVG Particle Flow ONLY (no clickable dots!) */}
          <svg
            viewBox="0 0 900 1200"
            className="pointer-events-none absolute inset-0 w-full h-full z-20"
          >
            {showFlow &&
              currentSystem.flows.map((flow) => (
                <g key={flow.id}>
                  <path
                    d={flow.svgPath}
                    fill="none"
                    stroke={flow.color}
                    strokeOpacity={0.34}
                    strokeWidth={8}
                    strokeLinecap="round"
                    strokeDasharray="12 10"
                  />
                  {flowPlaying &&
                    [0, 0.33, 0.66].map((offset) => (
                      <circle key={offset} r={11} fill={flow.color} stroke="#fff" strokeWidth={3}>
                        <animateMotion
                          dur={`${flow.durationSec}s`}
                          begin={`${-offset * flow.durationSec}s`}
                          repeatCount="indefinite"
                          path={flow.svgPath}
                        />
                      </circle>
                    ))}
                  {flowPlaying && flow.secondaryColor && (
                    <circle r={10} fill={flow.secondaryColor} stroke="#fff" strokeWidth={3}>
                      <animateMotion
                        dur={`${flow.durationSec + 0.5}s`}
                        repeatCount="indefinite"
                        keyPoints="1;0"
                        keyTimes="0;1"
                        calcMode="linear"
                        path={flow.svgPath}
                      />
                    </circle>
                  )}
                </g>
              ))}
          </svg>
        </div>
      </InteractiveCanvas>

      {/* Hover cursor label for direct organ artwork clicking */}
      <HoverLabel
        visible={hoveredOrgan !== null}
        x={hoveredOrgan?.x ?? 0}
        y={hoveredOrgan?.y ?? 0}
        label={hoveredOrgan?.organ.name ?? ''}
        sublabel="Klik organ untuk detail struktur & fungsi"
      />

      {/* 2. FLOATING EDGE HUD OVERLAYS */}
      {!hudHidden && (
        <div className="no-print fixed inset-0 pointer-events-none z-20">
          <div
            data-no-pan="true"
            className="pointer-events-auto fixed top-[104px] sm:top-[64px] left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 max-w-[94vw]"
          >
            <div className="frosted-hud rounded-full p-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setOrganSubMode('explore')}
                className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  organSubMode === 'explore'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-900/5'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Eksplorasi & Aliran</span>
              </button>
              <button
                type="button"
                onClick={() => setOrganSubMode('assemble')}
                className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  organSubMode === 'assemble'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-600 hover:bg-slate-900/5'
                }`}
              >
                <Hammer className="w-3.5 h-3.5" />
                <span>Rakit Sistem</span>
              </button>
            </div>

            {!isPlant && (
              <div className="frosted-hud rounded-full p-1 flex flex-wrap items-center gap-0.5">
                {HUMAN_SYSTEMS.map((sys) => (
                  <button
                    key={sys.id}
                    type="button"
                    onClick={() => {
                      setHumanSystemId(sys.id as HumanSystemId);
                      setSelectedOrganId(null);
                      setAssemblyFeedback(null);
                    }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                      humanSystemId === sys.id
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-900/5'
                    }`}
                  >
                    {sys.name.replace('Sistem ', '')}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            data-no-pan="true"
            className="pointer-events-auto fixed left-4 right-4 bottom-4 lg:right-auto lg:left-5 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 lg:w-[315px] frosted-hud rounded-2xl p-3.5 space-y-2.5 max-h-[38vh] lg:max-h-[68vh] overflow-y-auto lab-scroll"
          >
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  {currentSystem.name}
                </h3>
                {organSubMode === 'assemble' && (
                  <button
                    type="button"
                    onClick={() => {
                      resetSystemAssembly(currentSystem.id);
                      setAssemblyFeedback(null);
                    }}
                    title="Ulangi rakit sistem"
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {organSubMode === 'assemble' ? currentSystem.missionPrompt : currentSystem.summary}
              </p>
            </div>

            {organSubMode === 'assemble' && (
              <div className="rounded-xl bg-amber-50/90 border border-amber-200 p-2 text-xs">
                {allAssembled ? (
                  <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Sistem lengkap! Amati aliran partikel bekerja.
                  </span>
                ) : (
                  <span className="font-semibold text-amber-900">
                    Target ke-{nextMissingOrgan?.orderIndex}: Pasang{' '}
                    <strong>{nextMissingOrgan?.name}</strong> (seret atau ketuk).
                  </span>
                )}
              </div>
            )}

            {assemblyFeedback && (
              <div className="rounded-xl bg-slate-100 border border-slate-200 px-3 py-1.5 text-[11px] font-medium text-slate-800 flex items-start gap-2">
                <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                <span>{assemblyFeedback}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {currentSystem.organs.map((org) => {
                const entry = getAsset(org.assetKey);
                const placed = placedOrganIds.includes(org.id);
                const active = highlightedOrganId === org.id;
                return (
                  <button
                    key={org.id}
                    type="button"
                    draggable={organSubMode === 'assemble' && !placed}
                    onDragStart={(e: React.DragEvent<HTMLButtonElement>) =>
                      e.dataTransfer.setData('text/plain', org.id)
                    }
                    onClick={() => {
                      if (organSubMode === 'assemble') {
                        handlePlaceOrgan(org);
                      } else {
                        handleInspectOrgan(org);
                      }
                    }}
                    className={`p-2 rounded-xl border flex items-center gap-2 text-left transition-all cursor-pointer ${
                      organSubMode === 'assemble' && placed
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : active
                        ? 'bg-rose-50 border-rose-400 text-rose-900'
                        : 'bg-white/90 border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <img
                      src={entry.thumbUrl ?? entry.url}
                      alt={org.name}
                      draggable={false}
                      className="w-8 h-8 object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold truncate">{org.name}</div>
                      <div className="text-[10px] text-slate-500">
                        {organSubMode === 'assemble'
                          ? placed
                            ? '✓ Terpasang'
                            : 'Seret / Ketuk'
                          : `Urutan #${org.orderIndex}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {showFlow && (
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Simulasi Aliran Partikel
                  </span>
                  <button
                    type="button"
                    onClick={() => setFlowPlaying((v) => !v)}
                    className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 flex items-center gap-1 cursor-pointer"
                  >
                    {flowPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                    <span>{flowPlaying ? 'Jeda' : 'Putar'}</span>
                  </button>
                </div>
                {currentSystem.flows.map((f) => (
                  <div key={f.id} className="text-[11px] text-slate-700 flex items-start gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 mt-1"
                      style={{ backgroundColor: f.color }}
                    />
                    <div>
                      <div className="font-bold">{f.label}</div>
                      <div className="text-slate-500 leading-snug">{f.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
