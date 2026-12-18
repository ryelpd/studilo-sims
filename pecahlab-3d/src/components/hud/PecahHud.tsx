import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Divide,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Layers,
  ListChecks,
  Maximize2,
  Percent,
  PlusSquare,
  Printer,
  RotateCcw,
  Ruler,
  Tag,
  X,
} from 'lucide-react';
import { DECIMAL_CONTEXTS, TENTHS_FRACTION_PRESETS } from '../../data/pecahData';
import {
  addRationals,
  compareTenths,
  convertToTenths,
  divIntByRational,
  divRationalByInt,
  formatMixed,
  formatRational,
  formatTenthsId,
  lcm,
  mulRationalByInt,
  subRationals,
} from '../../engine/rationalEngine';
import { usePecah } from '../../store/PecahContext';
import type {
  CameraPreset,
  DecimalContextId,
  ModuleId,
  VisualTool,
} from '../../types/fraction';

const MODULE_TABS: { id: ModuleId; label: string; Icon: typeof PlusSquare }[] = [
  { id: 'addsub', label: '1. Tambah & Kurang', Icon: PlusSquare },
  { id: 'multiply', label: '2. Kali Pecahan', Icon: Layers },
  { id: 'divide', label: '3. Bagi Pecahan', Icon: Divide },
  { id: 'decimal', label: '4. Desimal & Urutkan', Icon: Percent },
];

const CAMERA_PRESETS: { id: CameraPreset; label: string }[] = [
  { id: 'iso', label: 'Isometrik' },
  { id: 'front', label: 'Depan' },
  { id: 'top', label: 'Atas' },
];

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
  menuClassName = 'min-w-[180px]',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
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
          className={`frosted-hud absolute left-0 z-50 rounded-2xl p-1.5 shadow-lg border border-slate-200/90 max-h-64 overflow-y-auto ${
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
                  selected ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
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

export const PecahHud: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    visualTool,
    setVisualTool,
    cameraPreset,
    setCameraPreset,
    qualityTier,
    setQualityTier,
    showLabels,
    setShowLabels,
    showMathSteps,
    setShowMathSteps,
    hudHidden,
    setHudHidden,
    inspectorOpen,
    setInspectorOpen,
    addSubOp,
    setAddSubOp,
    fracA,
    setFracA,
    fracB,
    setFracB,
    slicerDen,
    setSlicerDen,
    matchCommonDenominator,
    addSubCombined,
    toggleAddSubCombine,
    addSubSimplified,
    toggleAddSubSimplify,
    multiplySubLab,
    setMultiplySubLab,
    mulWhole,
    setMulWhole,
    mulFrac,
    setMulFrac,
    mulPoured,
    setMulPoured,
    mulGrouped,
    setMulGrouped,
    divideSubLab,
    setDivideSubLab,
    divFrac,
    setDivFrac,
    divWhole,
    setDivWhole,
    divCrossSliced,
    setDivCrossSliced,
    pouredCups,
    pourNextCup,
    pourAllCups,
    resetCups,
    decimalSubLab,
    setDecimalSubLab,
    decWhole,
    setDecWhole,
    decFrac,
    setDecFrac,
    convertedToTenths,
    setConvertedToTenths,
    decimalContextId,
    setDecimalContextId,
    decimalItems,
    updateDecimalItemTenths,
    compareIds,
    setCompareIds,
    decimalSortOrder,
    setDecimalSortOrder,
    studentNote,
    setStudentNote,
    resetDesk,
  } = usePecah();

  const [noteModalOpen, setNoteModalOpen] = useState(false);

  // The step sheet hangs under the top bar, however many rows that bar wraps into on this screen.
  const topRowRef = useRef<HTMLDivElement>(null);
  const [sheetTop, setSheetTop] = useState(64);
  useLayoutEffect(() => {
    const row = topRowRef.current;
    if (!row) return;
    const measure = () => setSheetTop(Math.ceil(row.getBoundingClientRect().bottom) + 8);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const commonDen = lcm(fracA.den, fracB.den);
  const addSubCalc = useMemo(
    () => (addSubOp === 'add' ? addRationals(fracA, fracB) : subRationals(fracA, fracB)),
    [addSubOp, fracA, fracB],
  );
  const mulCalc = useMemo(() => mulRationalByInt(mulFrac, mulWhole), [mulFrac, mulWhole]);
  const divPartitiveCalc = useMemo(() => divRationalByInt(divFrac, divWhole), [divFrac, divWhole]);
  const divMeasureCalc = useMemo(() => divIntByRational(divWhole, divFrac), [divWhole, divFrac]);
  const decConv = useMemo(() => convertToTenths(decWhole, decFrac), [decWhole, decFrac]);

  const itemLeft = decimalItems.find((i) => i.id === compareIds[0]) ?? decimalItems[0];
  const itemRight = decimalItems.find((i) => i.id === compareIds[1]) ?? decimalItems[1];
  const compareSign = compareTenths(itemLeft.valueTenths, itemRight.valueTenths);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleExportJson = () => {
    const payload = {
      module_id: 'MAT-SD6-PECAHAN-DESIMAL-2D',
      fraction_division_state: {
        sub_mode: divideSubLab === 'partitive' ? 'fraction_divided_by_whole' : 'whole_divided_by_fraction',
        dividend_whole: divWhole,
        divisor_fraction: divFrac,
        poured_cups_count: pouredCups,
        exact_result: divideSubLab === 'partitive' ? divPartitiveCalc.mixed : divMeasureCalc.mixed,
        visual_model: visualTool,
      },
      decimal_tenths_explorer: {
        source_fraction: { whole: decWhole, num: decFrac.num, den: decFrac.den },
        tenths_equivalent: { whole: decConv.satuan, num: decConv.persepuluhan, den: 10 },
        decimal_display_id: decConv.decimalId,
        place_value: { satuan: decConv.satuan, persepuluhan: decConv.persepuluhan },
        comparison_set: decimalItems.map((it) => ({
          label: it.label,
          value_tenths: it.valueTenths,
          display: `${formatTenthsId(it.valueTenths)} ${it.unit}`.trim(),
        })),
        sort_order: decimalSortOrder === 'desc' ? 'descending' : 'ascending',
      },
      student_note: studentNote,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'catatan-pecahlab-3d.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1100;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#2e5797';
    ctx.lineWidth = 5;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    ctx.fillStyle = '#1c3152';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('Kartu Catatan Eksplorasi — PecahLab 3D', 60, 84);

    ctx.fillStyle = '#334155';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`Modul 1: ${formatRational(fracA)} ${addSubOp === 'add' ? '+' : '−'} ${formatRational(fracB)} = ${formatMixed(addSubCalc.simplified)}`, 60, 150);
    ctx.fillText(`Modul 2: ${mulWhole} × ${formatRational(mulFrac)} = ${formatMixed(mulCalc.simplified)}`, 60, 200);
    ctx.fillText(
      `Modul 3: ${
        divideSubLab === 'partitive'
          ? `${formatRational(divFrac)} ÷ ${divWhole} = ${formatRational(divPartitiveCalc.simplified)}`
          : `${divWhole} ÷ ${formatRational(divFrac)} = ${formatMixed(divMeasureCalc.simplified)}`
      }`,
      60,
      250,
    );
    ctx.fillText(`Modul 4: ${decWhole > 0 ? `${decWhole} ` : ''}${formatRational(decFrac)} = ${decConv.decimalId}`, 60, 300);

    ctx.fillStyle = '#eef3fa';
    ctx.fillRect(60, 380, canvas.width - 120, 150);
    ctx.fillStyle = '#1c3152';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Catatan Eksplorasi Siswa:', 84, 420);
    ctx.font = '18px sans-serif';
    ctx.fillText(studentNote.slice(0, 88), 84, 462);

    const link = document.createElement('a');
    link.download = 'catatan-pecahlab-3d.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <>
      {/* Top Floating HUD Row */}
      <div ref={topRowRef} className="no-print fixed top-3 inset-x-3 z-30 pointer-events-none flex flex-wrap items-start justify-between gap-2">
        {!hudHidden && (
          <nav className="pointer-events-auto flex flex-wrap items-center gap-1.5 max-w-full">
            <div className="frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5 max-w-full">
              <div className="flex items-center gap-2 px-2 py-1 pr-2.5 border-r border-slate-200">
                <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-700 text-white shadow-xs shrink-0">
                  <Ruler className="h-4 w-4" />
                </div>
                <div className="leading-tight hidden sm:block">
                  <div className="font-hand text-[15px] font-bold leading-none text-slate-900">PecahLab 3D</div>
                  <div className="text-[10px] font-medium text-slate-500">Pecahan &amp; Desimal SD</div>
                </div>
              </div>

              {MODULE_TABS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveModule(id)}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    activeModule === id ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {activeModule === 'addsub' && (
              <PaperDropdown
                value={visualTool}
                onChange={(v) => setVisualTool(v as VisualTool)}
                options={[
                  { value: 'bar', label: 'Alat: Pita Pecahan' },
                  { value: 'cake', label: 'Alat: Loyang Kue' },
                  { value: 'beaker', label: 'Alat: Gelas Ukur' },
                ]}
                ariaLabel="Pilih Bentuk Alat Peraga"
                buttonClassName="frosted-hud rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
              />
            )}
          </nav>
        )}

        <div className="pointer-events-auto ml-auto frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5 max-w-full">
          {!hudHidden && (
            <>
              <button
                type="button"
                onClick={() => setNoteModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl bg-sky-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-sky-800 cursor-pointer whitespace-nowrap"
              >
                <ListChecks className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Catatan</span>
                <span className="hidden 2xl:inline">&amp; Ekspor</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLabels(!showLabels)}
                className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                  showLabels ? 'bg-sky-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
                title="Tampilkan/Sembunyikan Label Pecahan"
              >
                <Tag className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">Label</span>
              </button>

              <button
                type="button"
                onClick={() => setShowMathSteps(!showMathSteps)}
                className={`rounded-xl px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                  showMathSteps ? 'bg-emerald-700 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
                title="Tampilkan Langkah Matematika"
              >
                Langkah
              </button>

              <div className="hidden xl:flex items-center gap-0.5 border-l border-slate-200 pl-1">
                {CAMERA_PRESETS.map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => setCameraPreset(cam.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer ${
                      cameraPreset === cam.id ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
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
                onClick={resetDesk}
                className="rounded-xl p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Reset Meja"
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
        <aside className="no-print fixed right-3 z-25 flex items-start gap-1.5" style={{ top: sheetTop }}>
          {inspectorOpen && <span className="paper-tape" aria-hidden="true" />}
          {!inspectorOpen ? (
            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="frosted-hud flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Panel Langkah</span>
            </button>
          ) : (
            <div
              className="notebook-sheet w-80 sm:w-[340px] px-4 pb-4 overflow-y-auto"
              style={{ maxHeight: `calc(100vh - ${sheetTop}px - 84px)` }}
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                    {activeModule === 'addsub' && 'Modul 1 • Meja Pita & Keping'}
                    {activeModule === 'multiply' &&
                      (multiplySubLab === 'scale' ? 'Modul 2A • Gandakan Pecahan' : 'Modul 2B • Ambil Bagian')}
                    {activeModule === 'divide' &&
                      (divideSubLab === 'partitive' ? 'Modul 3A • Bagi Rata Loyang' : 'Modul 3B • Tuang Takaran')}
                    {activeModule === 'decimal' &&
                      (decimalSubLab === 'converter' ? 'Modul 4A • Mesin Persepuluhan' : 'Modul 4B • Garis Bilangan')}
                  </div>
                  <h2 className="font-hand text-[19px] font-bold text-slate-800 leading-tight">
                    {activeModule === 'addsub' && 'Penjumlahan & Pengurangan'}
                    {activeModule === 'multiply' && 'Perkalian Pecahan × Asli'}
                    {activeModule === 'divide' && 'Pembagian Pecahan & Asli'}
                    {activeModule === 'decimal' &&
                      (decimalSubLab === 'converter' ? 'Nilai Tempat Persepuluhan' : 'Bandingkan & Urutkan')}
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
              {activeModule === 'addsub' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
                    <div className="flex items-center justify-between font-bold text-slate-800">
                      <span>Pecahan A (Biru):</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setFracA({ ...fracA, num: Math.max(1, fracA.num - 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-10 text-center">
                          {fracA.num}/{fracA.den}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFracA({ ...fracA, num: Math.min(fracA.den, fracA.num + 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                        <span className="text-slate-400">penyebut</span>
                        <button
                          type="button"
                          onClick={() => {
                            const d = Math.max(2, fracA.den - 1);
                            setFracA({ num: Math.min(fracA.num, d), den: d });
                          }}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() => setFracA({ ...fracA, den: Math.min(12, fracA.den + 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between font-bold text-slate-800">
                      <span>Pecahan B (Oranye):</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setFracB({ ...fracB, num: Math.max(1, fracB.num - 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-10 text-center">
                          {fracB.num}/{fracB.den}
                        </span>
                        <button
                          type="button"
                          onClick={() => setFracB({ ...fracB, num: Math.min(fracB.den, fracB.num + 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                        <span className="text-slate-400">penyebut</span>
                        <button
                          type="button"
                          onClick={() => {
                            const d = Math.max(2, fracB.den - 1);
                            setFracB({ num: Math.min(fracB.num, d), den: d });
                          }}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() => setFracB({ ...fracB, den: Math.min(12, fracB.den + 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Common Denominator Slicer */}
                  <div className="rounded-xl border border-slate-200 p-2.5 paper-grid">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 mb-1">
                      <span>Pisau Samakan Potongan: {slicerDen} bagian</span>
                      <span className={slicerDen === commonDen ? 'text-emerald-700' : 'text-amber-700'}>
                        {slicerDen === commonDen ? 'Sejajar!' : `KPK = ${commonDen}`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={12}
                      value={slicerDen}
                      onChange={(e) => setSlicerDen(Number(e.target.value))}
                      className="w-full accent-sky-700 cursor-pointer"
                    />
                  </div>

                  {showMathSteps && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50/90 p-2.5 space-y-1 text-[11px] text-slate-800">
                      <div className="font-bold text-sky-900">Langkah Matematika:</div>
                      <div>
                        1. Soal: <strong>{formatRational(fracA)}</strong> {addSubOp === 'add' ? '+' : '−'}{' '}
                        <strong>{formatRational(fracB)}</strong>
                      </div>
                      <div>
                        2. Samakan penyebut (KPK = {commonDen}):{' '}
                        <strong>
                          {addSubCalc.scaledA.num}/{commonDen}
                        </strong>{' '}
                        {addSubOp === 'add' ? '+' : '−'}{' '}
                        <strong>
                          {addSubCalc.scaledB.num}/{commonDen}
                        </strong>
                      </div>
                      <div>
                        3. Hasil:{' '}
                        <strong>
                          {'rawSum' in addSubCalc
                            ? `${addSubCalc.rawSum.num}/${commonDen}`
                            : `${addSubCalc.rawDiff.num}/${commonDen}`}
                        </strong>{' '}
                        = <strong className="text-emerald-700">{formatMixed(addSubCalc.simplified)}</strong>
                      </div>
                      {'rawDiff' in addSubCalc && addSubCalc.rawDiff.num < 0 && (
                        <div className="rounded-lg bg-rose-50 px-2 py-1 font-bold text-rose-700">
                          Tidak cukup! {formatRational(fracA)} lebih kecil dari {formatRational(fracB)}, jadi tidak bisa diambil. Perbesar A atau kecilkan B.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* MODULE 2 INSPECTOR */}
              {activeModule === 'multiply' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
                    <div className="flex items-center justify-between font-bold">
                      <span>Bilangan Asli (n):</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setMulWhole(Math.max(1, mulWhole - 1))}
                          className="rounded border px-2 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-6 text-center">{mulWhole}</span>
                        <button
                          type="button"
                          onClick={() => setMulWhole(Math.min(12, mulWhole + 1))}
                          className="rounded border px-2 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between font-bold">
                      <span>Pecahan (a/b):</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setMulFrac({ ...mulFrac, num: Math.max(1, mulFrac.num - 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-10 text-center">
                          {mulFrac.num}/{mulFrac.den}
                        </span>
                        <button
                          type="button"
                          onClick={() => setMulFrac({ ...mulFrac, num: Math.min(mulFrac.den, mulFrac.num + 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                        <span className="text-slate-400">penyebut</span>
                        <button
                          type="button"
                          onClick={() => {
                            const d = Math.max(2, mulFrac.den - 1);
                            setMulFrac({ num: Math.min(mulFrac.num, d), den: d });
                          }}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() => setMulFrac({ ...mulFrac, den: Math.min(8, mulFrac.den + 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {showMathSteps && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 space-y-1 text-[11px] text-slate-800">
                      <div className="font-bold text-amber-950">Kartu Pola Perkalian:</div>
                      <div>
                        {multiplySubLab === 'scale'
                          ? `${mulWhole} gelas × ${formatRational(mulFrac)} L = (${mulWhole} × ${mulFrac.num})/${mulFrac.den}`
                          : `${formatRational(mulFrac)} bagian dari ${mulWhole} = (${mulFrac.num} × ${mulWhole})/${mulFrac.den}`}
                      </div>
                      <div className="font-bold text-emerald-700">
                        = {mulCalc.raw.num}/{mulCalc.raw.den} = {formatMixed(mulCalc.simplified)}
                      </div>
                      <p className="text-slate-600">
                        Penyebut tetap <strong>{mulFrac.den}</strong> karena ukuran potongan tidak berubah.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* MODULE 3 INSPECTOR */}
              {activeModule === 'divide' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
                    <div className="flex items-center justify-between font-bold">
                      <span>Pecahan (a/b):</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDivFrac({ ...divFrac, num: Math.max(1, divFrac.num - 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-10 text-center">
                          {divFrac.num}/{divFrac.den}
                        </span>
                        <button
                          type="button"
                          onClick={() => setDivFrac({ ...divFrac, num: Math.min(divFrac.den, divFrac.num + 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                        <span className="text-slate-400">penyebut</span>
                        <button
                          type="button"
                          onClick={() => {
                            const d = Math.max(2, divFrac.den - 1);
                            setDivFrac({ num: Math.min(divFrac.num, d), den: d });
                          }}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <button
                          type="button"
                          onClick={() => setDivFrac({ ...divFrac, den: Math.min(6, divFrac.den + 1) })}
                          className="rounded border px-1.5 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between font-bold">
                      <span>{divideSubLab === 'partitive' ? 'Dibagi ke (n anak):' : 'Teko Awal (n liter):'}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDivWhole(Math.max(1, divWhole - 1))}
                          className="rounded border px-2 py-0.5 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-6 text-center">{divWhole}</span>
                        <button
                          type="button"
                          onClick={() => setDivWhole(Math.min(4, divWhole + 1))}
                          className="rounded border px-2 py-0.5 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  {showMathSteps && (
                    <div className="rounded-xl border border-sky-200 bg-sky-50/90 p-2.5 space-y-1 text-[11px] text-slate-800">
                      <div className="font-bold text-sky-900">Komparator Pola Pembagian:</div>
                      {divideSubLab === 'partitive' ? (
                        <>
                          <div>
                            {formatRational(divFrac)} ÷ {divWhole} = {divFrac.num}/({divFrac.den} × {divWhole}) ={' '}
                            <strong className="text-emerald-700">{formatRational(divPartitiveCalc.simplified)}</strong>
                          </div>
                          <p className="text-slate-600">
                            Loyang terpotong makin kecil karena tiap bagian dibagi rata ke {divWhole} anak.
                          </p>
                        </>
                      ) : (
                        <>
                          <div>
                            {divWhole} ÷ {formatRational(divFrac)} ={' '}
                            <strong className="text-emerald-700">{formatMixed(divMeasureCalc.simplified)}</strong> gelas
                          </div>
                          <p className="text-slate-600">
                            Hasilnya lebih besar dari {divWhole} karena setiap 1 liter mengisi lebih dari 1 gelas kecil.
                          </p>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* MODULE 4 INSPECTOR */}
              {activeModule === 'decimal' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  {decimalSubLab === 'converter' ? (
                    <>
                      <div className="flex flex-wrap gap-1">
                        {TENTHS_FRACTION_PRESETS.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => {
                              setDecWhole(p.whole);
                              setDecFrac({ num: p.num, den: p.den });
                            }}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                              decWhole === p.whole && decFrac.num === p.num && decFrac.den === p.den
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>

                      {/* Place-Value Chart */}
                      <div className="rounded-xl border border-slate-200 p-2.5 paper-grid">
                        <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                          Tabel Nilai Tempat (Satuan , Persepuluhan)
                        </div>
                        <div className="grid grid-cols-3 text-center rounded-xl overflow-hidden border border-slate-300 bg-white">
                          <div className="p-1.5 border-r border-slate-200">
                            <div className="text-[9px] font-bold text-slate-500 uppercase">Satuan</div>
                            <div className="text-xl font-bold text-blue-700">{decConv.satuan}</div>
                          </div>
                          <div className="p-1.5 flex items-center justify-center text-2xl font-bold text-slate-500 border-r border-slate-200">
                            ,
                          </div>
                          <div className="p-1.5">
                            <div className="text-[9px] font-bold text-slate-500 uppercase">Persepuluhan</div>
                            <div className="text-xl font-bold text-teal-700">{decConv.persepuluhan}</div>
                          </div>
                        </div>
                        <div className="mt-1.5 text-[11px] font-semibold text-slate-700">
                          {decConv.isExactFactorOfTen ? (
                            <>
                              Berarti <strong>{decConv.satuan} utuh</strong> dan{' '}
                              <strong>{decConv.persepuluhan} persepuluh</strong> ({decConv.decimalId}).
                            </>
                          ) : (
                            <span className="text-amber-800">
                              Penyebut {decFrac.den} bukan faktor dari 10. Nilai pendekatan persepuluhan ≈{' '}
                              <strong>{decConv.decimalId}</strong> ({decFrac.num} ÷ {decFrac.den}).
                            </span>
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    /* Sub-Lab 4B: Bandingkan & Urutkan Desimal */
                    <>
                      <PaperDropdown
                        value={decimalContextId}
                        onChange={(v) => setDecimalContextId(v as DecimalContextId)}
                        options={Object.values(DECIMAL_CONTEXTS).map((c) => ({
                          value: c.id,
                          label: c.title,
                        }))}
                        ariaLabel="Pilih Konteks Desimal"
                        buttonClassName="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                        menuClassName="w-full"
                      />

                      {decimalContextId === 'bebas' && (
                        <div className="rounded-xl border border-slate-200 bg-white p-2 space-y-1">
                          {decimalItems.map((it) => (
                            <div key={it.id} className="flex items-center justify-between text-[11px] font-bold">
                              <span>{it.label}</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => updateDecimalItemTenths(it.id, it.valueTenths - 1)}
                                  className="rounded border px-1.5 cursor-pointer"
                                >
                                  −
                                </button>
                                <span className="w-10 text-center">{formatTenthsId(it.valueTenths)}</span>
                                <button
                                  type="button"
                                  onClick={() => updateDecimalItemTenths(it.id, it.valueTenths + 1)}
                                  className="rounded border px-1.5 cursor-pointer"
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Compare 2 numbers */}
                      <div className="rounded-xl border border-slate-200 p-2.5 paper-grid space-y-1.5">
                        <div className="text-[11px] font-bold text-slate-700">Bandingkan 2 Bilangan (&lt;, =, &gt;):</div>
                        <div className="flex items-center justify-between gap-1.5">
                          <PaperDropdown
                            value={compareIds[0]}
                            onChange={(v) => setCompareIds([v, compareIds[1]])}
                            options={decimalItems.map((i) => ({
                              value: i.id,
                              label: `${i.label} (${formatTenthsId(i.valueTenths)})`,
                            }))}
                            buttonClassName="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold"
                            menuClassName="min-w-[140px]"
                          />
                          <span className="text-lg font-extrabold text-sky-700 px-1">{compareSign}</span>
                          <PaperDropdown
                            value={compareIds[1]}
                            onChange={(v) => setCompareIds([compareIds[0], v])}
                            options={decimalItems.map((i) => ({
                              value: i.id,
                              label: `${i.label} (${formatTenthsId(i.valueTenths)})`,
                            }))}
                            buttonClassName="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold"
                            menuClassName="min-w-[140px]"
                          />
                        </div>
                        <div className="text-[10px] text-slate-600">
                          {Math.floor(itemLeft.valueTenths / 10) !== Math.floor(itemRight.valueTenths / 10)
                            ? `Bandingkan satuannya dulu: ${Math.floor(itemLeft.valueTenths / 10)} ${compareSign} ${Math.floor(itemRight.valueTenths / 10)}.`
                            : `Satuannya sama (${Math.floor(itemLeft.valueTenths / 10)}), bandingkan persepuluhannya: ${itemLeft.valueTenths % 10} ${compareSign} ${itemRight.valueTenths % 10}.`}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      {/* Bottom-Center Contextual Action Dock */}
      {!hudHidden && (
        <div className="no-print fixed bottom-3 left-1/2 -translate-x-1/2 z-25 frosted-hud flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3 py-1.5 w-max max-w-[calc(100vw-24px)]">
          {activeModule === 'addsub' && (
            <>
              <button
                type="button"
                onClick={() => setAddSubOp('add')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  addSubOp === 'add' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                Penjumlahan (+)
              </button>
              <button
                type="button"
                onClick={() => setAddSubOp('sub')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  addSubOp === 'sub' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                Pengurangan (−)
              </button>
              <button
                type="button"
                onClick={matchCommonDenominator}
                className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
              >
                Samakan Potongan (KPK {commonDen})
              </button>
              <button
                type="button"
                onClick={toggleAddSubCombine}
                className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
              >
                {addSubCombined ? 'Buka Kembali' : addSubOp === 'add' ? 'Gabungkan (+)' : 'Ambil (−)'}
              </button>
              {addSubCombined && (
                <button
                  type="button"
                  onClick={toggleAddSubSimplify}
                  className="rounded-xl bg-sky-700 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  {addSubSimplified ? 'Bentuk Awal' : 'Sederhanakan'}
                </button>
              )}
            </>
          )}

          {activeModule === 'multiply' && (
            <>
              <button
                type="button"
                onClick={() => setMultiplySubLab('scale')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  multiplySubLab === 'scale' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                2A. Gandakan (n × a/b)
              </button>
              <button
                type="button"
                onClick={() => setMultiplySubLab('part_of_set')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  multiplySubLab === 'part_of_set' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                2B. Ambil Bagian (a/b × n)
              </button>
              {multiplySubLab === 'scale' ? (
                <button
                  type="button"
                  onClick={() => setMulPoured(!mulPoured)}
                  className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  {mulPoured ? 'Pisah ke Gelas Awal' : 'Tuang Gabungkan'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMulGrouped(!mulGrouped)}
                  className="rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  {mulGrouped ? 'Reset Kelompok' : `Bagi ke ${mulFrac.den} Kelompok`}
                </button>
              )}
            </>
          )}

          {activeModule === 'divide' && (
            <>
              <button
                type="button"
                onClick={() => setDivideSubLab('partitive')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  divideSubLab === 'partitive' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                3A. Bagi Rata (a/b ÷ n)
              </button>
              <button
                type="button"
                onClick={() => setDivideSubLab('measurement')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  divideSubLab === 'measurement' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                3B. Tuang Gelas (n ÷ a/b)
              </button>
              {divideSubLab === 'partitive' ? (
                <button
                  type="button"
                  onClick={() => setDivCrossSliced(!divCrossSliced)}
                  className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  {divCrossSliced ? 'Reset Irisan' : `Iris Silang (${divWhole} Baris)`}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={pourNextCup}
                    className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                  >
                    Tuang 1 Gelas
                  </button>
                  <button
                    type="button"
                    onClick={pourAllCups}
                    className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                  >
                    Tuang Semua
                  </button>
                  <button
                    type="button"
                    onClick={resetCups}
                    className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </>
              )}
            </>
          )}

          {activeModule === 'decimal' && (
            <>
              <button
                type="button"
                onClick={() => setDecimalSubLab('converter')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  decimalSubLab === 'converter' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                4A. Ubah ke Persepuluhan
              </button>
              <button
                type="button"
                onClick={() => setDecimalSubLab('numberline')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  decimalSubLab === 'numberline' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                4B. Garis Bilangan
              </button>
              {decimalSubLab === 'converter' ? (
                <button
                  type="button"
                  onClick={() => setConvertedToTenths(!convertedToTenths)}
                  className="rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  {convertedToTenths ? 'Bentuk Pecahan Awal' : 'Ubah ke 10 Kolom (Persepuluhan)'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setDecimalSortOrder('asc')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      decimalSortOrder === 'asc' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-300'
                    }`}
                  >
                    Urutkan: Terkecil → Terbesar
                  </button>
                  <button
                    type="button"
                    onClick={() => setDecimalSortOrder('desc')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      decimalSortOrder === 'desc' ? 'bg-sky-700 text-white' : 'bg-white border border-slate-300'
                    }`}
                  >
                    Terbesar → Terkecil
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Paper Notes & Export Modal */}
      {noteModalOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 backdrop-blur-[2px] p-4"
          onClick={() => setNoteModalOpen(false)}
        >
          <div
            className="frosted-hud relative w-full max-w-xl rounded-2xl p-5 max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700">
                  Kartu Catatan Eksplorasi • Matematika Kelas VI SD
                </div>
                <h3 className="font-hand text-2xl font-bold text-slate-900 leading-tight">
                  Ringkasan Eksperimen Pecahan &amp; Desimal
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 rounded-2xl border border-slate-200 p-3.5 paper-grid space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-600">Modul 1 (Tambah/Kurang)</span>
                <span className="font-bold text-slate-900">
                  {formatRational(fracA)} {addSubOp === 'add' ? '+' : '−'} {formatRational(fracB)} ={' '}
                  {formatMixed(addSubCalc.simplified)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-slate-600">Modul 2 (Perkalian)</span>
                <span className="font-bold text-slate-900">
                  {mulWhole} × {formatRational(mulFrac)} = {formatMixed(mulCalc.simplified)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-slate-600">Modul 3 (Pembagian)</span>
                <span className="font-bold text-slate-900">
                  {divideSubLab === 'partitive'
                    ? `${formatRational(divFrac)} ÷ ${divWhole} = ${formatRational(divPartitiveCalc.simplified)}`
                    : `${divWhole} ÷ ${formatRational(divFrac)} = ${formatMixed(divMeasureCalc.simplified)}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-slate-600">Modul 4 (Desimal)</span>
                <span className="font-bold text-slate-900">
                  {decWhole > 0 ? `${decWhole} ` : ''}
                  {formatRational(decFrac)} = {decConv.decimalId}
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              <label className="block text-xs font-bold text-slate-700">Catatan Temuan Siswa:</label>
              <textarea
                rows={2}
                value={studentNote}
                onChange={(e) => setStudentNote(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs text-slate-800"
              />
              <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportPng}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Unduh PNG</span>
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
      )}
    </>
  );
};
