import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Leaf,
  Pause,
  Play,
  Recycle,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import {
  ABIOTIC_CUTOUTS,
  ECOSYSTEM_PRESETS,
  assetUrl,
} from '../../data/ecosystemData';
import {
  DEFAULT_PRODUCER_ENERGY_KKAL,
  ENERGY_DISRUPTION_SCENARIOS,
  calculateTenPercentChain,
  simulateEnergyFlow,
} from '../../engine/energyFlowEngine';
import type {
  EcosystemId,
  EnergyDisruptionScenarioId,
  EnergyPyramidLevel,
  Organism,
} from '../../types/ecosystem';

export interface EnergyFlowModuleProps {
  ecosystemId: EcosystemId;
  hudHidden: boolean;
}

const SCENARIO_ORDER: EnergyDisruptionScenarioId[] = [
  'normal',
  'asap',
  'tanpa-pengurai',
  'tanpa-predator',
];

const LEVEL_COLORS: Record<
  number,
  {
    bg: string;
    border: string;
    badge: string;
    bar: string;
    accent: string;
  }
> = {
  1: {
    bg: 'bg-emerald-50/95',
    border: 'border-emerald-300',
    badge: 'bg-emerald-700 text-white',
    bar: 'bg-emerald-500',
    accent: 'text-emerald-800',
  },
  2: {
    bg: 'bg-sky-50/95',
    border: 'border-sky-300',
    badge: 'bg-sky-700 text-white',
    bar: 'bg-sky-500',
    accent: 'text-sky-800',
  },
  3: {
    bg: 'bg-amber-50/95',
    border: 'border-amber-300',
    badge: 'bg-amber-700 text-white',
    bar: 'bg-amber-500',
    accent: 'text-amber-800',
  },
  4: {
    bg: 'bg-rose-50/95',
    border: 'border-rose-300',
    badge: 'bg-rose-700 text-white',
    bar: 'bg-rose-500',
    accent: 'text-rose-800',
  },
};

function formatKkal(value: number): string {
  return value.toLocaleString('id-ID');
}

export function EnergyFlowModule({
  ecosystemId,
  hudHidden,
}: EnergyFlowModuleProps) {
  const preset = ECOSYSTEM_PRESETS[ecosystemId];

  const [scenarioId, setScenarioId] =
    useState<EnergyDisruptionScenarioId>('normal');
  const [baseProducerKkal, setBaseProducerKkal] = useState<number>(
    DEFAULT_PRODUCER_ENERGY_KKAL,
  );
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [modalTarget, setModalTarget] = useState<'sun' | 0 | 1 | 2 | 3 | 4 | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(true);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const simResult = useMemo(
    () =>
      simulateEnergyFlow(
        ecosystemId,
        preset.organisms,
        scenarioId,
        baseProducerKkal,
      ),
    [ecosystemId, preset.organisms, scenarioId, baseProducerKkal],
  );

  const tenPercentChain = useMemo(
    () => calculateTenPercentChain(baseProducerKkal),
    [baseProducerKkal],
  );

  const decomposerOrganisms = useMemo(
    () => preset.organisms.filter((o) => o.trophicLevel === 0),
    [preset.organisms],
  );

  const activeScenario = ENERGY_DISRUPTION_SCENARIOS[scenarioId];
  const activeLevelData: EnergyPyramidLevel =
    simResult.levels.find((l) => l.level === selectedLevel) ??
    simResult.levels[0];

  const dioramaPath = assetUrl(
    preset.assets.dioramas[simResult.conditionState],
  );

  // Reset broken image map when ecosystem changes
  useEffect(() => {
    setImgErrors({});
    setModalTarget(null);
  }, [ecosystemId]);

  useEffect(() => {
    if (modalTarget === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalTarget]);

  // HTML5 Canvas 2D animated golden energy particles flowing along the trophic chain
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    interface Particle {
      progress: number;
      laneOffset: number;
      speed: number;
      size: number;
      isHeat: boolean;
      heatStage: number;
    }

    const particles: Particle[] = Array.from({ length: 34 }, (_, i) => ({
      progress: (i / 34) % 1,
      laneOffset: ((i % 5) - 2) * 4.5,
      speed: 0.14 + (i % 4) * 0.02,
      size: i % 3 === 0 ? 4.2 : 3.0,
      isHeat: i % 3 === 1,
      heatStage: (i % 4) + 1,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const rect = canvas.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const flowSpeedFactor =
        scenarioId === 'normal'
          ? 1
          : scenarioId === 'asap'
            ? 0.42
            : scenarioId === 'tanpa-pengurai'
              ? 0.58
              : 0.65;

      const mainY = h * 0.5;
      const startX = w * 0.08;
      const endX = w * 0.92;

      // Subtle connecting energy rail
      ctx.save();
      ctx.strokeStyle =
        scenarioId === 'asap'
          ? 'rgba(148, 163, 184, 0.35)'
          : 'rgba(245, 158, 11, 0.28)';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(startX, mainY);
      ctx.lineTo(endX, mainY);
      ctx.stroke();
      ctx.restore();

      for (const p of particles) {
        if (isPlaying) {
          p.progress += dt * p.speed * flowSpeedFactor;
          if (p.progress > 1) p.progress -= 1;
        }

        if (p.isHeat) {
          // Heat particles rising gently from each trophic zone (90% loss)
          const stageX = w * (0.22 + (p.heatStage - 1) * 0.175);
          const localPhase = (p.progress * 2.2) % 1;
          const x = stageX + Math.sin(localPhase * Math.PI * 2) * 10 + p.laneOffset;
          const y = mainY - 26 - localPhase * (h * 0.32);
          const alpha = Math.max(0, 1 - localPhase) * 0.75;

          ctx.beginPath();
          ctx.fillStyle = `rgba(249, 115, 22, ${alpha.toFixed(2)})`;
          ctx.arc(x, y, p.size * 0.85, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 10% stored energy particles flowing left -> right
          const x = startX + (endX - startX) * p.progress;
          const waveY = Math.sin(p.progress * Math.PI * 6) * 5;
          const y = mainY + p.laneOffset + waveY;

          // Taper particle glow as energy decreases across trophic levels
          const energyScale = Math.max(0.45, 1.15 - p.progress * 0.65);
          const radius = p.size * energyScale;

          const grad = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.6);
          grad.addColorStop(
            0,
            scenarioId === 'asap'
              ? 'rgba(251, 191, 36, 0.7)'
              : 'rgba(250, 204, 21, 0.95)',
          );
          grad.addColorStop(1, 'rgba(245, 158, 11, 0)');

          ctx.beginPath();
          ctx.fillStyle = grad;
          ctx.arc(x, y, radius * 2.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.beginPath();
          ctx.fillStyle = '#fef08a';
          ctx.arc(x, y, radius * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isPlaying, scenarioId]);

  const markImgError = (key: string) => {
    setImgErrors((prev) => ({ ...prev, [key]: true }));
  };

  const handleSelectScenario = (id: EnergyDisruptionScenarioId) => {
    setScenarioId(id);
  };

  const handleSelectLevel = (lvl: EnergyPyramidLevel) => {
    setSelectedLevel(lvl.level);
    setModalTarget(lvl.level as 1 | 2 | 3 | 4);
  };

  const handleSelectSun = () => {
    setModalTarget('sun');
  };

  const handleSelectDecomposer = () => {
    setModalTarget(0);
  };

  return (
    <div className="paper-desk relative h-full w-full overflow-hidden select-none">
      {/* Main Fullscreen 2D Workspace */}
      <div
        className={`relative h-full w-full flex flex-col justify-between transition-all duration-300 pt-16 pb-20 px-4 md:px-6 ${
          drawerOpen && !hudHidden ? 'lg:pr-[356px]' : ''
        }`}
      >
        {/* Top Stage Header: Title + Diorama Condition Preview */}
        <div className="flex flex-wrap items-center justify-between gap-3 z-10">
          <div className="frosted-hud rounded-2xl px-4 py-2.5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 border border-amber-300/70">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base md:text-lg font-bold text-slate-900 leading-tight">
                  Lab Aliran Energi &amp; Aturan 10%
                </h2>
                <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                  {preset.shortName}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                Ketuk setiap tingkat trofik untuk melacak 90% energi aktivitas/panas dan 10% energi tersimpan.
              </p>
            </div>
          </div>

          {/* Mini Diorama Preview Card */}
          <div className="frosted-hud rounded-2xl p-2 flex items-center gap-3 max-w-sm">
            <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              {!imgErrors[`diorama-${simResult.conditionState}`] ? (
                <img
                  src={dioramaPath}
                  alt={`Kondisi ${preset.name}: ${activeScenario.shortLabel}`}
                  onError={() =>
                    markImgError(`diorama-${simResult.conditionState}`)
                  }
                  className="h-full w-full object-cover transition-opacity duration-500"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-slate-500">
                  {preset.shortName}
                </div>
              )}
              <span
                className={`absolute bottom-1 left-1 rounded px-1.5 py-0.5 text-[9px] font-bold shadow-xs ${
                  scenarioId === 'normal'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-rose-600 text-white'
                }`}
              >
                {activeScenario.shortLabel}
              </span>
            </div>
            <div className="pr-2 min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Keseimbangan Alam
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <div className="h-2.5 w-24 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      simResult.overallBalancePct >= 75
                        ? 'bg-emerald-500'
                        : simResult.overallBalancePct >= 45
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${simResult.overallBalancePct}%` }}
                  />
                </div>
                <span className="font-mono-tech text-xs font-bold text-slate-800">
                  {simResult.overallBalancePct}%
                </span>
              </div>
              <p className="text-[11px] text-slate-600 truncate mt-0.5">
                {activeScenario.title}
              </p>
            </div>
          </div>
        </div>

        {/* Center Interactive Energy Chain Stage */}
        <div className="relative flex-1 my-3 flex flex-col justify-center overflow-hidden rounded-3xl border border-slate-300/80 bg-[#fcfaf5]/90 shadow-inner px-3 md:px-5 py-4">
          {/* Animated Energy Particle Canvas */}
          <canvas
            ref={canvasRef}
            className="pointer-events-none absolute inset-0 h-full w-full z-0"
          />

          {/* Horizontal Energy Transfer Chain: Matahari -> Produsen -> Konsumen I -> II -> III */}
          <div className="relative z-10 flex items-stretch gap-1 md:gap-1.5">
            {/* Node 0: Matahari */}
            <div className="paper-torn-wrap relative flex flex-1 min-w-0">
              <span
                aria-hidden="true"
                className="paper-tape pointer-events-none !absolute -top-2 left-1/2 -translate-x-1/2 z-20 h-3.5 w-14 -rotate-2"
              />
              <button
                type="button"
                onClick={handleSelectSun}
                className={`touch-target paper-grid paper-torn-all flex-1 min-w-0 flex flex-col items-center justify-between border transition-all cursor-pointer ${
                  modalTarget === 'sun'
                    ? 'border-amber-600 ring-3 ring-amber-400/60 -translate-y-1 shadow-md'
                    : 'border-amber-300/80 hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-amber-800">
                  <Sun className="h-3.5 w-3.5 text-amber-600" />
                  <span>Sumber</span>
                </div>
                <div className="my-2 flex h-16 w-16 md:h-20 md:w-20 items-center justify-center">
                  {!imgErrors['matahari'] ? (
                    <img
                      src={assetUrl(ABIOTIC_CUTOUTS.matahari)}
                      alt="Matahari"
                      onError={() => markImgError('matahari')}
                      className={`h-full w-full object-contain sticker-diecut transition-all duration-500 ${
                        scenarioId === 'asap' ? 'opacity-45 grayscale-[40%]' : ''
                      }`}
                    />
                  ) : (
                    <Sun className="h-12 w-12 text-amber-500" />
                  )}
                </div>
                <div className="w-full text-center">
                  <div className="text-xs md:text-sm font-bold text-slate-900">
                    Matahari
                  </div>
                  <div className="mt-1 rounded-lg bg-amber-200/80 px-2 py-0.5 font-mono-tech text-[11px] font-bold text-amber-950">
                    {formatKkal(simResult.sunlightInputKkal)} kkal
                  </div>
                  <div className="mt-1 text-[10px] text-amber-800 leading-tight">
                    {scenarioId === 'asap'
                      ? 'Terhalang asap tebal!'
                      : 'Energi cahaya masuk'}
                  </div>
                </div>
              </button>
            </div>

            {/* Nodes 1..4: Trophic Levels with unclipped arrow connectors between cards */}
            {simResult.levels.map((lvl, idx) => {
              const style = LEVEL_COLORS[lvl.level] ?? LEVEL_COLORS[1];
              const isSelected = selectedLevel === lvl.level;
              const leadOrg: Organism | undefined = lvl.organisms[0];
              const isCollapsed = lvl.incomingEnergyKkal === 0 || lvl.healthPct <= 0;
              const isEven = idx % 2 === 0;

              return (
                <div key={lvl.level} className="contents">
                  {/* Dedicated unclipped arrow connector between cards */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:flex shrink-0 flex-col items-center justify-center gap-0.5 z-20 px-0.5"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white border-2 border-amber-400 shadow-sm text-amber-600">
                      <ArrowRight className="h-4 w-4 stroke-[2.5]" />
                    </div>
                    <span className="rounded bg-amber-100/95 border border-amber-300/80 px-1 py-0.2 text-[9px] font-bold text-amber-900">
                      {idx === 0 ? 'Cahaya' : '10%'}
                    </span>
                  </div>

                  <div className="paper-torn-wrap relative flex flex-1 min-w-0">
                    {!isEven && (
                      <span
                        aria-hidden="true"
                        className="paper-tape pointer-events-none !absolute -top-2 left-1/2 -translate-x-1/2 z-20 h-3.5 w-14 rotate-1"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => handleSelectLevel(lvl)}
                      className={`touch-target group relative flex-1 min-w-0 flex flex-col items-center justify-between text-left transition-all cursor-pointer ${
                        isEven
                          ? 'paper-ruled paper-torn-bottom px-3 pt-3'
                          : 'paper-grid paper-torn-all'
                      } ${
                        isSelected
                          ? 'ring-2 ring-slate-900/35 -translate-y-0.5'
                          : 'hover:-translate-y-0.5'
                      } ${isCollapsed ? 'opacity-65' : ''}`}
                    >
                      {/* Top Role Badge & Heat Loss Indicator */}
                      <div className="w-full flex items-center justify-between gap-1">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${style.badge}`}
                        >
                          {idx === 0 ? '100%' : '10%'}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-orange-100 px-1.5 py-0.5 text-[9px] font-bold text-orange-800">
                          <Flame className="h-2.5 w-2.5" />
                          -90%
                        </span>
                      </div>

                      {/* Organism RGBA Cutout */}
                      <div className="my-1.5 flex h-16 w-16 md:h-20 md:w-20 items-center justify-center relative">
                        {leadOrg && !imgErrors[leadOrg.id] ? (
                          <img
                            src={assetUrl(leadOrg.assetPath)}
                            alt={leadOrg.name}
                            onError={() => markImgError(leadOrg.id)}
                            className={`h-full w-full object-contain sticker-diecut transition-transform duration-300 group-hover:scale-105 ${
                              isCollapsed ? 'grayscale opacity-40' : ''
                            }`}
                          />
                        ) : (
                          <Leaf className="h-10 w-10 text-emerald-600" />
                        )}
                        {lvl.organisms.length > 1 && (
                          <span className="absolute -bottom-1 -right-1 rounded-full bg-white/95 border border-slate-300 px-1.5 py-0.5 text-[9px] font-bold text-slate-700 shadow-xs">
                            +{lvl.organisms.length - 1}
                          </span>
                        )}
                      </div>

                      {/* Energy Value & Health Bar */}
                      <div className="w-full text-center">
                        <div className="text-[11px] md:text-xs font-bold text-slate-900 truncate">
                          {lvl.roleLabel}
                        </div>
                        <div className="text-[10px] text-slate-600 truncate">
                          {leadOrg?.name ?? '-'}
                        </div>
                        <div className="mt-1.5 rounded-lg bg-white/90 border border-slate-200 px-2 py-0.5 font-mono-tech text-xs font-bold text-slate-900">
                          {formatKkal(lvl.incomingEnergyKkal)} kkal
                        </div>

                        {/* Mini 90% vs 10% Split Bar */}
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-orange-200 overflow-hidden flex">
                          <div
                            className={`h-full ${style.bar}`}
                            style={{ width: isCollapsed ? '0%' : '10%' }}
                            title="10% tersimpan"
                          />
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[9px] font-semibold text-slate-500">
                          <span>Simpan: {formatKkal(lvl.storedEnergyKkal)}</span>
                          <span>Sehat: {lvl.healthPct}%</span>
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bottom Decomposer Nutrient Cycle Strip */}
          <button
            type="button"
            onClick={handleSelectDecomposer}
            className={`touch-target relative z-10 mt-3 w-full rounded-2xl border-2 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-left transition-all cursor-pointer ${
              scenarioId === 'tanpa-pengurai'
                ? 'border-rose-300 bg-rose-50/90'
                : 'border-amber-900/20 bg-amber-50/80 hover:border-amber-700/40'
            } ${modalTarget === 0 ? 'ring-3 ring-amber-500/50 shadow-md -translate-y-0.5' : ''}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  scenarioId === 'tanpa-pengurai'
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-800 text-amber-50'
                }`}
              >
                <Recycle className="h-5 w-5" />
              </div>
              {decomposerOrganisms[0] && !imgErrors[decomposerOrganisms[0].id] && (
                <img
                  src={assetUrl(decomposerOrganisms[0].assetPath)}
                  alt={decomposerOrganisms[0].name}
                  onError={() => markImgError(decomposerOrganisms[0].id)}
                  className={`h-10 w-10 object-contain sticker-diecut shrink-0 ${
                    scenarioId === 'tanpa-pengurai' ? 'grayscale opacity-35' : ''
                  }`}
                />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <span>Siklus Pengurai / Dekomposer</span>
                  {scenarioId === 'tanpa-pengurai' && (
                    <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 text-[10px] text-white">
                      <AlertTriangle className="h-3 w-3" /> Macet
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-700 leading-snug">
                  {simResult.decomposerNote}
                </p>
              </div>
            </div>
            <div className="text-[11px] font-semibold text-amber-900 bg-white/80 border border-amber-200 rounded-xl px-3 py-1.5">
              Mengembalikan nutrisi tanah → Produsen
            </div>
          </button>
        </div>
      </div>

      {/* Right Collapsible Paper Drawer (Inspector) */}
      {!hudHidden && (
        <aside
          className={`no-print inspector-adaptive fixed top-16 right-3 z-20 transition-all duration-300 ${
            drawerOpen ? 'w-[330px]' : 'w-auto'
          }`}
        >
          {!drawerOpen ? (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka Panel Analisis Energi"
              className="frosted-hud touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Analisis Energi</span>
            </button>
          ) : (
            <div className="paper-torn-wrap">
              <div className="paper-ring-holes paper-torn-bottom paper-ruled flex max-h-[calc(100vh-148px)] flex-col overflow-hidden border border-slate-300/70">
              {/* Drawer Header */}
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Rincian Transfer Energi
                  </h3>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    title="Lipat Panel"
                    aria-label="Lipat Panel"
                    className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Drawer Scrollable Content */}
              <div className="lab-scroll overflow-y-auto px-4 py-3 space-y-3.5 text-xs">
                {/* Base Producer Energy Control */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                  <div className="flex items-center justify-between font-bold text-slate-800">
                    <span>Energi Awal Produsen</span>
                    <span className="font-mono-tech text-emerald-700">
                      {formatKkal(baseProducerKkal)} kkal
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-1.5">
                    {[5000, 10000, 20000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setBaseProducerKkal(val)}
                        className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          baseProducerKkal === val
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {formatKkal(val)}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 text-[11px] text-slate-600">
                    Deret Aturan 10%:{' '}
                    <span className="font-mono-tech font-bold text-slate-800">
                      {tenPercentChain.map(formatKkal).join(' → ')} kkal
                    </span>
                  </div>
                </div>

                {/* Selected Trophic Level Breakdown */}
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">
                      {activeLevelData.roleLabel}
                    </span>
                    <span className="rounded-full bg-white border border-amber-300 px-2 py-0.5 font-mono-tech text-[11px] font-bold text-amber-900">
                      Masuk: {formatKkal(activeLevelData.incomingEnergyKkal)} kkal
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    {activeLevelData.statusNote}
                  </p>

                  {/* 3-Part Energy Split */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between rounded-lg bg-white/90 px-2.5 py-1.5 border border-slate-200">
                      <span className="text-slate-700 font-medium">
                        1. Aktivitas Hidup (60%)
                      </span>
                      <span className="font-mono-tech font-bold text-sky-700">
                        {formatKkal(activeLevelData.activityEnergyKkal)} kkal
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-white/90 px-2.5 py-1.5 border border-slate-200">
                      <span className="text-slate-700 font-medium">
                        2. Panas Tubuh Lepas (30%)
                      </span>
                      <span className="font-mono-tech font-bold text-orange-600">
                        {formatKkal(activeLevelData.heatLossKkal)} kkal
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-emerald-100/80 px-2.5 py-1.5 border border-emerald-300">
                      <span className="text-emerald-950 font-bold">
                        3. Tersimpan &amp; Berpindah (10%)
                      </span>
                      <span className="font-mono-tech font-bold text-emerald-800">
                        {formatKkal(activeLevelData.storedEnergyKkal)} kkal
                      </span>
                    </div>
                  </div>
                </div>

                {/* Active Scenario Ecological Explanation Card */}
                <div className="paper-torn-wrap">
                  <div
                    className={`paper-grid paper-torn-all space-y-1.5 border ${
                      scenarioId === 'normal'
                        ? 'border-emerald-300/80'
                        : 'border-rose-300/80'
                    }`}
                  >
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <AlertTriangle
                        className={`h-4 w-4 ${
                          scenarioId === 'normal'
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      />
                      <span>{activeScenario.title}</span>
                    </div>
                    <p className="text-[11px] text-slate-700 leading-relaxed">
                      {activeScenario.description}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-900 leading-relaxed">
                      Dampak: {activeScenario.impactSummary}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            </div>
          )}
        </aside>
      )}

      {/* Bottom-Center Floating Dock: Scenario Selector + Particle Play/Pause */}
      {!hudHidden && (
        <div className="no-print fixed bottom-3 left-1/2 -translate-x-1/2 z-30 frosted-hud rounded-2xl p-1.5 flex items-center gap-1 max-w-[95vw] overflow-x-auto">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            title={isPlaying ? 'Jeda Aliran Energi' : 'Putar Aliran Energi'}
            aria-label={isPlaying ? 'Jeda Aliran Energi' : 'Putar Aliran Energi'}
            className="touch-target flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600 transition-colors cursor-pointer shrink-0"
          >
            {isPlaying ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {isPlaying ? 'Jeda' : 'Putar'}
            </span>
          </button>

          <div className="h-6 w-px bg-slate-300/70 mx-1 shrink-0" />

          {SCENARIO_ORDER.map((id) => {
            const sc = ENERGY_DISRUPTION_SCENARIOS[id];
            const active = scenarioId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectScenario(id)}
                className={`touch-target rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? id === 'normal'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-rose-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {sc.shortLabel}
              </button>
            );
          })}
        </div>
      )}
      {/* Paper-Style Highlight Detail Modal */}
      {modalTarget !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detail Aliran Energi"
          onClick={() => setModalTarget(null)}
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-stone-900/35 backdrop-blur-[2px] p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="paper-torn-wrap relative w-full max-w-xl"
          >
            <span
              aria-hidden="true"
              className="paper-tape pointer-events-none !absolute -top-2.5 left-1/2 -translate-x-1/2 z-30 h-4 w-20 -rotate-1"
            />
            <div className="paper-ring-holes paper-torn-bottom paper-ruled border border-slate-300/80 max-h-[84vh] flex flex-col overflow-hidden">
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-300/70 px-5 pb-3 pt-1">
                <div className="min-w-0">
                  <h3 className="text-base md:text-lg font-bold text-slate-900 truncate">
                    {modalTarget === 'sun'
                      ? 'Matahari — Sumber Energi Utama'
                      : modalTarget === 0
                        ? 'Siklus Pengurai / Dekomposer'
                        : (simResult.levels.find((l) => l.level === modalTarget)
                            ?.roleLabel ?? 'Tingkat Trofik')}
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    {preset.name} • Skenario: {activeScenario.shortLabel}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setModalTarget(null)}
                    aria-label="Tutup"
                    className="touch-target inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="lab-scroll overflow-y-auto px-5 py-4 space-y-4 text-xs">
                {modalTarget === 'sun' && (
                  <>
                    <div className="paper-grid rounded-2xl border border-amber-300 p-3.5 flex items-center gap-4">
                      {!imgErrors['matahari'] ? (
                        <img
                          src={assetUrl(ABIOTIC_CUTOUTS.matahari)}
                          alt="Matahari"
                          className="h-20 w-20 object-contain sticker-diecut shrink-0"
                        />
                      ) : (
                        <Sun className="h-14 w-14 text-amber-500 shrink-0" />
                      )}
                      <div className="space-y-1">
                        <div className="font-mono-tech text-sm font-bold text-amber-950">
                          Energi Cahaya Masuk: {formatKkal(simResult.sunlightInputKkal)} kkal
                        </div>
                        <p className="text-slate-700 leading-relaxed">
                          Matahari memancarkan energi cahaya yang ditangkap oleh tumbuhan hijau dan fitoplankton (Produsen) untuk melakukan fotosintesis dan membuat makanan.
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-200 bg-amber-50/85 p-3 space-y-1">
                      <div className="font-bold text-slate-900">
                        Dampak Skenario ({activeScenario.shortLabel}):
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        {scenarioId === 'asap'
                          ? 'Asap tebal menghalangi sebagian besar cahaya matahari! Energi yang masuk ke produsen turun drastis menjadi sekitar 30%, sehingga seluruh tingkat konsumen di atasnya ikut kekurangan energi.'
                          : 'Cahaya matahari bersinar optimal sehingga produsen dapat berfotosintesis dengan lancar dan memasok energi ke seluruh jaring-jaring makanan.'}
                      </p>
                    </div>
                  </>
                )}

                {modalTarget === 0 && (
                  <>
                    <div className="space-y-2">
                      <div className="font-bold text-slate-800">
                        Makhluk Hidup Pengurai di {preset.shortName}:
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {decomposerOrganisms.map((org) => (
                          <div
                            key={org.id}
                            className="paper-grid rounded-xl border border-amber-300/80 p-2.5 flex items-center gap-3"
                          >
                            {!imgErrors[org.id] && (
                              <img
                                src={assetUrl(org.assetPath)}
                                alt={org.name}
                                onError={() => markImgError(org.id)}
                                className="h-14 w-14 object-contain sticker-diecut shrink-0"
                              />
                            )}
                            <div className="min-w-0 space-y-0.5">
                              <div className="font-bold text-slate-900">
                                {org.name}
                              </div>
                              <div className="text-[10px] font-semibold text-amber-800">
                                {org.roleLabel}
                              </div>
                              <p className="text-[11px] text-slate-700 leading-snug">
                                {org.dietDescription}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-amber-200 bg-amber-50/85 p-3 space-y-1">
                      <div className="font-bold text-slate-900">
                        Dampak Skenario ({activeScenario.shortLabel}):
                      </div>
                      <p className="text-slate-700 leading-relaxed">
                        {simResult.decomposerNote}
                      </p>
                    </div>
                  </>
                )}

                {typeof modalTarget === 'number' && modalTarget >= 1 && (() => {
                  const lvl = simResult.levels.find(
                    (l) => l.level === modalTarget,
                  );
                  if (!lvl) return null;
                  return (
                    <>
                      {/* All Organisms in this Trophic Tier */}
                      <div className="space-y-2">
                        <div className="font-bold text-slate-800">
                          Semua Makhluk Hidup di Tingkat {lvl.roleLabel} ({lvl.organisms.length}):
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {lvl.organisms.map((org) => (
                            <div
                              key={org.id}
                              className="paper-grid rounded-xl border border-slate-300/80 p-2.5 flex items-start gap-2.5"
                            >
                              {!imgErrors[org.id] && (
                                <img
                                  src={assetUrl(org.assetPath)}
                                  alt={org.name}
                                  onError={() => markImgError(org.id)}
                                  className="h-14 w-14 object-contain sticker-diecut shrink-0"
                                />
                              )}
                              <div className="min-w-0 space-y-0.5">
                                <div className="font-bold text-slate-900">
                                  {org.name}
                                </div>
                                <div className="text-[10px] font-semibold text-emerald-800">
                                  {org.roleLabel}
                                </div>
                                <p className="text-[11px] text-slate-700 leading-snug">
                                  {org.dietDescription}
                                </p>
                                <p className="text-[10px] italic text-slate-500 leading-snug">
                                  {org.funFact}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Energy Breakdown Card */}
                      <div className="rounded-2xl border border-amber-300/80 bg-amber-50/75 p-3 space-y-2">
                        <div className="flex items-center justify-between font-bold text-slate-900">
                          <span>Rincian Penggunaan Energi</span>
                          <span className="font-mono-tech rounded-lg bg-white border border-amber-300 px-2 py-0.5 text-amber-950">
                            Masuk: {formatKkal(lvl.incomingEnergyKkal)} kkal
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div className="rounded-xl bg-white/95 border border-slate-200 p-2">
                            <div className="text-[10px] text-slate-500 font-semibold">
                              Aktivitas Hidup (60%)
                            </div>
                            <div className="font-mono-tech font-bold text-sky-700 text-sm">
                              {formatKkal(lvl.activityEnergyKkal)} kkal
                            </div>
                          </div>
                          <div className="rounded-xl bg-white/95 border border-slate-200 p-2">
                            <div className="text-[10px] text-slate-500 font-semibold">
                              Panas ke Udara (30%)
                            </div>
                            <div className="font-mono-tech font-bold text-orange-600 text-sm">
                              {formatKkal(lvl.heatLossKkal)} kkal
                            </div>
                          </div>
                          <div className="rounded-xl bg-emerald-100/90 border border-emerald-300 p-2">
                            <div className="text-[10px] text-emerald-900 font-bold">
                              Tersimpan (10%)
                            </div>
                            <div className="font-mono-tech font-bold text-emerald-800 text-sm">
                              {formatKkal(lvl.storedEnergyKkal)} kkal
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Current Scenario Impact Note */}
                      <div
                        className={`rounded-xl border p-3 space-y-1 ${
                          scenarioId === 'normal'
                            ? 'border-emerald-300 bg-emerald-50/80'
                            : 'border-rose-300 bg-rose-50/80'
                        }`}
                      >
                        <div className="font-bold text-slate-900">
                          Dampak Skenario ({activeScenario.shortLabel}) — Kesehatan: {lvl.healthPct}%
                        </div>
                        <p className="text-slate-700 leading-relaxed">
                          {lvl.statusNote}
                        </p>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
