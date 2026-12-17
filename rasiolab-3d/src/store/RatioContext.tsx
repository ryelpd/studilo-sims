import React, { createContext, useContext, useEffect, useState } from 'react';
import type {
  CameraPreset,
  CompareMode,
  ComparePairId,
  ModuleId,
  ProportionSubLab,
  QualityTier,
  UnitRateScenarioId,
  UnknownSlot,
  VisualProportionContextId,
} from '../types/ratio';

interface RatioContextValue {
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraTriggerId: number;
  resetCamera: () => void;
  qualityTier: QualityTier;
  setQualityTier: (q: QualityTier) => void;
  hudHidden: boolean;
  setHudHidden: (v: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (v: boolean) => void;
  showDiagramDrawer: boolean;
  setShowDiagramDrawer: (v: boolean) => void;

  // Module 1: Compare & Bundle
  comparePairId: ComparePairId;
  setComparePairId: (id: ComparePairId) => void;
  countA: number;
  setCountA: (n: number) => void;
  countB: number;
  setCountB: (n: number) => void;
  compareMode: CompareMode;
  setCompareMode: (m: CompareMode) => void;
  swappedOrder: boolean;
  setSwappedOrder: (v: boolean) => void;
  bundled: boolean;
  setBundled: (v: boolean) => void;

  // Module 2: Kafe Takar
  syrupCount: number;
  setSyrupCount: (n: number) => void;
  waterCount: number;
  setWaterCount: (n: number) => void;

  // Module 3: Unit Rate
  unitScenario: UnitRateScenarioId;
  setUnitScenario: (s: UnitRateScenarioId) => void;
  unitReduced: boolean;
  setUnitReduced: (v: boolean) => void;
  unitTargetQty: number;
  setUnitTargetQty: (n: number) => void;

  // Module 4: Proportion & Scale
  propSubLab: ProportionSubLab;
  setPropSubLab: (s: ProportionSubLab) => void;
  visualContext: VisualProportionContextId;
  setVisualContext: (c: VisualProportionContextId) => void;
  kleponPortions: number;
  setKleponPortions: (n: number) => void;
  parkScaleDenom: 100 | 200 | 500;
  setParkScaleDenom: (n: 100 | 200 | 500) => void;
  savingsDays: number;
  setSavingsDays: (n: number) => void;

  // Sandbox 4B
  propA: number;
  setPropA: (n: number) => void;
  propB: number;
  setPropB: (n: number) => void;
  propC: number;
  setPropC: (n: number) => void;
  propD: number;
  setPropD: (n: number) => void;
  unknownSlot: UnknownSlot;
  setUnknownSlot: (s: UnknownSlot) => void;
  revealedStep: number; // 0, 1, 2
  setRevealedStep: (n: number) => void;
  studentName: string;
  setStudentName: (s: string) => void;

  resetAll: () => void;
}

const RatioContext = createContext<RatioContextValue | null>(null);

const STORAGE_KEY = 'rasiolab_sandbox_v1';

export const RatioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('compare');
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraTriggerId, setCameraTriggerId] = useState(0);
  const [qualityTier, setQualityTier] = useState<QualityTier>('high');
  const [hudHidden, setHudHidden] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [showDiagramDrawer, setShowDiagramDrawer] = useState(true);

  // Module 1
  const [comparePairId, setComparePairId] = useState<ComparePairId>('fruit');
  const [countA, setCountA] = useState(6);
  const [countB, setCountB] = useState(9);
  const [compareMode, setCompareMode] = useState<CompareMode>('part_to_part');
  const [swappedOrder, setSwappedOrder] = useState(false);
  const [bundled, setBundled] = useState(false);

  // Module 2
  const [syrupCount, setSyrupCount] = useState(4);
  const [waterCount, setWaterCount] = useState(6);

  // Module 3
  const [unitScenario, setUnitScenario] = useState<UnitRateScenarioId>('shopping');
  const [unitReduced, setUnitReduced] = useState(false);
  const [unitTargetQty, setUnitTargetQty] = useState(10);

  // Module 4
  const [propSubLab, setPropSubLab] = useState<ProportionSubLab>('visual');
  const [visualContext, setVisualContext] = useState<VisualProportionContextId>('klepon');
  const [kleponPortions, setKleponPortions] = useState(12);
  const [parkScaleDenom, setParkScaleDenom] = useState<100 | 200 | 500>(100);
  const [savingsDays, setSavingsDays] = useState(5);

  const [propA, setPropA] = useState(4);
  const [propB, setPropB] = useState(12);
  const [propC, setPropC] = useState(20);
  const [propD, setPropD] = useState(60);
  const [unknownSlot, setUnknownSlot] = useState<UnknownSlot>('d');
  const [revealedStep, setRevealedStep] = useState(0);
  const [studentName, setStudentName] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.propA === 'number') setPropA(parsed.propA);
        if (typeof parsed.propB === 'number') setPropB(parsed.propB);
        if (typeof parsed.propC === 'number') setPropC(parsed.propC);
        if (typeof parsed.studentName === 'string') setStudentName(parsed.studentName);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ propA, propB, propC, studentName })
      );
    } catch {
      // ignore
    }
  }, [propA, propB, propC, studentName]);

  const setCameraPreset = (p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraTriggerId((id) => id + 1);
  };

  const resetCamera = () => {
    setCameraPresetState('iso');
    setCameraTriggerId((id) => id + 1);
  };

  const resetAll = () => {
    setCountA(6);
    setCountB(9);
    setBundled(false);
    setSwappedOrder(false);
    setSyrupCount(4);
    setWaterCount(6);
    setUnitReduced(false);
    setUnitTargetQty(10);
    setKleponPortions(12);
    setParkScaleDenom(100);
    setSavingsDays(5);
    setRevealedStep(0);
    resetCamera();
  };

  return (
    <RatioContext.Provider
      value={{
        activeModule,
        setActiveModule,
        cameraPreset,
        setCameraPreset,
        cameraTriggerId,
        resetCamera,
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
      }}
    >
      {children}
    </RatioContext.Provider>
  );
};

export function useRatio() {
  const ctx = useContext(RatioContext);
  if (!ctx) throw new Error('useRatio must be used inside RatioProvider');
  return ctx;
}
