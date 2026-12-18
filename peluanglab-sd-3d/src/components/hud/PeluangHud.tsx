import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dices,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Hash,
  Maximize2,
  Printer,
  RotateCcw,
  Sparkles,
  Table2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  assetUrl,
  DICE_EVENT_PAIRS,
  DUEL_PRESETS,
  THEME_PACKS,
} from '../../data/peluangData';
import { classifyProbabilityScale } from '../../engine/probabilityEngine';
import { getTwoDiceSumDistribution } from '../../engine/raceEngine';
import { usePeluang } from '../../store/PeluangContext';
import type {
  CameraPreset,
  DataChartFormat,
  ModuleId,
  RaceMode,
  ThemePackId,
} from '../../types/probability';

const MODULE_TABS: { id: ModuleId; label: string; Icon: typeof Sparkles }[] = [
  { id: 'gacha', label: '1. Mesin Gacha', Icon: Sparkles },
  { id: 'wheel', label: '2. Roda Putar', Icon: Trophy },
  { id: 'race', label: '3. Balap Dadu', Icon: Dices },
  { id: 'designer', label: '4. Desain & Data', Icon: BarChart3 },
];

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'iso', label: 'Isometrik' },
  { id: 'front', label: 'Depan' },
  { id: 'top', label: 'Atas' },
];

const SCALE_LEVELS = [
  { id: 'tidak_mungkin', label: 'Tidak Mungkin', cls: 'bg-slate-200 text-slate-700' },
  { id: 'kurang_mungkin', label: 'Kurang Mungkin', cls: 'bg-sky-100 text-sky-900' },
  { id: 'sama_mungkin', label: 'Sama Mungkin', cls: 'bg-amber-100 text-amber-900' },
  { id: 'lebih_mungkin', label: 'Lebih Mungkin', cls: 'bg-emerald-100 text-emerald-900' },
  { id: 'pasti', label: 'Pasti', cls: 'bg-emerald-700 text-white' },
] as const;

interface PaperDropdownOption {
  value: string;
  label: string;
}

const PaperDropdown: React.FC<{
  value: string;
  options: PaperDropdownOption[];
  onChange: (value: string) => void;
  placement?: 'down' | 'up';
  buttonClassName?: string;
  menuClassName?: string;
  ariaLabel?: string;
}> = ({
  value,
  options,
  onChange,
  placement = 'down',
  buttonClassName = 'frosted-hud rounded-2xl px-3 py-2 text-xs font-bold text-slate-800',
  menuClassName = 'min-w-[190px]',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const active = options.find((o) => o.value === value) ?? options[0];

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className={`flex items-center justify-between gap-2 cursor-pointer whitespace-nowrap transition-colors ${buttonClassName}`}
      >
        <span className="truncate">{active?.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          className={`frosted-hud absolute left-0 z-50 rounded-2xl p-1.5 shadow-lg border border-slate-200/90 ${
            placement === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${menuClassName}`}
          role="listbox"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>{opt.label}</span>
                {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const PeluangHud: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    themePackId,
    setThemePackId,
    cameraPreset,
    setCameraPreset,
    qualityTier,
    setQualityTier,
    sfxEnabled,
    setSfxEnabled,
    showNumbers,
    setShowNumbers,
    hudHidden,
    setHudHidden,
    inspectorOpen,
    setInspectorOpen,
    gachaCounts,
    setGachaSlotCount,
    withReplacement,
    setWithReplacement,
    gachaFreqs,
    lastGachaIndex,
    pullGachaOnce,
    pullGachaBatch,
    wheelSubLab,
    setWheelSubLab,
    wheelSectorCount,
    setWheelSectorCount,
    wheelSectors,
    paintWheelSector,
    selectedBrushIdx,
    setSelectedBrushIdx,
    wheelFreqs,
    spinWheelOnce,
    spinWheelBatch,
    duelPresetId,
    setDuelPresetId,
    duelTargetA,
    duelOtherA,
    duelTargetB,
    duelOtherB,
    duelResult,
    runDuelBatch,
    raceMode,
    setRaceMode,
    raceEventPairId,
    setRaceEventPairId,
    customDiceFaces,
    setCustomDiceFace,
    raceTrackSteps,
    setRaceTrackSteps,
    raceProgressA,
    raceProgressB,
    twoDiceFreqs,
    lastRollValue,
    runRaceOnce,
    runRaceBatch,
    designerTool,
    setDesignerTool,
    designerDiceFreqs,
    rollDesignerDice,
    designerMission,
    setDesignerMission,
    dataChartFormat,
    setDataChartFormat,
    pictogramScale,
    setPictogramScale,
    sortDescending,
    setSortDescending,
    studentReflection,
    setStudentReflection,
    resetExperiments,
  } = usePeluang();

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [highlightedRowId, setHighlightedRowId] = useState<string | null>(null);

  const theme = THEME_PACKS[themePackId].items;
  const gachaTotal = gachaCounts.reduce((a, b) => a + b, 0);
  const twoDiceTheoretical = useMemo(() => getTwoDiceSumDistribution(), []);
  const activeDuelPreset = DUEL_PRESETS.find((d) => d.id === duelPresetId) ?? DUEL_PRESETS[0];

  // Unified data rows for Modul 4 & Diagram Modal (from active tool frequencies)
  const reportRows = useMemo(() => {
    const activeTool =
      activeModule === 'gacha'
        ? 'gacha'
        : activeModule === 'wheel'
          ? 'wheel'
          : activeModule === 'race' && raceMode === 'custom_dice'
            ? 'dice'
            : designerTool;
    const srcFreqs =
      activeTool === 'gacha'
        ? gachaFreqs
        : activeTool === 'dice'
          ? designerDiceFreqs
          : wheelFreqs;
    const rows = [0, 1, 2, 3].map((i) => ({
      id: theme[i].id,
      label: theme[i].label,
      color: theme[i].color,
      stickerPath: theme[i].stickerPath,
      freq: srcFreqs[i] ?? 0,
    }));
    if (sortDescending) {
      return [...rows].sort((a, b) => b.freq - a.freq);
    }
    return rows;
  }, [activeModule, raceMode, designerTool, gachaFreqs, wheelFreqs, designerDiceFreqs, theme, sortDescending]);

  const reportTotalTrials = useMemo(
    () => reportRows.reduce((sum, r) => sum + r.freq, 0),
    [reportRows],
  );

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleExportJson = () => {
    const payload = {
      module_id: 'MAT-SD6-PELUANG-DATA-2D',
      theme_pack: themePackId,
      with_replacement: withReplacement,
      data_view_config: {
        active_chart: dataChartFormat,
        sort_order: sortDescending ? 'descending' : 'default',
        pictogram_unit_scale: pictogramScale,
      },
      outcomes: reportRows.map((r) => ({ id: r.id, label: r.label, experimental_freq: r.freq })),
      student_reflection: studentReflection,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'laporan-karnaval-peluanglab.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1100;
    canvas.height = 680;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#2e5797';
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    ctx.fillStyle = '#1c3152';
    ctx.font = 'bold 32px sans-serif';
    ctx.fillText('Poster Laporan Karnaval Peluang — PeluangLab 3D', 60, 86);

    ctx.fillStyle = '#45433f';
    ctx.font = '18px sans-serif';
    const formatLabel =
      dataChartFormat === 'table'
        ? 'Tabel Frekuensi (Turus)'
        : dataChartFormat === 'pictogram'
          ? `Piktogram (1 ikon = ${pictogramScale} hasil)`
          : 'Diagram Batang';
    ctx.fillText(
      `Tema: ${THEME_PACKS[themePackId].label}  •  Wahana: ${designerTool.toUpperCase()}  •  ${formatLabel}  •  Total: ${reportTotalTrials}×`,
      60,
      124,
    );

    const maxF = Math.max(1, ...reportRows.map((r) => r.freq));
    reportRows.forEach((r, idx) => {
      const y = 175 + idx * 80;
      const pct = reportTotalTrials > 0 ? Math.round((r.freq / reportTotalTrials) * 100) : 0;
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(r.label, 60, y + 32);

      if (dataChartFormat === 'table') {
        const tally = `${'|||| '.repeat(Math.floor(r.freq / 5))}${'|'.repeat(r.freq % 5) || '—'}`;
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 20px monospace';
        ctx.fillText(tally.slice(0, 34), 260, y + 32);
      } else {
        const barW = Math.round((r.freq / maxF) * 580);
        ctx.fillStyle = r.color;
        ctx.fillRect(260, y + 8, Math.max(12, barW), 36);
      }

      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`${r.freq}× (${pct}%)`, 865, y + 32);
    });

    ctx.fillStyle = '#eef3fa';
    ctx.fillRect(60, 520, canvas.width - 120, 100);
    ctx.fillStyle = '#1c3152';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Temuan Pengamatan:', 84, 556);
    ctx.font = '17px sans-serif';
    ctx.fillText(studentReflection.slice(0, 92), 84, 590);

    const link = document.createElement('a');
    link.download = 'poster-karnaval-peluanglab.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <>
      {/* Top Floating HUD Row (prevents left/right overlap on smaller screens) */}
      <div className="no-print fixed top-3 inset-x-3 z-30 pointer-events-none flex flex-wrap items-start justify-between gap-2">
        {!hudHidden && (
          <nav className="pointer-events-auto flex flex-wrap items-center gap-1.5 max-w-full">
            <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5 max-w-full">
              <div className="flex items-center gap-2 px-2 py-1 pr-2.5 border-r border-slate-200">
                <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-rose-600 text-white shadow-xs shrink-0">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="leading-tight hidden sm:block">
                  <div className="font-hand text-[15px] font-bold leading-none text-slate-900">PeluangLab 3D</div>
                  <div className="text-[10px] font-medium text-slate-500">Karnaval Peluang SD</div>
                </div>
              </div>

              {MODULE_TABS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveModule(id)}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    activeModule === id
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <PaperDropdown
              value={themePackId}
              onChange={(v) => setThemePackId(v as ThemePackId)}
              options={Object.values(THEME_PACKS).map((t) => ({
                value: t.id,
                label: `Tema: ${t.label}`,
              }))}
              ariaLabel="Pilih Tema Stiker"
              buttonClassName="frosted-hud rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            />
          </nav>
        )}

        {/* Top-Right Utility Cluster */}
        <div className="pointer-events-auto ml-auto frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5 max-w-full">
          {!hudHidden && (
            <>
              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl bg-sky-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-sky-800 cursor-pointer whitespace-nowrap"
                title="Buka Diagram & Laporan Data"
              >
                <Table2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Diagram</span>
                <span className="hidden 2xl:inline">&amp; Laporan</span>
              </button>

              <button
                type="button"
                onClick={() => setSfxEnabled(!sfxEnabled)}
                className={`rounded-xl p-1.5 cursor-pointer ${
                  sfxEnabled ? 'text-sky-700 bg-sky-50' : 'text-slate-500 hover:bg-slate-100'
                }`}
                title={sfxEnabled ? 'Matikan Suara' : 'Nyalakan Suara'}
                aria-label="Toggle Suara"
              >
                {sfxEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setShowNumbers(!showNumbers)}
                className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                  showNumbers ? 'bg-sky-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
                title="Tampilkan/Sembunyikan Angka Peluang"
              >
                <Hash className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{showNumbers ? 'Angka' : 'Intuisi'}</span>
              </button>

              <div className="hidden xl:flex items-center gap-0.5 border-l border-slate-200 pl-1">
                {CAMERA_PRESETS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => setCameraPreset(cam.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                      cameraPreset === cam.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setQualityTier(qualityTier === 'high' ? 'balanced' : 'high')}
                className="hidden sm:inline-flex rounded-xl px-2 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {qualityTier === 'high' ? 'High' : 'Balanced'}
              </button>

              <button
                type="button"
                onClick={resetExperiments}
                className="rounded-xl p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Reset Percobaan"
              >
                <RotateCcw className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="rounded-xl p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Layar Penuh"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setHudHidden(!hudHidden)}
            className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
              hudHidden ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {hudHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>Fokus</span>
          </button>
        </div>
      </div>

      {/* Right Floating Inspector Card (Notebook Sheet) */}
      {!hudHidden && (
        <aside className="no-print fixed top-28 xl:top-16 right-3 z-25 flex items-start gap-1.5">
          {inspectorOpen && <span className="paper-tape" aria-hidden="true" />}
          {!inspectorOpen ? (
            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="frosted-hud flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Skala &amp; Data</span>
            </button>
          ) : (
            <div className="notebook-sheet w-80 sm:w-[340px] px-4 pb-4 max-h-[calc(100vh-145px)] overflow-y-auto">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                    {activeModule === 'gacha' && 'Modul 1 • Mesin Gacha PBR'}
                    {activeModule === 'wheel' &&
                      (wheelSubLab === 'spinner' ? 'Modul 2A • Roda Karnaval' : 'Modul 2B • Bandingkan Dua Stan')}
                    {activeModule === 'race' && 'Modul 3 • Arena Balap Peluang'}
                    {activeModule === 'designer' && 'Modul 4 • Desainer & Laporan'}
                  </div>
                  <h2 className="font-hand text-[19px] font-bold text-slate-800 leading-tight">
                    {activeModule === 'gacha' && 'Skala Peluang 5 Tingkat'}
                    {activeModule === 'wheel' &&
                      (wheelSubLab === 'spinner' ? 'Peluang Juring Roda' : 'Bandingkan Peluang Stan')}
                    {activeModule === 'race' && 'Hasil Balap & Frekuensi'}
                    {activeModule === 'designer' && 'Penyajian Data 3 Format'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectorOpen(false)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
                  aria-label="Kecilkan panel"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {/* MODULE 1 INSPECTOR: 5-Level Probability Meter + Mini Frequency */}
              {activeModule === 'gacha' && (
                <div className="mt-2.5 space-y-2.5">
                  {lastGachaIndex !== null && (
                    <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50/90 p-2">
                      <img
                        src={assetUrl(theme[lastGachaIndex].stickerPath)}
                        alt={theme[lastGachaIndex].label}
                        className="h-9 w-9 object-contain"
                      />
                      <div className="text-xs font-bold text-slate-900">
                        Kapsul Keluar: {theme[lastGachaIndex].label}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {[0, 1, 2, 3].map((idx) => {
                      const item = theme[idx];
                      const count = gachaCounts[idx];
                      const res = classifyProbabilityScale(count, gachaTotal);
                      const scaleBadge = SCALE_LEVELS.find((s) => s.id === res.scale)!;
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-slate-200 bg-white p-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <img
                                src={assetUrl(item.stickerPath)}
                                alt={item.label}
                                className="h-6 w-6 object-contain"
                              />
                              <span className="font-bold text-slate-900">{item.label}</span>
                            </div>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${scaleBadge.cls}`}
                            >
                              {res.label}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-600">
                            <span>
                              Isi: <strong>{count}</strong>/{gachaTotal}{' '}
                              {showNumbers && gachaTotal > 0
                                ? `(${Math.round((count / gachaTotal) * 100)}%)`
                                : ''}
                            </span>
                            <span>Keluar: {gachaFreqs[idx]}×</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* MODULE 2 INSPECTOR: Wheel Paint or Duel Comparator */}
              {activeModule === 'wheel' && (
                <div className="mt-2.5 space-y-2.5">
                  {wheelSubLab === 'spinner' ? (
                    <>
                      <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                        <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                          1. Pilih Kuas Warna &amp; Ketuk Juring ({wheelSectorCount} juring):
                        </div>
                        <div className="grid grid-cols-4 gap-1 mb-2">
                          {[0, 1, 2, 3].map((idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setSelectedBrushIdx(idx)}
                              className={`flex items-center justify-center gap-1 rounded-lg border p-1 cursor-pointer ${
                                selectedBrushIdx === idx
                                  ? 'border-slate-900 ring-2 ring-slate-900/20 bg-slate-50'
                                  : 'border-slate-200'
                              }`}
                            >
                              <img
                                src={assetUrl(theme[idx].stickerPath)}
                                alt={theme[idx].label}
                                className="h-5 w-5 object-contain"
                              />
                            </button>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {wheelSectors.map((cIdx, sIdx) => (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() => paintWheelSector(sIdx, selectedBrushIdx)}
                              className="h-6 w-6 rounded-md border border-white shadow-xs text-[10px] font-bold text-white cursor-pointer"
                              style={{ backgroundColor: theme[cIdx]?.color }}
                              title={`Warnai Juring ${sIdx + 1}`}
                            >
                              {sIdx + 1}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        {[0, 1, 2, 3].map((idx) => {
                          const cnt = wheelSectors.filter((s) => s === idx).length;
                          return (
                            <div
                              key={idx}
                              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="flex items-center gap-1.5 font-bold">
                                <span
                                  className="h-3 w-3 rounded-full"
                                  style={{ backgroundColor: theme[idx].color }}
                                />
                                <span>{theme[idx].label}</span>
                              </div>
                              <span>
                                {showNumbers ? `${cnt}/${wheelSectors.length} • ` : ''}
                                {wheelFreqs[idx]}×
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  ) : (
                    /* 2B. Bandingkan Dua Stan */
                    <div className="space-y-2.5 text-xs">
                      <PaperDropdown
                        value={duelPresetId}
                        onChange={setDuelPresetId}
                        options={DUEL_PRESETS.map((p) => ({ value: p.id, label: p.title }))}
                        ariaLabel="Pilih Skenario Perbandingan Stan"
                        buttonClassName="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-50"
                        menuClassName="w-full min-w-[240px]"
                      />

                      <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-2.5 text-[11px] text-slate-800">
                        <div className="font-bold text-amber-950">{activeDuelPreset.subtitle}</div>
                        <p className="mt-1">{activeDuelPreset.lesson}</p>
                      </div>

                      {/* Pita Proporsi */}
                      <div className="rounded-xl border border-slate-200 p-2.5 paper-grid">
                        <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                          Pita Proporsi Target Emas
                        </div>
                        <div className="space-y-1.5 text-[11px]">
                          <div>
                            <div className="flex justify-between font-semibold">
                              <span>Stan A ({duelTargetA}/{duelTargetA + duelOtherA})</span>
                              <span>Emas: {duelResult.winsA}×</span>
                            </div>
                            <div className="mt-0.5 h-3 w-full rounded bg-slate-200 overflow-hidden">
                              <div
                                className="h-full bg-amber-500"
                                style={{
                                  width: `${Math.round((duelTargetA / (duelTargetA + duelOtherA)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex justify-between font-semibold">
                              <span>Stan B ({duelTargetB}/{duelTargetB + duelOtherB})</span>
                              <span>Emas: {duelResult.winsB}×</span>
                            </div>
                            <div className="mt-0.5 h-3 w-full rounded bg-slate-200 overflow-hidden">
                              <div
                                className="h-full bg-amber-500"
                                style={{
                                  width: `${Math.round((duelTargetB / (duelTargetB + duelOtherB)) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MODULE 3 INSPECTOR: Race & 2-Dice Combination Table */}
              {activeModule === 'race' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-sky-200 bg-sky-50/90 p-2.5 font-bold text-sky-950">
                    Hasil Terakhir: {lastRollValue}
                  </div>

                  {raceMode === 'two_dice' ? (
                    <div className="rounded-xl border border-slate-200 p-2.5 paper-grid">
                      <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                        Kombinasi &amp; Frekuensi 2 Dadu (2–12)
                      </div>
                      <div className="space-y-1 text-[10px]">
                        {twoDiceTheoretical.map((row, idx) => (
                          <div key={row.sum} className="flex items-center gap-1.5">
                            <span
                              className={`w-5 font-bold ${
                                row.sum === 7 ? 'text-amber-700' : 'text-slate-700'
                              }`}
                            >
                              {row.sum}
                            </span>
                            <div className="flex-1 h-2.5 rounded bg-slate-200 overflow-hidden">
                              <div
                                className={`h-full ${row.sum === 7 ? 'bg-amber-500' : 'bg-sky-600'}`}
                                style={{
                                  width: `${Math.min(100, twoDiceFreqs[idx] * 6)}%`,
                                }}
                              />
                            </div>
                            <span className="w-12 text-right font-semibold">
                              {twoDiceFreqs[idx]}× ({row.ways}/36)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {raceMode === 'custom_dice' && (
                        <div className="rounded-xl border border-slate-200 bg-white p-2">
                          <div className="text-[11px] font-bold text-slate-700 mb-1">
                            Jaring-Jaring 6 Sisi Dadu (Ketuk untuk ganti):
                          </div>
                          <div className="grid grid-cols-6 gap-1">
                            {customDiceFaces.map((cIdx, fIdx) => (
                              <button
                                key={fIdx}
                                type="button"
                                onClick={() => setCustomDiceFace(fIdx, (cIdx + 1) % 4)}
                                className="rounded-lg border border-slate-200 p-1 flex flex-col items-center cursor-pointer"
                              >
                                <img
                                  src={assetUrl(theme[cIdx].stickerPath)}
                                  alt={theme[cIdx].label}
                                  className="h-5 w-5 object-contain"
                                />
                                <span className="text-[9px] font-bold">{fIdx + 1}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-1.5 text-[11px]">
                        <div className="flex justify-between font-bold">
                          <span>Jalur A</span>
                          <span>
                            {raceProgressA} / {raceTrackSteps} langkah
                          </span>
                        </div>
                        <div className="flex justify-between font-bold">
                          <span>Jalur B</span>
                          <span>
                            {raceProgressB} / {raceTrackSteps} langkah
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MODULE 4 INSPECTOR: 3-Format Data Switcher & Poster Export */}
              {activeModule === 'designer' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  {/* 3 Mission Cards */}
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'adil', label: 'Wahana Adil' },
                        { id: 'langka', label: 'Hadiah Langka' },
                        { id: 'bebas', label: 'Bebas' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setDesignerMission(m.id)}
                        className={`rounded-xl px-2 py-1.5 text-[10px] font-bold cursor-pointer ${
                          designerMission === m.id
                            ? 'bg-emerald-700 text-white'
                            : 'border border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* 3 Data Format Tabs */}
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
                    {(
                      [
                        { id: 'table', label: 'Tabel Turus' },
                        { id: 'pictogram', label: 'Piktogram' },
                        { id: 'bar', label: 'Batang' },
                      ] as { id: DataChartFormat; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setDataChartFormat(tab.id)}
                        className={`rounded-lg py-1 text-[10px] font-bold cursor-pointer ${
                          dataChartFormat === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => setSortDescending(!sortDescending)}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-800 cursor-pointer"
                    >
                      Urutkan: {sortDescending ? 'Terbanyak → Tersedikit' : 'Urutan Awal'}
                    </button>
                    {dataChartFormat === 'pictogram' && (
                      <div className="flex gap-1">
                        {([1, 2, 5] as const).map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => setPictogramScale(sc)}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                              pictogramScale === sc ? 'bg-sky-600 text-white' : 'bg-slate-100'
                            }`}
                          >
                            1={sc}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Quick Editor for Dadu 6 Sisi inside Modul 4 */}
                  {designerTool === 'dice' && (
                    <div className="rounded-xl border border-slate-200 bg-white p-2">
                      <div className="text-[11px] font-bold text-slate-700 mb-1">
                        Jaring-Jaring 6 Sisi Dadu (Ketuk untuk ganti):
                      </div>
                      <div className="grid grid-cols-6 gap-1">
                        {customDiceFaces.map((cIdx, fIdx) => (
                          <button
                            key={fIdx}
                            type="button"
                            onClick={() => setCustomDiceFace(fIdx, (cIdx + 1) % 4)}
                            className="rounded-lg border border-slate-200 p-1 flex flex-col items-center cursor-pointer hover:bg-slate-50"
                          >
                            <img
                              src={assetUrl(theme[cIdx].stickerPath)}
                              alt={theme[cIdx].label}
                              className="h-5 w-5 object-contain"
                            />
                            <span className="text-[9px] font-bold">{fIdx + 1}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Data Visualization */}
                  <div className="rounded-xl border border-slate-200 p-2.5 paper-grid space-y-1.5">
                    {dataChartFormat === 'pictogram' && (
                      <div className="text-[10px] font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-2 py-1">
                        Keterangan: 1 ikon = {pictogramScale} hasil
                      </div>
                    )}
                    {reportRows.map((row) => {
                      const maxF = Math.max(1, ...reportRows.map((r) => r.freq));
                      const wholeIcons = Math.floor(row.freq / pictogramScale);
                      const remainder = row.freq % pictogramScale;
                      const pct = reportTotalTrials > 0 ? Math.round((row.freq / reportTotalTrials) * 100) : 0;
                      const isHighlighted = highlightedRowId === row.id;
                      return (
                        <div
                          key={row.id}
                          onClick={() => setHighlightedRowId(isHighlighted ? null : row.id)}
                          className={`rounded-lg p-1 text-[11px] transition-colors cursor-pointer ${
                            isHighlighted ? 'bg-amber-50 ring-1 ring-amber-400' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold text-slate-800">
                            <span>{row.label}</span>
                            <span>
                              {row.freq}× {reportTotalTrials > 0 ? `(${pct}%)` : ''}
                            </span>
                          </div>
                          {dataChartFormat === 'table' && (
                            <div className="text-[10px] font-mono text-slate-600 tracking-wider">
                              {'|||| '.repeat(Math.floor(row.freq / 5))}
                              {'|'.repeat(row.freq % 5) || '—'}
                            </div>
                          )}
                          {dataChartFormat === 'pictogram' && (
                            <div className="flex flex-wrap items-center gap-0.5 mt-0.5">
                              {wholeIcons === 0 && remainder === 0 ? (
                                <span className="text-[10px] text-slate-400">—</span>
                              ) : (
                                <>
                                  {Array.from({ length: Math.min(12, wholeIcons) }, (_, i) => (
                                    <img
                                      key={i}
                                      src={assetUrl(row.stickerPath)}
                                      alt=""
                                      className="h-4 w-4 object-contain"
                                    />
                                  ))}
                                  {wholeIcons > 12 && (
                                    <span className="text-[9px] font-bold text-slate-600">
                                      +{wholeIcons - 12} ikon
                                    </span>
                                  )}
                                  {remainder > 0 && (
                                    <span className="rounded bg-slate-200 px-1 text-[9px] font-bold text-slate-700">
                                      +{remainder}
                                    </span>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                          {dataChartFormat === 'bar' && (
                            <div className="mt-0.5 h-3 w-full rounded bg-slate-200 overflow-hidden">
                              <div
                                className="h-full transition-all"
                                style={{
                                  width: `${Math.round((row.freq / maxF) * 100)}%`,
                                  backgroundColor: row.color,
                                }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between text-[10px] font-bold text-slate-700">
                      <span>Total Percobaan</span>
                      <span>{reportTotalTrials}×</span>
                    </div>
                  </div>

                  {/* Reflection + Export */}
                  <textarea
                    rows={2}
                    value={studentReflection}
                    onChange={(e) => setStudentReflection(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white p-2 text-[11px] text-slate-800"
                    placeholder="Tulis temuan data..."
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleExportPng}
                      className="flex items-center gap-1 rounded-xl bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Poster PNG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex items-center gap-1 rounded-xl bg-sky-700 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="rounded-xl border border-slate-300 bg-white p-1.5 text-slate-800 cursor-pointer"
                      title="Ekspor JSON"
                    >
                      <FileJson className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      {/* Bottom-Center Contextual Action Dock */}
      {!hudHidden && (
        <div className="no-print fixed bottom-3 left-1/2 -translate-x-1/2 z-25 frosted-hud flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3 py-1.5 w-max max-w-[calc(100vw-24px)]">
          {activeModule === 'gacha' && (
            <>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold"
                  >
                    <img
                      src={assetUrl(theme[idx].stickerPath)}
                      alt={theme[idx].label}
                      className="h-4 w-4 object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => setGachaSlotCount(idx, -1)}
                      className="px-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      −
                    </button>
                    <span className="w-4 text-center">{gachaCounts[idx]}</span>
                    <button
                      type="button"
                      onClick={() => setGachaSlotCount(idx, 1)}
                      className="px-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                ))}
              </div>

              <div className="hidden lg:block h-5 w-px bg-slate-200 mx-0.5" />

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWithReplacement(!withReplacement)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    withReplacement ? 'bg-slate-100 text-slate-800' : 'bg-amber-500 text-white'
                  }`}
                >
                  {withReplacement ? 'Dengan Pengembalian' : 'Tanpa Pengembalian'}
                </button>

                <button
                  type="button"
                  onClick={pullGachaOnce}
                  className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  Putar Tuas (1×)
                </button>
                <button
                  type="button"
                  onClick={() => pullGachaBatch(10)}
                  className="rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  Turbo 10×
                </button>
                <button
                  type="button"
                  onClick={() => pullGachaBatch(50)}
                  className="rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  Turbo 50×
                </button>
              </div>
            </>
          )}

          {activeModule === 'wheel' && (
            <>
              <button
                type="button"
                onClick={() => setWheelSubLab('spinner')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                  wheelSubLab === 'spinner' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                2A. Roda Putar
              </button>
              <button
                type="button"
                onClick={() => setWheelSubLab('duel')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                  wheelSubLab === 'duel' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                2B. Bandingkan Stan
              </button>

              {wheelSubLab === 'spinner' ? (
                <>
                  <PaperDropdown
                    value={String(wheelSectorCount)}
                    onChange={(v) => setWheelSectorCount(Number(v))}
                    placement="up"
                    options={[2, 3, 4, 6, 8, 10, 12].map((n) => ({
                      value: String(n),
                      label: `${n} Juring`,
                    }))}
                    ariaLabel="Pilih Jumlah Juring"
                    buttonClassName="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    menuClassName="min-w-[130px]"
                  />
                  <button
                    type="button"
                    onClick={spinWheelOnce}
                    className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Putar Roda (1×)
                  </button>
                  <button
                    type="button"
                    onClick={() => spinWheelBatch(20)}
                    className="rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Turbo 20×
                  </button>
                  <button
                    type="button"
                    onClick={() => spinWheelBatch(100)}
                    className="rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    Turbo 100×
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => runDuelBatch(20)}
                    className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    Uji Banding 20×
                  </button>
                  <button
                    type="button"
                    onClick={() => runDuelBatch(100)}
                    className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  >
                    Uji Banding 100×
                  </button>
                </>
              )}
            </>
          )}

          {activeModule === 'race' && (
            <>
              {(
                [
                  { id: 'coin', label: 'Balap Koin' },
                  { id: 'dice_events', label: 'Dadu 6 Sisi' },
                  { id: 'custom_dice', label: 'Dadu Stiker' },
                  { id: 'two_dice', label: '2 Dadu (Angka 7)' },
                ] as { id: RaceMode; label: string }[]
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setRaceMode(m.id)}
                  className={`rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                    raceMode === m.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}

              {raceMode === 'dice_events' && (
                <PaperDropdown
                  value={raceEventPairId}
                  onChange={setRaceEventPairId}
                  placement="up"
                  options={DICE_EVENT_PAIRS.map((p) => ({ value: p.id, label: p.title }))}
                  ariaLabel="Pilih Pasangan Kejadian Dadu"
                  buttonClassName="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                  menuClassName="min-w-[210px]"
                />
              )}

              <PaperDropdown
                value={String(raceTrackSteps)}
                onChange={(v) => setRaceTrackSteps(Number(v) as 5 | 15 | 50)}
                placement="up"
                options={[5, 15, 50].map((s) => ({
                  value: String(s),
                  label: `Lintasan ${s}`,
                }))}
                ariaLabel="Pilih Panjang Lintasan"
                buttonClassName="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                menuClassName="min-w-[130px]"
              />

              <button
                type="button"
                onClick={runRaceOnce}
                className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Lempar 1×
              </button>
              <button
                type="button"
                onClick={() => runRaceBatch(50)}
                className="rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
              >
                Turbo 50×
              </button>
            </>
          )}

          {activeModule === 'designer' && (
            <>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {(
                  [
                    { id: 'wheel', label: 'Roda Putar' },
                    { id: 'gacha', label: 'Mesin Gacha' },
                    { id: 'dice', label: 'Dadu 6 Sisi' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDesignerTool(t.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      designerTool === t.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {designerTool === 'gacha' && (
                <>
                  <div className="hidden lg:block h-5 w-px bg-slate-200 mx-0.5" />
                  <div className="flex flex-wrap items-center justify-center gap-1">
                    {[0, 1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-bold"
                      >
                        <img
                          src={assetUrl(theme[idx].stickerPath)}
                          alt={theme[idx].label}
                          className="h-4 w-4 object-contain"
                        />
                        <button
                          type="button"
                          onClick={() => setGachaSlotCount(idx, -1)}
                          className="px-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-4 text-center">{gachaCounts[idx]}</span>
                        <button
                          type="button"
                          onClick={() => setGachaSlotCount(idx, 1)}
                          className="px-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="hidden lg:block h-5 w-px bg-slate-200 mx-0.5" />

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    designerTool === 'gacha'
                      ? pullGachaOnce()
                      : designerTool === 'dice'
                        ? rollDesignerDice(1)
                        : spinWheelOnce()
                  }
                  className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  Coba 1×
                </button>
                {([20, 50, 100] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() =>
                      designerTool === 'gacha'
                        ? pullGachaBatch(n)
                        : designerTool === 'dice'
                          ? rollDesignerDice(n)
                          : spinWheelBatch(n)
                    }
                    className={`rounded-xl px-2.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer ${
                      n === 50 ? 'bg-emerald-700' : 'bg-slate-900'
                    }`}
                  >
                    Uji {n}×
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Wide Paper Diagram & Report Modal */}
      {reportModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 backdrop-blur-[2px] p-4"
          onClick={() => setReportModalOpen(false)}
        >
          <div
            className="frosted-hud relative w-full max-w-2xl rounded-2xl p-5 max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                  Eksplorasi Data &amp; Laporan Karnaval • {THEME_PACKS[themePackId].label}
                </div>
                <h3 className="font-hand text-2xl font-bold text-slate-900 leading-tight">
                  Diagram Frekuensi, Piktogram &amp; Laporan Wahana
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup Laporan"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
                {(
                  [
                    { id: 'table', label: '1. Tabel Frekuensi (Turus)' },
                    { id: 'pictogram', label: '2. Piktogram' },
                    { id: 'bar', label: '3. Diagram Batang' },
                  ] as { id: DataChartFormat; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDataChartFormat(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                      dataChartFormat === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSortDescending(!sortDescending)}
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
                >
                  Urutkan: {sortDescending ? 'Terbanyak → Tersedikit' : 'Urutan Awal'}
                </button>
                {dataChartFormat === 'pictogram' && (
                  <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
                    {([1, 2, 5] as const).map((sc) => (
                      <button
                        key={sc}
                        type="button"
                        onClick={() => setPictogramScale(sc)}
                        className={`rounded-lg px-2 py-0.5 text-xs font-bold cursor-pointer ${
                          pictogramScale === sc ? 'bg-sky-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        1={sc}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 rounded-2xl border border-slate-200 p-4 paper-grid">
              {dataChartFormat === 'table' && (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-300 text-slate-600">
                      <th className="py-1.5 pr-2">Hasil Stiker</th>
                      <th className="py-1.5 px-2">Turus (Tally)</th>
                      <th className="py-1.5 px-2 text-right">Frekuensi</th>
                      <th className="py-1.5 pl-2 text-right">Persentase</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportRows.map((row) => {
                      const pct = reportTotalTrials > 0 ? Math.round((row.freq / reportTotalTrials) * 100) : 0;
                      return (
                        <tr key={row.id} className="border-b border-slate-200/80">
                          <td className="py-2 pr-2 font-bold text-slate-900">
                            <div className="flex items-center gap-2">
                              <img src={assetUrl(row.stickerPath)} alt="" className="h-5 w-5 object-contain" />
                              <span>{row.label}</span>
                            </div>
                          </td>
                          <td className="py-2 px-2 font-mono tracking-wider text-slate-700">
                            {'|||| '.repeat(Math.floor(row.freq / 5))}
                            {'|'.repeat(row.freq % 5) || '—'}
                          </td>
                          <td className="py-2 px-2 text-right font-bold">{row.freq}×</td>
                          <td className="py-2 pl-2 text-right text-slate-600">{pct}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="font-bold text-slate-900">
                      <td className="pt-2" colSpan={2}>
                        Total Seluruh Percobaan
                      </td>
                      <td className="pt-2 text-right">{reportTotalTrials}×</td>
                      <td className="pt-2 text-right">{reportTotalTrials > 0 ? '100%' : '0%'}</td>
                    </tr>
                  </tfoot>
                </table>
              )}

              {dataChartFormat === 'pictogram' && (
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-sky-900 bg-sky-50 border border-sky-200 rounded-xl px-3 py-1.5">
                    Keterangan Skala: 1 ikon stiker mewakili {pictogramScale} hasil percobaan
                  </div>
                  {reportRows.map((row) => {
                    const whole = Math.floor(row.freq / pictogramScale);
                    const rem = row.freq % pictogramScale;
                    return (
                      <div key={row.id} className="flex items-center gap-3 rounded-xl bg-white/90 border border-slate-200 px-3 py-2">
                        <div className="w-32 shrink-0 text-xs font-bold text-slate-900">
                          {row.label} ({row.freq}×)
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {whole === 0 && rem === 0 ? (
                            <span className="text-xs text-slate-400">Belum ada hasil</span>
                          ) : (
                            <>
                              {Array.from({ length: Math.min(20, whole) }, (_, i) => (
                                <img
                                  key={i}
                                  src={assetUrl(row.stickerPath)}
                                  alt=""
                                  className="h-5 w-5 object-contain"
                                />
                              ))}
                              {whole > 20 && (
                                <span className="text-xs font-bold text-slate-600">+{whole - 20} ikon</span>
                              )}
                              {rem > 0 && (
                                <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900">
                                  +{rem} sisa
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {dataChartFormat === 'bar' && (
                <div className="space-y-2.5">
                  {reportRows.map((row) => {
                    const maxF = Math.max(1, ...reportRows.map((r) => r.freq));
                    const pct = reportTotalTrials > 0 ? Math.round((row.freq / reportTotalTrials) * 100) : 0;
                    const active = highlightedRowId === row.id;
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => setHighlightedRowId(active ? null : row.id)}
                        className={`w-full text-left rounded-xl p-2 transition-colors cursor-pointer ${
                          active ? 'bg-amber-50 ring-1 ring-amber-400' : 'hover:bg-white/60'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-slate-900 mb-1">
                          <div className="flex items-center gap-2">
                            <img src={assetUrl(row.stickerPath)} alt="" className="h-5 w-5 object-contain" />
                            <span>{row.label}</span>
                          </div>
                          <span>
                            {row.freq}× ({pct}%)
                          </span>
                        </div>
                        <div className="h-4 w-full rounded-lg bg-slate-200 overflow-hidden">
                          <div
                            className="h-full transition-all"
                            style={{
                              width: `${Math.round((row.freq / maxF) * 100)}%`,
                              backgroundColor: row.color,
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-3 space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Catatan Temuan Pengamatan Siswa:
              </label>
              <textarea
                rows={2}
                value={studentReflection}
                onChange={(e) => setStudentReflection(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs text-slate-800"
                placeholder="Di wahanaku, kejadian ___ memiliki kemungkinan paling besar karena ___"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-semibold text-slate-500">
                  Total Percobaan Tercatat: {reportTotalTrials}×
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportPng}
                    className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh Poster PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 rounded-xl bg-sky-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>Cetak / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <FileJson className="h-3.5 w-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
