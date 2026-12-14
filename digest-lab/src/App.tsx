import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Eye,
  EyeOff,
  Layers,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import {
  DIGESTIVE_STAGES,
  type ModuleId,
} from "./data/digestiveData";
import {
  DEFAULT_CARE_HABITS,
  DEFAULT_OVERRIDES,
  type CareHabits,
  type FoodTestRecord,
  type SimulationOverrides,
} from "./logic/simulationEngine";
import {
  NutritionLabModule,
  type NutritionSubMode,
} from "./modules/NutritionLabModule";
import {
  AnatomyExplorerModule,
  type AnatomyLayerFilter,
} from "./modules/AnatomyExplorerModule";
import {
  DigestionSimulatorModule,
  type SplitViewMode,
} from "./modules/DigestionSimulatorModule";
import {
  ClinicCareModule,
  type ClinicSubMode,
} from "./modules/ClinicCareModule";
import {
  ReflectionJournalModal,
  type ReflectionEntry,
} from "./components/ReflectionJournalModal";
import { NanoBananaLayerStudioModal } from "./components/NanoBananaLayerStudioModal";
import type {
  DecomposeLayersResponse,
  LayeredSvgResponse,
} from "./services/nanoBananaClient";

const STORAGE_KEYS = {
  plate: "digestilab_plate_v2",
  tests: "digestilab_tests_v1",
  visited: "digestilab_visited_v1",
  reflections: "digestilab_reflections_v1",
  studentName: "digestilab_student_v1",
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleId>("nutrisi");
  const [hudHidden, setHudHidden] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [layerStudioOpen, setLayerStudioOpen] = useState(false);

  // Module 1 state
  const [nutritionSubMode, setNutritionSubMode] =
    useState<NutritionSubMode>("piring");
  const [plateFoodIds, setPlateFoodIds] = useState<string[]>(() =>
    readStorage(STORAGE_KEYS.plate, ["nasi", "telur", "bayam", "jeruk", "air"])
  );
  const [selectedFoodId, setSelectedFoodId] = useState<string>("nasi");
  const [testRecords, setTestRecords] = useState<FoodTestRecord[]>(() =>
    readStorage(STORAGE_KEYS.tests, [])
  );

  // Module 2 state
  const [anatomyFilter, setAnatomyFilter] =
    useState<AnatomyLayerFilter>("semua");
  const [decomposedAnatomy, setDecomposedAnatomy] =
    useState<DecomposeLayersResponse | null>(null);
  const [layeredSvgAnatomy, setLayeredSvgAnatomy] =
    useState<LayeredSvgResponse | null>(null);

  // Module 3 state
  const [mealId, setMealId] = useState<string>("roti_telur_mentega");
  const [stageIndex, setStageIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [splitMode, setSplitMode] = useState<SplitViewMode>("split");
  const [overrides, setOverrides] =
    useState<SimulationOverrides>(DEFAULT_OVERRIDES);
  const [visitedStageIds, setVisitedStageIds] = useState<string[]>(() =>
    readStorage(STORAGE_KEYS.visited, ["mulut"])
  );

  // Module 4 state
  const [clinicSubMode, setClinicSubMode] =
    useState<ClinicSubMode>("gangguan");
  const [selectedDisorderId, setSelectedDisorderId] =
    useState<string>("gastritis");
  const [careHabits, setCareHabits] = useState<CareHabits>(DEFAULT_CARE_HABITS);
  const [timeLapseMonth, setTimeLapseMonth] = useState<number>(3);

  // Reflection Journal state
  const [studentName, setStudentName] = useState<string>(() =>
    readStorage(STORAGE_KEYS.studentName, "")
  );
  const [reflections, setReflections] = useState<
    Record<string, ReflectionEntry>
  >(() => readStorage(STORAGE_KEYS.reflections, {}));

  // Persist to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.plate, JSON.stringify(plateFoodIds));
    } catch {
      /* ignore quota errors */
    }
  }, [plateFoodIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.tests, JSON.stringify(testRecords));
    } catch {
      /* ignore */
    }
  }, [testRecords]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.visited, JSON.stringify(visitedStageIds));
    } catch {
      /* ignore */
    }
  }, [visitedStageIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.reflections, JSON.stringify(reflections));
    } catch {
      /* ignore */
    }
  }, [reflections]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.studentName, JSON.stringify(studentName));
    } catch {
      /* ignore */
    }
  }, [studentName]);

  // Track visited stages when user navigates Module 3
  useEffect(() => {
    if (activeModule !== "simulasi") return;
    const currentId = DIGESTIVE_STAGES[stageIndex]?.id;
    if (currentId && !visitedStageIds.includes(currentId)) {
      setVisitedStageIds((prev) => [...prev, currentId]);
    }
  }, [activeModule, stageIndex, visitedStageIds]);

  // Playback timer for Module 3 Bolus Journey
  useEffect(() => {
    if (!isPlaying || activeModule !== "simulasi") return;
    const intervalMs = Math.round(3200 / speed);
    const timer = window.setInterval(() => {
      setStageIndex((prev) => {
        if (prev >= DIGESTIVE_STAGES.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speed, activeModule]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* ignore iframe fullscreen restrictions */
    }
  };

  const handleResetActiveModule = () => {
    if (activeModule === "nutrisi") {
      setPlateFoodIds(["nasi", "telur", "bayam", "air"]);
      setSelectedFoodId("nasi");
    } else if (activeModule === "anatomi") {
      setAnatomyFilter("semua");
    } else if (activeModule === "simulasi") {
      setStageIndex(0);
      setIsPlaying(false);
      setSpeed(1);
      setSplitMode("split");
      setOverrides(DEFAULT_OVERRIDES);
    } else {
      setSelectedDisorderId("gastritis");
      setCareHabits(DEFAULT_CARE_HABITS);
      setTimeLapseMonth(3);
    }
  };

  const handleTogglePlateFood = (foodId: string) => {
    setPlateFoodIds((prev) =>
      prev.includes(foodId) ? prev.filter((id) => id !== foodId) : [...prev, foodId]
    );
  };

  const handleRecordTest = (record: FoodTestRecord) => {
    setTestRecords((prev) => [record, ...prev].slice(0, 40));
  };

  const handleToggleOverride = (key: keyof SimulationOverrides) => {
    setOverrides((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleChangeHabit = <K extends keyof CareHabits>(
    key: K,
    value: CareHabits[K]
  ) => {
    setCareHabits((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleReflectionTag = (promptId: string, tag: string) => {
    setReflections((prev) => {
      const current = prev[promptId] ?? { tags: [], note: "" };
      const tags = current.tags.includes(tag)
        ? current.tags.filter((t) => t !== tag)
        : [...current.tags, tag];
      return { ...prev, [promptId]: { ...current, tags } };
    });
  };

  const handleChangeReflectionNote = (promptId: string, note: string) => {
    setReflections((prev) => {
      const current = prev[promptId] ?? { tags: [], note: "" };
      return { ...prev, [promptId]: { ...current, note } };
    });
  };

  const moduleTabs: Array<{ id: ModuleId; label: string }> = [
    { id: "nutrisi", label: "Nutrisi" },
    { id: "anatomi", label: "Anatomi" },
    { id: "simulasi", label: "Mekanis vs Kimiawi" },
    { id: "klinik", label: "Gangguan & Perawatan" },
  ];

  return (
    <div
      data-active-module={activeModule}
      className="relative w-screen h-screen overflow-hidden lab-grid-bg text-slate-900"
    >
      {/* LAYER 0: Fullscreen 2D Interactive Canvas */}
      <main className="w-full h-full">
        {activeModule === "nutrisi" && (
          <NutritionLabModule
            subMode={nutritionSubMode}
            plateFoodIds={plateFoodIds}
            onTogglePlateFood={handleTogglePlateFood}
            onClearPlate={() => setPlateFoodIds([])}
            selectedFoodId={selectedFoodId}
            onSelectFood={setSelectedFoodId}
            testRecords={testRecords}
            onRecordTest={handleRecordTest}
            onClearTests={() => setTestRecords([])}
            inspectorOpen={!hudHidden && inspectorOpen}
          />
        )}

        {activeModule === "anatomi" && (
          <AnatomyExplorerModule
            layerFilter={anatomyFilter}
            onChangeLayerFilter={setAnatomyFilter}
            inspectorOpen={!hudHidden && inspectorOpen}
            onOpenLayerStudio={() => setLayerStudioOpen(true)}
            decomposedAnatomy={decomposedAnatomy}
            layeredSvgAnatomy={layeredSvgAnatomy}
          />
        )}

        {activeModule === "simulasi" && (
          <DigestionSimulatorModule
            mealId={mealId}
            onChangeMealId={setMealId}
            stageIndex={stageIndex}
            isPlaying={isPlaying}
            speed={speed}
            splitMode={splitMode}
            overrides={overrides}
            onToggleOverride={handleToggleOverride}
            onResetOverrides={() => setOverrides(DEFAULT_OVERRIDES)}
            visitedStageIds={visitedStageIds}
            onOpenJournal={() => setJournalOpen(true)}
            inspectorOpen={!hudHidden && inspectorOpen}
          />
        )}

        {activeModule === "klinik" && (
          <ClinicCareModule
            subMode={clinicSubMode}
            selectedDisorderId={selectedDisorderId}
            onSelectDisorder={setSelectedDisorderId}
            careHabits={careHabits}
            onChangeHabit={handleChangeHabit}
            timeLapseMonth={timeLapseMonth}
            onChangeTimeLapse={setTimeLapseMonth}
            inspectorOpen={!hudHidden && inspectorOpen}
          />
        )}
      </main>

      {/* LAYER 1: Floating HUD (Hidden cleanly in Smartboard presentation mode) */}
      {!hudHidden ? (
        <>
          {/* Top-Left Floating Module Bar */}
          <header className="fixed top-4 left-4 right-4 z-30 flex items-center justify-between gap-3 pointer-events-none">
            <div className="pointer-events-auto flex items-center gap-3 frosted-hud border border-slate-200/90 rounded-2xl px-3 py-1.5 shadow-md max-w-full overflow-x-auto lab-scroll">
              <span className="font-display text-sm font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 pl-1">
                Simulasi Nutrisi & Sistem Pencernaan Manusia
              </span>
              <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />
              <nav aria-label="Navigasi Modul DigestiLab" className="flex items-center gap-1">
                {moduleTabs.map((tab) => {
                  const active = activeModule === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveModule(tab.id)}
                      aria-current={active ? "page" : undefined}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? "bg-teal-700 text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Top-Right Floating Utility Cluster */}
            <div className="pointer-events-auto hidden md:flex items-center gap-1.5 frosted-hud border border-slate-200/90 rounded-2xl p-1.5 shadow-md shrink-0">
              <button
                type="button"
                onClick={() => setJournalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-800 whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-teal-700" />
                Jurnal Refleksi
              </button>
              <button
                type="button"
                onClick={() => setLayerStudioOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-800 whitespace-nowrap"
              >
                <Layers className="w-3.5 h-3.5 text-amber-600" />
                Studio Layer
              </button>
              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                aria-label={inspectorOpen ? "Tutup panel inspektor" : "Buka panel inspektor"}
                title={inspectorOpen ? "Tutup Inspektor" : "Buka Inspektor"}
                className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                {inspectorOpen ? (
                  <PanelRightClose className="w-4 h-4" />
                ) : (
                  <PanelRightOpen className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleResetActiveModule}
                aria-label="Reset modul aktif"
                title="Reset Modul"
                className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleToggleFullscreen}
                aria-label={isFullscreen ? "Keluar layar penuh" : "Mode layar penuh"}
                title="Layar Penuh"
                className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setHudHidden(true)}
                aria-label="Sembunyikan HUD untuk presentasi"
                title="Sembunyikan HUD"
                className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <EyeOff className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Bottom-Center Contextual Floating Dock */}
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[95vw] frosted-hud border border-slate-200/90 rounded-2xl px-2.5 py-2 shadow-lg flex items-center gap-2 overflow-x-auto lab-scroll">
            {activeModule === "nutrisi" && (
              <>
                <button
                  type="button"
                  onClick={() => setNutritionSubMode("piring")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    nutritionSubMode === "piring"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Stasiun 1A · Isi Piringku
                </button>
                <button
                  type="button"
                  onClick={() => setNutritionSubMode("reagen")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    nutritionSubMode === "reagen"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Stasiun 1B · Meja Uji Reagen
                </button>
                <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />
                <span className="text-xs text-slate-600 whitespace-nowrap px-1.5 tabular-nums">
                  {plateFoodIds.length} bahan · {testRecords.length} hasil uji
                </span>
              </>
            )}

            {activeModule === "anatomi" && (
              <>
                <span className="text-xs font-semibold text-slate-700 whitespace-nowrap px-2">
                  Lapisan Aktif:
                </span>
                <button
                  type="button"
                  onClick={() => setAnatomyFilter("saluran_pencernaan")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                    anatomyFilter === "saluran_pencernaan"
                      ? "bg-teal-700 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  Sorot Saluran
                </button>
                <button
                  type="button"
                  onClick={() => setAnatomyFilter("kelenjar_pencernaan")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                    anatomyFilter === "kelenjar_pencernaan"
                      ? "bg-amber-600 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  Sorot Kelenjar
                </button>
                <button
                  type="button"
                  onClick={() => setAnatomyFilter("semua")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap ${
                    anatomyFilter === "semua"
                      ? "bg-slate-900 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  Tampilkan Semua
                </button>
              </>
            )}

            {activeModule === "simulasi" && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (stageIndex >= DIGESTIVE_STAGES.length - 1 && !isPlaying) {
                      setStageIndex(0);
                    }
                    setIsPlaying((p) => !p);
                  }}
                  aria-label={isPlaying ? "Jeda perjalanan bolus" : "Putar perjalanan bolus"}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? "Jeda" : "Putar"}
                </button>

                <div className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg shrink-0">
                  {[0.5, 1, 2].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono font-semibold ${
                        speed === s ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                      }`}
                    >
                      {s}×
                    </button>
                  ))}
                </div>

                <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />

                {/* Organ Timeline */}
                <div className="flex items-center gap-1 shrink-0">
                  {DIGESTIVE_STAGES.map((st, idx) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        setStageIndex(idx);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        stageIndex === idx
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {st.organ}
                    </button>
                  ))}
                </div>

                <span className="h-4 w-px bg-slate-200 shrink-0" aria-hidden="true" />

                {/* Split-view toggle */}
                <div className="inline-flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg shrink-0">
                  {(
                    [
                      ["split", "Split-View"],
                      ["mekanis", "Mekanis"],
                      ["kimiawi", "Kimiawi"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSplitMode(val)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap ${
                        splitMode === val ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeModule === "klinik" && (
              <>
                <button
                  type="button"
                  onClick={() => setClinicSubMode("gangguan")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    clinicSubMode === "gangguan"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Sub-Modul 4A · 7 Gangguan Pencernaan
                </button>
                <button
                  type="button"
                  onClick={() => setClinicSubMode("perawatan")}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    clinicSubMode === "perawatan"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  Sub-Modul 4B · Simulator Perawatan
                </button>
              </>
            )}

            {/* Mobile quick access to Journal & Inspector */}
            <button
              type="button"
              onClick={() => setJournalOpen(true)}
              aria-label="Buka Jurnal Refleksi"
              className="md:hidden p-1.5 rounded-lg text-teal-700 hover:bg-slate-100 shrink-0"
            >
              <BookOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setInspectorOpen((v) => !v)}
              aria-label="Buka atau tutup inspektor"
              className="md:hidden p-1.5 rounded-lg text-slate-700 hover:bg-slate-100 shrink-0"
            >
              {inspectorOpen ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          </div>
        </>
      ) : (
        /* Clean restore HUD button when teacher hides HUD for presentation */
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          className="fixed top-4 right-4 z-40 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl frosted-hud border border-slate-300 shadow-md text-xs font-semibold text-slate-900 hover:bg-white"
        >
          <Eye className="w-4 h-4 text-teal-700" />
          Tampilkan HUD
        </button>
      )}

      {/* Guided Observation & Reflection Journal Modal */}
      <ReflectionJournalModal
        isOpen={journalOpen}
        onClose={() => setJournalOpen(false)}
        studentName={studentName}
        onChangeStudentName={setStudentName}
        visitedStageIds={visitedStageIds}
        testRecords={testRecords}
        reflections={reflections}
        onToggleTag={handleToggleReflectionTag}
        onChangeNote={handleChangeReflectionNote}
      />

      {/* Nano Banana 3 Layering Studio Modal */}
      <NanoBananaLayerStudioModal
        isOpen={layerStudioOpen}
        onClose={() => setLayerStudioOpen(false)}
        onApplyDecomposedAnatomy={(res) => {
          setDecomposedAnatomy(res);
          setActiveModule("anatomi");
        }}
        onApplyLayeredSvg={(res) => {
          setLayeredSvgAnatomy(res);
          setActiveModule("anatomi");
        }}
        existingDecomposed={decomposedAnatomy}
        existingLayeredSvg={layeredSvgAnatomy}
      />
    </div>
  );
}
