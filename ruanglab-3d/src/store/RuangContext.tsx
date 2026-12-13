import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  BaseSides,
  ModuleId,
  PiMode,
  RealWorldScenarioId,
  ScaleExperimentRecord,
  ScaleSubLab,
  SOLID_LABELS,
  SolidDims,
  SolidType,
  VolumeSubLab,
  computeScaleComparison,
} from '../math/solidEngine';

export type RenderMode = 'solid' | 'xray' | 'wire';
export type CameraPreset = 'iso' | 'front' | 'top' | 'side';

export interface RealWorldPresetItem {
  id: string;
  name: string;
  scenario: RealWorldScenarioId;
  kemasan: { shape: 'balok' | 'kubus' | 'prisma3'; p: number; l: number; t: number; lidless: boolean; costPerCm2: number };
  tenda: { mode: 'tenda' | 'atap'; b: number; h: number; p: number; s: number; t: number };
  tandon: { mode: 'tandon' | 'kaleng'; r: number; t: number; dome: boolean; fillPct: number };
  eskrim: { mode: 'topi' | 'eskrim'; r: number; t: number };
  bolaTabung: { r: number; count: 1 | 3 };
}

const SCALE_RECORDS_KEY = 'ruanglab_scale_records_v1';
const RW_PRESETS_KEY = 'ruanglab_rw_presets_v1';

const DEFAULT_DIMS: SolidDims = { s: 4, p: 6, l: 4, t: 5, a: 4, r: 3 };

function loadJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export interface RuangState {
  // Navigation & Global View
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  solid: SolidType;
  setSolid: (s: SolidType) => void;
  baseSides: BaseSides;
  setBaseSides: (n: BaseSides) => void;
  dims: SolidDims;
  setDim: (k: keyof SolidDims, val: number) => void;
  piMode: PiMode;
  setPiMode: (m: PiMode) => void;
  renderMode: RenderMode;
  setRenderMode: (r: RenderMode) => void;
  showGrid: boolean;
  setShowGrid: (v: boolean) => void;
  hudVisible: boolean;
  setHudVisible: (v: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (v: boolean) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraNonce: number;
  triggerCameraReset: () => void;

  // Modul 1: Anatomi & Unsur Istimewa
  showFaces: boolean;
  setShowFaces: (v: boolean) => void;
  showEdges: boolean;
  setShowEdges: (v: boolean) => void;
  showVertices: boolean;
  setShowVertices: (v: boolean) => void;
  showSpecial: boolean;
  setShowSpecial: (v: boolean) => void;
  showFaceDiag: boolean;
  setShowFaceDiag: (v: boolean) => void;
  showSpaceDiag: boolean;
  setShowSpaceDiag: (v: boolean) => void;
  showDiagPlane: boolean;
  setShowDiagPlane: (v: boolean) => void;
  showHeight: boolean;
  setShowHeight: (v: boolean) => void;
  showApothem: boolean;
  setShowApothem: (v: boolean) => void;
  showRadius: boolean;
  setShowRadius: (v: boolean) => void;
  showSlant: boolean;
  setShowSlant: (v: boolean) => void;
  showGreatCircle: boolean;
  setShowGreatCircle: (v: boolean) => void;

  // Modul 2: Jaring-jaring & Luas Permukaan
  unfold: number;
  setUnfold: (v: number | ((prev: number) => number)) => void;
  unfoldPlaying: boolean;
  setUnfoldPlaying: (v: boolean) => void;
  toggleUnfoldAnim: () => void;
  netPatternId: string;
  setNetPatternId: (id: string) => void;

  // Modul 3: Pembuktian & Eksperimen Volume
  volumeSub: VolumeSubLab;
  setVolumeSub: (s: VolumeSubLab) => void;
  fillProgress: number;
  setFillProgress: (v: number | ((prev: number) => number)) => void;
  fillPlaying: boolean;
  setFillPlaying: (v: boolean) => void;
  toggleFillAnim: () => void;
  pourPair: 'limas' | 'kerucut';
  setPourPair: (p: 'limas' | 'kerucut') => void;
  pourCount: number;
  pourAnim: number;
  isPouring: boolean;
  triggerPour3B: () => void;
  resetPour3B: () => void;
  archCount: number;
  archAnim: number;
  isArchPouring: boolean;
  triggerArchPour: () => void;
  resetArchPour: () => void;

  // Modul 4: Faktor Skala & Masalah Nyata
  scaleSub: ScaleSubLab;
  setScaleSub: (s: ScaleSubLab) => void;
  k: number;
  setK: (v: number) => void;
  explodeCubes: boolean;
  setExplodeCubes: (v: boolean) => void;
  scaleRecords: ScaleExperimentRecord[];
  recordScaleExperiment: () => void;
  clearScaleRecords: () => void;

  // Modul 4B scenarios
  rwScenario: RealWorldScenarioId;
  setRwScenario: (s: RealWorldScenarioId) => void;
  pkgShape: 'balok' | 'kubus' | 'prisma3';
  setPkgShape: (s: 'balok' | 'kubus' | 'prisma3') => void;
  pkgP: number;
  setPkgP: (v: number) => void;
  pkgL: number;
  setPkgL: (v: number) => void;
  pkgT: number;
  setPkgT: (v: number) => void;
  pkgLidless: boolean;
  setPkgLidless: (v: boolean) => void;
  pkgCostPerCm2: number;
  setPkgCostPerCm2: (v: number) => void;

  tentMode: 'tenda' | 'atap';
  setTentMode: (m: 'tenda' | 'atap') => void;
  tentB: number;
  setTentB: (v: number) => void;
  tentH: number;
  setTentH: (v: number) => void;
  tentP: number;
  setTentP: (v: number) => void;
  roofS: number;
  setRoofS: (v: number) => void;
  roofT: number;
  setRoofT: (v: number) => void;

  tankMode: 'tandon' | 'kaleng';
  setTankMode: (m: 'tandon' | 'kaleng') => void;
  tankR: number;
  setTankR: (v: number) => void;
  tankT: number;
  setTankT: (v: number) => void;
  tankDome: boolean;
  setTankDome: (v: boolean) => void;
  tankFillPct: number;
  setTankFillPct: (v: number) => void;

  coneMode: 'topi' | 'eskrim';
  setConeMode: (m: 'topi' | 'eskrim') => void;
  coneR: number;
  setConeR: (v: number) => void;
  coneT: number;
  setConeT: (v: number) => void;

  ballsR: number;
  setBallsR: (v: number) => void;
  ballsCount: 1 | 3;
  setBallsCount: (c: 1 | 3) => void;

  rwPresets: RealWorldPresetItem[];
  saveCurrentRwPreset: (name: string) => void;
  loadRwPreset: (id: string) => void;

  resetActiveModule: () => void;
}

const RuangContext = createContext<RuangState | null>(null);

export const RuangProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('anatomi');
  const [solid, setSolidState] = useState<SolidType>('kubus');
  const [baseSides, setBaseSides] = useState<BaseSides>(4);
  const [dims, setDims] = useState<SolidDims>(DEFAULT_DIMS);
  const [piMode, setPiMode] = useState<PiMode>('3.14');
  const [renderMode, setRenderMode] = useState<RenderMode>('solid');
  const [showGrid, setShowGrid] = useState(true);
  const [hudVisible, setHudVisible] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraNonce, setCameraNonce] = useState(0);

  // Modul 1 toggles
  const [showFaces, setShowFaces] = useState(true);
  const [showEdges, setShowEdges] = useState(true);
  const [showVertices, setShowVertices] = useState(true);
  const [showSpecial, setShowSpecial] = useState(true);
  const [showFaceDiag, setShowFaceDiag] = useState(true);
  const [showSpaceDiag, setShowSpaceDiag] = useState(true);
  const [showDiagPlane, setShowDiagPlane] = useState(true);
  const [showHeight, setShowHeight] = useState(true);
  const [showApothem, setShowApothem] = useState(true);
  const [showRadius, setShowRadius] = useState(true);
  const [showSlant, setShowSlant] = useState(true);
  const [showGreatCircle, setShowGreatCircle] = useState(true);

  // Modul 2
  const [unfold, setUnfold] = useState(0);
  const [unfoldPlaying, setUnfoldPlaying] = useState(false);
  const [netPatternId, setNetPatternId] = useState('salib');

  // Modul 3
  const [volumeSub, setVolumeSub] = useState<VolumeSubLab>('3a');
  const [fillProgress, setFillProgress] = useState(0.5);
  const [fillPlaying, setFillPlaying] = useState(false);
  const [pourPair, setPourPairState] = useState<'limas' | 'kerucut'>('limas');
  const [pourCount, setPourCount] = useState(0);
  const [pourAnim, setPourAnim] = useState(0);
  const [isPouring, setIsPouring] = useState(false);
  const pourAnimRef = useRef(0);
  const [archCount, setArchCount] = useState(0);
  const [archAnim, setArchAnim] = useState(0);
  const [isArchPouring, setIsArchPouring] = useState(false);
  const archAnimRef = useRef(0);

  // Modul 4
  const [scaleSub, setScaleSub] = useState<ScaleSubLab>('4a');
  const [k, setK] = useState(2);
  const [explodeCubes, setExplodeCubes] = useState(false);
  const [scaleRecords, setScaleRecords] = useState<ScaleExperimentRecord[]>(() =>
    loadJson<ScaleExperimentRecord[]>(SCALE_RECORDS_KEY, []),
  );

  // Modul 4B scenarios
  const [rwScenario, setRwScenario] = useState<RealWorldScenarioId>('kemasan');
  const [pkgShape, setPkgShape] = useState<'balok' | 'kubus' | 'prisma3'>('balok');
  const [pkgP, setPkgP] = useState(20);
  const [pkgL, setPkgL] = useState(12);
  const [pkgT, setPkgT] = useState(8);
  const [pkgLidless, setPkgLidless] = useState(false);
  const [pkgCostPerCm2, setPkgCostPerCm2] = useState(15);

  const [tentMode, setTentMode] = useState<'tenda' | 'atap'>('tenda');
  const [tentB, setTentB] = useState(200);
  const [tentH, setTentH] = useState(150);
  const [tentP, setTentP] = useState(300);
  const [roofS, setRoofS] = useState(600);
  const [roofT, setRoofT] = useState(400);

  const [tankMode, setTankModeState] = useState<'tandon' | 'kaleng'>('tandon');
  const [tankR, setTankR] = useState(50);
  const [tankT, setTankT] = useState(150);
  const [tankDome, setTankDome] = useState(true);
  const [tankFillPct, setTankFillPct] = useState(60);

  const [coneMode, setConeMode] = useState<'topi' | 'eskrim'>('eskrim');
  const [coneR, setConeR] = useState(3);
  const [coneT, setConeT] = useState(10);

  const [ballsR, setBallsR] = useState(3.3);
  const [ballsCount, setBallsCount] = useState<1 | 3>(3);

  const [rwPresets, setRwPresets] = useState<RealWorldPresetItem[]>(() =>
    loadJson<RealWorldPresetItem[]>(RW_PRESETS_KEY, []),
  );

  const setTankMode = useCallback((m: 'tandon' | 'kaleng') => {
    setTankModeState(m);
    if (m === 'tandon') {
      setTankR(50);
      setTankT(150);
      setTankDome(true);
      setTankFillPct(60);
    } else {
      setTankR(3.5);
      setTankT(12);
      setTankDome(false);
      setTankFillPct(85);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(SCALE_RECORDS_KEY, JSON.stringify(scaleRecords));
    } catch {
      // Ignore quota errors
    }
  }, [scaleRecords]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RW_PRESETS_KEY, JSON.stringify(rwPresets));
    } catch {
      // Ignore quota errors
    }
  }, [rwPresets]);

  // Unified RAF loop for unfold, unit-cube fill, 3B pour, and 3C Archimedes pour
  useEffect(() => {
    if (!unfoldPlaying && !fillPlaying && !isPouring && !isArchPouring) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (unfoldPlaying) {
        setUnfold((prev) => {
          const next = prev + dt * 0.4;
          if (next >= 1) {
            setUnfoldPlaying(false);
            return 1;
          }
          return next;
        });
      }
      if (fillPlaying) {
        setFillProgress((prev) => {
          const next = prev + dt * 0.32;
          if (next >= 1) {
            setFillPlaying(false);
            return 1;
          }
          return next;
        });
      }
      if (isPouring) {
        const next = pourAnimRef.current + dt * 0.75;
        if (next >= 1) {
          pourAnimRef.current = 0;
          setPourAnim(0);
          setIsPouring(false);
          setPourCount((c) => Math.min(3, c + 1));
        } else {
          pourAnimRef.current = next;
          setPourAnim(next);
        }
      }
      if (isArchPouring) {
        const next = archAnimRef.current + dt * 0.75;
        if (next >= 1) {
          archAnimRef.current = 0;
          setArchAnim(0);
          setIsArchPouring(false);
          setArchCount((c) => Math.min(2, c + 1));
        } else {
          archAnimRef.current = next;
          setArchAnim(next);
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [unfoldPlaying, fillPlaying, isPouring, isArchPouring]);

  const setSolid = useCallback((s: SolidType) => {
    setSolidState(s);
    setUnfoldPlaying(false);
    if (s === 'kubus' || s === 'balok') setNetPatternId('salib');
    else if (s === 'prisma') setNetPatternId('bunga');
    else if (s === 'limas') setNetPatternId('bintang');
    else setNetPatternId('default');
  }, []);

  const setDim = useCallback((key: keyof SolidDims, val: number) => {
    setDims((prev) => ({ ...prev, [key]: val }));
  }, []);

  const setCameraPreset = useCallback((p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraNonce((n) => n + 1);
  }, []);

  const triggerCameraReset = useCallback(() => {
    setCameraPresetState('iso');
    setCameraNonce((n) => n + 1);
  }, []);

  const toggleUnfoldAnim = useCallback(() => {
    if (unfoldPlaying) {
      setUnfoldPlaying(false);
      return;
    }
    if (unfold >= 0.99) {
      setUnfold(0);
      return;
    }
    setUnfoldPlaying(true);
  }, [unfoldPlaying, unfold]);

  const toggleFillAnim = useCallback(() => {
    if (fillPlaying) {
      setFillPlaying(false);
      return;
    }
    if (fillProgress >= 0.99) {
      setFillProgress(0);
      setFillPlaying(true);
      return;
    }
    setFillPlaying(true);
  }, [fillPlaying, fillProgress]);

  const setPourPair = useCallback((p: 'limas' | 'kerucut') => {
    setPourPairState(p);
    setPourCount(0);
    pourAnimRef.current = 0;
    setPourAnim(0);
    setIsPouring(false);
  }, []);

  const triggerPour3B = useCallback(() => {
    if (isPouring || pourCount >= 3) return;
    pourAnimRef.current = 0;
    setPourAnim(0);
    setIsPouring(true);
  }, [isPouring, pourCount]);

  const resetPour3B = useCallback(() => {
    setIsPouring(false);
    pourAnimRef.current = 0;
    setPourAnim(0);
    setPourCount(0);
  }, []);

  const triggerArchPour = useCallback(() => {
    if (isArchPouring || archCount >= 2) return;
    archAnimRef.current = 0;
    setArchAnim(0);
    setIsArchPouring(true);
  }, [isArchPouring, archCount]);

  const resetArchPour = useCallback(() => {
    setIsArchPouring(false);
    archAnimRef.current = 0;
    setArchAnim(0);
    setArchCount(0);
  }, []);

  const recordScaleExperiment = useCallback(() => {
    const comp = computeScaleComparison(solid, dims, baseSides, k, piMode);
    const label =
      solid === 'prisma' || solid === 'limas'
        ? `${SOLID_LABELS[solid]} S-${baseSides}`
        : SOLID_LABELS[solid];
    const rec: ScaleExperimentRecord = {
      id: `sc-${Date.now()}`,
      solidLabel: label,
      k,
      areaRatio: comp.multipliers.areaK2,
      volumeRatio: comp.multipliers.volumeK3,
      origArea: Number(comp.original.surfaceArea.toFixed(2)),
      scaledArea: Number(comp.scaled.surfaceArea.toFixed(2)),
      origVol: Number(comp.original.volume.toFixed(2)),
      scaledVol: Number(comp.scaled.volume.toFixed(2)),
    };
    setScaleRecords((prev) => [rec, ...prev.slice(0, 11)]);
  }, [solid, dims, baseSides, k, piMode]);

  const clearScaleRecords = useCallback(() => {
    setScaleRecords([]);
  }, []);

  const saveCurrentRwPreset = useCallback(
    (name: string) => {
      const item: RealWorldPresetItem = {
        id: `rw-${Date.now()}`,
        name: name.trim() || `Preset ${rwPresets.length + 1}`,
        scenario: rwScenario,
        kemasan: { shape: pkgShape, p: pkgP, l: pkgL, t: pkgT, lidless: pkgLidless, costPerCm2: pkgCostPerCm2 },
        tenda: { mode: tentMode, b: tentB, h: tentH, p: tentP, s: roofS, t: roofT },
        tandon: { mode: tankMode, r: tankR, t: tankT, dome: tankDome, fillPct: tankFillPct },
        eskrim: { mode: coneMode, r: coneR, t: coneT },
        bolaTabung: { r: ballsR, count: ballsCount },
      };
      setRwPresets((prev) => [item, ...prev.slice(0, 9)]);
    },
    [
      rwPresets.length,
      rwScenario,
      pkgShape,
      pkgP,
      pkgL,
      pkgT,
      pkgLidless,
      pkgCostPerCm2,
      tentMode,
      tentB,
      tentH,
      tentP,
      roofS,
      roofT,
      tankMode,
      tankR,
      tankT,
      tankDome,
      tankFillPct,
      coneMode,
      coneR,
      coneT,
      ballsR,
      ballsCount,
    ],
  );

  const loadRwPreset = useCallback(
    (id: string) => {
      const f = rwPresets.find((item) => item.id === id);
      if (!f) return;
      setRwScenario(f.scenario);
      setPkgShape(f.kemasan.shape);
      setPkgP(f.kemasan.p);
      setPkgL(f.kemasan.l);
      setPkgT(f.kemasan.t);
      setPkgLidless(f.kemasan.lidless);
      setPkgCostPerCm2(f.kemasan.costPerCm2);
      setTentMode(f.tenda.mode);
      setTentB(f.tenda.b);
      setTentH(f.tenda.h);
      setTentP(f.tenda.p);
      setRoofS(f.tenda.s);
      setRoofT(f.tenda.t);
      setTankModeState(f.tandon.mode);
      setTankR(f.tandon.r);
      setTankT(f.tandon.t);
      setTankDome(f.tandon.dome);
      setTankFillPct(f.tandon.fillPct);
      setConeMode(f.eskrim.mode);
      setConeR(f.eskrim.r);
      setConeT(f.eskrim.t);
      setBallsR(f.bolaTabung.r);
      setBallsCount(f.bolaTabung.count);
    },
    [rwPresets],
  );

  const resetActiveModule = useCallback(() => {
    triggerCameraReset();
    setDims(DEFAULT_DIMS);
    if (activeModule === 'anatomi') {
      setShowFaces(true);
      setShowEdges(true);
      setShowVertices(true);
      setShowSpecial(true);
      setShowFaceDiag(true);
      setShowSpaceDiag(true);
      setShowDiagPlane(true);
      setShowHeight(true);
      setShowApothem(true);
      setShowRadius(true);
      setShowSlant(true);
      setShowGreatCircle(true);
    } else if (activeModule === 'jaring') {
      setUnfold(0);
      setUnfoldPlaying(false);
    } else if (activeModule === 'volume') {
      setFillProgress(0.5);
      setFillPlaying(false);
      resetPour3B();
      resetArchPour();
    } else {
      setK(2);
      setExplodeCubes(false);
    }
  }, [activeModule, triggerCameraReset, resetPour3B, resetArchPour]);

  return (
    <RuangContext.Provider
      value={{
        activeModule,
        setActiveModule,
        solid,
        setSolid,
        baseSides,
        setBaseSides,
        dims,
        setDim,
        piMode,
        setPiMode,
        renderMode,
        setRenderMode,
        showGrid,
        setShowGrid,
        hudVisible,
        setHudVisible,
        inspectorOpen,
        setInspectorOpen,
        cameraPreset,
        setCameraPreset,
        cameraNonce,
        triggerCameraReset,
        showFaces,
        setShowFaces,
        showEdges,
        setShowEdges,
        showVertices,
        setShowVertices,
        showSpecial,
        setShowSpecial,
        showFaceDiag,
        setShowFaceDiag,
        showSpaceDiag,
        setShowSpaceDiag,
        showDiagPlane,
        setShowDiagPlane,
        showHeight,
        setShowHeight,
        showApothem,
        setShowApothem,
        showRadius,
        setShowRadius,
        showSlant,
        setShowSlant,
        showGreatCircle,
        setShowGreatCircle,
        unfold,
        setUnfold,
        unfoldPlaying,
        setUnfoldPlaying,
        toggleUnfoldAnim,
        netPatternId,
        setNetPatternId,
        volumeSub,
        setVolumeSub,
        fillProgress,
        setFillProgress,
        fillPlaying,
        setFillPlaying,
        toggleFillAnim,
        pourPair,
        setPourPair,
        pourCount,
        pourAnim,
        isPouring,
        triggerPour3B,
        resetPour3B,
        archCount,
        archAnim,
        isArchPouring,
        triggerArchPour,
        resetArchPour,
        scaleSub,
        setScaleSub,
        k,
        setK,
        explodeCubes,
        setExplodeCubes,
        scaleRecords,
        recordScaleExperiment,
        clearScaleRecords,
        rwScenario,
        setRwScenario,
        pkgShape,
        setPkgShape,
        pkgP,
        setPkgP,
        pkgL,
        setPkgL,
        pkgT,
        setPkgT,
        pkgLidless,
        setPkgLidless,
        pkgCostPerCm2,
        setPkgCostPerCm2,
        tentMode,
        setTentMode,
        tentB,
        setTentB,
        tentH,
        setTentH,
        tentP,
        setTentP,
        roofS,
        setRoofS,
        roofT,
        setRoofT,
        tankMode,
        setTankMode,
        tankR,
        setTankR,
        tankT,
        setTankT,
        tankDome,
        setTankDome,
        tankFillPct,
        setTankFillPct,
        coneMode,
        setConeMode,
        coneR,
        setConeR,
        coneT,
        setConeT,
        ballsR,
        setBallsR,
        ballsCount,
        setBallsCount,
        rwPresets,
        saveCurrentRwPreset,
        loadRwPreset,
        resetActiveModule,
      }}
    >
      {children}
    </RuangContext.Provider>
  );
};

export function useRuang(): RuangState {
  const ctx = useContext(RuangContext);
  if (!ctx) throw new Error('useRuang must be used inside RuangProvider');
  return ctx;
}
