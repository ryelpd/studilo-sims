import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Columns2,
  Eye,
  Hammer,
  Layers,
  Rotate3d,
  RotateCcw,
  Scan,
  Sparkles,
} from 'lucide-react';
import { getAsset } from '../../data/assetManifest';
import {
  ANIMAL_CELL_ORGANELLE_IDS,
  CELL_COMPARISON_ROWS,
  ORGANELLES,
  PLANT_CELL_ORGANELLE_IDS,
} from '../../data/biologyData';
import { useLab } from '../../store/LabContext';
import type { OrganelleData } from '../../types/lab';
import {
  hitTestLayerStack,
  inCircle,
  inEllipse,
  preloadHitMaps,
} from '../../utils/pixelHitTest';
import { validateOrganellePlacement } from '../../utils/scoring';
import { InteractiveCanvas } from '../canvas/InteractiveCanvas';
import { HoverLabel } from '../common/HoverLabel';

const ANIMAL_LAYERS = [
  { key: 'cells/animal/layers/0-shell', label: 'Membran & Sitoplasma', depth: 0 },
  { key: 'cells/animal/layers/1-nucleus-er', label: 'Nukleus & RE', depth: 1 },
  { key: 'cells/animal/layers/2-mito-golgi', label: 'Mitokondria & Golgi', depth: 2 },
  { key: 'cells/animal/layers/3-vesicles-centrioles', label: 'Lisosom, Sentriol & Ribosom', depth: 3 },
];

const PLANT_LAYERS = [
  { key: 'cells/plant/layers/0-wall-membrane', label: 'Dinding Sel & Membran', depth: 0 },
  { key: 'cells/plant/layers/1-vacuole', label: 'Vakuola Sentral', depth: 1 },
  { key: 'cells/plant/layers/2-nucleus-er-golgi', label: 'Nukleus, RE & Golgi', depth: 2 },
  { key: 'cells/plant/layers/3-chloro-mito', label: 'Kloroplas & Mitokondria', depth: 3 },
];

// Multi-copy sprite layout (coordinates in % of cell canvas) for Cell Builder
const PLANT_BUILDER_SPRITES: Record<string, { x: number; y: number; size: number }[]> = {
  nukleus: [{ x: 34.5, y: 46.5, size: 24 }],
  retikulum_endoplasma: [{ x: 27, y: 55, size: 22 }],
  badan_golgi: [{ x: 40, y: 65, size: 19 }],
  kloroplas: [
    { x: 41, y: 27, size: 17 },
    { x: 73, y: 36, size: 17 },
    { x: 74, y: 58, size: 17 },
  ],
  mitokondria: [
    { x: 60, y: 27, size: 14 },
    { x: 64, y: 68, size: 14 },
  ],
  ribosom: [
    { x: 47, y: 30, size: 9 },
    { x: 39, y: 40, size: 9 },
    { x: 52, y: 62, size: 9 },
  ],
};

const ANIMAL_BUILDER_SPRITES: Record<string, { x: number; y: number; size: number }[]> = {
  nukleus: [{ x: 49.5, y: 45.5, size: 24 }],
  retikulum_endoplasma: [{ x: 37, y: 38, size: 22 }],
  badan_golgi: [{ x: 67, y: 65, size: 19 }],
  mitokondria: [
    { x: 63, y: 24, size: 14 },
    { x: 79, y: 44, size: 14 },
  ],
  ribosom: [
    { x: 44, y: 28, size: 9 },
    { x: 35, y: 45, size: 9 },
    { x: 57, y: 54, size: 9 },
  ],
  lisosom: [
    { x: 82, y: 54, size: 11 },
    { x: 50, y: 69, size: 11 },
  ],
  sentriol: [{ x: 66, y: 35, size: 12 }],
};

// All organelles show a clean arrow-pointer callout when actively selected in Inspect mode
const POINTER_ENABLED = true;

function resolvePlantOrganelle(layerKey: string, x: number, y: number): string {
  if (layerKey === 'cells/plant/layers/3-chloro-mito') {
    const chloroEllipses: [number, number, number, number][] = [
      [415, 275, 95, 62],
      [730, 360, 78, 96],
      [745, 575, 78, 100],
      [495, 725, 92, 58],
    ];
    if (chloroEllipses.some(([cx, cy, rx, ry]) => inEllipse(x, y, cx, cy, rx, ry))) {
      return 'kloroplas';
    }
    const mitoEllipses: [number, number, number, number][] = [
      [595, 265, 72, 50],
      [635, 675, 72, 50],
    ];
    if (mitoEllipses.some(([cx, cy, rx, ry]) => inEllipse(x, y, cx, cy, rx, ry))) {
      return 'mitokondria';
    }
    return 'ribosom';
  }
  if (layerKey === 'cells/plant/layers/2-nucleus-er-golgi') {
    if (inCircle(x, y, 345, 460, 96)) return 'nukleus';
    if (inEllipse(x, y, 395, 645, 105, 72)) return 'badan_golgi';
    return 'retikulum_endoplasma';
  }
  if (layerKey === 'cells/plant/layers/1-vacuole') {
    return 'vakuola';
  }
  const dist = Math.hypot(x - 500, y - 500);
  if (dist > 335 || y < 175 || y > 815 || x < 185 || x > 815) {
    return 'dinding_sel';
  }
  if (dist >= 300) {
    return 'membran_sel';
  }
  return 'sitoplasma';
}

function resolveAnimalOrganelle(layerKey: string, x: number, y: number): string {
  if (layerKey === 'cells/animal/layers/3-vesicles-centrioles') {
    if (inEllipse(x, y, 660, 350, 68, 60)) return 'sentriol';
    const lysoCircles: [number, number, number][] = [
      [535, 200, 48],
      [825, 545, 52],
      [495, 690, 52],
    ];
    if (lysoCircles.some(([cx, cy, r]) => inCircle(x, y, cx, cy, r))) {
      return 'lisosom';
    }
    return 'ribosom';
  }
  if (layerKey === 'cells/animal/layers/2-mito-golgi') {
    if (inEllipse(x, y, 675, 640, 135, 95)) return 'badan_golgi';
    return 'mitokondria';
  }
  if (layerKey === 'cells/animal/layers/1-nucleus-er') {
    if (inCircle(x, y, 495, 455, 128)) return 'nukleus';
    return 'retikulum_endoplasma';
  }
  if (inEllipse(x, y, 500, 490, 320, 285) && x > 210 && y > 195) {
    return 'sitoplasma';
  }
  return 'membran_sel';
}

export const CellModule: React.FC = () => {
  const {
    specimen,
    setSpecimen,
    cellSubMode,
    setCellSubMode,
    labMode,
    hudHidden,
    setInspector,
    progress,
    recordCellPlacement,
    resetCellBuilder,
    recordWrongAttempt,
    setCellCompareAnswer,
  } = useLab();

  const activeCell: 'animal' | 'plant' = specimen === 'animal' ? 'animal' : 'plant';

  // Visual inspection states
  const [xrayMode, setXrayMode] = useState(false);
  const [peelDepth, setPeelDepth] = useState(0);
  const [tiltDeg, setTiltDeg] = useState(0);
  const [selectedOrganelleId, setSelectedOrganelleId] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    id: string;
    name: string;
    analogy: string;
    x: number;
    y: number;
  } | null>(null);
  const inspectStageRef = useRef<HTMLDivElement>(null);

  // Cell Builder states
  const builderTargetIds =
    activeCell === 'animal' ? ANIMAL_CELL_ORGANELLE_IDS : PLANT_CELL_ORGANELLE_IDS;
  const placedIds =
    activeCell === 'animal' ? progress.cellBuilderPlacedAnimal : progress.cellBuilderPlacedPlant;

  const remainingTargets = useMemo(
    () => builderTargetIds.filter((id) => !placedIds.includes(id)),
    [builderTargetIds, placedIds]
  );
  const currentPromptOrganelle = useMemo(
    () => ORGANELLES.find((o) => o.id === remainingTargets[0]) ?? null,
    [remainingTargets]
  );
  const builderComplete = remainingTargets.length === 0;

  const [bouncingId, setBouncingId] = useState<string | null>(null);
  const [builderFeedback, setBuilderFeedback] = useState<{
    type: 'ok' | 'error';
    message: string;
  } | null>(null);
  const [dragOverCell, setDragOverCell] = useState(false);

  // Comparator highlight state
  const [highlightedCompareRowId, setHighlightedCompareRowId] = useState<string | null>(null);

  useEffect(() => {
    const urls = [
      ...ANIMAL_LAYERS.map((l) => getAsset(l.key).url),
      ...PLANT_LAYERS.map((l) => getAsset(l.key).url),
    ];
    void preloadHitMaps(urls);
  }, []);

  const visibleOrganelles = useMemo(
    () =>
      ORGANELLES.filter((o) =>
        activeCell === 'animal'
          ? o.presence === 'both' || o.presence === 'animal'
          : o.presence === 'both' || o.presence === 'plant'
      ),
    [activeCell]
  );

  const handleSelectOrganelle = (org: OrganelleData) => {
    setSelectedOrganelleId(org.id);
    setInspector({
      title: org.name,
      subtitle: org.englishName,
      badge:
        org.presence === 'both'
          ? 'Sel Hewan & Tumbuhan'
          : org.presence === 'plant'
          ? 'Khas Sel Tumbuhan'
          : 'Khas Sel Hewan',
      badgeColor: org.presence === 'plant' ? 'green' : org.presence === 'animal' ? 'blue' : 'violet',
      analogy: org.analogy,
      imageUrl: getAsset(org.spriteKey).url,
      sections: [
        { label: 'Struktur', content: org.structure },
        { label: 'Fungsi Utama', content: org.functionDesc },
      ],
      actionHint: 'Ketuk istilah bergaris bawah hijau untuk membuka definisi cepat di Glosarium.',
    });
  };

  const layersToRender = activeCell === 'animal' ? ANIMAL_LAYERS : PLANT_LAYERS;

  const hitTestCellAtEvent = (
    e: React.PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>
  ) => {
    const el = inspectStageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    const topToBottom = [...layersToRender]
      .map((l, idx) => ({
        id: l.key,
        url: getAsset(l.key).url,
        offsetYFrac: (-idx * (peelDepth * 0.16)) / rect.height,
      }))
      .reverse();

    const hitLayerKey = hitTestLayerStack(topToBottom, nx, ny, 24);
    if (!hitLayerKey) return null;

    const idx = layersToRender.findIndex((l) => l.key === hitLayerKey);
    const offsetYFrac = idx >= 0 ? (-idx * (peelDepth * 0.16)) / rect.height : 0;
    const x1000 = nx * 1000;
    const y1000 = (ny - offsetYFrac) * 1000;

    const orgId =
      activeCell === 'plant'
        ? resolvePlantOrganelle(hitLayerKey, x1000, y1000)
        : resolveAnimalOrganelle(hitLayerKey, x1000, y1000);

    return ORGANELLES.find((o) => o.id === orgId) ?? null;
  };

  const handleAttemptBuildPlace = (droppedOrganelle: OrganelleData) => {
    if (!currentPromptOrganelle) return;

    const kingdomCheck = validateOrganellePlacement(
      droppedOrganelle.id,
      activeCell,
      droppedOrganelle.presence
    );
    if (!kingdomCheck.valid) {
      setBouncingId(droppedOrganelle.id);
      setTimeout(() => setBouncingId(null), 650);
      recordWrongAttempt(`cell_builder_${activeCell}_${currentPromptOrganelle.id}`, 'cell');
      setBuilderFeedback({
        type: 'error',
        message: droppedOrganelle.wrongKingdomMsg,
      });
      return;
    }

    if (droppedOrganelle.id === currentPromptOrganelle.id) {
      recordCellPlacement(activeCell, droppedOrganelle.id);
      setBuilderFeedback({
        type: 'ok',
        message: `Tepat! ${droppedOrganelle.name} (${droppedOrganelle.analogy}) berhasil dipasang.`,
      });
      return;
    }

    setBouncingId(droppedOrganelle.id);
    setTimeout(() => setBouncingId(null), 550);
    const tries = recordWrongAttempt(`cell_builder_${activeCell}_${currentPromptOrganelle.id}`, 'cell');
    setBuilderFeedback({
      type: 'error',
      message:
        tries >= 2 && labMode === 'mission'
          ? `Petunjuk: ${currentPromptOrganelle.builderHint}`
          : `Belum tepat — itu ${droppedOrganelle.name}. Coba baca lagi petunjuk fungsinya!`,
    });
  };

  const activeHighlightLayerKeys = useMemo(() => {
    if (!highlightedCompareRowId) return null;
    const ids =
      CELL_COMPARISON_ROWS.find((r) => r.id === highlightedCompareRowId)?.highlightOrganelleIds ?? [];
    const keys = new Set<string>();
    for (const id of ids) {
      const org = ORGANELLES.find((o) => o.id === id);
      if (org?.animalLayerKey) keys.add(org.animalLayerKey);
      if (org?.plantLayerKey) keys.add(org.plantLayerKey);
    }
    return keys;
  }, [highlightedCompareRowId]);

  const currentWrongCount = currentPromptOrganelle
    ? progress.wrongAttemptsByKey[`cell_builder_${activeCell}_${currentPromptOrganelle.id}`] ?? 0
    : 0;

  // Avoid glowing an entire multi-organelle layer when a tiny/shared organelle (e.g. ribosom) is selected
  const activeLayerKey = useMemo(() => {
    const id = hoverInfo?.id ?? selectedOrganelleId;
    if (!id || id === 'ribosom' || id === 'sitoplasma') return null;
    const org = ORGANELLES.find((o) => o.id === id);
    return activeCell === 'animal' ? org?.animalLayerKey ?? null : org?.plantLayerKey ?? null;
  }, [hoverInfo, selectedOrganelleId, activeCell]);

  // Targeted arrow-pointer indicator ONLY when an organelle is actively selected in Inspect mode
  const selectedInspectSpotlight = useMemo(() => {
    if (!POINTER_ENABLED || !selectedOrganelleId) return null;
    const org = ORGANELLES.find((o) => o.id === selectedOrganelleId);
    if (!org) return null;
    const spot = activeCell === 'animal' ? org.animalHotspot : org.plantHotspot;
    if (!spot) return null;
    const layerKey = activeCell === 'animal' ? org.animalLayerKey : org.plantLayerKey;
    const layerIdx = Math.max(0, layersToRender.findIndex((l) => l.key === layerKey));
    return { org, spot, layerIdx };
  }, [selectedOrganelleId, activeCell, layersToRender]);

  // Cell Builder shell illumination based on placed structural parts
  const hasBoundaryPlaced =
    activeCell === 'plant'
      ? placedIds.includes('dinding_sel') || placedIds.includes('membran_sel')
      : placedIds.includes('membran_sel');
  const hasCytoplasmPlaced = placedIds.includes('sitoplasma');
  const hasVacuolePlaced = activeCell === 'plant' && placedIds.includes('vakuola');
  const builderSpriteMap = activeCell === 'plant' ? PLANT_BUILDER_SPRITES : ANIMAL_BUILDER_SPRITES;

  return (
    <>
      {/* 1. HERO CENTERED STAGE ON FULLSCREEN INTERACTIVE CANVAS */}
      <InteractiveCanvas>
        {/* MODE 1: INSPECT 2.5D CUTAWAY (DIRECT PIXEL-HIT ON ARTWORK, ZERO DOTS) */}
        {cellSubMode === 'inspect' && (
          <div
            ref={inspectStageRef}
            onPointerMove={(e) => {
              const hit = hitTestCellAtEvent(e);
              if (hit) {
                setHoverInfo({
                  id: hit.id,
                  name: hit.name,
                  analogy: hit.analogy,
                  x: e.clientX,
                  y: e.clientY,
                });
              } else {
                setHoverInfo(null);
              }
            }}
            onPointerLeave={() => setHoverInfo(null)}
            onClick={(e) => {
              const hit = hitTestCellAtEvent(e);
              if (hit) {
                handleSelectOrganelle(hit);
              }
            }}
            className={`relative -mt-3 w-[min(calc(100vh-255px),74vw,600px)] h-[min(calc(100vh-255px),74vw,600px)] ${
              hoverInfo ? 'cursor-pointer' : ''
            }`}
            style={{ perspective: '1200px' }}
          >
            <div
              className="relative w-full h-full transition-transform duration-300 ease-out"
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateY(${tiltDeg}deg) rotateX(${Math.abs(tiltDeg) * 0.25}deg)`,
              }}
            >
              {layersToRender.map((layer, index) => {
                const isOuter = index === 0;
                const peelOpacity = isOuter
                  ? Math.max(0.18, 1 - (peelDepth / 100) * 0.82)
                  : Math.max(0.35, 1 - Math.max(0, peelDepth - index * 25) * 0.004);
                const zOffset = index * (peelDepth * 0.55);
                const isHighlighted = activeLayerKey === layer.key;

                return (
                  <img
                    key={layer.key}
                    src={getAsset(layer.key).url}
                    alt={layer.label}
                    draggable={false}
                    style={{
                      opacity: xrayMode && isOuter ? 0.28 : peelOpacity,
                      transform: `translateZ(${zOffset}px) translateY(${-index * (peelDepth * 0.16)}px)`,
                      filter: xrayMode
                        ? isOuter
                          ? 'hue-rotate(155deg) saturate(1.4) brightness(1.1) contrast(1.15)'
                          : isHighlighted
                          ? 'drop-shadow(0 0 18px rgba(6, 182, 212, 0.9)) brightness(1.1)'
                          : 'drop-shadow(0 0 12px rgba(6, 182, 212, 0.45))'
                        : isHighlighted
                        ? 'drop-shadow(0 0 16px rgba(16, 185, 129, 0.6)) brightness(1.06)'
                        : undefined,
                    }}
                    className="pointer-events-none absolute inset-0 w-full h-full object-contain transition-all duration-200"
                  />
                );
              })}

              {/* Crisp Scientific Arrow Leader Indicator ONLY when an organelle is selected (ZERO circles) */}
              {selectedInspectSpotlight && (() => {
                const { org, spot, layerIdx } = selectedInspectSpotlight;
                const peelOffsetPx = -layerIdx * (peelDepth * 0.16);
                const peelOffsetZ = layerIdx * (peelDepth * 0.55) + 12;
                const tx = spot.cx;
                const ty = spot.cy;
                const lx = Math.max(125, Math.min(875, tx < 500 ? tx - 105 : tx + 105));
                const ly = Math.max(85, Math.min(915, ty < 500 ? ty - 80 : ty + 80));
                const pillWidth = Math.max(136, org.name.length * 10.5 + 34);
                const pillHeight = 40;

                return (
                  <svg
                    viewBox="0 0 1000 1000"
                    style={{
                      transform: `translateZ(${peelOffsetZ}px) translateY(${peelOffsetPx}px)`,
                    }}
                    className="pointer-events-none absolute inset-0 w-full h-full z-30 transition-transform duration-200"
                  >
                    <defs>
                      <marker
                        id="bio-arrow-head"
                        viewBox="0 0 12 12"
                        refX="10"
                        refY="6"
                        markerWidth="8"
                        markerHeight="8"
                        orient="auto-start-reverse"
                      >
                        <path d="M 1 1 L 11 6 L 1 11 z" fill="#0F172A" stroke="#ffffff" strokeWidth="1.2" />
                      </marker>
                    </defs>

                    {/* White outer halo line for clean contrast over any illustration color */}
                    <line
                      x1={lx}
                      y1={ly}
                      x2={tx}
                      y2={ty}
                      stroke="#ffffff"
                      strokeOpacity={0.92}
                      strokeWidth={7}
                      strokeLinecap="round"
                    />
                    {/* Crisp dark leader arrow pointing directly to target tip */}
                    <line
                      x1={lx}
                      y1={ly}
                      x2={tx}
                      y2={ty}
                      stroke="#0F172A"
                      strokeWidth={3.5}
                      strokeLinecap="round"
                      markerEnd="url(#bio-arrow-head)"
                    />

                    {/* Sleek label pill anchored at tail */}
                    <rect
                      x={lx - pillWidth / 2}
                      y={ly - pillHeight / 2}
                      width={pillWidth}
                      height={pillHeight}
                      rx={20}
                      fill="#0F172A"
                      fillOpacity={0.92}
                      stroke="#ffffff"
                      strokeWidth={2.5}
                    />
                    <text
                      x={lx}
                      y={ly + 6}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="18"
                      fontWeight="700"
                      fontFamily="Google Sans, sans-serif"
                    >
                      {org.name}
                    </text>
                  </svg>
                );
              })()}
            </div>
          </div>
        )}

        {/* MODE 2: CELL BUILDER (1A) HERO DROP VESSEL */}
        {cellSubMode === 'builder' && (
          <div
            data-no-pan="true"
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverCell(true);
            }}
            onDragLeave={() => setDragOverCell(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverCell(false);
              const orgId = e.dataTransfer.getData('text/plain');
              const found = ORGANELLES.find((o) => o.id === orgId);
              if (found) handleAttemptBuildPlace(found);
            }}
            className={`relative -mt-3 w-[min(calc(100vh-255px),68vw,560px)] h-[min(calc(100vh-255px),68vw,560px)] rounded-full transition-all flex items-center justify-center ${
              dragOverCell ? 'ring-4 ring-dashed ring-emerald-500/70 bg-emerald-50/35 scale-[1.02]' : ''
            }`}
          >
            {/* Empty Shell Base: starts as ghost blueprint, illuminates as boundary & cytoplasm are placed */}
            <img
              src={
                getAsset(
                  activeCell === 'animal' ? 'cells/animal/empty-shell' : 'cells/plant/empty-shell'
                ).url
              }
              alt="Kerangka sel kosong"
              draggable={false}
              className="pointer-events-none absolute inset-0 w-full h-full object-contain transition-all duration-500"
              style={{
                opacity: builderComplete ? 0 : hasCytoplasmPlaced ? 1 : hasBoundaryPlaced ? 0.82 : 0.34,
                filter: hasBoundaryPlaced || hasCytoplasmPlaced
                  ? hasCytoplasmPlaced
                    ? 'drop-shadow(0 0 12px rgba(14, 165, 233, 0.28))'
                    : undefined
                  : 'grayscale(0.85)',
              }}
            />

            {/* Plant Central Vacuole full pixel-registered layer */}
            {!builderComplete && hasVacuolePlaced && (
              <motion.img
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                src={getAsset('cells/plant/layers/1-vacuole').url}
                alt="Vakuola Sentral Besar"
                draggable={false}
                className="pointer-events-none absolute inset-0 w-full h-full object-contain"
              />
            )}

            {/* Individual Organelle Sprites (Outer wrapper handles -translate-x/y-1/2 so Framer Motion scale never clobbers centering!) */}
            {!builderComplete &&
              placedIds.flatMap((id) => {
                const org = ORGANELLES.find((o) => o.id === id);
                if (!org) return [];
                const positions = builderSpriteMap[id];
                if (!positions) return [];
                return positions.map((pos, idx) => (
                  <div
                    key={`${id}-${idx}`}
                    style={{
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                      width: `${pos.size}%`,
                      height: `${pos.size}%`,
                    }}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                  >
                    <motion.img
                      initial={{ opacity: 0, scale: 0.35 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{
                        type: 'spring',
                        stiffness: 360,
                        damping: 22,
                        delay: idx * 0.06,
                      }}
                      src={getAsset(org.spriteKey).url}
                      alt={org.name}
                      draggable={false}
                      className="w-full h-full object-contain drop-shadow-md"
                    />
                  </div>
                ));
              })}

            {/* Full Seamless Master Cutaway once 100% assembled! */}
            {builderComplete && (
              <motion.img
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.45 }}
                src={
                  getAsset(activeCell === 'animal' ? 'cells/animal/master' : 'cells/plant/master')
                    .url
                }
                alt="Sel Lengkap"
                draggable={false}
                className="pointer-events-none absolute inset-0 w-full h-full object-contain"
              />
            )}
          </div>
        )}

        {/* MODE 3: SPLIT-VIEW CELL COMPARATOR (1B — LAYER GLOW HIGHLIGHTS, ZERO CIRCLES) */}
        {cellSubMode === 'compare' && (
          <div
            data-no-pan="true"
            className="w-[92vw] max-w-[1260px] flex flex-col items-center gap-4 pt-16 pb-20"
          >
            <div className="grid grid-cols-2 gap-4 sm:gap-8 w-full max-w-4xl">
              <div className="frosted-card-subtle rounded-3xl p-4 flex flex-col items-center">
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mb-2">
                  Sel Tumbuhan
                </span>
                <div className="relative w-[min(28vh,36vw,250px)] h-[min(28vh,36vw,250px)]">
                  {PLANT_LAYERS.map((layer) => {
                    const hasSelection = activeHighlightLayerKeys !== null;
                    const lit = !hasSelection || activeHighlightLayerKeys.has(layer.key);
                    return (
                      <img
                        key={layer.key}
                        src={getAsset(layer.key).url}
                        alt={layer.label}
                        draggable={false}
                        style={{
                          opacity: lit ? 1 : 0.32,
                          filter:
                            hasSelection && lit
                              ? 'drop-shadow(0 0 12px rgba(22, 163, 74, 0.7)) brightness(1.06)'
                              : undefined,
                        }}
                        className="pointer-events-none absolute inset-0 w-full h-full object-contain transition-all duration-200"
                      />
                    );
                  })}
                </div>
              </div>

              <div className="frosted-card-subtle rounded-3xl p-4 flex flex-col items-center">
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold mb-2">
                  Sel Hewan
                </span>
                <div className="relative w-[min(28vh,36vw,250px)] h-[min(28vh,36vw,250px)]">
                  {ANIMAL_LAYERS.map((layer) => {
                    const hasSelection = activeHighlightLayerKeys !== null;
                    const lit = !hasSelection || activeHighlightLayerKeys.has(layer.key);
                    return (
                      <img
                        key={layer.key}
                        src={getAsset(layer.key).url}
                        alt={layer.label}
                        draggable={false}
                        style={{
                          opacity: lit ? 1 : 0.32,
                          filter:
                            hasSelection && lit
                              ? 'drop-shadow(0 0 12px rgba(37, 99, 235, 0.7)) brightness(1.06)'
                              : undefined,
                        }}
                        className="pointer-events-none absolute inset-0 w-full h-full object-contain transition-all duration-200"
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="frosted-hud rounded-2xl p-4 w-full max-w-4xl space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                  Tabel Komparasi 5 Parameter Pembeda Sel Tumbuhan vs Sel Hewan
                </h3>
                <span className="text-[11px] text-slate-500">
                  Sorot baris untuk menyoroti struktur pembeda pada kedua sel
                </span>
              </div>

              <div className="space-y-1.5">
                {CELL_COMPARISON_ROWS.map((row) => {
                  const ans = progress.cellCompareAnswers[row.id] ?? {};
                  const plantOk = ans.plant === row.plantAnswer;
                  const animalOk = ans.animal === row.animalAnswer;
                  const activeRow = highlightedCompareRowId === row.id;

                  return (
                    <div
                      key={row.id}
                      onMouseEnter={() => setHighlightedCompareRowId(row.id)}
                      onMouseLeave={() => setHighlightedCompareRowId(null)}
                      onClick={() => setHighlightedCompareRowId(row.id)}
                      className={`rounded-xl border p-2 grid grid-cols-1 md:grid-cols-12 gap-2 items-center transition-colors ${
                        activeRow
                          ? 'bg-emerald-50/60 border-emerald-300'
                          : 'bg-white/90 border-slate-200'
                      }`}
                    >
                      <div className="md:col-span-3 text-xs font-bold text-slate-800">
                        {row.parameter}
                      </div>
                      <div className="md:col-span-4">
                        <select
                          aria-label={`${row.parameter} Sel Tumbuhan`}
                          value={ans.plant ?? ''}
                          onChange={(e) => setCellCompareAnswer(row.id, 'plant', e.target.value)}
                          className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium border focus:outline-none cursor-pointer ${
                            ans.plant
                              ? plantOk
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                : 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <option value="">-- Sel Tumbuhan --</option>
                          {row.plantOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-4">
                        <select
                          aria-label={`${row.parameter} Sel Hewan`}
                          value={ans.animal ?? ''}
                          onChange={(e) => setCellCompareAnswer(row.id, 'animal', e.target.value)}
                          className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium border focus:outline-none cursor-pointer ${
                            ans.animal
                              ? animalOk
                                ? 'bg-blue-50 border-blue-400 text-blue-900'
                                : 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <option value="">-- Sel Hewan --</option>
                          {row.animalOptions.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-1 flex justify-end">
                        {plantOk && animalOk ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <span className="text-[10px] font-mono-tech text-slate-400">2 pt</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </InteractiveCanvas>

      <HoverLabel
        visible={cellSubMode === 'inspect' && hoverInfo !== null}
        x={hoverInfo?.x ?? 0}
        y={hoverInfo?.y ?? 0}
        label={hoverInfo?.name ?? ''}
        sublabel={hoverInfo ? `${hoverInfo.analogy} • Klik untuk detail` : undefined}
      />

      {/* 2. FLOATING MODULE EDGE PANELS (RESPECTS HUD HIDE) */}
      {!hudHidden && (
        <div className="no-print fixed inset-0 pointer-events-none z-20">
          <div
            data-no-pan="true"
            className="pointer-events-auto fixed top-[104px] sm:top-[64px] left-1/2 -translate-x-1/2 frosted-hud rounded-full p-1 flex items-center gap-1"
          >
            <button
              type="button"
              onClick={() => {
                setCellSubMode('inspect');
                if (specimen === 'compare') setSpecimen('plant');
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                cellSubMode === 'inspect'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Inspeksi 2.5D</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCellSubMode('builder');
                if (specimen === 'compare') setSpecimen('plant');
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                cellSubMode === 'builder'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Cell Builder (1A)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCellSubMode('compare');
                setSpecimen('compare');
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                cellSubMode === 'compare'
                  ? 'bg-rose-600 text-white'
                  : 'text-slate-600 hover:bg-slate-900/5'
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>Komparasi (1B)</span>
            </button>
          </div>

          {cellSubMode === 'inspect' && (
            <>
              <div
                data-no-pan="true"
                className="pointer-events-auto hidden lg:flex fixed left-5 top-1/2 -translate-y-1/2 w-[240px] max-h-[60vh] frosted-hud paper-taped rounded-2xl p-3.5 pt-4 flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-hand text-[16px] font-bold text-slate-900 leading-none">
                    {activeCell === 'animal' ? 'Organel Sel Hewan' : 'Organel Sel Tumbuhan'}
                  </span>
                  <span className="text-[11px] font-mono-tech text-slate-500">
                    {visibleOrganelles.length}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-snug">
                  Klik langsung pada gambar organel di sel atau pilih dari daftar berikut.
                </p>
                <div className="flex flex-col gap-1 overflow-y-auto lab-scroll pr-1">
                  {visibleOrganelles.map((org) => {
                    const selected = selectedOrganelleId === org.id;
                    return (
                      <button
                        key={org.id}
                        type="button"
                        onClick={() => handleSelectOrganelle(org)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold flex items-center gap-2 border text-left transition-all cursor-pointer ${
                          selected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-white/90 text-slate-700 border-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: selected ? '#fff' : org.accentColor }}
                        />
                        <span className="truncate">{org.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                data-no-pan="true"
                className="pointer-events-auto fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 frosted-hud rounded-full px-3.5 py-1.5 flex flex-wrap items-center justify-center gap-3 max-w-[94vw]"
              >
                <button
                  type="button"
                  onClick={() => setXrayMode((v) => !v)}
                  className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                    xrayMode
                      ? 'bg-cyan-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Scan className="w-3.5 h-3.5" />
                  <span>Mode X-Ray</span>
                </button>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Layers className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Pisah Lapisan</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={peelDepth}
                    onChange={(e) => setPeelDepth(Number(e.target.value))}
                    className="w-20 accent-emerald-600 cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Rotate3d className="w-3.5 h-3.5 text-blue-600" />
                  <span className="hidden sm:inline">Sudut</span>
                  <input
                    type="range"
                    min={-18}
                    max={18}
                    value={tiltDeg}
                    onChange={(e) => setTiltDeg(Number(e.target.value))}
                    className="w-20 accent-blue-600 cursor-pointer"
                  />
                </label>
              </div>
            </>
          )}

          {cellSubMode === 'builder' && (
            <>
              <div
                data-no-pan="true"
                className="pointer-events-auto fixed left-4 sm:left-5 top-[146px] sm:top-[116px] lg:top-1/2 lg:-translate-y-1/2 w-[calc(100vw-32px)] sm:w-[300px] flex flex-col gap-2.5"
              >
                <div className="frosted-hud rounded-2xl p-3.5 border-l-4 border-l-emerald-600 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <span>
                      Cell Builder — {activeCell === 'animal' ? 'Sel Hewan' : 'Sel Tumbuhan'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-emerald-700">
                        {placedIds.length}/{builderTargetIds.length}
                      </span>
                      {placedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            resetCellBuilder(activeCell);
                            setBuilderFeedback(null);
                          }}
                          title="Ulangi Cell Builder"
                          className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-500 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  {currentPromptOrganelle ? (
                    <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                      "{currentPromptOrganelle.builderHint}"
                    </p>
                  ) : (
                    <p className="text-xs sm:text-sm font-bold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        Semua organel {activeCell === 'animal' ? 'Sel Hewan' : 'Sel Tumbuhan'} lengkap!
                      </span>
                    </p>
                  )}

                  {labMode === 'explore' && currentPromptOrganelle && (
                    <div className="text-[11px] text-emerald-700 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>Analogi: "{currentPromptOrganelle.analogy}"</span>
                    </div>
                  )}
                  {labMode === 'mission' && currentWrongCount >= 2 && currentPromptOrganelle && (
                    <div className="text-[11px] text-amber-700 font-semibold">
                      Bantuan Otomatis: Cari organel berjuluk "{currentPromptOrganelle.analogy}".
                    </div>
                  )}

                  {placedIds.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-900/6">
                      {placedIds.map((id) => {
                        const org = ORGANELLES.find((o) => o.id === id);
                        if (!org) return null;
                        return (
                          <span
                            key={id}
                            className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold"
                          >
                            ✓ {org.name}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <AnimatePresence mode="wait">
                  {builderFeedback && (
                    <motion.div
                      key={builderFeedback.message}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className={`frosted-hud px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-start gap-2 border ${
                        builderFeedback.type === 'ok'
                          ? 'bg-emerald-50/95 text-emerald-900 border-emerald-300'
                          : 'bg-rose-50/95 text-rose-900 border-rose-300'
                      }`}
                    >
                      {builderFeedback.type === 'ok' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                      )}
                      <span>{builderFeedback.message}</span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div
                data-no-pan="true"
                className="pointer-events-auto fixed left-4 right-4 bottom-4 lg:left-auto lg:right-5 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 lg:w-[300px] frosted-hud paper-taped rounded-2xl p-3 pt-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900">Baki Organel (Seret / Ketuk)</h3>
                  <span className="text-[10px] text-slate-500 hidden lg:inline">
                    Pilih yang sesuai
                  </span>
                </div>
                <div className="flex lg:grid lg:grid-cols-3 gap-2 overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto lg:max-h-[54vh] lab-scroll pb-1 lg:pr-1">
                  {ORGANELLES.map((org) => {
                    const alreadyPlaced = placedIds.includes(org.id);
                    const isBouncing = bouncingId === org.id;
                    const disabled = alreadyPlaced || !currentPromptOrganelle;
                    return (
                      <div
                        key={org.id}
                        draggable={!disabled}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', org.id);
                        }}
                        className="shrink-0 w-[86px] lg:w-auto"
                      >
                        <motion.div
                          role="button"
                          tabIndex={disabled ? -1 : 0}
                          aria-disabled={disabled}
                          animate={
                            isBouncing
                              ? { x: [0, -10, 10, -8, 8, 0], scale: [1, 1.06, 0.96, 1] }
                              : { x: 0, scale: 1 }
                          }
                          transition={{ duration: 0.45 }}
                          onClick={() => {
                            if (!disabled) handleAttemptBuildPlace(org);
                          }}
                          onKeyDown={(e) => {
                            if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              handleAttemptBuildPlace(org);
                            }
                          }}
                          className={`w-full p-1.5 lg:p-2 rounded-xl border text-center flex flex-col items-center gap-1 transition-all select-none ${
                            alreadyPlaced
                              ? 'bg-emerald-50/70 border-emerald-200 opacity-50 cursor-default'
                              : isBouncing
                              ? 'bg-rose-50 border-rose-400 cursor-pointer'
                              : 'bg-white/95 border-slate-200 hover:border-emerald-500 hover:shadow-sm cursor-grab active:cursor-grabbing'
                          }`}
                        >
                          <img
                            src={getAsset(org.spriteKey).url}
                            alt={org.name}
                            draggable={false}
                            className="w-10 h-10 object-contain pointer-events-none"
                          />
                          <span className="text-[10px] font-bold text-slate-800 leading-tight line-clamp-2 pointer-events-none">
                            {org.name}
                          </span>
                        </motion.div>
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
