import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Columns2, Layers, Microscope, SlidersHorizontal, Sparkles } from 'lucide-react';
import { getAsset } from '../../data/assetManifest';
import { ORGAN_CROSS_SECTIONS, TISSUE_COMPARE_CARDS, TISSUE_SLIDES } from '../../data/biologyData';
import { useLab } from '../../store/LabContext';
import { hitTestLayerStack, preloadHitMaps } from '../../utils/pixelHitTest';
import { GlossaryText } from '../common/GlossaryText';
import { HoverLabel } from '../common/HoverLabel';
import { InteractiveCanvas } from '../canvas/InteractiveCanvas';

export const HistologyModule: React.FC = () => {
  const {
    specimen,
    setSpecimen,
    tissueSubMode,
    setTissueSubMode,
    labMode,
    hudHidden,
    setInspector,
    progress,
    setTissueDissectAnswer,
    setTissueComparePlacement,
    recordWrongAttempt,
  } = useLab();

  const effectiveOrganism: 'plant' | 'animal' = specimen === 'animal' ? 'animal' : 'plant';

  // Microscope states
  const filteredSlides = useMemo(
    () => TISSUE_SLIDES.filter((s) => s.organism === effectiveOrganism),
    [effectiveOrganism]
  );
  const [selectedSlideId, setSelectedSlideId] = useState<string>('meristem');
  const currentSlide = useMemo(
    () =>
      filteredSlides.find((s) => s.id === selectedSlideId) ??
      filteredSlides[0] ??
      TISSUE_SLIDES[0],
    [filteredSlides, selectedSlideId]
  );
  const [magnification, setMagnification] = useState<'40×' | '100×' | '400×'>('100×');
  const [fineFocus, setFineFocus] = useState<number>(36);

  const focusDiff = Math.abs(fineFocus - currentSlide.optimalFocus);
  const isOptimalFocus = focusDiff <= 8;
  const blurPx = Math.max(0, (focusDiff - 4) * 0.22);
  const lensScale = magnification === '40×' ? 1 : magnification === '100×' ? 1.28 : 1.65;

  const [scopeHover, setScopeHover] = useState<{ x: number; y: number } | null>(null);

  // Organ Dissection states (Activity 2A)
  const [dissectOrgan, setDissectOrgan] = useState<'leaf' | 'stomach'>(
    effectiveOrganism === 'animal' ? 'stomach' : 'leaf'
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [hoveredLayerId, setHoveredLayerId] = useState<string | null>(null);
  const [dissectCursor, setDissectCursor] = useState<{ x: number; y: number } | null>(null);
  const dissectStageRef = useRef<HTMLDivElement>(null);

  const currentCrossSection = ORGAN_CROSS_SECTIONS[dissectOrgan];
  const dissectAnswers =
    dissectOrgan === 'leaf' ? progress.tissueDissectLeaf : progress.tissueDissectStomach;

  // Preload hit-maps for leaf & stomach cross-sections
  useEffect(() => {
    const urls = [
      ...ORGAN_CROSS_SECTIONS.leaf.layers.map((l) => getAsset(l.layerKey).url),
      ...ORGAN_CROSS_SECTIONS.stomach.layers.map((l) => getAsset(l.layerKey).url),
    ];
    void preloadHitMaps(urls);
  }, []);

  // Tissue Comparator states (Activity 2B)
  const [compareFeedback, setCompareFeedback] = useState<string | null>(null);

  const openSlideInspector = (slide = currentSlide) => {
    setInspector({
      title: slide.name,
      subtitle: slide.category,
      badge: slide.organism === 'plant' ? 'Jaringan Tumbuhan' : 'Jaringan Hewan / Manusia',
      badgeColor: slide.organism === 'plant' ? 'green' : 'blue',
      imageUrl: getAsset(slide.assetKey).url,
      sections: [
        { label: 'Ciri Struktur Sel', content: slide.characteristics },
        { label: 'Fungsi Utama', content: slide.functionDesc },
        { label: 'Lokasi Ditemukan', content: slide.location },
      ],
      actionHint: `Pewarnaan preparat: ${slide.stain}`,
    });
  };

  const hitTestCrossSection = (
    e: React.PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>
  ): string | null => {
    const el = dissectStageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const topToBottom = [...currentCrossSection.layers]
      .map((l) => ({
        id: l.id,
        url: getAsset(l.layerKey).url,
      }))
      .reverse();

    return hitTestLayerStack(topToBottom, nx, ny, 24);
  };

  const activeDissectLayerId = hoveredLayerId ?? selectedLayerId;

  const hoveredDissectLayer = useMemo(
    () => currentCrossSection.layers.find((l) => l.id === hoveredLayerId) ?? null,
    [currentCrossSection, hoveredLayerId]
  );

  const handleAssignCard = (cardId: string, chosen: 'plant' | 'animal') => {
    const card = TISSUE_COMPARE_CARDS.find((c) => c.id === cardId);
    if (!card) return;
    if (card.organism === chosen) {
      setTissueComparePlacement(cardId, chosen);
      setCompareFeedback(`Benar! ${card.explanation}`);
    } else {
      const tries = recordWrongAttempt(`tissue_cmp_${cardId}`, 'tissue');
      setCompareFeedback(
        tries >= 2 && labMode === 'mission'
          ? `Petunjuk: ${card.hint}`
          : 'Belum tepat — perhatikan apakah ciri tersebut milik tumbuhan atau hewan.'
      );
    }
  };

  const unassignedCards = TISSUE_COMPARE_CARDS.filter(
    (c) => progress.tissueComparePlaced[c.id] !== c.organism
  );

  return (
    <>
      {/* 1. HERO CENTERED STAGE */}
      <InteractiveCanvas>
        {/* MODE 1: VIRTUAL HISTOLOGY MICROSCOPE (DIRECT CLICK ON SLIDE, ZERO PINS) */}
        {tissueSubMode === 'microscope' && (
          <div
            onClick={() => openSlideInspector(currentSlide)}
            onPointerMove={(e) => setScopeHover({ x: e.clientX, y: e.clientY })}
            onPointerLeave={() => setScopeHover(null)}
            className="relative -mt-3 w-[min(calc(100vh-260px),72vw,540px)] h-[min(calc(100vh-260px),72vw,540px)] rounded-full border-[12px] border-slate-900 bg-slate-950 shadow-2xl overflow-hidden flex items-center justify-center cursor-pointer"
          >
            <img
              src={getAsset(currentSlide.assetKey).url}
              alt={currentSlide.name}
              draggable={false}
              style={{
                transform: `scale(${lensScale})`,
                filter: `blur(${blurPx.toFixed(1)}px)`,
              }}
              className="pointer-events-none w-full h-full object-cover transition-all duration-150"
            />

            <div
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, transparent 58%, rgba(2, 6, 23, 0.72) 100%)',
              }}
            />
            <svg
              viewBox="0 0 400 400"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-35"
            >
              <line
                x1="200"
                y1="20"
                x2="200"
                y2="380"
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <line
                x1="20"
                y1="200"
                x2="380"
                y2="200"
                stroke="#e2e8f0"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
              <circle cx="200" cy="200" r="110" fill="none" stroke="#e2e8f0" strokeWidth="0.8" />
            </svg>

            <div
              className={`pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full text-xs font-bold backdrop-blur-md border ${
                isOptimalFocus
                  ? 'bg-emerald-600/90 text-white border-emerald-400'
                  : 'bg-slate-900/75 text-amber-300 border-slate-700'
              }`}
            >
              {isOptimalFocus ? '✓ Fokus Optimal' : 'Putar Fine Focus'}
            </div>
          </div>
        )}

        {/* MODE 2: ORGAN CROSS-SECTION (2A — DIRECT LAYER CLICKING, ZERO NUMBER BADGES) */}
        {tissueSubMode === 'dissect' && (
          <div
            ref={dissectStageRef}
            onPointerMove={(e) => {
              const hitId = hitTestCrossSection(e);
              setHoveredLayerId(hitId);
              if (hitId) {
                setDissectCursor({ x: e.clientX, y: e.clientY });
              } else {
                setDissectCursor(null);
              }
            }}
            onPointerLeave={() => {
              setHoveredLayerId(null);
              setDissectCursor(null);
            }}
            onClick={(e) => {
              const hitId = hitTestCrossSection(e);
              if (hitId) {
                setSelectedLayerId((prev) => (prev === hitId ? null : hitId));
              }
            }}
            className={`relative -mt-3 w-[min(calc((100vh-260px)*1.33),68vw,680px)] aspect-[4/3] ${
              hoveredLayerId ? 'cursor-pointer' : ''
            }`}
          >
            {currentCrossSection.layers.map((layer, idx) => {
              const isSelected = activeDissectLayerId === layer.id;
              const dimmed = activeDissectLayerId !== null && !isSelected;
              return (
                <img
                  key={layer.id}
                  src={getAsset(layer.layerKey).url}
                  alt={layer.tissueName}
                  draggable={false}
                  style={{
                    opacity: dimmed ? 0.34 : 1,
                    transform: isSelected ? `translateY(${-10 + idx * 2}px) scale(1.02)` : undefined,
                    filter: isSelected
                      ? 'drop-shadow(0 8px 18px rgba(16,185,129,0.5)) brightness(1.05)'
                      : undefined,
                  }}
                  className="pointer-events-none absolute inset-0 w-full h-full object-contain transition-all duration-200"
                />
              );
            })}
          </div>
        )}

        {/* MODE 3: TISSUE COMPARATOR (2B) */}
        {tissueSubMode === 'compare' && (
          <div
            data-no-pan="true"
            className="w-[92vw] max-w-[1260px] flex flex-col items-center gap-4 pt-16 pb-20 max-h-[82vh] overflow-y-auto lab-scroll px-1"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain');
                  if (id) handleAssignCard(id, 'plant');
                }}
                className="frosted-hud rounded-2xl p-4 border-t-4 border-t-emerald-600 space-y-2 min-h-[190px]"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-emerald-800">Jaringan Tumbuhan</h3>
                  <span className="font-mono-tech text-xs font-bold text-emerald-700">
                    {
                      TISSUE_COMPARE_CARDS.filter(
                        (c) =>
                          c.organism === 'plant' && progress.tissueComparePlaced[c.id] === 'plant'
                      ).length
                    }
                    /6
                  </span>
                </div>
                <div className="space-y-1.5">
                  {TISSUE_COMPARE_CARDS.filter(
                    (c) => c.organism === 'plant' && progress.tissueComparePlaced[c.id] === 'plant'
                  ).map((card) => (
                    <div
                      key={card.id}
                      className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-900 flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{card.statement}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData('text/plain');
                  if (id) handleAssignCard(id, 'animal');
                }}
                className="frosted-hud rounded-2xl p-4 border-t-4 border-t-blue-600 space-y-2 min-h-[190px]"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-blue-800">Jaringan Hewan</h3>
                  <span className="font-mono-tech text-xs font-bold text-blue-700">
                    {
                      TISSUE_COMPARE_CARDS.filter(
                        (c) =>
                          c.organism === 'animal' && progress.tissueComparePlaced[c.id] === 'animal'
                      ).length
                    }
                    /6
                  </span>
                </div>
                <div className="space-y-1.5">
                  {TISSUE_COMPARE_CARDS.filter(
                    (c) =>
                      c.organism === 'animal' && progress.tissueComparePlaced[c.id] === 'animal'
                  ).map((card) => (
                    <div
                      key={card.id}
                      className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs font-medium text-blue-900 flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      <span>{card.statement}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {compareFeedback && (
              <div className="frosted-hud rounded-xl px-4 py-2 text-xs font-semibold text-slate-800 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{compareFeedback}</span>
              </div>
            )}

            <div className="frosted-hud rounded-2xl p-4 w-full space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900">
                  Kartu Karakteristik Jaringan ({unassignedCards.length} tersisa)
                </span>
                <span className="text-[11px] text-slate-500">
                  Seret kartu ke kolom atau klik tombol Tumbuhan / Hewan
                </span>
              </div>
              {unassignedCards.length === 0 ? (
                <div className="text-center py-4 text-xs font-bold text-emerald-700">
                  🎉 Semua 12 karakteristik jaringan tumbuhan dan hewan berhasil dikelompokkan!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {unassignedCards.map((card) => (
                    <div
                      key={card.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', card.id)}
                      className="rounded-xl bg-white border border-slate-200 p-2.5 flex flex-col justify-between gap-2 cursor-grab active:cursor-grabbing shadow-2xs"
                    >
                      <p className="text-xs font-medium text-slate-800 leading-snug">
                        {card.statement}
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAssignCard(card.id, 'plant')}
                          className="flex-1 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-800 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          Tumbuhan
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAssignCard(card.id, 'animal')}
                          className="flex-1 py-1 rounded-lg bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-800 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          Hewan
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </InteractiveCanvas>

      {/* Hover Labels for Microscope & Bedah Organ */}
      <HoverLabel
        visible={tissueSubMode === 'microscope' && scopeHover !== null}
        x={scopeHover?.x ?? 0}
        y={scopeHover?.y ?? 0}
        label={currentSlide.name}
        sublabel="Klik preparat untuk membuka Kartu Detail"
      />
      <HoverLabel
        visible={tissueSubMode === 'dissect' && hoveredDissectLayer !== null && dissectCursor !== null}
        x={dissectCursor?.x ?? 0}
        y={dissectCursor?.y ?? 0}
        label={
          hoveredDissectLayer
            ? dissectAnswers[hoveredDissectLayer.id] === hoveredDissectLayer.correctTissueId
              ? hoveredDissectLayer.tissueName
              : `Lapisan Ke-${hoveredDissectLayer.order}`
            : ''
        }
        sublabel="Klik lapisan ini untuk menandai & memilih jaringan"
      />

      {/* 2. FLOATING EDGE HUD OVERLAYS */}
      {!hudHidden && (
        <div className="no-print fixed inset-0 pointer-events-none z-20">
          <div
            data-no-pan="true"
            className="pointer-events-auto fixed top-[104px] sm:top-[64px] left-1/2 -translate-x-1/2 frosted-hud rounded-full p-1 flex items-center gap-1"
          >
            <button
              type="button"
              onClick={() => {
                setTissueSubMode('microscope');
                if (specimen === 'compare') setSpecimen('plant');
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                tissueSubMode === 'microscope'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              <Microscope className="w-3.5 h-3.5" />
              <span>Mikroskop Virtual</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTissueSubMode('dissect');
                if (specimen === 'compare') setSpecimen('plant');
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                tissueSubMode === 'dissect'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Bedah Organ (2A)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTissueSubMode('compare');
                setSpecimen('compare');
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                tissueSubMode === 'compare'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>Komparasi Jaringan (2B)</span>
            </button>
          </div>

          {tissueSubMode === 'microscope' && (
            <>
              <div
                data-no-pan="true"
                className="pointer-events-auto hidden lg:flex fixed left-5 top-1/2 -translate-y-1/2 w-[275px] max-h-[64vh] frosted-hud paper-taped rounded-2xl p-3.5 pt-4 flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Preparat ({effectiveOrganism === 'plant' ? 'Tumbuhan' : 'Hewan / Manusia'})
                  </h3>
                  <button
                    type="button"
                    onClick={() => openSlideInspector(currentSlide)}
                    className="text-[11px] font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Kartu Detail
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-1.5 overflow-y-auto lab-scroll pr-1">
                  {filteredSlides.map((slide) => {
                    const active = slide.id === currentSlide.id;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => {
                          setSelectedSlideId(slide.id);
                          setFineFocus(Math.max(15, (slide.optimalFocus + 32) % 95));
                          openSlideInspector(slide);
                        }}
                        className={`px-2.5 py-2 rounded-xl text-left text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white/90 text-slate-700 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        {slide.name}
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-2.5 space-y-1">
                  <div className="text-xs font-bold text-slate-900">{currentSlide.name}</div>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    <GlossaryText text={currentSlide.characteristics} />
                  </p>
                </div>
              </div>

              <div
                data-no-pan="true"
                className="pointer-events-auto fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 frosted-hud rounded-full px-4 py-1.5 flex flex-wrap items-center justify-center gap-3 max-w-[94vw]"
              >
                <div className="flex items-center gap-1">
                  {(['40×', '100×', '400×'] as const).map((mag) => (
                    <button
                      key={mag}
                      type="button"
                      onClick={() => setMagnification(mag)}
                      className={`px-2.5 py-1 rounded-full font-mono-tech text-xs font-bold cursor-pointer ${
                        magnification === mag
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {mag}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Fine Focus</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={fineFocus}
                    onChange={(e) => setFineFocus(Number(e.target.value))}
                    className="w-28 accent-emerald-600 cursor-pointer"
                  />
                  <span className="font-mono-tech text-[11px] w-7">{fineFocus}</span>
                </label>
              </div>
            </>
          )}

          {tissueSubMode === 'dissect' && (
            <>
              <div
                data-no-pan="true"
                className="pointer-events-auto fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 frosted-hud rounded-full p-1 flex items-center gap-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setDissectOrgan('leaf');
                    setSelectedLayerId(null);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    dissectOrgan === 'leaf'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Penampang Daun
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDissectOrgan('stomach');
                    setSelectedLayerId(null);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                    dissectOrgan === 'stomach'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Dinding Lambung (Manusia)
                </button>
              </div>

              <div
                data-no-pan="true"
                className="pointer-events-auto fixed left-4 right-4 bottom-[68px] lg:left-auto lg:right-5 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 lg:w-[310px] frosted-hud rounded-2xl p-3.5 space-y-2.5 max-h-[42vh] lg:max-h-[66vh] overflow-y-auto lab-scroll"
              >
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                    {currentCrossSection.title}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Klik atau arahkan kursor langsung ke lapisan gambar di tengah untuk memilih.
                  </p>
                </div>

                <div className="space-y-2">
                  {currentCrossSection.layers.map((layer) => {
                    const chosen = dissectAnswers[layer.id] ?? '';
                    const isRight = chosen === layer.correctTissueId;
                    const isFocused = activeDissectLayerId === layer.id;
                    return (
                      <div
                        key={layer.id}
                        onMouseEnter={() => setHoveredLayerId(layer.id)}
                        onMouseLeave={() => setHoveredLayerId(null)}
                        className={`rounded-xl border p-2 transition-all ${
                          isFocused
                            ? 'ring-2 ring-emerald-500 bg-emerald-50/70 border-emerald-400'
                            : isRight
                            ? 'bg-emerald-50/75 border-emerald-300'
                            : 'bg-white/90 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-slate-800">
                            Lapisan {layer.order}
                          </span>
                          {isRight && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                        </div>
                        <select
                          aria-label={`Lapisan ${layer.order}`}
                          value={chosen}
                          onChange={(e) => {
                            setTissueDissectAnswer(dissectOrgan, layer.id, e.target.value);
                            if (e.target.value && e.target.value !== layer.correctTissueId) {
                              recordWrongAttempt(`dissect_${layer.id}`, 'tissue');
                            }
                          }}
                          className={`w-full px-2 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                            chosen
                              ? isRight
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                : 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <option value="">-- Pilih Jaringan --</option>
                          {currentCrossSection.options.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        {isRight && (
                          <p className="mt-1 text-[11px] text-emerald-800">{layer.role}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
};
