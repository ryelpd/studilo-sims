import React, { useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Grid3X3,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Ruler,
  Shapes,
  Trash2,
} from 'lucide-react';
import {
  AnatomyElementKey,
  CompareOverlayMode,
  ModuleId,
  PiMode,
  RealWorldScenarioId,
  SPECIAL_ANGLES,
  computeAnatomyMetrics,
  computeBicycleScenario,
  computeGardenPathScenario,
  computePizzaCompareScenario,
  computeProportionMetrics,
  computeRollMetrics,
  computeSectorRearrangement,
  computeWiperClockScenario,
  formatIDR,
  formatNumID,
  formatPiMeasure,
} from '../../math/circleEngine';
import { CameraPreset, QualityTier, useSirkel } from '../../store/SirkelContext';

const MODULES: { id: ModuleId; label: string; short: string }[] = [
  { id: 'unsur', label: 'Unsur Lingkaran', short: 'Unsur' },
  { id: 'keliling_luas', label: 'Keliling & Luas', short: 'Keliling & Luas' },
  { id: 'proporsi', label: 'Sudut-Busur-Juring', short: 'Proporsi' },
  { id: 'masalah_nyata', label: 'Masalah Nyata', short: 'Aplikasi' },
];

const ELEMENTS_META: { key: AnatomyElementKey; label: string; color: string }[] = [
  { key: 'pusat', label: 'Titik Pusat (O)', color: '#0f172a' },
  { key: 'jari_jari', label: 'Jari-jari (r)', color: '#0284c7' },
  { key: 'diameter', label: 'Diameter (d)', color: '#ec4899' },
  { key: 'busur', label: 'Busur Minor/Mayor', color: '#10b981' },
  { key: 'tali_busur', label: 'Tali Busur', color: '#f59e0b' },
  { key: 'juring', label: 'Juring', color: '#38bdf8' },
  { key: 'tembereng', label: 'Tembereng', color: '#f97316' },
  { key: 'apotema', label: 'Apotema (90°)', color: '#0d9488' },
];

const SCENARIOS: { id: RealWorldScenarioId; label: string }[] = [
  { id: 'roda_sepeda', label: 'Roda Sepeda' },
  { id: 'taman_jalan', label: 'Taman & Jalan' },
  { id: 'pizza', label: 'Komparasi Pizza' },
  { id: 'wiper_jam', label: 'Wiper / Jam' },
];

function SliderRow({
  label,
  valueText,
  min,
  max,
  step = 1,
  value,
  onChange,
}: {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-mono-tech font-semibold text-slate-900">{valueText}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600"
      />
    </label>
  );
}

export const SirkelHud: React.FC = () => {
  const s = useSirkel();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [presetName, setPresetName] = useState('');

  const anatomy = useMemo(
    () =>
      computeAnatomyMetrics({
        centerX: s.centerOffset.x,
        centerY: s.centerOffset.y,
        radiusCm: s.anatomyRadiusCm,
        angleADeg: s.angleADeg,
        angleBDeg: s.angleBDeg,
        radiusArmDeg: s.radiusArmDeg,
        piMode: s.piMode,
      }),
    [s.centerOffset, s.anatomyRadiusCm, s.angleADeg, s.angleBDeg, s.radiusArmDeg, s.piMode],
  );

  const roll = useMemo(
    () => computeRollMetrics(s.rollDiameterCm, s.rollProgress, s.piMode),
    [s.rollDiameterCm, s.rollProgress, s.piMode],
  );

  const sectorData = useMemo(
    () => computeSectorRearrangement(s.sectorRadiusCm, s.sectorCount, s.arrangeProgress, s.piMode),
    [s.sectorRadiusCm, s.sectorCount, s.arrangeProgress, s.piMode],
  );

  const prop = useMemo(
    () =>
      computeProportionMetrics({
        radiusCm: s.propRadiusCm,
        theta1Deg: s.theta1Deg,
        theta2Deg: s.theta2Deg,
        compareTwoSectors: s.compareTwoSectors,
        piMode: s.piMode,
      }),
    [s.propRadiusCm, s.theta1Deg, s.theta2Deg, s.compareTwoSectors, s.piMode],
  );

  const bike = useMemo(
    () =>
      computeBicycleScenario({
        radiusCm: s.bikeRadiusCm,
        turns: s.bikeTurns,
        targetDistanceM: s.bikeTargetDistanceM,
        solveMode: s.bikeSolveMode,
        piMode: s.piMode,
      }),
    [s.bikeRadiusCm, s.bikeTurns, s.bikeTargetDistanceM, s.bikeSolveMode, s.piMode],
  );

  const garden = useMemo(
    () =>
      computeGardenPathScenario({
        innerRadiusM: s.gardenInnerRadiusM,
        pathWidthM: s.gardenPathWidthM,
        costPerM2: s.gardenCostPerM2,
        piMode: s.piMode,
      }),
    [s.gardenInnerRadiusM, s.gardenPathWidthM, s.gardenCostPerM2, s.piMode],
  );

  const pizza = useMemo(
    () =>
      computePizzaCompareScenario({
        diamACm: s.pizzaDiamACm,
        diamBCm: s.pizzaDiamBCm,
        slicesA: s.pizzaSlicesA,
        slicesB: s.pizzaSlicesB,
        priceA: s.pizzaPriceA,
        priceB: s.pizzaPriceB,
        piMode: s.piMode,
      }),
    [s.pizzaDiamACm, s.pizzaDiamBCm, s.pizzaSlicesA, s.pizzaSlicesB, s.pizzaPriceA, s.pizzaPriceB, s.piMode],
  );

  const wiper = useMemo(
    () =>
      computeWiperClockScenario({
        subMode: s.wiperSubMode,
        outerLengthCm: s.wiperOuterCm,
        unwipedArmCm: s.wiperInnerCm,
        sweepAngleDeg: s.wiperSweepDeg,
        piMode: s.piMode,
      }),
    [s.wiperSubMode, s.wiperOuterCm, s.wiperInnerCm, s.wiperSweepDeg, s.piMode],
  );

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial in embedded contexts
    }
  };

  if (!s.hudVisible) {
    return (
      <div className="no-print fixed top-4 right-4 z-30">
        <button
          type="button"
          onClick={() => s.setHudVisible(true)}
          className="frosted-hud flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-white"
          title="Tampilkan HUD"
        >
          <Eye className="h-4 w-4 text-sky-600" />
          <span>Tampilkan HUD</span>
        </button>
      </div>
    );
  }

  return (
    <>
      {/* ==================== UNIFIED RESPONSIVE TOP BAR (ZERO OVERLAP < 1920px) ==================== */}
      <header className="no-print pointer-events-none fixed top-3 right-3 left-3 z-30 flex flex-wrap items-start justify-between gap-2">
        {/* Left Cluster: Brand + 3D/2D + 4 Module Tabs (+ optional Sub-Lab pill cleanly stacked underneath) */}
        <div className="pointer-events-auto flex flex-col items-start gap-1.5">
          <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1">
            <div className="flex items-center gap-1.5 px-2 py-1">
              <Compass className="h-4 w-4 shrink-0 text-sky-600" />
              <span className="text-sm font-bold tracking-tight text-slate-900">Eksplorasi Unsur, Keliling & Luas Lingkaran</span>
            </div>

            <div className="h-4 w-px bg-slate-200" />

            {/* Prominent 3D | 2D Switcher */}
            <div className="flex items-center rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => s.setViewMode('3d')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                  s.viewMode === '3d' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                <span>3D</span>
              </button>
              <button
                type="button"
                onClick={() => s.setViewMode('2d')}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 transition ${
                  s.viewMode === '2d' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Shapes className="h-3.5 w-3.5" />
                <span>2D</span>
              </button>
            </div>

            <div className="h-4 w-px bg-slate-200" />

            {/* 4 Main Modules — compact labels on < 1536px so single-row fits comfortably on 1280-1440px */}
            <nav className="flex flex-wrap items-center gap-0.5">
              {MODULES.map((m, idx) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => s.setActiveModule(m.id)}
                  className={`whitespace-nowrap rounded-xl px-2 py-1.5 text-[11.5px] font-semibold transition 2xl:px-2.5 2xl:text-xs ${
                    s.activeModule === m.id
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-900/5 hover:text-slate-900'
                  }`}
                >
                  <span className="hidden 2xl:inline">{`${idx + 1}. ${m.label}`}</span>
                  <span className="2xl:hidden">{`${idx + 1}. ${m.short}`}</span>
                </button>
              ))}
            </nav>
          </div>

          {/* Sub-lab Pill cleanly beneath Left Pill when inside Modul 2 (never widens top row!) */}
          {s.activeModule === 'keliling_luas' && (
            <div className="frosted-hud flex items-center gap-1 rounded-xl p-1 text-[11.5px] font-semibold">
              <button
                type="button"
                onClick={() => s.setProofSub('keliling')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  s.proofSub === 'keliling' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                2A. Keliling (π)
              </button>
              <button
                type="button"
                onClick={() => s.setProofSub('luas')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  s.proofSub === 'luas' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                2B. Luas (Juring)
              </button>
            </div>
          )}
        </div>

        {/* Right Cluster: Tools, Grid, Pi Mode, Camera, Quality, Reset, Fullscreen, Hide */}
        <div className="pointer-events-auto ml-auto flex items-center">
          <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1 text-xs font-semibold text-slate-700">
            <button
              type="button"
              onClick={() => s.setShowTools(!s.showTools)}
              className={`flex items-center gap-1 rounded-xl px-2 py-1.5 transition ${
                s.showTools ? 'bg-amber-500 text-white shadow-sm' : 'hover:bg-slate-900/5'
              }`}
              title="Alat Ukur (Penggaris & Busur)"
            >
              <Ruler className="h-3.5 w-3.5" />
              <span className="hidden xl:inline text-[11.5px]">Alat Ukur</span>
            </button>

            <button
              type="button"
              onClick={() => s.setShowGrid(!s.showGrid)}
              className={`flex items-center gap-1 rounded-xl px-2 py-1.5 transition ${
                s.showGrid ? 'bg-slate-800 text-white' : 'hover:bg-slate-900/5'
              }`}
              title="Toggle Grid Koordinat"
            >
              <Grid3X3 className="h-3.5 w-3.5" />
            </button>

            <div className="mx-0.5 h-4 w-px bg-slate-200" />

            {/* Pi Mode Pill */}
            <div className="flex items-center rounded-xl bg-slate-100 p-0.5">
              {(
                [
                  { id: '22/7', label: '22/7' },
                  { id: '3.14', label: '3,14' },
                  { id: 'pi', label: 'π' },
                ] as { id: PiMode; label: string }[]
              ).map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => s.setPiMode(pm.id)}
                  className={`rounded-lg px-1.5 py-1 font-mono-tech text-[11px] font-bold transition xl:px-2 ${
                    s.piMode === pm.id ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>

            {s.viewMode === '3d' && (
              <>
                <div className="mx-0.5 hidden h-4 w-px bg-slate-200 lg:block" />
                {/* Camera presets */}
                <div className="hidden items-center rounded-xl bg-slate-100 p-0.5 lg:flex">
                  {(
                    [
                      { id: 'iso', label: 'Iso' },
                      { id: 'top', label: 'Atas' },
                      { id: 'front', label: 'Depan' },
                    ] as { id: CameraPreset; label: string }[]
                  ).map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => s.setCameraPreset(cam.id)}
                      className={`rounded-lg px-1.5 py-1 text-[11px] font-semibold transition xl:px-2 ${
                        s.cameraPreset === cam.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
                {/* 3D Quality selector */}
                <select
                  value={s.quality3D}
                  onChange={(e) => s.setQuality3D(e.target.value as QualityTier)}
                  className="rounded-xl bg-slate-100 px-1.5 py-1 text-[11px] font-semibold text-slate-700 outline-none xl:px-2"
                  title="Kualitas 3D"
                >
                  <option value="high">High PBR</option>
                  <option value="balanced">Balanced</option>
                  <option value="lite">Lite</option>
                </select>
              </>
            )}

            <button
              type="button"
              onClick={s.resetActiveModule}
              className="rounded-xl p-1.5 hover:bg-slate-900/5"
              title="Reset Modul Aktif"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded-xl p-1.5 hover:bg-slate-900/5"
              title="Layar Penuh"
            >
              {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => s.setHudVisible(false)}
              className="rounded-xl p-1.5 hover:bg-slate-900/5"
              title="Sembunyikan HUD"
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* ==================== RIGHT FLOATING INSPECTOR CARD ==================== */}
      <aside className="no-print inspector-adaptive frosted-hud fixed top-[112px] right-3 z-20 flex w-[296px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl xl:top-[64px] xl:right-4 xl:w-[324px]">
        <button
          type="button"
          onClick={() => s.setInspectorOpen(!s.inspectorOpen)}
          className="flex w-full items-center justify-between border-b border-slate-200/70 px-3.5 py-2.5 text-left"
        >
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-sky-600" />
            <span className="text-xs font-bold tracking-wide text-slate-800 uppercase">
              {s.activeModule === 'unsur'
                ? 'Inspektor 8 Unsur'
                : s.activeModule === 'keliling_luas'
                  ? s.proofSub === 'keliling'
                    ? 'Lab Rasio π & Keliling'
                    : 'Pembuktian Luas Juring'
                  : s.activeModule === 'proporsi'
                    ? 'Proporsi Sudut-Busur-Juring'
                    : 'Parameter Masalah Nyata'}
            </span>
          </div>
          {s.inspectorOpen ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
        </button>

        {s.inspectorOpen && (
          <div className="lab-scroll max-h-[calc(100vh-200px)] space-y-3.5 overflow-y-auto p-3.5 text-xs xl:max-h-[calc(100vh-158px)]">
            {/* ---------- MODUL 1 INSPECTOR ---------- */}
            {s.activeModule === 'unsur' && (
              <>
                <SliderRow
                  label="Jari-jari (r)"
                  valueText={`${formatNumID(s.anatomyRadiusCm, 1)} cm`}
                  min={4}
                  max={15}
                  step={0.5}
                  value={s.anatomyRadiusCm}
                  onChange={s.setAnatomyRadiusCm}
                />

                {anatomy.isChordDiameter && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
                    Tali busur AB melewati pusat O — otomatis menjadi Diameter (d = 2r)!
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Layer 8 Unsur Lingkaran</span>
                    <div className="flex gap-1.5 text-[11px]">
                      <button type="button" onClick={() => s.setAllElements(true)} className="font-semibold text-sky-600 hover:underline">
                        Semua
                      </button>
                      <button type="button" onClick={() => s.setAllElements(false)} className="font-semibold text-slate-500 hover:underline">
                        Bersih
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {ELEMENTS_META.map((el) => (
                      <label
                        key={el.key}
                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                          s.visibleElements[el.key]
                            ? 'border-sky-200 bg-sky-50/70 text-slate-900'
                            : 'border-slate-200 bg-white/60 text-slate-500'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={s.visibleElements[el.key]}
                          onChange={() => s.toggleElement(el.key)}
                          className="accent-sky-600"
                        />
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: el.color }} />
                        <span className="truncate">{el.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Quick Compare Mode */}
                <div className="space-y-1">
                  <span className="font-semibold text-slate-700">Mode Perbandingan Cepat</span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                    {(
                      [
                        { id: 'none', label: 'Normal' },
                        { id: 'juring_tembereng', label: 'Juring vs Temb.' },
                        { id: 'busur_talibusur', label: 'Busur vs Tali' },
                      ] as { id: CompareOverlayMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => s.setCompareOverlay(m.id)}
                        className={`rounded-lg px-1.5 py-1 transition ${
                          s.compareOverlay === m.id ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100/80 p-2.5 font-mono-tech text-[11px]">
                  <div>r = {formatNumID(anatomy.radiusCm, 1)} cm</div>
                  <div>d = {formatNumID(anatomy.diameterCm, 1)} cm</div>
                  <div>Tali Busur = {formatNumID(anatomy.chordCm, 1)} cm</div>
                  <div>Apotema = {formatNumID(anatomy.apothemCm, 1)} cm</div>
                  <div>Busur Minor = {formatNumID(anatomy.minorArcCm, 1)} cm</div>
                  <div>Juring = {formatNumID(anatomy.sectorAreaCm2, 1)} cm²</div>
                </div>
              </>
            )}

            {/* ---------- MODUL 2A INSPECTOR ---------- */}
            {s.activeModule === 'keliling_luas' && s.proofSub === 'keliling' && (
              <>
                <SliderRow
                  label="Diameter Lingkaran (d)"
                  valueText={`${s.rollDiameterCm} cm`}
                  min={5}
                  max={25}
                  step={1}
                  value={s.rollDiameterCm}
                  onChange={(v) => {
                    s.setRollDiameterCm(v);
                    s.setRollProgress(0);
                    s.setRollPlaying(false);
                  }}
                />
                <div className="flex flex-wrap gap-1.5">
                  {[7, 10, 14, 20].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        s.setRollDiameterCm(d);
                        s.setRollProgress(0);
                        s.setRollPlaying(false);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        s.rollDiameterCm === d ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      d = {d} cm
                    </button>
                  ))}
                </div>

                <SliderRow
                  label="Progres Gelinding"
                  valueText={`${Math.round(s.rollProgress * 100)}%`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.rollProgress}
                  onChange={(v) => {
                    s.setRollPlaying(false);
                    s.setRollProgress(v);
                  }}
                />

                <div className="space-y-1 rounded-xl bg-sky-50/80 p-2.5 text-[11.5px]">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Keliling (K = π·d):</span>
                    <span className="font-mono-tech font-bold text-sky-800">
                      {formatPiMeasure(roll.diameterCm, s.piMode, 'cm', 2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Rasio K / d:</span>
                    <span className="font-mono-tech font-bold text-amber-700">{formatNumID(roll.ratioKd, 5)}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700">Tabel Eksperimen Rasio π</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={s.recordCurrentRoll}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Plus className="h-3 w-3" /> Catat
                      </button>
                      {s.piRecords.length > 0 && (
                        <button
                          type="button"
                          onClick={s.clearPiRecords}
                          className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="Bersihkan Tabel"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left font-mono-tech text-[11px]">
                      <thead className="sticky top-0 bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-2 py-1">d (cm)</th>
                          <th className="px-2 py-1">K (cm)</th>
                          <th className="px-2 py-1">K / d</th>
                        </tr>
                      </thead>
                      <tbody>
                        {s.piRecords.map((rec) => (
                          <tr key={rec.id} className="border-t border-slate-100">
                            <td className="px-2 py-1 font-semibold">{rec.diameterCm}</td>
                            <td className="px-2 py-1">{formatNumID(rec.circumferenceCm, 2)}</td>
                            <td className="px-2 py-1 font-bold text-amber-700">{formatNumID(rec.ratioKd, 4)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {/* ---------- MODUL 2B INSPECTOR ---------- */}
            {s.activeModule === 'keliling_luas' && s.proofSub === 'luas' && (
              <>
                <SliderRow
                  label="Jari-jari Lingkaran (r)"
                  valueText={`${s.sectorRadiusCm} cm`}
                  min={5}
                  max={14}
                  step={1}
                  value={s.sectorRadiusCm}
                  onChange={s.setSectorRadiusCm}
                />

                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-600">Jumlah Potongan Juring (n)</span>
                    <span className="font-mono-tech font-bold text-slate-900">{s.sectorCount} juring</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {([4, 8, 16, 32, 64] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => s.setSectorCount(n)}
                        className={`rounded-lg py-1 font-mono-tech text-[11px] font-bold transition ${
                          s.sectorCount === n ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <SliderRow
                  label="Animasi Susun Ulang"
                  valueText={`${Math.round(s.arrangeProgress * 100)}%`}
                  min={0}
                  max={1}
                  step={0.01}
                  value={s.arrangeProgress}
                  onChange={(v) => {
                    s.setArrangePlaying(false);
                    s.setArrangeProgress(v);
                  }}
                />

                <div className="space-y-1.5 rounded-xl bg-slate-100/90 p-2.5 text-[11.5px]">
                  <div className="font-bold text-slate-800">Pembuktian Persegi Panjang:</div>
                  <div className="flex justify-between">
                    <span>Panjang (½ K = π·r):</span>
                    <span className="font-mono-tech font-bold text-sky-700">
                      {formatPiMeasure(s.sectorRadiusCm, s.piMode, 'cm', 2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Lebar (= r):</span>
                    <span className="font-mono-tech font-bold text-teal-700">{s.sectorRadiusCm} cm</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-1">
                    <span className="font-bold">Luas (L = p × l = π·r²):</span>
                    <span className="font-mono-tech font-bold text-amber-700">
                      {formatPiMeasure(s.sectorRadiusCm * s.sectorRadiusCm, s.piMode, 'cm²', 2)}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-500">
                    Deviasi kelengkungan tepi: {formatNumID(sectorData.curvinessErrorPct, 2)}% (makin kecil saat n makin besar!)
                  </div>
                </div>
              </>
            )}

            {/* ---------- MODUL 3 INSPECTOR ---------- */}
            {s.activeModule === 'proporsi' && (
              <>
                <SliderRow
                  label="Jari-jari (r)"
                  valueText={`${s.propRadiusCm} cm`}
                  min={5}
                  max={15}
                  step={1}
                  value={s.propRadiusCm}
                  onChange={s.setPropRadiusCm}
                />
                <SliderRow
                  label="Sudut Pusat θ₁"
                  valueText={`${s.theta1Deg}°`}
                  min={5}
                  max={355}
                  step={1}
                  value={s.theta1Deg}
                  onChange={s.setTheta1Deg}
                />

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-2 font-semibold text-slate-700">
                  <span>Mode Bandingkan 2 Juring (θ₁ vs θ₂)</span>
                  <input
                    type="checkbox"
                    checked={s.compareTwoSectors}
                    onChange={(e) => s.setCompareTwoSectors(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>

                {s.compareTwoSectors && (
                  <SliderRow
                    label="Sudut Pembanding θ₂"
                    valueText={`${s.theta2Deg}°`}
                    min={5}
                    max={355}
                    step={1}
                    value={s.theta2Deg}
                    onChange={s.setTheta2Deg}
                  />
                )}

                {/* 3 Synchronized Proportion Bars */}
                <div className="space-y-2 rounded-xl bg-slate-100/90 p-2.5">
                  <div className="text-[11px] font-bold text-slate-700">Kesetaraan Tiga Proporsi ({formatNumID(prop.ratio1Pct, 1)}%):</div>
                  {[
                    {
                      label: `θ₁ / 360° = ${prop.theta1Deg}° / 360°`,
                      color: 'bg-indigo-500',
                    },
                    {
                      label: `Busur / K = ${formatNumID(prop.arc1Cm, 1)} / ${formatNumID(prop.circumferenceCm, 1)} cm`,
                      color: 'bg-sky-500',
                    },
                    {
                      label: `Juring / L = ${formatNumID(prop.sectorArea1Cm2, 1)} / ${formatNumID(prop.totalAreaCm2, 1)} cm²`,
                      color: 'bg-emerald-500',
                    },
                  ].map((bar) => (
                    <div key={bar.label} className="space-y-0.5">
                      <div className="flex justify-between font-mono-tech text-[10.5px] font-semibold text-slate-700">
                        <span>{bar.label}</span>
                        <span>{formatNumID(prop.ratio1Pct, 1)}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                        <div className={`h-full ${bar.color} transition-all duration-150`} style={{ width: `${prop.ratio1Pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>

                {s.compareTwoSectors && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2 font-mono-tech text-[10.5px] font-semibold text-amber-900">
                    θ₁/θ₂ = {formatNumID(prop.angleRatio12, 2)} | Busur₁/Busur₂ = {formatNumID(prop.arcRatio12, 2)} | Juring₁/Juring₂ = {formatNumID(prop.areaRatio12, 2)}
                  </div>
                )}

                <div className="space-y-1 rounded-xl border border-slate-200 bg-white p-2.5 text-[10.5px] text-slate-600">
                  {prop.formulaSteps.map((st, idx) => (
                    <div key={idx}>{st}</div>
                  ))}
                </div>
              </>
            )}

            {/* ---------- MODUL 4 INSPECTOR ---------- */}
            {s.activeModule === 'masalah_nyata' && (
              <>
                {s.realWorldScenario === 'roda_sepeda' && (
                  <>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => s.setBikeSolveMode('from_turns')}
                        className={`rounded-lg py-1 ${s.bikeSolveMode === 'from_turns' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}
                      >
                        Hitung Jarak (S)
                      </button>
                      <button
                        type="button"
                        onClick={() => s.setBikeSolveMode('from_distance')}
                        className={`rounded-lg py-1 ${s.bikeSolveMode === 'from_distance' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}
                      >
                        Hitung Putaran (N)
                      </button>
                    </div>
                    <SliderRow
                      label="Jari-jari Roda (r)"
                      valueText={`${s.bikeRadiusCm} cm`}
                      min={14}
                      max={56}
                      step={1}
                      value={s.bikeRadiusCm}
                      onChange={s.setBikeRadiusCm}
                    />
                    {s.bikeSolveMode === 'from_turns' ? (
                      <SliderRow
                        label="Jumlah Putaran (N)"
                        valueText={`${s.bikeTurns} putaran`}
                        min={1}
                        max={200}
                        step={1}
                        value={s.bikeTurns}
                        onChange={s.setBikeTurns}
                      />
                    ) : (
                      <SliderRow
                        label="Jarak Lintasan (S)"
                        valueText={`${s.bikeTargetDistanceM} m`}
                        min={5}
                        max={500}
                        step={5}
                        value={s.bikeTargetDistanceM}
                        onChange={s.setBikeTargetDistanceM}
                      />
                    )}
                    <div className="space-y-1 rounded-xl bg-sky-50/80 p-2.5 text-[11px] text-slate-700">
                      {bike.formulaSteps.map((st, i) => (
                        <div key={i}>{st}</div>
                      ))}
                    </div>
                  </>
                )}

                {s.realWorldScenario === 'taman_jalan' && (
                  <>
                    <SliderRow
                      label="Jari-jari Taman Dalam (r₁)"
                      valueText={`${formatNumID(s.gardenInnerRadiusM, 1)} m`}
                      min={2}
                      max={20}
                      step={0.5}
                      value={s.gardenInnerRadiusM}
                      onChange={s.setGardenInnerRadiusM}
                    />
                    <SliderRow
                      label="Lebar Jalan Setapak (w)"
                      valueText={`${formatNumID(s.gardenPathWidthM, 1)} m`}
                      min={0.5}
                      max={8}
                      step={0.5}
                      value={s.gardenPathWidthM}
                      onChange={s.setGardenPathWidthM}
                    />
                    <SliderRow
                      label="Biaya Paving / m²"
                      valueText={formatIDR(s.gardenCostPerM2)}
                      min={50000}
                      max={300000}
                      step={10000}
                      value={s.gardenCostPerM2}
                      onChange={s.setGardenCostPerM2}
                    />
                    <div className="space-y-1 rounded-xl bg-emerald-50/80 p-2.5 text-[11px] text-slate-800">
                      {garden.formulaSteps.map((st, i) => (
                        <div key={i}>{st}</div>
                      ))}
                    </div>
                  </>
                )}

                {s.realWorldScenario === 'pizza' && (
                  <>
                    <SliderRow
                      label="Diameter Pizza A"
                      valueText={`${s.pizzaDiamACm} cm`}
                      min={14}
                      max={40}
                      step={2}
                      value={s.pizzaDiamACm}
                      onChange={s.setPizzaDiamACm}
                    />
                    <SliderRow
                      label="Diameter Pizza B"
                      valueText={`${s.pizzaDiamBCm} cm`}
                      min={20}
                      max={56}
                      step={2}
                      value={s.pizzaDiamBCm}
                      onChange={s.setPizzaDiamBCm}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <SliderRow
                        label="Potongan A"
                        valueText={`${s.pizzaSlicesA}`}
                        min={4}
                        max={12}
                        step={2}
                        value={s.pizzaSlicesA}
                        onChange={s.setPizzaSlicesA}
                      />
                      <SliderRow
                        label="Potongan B"
                        valueText={`${s.pizzaSlicesB}`}
                        min={4}
                        max={12}
                        step={2}
                        value={s.pizzaSlicesB}
                        onChange={s.setPizzaSlicesB}
                      />
                    </div>
                    <SliderRow
                      label="Harga Pizza A"
                      valueText={formatIDR(s.pizzaPriceA)}
                      min={30000}
                      max={150000}
                      step={5000}
                      value={s.pizzaPriceA}
                      onChange={s.setPizzaPriceA}
                    />
                    <SliderRow
                      label="Harga Pizza B"
                      valueText={formatIDR(s.pizzaPriceB)}
                      min={40000}
                      max={250000}
                      step={5000}
                      value={s.pizzaPriceB}
                      onChange={s.setPizzaPriceB}
                    />
                    <div className="space-y-1 rounded-xl bg-amber-50/80 p-2.5 text-[11px] text-slate-800">
                      {pizza.formulaSteps.map((st, i) => (
                        <div key={i}>{st}</div>
                      ))}
                      <div className="pt-1 font-bold text-amber-900">
                        Lebih hemat: {pizza.betterValue === 'sama' ? 'Seimbang' : `Pizza ${pizza.betterValue}`}
                      </div>
                    </div>
                  </>
                )}

                {s.realWorldScenario === 'wiper_jam' && (
                  <>
                    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => s.setWiperSubMode('wiper')}
                        className={`rounded-lg py-1 ${s.wiperSubMode === 'wiper' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}
                      >
                        Wiper Kaca Mobil
                      </button>
                      <button
                        type="button"
                        onClick={() => s.setWiperSubMode('clock')}
                        className={`rounded-lg py-1 ${s.wiperSubMode === 'clock' ? 'bg-white text-sky-700 shadow-xs' : 'text-slate-600'}`}
                      >
                        Jam Dinding
                      </button>
                    </div>
                    <SliderRow
                      label={s.wiperSubMode === 'wiper' ? 'Panjang Lengan Total (R)' : 'Panjang Jarum (r)'}
                      valueText={`${s.wiperOuterCm} cm`}
                      min={18}
                      max={64}
                      step={1}
                      value={s.wiperOuterCm}
                      onChange={s.setWiperOuterCm}
                    />
                    {s.wiperSubMode === 'wiper' && (
                      <SliderRow
                        label="Tangkai Tak Menyapu (r)"
                        valueText={`${s.wiperInnerCm} cm`}
                        min={0}
                        max={Math.max(4, s.wiperOuterCm - 6)}
                        step={1}
                        value={s.wiperInnerCm}
                        onChange={s.setWiperInnerCm}
                      />
                    )}
                    <SliderRow
                      label="Sudut Sapuan (θ)"
                      valueText={`${s.wiperSweepDeg}°`}
                      min={30}
                      max={s.wiperSubMode === 'clock' ? 330 : 170}
                      step={5}
                      value={s.wiperSweepDeg}
                      onChange={s.setWiperSweepDeg}
                    />
                    <div className="space-y-1 rounded-xl bg-sky-50/80 p-2.5 text-[11px] text-slate-800">
                      {wiper.formulaSteps.map((st, i) => (
                        <div key={i}>{st}</div>
                      ))}
                    </div>
                  </>
                )}

                {/* Preset save/load */}
                <div className="space-y-1.5 border-t border-slate-200 pt-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder="Nama preset soal..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        s.saveCurrentRwPreset(presetName);
                        setPresetName('');
                      }}
                      className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-900"
                    >
                      <BookmarkPlus className="h-3 w-3" /> Simpan
                    </button>
                  </div>
                  {s.rwPresets.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {s.rwPresets.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => s.loadRwPreset(p.id)}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-700 hover:bg-sky-100 hover:text-sky-800"
                        >
                          {p.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </aside>

      {/* ==================== BOTTOM-CENTER FLOATING DOCK ==================== */}
      <div className="no-print fixed bottom-3 left-1/2 z-30 w-max max-w-[calc(100vw-24px)] -translate-x-1/2">
        <div className="frosted-hud flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3 py-1.5 text-xs font-semibold">
          {s.activeModule === 'unsur' && (
            <span className="px-2 py-1 text-slate-600">
              Tips: Seret pin <strong className="text-slate-900">O</strong>, <strong className="text-red-600">A</strong>, <strong className="text-red-600">B</strong>, atau <strong className="text-sky-600">r</strong> langsung di kanvas!
            </span>
          )}

          {s.activeModule === 'keliling_luas' && s.proofSub === 'keliling' && (
            <>
              <button
                type="button"
                onClick={s.startFullRoll}
                className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-1.5 text-white shadow-sm hover:bg-amber-600"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Gelindingkan 1 Putaran Penuh</span>
              </button>
              <button
                type="button"
                onClick={s.recordCurrentRoll}
                className="rounded-xl bg-emerald-600 px-3 py-1.5 text-white hover:bg-emerald-700"
              >
                Catat ke Tabel
              </button>
            </>
          )}

          {s.activeModule === 'keliling_luas' && s.proofSub === 'luas' && (
            <>
              <button
                type="button"
                onClick={s.toggleArrangeAnim}
                className="flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-white shadow-sm hover:bg-sky-700"
              >
                {s.arrangePlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{s.arrangeProgress >= 0.99 ? 'Kembalikan ke Lingkaran' : 'Susun Ulang Juring'}</span>
              </button>
              {([4, 8, 16, 32, 64] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => s.setSectorCount(n)}
                  className={`rounded-xl px-2.5 py-1 font-mono-tech ${
                    s.sectorCount === n ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  n={n}
                </button>
              ))}
            </>
          )}

          {s.activeModule === 'proporsi' && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="px-1.5 text-[11px] text-slate-500">Sudut Istimewa:</span>
              {SPECIAL_ANGLES.map((ang) => (
                <button
                  key={ang}
                  type="button"
                  onClick={() => s.setTheta1Deg(ang)}
                  className={`rounded-xl px-2.5 py-1 font-mono-tech text-[11px] transition ${
                    s.theta1Deg === ang ? 'bg-sky-600 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {ang}°
                </button>
              ))}
            </div>
          )}

          {s.activeModule === 'masalah_nyata' && (
            <>
              {SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => s.setRealWorldScenario(sc.id)}
                  className={`rounded-xl px-3 py-1.5 transition ${
                    s.realWorldScenario === sc.id ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {sc.label}
                </button>
              ))}
              {(s.realWorldScenario === 'roda_sepeda' || s.realWorldScenario === 'wiper_jam') && (
                <button
                  type="button"
                  onClick={() => s.setRwPlaying(!s.rwPlaying)}
                  className="ml-1 flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1.5 text-white"
                >
                  {s.rwPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
};
