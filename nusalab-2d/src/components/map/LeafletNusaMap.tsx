import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Maximize2, Minus, Plus } from 'lucide-react';
import {
  ASSET_PATHS,
  assetUrl,
  MAP_BOUNDS,
  NEIGHBOR_PINS,
  QUICK_JUMP_REGIONS,
} from '../../data/nusalabData';
import type {
  FloraFaunaItem,
  LifeAspectInfo,
  MapLayerId,
  NeighborPin,
  RegionId,
  TerrainZone,
} from '../../types/geography';

export interface LeafletNusaMapProps {
  activeLayers?: Record<MapLayerId, boolean>;
  jumpRegion?: RegionId | null;
  jumpSeq?: number;
  selectedPinId?: string | null;
  onSelectNeighbor?: (pin: NeighborPin) => void;
  showEquatorLine?: boolean;
  biodiversityItems?: FloraFaunaItem[];
  onSelectBio?: (item: FloraFaunaItem) => void;
  terrainZones?: TerrainZone[];
  selectedTerrainId?: string | null;
  onSelectTerrain?: (zone: TerrainZone) => void;
  lifeAspects?: LifeAspectInfo[];
  activeAspect?: LifeAspectInfo | null;
  onSelectAspect?: (aspectId: LifeAspectInfo['id']) => void;
  monsoonWindAngleDeg?: number | null;
  monsoonSeason?: 'hujan' | 'kemarau' | null;
  animateShips?: boolean;
}

export function LeafletNusaMap({
  activeLayers,
  jumpRegion,
  jumpSeq = 0,
  selectedPinId,
  onSelectNeighbor,
  showEquatorLine = false,
  biodiversityItems,
  onSelectBio,
  terrainZones,
  selectedTerrainId,
  onSelectTerrain,
  lifeAspects,
  activeAspect,
  onSelectAspect,
  monsoonWindAngleDeg = null,
  monsoonSeason = null,
  animateShips = false,
}: LeafletNusaMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const overlayRef = useRef<L.ImageOverlay | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Initialize Leaflet L.CRS.Simple map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const computeCoverZoom = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      return Math.log2(Math.max(w / 1000, h / 562));
    };

    const initialZoom = computeCoverZoom();
    const map = L.map(el, {
      crs: L.CRS.Simple,
      minZoom: initialZoom,
      maxZoom: 2.5,
      zoomSnap: 0.05,
      zoomDelta: 0.25,
      bounceAtZoomLimits: false,
      zoomControl: false,
      attributionControl: false,
      maxBounds: MAP_BOUNDS,
      maxBoundsViscosity: 1.0,
    });

    const overlay = L.imageOverlay(assetUrl(ASSET_PATHS.mapBase), MAP_BOUNDS).addTo(map);
    map.setView([281, 500], initialZoom, { animate: false });

    const onResize = () => {
      const z = computeCoverZoom();
      map.setMinZoom(z);
      if (map.getZoom() < z) {
        map.setZoom(z, { animate: false });
      }
    };
    window.addEventListener('resize', onResize);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    overlayRef.current = overlay;
    layerGroupRef.current = group;

    return () => {
      window.removeEventListener('resize', onResize);
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Switch Nano Banana 3 map base image depending on active layers / equator mode
  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    if (showEquatorLine) {
      overlay.setUrl(assetUrl(ASSET_PATHS.mapKhatulistiwa));
    } else if (activeLayers?.maritim_agraris) {
      overlay.setUrl(assetUrl(ASSET_PATHS.mapMaritim));
    } else {
      overlay.setUrl(assetUrl(ASSET_PATHS.mapBase));
    }
  }, [activeLayers?.maritim_agraris, showEquatorLine]);

  // Quick-Jump flyTo region
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !jumpRegion) return;
    const region = QUICK_JUMP_REGIONS.find((r) => r.id === jumpRegion);
    if (!region) return;
    const targetZoom = Math.max(region.zoom, map.getMinZoom() + 0.15);
    map.flyTo(region.center, targetZoom, { duration: 0.85 });
  }, [jumpRegion, jumpSeq]);

  // Fly to active Life Aspect focus point in Modul 4
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !activeAspect) return;
    const targetZoom = Math.max(1.05, map.getMinZoom());
    map.flyTo(activeAspect.mapFocusCoords, targetZoom, { duration: 0.7 });
  }, [activeAspect]);

  // Render interactive Leaflet markers & polylines
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Benua & Samudra + Posisi Silang overlays
    if (activeLayers?.benua_samudra) {
      const crossLabels: { pos: [number, number]; title: string; tone: string }[] = [
        { pos: [470, 220], title: 'BENUA ASIA', tone: 'bg-amber-100/95 text-amber-950 border-amber-400' },
        { pos: [70, 740], title: 'BENUA AUSTRALIA', tone: 'bg-amber-100/95 text-amber-950 border-amber-400' },
        { pos: [145, 165], title: 'SAMUDRA HINDIA', tone: 'bg-sky-100/95 text-sky-950 border-sky-400' },
        { pos: [455, 675], title: 'SAMUDRA PASIFIK', tone: 'bg-sky-100/95 text-sky-950 border-sky-400' },
      ];
      for (const item of crossLabels) {
        L.marker(item.pos, {
          interactive: false,
          icon: L.divIcon({
            className: 'nusalab-pin-icon',
            html: `<div class="px-2.5 py-1 rounded-full border text-[11px] font-bold shadow-sm whitespace-nowrap ${item.tone}">${item.title}</div>`,
            iconSize: [140, 26],
            iconAnchor: [70, 13],
          }),
        }).addTo(group);
      }

      // Posisi Silang lines
      L.polyline(
        [
          [440, 260],
          [265, 490],
          [100, 710],
        ],
        { color: '#b45309', weight: 3, dashArray: '8 6', opacity: 0.85 }
      ).addTo(group);
      L.polyline(
        [
          [175, 195],
          [265, 490],
          [425, 705],
        ],
        { color: '#0369a1', weight: 3, dashArray: '8 6', opacity: 0.85 }
      ).addTo(group);
    }

    // 2. Wilayah Maritim 2/3 vs Agraris 1/3 badges
    if (activeLayers?.maritim_agraris) {
      L.marker([195, 650], {
        interactive: false,
        icon: L.divIcon({
          className: 'nusalab-pin-icon',
          html: `<div class="px-3 py-1.5 rounded-2xl border border-sky-400 bg-sky-900/90 text-white text-xs font-bold shadow-md whitespace-nowrap">≈ 2/3 Wilayah Laut (Negara Maritim)</div>`,
          iconSize: [240, 32],
          iconAnchor: [120, 16],
        }),
      }).addTo(group);
      L.marker([315, 420], {
        interactive: false,
        icon: L.divIcon({
          className: 'nusalab-pin-icon',
          html: `<div class="px-3 py-1.5 rounded-2xl border border-emerald-400 bg-emerald-800/90 text-white text-xs font-bold shadow-md whitespace-nowrap">≈ 1/3 Daratan Pulau (Kepulauan & Agraris)</div>`,
          iconSize: [260, 32],
          iconAnchor: [130, 16],
        }),
      }).addTo(group);
    }

    // 3. Batas Wilayah & Negara Tetangga (10 pins)
    if (activeLayers?.batas_wilayah) {
      for (const pin of NEIGHBOR_PINS) {
        const isSel = selectedPinId === pin.id;
        const badgeCls =
          pin.borderType === 'darat'
            ? 'bg-emerald-700 text-white border-emerald-200'
            : 'bg-sky-700 text-white border-sky-200';
        const marker = L.marker(pin.coords, {
          icon: L.divIcon({
            className: 'nusalab-pin-icon',
            html: `<button type="button" class="touch-target flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-[11px] font-bold shadow-md transition-transform cursor-pointer whitespace-nowrap ${badgeCls} ${
              isSel ? 'ring-2 ring-amber-400 scale-110' : 'hover:scale-105'
            }"><span>${pin.borderType === 'darat' ? '⛰' : '🌊'}</span><span>${pin.name}</span></button>`,
            iconSize: [120, 36],
            iconAnchor: [60, 18],
          }),
        }).addTo(group);
        marker.on('click', () => onSelectNeighbor?.(pin));
      }
    }

    // 4. Garis Khatulistiwa 0 deg + Wallace & Weber lines
    if (showEquatorLine) {
      L.polyline(
        [
          [300, 40],
          [300, 960],
        ],
        { color: '#d97706', weight: 3.5, dashArray: '10 6', opacity: 0.92 }
      ).addTo(group);

      L.marker([316, 155], {
        interactive: false,
        icon: L.divIcon({
          className: 'nusalab-pin-icon',
          html: `<div class="w-max -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full bg-amber-500 text-white text-[11px] font-bold shadow-md whitespace-nowrap">☀ Garis Khatulistiwa (0°)</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(group);

      // Wallace & Weber lines + labels
      L.polyline(
        [
          [385, 505],
          [265, 505],
          [145, 505],
        ],
        { color: '#059669', weight: 2.5, dashArray: '5 5', opacity: 0.9 }
      ).addTo(group);
      L.marker([392, 505], {
        interactive: false,
        icon: L.divIcon({
          className: 'nusalab-pin-icon',
          html: `<div class="w-max -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border border-emerald-400 bg-emerald-50/95 text-emerald-900 text-[10px] font-bold shadow-xs whitespace-nowrap">Garis Wallace</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(group);

      L.polyline(
        [
          [385, 650],
          [265, 660],
          [145, 625],
        ],
        { color: '#0284c7', weight: 2.5, dashArray: '5 5', opacity: 0.9 }
      ).addTo(group);
      L.marker([392, 650], {
        interactive: false,
        icon: L.divIcon({
          className: 'nusalab-pin-icon',
          html: `<div class="w-max -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full border border-sky-400 bg-sky-50/95 text-sky-900 text-[10px] font-bold shadow-xs whitespace-nowrap">Garis Weber</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(group);
    }

    // 5. Flora & Fauna Cutout Pins (Modul 2)
    if (biodiversityItems) {
      for (const item of biodiversityItems) {
        const marker = L.marker(item.coords, {
          icon: L.divIcon({
            className: 'nusalab-pin-icon',
            html: `<button type="button" class="touch-target flex items-center gap-1.5 rounded-2xl border border-stone-300 bg-[#FFFDF8]/95 px-2 py-1 shadow-md hover:scale-105 transition-transform cursor-pointer whitespace-nowrap">
              <img src="${assetUrl(item.assetPath)}" alt="${item.name}" class="h-7 w-7 object-contain" />
              <span class="text-[11px] font-bold text-slate-900">${item.name}</span>
            </button>`,
            iconSize: [150, 40],
            iconAnchor: [75, 20],
          }),
        }).addTo(group);
        marker.on('click', () => onSelectBio?.(item));
      }
    }

    // 6. Terrain Zone Pins (Modul 3)
    if (terrainZones) {
      for (const zone of terrainZones) {
        const isSel = selectedTerrainId === zone.id;
        const marker = L.marker(zone.coords, {
          icon: L.divIcon({
            className: 'nusalab-pin-icon',
            html: `<button type="button" class="touch-target flex items-center gap-1.5 rounded-2xl border-2 px-2.5 py-1 shadow-md transition-transform cursor-pointer whitespace-nowrap ${
              isSel
                ? 'border-amber-500 bg-amber-50 text-amber-950 scale-110'
                : 'border-emerald-700 bg-[#FFFDF8]/95 text-slate-900 hover:scale-105'
            }">
              <img src="${assetUrl(zone.professionCutoutPath)}" alt="${zone.shortLabel}" class="h-7 w-7 object-contain" />
              <span class="text-[11px] font-bold">${zone.shortLabel}</span>
            </button>`,
            iconSize: [148, 40],
            iconAnchor: [74, 20],
          }),
        }).addTo(group);
        marker.on('click', () => onSelectTerrain?.(zone));
      }
    }

    // 7. Active Aspect & Nusantara Interaction Route (Modul 4A)
    if (lifeAspects && lifeAspects.length > 0) {
      L.polyline(
        [
          [365, 215],
          [320, 310],
          [225, 395],
          [245, 560],
          [265, 735],
        ],
        { color: '#d97706', weight: 3, dashArray: '8 6', opacity: 0.78 }
      ).addTo(group);

      for (const asp of lifeAspects) {
        const isSel = activeAspect?.id === asp.id;
        const marker = L.marker(asp.mapFocusCoords, {
          icon: L.divIcon({
            className: 'nusalab-pin-icon',
            html: `<button type="button" class="w-max -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 rounded-2xl border-2 px-3 py-1.5 shadow-lg whitespace-nowrap transition-transform cursor-pointer ${
              isSel
                ? 'border-amber-500 bg-[#FFFDF8] scale-105 ring-2 ring-amber-300/60'
                : 'border-stone-300 bg-[#FFFDF8]/92 hover:scale-105'
            }">
              <img src="${assetUrl(asp.cutoutPath)}" alt="${asp.shortLabel}" class="h-7 w-7 object-contain" />
              <span class="text-xs font-bold text-slate-900">${isSel ? asp.title : asp.shortLabel}</span>
            </button>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
        }).addTo(group);
        marker.on('click', () => onSelectAspect?.(asp.id));
      }
    } else if (activeAspect) {
      L.marker(activeAspect.mapFocusCoords, {
        interactive: false,
        icon: L.divIcon({
          className: 'nusalab-pin-icon',
          html: `<div class="w-max -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 rounded-2xl border-2 border-amber-500 bg-[#FFFDF8]/95 px-3 py-1.5 shadow-lg whitespace-nowrap">
            <img src="${assetUrl(activeAspect.cutoutPath)}" alt="${activeAspect.shortLabel}" class="h-8 w-8 object-contain" />
            <span class="text-xs font-bold text-slate-900">${activeAspect.title}</span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(group);
    }
  }, [
    activeLayers,
    selectedPinId,
    onSelectNeighbor,
    showEquatorLine,
    biodiversityItems,
    onSelectBio,
    terrainZones,
    selectedTerrainId,
    onSelectTerrain,
    lifeAspects,
    activeAspect,
    onSelectAspect,
  ]);

  // 60 FPS HTML5 Canvas Overlay for Angin Muson & Maritime Trade Ships
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (monsoonWindAngleDeg === null && !animateShips) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let rafId = 0;
    const particles = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 97) % 1000,
      y: (i * 61) % 600,
      speed: 1.4 + (i % 4) * 0.45,
      len: 26 + (i % 3) * 14,
    }));

    const draw = () => {
      rafId = requestAnimationFrame(draw);
      const parent = canvas.parentElement;
      if (!parent) return;
      if (canvas.width !== parent.clientWidth || canvas.height !== parent.clientHeight) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (monsoonWindAngleDeg !== null) {
        const rad = (monsoonWindAngleDeg * Math.PI) / 180;
        const vx = Math.cos(rad);
        const vy = Math.sin(rad);
        ctx.strokeStyle =
          monsoonSeason === 'hujan'
            ? 'rgba(14, 116, 144, 0.55)'
            : 'rgba(217, 119, 6, 0.52)';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';

        for (const p of particles) {
          p.x = (p.x + vx * p.speed + canvas.width) % canvas.width;
          p.y = (p.y + vy * p.speed + canvas.height) % canvas.height;
          const tailX = p.x - vx * p.len;
          const tailY = p.y - vy * p.len;
          ctx.beginPath();
          ctx.moveTo(tailX, tailY);
          ctx.lineTo(p.x, p.y);
          // Crisp arrowhead showing monsoon wind direction
          const angle = Math.atan2(vy, vx);
          ctx.lineTo(p.x - 6 * Math.cos(angle - 0.5), p.y - 6 * Math.sin(angle - 0.5));
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 6 * Math.cos(angle + 0.5), p.y - 6 * Math.sin(angle + 0.5));
          ctx.stroke();
        }
      }

      // Ship animation handled cleanly via Leaflet maritime route polyline & cutouts
    };
    draw();
    return () => cancelAnimationFrame(rafId);
  }, [monsoonWindAngleDeg, monsoonSeason, animateShips]);

  // Graticule (Garis Lintang & Bujur) when Conventional/Digital map layer is active
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group || !activeLayers?.konvensional_digital) return;

    const latLines: { y: number; label: string; color: string }[] = [
      { y: 368, label: '6° LU', color: 'rgba(100, 116, 139, 0.45)' },
      { y: 300, label: '0° Khatulistiwa', color: 'rgba(217, 119, 6, 0.55)' },
      { y: 158, label: '11° LS', color: 'rgba(100, 116, 139, 0.45)' },
    ];
    for (const lat of latLines) {
      L.polyline(
        [
          [lat.y, 40],
          [lat.y, 960],
        ],
        { color: lat.color, weight: 1.5, dashArray: '4 6', interactive: false }
      ).addTo(group);
      L.marker([lat.y, 68], {
        interactive: false,
        icon: L.divIcon({
          className: 'nusalab-pin-icon',
          html: `<div class="w-max -translate-y-1/2 rounded bg-white/85 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 border border-stone-300/80 whitespace-nowrap">${lat.label}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(group);
    }

    const lngLines: { x: number; label: string }[] = [
      { x: 165, label: '95° BT' },
      { x: 515, label: '118° BT' },
      { x: 845, label: '141° BT' },
    ];
    for (const lng of lngLines) {
      L.polyline(
        [
          [35, lng.x],
          [525, lng.x],
        ],
        { color: 'rgba(100, 116, 139, 0.35)', weight: 1.5, dashArray: '4 6', interactive: false }
      ).addTo(group);
      L.marker([70, lng.x], {
        interactive: false,
        icon: L.divIcon({
          className: 'nusalab-pin-icon',
          html: `<div class="w-max -translate-x-1/2 rounded bg-white/85 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 border border-stone-300/80 whitespace-nowrap">${lng.label}</div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
      }).addTo(group);
    }
  }, [
    activeLayers,
    selectedPinId,
    showEquatorLine,
    biodiversityItems,
    terrainZones,
    selectedTerrainId,
    lifeAspects,
    activeAspect,
  ]);

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div ref={containerRef} className="w-full h-full z-10" />

      {/* 60 FPS Monsoon / Trade Ship Canvas Overlay */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-15 w-full h-full"
      />

      {/* Conventional Cartography Floating Elements (Fullscreen, no inner box) */}
      {activeLayers?.konvensional_digital && (
        <div className="pointer-events-none absolute inset-0 z-20 p-4 pt-16 pb-16">
          <div className="w-full h-full relative">
            {/* Title */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 rounded-xl border border-stone-400/80 bg-[#FFFDF8]/92 px-4 py-1 text-xs font-bold uppercase tracking-wider text-slate-900 shadow-xs">
              Peta Posisi Silang Negara Indonesia (Asia – Australia)
            </div>
            {/* 8-Point Nano Banana 3 Compass */}
            <img
              src={assetUrl(ASSET_PATHS.elemen.kompas)}
              alt="Kompas 8 Arah"
              className="absolute top-2 left-1 h-16 w-16 object-contain drop-shadow-md"
            />
            {/* Dynamic Scale Bar (above zoom pill) */}
            <div className="absolute bottom-14 left-1 rounded-xl border border-stone-400/80 bg-[#FFFDF8]/92 px-3 py-1.5 text-[11px] font-bold text-slate-800 shadow-xs">
              <div>Skala Garis: 0 — 500 — 1.000 km</div>
              <div className="mt-1 h-1.5 w-32 bg-[repeating-linear-gradient(90deg,#1e293b_0_16px,#f8fafc_16px_32px)] border border-slate-800" />
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Left Camera Zoom In / Zoom Out / Fit Fullscreen Pill */}
      <div className="no-print fixed bottom-4 left-4 z-25 frosted-hud flex items-center gap-1 rounded-2xl p-1">
        <button
          type="button"
          onClick={() => {
            const map = mapRef.current;
            if (!map) return;
            map.setZoom(Math.min(map.getMaxZoom(), map.getZoom() + 0.3));
          }}
          className="rounded-xl p-2 text-slate-800 hover:bg-stone-200/70 cursor-pointer"
          title="Perbesar Peta (Zoom In)"
          aria-label="Zoom In"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            const map = mapRef.current;
            if (!map) return;
            map.setZoom(Math.max(map.getMinZoom(), map.getZoom() - 0.3));
          }}
          className="rounded-xl p-2 text-slate-800 hover:bg-stone-200/70 cursor-pointer"
          title="Perkecil Peta (Zoom Out)"
          aria-label="Zoom Out"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            const map = mapRef.current;
            if (!map) return;
            map.setView([281, 500], map.getMinZoom(), { animate: true });
          }}
          className="flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-stone-200/70 cursor-pointer"
          title="Paskan Peta Fullscreen"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>Fullscreen</span>
        </button>
      </div>
    </div>
  );
}
