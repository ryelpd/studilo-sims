import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AnatomyElementKey,
  CompareOverlayMode,
  ModuleId,
  PiExperimentRecord,
  PiMode,
  Point2D,
  ProofSubLab,
  RealWorldScenarioId,
  ViewMode,
  computeRollMetrics,
} from '../math/circleEngine';

export type CameraPreset = 'iso' | 'front' | 'top';
export type QualityTier = 'high' | 'balanced' | 'lite';

export interface RealWorldPresetItem {
  id: string;
  name: string;
  scenario: RealWorldScenarioId;
  bike: { radiusCm: number; turns: number; targetDistanceM: number; solveMode: 'from_turns' | 'from_distance' };
  garden: { innerRadiusM: number; pathWidthM: number; costPerM2: number };
  pizza: { diamACm: number; diamBCm: number; slicesA: number; slicesB: number; priceA: number; priceB: number };
  wiper: { subMode: 'wiper' | 'clock'; outerLengthCm: number; unwipedArmCm: number; sweepAngleDeg: number };
}

const PI_RECORDS_STORAGE_KEY = 'sirkellab_pi_records_v1';
const RW_PRESETS_STORAGE_KEY = 'sirkellab_rw_presets_v1';

const DEFAULT_ELEMENTS: Record<AnatomyElementKey, boolean> = {
  pusat: true,
  jari_jari: true,
  diameter: true,
  busur: true,
  tali_busur: true,
  juring: true,
  tembereng: true,
  apotema: true,
};

const INITIAL_PI_RECORDS: PiExperimentRecord[] = [
  { id: 'seed-7', diameterCm: 7, circumferenceCm: 21.99, ratioKd: 21.991 / 7, piMode: '22/7', createdAt: 1 },
  { id: 'seed-14', diameterCm: 14, circumferenceCm: 43.98, ratioKd: 43.982 / 14, piMode: '22/7', createdAt: 2 },
];

export interface SirkelState {
  // Global view & controls
  viewMode: ViewMode;
  setViewMode: (m: ViewMode) => void;
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  piMode: PiMode;
  setPiMode: (m: PiMode) => void;
  showGrid: boolean;
  setShowGrid: (v: boolean) => void;
  showTools: boolean;
  setShowTools: (v: boolean) => void;
  hudVisible: boolean;
  setHudVisible: (v: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (v: boolean) => void;
  quality3D: QualityTier;
  setQuality3D: (q: QualityTier) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraNonce: number;
  triggerCameraReset: () => void;
  isDraggingInteractive: boolean;
  setIsDraggingInteractive: (v: boolean) => void;
  resetNonce: number;

  // Modul 1: Anatomi & 8 Unsur
  anatomyRadiusCm: number;
  setAnatomyRadiusCm: (r: number) => void;
  centerOffset: Point2D;
  setCenterOffset: (pt: Point2D) => void;
  angleADeg: number;
  setAngleADeg: (d: number) => void;
  angleBDeg: number;
  setAngleBDeg: (d: number) => void;
  radiusArmDeg: number;
  setRadiusArmDeg: (d: number) => void;
  visibleElements: Record<AnatomyElementKey, boolean>;
  toggleElement: (key: AnatomyElementKey) => void;
  setAllElements: (val: boolean) => void;
  compareOverlay: CompareOverlayMode;
  setCompareOverlay: (m: CompareOverlayMode) => void;

  // Modul 2: Keliling & Pembuktian Luas
  proofSub: ProofSubLab;
  setProofSub: (s: ProofSubLab) => void;
  rollDiameterCm: number;
  setRollDiameterCm: (d: number) => void;
  rollProgress: number;
  setRollProgress: (p: number | ((prev: number) => number)) => void;
  rollPlaying: boolean;
  setRollPlaying: (v: boolean) => void;
  startFullRoll: () => void;
  piRecords: PiExperimentRecord[];
  recordCurrentRoll: () => void;
  clearPiRecords: () => void;
  sectorRadiusCm: number;
  setSectorRadiusCm: (r: number) => void;
  sectorCount: 4 | 8 | 16 | 32 | 64;
  setSectorCount: (n: 4 | 8 | 16 | 32 | 64) => void;
  arrangeProgress: number;
  setArrangeProgress: (p: number | ((prev: number) => number)) => void;
  arrangePlaying: boolean;
  setArrangePlaying: (v: boolean) => void;
  toggleArrangeAnim: () => void;

  // Modul 3: Proporsi Sudut-Busur-Juring
  propRadiusCm: number;
  setPropRadiusCm: (r: number) => void;
  theta1Deg: number;
  setTheta1Deg: (d: number) => void;
  theta2Deg: number;
  setTheta2Deg: (d: number) => void;
  compareTwoSectors: boolean;
  setCompareTwoSectors: (v: boolean) => void;

  // Modul 4: Masalah Nyata
  realWorldScenario: RealWorldScenarioId;
  setRealWorldScenario: (s: RealWorldScenarioId) => void;
  rwPlaying: boolean;
  setRwPlaying: (v: boolean) => void;
  bikeRadiusCm: number;
  setBikeRadiusCm: (r: number) => void;
  bikeTurns: number;
  setBikeTurns: (t: number) => void;
  bikeTargetDistanceM: number;
  setBikeTargetDistanceM: (d: number) => void;
  bikeSolveMode: 'from_turns' | 'from_distance';
  setBikeSolveMode: (m: 'from_turns' | 'from_distance') => void;
  gardenInnerRadiusM: number;
  setGardenInnerRadiusM: (r: number) => void;
  gardenPathWidthM: number;
  setGardenPathWidthM: (w: number) => void;
  gardenCostPerM2: number;
  setGardenCostPerM2: (c: number) => void;
  pizzaDiamACm: number;
  setPizzaDiamACm: (d: number) => void;
  pizzaDiamBCm: number;
  setPizzaDiamBCm: (d: number) => void;
  pizzaSlicesA: number;
  setPizzaSlicesA: (s: number) => void;
  pizzaSlicesB: number;
  setPizzaSlicesB: (s: number) => void;
  pizzaPriceA: number;
  setPizzaPriceA: (p: number) => void;
  pizzaPriceB: number;
  setPizzaPriceB: (p: number) => void;
  wiperSubMode: 'wiper' | 'clock';
  setWiperSubMode: (m: 'wiper' | 'clock') => void;
  wiperOuterCm: number;
  setWiperOuterCm: (v: number) => void;
  wiperInnerCm: number;
  setWiperInnerCm: (v: number) => void;
  wiperSweepDeg: number;
  setWiperSweepDeg: (v: number) => void;
  rwPresets: RealWorldPresetItem[];
  saveCurrentRwPreset: (name: string) => void;
  loadRwPreset: (id: string) => void;

  // Global reset
  resetActiveModule: () => void;
}

const SirkelContext = createContext<SirkelState | null>(null);

function loadStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const SirkelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // User chose 3D as default startup view with instant 3D | 2D switcher
  const [viewMode, setViewMode] = useState<ViewMode>('3d');
  const [activeModule, setActiveModule] = useState<ModuleId>('unsur');
  const [piMode, setPiMode] = useState<PiMode>('22/7');
  const [showGrid, setShowGrid] = useState(true);
  const [showTools, setShowTools] = useState(false);
  const [hudVisible, setHudVisible] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [quality3D, setQuality3D] = useState<QualityTier>('high');
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [isDraggingInteractive, setIsDraggingInteractive] = useState(false);
  const [resetNonce, setResetNonce] = useState(0);

  // Modul 1
  const [anatomyRadiusCm, setAnatomyRadiusCm] = useState(10);
  const [centerOffset, setCenterOffset] = useState<Point2D>({ x: 0, y: 0 });
  const [angleADeg, setAngleADeg] = useState(32);
  const [angleBDeg, setAngleBDeg] = useState(142);
  const [radiusArmDeg, setRadiusArmDeg] = useState(-38);
  const [visibleElements, setVisibleElements] = useState<Record<AnatomyElementKey, boolean>>(DEFAULT_ELEMENTS);
  const [compareOverlay, setCompareOverlay] = useState<CompareOverlayMode>('none');

  // Modul 2
  const [proofSub, setProofSub] = useState<ProofSubLab>('keliling');
  const [rollDiameterCm, setRollDiameterCm] = useState(14);
  const [rollProgress, setRollProgress] = useState(0);
  const [rollPlaying, setRollPlaying] = useState(false);
  const [piRecords, setPiRecords] = useState<PiExperimentRecord[]>(() =>
    loadStoredJson<PiExperimentRecord[]>(PI_RECORDS_STORAGE_KEY, INITIAL_PI_RECORDS),
  );
  const [sectorRadiusCm, setSectorRadiusCm] = useState(10);
  const [sectorCount, setSectorCount] = useState<4 | 8 | 16 | 32 | 64>(16);
  const [arrangeProgress, setArrangeProgress] = useState(0);
  const [arrangePlaying, setArrangePlaying] = useState(false);

  // Modul 3
  const [propRadiusCm, setPropRadiusCm] = useState(14);
  const [theta1Deg, setTheta1Deg] = useState(90);
  const [theta2Deg, setTheta2Deg] = useState(45);
  const [compareTwoSectors, setCompareTwoSectors] = useState(false);

  // Modul 4
  const [realWorldScenario, setRealWorldScenario] = useState<RealWorldScenarioId>('roda_sepeda');
  const [rwPlaying, setRwPlaying] = useState(true);
  const [bikeRadiusCm, setBikeRadiusCm] = useState(35);
  const [bikeTurns, setBikeTurns] = useState(5);
  const [bikeTargetDistanceM, setBikeTargetDistanceM] = useState(11);
  const [bikeSolveMode, setBikeSolveMode] = useState<'from_turns' | 'from_distance'>('from_turns');
  const [gardenInnerRadiusM, setGardenInnerRadiusM] = useState(7);
  const [gardenPathWidthM, setGardenPathWidthM] = useState(3.5);
  const [gardenCostPerM2, setGardenCostPerM2] = useState(120000);
  const [pizzaDiamACm, setPizzaDiamACm] = useState(20);
  const [pizzaDiamBCm, setPizzaDiamBCm] = useState(40);
  const [pizzaSlicesA, setPizzaSlicesA] = useState(8);
  const [pizzaSlicesB, setPizzaSlicesB] = useState(8);
  const [pizzaPriceA, setPizzaPriceA] = useState(65000);
  const [pizzaPriceB, setPizzaPriceB] = useState(125000);
  const [wiperSubMode, setWiperSubMode] = useState<'wiper' | 'clock'>('wiper');
  const [wiperOuterCm, setWiperOuterCm] = useState(42);
  const [wiperInnerCm, setWiperInnerCm] = useState(14);
  const [wiperSweepDeg, setWiperSweepDeg] = useState(120);
  const [rwPresets, setRwPresets] = useState<RealWorldPresetItem[]>(() =>
    loadStoredJson<RealWorldPresetItem[]>(RW_PRESETS_STORAGE_KEY, []),
  );

  // Sync localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(PI_RECORDS_STORAGE_KEY, JSON.stringify(piRecords));
    } catch {
      // Ignore storage quota errors
    }
  }, [piRecords]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RW_PRESETS_STORAGE_KEY, JSON.stringify(rwPresets));
    } catch {
      // Ignore storage quota errors
    }
  }, [rwPresets]);

  // Smooth RAF loop for 2D & 3D shared progress states when playing in 2D (3D also drives smoothly, so only 1 loop runs)
  useEffect(() => {
    if (!rollPlaying && !arrangePlaying) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (rollPlaying) {
        setRollProgress((prev) => {
          const next = prev + dt * 0.42;
          if (next >= 1) {
            setRollPlaying(false);
            return 1;
          }
          return next;
        });
      }
      if (arrangePlaying) {
        setArrangeProgress((prev) => {
          const next = prev + dt * 0.55;
          if (next >= 1) {
            setArrangePlaying(false);
            return 1;
          }
          return next;
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [rollPlaying, arrangePlaying]);

  const setCameraPreset = useCallback((p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraNonce((n) => n + 1);
  }, []);

  const triggerCameraReset = useCallback(() => {
    setCameraNonce((n) => n + 1);
  }, []);

  const toggleElement = useCallback((key: AnatomyElementKey) => {
    setVisibleElements((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const setAllElements = useCallback((val: boolean) => {
    setVisibleElements({
      pusat: val,
      jari_jari: val,
      diameter: val,
      busur: val,
      tali_busur: val,
      juring: val,
      tembereng: val,
      apotema: val,
    });
  }, []);

  const startFullRoll = useCallback(() => {
    setRollProgress(0);
    setRollPlaying(true);
  }, []);

  const recordCurrentRoll = useCallback(() => {
    const m = computeRollMetrics(rollDiameterCm, 1, piMode);
    setPiRecords((prev) => [
      {
        id: `rec-${Date.now()}`,
        diameterCm: m.diameterCm,
        circumferenceCm: Number(m.circumferenceTrueCm.toFixed(2)),
        ratioKd: Number(m.ratioKd.toFixed(5)),
        piMode,
        createdAt: Date.now(),
      },
      ...prev.slice(0, 11),
    ]);
  }, [rollDiameterCm, piMode]);

  const clearPiRecords = useCallback(() => {
    setPiRecords([]);
  }, []);

  const toggleArrangeAnim = useCallback(() => {
    if (arrangePlaying) {
      setArrangePlaying(false);
      return;
    }
    if (arrangeProgress >= 0.99) {
      setArrangeProgress(0);
      return;
    }
    setArrangePlaying(true);
  }, [arrangePlaying, arrangeProgress]);

  const saveCurrentRwPreset = useCallback(
    (name: string) => {
      const cleanName = name.trim() || `Preset ${rwPresets.length + 1}`;
      const item: RealWorldPresetItem = {
        id: `rw-${Date.now()}`,
        name: cleanName,
        scenario: realWorldScenario,
        bike: {
          radiusCm: bikeRadiusCm,
          turns: bikeTurns,
          targetDistanceM: bikeTargetDistanceM,
          solveMode: bikeSolveMode,
        },
        garden: {
          innerRadiusM: gardenInnerRadiusM,
          pathWidthM: gardenPathWidthM,
          costPerM2: gardenCostPerM2,
        },
        pizza: {
          diamACm: pizzaDiamACm,
          diamBCm: pizzaDiamBCm,
          slicesA: pizzaSlicesA,
          slicesB: pizzaSlicesB,
          priceA: pizzaPriceA,
          priceB: pizzaPriceB,
        },
        wiper: {
          subMode: wiperSubMode,
          outerLengthCm: wiperOuterCm,
          unwipedArmCm: wiperInnerCm,
          sweepAngleDeg: wiperSweepDeg,
        },
      };
      setRwPresets((prev) => [item, ...prev.slice(0, 9)]);
    },
    [
      rwPresets.length,
      realWorldScenario,
      bikeRadiusCm,
      bikeTurns,
      bikeTargetDistanceM,
      bikeSolveMode,
      gardenInnerRadiusM,
      gardenPathWidthM,
      gardenCostPerM2,
      pizzaDiamACm,
      pizzaDiamBCm,
      pizzaSlicesA,
      pizzaSlicesB,
      pizzaPriceA,
      pizzaPriceB,
      wiperSubMode,
      wiperOuterCm,
      wiperInnerCm,
      wiperSweepDeg,
    ],
  );

  const loadRwPreset = useCallback(
    (id: string) => {
      const found = rwPresets.find((p) => p.id === id);
      if (!found) return;
      setRealWorldScenario(found.scenario);
      setBikeRadiusCm(found.bike.radiusCm);
      setBikeTurns(found.bike.turns);
      setBikeTargetDistanceM(found.bike.targetDistanceM);
      setBikeSolveMode(found.bike.solveMode);
      setGardenInnerRadiusM(found.garden.innerRadiusM);
      setGardenPathWidthM(found.garden.pathWidthM);
      setGardenCostPerM2(found.garden.costPerM2);
      setPizzaDiamACm(found.pizza.diamACm);
      setPizzaDiamBCm(found.pizza.diamBCm);
      setPizzaSlicesA(found.pizza.slicesA);
      setPizzaSlicesB(found.pizza.slicesB);
      setPizzaPriceA(found.pizza.priceA);
      setPizzaPriceB(found.pizza.priceB);
      setWiperSubMode(found.wiper.subMode);
      setWiperOuterCm(found.wiper.outerLengthCm);
      setWiperInnerCm(found.wiper.unwipedArmCm);
      setWiperSweepDeg(found.wiper.sweepAngleDeg);
    },
    [rwPresets],
  );

  const resetActiveModule = useCallback(() => {
    setResetNonce((n) => n + 1);
    setCameraPreset('iso');
    if (activeModule === 'unsur') {
      setAnatomyRadiusCm(10);
      setCenterOffset({ x: 0, y: 0 });
      setAngleADeg(32);
      setAngleBDeg(142);
      setRadiusArmDeg(-38);
      setVisibleElements(DEFAULT_ELEMENTS);
      setCompareOverlay('none');
    } else if (activeModule === 'keliling_luas') {
      setRollDiameterCm(14);
      setRollProgress(0);
      setRollPlaying(false);
      setSectorRadiusCm(10);
      setSectorCount(16);
      setArrangeProgress(0);
      setArrangePlaying(false);
    } else if (activeModule === 'proporsi') {
      setPropRadiusCm(14);
      setTheta1Deg(90);
      setTheta2Deg(45);
      setCompareTwoSectors(false);
    } else {
      setBikeRadiusCm(35);
      setBikeTurns(5);
      setBikeTargetDistanceM(11);
      setBikeSolveMode('from_turns');
      setGardenInnerRadiusM(7);
      setGardenPathWidthM(3.5);
      setGardenCostPerM2(120000);
      setPizzaDiamACm(20);
      setPizzaDiamBCm(40);
      setPizzaSlicesA(8);
      setPizzaSlicesB(8);
      setPizzaPriceA(65000);
      setPizzaPriceB(125000);
      setWiperSubMode('wiper');
      setWiperOuterCm(42);
      setWiperInnerCm(14);
      setWiperSweepDeg(120);
      setRwPlaying(true);
    }
  }, [activeModule, setCameraPreset]);

  return (
    <SirkelContext.Provider
      value={{
        viewMode,
        setViewMode,
        activeModule,
        setActiveModule,
        piMode,
        setPiMode,
        showGrid,
        setShowGrid,
        showTools,
        setShowTools,
        hudVisible,
        setHudVisible,
        inspectorOpen,
        setInspectorOpen,
        quality3D,
        setQuality3D,
        cameraPreset,
        setCameraPreset,
        cameraNonce,
        triggerCameraReset,
        isDraggingInteractive,
        setIsDraggingInteractive,
        resetNonce,
        anatomyRadiusCm,
        setAnatomyRadiusCm,
        centerOffset,
        setCenterOffset,
        angleADeg,
        setAngleADeg,
        angleBDeg,
        setAngleBDeg,
        radiusArmDeg,
        setRadiusArmDeg,
        visibleElements,
        toggleElement,
        setAllElements,
        compareOverlay,
        setCompareOverlay,
        proofSub,
        setProofSub,
        rollDiameterCm,
        setRollDiameterCm,
        rollProgress,
        setRollProgress,
        rollPlaying,
        setRollPlaying,
        startFullRoll,
        piRecords,
        recordCurrentRoll,
        clearPiRecords,
        sectorRadiusCm,
        setSectorRadiusCm,
        sectorCount,
        setSectorCount,
        arrangeProgress,
        setArrangeProgress,
        arrangePlaying,
        setArrangePlaying,
        toggleArrangeAnim,
        propRadiusCm,
        setPropRadiusCm,
        theta1Deg,
        setTheta1Deg,
        theta2Deg,
        setTheta2Deg,
        compareTwoSectors,
        setCompareTwoSectors,
        realWorldScenario,
        setRealWorldScenario,
        rwPlaying,
        setRwPlaying,
        bikeRadiusCm,
        setBikeRadiusCm,
        bikeTurns,
        setBikeTurns,
        bikeTargetDistanceM,
        setBikeTargetDistanceM,
        bikeSolveMode,
        setBikeSolveMode,
        gardenInnerRadiusM,
        setGardenInnerRadiusM,
        gardenPathWidthM,
        setGardenPathWidthM,
        gardenCostPerM2,
        setGardenCostPerM2,
        pizzaDiamACm,
        setPizzaDiamACm,
        pizzaDiamBCm,
        setPizzaDiamBCm,
        pizzaSlicesA,
        setPizzaSlicesA,
        pizzaSlicesB,
        setPizzaSlicesB,
        pizzaPriceA,
        setPizzaPriceA,
        pizzaPriceB,
        setPizzaPriceB,
        wiperSubMode,
        setWiperSubMode,
        wiperOuterCm,
        setWiperOuterCm,
        wiperInnerCm,
        setWiperInnerCm,
        wiperSweepDeg,
        setWiperSweepDeg,
        rwPresets,
        saveCurrentRwPreset,
        loadRwPreset,
        resetActiveModule,
      }}
    >
      {children}
    </SirkelContext.Provider>
  );
};

export function useSirkel(): SirkelState {
  const ctx = useContext(SirkelContext);
  if (!ctx) throw new Error('useSirkel must be used inside SirkelProvider');
  return ctx;
}
