import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Banknote,
  Calculator,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Hash,
  Layers,
  ListChecks,
  Maximize2,
  Printer,
  RotateCcw,
  ScanSearch,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react';
import {
  DATA_CONTEXT_PACKS,
  KOPERASI_ITEMS,
  OPERATION_PRESETS,
  PLACE_VALUE_PRESETS,
  WORD_BUILDER_CHIPS,
} from '../../data/jutaData';
import {
  buildAddTrace,
  buildDivTrace,
  buildMulTrace,
  buildSubTrace,
  sumRupiah,
} from '../../engine/operationTrace';
import {
  formatIdNumber,
  formatRupiah,
  getDigitsMap,
  getZeroPlaceholders,
  terbilangId,
  terbilangSegments,
} from '../../engine/terbilang';
import { useJuta } from '../../store/JutaContext';
import type { DataContextId, ModuleId, OperationType } from '../../types/numberLab';

const MODULE_TABS: { id: ModuleId; label: string; Icon: typeof Hash }[] = [
  { id: 'place_value', label: '1. Nilai Tempat', Icon: Hash },
  { id: 'compare_order', label: '2. Banding & Urut', Icon: ArrowUpDown },
  { id: 'compose_money', label: '3. Dekomposisi & Uang', Icon: Banknote },
  { id: 'operations', label: '4. Operasi Hitung', Icon: Calculator },
];

interface PaperDropdownOption {
  value: string;
  label: string;
}

const PaperDropdown: React.FC<{
  value: string;
  options: PaperDropdownOption[];
  onChange: (value: string) => void;
  buttonClassName?: string;
  menuClassName?: string;
  ariaLabel?: string;
}> = ({
  value,
  options,
  onChange,
  buttonClassName = 'frosted-hud rounded-2xl px-3 py-2 text-xs font-bold text-slate-800',
  menuClassName = 'min-w-[190px]',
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
          className={`frosted-hud absolute left-0 top-full mt-1.5 z-50 rounded-2xl p-1.5 shadow-lg border border-slate-200/90 max-h-64 overflow-y-auto ${menuClassName}`}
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

export const JutaHud: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    showDiskMode,
    setShowDiskMode,
    hudHidden,
    setHudHidden,
    inspectorOpen,
    setInspectorOpen,
    pvValue,
    setPvValue,
    speakCurrentNumber,
    compareSubLab,
    setCompareSubLab,
    cmpA,
    setCmpA,
    cmpB,
    setCmpB,
    runLeftToRightScan,
    dataContextId,
    setDataContextId,
    sortCards,
    showSorterNumberLine,
    setShowSorterNumberLine,
    composeSubLab,
    setComposeSubLab,
    arrowValue,
    setArrowValue,
    arrowStacked,
    setArrowStacked,
    moneyMode,
    setMoneyMode,
    targetMoney,
    setTargetMoney,
    billCounts,
    cartQuantities,
    paidCounts,
    opType,
    setOpType,
    opA,
    setOpA,
    opB,
    setOpB,
    revealedSteps,
    revealNextStep,
    setStepCount,
    resetSteps,
    resetDesk,
  } = useJuta();

  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [studentNote, setStudentNote] = useState(
    'Angka 0 di tengah bilangan (seperti 405.070) berfungsi sebagai penjaga tempat kosong agar nilai tempatnya tidak bergeser.',
  );

  const segments = useMemo(() => terbilangSegments(pvValue), [pvValue]);
  const zeros = useMemo(() => getZeroPlaceholders(pvValue), [pvValue]);
  const pvMap = useMemo(() => getDigitsMap(pvValue), [pvValue]);

  const opTrace = useMemo(() => {
    if (opType === 'add') return buildAddTrace(opA, opB);
    if (opType === 'sub') return buildSubTrace(opA, opB);
    if (opType === 'mul') return buildMulTrace(opA, opB);
    return buildDivTrace(opA, opB);
  }, [opType, opA, opB]);

  const operandA = 'dividend' in opTrace ? opTrace.dividend : opTrace.a;
  const operandB = 'divisor' in opTrace ? opTrace.divisor : opTrace.b;
  const operationSign = { add: '+', sub: '−', mul: '×', div: '÷' }[opType];
  const operationResult = 'result' in opTrace ? formatIdNumber(opTrace.result)
    : formatIdNumber(opTrace.quotient) + (opTrace.remainder ? ' sisa ' + opTrace.remainder : '');
  const equation = [formatIdNumber(operandA), operationSign, formatIdNumber(operandB), '=', operationResult].join(' ');

  const cartTotal = useMemo(
    () => KOPERASI_ITEMS.reduce((s, it) => s + (cartQuantities[it.id] ?? 0) * it.price, 0),
    [cartQuantities],
  );
  const paidTotal = useMemo(() => sumRupiah(paidCounts), [paidCounts]);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleExportJson = () => {
    const payload = {
      module_id: 'MAT-SD6-BILANGAN-CACAH-1JUTA-2D',
      place_value_state: {
        value: pvValue,
        formatted_id: formatIdNumber(pvValue),
        spoken_id: terbilangId(pvValue),
        digits_map: pvMap,
        zero_placeholders: zeros,
      },
      money_decomposition_state: {
        target_idr: targetMoney,
        bills_and_coins: Object.entries(billCounts)
          .filter(([, q]) => q > 0)
          .map(([denom, qty]) => ({ denom_idr: Number(denom), qty })),
        is_flexible_variant: true,
      },
      operation_trace_state: {
        operation: opType,
        operand_a: operandA,
        operand_b: operandB,
        remainder: 'remainder' in opTrace ? opTrace.remainder : undefined,
        result: 'result' in opTrace ? opTrace.result : opTrace.quotient,
        revealed_step_index: revealedSteps,
        total_steps: opTrace.steps.length,
      },
      student_note: studentNote,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lembar-hitung-jutalab.json';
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
    ctx.fillText('Lembar Eksplorasi Bilangan & Uang — JutaLab 2D', 60, 84);

    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`Bilangan: ${formatIdNumber(pvValue)} (${terbilangId(pvValue)})`, 60, 146);
    ctx.fillText(`Target Uang Rupiah: ${formatRupiah(targetMoney)}`, 60, 196);
    ctx.fillText('Operasi hitung: ' + equation, 60, 246);

    ctx.fillStyle = '#eef3fa';
    ctx.fillRect(60, 340, canvas.width - 120, 170);
    ctx.fillStyle = '#1c3152';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Catatan Belajar Siswa:', 84, 384);
    ctx.font = '18px sans-serif';
    ctx.fillText(studentNote.slice(0, 90), 84, 426);

    const link = document.createElement('a');
    link.download = 'lembar-hitung-jutalab.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <>
      {/* Top Floating HUD Row */}
      <div className="no-print lab-tools z-30 pointer-events-none flex flex-wrap items-start justify-between gap-2">
        {!hudHidden && (
          <nav className="pointer-events-auto flex flex-wrap items-center gap-1.5 max-w-full">
            <div className="frosted-hud lab-tabs flex items-center gap-1 rounded-2xl p-1.5 max-w-full">
              <div className="flex items-center gap-2 px-2 py-1 pr-2.5 border-r border-slate-200">
                <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs shrink-0">
                  <Banknote className="h-4 w-4" />
                </div>
                <div className="leading-tight hidden sm:block">
                  <div className="font-hand text-[15px] font-bold leading-none text-slate-900">JutaLab 2D</div>
                  <div className="text-[10px] font-medium text-slate-500">Cacah &amp; Uang 1 Juta</div>
                </div>
              </div>

              {MODULE_TABS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-label={label}
                  aria-pressed={activeModule === id}
                  onClick={() => setActiveModule(id)}
                  className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    activeModule === id ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{label}</span>
                  <span className="sm:hidden">{{place_value: 'Nilai', compare_order: 'Banding', compose_money: 'Uang', operations: 'Hitung'}[id]}</span>
                </button>
              ))}
            </div>

            {activeModule === 'operations' && (
              <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
                {(['add', 'sub', 'mul', 'div'] as OperationType[]).map((op) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => setOpType(op)}
                    className={`h-8 w-8 rounded-xl text-sm font-black cursor-pointer ${
                      opType === op ? 'bg-sky-700 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {op === 'add' ? '+' : op === 'sub' ? '−' : op === 'mul' ? '×' : '÷'}
                  </button>
                ))}
              </div>
            )}
          </nav>
        )}

        <div className="pointer-events-auto ml-auto frosted-hud flex flex-wrap items-center gap-1 rounded-2xl p-1.5 max-w-full">
          {!hudHidden && (
            <>
              <button
                type="button"
                aria-label="Lembar Hitung"
                onClick={() => setNoteModalOpen(true)}
                className="flex items-center gap-1.5 rounded-xl bg-sky-700 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-sky-800 cursor-pointer whitespace-nowrap"
              >
                <ListChecks className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Lembar Hitung</span>
              </button>

              {activeModule === 'place_value' && (
                <button
                  type="button"
                  onClick={() => speakCurrentNumber()}
                  className="flex items-center gap-1 rounded-xl bg-emerald-50 px-2 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                  title="Baca Suara Bilangan"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Baca</span>
                </button>
              )}

              {(activeModule === 'place_value' || (activeModule === 'operations' && (opType === 'add' || opType === 'sub'))) && (
                <button
                  type="button"
                  onClick={() => setShowDiskMode(!showDiskMode)}
                  className={`flex items-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-bold cursor-pointer ${
                    showDiskMode ? 'bg-sky-600 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  title="Mode Keping / Kartu Angka"
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">{showDiskMode ? 'Keping' : 'Angka'}</span>
                </button>
              )}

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
            aria-label="Fokus"
            aria-pressed={hudHidden}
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
        <aside className="no-print lab-notes z-25 flex items-start gap-1.5">
          {inspectorOpen && <span className="paper-tape" aria-hidden="true" />}
          {!inspectorOpen ? (
            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="frosted-hud flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Panel Inspektor</span>
            </button>
          ) : (
            <div className="notebook-sheet w-80 sm:w-[340px] px-4 pb-4 max-h-[calc(100vh-155px)] overflow-y-auto">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    {activeModule === 'place_value' && 'Modul 1 • Nilai Tempat & Baca-Tulis'}
                    {activeModule === 'compare_order' &&
                      (compareSubLab === 'scanner' ? 'Modul 2A • Pemindai Kiri-ke-Kanan' : 'Modul 2B • Urutkan Data')}
                    {activeModule === 'compose_money' &&
                      (composeSubLab === 'arrow_cards' ? 'Modul 3A • Kartu Panah Berlapis' : 'Modul 3B • Kasir Rupiah')}
                    {activeModule === 'operations' && 'Modul 4 • Operasi & Bersusun'}
                  </div>
                  <h2 className="font-hand text-[19px] font-bold text-slate-800 leading-tight">
                    {activeModule === 'place_value' && formatIdNumber(pvValue)}
                    {activeModule === 'compare_order' &&
                      (compareSubLab === 'scanner' ? 'Bandingkan Digit Sejajar' : 'Rak Data Nusantara')}
                    {activeModule === 'compose_money' &&
                      (composeSubLab === 'arrow_cards' ? 'Bentuk Panjang Bilangan' : 'Tukar & Belanja Koperasi')}
                    {activeModule === 'operations' && 'Catatan hitung'}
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
              {activeModule === 'place_value' && (
                <div className="place-notes mt-2.5 space-y-2.5 text-xs">
                  <div className="rounded-xl border border-slate-200 p-2.5 paper-grid space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Cara membaca
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {segments.map((seg, i) => (
                        <span
                          key={i}
                          className="rounded-lg px-2 py-0.5 text-xs font-extrabold"
                          style={{ backgroundColor: seg.bgSoft, color: seg.color }}
                        >
                          {seg.text}
                        </span>
                      ))}
                    </div>
                    {zeros.length > 0 && (
                      <div className="rounded-lg bg-amber-50 border border-amber-200 p-1.5 text-[10px] font-semibold text-amber-900">
                        Angka <strong>0</strong> menandai tempat kosong agar angka lain tetap pada posisinya.
                      </div>
                    )}
                  </div>

                  {/* Word to number chips */}
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                    <div className="text-[11px] font-bold text-slate-700 mb-1.5">
                      Susun bilangan dari kata
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {WORD_BUILDER_CHIPS.map((c) => (
                        <button
                          key={c.label}
                          type="button"
                          onClick={() => setPvValue(Math.min(1_000_000, pvValue + c.value))}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-800 hover:bg-slate-100 cursor-pointer"
                        >
                          + {c.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setPvValue(0)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[10px] font-bold text-rose-700 cursor-pointer"
                      >
                        Nolkan
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {PLACE_VALUE_PRESETS.map((p) => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setPvValue(p.value)}
                        className={`rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                          pvValue === p.value
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* MODULE 2 INSPECTOR */}
              {activeModule === 'compare_order' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  {compareSubLab === 'scanner' ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
                      <div>
                        <label className="block text-[10px] font-bold text-blue-700 mb-0.5">Bilangan A:</label>
                        <input
                          type="number"
                          min={0}
                          max={1_000_000}
                          value={cmpA}
                          onChange={(e) => setCmpA(Number(e.target.value))}
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-extrabold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-orange-700 mb-0.5">Bilangan B:</label>
                        <input
                          type="number"
                          min={0}
                          max={1_000_000}
                          value={cmpB}
                          onChange={(e) => setCmpB(Number(e.target.value))}
                          className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-extrabold"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <PaperDropdown
                        value={dataContextId}
                        onChange={(v) => setDataContextId(v as DataContextId)}
                        options={Object.values(DATA_CONTEXT_PACKS).map((d) => ({
                          value: d.id,
                          label: d.title,
                        }))}
                        ariaLabel="Pilih Konteks Data Nyata"
                        buttonClassName="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                        menuClassName="w-full"
                      />
                      <p className="text-[11px] text-slate-600">
                        Gunakan tombol panah di bawah kartu untuk mengurutkan secara manual, lalu cek posisinya di garis bilangan.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* MODULE 3 INSPECTOR */}
              {activeModule === 'compose_money' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  {composeSubLab === 'arrow_cards' ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
                      <label className="block text-[11px] font-bold text-slate-700">
                        Ubah Bilangan (0 – 999.999):
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={999_999}
                        value={arrowValue}
                        onChange={(e) => setArrowValue(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-extrabold"
                      />
                    </div>
                  ) : moneyMode === 'decompose' ? (
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 space-y-2">
                      <div className="text-[11px] font-bold text-slate-700">Pilih Nominal Target:</div>
                      <div className="flex flex-wrap gap-1">
                        {[275_500, 450_000, 785_200, 950_000].map((v) => (
                          <button
                            key={v}
                            type="button"
                            onClick={() => setTargetMoney(v)}
                            className={`rounded-lg border px-2 py-1 text-[10px] font-bold cursor-pointer ${
                              targetMoney === v ? 'bg-slate-900 text-white' : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            {formatRupiah(v)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 p-2.5 paper-grid space-y-1 text-[11px]">
                      <div className="font-bold text-slate-800">Struk Belanja Koperasi:</div>
                      <div className="flex justify-between">
                        <span>Total Belanja</span>
                        <strong>{formatRupiah(cartTotal)}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span>Dibayar</span>
                        <strong>{formatRupiah(paidTotal)}</strong>
                      </div>
                      <div className="flex justify-between border-t border-slate-300 pt-1 text-emerald-700 font-extrabold">
                        <span>Kembalian</span>
                        <span>{formatRupiah(Math.max(0, paidTotal - cartTotal))}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* MODULE 4 INSPECTOR */}
              {activeModule === 'operations' && (
                <div className="mt-2.5 space-y-2.5 text-xs">
                  <PaperDropdown
                    value={OPERATION_PRESETS.find((p) => p.op === opType && p.a === opA && p.b === opB)?.id ?? ''}
                    onChange={(id) => {
                      const p = OPERATION_PRESETS.find((x) => x.id === id);
                      if (p) {
                        setOpType(p.op);
                        setOpA(p.a);
                        setOpB(p.b);
                      }
                    }}
                    options={[
                      { value: '', label: 'Pilih Skenario Cerita...' },
                      ...OPERATION_PRESETS.map((p) => ({ value: p.id, label: p.label })),
                    ]}
                    buttonClassName="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                    menuClassName="w-full"
                  />

                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Bilangan 1</label>
                      <input
                        type="number"
                        min={1}
                        max={1_000_000}
                        value={opA}
                        onChange={(e) => setOpA(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-extrabold"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">Bilangan 2</label>
                      <input
                        type="number"
                        min={1}
                        max={1_000_000}
                        value={opB}
                        onChange={(e) => setOpB(Number(e.target.value))}
                        className="w-full rounded-lg border border-slate-300 px-2 py-1 text-xs font-extrabold"
                      />
                    </div>
                  </div>

                  {/* Step-by-Step Reveal */}
                  <div className="rounded-xl border border-slate-200 p-2.5 paper-grid space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-800">
                      <span>Langkah ({Math.min(revealedSteps, opTrace.steps.length)}/{opTrace.steps.length})</span>
                      <button
                        type="button"
                        onClick={resetSteps}
                        className="text-[10px] text-sky-700 hover:underline cursor-pointer"
                      >
                        Ulang
                      </button>
                    </div>
                    {opTrace.steps.slice(0, revealedSteps).reverse().map((st, idx) => (
                      <div key={idx} className="rounded-lg bg-white border border-slate-200 p-1.5 text-[11px]">
                        <div className="font-bold text-sky-900">{st.title}</div>
                        <div className="text-slate-700">{st.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      {/* Bottom-Center Contextual Action Dock */}
      {!hudHidden && (
        <div className="no-print lab-actions z-25 frosted-hud flex flex-wrap items-center justify-center gap-1.5 rounded-2xl px-3 py-1.5 w-max max-w-[calc(100vw-24px)]">
          {activeModule === 'place_value' && (
            <>
              <button
                type="button"
                onClick={() => setPvValue(Math.floor(Math.random() * 999_999) + 1)}
                className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Acak Bilangan Latihan</span>
              </button>
              <button
                type="button"
                onClick={() => setPvValue(405_070)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Kasus Nol (405.070)
              </button>
              <button
                type="button"
                onClick={() => speakCurrentNumber()}
                className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
              >
                Lafalkan Bilangan
              </button>
            </>
          )}

          {activeModule === 'compare_order' && (
            <>
              <button
                type="button"
                onClick={() => setCompareSubLab('scanner')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  compareSubLab === 'scanner' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                2A. Pemindai Banding
              </button>
              <button
                type="button"
                onClick={() => setCompareSubLab('sorter')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  compareSubLab === 'sorter' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                2B. Rak Data Nusantara
              </button>
              {compareSubLab === 'scanner' ? (
                <button
                  type="button"
                  onClick={runLeftToRightScan}
                  className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  <ScanSearch className="h-3.5 w-3.5" />
                  <span>Pindai dari Kiri</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => sortCards('asc')}
                    className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                  >
                    Terkecil → Terbesar
                  </button>
                  <button
                    type="button"
                    onClick={() => sortCards('desc')}
                    className="rounded-xl bg-sky-700 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                  >
                    Terbesar → Terkecil
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSorterNumberLine(!showSorterNumberLine)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {showSorterNumberLine ? 'Sembunyikan Garis' : 'Cek di Garis Bilangan'}
                  </button>
                </>
              )}
            </>
          )}

          {activeModule === 'compose_money' && (
            <>
              <button
                type="button"
                onClick={() => setComposeSubLab('arrow_cards')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  composeSubLab === 'arrow_cards' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                3A. Kartu Panah
              </button>
              <button
                type="button"
                onClick={() => setComposeSubLab('rupiah_lab')}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                  composeSubLab === 'rupiah_lab' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-300'
                }`}
              >
                3B. Kasir Rupiah
              </button>
              {composeSubLab === 'arrow_cards' ? (
                <button
                  type="button"
                  onClick={() => setArrowStacked(!arrowStacked)}
                  className="rounded-xl bg-sky-700 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
                >
                  {arrowStacked ? 'Bentangkan Kartu' : 'Tumpuk Kartu'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setMoneyMode('decompose')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      moneyMode === 'decompose' ? 'bg-emerald-700 text-white' : 'bg-white border border-slate-300'
                    }`}
                  >
                    Dekomposisi Uang
                  </button>
                  <button
                    type="button"
                    onClick={() => setMoneyMode('koperasi')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
                      moneyMode === 'koperasi' ? 'bg-amber-600 text-white' : 'bg-white border border-slate-300'
                    }`}
                  >
                    Meja Belanja Koperasi
                  </button>
                </>
              )}
            </>
          )}

          {activeModule === 'operations' && (
            <>
              <button
                type="button"
                onClick={() => setStepCount(revealedSteps - 1)}
                disabled={revealedSteps <= 1}
                className="rounded-xl px-2 py-1.5 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="button"
                onClick={revealNextStep}
                disabled={revealedSteps >= opTrace.steps.length}
                className="rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                Berikutnya
              </button>
              <button
                type="button"
                onClick={() => revealedSteps >= opTrace.steps.length ? resetSteps() : setStepCount(opTrace.steps.length)}
                className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white whitespace-nowrap cursor-pointer"
              >
                {revealedSteps >= opTrace.steps.length ? 'Ulang' : 'Buka semua'}
              </button>
              <button
                type="button"
                onClick={() => setNoteModalOpen(true)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Simpan PNG / PDF
              </button>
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
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  Lembar Langkah Hitung • Matematika Kelas VI SD
                </div>
                <h3 className="font-hand text-2xl font-bold text-slate-900 leading-tight">
                  Ringkasan Eksplorasi Bilangan &amp; Uang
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
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-slate-600">Bilangan Nilai Tempat</span>
                <span className="font-bold text-slate-900 text-right">
                  {formatIdNumber(pvValue)} ({terbilangId(pvValue)})
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-slate-600">Target Uang Rupiah</span>
                <span className="font-bold text-slate-900">{formatRupiah(targetMoney)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="font-semibold text-slate-600">Operasi Hitung</span>
                <span className="font-bold text-slate-900">
                  {equation}
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-2">
              <label className="block text-xs font-bold text-slate-700">Catatan Eksplorasi Siswa:</label>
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
