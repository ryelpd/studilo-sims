import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Droplets,
  Flame,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import {
  FOOD_ITEMS,
  GENERATED_ASSETS,
  NUTRIENT_GROUPS,
  REAGENTS,
  type FoodItem,
  type NutrientGroupId,
  type ReagentId,
} from "../data/digestiveData";
import {
  evaluatePlateBalance,
  evaluateReagentTest,
  type FoodTestRecord,
} from "../logic/simulationEngine";
import { FoodIllustration } from "../components/FoodIllustration";

export type NutritionSubMode = "piring" | "reagen";

interface NutritionLabModuleProps {
  subMode: NutritionSubMode;
  plateFoodIds: string[];
  onTogglePlateFood: (foodId: string) => void;
  onClearPlate: () => void;
  selectedFoodId: string;
  onSelectFood: (foodId: string) => void;
  testRecords: FoodTestRecord[];
  onRecordTest: (record: FoodTestRecord) => void;
  onClearTests: () => void;
  inspectorOpen: boolean;
}

interface PlateLayerPlacement {
  left: number;
  top: number;
  sizePct: number;
  rotateDeg: number;
  zIndex: number;
}

const QUADRANT_SLOTS: Record<
  FoodItem["plateSection"],
  PlateLayerPlacement[]
> = {
  pokok: [
    { left: 32, top: 38, sizePct: 33, rotateDeg: -4, zIndex: 12 },
    { left: 26, top: 45, sizePct: 29, rotateDeg: 10, zIndex: 13 },
  ],
  lauk: [
    { left: 58, top: 37, sizePct: 30, rotateDeg: 6, zIndex: 14 },
    { left: 52, top: 47, sizePct: 27, rotateDeg: -8, zIndex: 15 },
    { left: 62, top: 48, sizePct: 26, rotateDeg: 12, zIndex: 16 },
    { left: 46, top: 33, sizePct: 25, rotateDeg: -10, zIndex: 17 },
  ],
  sayur: [
    { left: 33, top: 66, sizePct: 33, rotateDeg: 5, zIndex: 18 },
    { left: 43, top: 72, sizePct: 28, rotateDeg: -7, zIndex: 19 },
  ],
  buah: [
    { left: 59, top: 65, sizePct: 30, rotateDeg: -6, zIndex: 20 },
    { left: 50, top: 61, sizePct: 27, rotateDeg: 9, zIndex: 21 },
    { left: 64, top: 56, sizePct: 26, rotateDeg: -10, zIndex: 22 },
  ],
  minuman: [
    { left: 86, top: 20, sizePct: 24, rotateDeg: 0, zIndex: 25 },
    { left: 86, top: 45, sizePct: 22, rotateDeg: 0, zIndex: 26 },
  ],
};

export const NutritionLabModule: React.FC<NutritionLabModuleProps> = ({
  subMode,
  plateFoodIds,
  onTogglePlateFood,
  onClearPlate,
  selectedFoodId,
  onSelectFood,
  testRecords,
  onRecordTest,
  onClearTests,
  inspectorOpen,
}) => {
  const [activeReagent, setActiveReagent] = useState<ReagentId>("lugol");
  const [isHeated, setIsHeated] = useState(false);
  const [isDropping, setIsDropping] = useState(false);
  const [draggedFoodId, setDraggedFoodId] = useState<string | null>(null);
  const [draggedReagentId, setDraggedReagentId] = useState<ReagentId | null>(null);
  const [lastResult, setLastResult] = useState<ReturnType<typeof evaluateReagentTest> | null>(
    null
  );
  const [plateImgError, setPlateImgError] = useState(false);

  const selectedFood: FoodItem = useMemo(
    () => FOOD_ITEMS.find((f) => f.id === selectedFoodId) ?? FOOD_ITEMS[0],
    [selectedFoodId]
  );

  const plateSummary = useMemo(
    () => evaluatePlateBalance(plateFoodIds),
    [plateFoodIds]
  );

  const platedLayers = useMemo(() => {
    const counters: Record<FoodItem["plateSection"], number> = {
      pokok: 0,
      lauk: 0,
      sayur: 0,
      buah: 0,
      minuman: 0,
    };
    return plateFoodIds
      .map((id) => FOOD_ITEMS.find((f) => f.id === id))
      .filter((f): f is FoodItem => Boolean(f))
      .map((item) => {
        const idx = counters[item.plateSection];
        counters[item.plateSection] = idx + 1;
        const slots = QUADRANT_SLOTS[item.plateSection];
        const placement = slots[idx % slots.length];
        return { item, placement };
      });
  }, [plateFoodIds]);

  const primaryNutrient = NUTRIENT_GROUPS[selectedFood.primaryNutrient];

  const runReagentDrop = (reagentOverride?: ReagentId) => {
    const reagentToUse = reagentOverride ?? activeReagent;
    setActiveReagent(reagentToUse);
    setIsDropping(true);
    const result = evaluateReagentTest(
      selectedFood.id,
      reagentToUse,
      reagentToUse === "benedict" ? isHeated : false
    );
    setLastResult(result);

    window.setTimeout(() => {
      setIsDropping(false);
      onRecordTest({
        ...result,
        id: `${selectedFood.id}-${reagentToUse}-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }),
      });
    }, 360);
  };

  const handlePlateDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/food-id") || draggedFoodId;
    if (id && !plateFoodIds.includes(id)) {
      onTogglePlateFood(id);
      onSelectFood(id);
    }
    setDraggedFoodId(null);
  };

  const handleTubeDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const rId = (e.dataTransfer.getData("text/reagent-id") || draggedReagentId) as ReagentId | "";
    if (rId && rId in REAGENTS) {
      runReagentDrop(rId as ReagentId);
    }
    setDraggedReagentId(null);
  };

  const allNutrientOrder: NutrientGroupId[] = [
    "karbohidrat",
    "protein",
    "lemak",
    "vitamin",
    "mineral",
    "air",
  ];

  const activeTubeColor =
    lastResult && lastResult.foodId === selectedFood.id && lastResult.reagentId === activeReagent
      ? lastResult.resultColorHex
      : "#E2E8F0";

  return (
    <div className="relative h-full w-full overflow-hidden">
      {/* Main Fullscreen 2D Canvas Stage */}
      <div
        className={`h-full w-full overflow-y-auto lab-scroll pt-20 pb-24 px-5 md:px-8 transition-[padding] duration-200 ${
          inspectorOpen ? "lg:pr-[360px]" : "lg:pr-8"
        }`}
      >
        {subMode === "piring" ? (
          <div className="mx-auto max-w-5xl flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-teal-700">
                  Modul 1 · Stasiun 1A · Pemindai Nutrisi Piring (Nano Banana 3 Layered PNG)
                </p>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                  Rakit Menu Isi Piringku &amp; Pindai 6 Nutrisi
                </h1>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-slate-900 tabular-nums">
                  {plateSummary.balanceLabel}
                </p>
                <p className="text-xs text-slate-500">
                  Seret atau klik bahan makanan untuk melapiskannya di atas piring
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Multi-Layer Realistic Isi Piringku Composer */}
              <div className="xl:col-span-6 flex flex-col items-center">
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handlePlateDrop}
                  data-testid="isi-piringku-plate"
                  className="relative w-full max-w-[440px] aspect-[5/4] rounded-3xl bg-gradient-to-br from-[#F8FAFC] via-white to-[#F1F5F9] border border-slate-200/90 shadow-sm overflow-hidden"
                >
                  {/* Layer 0A: Ceramic Dinner Plate Base (positioned nicely on left-center) */}
                  <div className="absolute left-[4%] top-[7%] w-[78%] aspect-square pointer-events-none select-none">
                    {!plateImgError ? (
                      <img
                        src={GENERATED_ASSETS.plateHero}
                        alt="Piring laboratorium Isi Piringku"
                        referrerPolicy="no-referrer"
                        onError={() => setPlateImgError(true)}
                        className="w-full h-full object-contain mix-blend-multiply"
                      />
                    ) : (
                      <div className="w-full h-full rounded-full border-4 border-slate-200 bg-white shadow-inner" />
                    )}
                  </div>

                  {/* Layer 0B: Drink Coaster beside plate (top-right) */}
                  <div
                    aria-hidden="true"
                    className="absolute right-[4%] top-[8%] w-[21%] aspect-square rounded-full border border-dashed border-slate-300/90 bg-white/70 flex items-center justify-center pointer-events-none"
                  >
                    <span className="text-[10px] font-medium text-slate-400">
                      Gelas
                    </span>
                  </div>

                  {/* Subtle quadrant educational labels along outer tabletop edge */}
                  <span className="absolute top-2.5 left-4 text-[10px] font-semibold text-slate-400 pointer-events-none">
                    Makanan Pokok
                  </span>
                  <span className="absolute top-2.5 left-[48%] text-[10px] font-semibold text-slate-400 pointer-events-none">
                    Lauk Protein
                  </span>
                  <span className="absolute bottom-2.5 left-4 text-[10px] font-semibold text-slate-400 pointer-events-none">
                    Sayur &amp; Serat
                  </span>
                  <span className="absolute bottom-2.5 right-4 text-[10px] font-semibold text-slate-400 pointer-events-none">
                    Buah &amp; Lemak Sehat
                  </span>

                  {/* Layers 1..N: True Transparent PNG Food Portions composited directly onto plate */}
                  {platedLayers.length === 0 ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-14 pointer-events-none">
                      <p className="text-sm font-semibold text-slate-600">
                        Piring Masih Kosong
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Pilih bahan makanan di rak kanan untuk menyusun lapisan menu Isi Piringku
                      </p>
                    </div>
                  ) : (
                    platedLayers.map(({ item, placement }) => {
                      const isSelected = selectedFoodId === item.id;
                      const isTopRow =
                        item.plateSection === "pokok" || item.plateSection === "lauk";
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectFood(item.id)}
                          aria-label={`Inspeksi ${item.name} di piring`}
                          style={{
                            left: `${placement.left}%`,
                            top: `${placement.top}%`,
                            width: `${placement.sizePct}%`,
                            zIndex: isSelected ? 35 : placement.zIndex,
                            transform: `translate(-50%, -50%) rotate(${placement.rotateDeg}deg)`,
                          }}
                          className="group absolute aspect-square p-0 bg-transparent border-0 rounded-full transition-all duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-teal-600 cursor-pointer"
                        >
                          <FoodIllustration
                            foodId={item.id}
                            alt={item.name}
                            layered
                            className={`transition-transform duration-200 ${
                              isSelected
                                ? "scale-105 drop-shadow-[0_0_12px_rgba(13,148,136,0.45)]"
                                : ""
                            }`}
                          />
                          {/* Subtle floating tooltip oriented toward outer plate rim */}
                          <span
                            style={{
                              transform: `translateX(-50%) rotate(${-placement.rotateDeg}deg)`,
                            }}
                            className={`pointer-events-none absolute ${
                              isTopRow ? "-top-3" : "-bottom-2"
                            } left-1/2 px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap shadow-xs transition-opacity duration-150 ${
                              isSelected
                                ? "opacity-100 bg-teal-800 text-white"
                                : "opacity-0 group-hover:opacity-100 bg-slate-900/90 text-white"
                            }`}
                          >
                            {item.name}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* 6 Essential Nutrients Coverage Strip */}
                <div className="w-full max-w-[440px] mt-4 grid grid-cols-3 gap-2">
                  {allNutrientOrder.map((gId) => {
                    const info = NUTRIENT_GROUPS[gId];
                    const covered = plateSummary.coveredGroups.includes(gId);
                    return (
                      <div
                        key={gId}
                        className={`px-3 py-2 rounded-xl border text-left transition-colors ${
                          covered
                            ? "bg-white border-teal-300 text-slate-900"
                            : "bg-slate-100/70 border-slate-200/80 text-slate-400"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold truncate">
                            {info.name}
                          </span>
                          {covered && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0" aria-hidden="true" />
                          )}
                        </div>
                        <p className="text-[11px] truncate mt-0.5">
                          {covered ? "Terpenuhi" : "Belum ada"}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {plateFoodIds.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearPlate}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-red-600 transition-colors px-3 py-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Kosongkan Piring
                  </button>
                )}
              </div>

              {/* Food Shelf Grid (14 items) */}
              <div className="xl:col-span-6">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Rak Bahan Makanan Laboratorium ({FOOD_ITEMS.length} Sampel)
                  </h2>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {plateFoodIds.length} di piring
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {FOOD_ITEMS.map((item) => {
                    const onPlate = plateFoodIds.includes(item.id);
                    const isSelected = selectedFoodId === item.id;
                    const group = NUTRIENT_GROUPS[item.primaryNutrient];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          setDraggedFoodId(item.id);
                          e.dataTransfer.setData("text/food-id", item.id);
                        }}
                        onClick={() => {
                          onSelectFood(item.id);
                          onTogglePlateFood(item.id);
                        }}
                        aria-pressed={onPlate}
                        className={`group text-left p-2.5 rounded-xl border transition-all duration-150 focus-visible:outline-2 focus-visible:outline-teal-600 ${
                          onPlate
                            ? "bg-teal-50/70 border-teal-400 shadow-xs"
                            : isSelected
                              ? "bg-white border-slate-400"
                              : "bg-white border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <FoodIllustration foodId={item.id} size={34} className="shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {group.name}
                            </p>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                              onPlate
                                ? "bg-teal-600 text-white"
                                : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"
                            }`}
                            aria-hidden="true"
                          >
                            {onPlate ? <X className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Stasiun 1B — Meja Uji Reagen Virtual */
          <div className="mx-auto max-w-5xl flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-teal-700">
                  Modul 1 · Stasiun 1B · Meja Uji Reagen Virtual
                </p>
                <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 mt-1">
                  Uji Kandungan Nutrisi dengan Reagen Kimia
                </h1>
              </div>
              <p className="text-xs text-slate-500 max-w-sm text-right">
                Pilih sampel makanan, lalu seret pipet reagen ke tabung reaksi atau klik tombol teteskan untuk mengamati reaksi warna.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Interactive Lab Bench */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <FoodIllustration foodId={selectedFood.id} size={40} />
                    <div>
                      <p className="text-xs text-slate-500">Sampel Ekstrak Aktif</p>
                      <h2 className="text-base font-bold text-slate-900">
                        {selectedFood.name}
                      </h2>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label htmlFor="food-sample-select" className="sr-only">
                      Pilih Sampel Makanan
                    </label>
                    <select
                      id="food-sample-select"
                      value={selectedFood.id}
                      onChange={(e) => {
                        onSelectFood(e.target.value);
                        setLastResult(null);
                      }}
                      className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-800 focus:outline-2 focus:outline-teal-600"
                    >
                      {FOOD_ITEMS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Reagent Bottles / Pipettes */}
                <div className="mt-4">
                  <p className="text-xs font-medium text-slate-600 mb-2">
                    1. Pilih atau seret reagen ke area uji:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(Object.keys(REAGENTS) as ReagentId[]).map((rId) => {
                      const r = REAGENTS[rId];
                      const active = activeReagent === rId;
                      return (
                        <button
                          key={rId}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            setDraggedReagentId(rId);
                            e.dataTransfer.setData("text/reagent-id", rId);
                          }}
                          onClick={() => {
                            setActiveReagent(rId);
                            setLastResult(null);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-colors ${
                            active
                              ? "bg-teal-50/70 border-teal-500 text-slate-900"
                              : "bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-white"
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-3 h-3 rounded-full border border-slate-900/20 shrink-0"
                              style={{ backgroundColor: r.initialColorHex }}
                            />
                            <span className="text-xs font-semibold truncate">
                              {r.name.split(" ")[0]}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 truncate">
                            Uji {r.targetNutrient.split(" ")[0]}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Test Tube / Grease Paper Stage */}
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleTubeDrop}
                  data-testid="reagent-stage"
                  className="mt-5 rounded-xl bg-[#F8FAFC] border border-dashed border-slate-300 p-5 flex flex-col sm:flex-row items-center justify-between gap-6"
                >
                  <div className="flex items-center gap-5">
                    {activeReagent === "kertas_buram" ? (
                      <div className="relative w-32 h-32 rounded-xl border-2 border-slate-400 bg-[#E6DEC8] flex flex-col items-center justify-center shadow-inner overflow-hidden">
                        <div
                          className={`w-16 h-16 rounded-full transition-all duration-300 ${
                            lastResult &&
                            lastResult.foodId === selectedFood.id &&
                            lastResult.reagentId === "kertas_buram"
                              ? lastResult.isPositive
                                ? "bg-amber-200/90 ring-4 ring-amber-300/60 shadow-[0_0_24px_rgba(251,191,36,0.75)]"
                                : "bg-[#DDD4BC]"
                              : "bg-[#DDD4BC]/60"
                          }`}
                        />
                        <span className="text-[11px] font-medium text-slate-700 mt-2">
                          Kertas Buram
                        </span>
                      </div>
                    ) : (
                      <div className="relative flex flex-col items-center">
                        {/* Pipette Dropper SVG */}
                        <svg width="112" height="168" viewBox="0 0 112 168" aria-label="Tabung Reaksi Uji Nutrisi">
                          {/* Pipette tip */}
                          <rect x="49" y="4" width="14" height="16" rx="4" fill="#334155" />
                          <polygon points="52,20 60,20 57,38 55,38" fill="#E2E8F0" stroke="#334155" strokeWidth="1.5" />
                          {isDropping && (
                            <circle
                              cx="56"
                              cy="56"
                              r="4.5"
                              fill={REAGENTS[activeReagent].initialColorHex}
                              className="animate-bounce"
                            />
                          )}
                          {/* Test tube glass */}
                          <path
                            d="M36 52 H76 V128 C76 142, 67 150, 56 150 C45 150, 36 142, 36 128 Z"
                            fill="#FFFFFF"
                            stroke="#1E293B"
                            strokeWidth="2.4"
                          />
                          {/* Liquid fill */}
                          <path
                            d="M39 92 H73 V128 C73 139, 65.5 147, 56 147 C46.5 147, 39 139, 39 128 Z"
                            fill={activeTubeColor}
                            style={{ transition: "fill 350ms ease" }}
                          />
                          {/* Glass rim */}
                          <rect x="33" y="48" width="46" height="5" rx="2.5" fill="#CBD5E1" stroke="#1E293B" strokeWidth="1.8" />
                          {/* Optional Bunsen flame */}
                          {activeReagent === "benedict" && isHeated && (
                            <path
                              d="M56 151 C49 156, 49 164, 56 167 C63 164, 63 156, 56 151 Z"
                              fill="#EA580C"
                            />
                          )}
                        </svg>
                      </div>
                    )}

                    <div className="space-y-2 max-w-xs">
                      <p className="text-xs font-medium text-slate-500">
                        Reagen aktif: <strong className="text-slate-800">{REAGENTS[activeReagent].name}</strong>
                      </p>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {REAGENTS[activeReagent].procedureTip}
                      </p>

                      {activeReagent === "benedict" && (
                        <button
                          type="button"
                          onClick={() => setIsHeated((h) => !h)}
                          aria-pressed={isHeated}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                            isHeated
                              ? "bg-orange-600 text-white border-orange-600"
                              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <Flame className="w-3.5 h-3.5" />
                          {isHeated ? "Pemanas Aktif (100°C)" : "Nyalakan Pemanas"}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => runReagentDrop()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shadow-xs"
                    >
                      <Droplets className="w-4 h-4" />
                      {activeReagent === "kertas_buram"
                        ? "Oleskan ke Kertas"
                        : "Teteskan Reagen"}
                    </button>
                  </div>
                </div>

                {/* Live Observation Result */}
                {lastResult && lastResult.foodId === selectedFood.id && (
                  <div
                    data-testid="reagent-result-banner"
                    className={`mt-4 p-3.5 rounded-xl border ${
                      lastResult.isPositive
                        ? "bg-teal-50/70 border-teal-200"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        Hasil Pengamatan: {lastResult.resultColorLabel}
                      </span>
                      <span className="text-xs font-mono font-semibold text-teal-800">
                        {lastResult.isPositive ? "POSITIF (+)" : "NEGATIF (-)"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1">
                      {lastResult.conclusion}
                    </p>
                  </div>
                )}
              </div>

              {/* Automatic Observation Table */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Tabel Hasil Uji Nutrisi
                    </h2>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Tercatat otomatis · {testRecords.length} pengamatan
                    </p>
                  </div>
                  {testRecords.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearTests}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 px-2 py-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Hapus Log
                    </button>
                  )}
                </div>

                {testRecords.length === 0 ? (
                  <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/60 px-4">
                    <p className="text-xs font-semibold text-slate-700">
                      Belum Ada Data Pengujian
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Teteskan Lugol, Benedict, Biuret, atau oleskan sampel pada Kertas Buram untuk mengisi tabel otomatis.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-[380px] overflow-y-auto lab-scroll divide-y divide-slate-100">
                    {testRecords.map((rec) => (
                      <div key={rec.id} className="py-2.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900">
                            {rec.foodName} · {rec.reagentName}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            {rec.resultColorLabel} — {rec.conclusion}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full border border-slate-900/20"
                            style={{ backgroundColor: rec.resultColorHex }}
                            aria-hidden="true"
                          />
                          <span
                            className={`text-[11px] font-mono font-semibold ${
                              rec.isPositive ? "text-teal-700" : "text-slate-500"
                            }`}
                          >
                            {rec.isPositive ? "+" : "-"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Floating Inspector Card (On-Demand & Collapsible) */}
      {inspectorOpen && (
        <aside
          aria-label="Inspektor Kartu Fungsi Nutrisi"
          className="fixed bottom-20 left-4 right-4 lg:left-auto lg:top-20 lg:bottom-24 lg:right-5 lg:w-[328px] max-h-[38vh] lg:max-h-none frosted-hud border border-slate-200/90 rounded-2xl shadow-lg p-4 overflow-y-auto lab-scroll z-20"
        >
          <p className="text-xs font-medium text-slate-500">
            Kartu Fungsi Nutrisi · {selectedFood.servingNote}
          </p>
          <div className="flex items-center gap-3 mt-2 pb-3 border-b border-slate-200/80">
            <FoodIllustration foodId={selectedFood.id} size={46} />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {selectedFood.name}
              </h3>
              <p className="text-xs font-semibold" style={{ color: primaryNutrient.colorHex }}>
                Utama: {primaryNutrient.name} · {primaryNutrient.shortRole}
              </p>
            </div>
          </div>

          <div className="mt-3 space-y-3">
            <p className="text-xs text-slate-700 leading-relaxed">
              {selectedFood.description}
            </p>

            <div className={`p-3 rounded-xl border ${primaryNutrient.surfaceClass}`}>
              <p className={`text-xs font-semibold ${primaryNutrient.textClass}`}>
                Fungsi Biologis {primaryNutrient.name}
              </p>
              <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                {primaryNutrient.biologicalFunction}
              </p>
            </div>

            {selectedFood.secondaryNutrients.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  Nutrisi Pendukung
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  {selectedFood.secondaryNutrients
                    .map(
                      (id) =>
                        `${NUTRIENT_GROUPS[id].name} (${NUTRIENT_GROUPS[id].shortRole})`
                    )
                    .join(" · ")}
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200/80">
              <p className="text-xs font-semibold text-slate-800">
                Status Keseimbangan Piring
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {plateSummary.balanceNote}
              </p>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
