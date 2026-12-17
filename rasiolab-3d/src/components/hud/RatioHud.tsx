import React from 'react';
import {
  ArrowLeftRight,
  Beaker,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Divide,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Group,
  Layers,
  Maximize2,
  NotebookText,
  PencilLine,
  Plus,
  Printer,
  RotateCcw,
  Scale,
  Shapes,
  Sparkles,
  SquareStack,
  Undo2,
} from 'lucide-react';
import { assetUrl, COMPARE_PAIRS, STICKERS } from '../../data/ratioData';
import { buildProportionExportPayload, solveProportion } from '../../engine/proportionEngine';
import { buildRatioTable, evaluateCafeMix, simplifyRatio } from '../../engine/ratioEngine';
import { evaluateUnitRateScenario } from '../../engine/unitRateEngine';
import { useRatio } from '../../store/RatioContext';
import type {
  CameraPreset,
  ComparePairId,
  ModuleId,
  UnitRateScenarioId,
  UnknownSlot,
  VisualProportionContextId,
} from '../../types/ratio';
import { DockButton, DockCaption, DockGroup, Segmented, Stepper, type SegOption } from './Dock';

const MODULE_TABS: { id: ModuleId; label: string; Icon: typeof Boxes }[] = [
  { id: 'compare', label: '1. Banding & Rasio', Icon: Boxes },
  { id: 'cafe', label: '2. Kafe Takar', Icon: Beaker },
  { id: 'unitrate', label: '3. Rasio Satuan', Icon: Scale },
  { id: 'proportion', label: '4. Studio Proporsi', Icon: Layers },
];

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'iso', label: 'Isometrik' },
  { id: 'front', label: 'Depan' },
  { id: 'top', label: 'Atas' },
];

const UNIT_SCENARIOS: SegOption<UnitRateScenarioId>[] = [
  { value: 'shopping', label: 'Paket Belanja', img: assetUrl(STICKERS.buku) },
  { value: 'speed', label: 'Lintasan Kecepatan', img: assetUrl(STICKERS.sepeda) },
  { value: 'garden', label: 'Kebun Sekolah 1 m²', img: assetUrl(STICKERS.mangga) },
];

const VISUAL_CONTEXTS: SegOption<VisualProportionContextId>[] = [
  { value: 'klepon', label: 'Resep Klepon', img: assetUrl(STICKERS.klepon) },
  { value: 'park', label: 'Maket Taman', img: assetUrl(STICKERS.maket) },
  { value: 'savings', label: 'Tabungan Harian', img: assetUrl(STICKERS.koin) },
];

export const RatioHud: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    cameraPreset,
    setCameraPreset,
    qualityTier,
    setQualityTier,
    hudHidden,
    setHudHidden,
    inspectorOpen,
    setInspectorOpen,
    showDiagramDrawer,
    setShowDiagramDrawer,
    comparePairId,
    setComparePairId,
    countA,
    setCountA,
    countB,
    setCountB,
    compareMode,
    setCompareMode,
    swappedOrder,
    setSwappedOrder,
    bundled,
    setBundled,
    syrupCount,
    setSyrupCount,
    waterCount,
    setWaterCount,
    unitScenario,
    setUnitScenario,
    unitReduced,
    setUnitReduced,
    unitTargetQty,
    setUnitTargetQty,
    propSubLab,
    setPropSubLab,
    visualContext,
    setVisualContext,
    kleponPortions,
    setKleponPortions,
    parkScaleDenom,
    setParkScaleDenom,
    savingsDays,
    setSavingsDays,
    propA,
    setPropA,
    propB,
    setPropB,
    propC,
    setPropC,
    propD,
    setPropD,
    unknownSlot,
    setUnknownSlot,
    revealedStep,
    setRevealedStep,
    studentName,
    setStudentName,
    resetAll,
  } = useRatio();

  const pair = COMPARE_PAIRS[comparePairId];
  const simp = simplifyRatio(countA, countB);
  const evalMix = evaluateCafeMix(syrupCount, waterCount, 2, 3);
  const ratioTable = buildRatioTable(2, 3);
  const unitRes = evaluateUnitRateScenario(unitScenario, unitTargetQty);
  const propResult = solveProportion(propA, propB, propC, propD, unknownSlot);
  /** Which multiple of the 2 : 3 reference the current mix is (null when off the pattern). */
  const cafeMultiple = [1, 2, 3, 4].find((k) => syrupCount === 2 * k && waterCount === 3 * k) ?? null;

  const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;
  const slotText = (slot: UnknownSlot, v: number) => (slot === unknownSlot ? '□' : String(v));
  const sandboxEquation = `${slotText('a', propA)} : ${slotText('b', propB)} = ${slotText('c', propC)} : ${slotText('d', propD)}`;
  const visualCaption: Record<VisualProportionContextId, string> = {
    klepon: `Resep asli 4 porsi (12 klepon) → Acara kelas ${kleponPortions} porsi (${kleponPortions * 3} klepon)`,
    park: `Maket taman skala 1 : ${parkScaleDenom} → 8 cm di denah = ${(8 * parkScaleDenom) / 100} m nyata`,
    savings: `Tabungan ${rupiah(5000)}/hari × ${savingsDays} hari = ${rupiah(savingsDays * 5000)}`,
  };
  const dockCaption: Record<ModuleId, string> = {
    compare:
      bundled && simp.gcdFactor > 1
        ? `${simp.gcdFactor} keranjang identik · masing-masing ${simp.simpleA} : ${simp.simpleB}`
        : `Baki kiri: ${pair.labelA} (${countA}) · Baki kanan: ${pair.labelB} (${countB})`,
    cafe: `Patokan 2 sirup : 3 air · Percobaanmu ${syrupCount} sirup : ${waterCount} air`,
    unitrate: unitReduced
      ? `${unitRes.leftName.split('(')[0].trim()} vs ${unitRes.rightName.split('(')[0].trim()} · per 1 ${unitRes.unitLabel}`
      : `${unitRes.leftName} vs ${unitRes.rightName}`,
    proportion:
      propSubLab === 'sandbox' ? `Soal buatanku: ${sandboxEquation} → cari nilai □` : visualCaption[visualContext],
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleExportJson = () => {
    const payload = buildProportionExportPayload(propResult, studentName, 'Studio Proporsi RasioLab 3D');
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kartu-proporsi-rasiolab.json';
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
    ctx.fillText('Kartu Langkah Proporsi — RasioLab 3D', 60, 88);

    ctx.fillStyle = '#45433f';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`Nama: ${studentName.trim() || 'Siswa Kelas VI SD'}`, 60, 130);
    ctx.fillText(
      `Persamaan Proporsi: ${propResult.a} : ${propResult.b} = ${propResult.c} : ${propResult.d}  (Nilai □ = ${propResult.solvedValue})`,
      60,
      172
    );

    ctx.fillStyle = '#eef3fa';
    ctx.fillRect(60, 215, canvas.width - 120, 160);
    ctx.fillStyle = '#1c3152';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(propResult.factorLabel, 84, 255);
    ctx.font = '18px sans-serif';
    propResult.factorSteps.forEach((s, i) => ctx.fillText(`• ${s}`, 84, 295 + i * 34));

    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(60, 405, canvas.width - 120, 160);
    ctx.fillStyle = '#065f46';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(propResult.unitRateLabel, 84, 445);
    ctx.font = '18px sans-serif';
    propResult.unitRateSteps.forEach((s, i) => ctx.fillText(`• ${s}`, 84, 485 + i * 34));

    const link = document.createElement('a');
    link.download = 'kartu-proporsi-rasiolab.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <>
      {/* Top-Left Floating Module Pill */}
      {!hudHidden && (
        <nav className="no-print fixed top-3 left-3 z-30 flex flex-wrap items-center gap-1.5 max-w-[calc(100vw-380px)]">
          <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1.5">
            <div className="hidden items-center gap-2 px-2.5 py-1 pr-3 border-r border-slate-200 sm:flex">
              <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs">
                <SquareStack className="h-4 w-4" />
              </div>
              <div className="hidden whitespace-nowrap leading-tight lg:block">
                <div className="font-hand text-[15px] font-bold leading-none text-slate-900">RasioLab 3D</div>
                <div className="hidden text-[10px] font-medium text-slate-500 xl:block">Matematika Kelas VI SD</div>
              </div>
            </div>

            {MODULE_TABS.map(({ id, label, Icon }) => {
              const active = activeModule === id;
              const num = label.split('.')[0];
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveModule(id)}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  title={label}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className={active ? 'sm:hidden' : 'xl:hidden'}>{num}</span>
                  <span className={active ? 'hidden sm:inline' : 'hidden xl:inline'}>{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* Top-Right Floating Utility Cluster */}
      <div className="no-print fixed top-3 right-3 z-30 frosted-hud flex items-center gap-1 rounded-2xl p-1.5">
        {!hudHidden && (
          <>
            <button
              type="button"
              onClick={() => setShowDiagramDrawer(!showDiagramDrawer)}
              aria-label="Diagram & Tabel"
              aria-pressed={showDiagramDrawer}
              title="Diagram & Tabel"
              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap ${
                showDiagramDrawer ? 'bg-sky-600 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <NotebookText className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden lg:inline">Diagram &amp; Tabel</span>
            </button>

            <div className="hidden md:flex items-center gap-0.5 border-l border-slate-200 pl-1">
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
              className="hidden rounded-xl px-2 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer sm:block"
              title="Kualitas Grafis 3D"
            >
              {qualityTier === 'high' ? 'High' : 'Balanced'}
            </button>

            <button
              type="button"
              onClick={resetAll}
              className="rounded-xl p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              title="Reset Meja"
            >
              <RotateCcw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="hidden rounded-xl p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer sm:block"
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
          title="Sembunyikan/Tampilkan HUD"
        >
          {hudHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          <span className="hidden lg:inline">Fokus</span>
        </button>
      </div>

      {/* Right Floating Inspector Card (Notebook Sheet Style) */}
      {!hudHidden && showDiagramDrawer && (
        <aside className="no-print fixed top-16 right-3 z-25 flex items-start gap-1.5">
          {inspectorOpen && <div className="paper-tape" />}
          {!inspectorOpen ? (
            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="frosted-hud flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Panel Analisis</span>
            </button>
          ) : (
            <div className="notebook-sheet w-80 sm:w-[336px] px-4 pb-4 max-h-[calc(100vh-145px)] overflow-y-auto">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                    {activeModule === 'compare' && 'Modul 1 • Banding & Kelompok'}
                    {activeModule === 'cafe' && 'Modul 2 • Kafe Takar 3D'}
                    {activeModule === 'unitrate' && 'Modul 3 • Rasio Satuan'}
                    {activeModule === 'proportion' && 'Modul 4 • Studio Proporsi'}
                  </div>
                  <h2 className="font-hand text-[19px] font-bold text-slate-800 leading-tight">
                    {activeModule === 'compare' && 'Notasi & Diagram Pita'}
                    {activeModule === 'cafe' && 'Tabel Rasio & Koki Cilik'}
                    {activeModule === 'unitrate' && unitRes.title}
                    {activeModule === 'proportion' &&
                      (propSubLab === 'visual' ? 'Skala & Proporsi Nyata' : 'Sandbox Soal Buatanku')}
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

              {/* MODULE 1 INSPECTOR */}
              {activeModule === 'compare' && (
                <div className="mt-2.5 space-y-2.5">
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <img
                      src={assetUrl(swappedOrder ? pair.stickerB : pair.stickerA)}
                      alt={pair.labelA}
                      className="h-9 w-9 object-contain"
                    />
                    <div className="flex-1 text-center">
                      <div className="text-[11px] font-semibold text-slate-500">
                        {compareMode === 'part_to_part'
                          ? 'Bagian terhadap Bagian'
                          : 'Bagian terhadap Keseluruhan'}
                      </div>
                      <div className="text-xl font-bold font-mono-tech text-slate-900">
                        {compareMode === 'part_to_part'
                          ? swappedOrder
                            ? `${countB} : ${countA}`
                            : `${countA} : ${countB}`
                          : swappedOrder
                            ? `${countB} : ${simp.whole}`
                            : `${countA} : ${simp.whole}`}
                      </div>
                    </div>
                    <img
                      src={assetUrl(swappedOrder ? pair.stickerA : pair.stickerB)}
                      alt={pair.labelB}
                      className="h-9 w-9 object-contain"
                    />
                  </div>

                  {/* Tape Diagram */}
                  <div className="rounded-xl border border-slate-200 p-2.5 paper-grid">
                    <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                      Diagram Pita (Tape Diagram)
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="w-20 truncate font-semibold text-slate-700">
                          {pair.labelA}
                        </span>
                        <div className="flex-1 flex gap-0.5">
                          {Array.from({ length: Math.min(12, countA) }, (_, i) => (
                            <div
                              key={i}
                              className="h-4 flex-1 rounded-xs"
                              style={{ backgroundColor: pair.colorA }}
                            />
                          ))}
                        </div>
                        <span className="w-5 text-right font-bold">{countA}</span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="w-20 truncate font-semibold text-slate-700">
                          {pair.labelB}
                        </span>
                        <div className="flex-1 flex gap-0.5">
                          {Array.from({ length: Math.min(12, countB) }, (_, i) => (
                            <div
                              key={i}
                              className="h-4 flex-1 rounded-xs"
                              style={{ backgroundColor: pair.colorB }}
                            />
                          ))}
                        </div>
                        <span className="w-5 text-right font-bold">{countB}</span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-2.5 text-xs">
                    <div className="font-bold text-emerald-900">
                      Bentuk Paling Sederhana (FPB = {simp.gcdFactor})
                    </div>
                    <div className="mt-0.5 text-slate-800">
                      {countA} : {countB} senilai dengan{' '}
                      <strong className="text-emerald-800">
                        {simp.simpleA} : {simp.simpleB}
                      </strong>{' '}
                      ({simp.gcdFactor} keranjang identik).
                    </div>
                  </div>
                </div>
              )}

              {/* MODULE 2 INSPECTOR */}
              {activeModule === 'cafe' && (
                <div className="mt-2.5 space-y-2.5">
                  <div
                    className={`flex items-center gap-2.5 rounded-xl border p-2.5 ${
                      evalMix.status === 'equivalent'
                        ? 'border-emerald-300 bg-emerald-50/85'
                        : evalMix.status === 'too_sweet'
                          ? 'border-rose-300 bg-rose-50/85'
                          : 'border-sky-300 bg-sky-50/85'
                    }`}
                  >
                    <img
                      src={assetUrl(evalMix.avatarPath)}
                      alt="Ekspresi Koki"
                      className="h-14 w-14 object-contain shrink-0"
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {syrupCount} Sirup : {waterCount} Air (Kemanisan {evalMix.sweetnessPct}%)
                      </div>
                      <p className="text-[11px] text-slate-700 mt-0.5 leading-snug">
                        {evalMix.avatarMessage}
                      </p>
                    </div>
                  </div>

                  {/* Multiplicative Ratio Table */}
                  <div className="rounded-xl border border-slate-200 p-2.5 paper-grid">
                    <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                      Tabel Pola Bilangan Rasio Senilai (Patokan 2 : 3)
                    </div>
                    <div className="grid grid-cols-5 gap-1 text-center text-[11px]">
                      {ratioTable.map((col) => {
                        const isMatch = col.a === syrupCount && col.b === waterCount;
                        return (
                          <div
                            key={col.multiplier}
                            className={`rounded-lg border p-1 ${
                              isMatch
                                ? 'border-emerald-600 bg-emerald-600 text-white font-bold'
                                : 'border-slate-200 bg-white text-slate-800'
                            }`}
                          >
                            <div className="text-[9px] opacity-80">×{col.multiplier}</div>
                            <div>{col.a}</div>
                            <div className="border-t border-current/20 mt-0.5 pt-0.5">{col.b}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* MODULE 3 INSPECTOR */}
              {activeModule === 'unitrate' && (
                <div className="mt-2.5 space-y-2.5">
                  <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50/85 p-2.5">
                    <img
                      src={assetUrl(STICKERS.koin)}
                      alt="Koin"
                      className="h-11 w-11 object-contain shrink-0"
                    />
                    <div className="text-xs">
                      <div className="font-bold text-slate-900">Nilai per 1 {unitRes.unitLabel}</div>
                      <div className="text-[11px] text-slate-700">{unitRes.summary}</div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-xs">
                    <div className="flex items-center justify-between font-bold text-slate-800">
                      <span>Target Hitung: {unitTargetQty} {unitRes.unitLabel}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={20}
                      value={unitTargetQty}
                      onChange={(e) => setUnitTargetQty(Number(e.target.value))}
                      className="mt-1 w-full"
                      aria-label="Target Satuan"
                    />
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="rounded-lg bg-slate-100 p-2">
                        <div className="font-bold text-slate-800">Sisi Kiri</div>
                        <div>
                          {unitScenario === 'shopping'
                            ? `Rp ${unitRes.leftAtTarget.toLocaleString('id-ID')}`
                            : `${unitRes.leftAtTarget} ${unitScenario === 'speed' ? 'km' : 'pot'}`}
                        </div>
                      </div>
                      <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-2">
                        <div className="font-bold text-emerald-900">Sisi Kanan</div>
                        <div>
                          {unitScenario === 'shopping'
                            ? `Rp ${unitRes.rightAtTarget.toLocaleString('id-ID')}`
                            : `${unitRes.rightAtTarget} ${unitScenario === 'speed' ? 'km' : 'pot'}`}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* MODULE 4 INSPECTOR */}
              {activeModule === 'proportion' && (
                <div className="mt-2.5 space-y-2.5">
                  {propSubLab === 'visual' ? (
                    <div className="space-y-2">
                      {visualContext === 'klepon' && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/85 p-2.5 text-xs">
                          <div className="flex items-center gap-2">
                            <img
                              src={assetUrl(STICKERS.klepon)}
                              alt="Klepon"
                              className="h-10 w-10 object-contain"
                            />
                            <div>
                              <div className="font-bold text-emerald-950">Dapur Skala Resep Klepon</div>
                              <div className="text-[11px] text-slate-700">
                                4 porsi : {kleponPortions} porsi = 12 : {kleponPortions * 3} klepon
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      {visualContext === 'park' && (
                        <div className="rounded-xl border border-sky-200 bg-sky-50/85 p-2.5 text-xs">
                          <div className="flex items-center gap-2">
                            <img
                              src={assetUrl(STICKERS.maket)}
                              alt="Maket Taman"
                              className="h-10 w-10 object-contain"
                            />
                            <div>
                              <div className="font-bold text-sky-950">Maket &amp; Skala Denah</div>
                              <div className="text-[11px] text-slate-700">
                                1 : {parkScaleDenom} → 8 cm = {(8 * parkScaleDenom) / 100} meter nyata
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      {visualContext === 'savings' && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50/85 p-2.5 text-xs">
                          <div className="font-bold text-amber-950">Proporsi Tabungan Konstan</div>
                          <div className="text-[11px] text-slate-700 mt-0.5">
                            1 hari : {savingsDays} hari = Rp 5.000 : Rp{' '}
                            {(savingsDays * 5000).toLocaleString('id-ID')}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* 4B. Sandbox Soal Buatanku */
                    <div className="space-y-2.5 text-xs">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                        <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                          Isi Nilai Proporsi A : B = C : D (1–1.000)
                        </div>
                        <div className="grid grid-cols-4 gap-1.5 text-center">
                          {(
                            [
                              { slot: 'a' as UnknownSlot, val: propA, set: setPropA },
                              { slot: 'b' as UnknownSlot, val: propB, set: setPropB },
                              { slot: 'c' as UnknownSlot, val: propC, set: setPropC },
                              { slot: 'd' as UnknownSlot, val: propD, set: setPropD },
                            ] as const
                          ).map((item) => {
                            const isUnknown = unknownSlot === item.slot;
                            return (
                              <div key={item.slot}>
                                <button
                                  type="button"
                                  onClick={() => setUnknownSlot(item.slot)}
                                  className={`w-full rounded-t-lg px-1 py-0.5 text-[10px] font-bold cursor-pointer ${
                                    isUnknown
                                      ? 'bg-amber-500 text-white'
                                      : 'bg-slate-200 text-slate-700'
                                  }`}
                                >
                                  {item.slot.toUpperCase()} {isUnknown ? '(□)' : ''}
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  max={1000}
                                  disabled={isUnknown}
                                  value={isUnknown ? propResult.solvedValue : item.val}
                                  onChange={(e) => item.set(Number(e.target.value))}
                                  className={`w-full rounded-b-lg border px-1 py-1 text-center font-bold ${
                                    isUnknown
                                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                                      : 'border-slate-300 bg-white text-slate-900'
                                  }`}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {revealedStep >= 1 && (
                        <div className="rounded-xl border border-sky-200 bg-sky-50/90 p-2">
                          <div className="font-bold text-sky-900">{propResult.factorLabel}</div>
                          {propResult.factorSteps.map((s) => (
                            <div key={s} className="text-[11px] text-slate-700 mt-0.5">
                              • {s}
                            </div>
                          ))}
                        </div>
                      )}

                      {revealedStep >= 2 && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-2">
                          <div className="font-bold text-emerald-900">{propResult.unitRateLabel}</div>
                          {propResult.unitRateSteps.map((s) => (
                            <div key={s} className="text-[11px] text-slate-700 mt-0.5">
                              • {s}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          placeholder="Nama siswa (opsional)"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={handleExportPng}
                          className="rounded-lg bg-emerald-700 p-1.5 text-white cursor-pointer"
                          title="Simpan PNG"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="rounded-lg bg-sky-700 p-1.5 text-white cursor-pointer"
                          title="Cetak PDF"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={handleExportJson}
                          className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-800 cursor-pointer"
                          title="Ekspor JSON"
                        >
                          <FileJson className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      {/* Bottom-centre dock: live caption above labelled control groups */}
      {!hudHidden && (
        <div className="no-print fixed bottom-3 left-1/2 z-25 flex w-max max-w-[calc(100vw-24px)] -translate-x-1/2 flex-col items-center gap-1.5">
          <DockCaption>{dockCaption[activeModule]}</DockCaption>
          <div className="frosted-hud flex max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl px-3 py-2">
            {activeModule === 'compare' && (
              <>
                <DockGroup label="Benda">
                  <select
                    value={comparePairId}
                    onChange={(e) => setComparePairId(e.target.value as ComparePairId)}
                    className="h-8 rounded-xl border-0 bg-slate-100 px-2.5 text-xs font-bold text-slate-800 cursor-pointer hover:bg-slate-200"
                    aria-label="Pilih pasangan benda"
                  >
                    {Object.values(COMPARE_PAIRS).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </DockGroup>
                <DockGroup label="Jumlah">
                  <Stepper
                    name={pair.labelA}
                    img={assetUrl(pair.stickerA)}
                    color={pair.colorA}
                    value={countA}
                    min={1}
                    max={18}
                    onChange={setCountA}
                  />
                  <Stepper
                    name={pair.labelB}
                    img={assetUrl(pair.stickerB)}
                    color={pair.colorB}
                    value={countB}
                    min={1}
                    max={18}
                    onChange={setCountB}
                  />
                </DockGroup>
                <DockGroup label="Bandingkan">
                  <Segmented
                    ariaLabel="Jenis perbandingan"
                    value={compareMode}
                    onChange={setCompareMode}
                    options={[
                      { value: 'part_to_part', label: 'Bagian : Bagian' },
                      { value: 'part_to_whole', label: 'Bagian : Keseluruhan' },
                    ]}
                  />
                </DockGroup>
                <div className="flex shrink-0 items-center gap-1.5">
                  <DockButton variant="ghost" icon={ArrowLeftRight} pressed={swappedOrder} onClick={() => setSwappedOrder(!swappedOrder)}>
                    Tukar A : B
                  </DockButton>
                  <DockButton variant={bundled ? 'success' : 'primary'} icon={bundled ? Undo2 : Group} onClick={() => setBundled(!bundled)}>
                    {bundled ? 'Pisahkan ke Baki' : 'Kelompokkan Sama Rata'}
                  </DockButton>
                </div>
              </>
            )}

            {activeModule === 'cafe' && (
              <>
                <DockGroup label="Kalikan patokan">
                  <Segmented
                    ariaLabel="Kelipatan resep patokan 2 : 3"
                    tone="emerald"
                    value={cafeMultiple}
                    onChange={(k) => {
                      setSyrupCount(2 * k);
                      setWaterCount(3 * k);
                    }}
                    options={[1, 2, 3, 4].map((k) => ({
                      value: k,
                      label: (
                        <>
                          ×{k} <span className="font-semibold opacity-75">({2 * k} : {3 * k})</span>
                        </>
                      ),
                    }))}
                  />
                </DockGroup>
                <DockGroup label="Uji coba">
                  <DockButton
                    variant="warn"
                    icon={Plus}
                    onClick={() => {
                      setSyrupCount(syrupCount + 2);
                      setWaterCount(waterCount + 2);
                    }}
                  >
                    +2 sirup &amp; +2 air
                  </DockButton>
                </DockGroup>
              </>
            )}

            {activeModule === 'unitrate' && (
              <>
                <DockGroup label="Kasus">
                  <Segmented
                    ariaLabel="Pilih kasus"
                    value={unitScenario}
                    onChange={(id) => {
                      setUnitScenario(id);
                      setUnitReduced(false);
                    }}
                    options={UNIT_SCENARIOS}
                  />
                </DockGroup>
                <DockButton variant={unitReduced ? 'success' : 'primary'} icon={unitReduced ? Undo2 : Divide} onClick={() => setUnitReduced(!unitReduced)}>
                  {unitReduced
                    ? 'Kembalikan Paket Asli'
                    : unitScenario === 'speed'
                      ? 'Bandingkan dalam 1 Jam'
                      : 'Pecah ke 1 Satuan'}
                </DockButton>
              </>
            )}

            {activeModule === 'proportion' && (
              <>
                <DockGroup label="Mode">
                  <Segmented
                    ariaLabel="Mode studio proporsi"
                    value={propSubLab}
                    onChange={setPropSubLab}
                    options={[
                      { value: 'visual', label: '4A · Simulator Visual', icon: Shapes },
                      { value: 'sandbox', label: '4B · Soal Buatanku', icon: PencilLine },
                    ]}
                  />
                </DockGroup>
                {propSubLab === 'visual' ? (
                  <>
                    <DockGroup label="Cerita">
                      <Segmented
                        ariaLabel="Pilih cerita"
                        tone="emerald"
                        value={visualContext}
                        onChange={setVisualContext}
                        options={VISUAL_CONTEXTS}
                      />
                    </DockGroup>
                    {visualContext === 'klepon' && (
                      <DockGroup label="Porsi">
                        <Segmented
                          ariaLabel="Jumlah porsi acara kelas"
                          tone="amber"
                          value={kleponPortions}
                          onChange={setKleponPortions}
                          options={[4, 12, 16].map((n) => ({ value: n, label: `${n} porsi` }))}
                        />
                      </DockGroup>
                    )}
                    {visualContext === 'park' && (
                      <DockGroup label="Skala">
                        <Segmented
                          ariaLabel="Skala maket"
                          tone="sky"
                          value={parkScaleDenom}
                          onChange={setParkScaleDenom}
                          options={([100, 200, 500] as const).map((d) => ({ value: d, label: `1 : ${d}` }))}
                        />
                      </DockGroup>
                    )}
                    {visualContext === 'savings' && (
                      <DockGroup label="Lama">
                        <Segmented
                          ariaLabel="Lama menabung"
                          tone="amber"
                          value={savingsDays}
                          onChange={setSavingsDays}
                          options={[3, 5, 7, 10].map((n) => ({ value: n, label: `${n} hari` }))}
                        />
                      </DockGroup>
                    )}
                  </>
                ) : (
                  <DockButton variant="success" icon={Sparkles} onClick={() => setRevealedStep((revealedStep + 1) % 3)}>
                    {revealedStep === 0
                      ? 'Buka Langkah 1 (Faktor Pengali)'
                      : revealedStep === 1
                        ? 'Buka Langkah 2 (Rasio Satuan)'
                        : 'Tutup Langkah'}
                  </DockButton>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};
