import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  CompoundM1Id,
  DailyCompoundId,
  ElementSampleId,
  ImpactCaseId,
  MixtureM1Id,
  ModuleId,
  QuickTestType,
  SeparationCaseId,
  SeparationMethodId,
  SoluteId,
  SolventId,
} from '../chemistry/chemistryEngine';

export type CameraPreset = 'iso' | 'front' | 'top';
export type M4ViewMode = 'pemisahan' | 'dampak';

export interface ObservationLog {
  id: string;
  timestamp: string;
  module: string;
  subLab: string;
  parameters: string;
  measurement: string;
  conclusion: string;
}

interface MateriContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraNonce: number;
  microView: boolean;
  setMicroView: (v: boolean) => void;
  showHud: boolean;
  setShowHud: (v: boolean) => void;
  showLogModal: boolean;
  setShowLogModal: (v: boolean) => void;

  // Modul 1: Lab Partikel
  selectedElement: ElementSampleId;
  setSelectedElement: (id: ElementSampleId) => void;
  selectedCompoundM1: CompoundM1Id;
  setSelectedCompoundM1: (id: CompoundM1Id) => void;
  selectedMixtureM1: MixtureM1Id;
  setSelectedMixtureM1: (id: MixtureM1Id) => void;
  mixtureRatio: number;
  setMixtureRatio: (r: number) => void;
  quickTest: QuickTestType;
  setQuickTest: (t: QuickTestType) => void;
  /** Heat-test animation step (0 ignite … 3 conclusion), published by the scene. */
  heatStep: number;
  setHeatStep: (s: number) => void;
  heatNonce: number;
  restartHeat: () => void;

  // Modul 2: Bedah Senyawa
  selectedDailyCompound: DailyCompoundId;
  setSelectedDailyCompound: (id: DailyCompoundId) => void;
  highlightedElement: string | null;
  setHighlightedElement: (sym: string | null) => void;
  autoRotateMolecule: boolean;
  setAutoRotateMolecule: (v: boolean) => void;

  // Modul 3: Lab Campuran
  solvent: SolventId;
  setSolvent: (s: SolventId) => void;
  solute: SoluteId;
  setSolute: (s: SoluteId) => void;
  scoops: number;
  setScoops: (n: number) => void;
  isStirring: boolean;
  setIsStirring: (v: boolean) => void;
  settleSec: number;
  setSettleSec: React.Dispatch<React.SetStateAction<number>>;
  tyndallOn: boolean;
  setTyndallOn: (v: boolean) => void;

  // Modul 4: Pemisahan & Dampak
  m4View: M4ViewMode;
  setM4View: (v: M4ViewMode) => void;
  sepCase: SeparationCaseId;
  setSepCase: (c: SeparationCaseId) => void;
  sepMethod: SeparationMethodId;
  setSepMethod: (m: SeparationMethodId) => void;
  sepRunning: boolean;
  setSepRunning: (v: boolean) => void;
  sepProgress: number;
  setSepProgress: React.Dispatch<React.SetStateAction<number>>;
  impactCase: ImpactCaseId;
  setImpactCase: (c: ImpactCaseId) => void;
  impactIntensity: number;
  setImpactIntensity: (v: number) => void;
  mitigationLevel: number;
  setMitigationLevel: (v: number) => void;

  // Logs & Reset
  logs: ObservationLog[];
  addLog: (entry: Omit<ObservationLog, 'id' | 'timestamp'>) => void;
  deleteLog: (id: string) => void;
  clearLogs: () => void;
  resetCurrentModule: () => void;
}

const STORAGE_KEY = 'materilab_logs_v1';

const MateriContext = createContext<MateriContextValue | null>(null);

export const MateriProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('partikel');
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [microView, setMicroView] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [showLogModal, setShowLogModal] = useState(false);

  // Modul 1
  const [selectedElement, setSelectedElement] = useState<ElementSampleId>('Fe');
  const [selectedCompoundM1, setSelectedCompoundM1] = useState<CompoundM1Id>('NaCl');
  const [selectedMixtureM1, setSelectedMixtureM1] = useState<MixtureM1Id>('besi_belerang');
  const [mixtureRatio, setMixtureRatio] = useState(0.5);
  const [quickTest, setQuickTest] = useState<QuickTestType>('none');
  const [heatStep, setHeatStep] = useState(0);
  const [heatNonce, setHeatNonce] = useState(0);
  const restartHeat = useCallback(() => setHeatNonce((n) => n + 1), []);

  // Modul 2
  const [selectedDailyCompound, setSelectedDailyCompoundState] = useState<DailyCompoundId>('H2O');
  const [highlightedElement, setHighlightedElement] = useState<string | null>(null);
  const [autoRotateMolecule, setAutoRotateMolecule] = useState(true);

  const setSelectedDailyCompound = useCallback((id: DailyCompoundId) => {
    setSelectedDailyCompoundState(id);
    setHighlightedElement(null);
  }, []);

  // Modul 3
  const [solvent, setSolvent] = useState<SolventId>('air');
  const [solute, setSoluteState] = useState<SoluteId>('susu');
  const [scoops, setScoops] = useState(3);
  const [isStirring, setIsStirring] = useState(false);
  const [settleSec, setSettleSec] = useState(0);
  const [tyndallOn, setTyndallOn] = useState(true);

  const setSolute = useCallback((s: SoluteId) => {
    setSoluteState(s);
    setSettleSec(0);
  }, []);

  // Modul 4
  const [m4View, setM4View] = useState<M4ViewMode>('pemisahan');
  const [sepCase, setSepCaseState] = useState<SeparationCaseId>('air_berpasir');
  const [sepMethod, setSepMethodState] = useState<SeparationMethodId>('filtrasi');
  const [sepRunning, setSepRunning] = useState(false);
  const [sepProgress, setSepProgress] = useState(0);
  const [impactCase, setImpactCase] = useState<ImpactCaseId>('limbah_sungai');
  const [impactIntensity, setImpactIntensity] = useState(0.75);
  const [mitigationLevel, setMitigationLevel] = useState(0.15);

  const setSepCase = useCallback((c: SeparationCaseId) => {
    setSepCaseState(c);
    setSepRunning(false);
    setSepProgress(0);
  }, []);

  const setSepMethod = useCallback((m: SeparationMethodId) => {
    setSepMethodState(m);
    setSepRunning(false);
    setSepProgress(0);
  }, []);

  const [logs, setLogs] = useState<ObservationLog[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ObservationLog[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // ignore storage quota errors
    }
  }, [logs]);

  const setCameraPreset = useCallback((p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraNonce((n) => n + 1);
  }, []);

  const addLog = useCallback((entry: Omit<ObservationLog, 'id' | 'timestamp'>) => {
    const newItem: ObservationLog = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
    setLogs((prev) => [newItem, ...prev]);
  }, []);

  const deleteLog = useCallback((id: string) => {
    setLogs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  const resetCurrentModule = useCallback(() => {
    if (activeModule === 'partikel') {
      setSelectedElement('Fe');
      setSelectedCompoundM1('NaCl');
      setSelectedMixtureM1('besi_belerang');
      setMixtureRatio(0.5);
      setQuickTest('none');
    } else if (activeModule === 'senyawa') {
      setSelectedDailyCompoundState('H2O');
      setHighlightedElement(null);
      setAutoRotateMolecule(true);
    } else if (activeModule === 'campuran') {
      setSolvent('air');
      setSoluteState('susu');
      setScoops(3);
      setIsStirring(false);
      setSettleSec(0);
      setTyndallOn(true);
    } else {
      setSepCaseState('air_berpasir');
      setSepMethodState('filtrasi');
      setSepRunning(false);
      setSepProgress(0);
      setImpactCase('limbah_sungai');
      setImpactIntensity(0.75);
      setMitigationLevel(0.15);
    }
  }, [activeModule]);

  return (
    <MateriContext.Provider
      value={{
        activeModule,
        setActiveModule,
        cameraPreset,
        setCameraPreset,
        cameraNonce,
        microView,
        setMicroView,
        showHud,
        setShowHud,
        showLogModal,
        setShowLogModal,
        selectedElement,
        setSelectedElement,
        selectedCompoundM1,
        setSelectedCompoundM1,
        selectedMixtureM1,
        setSelectedMixtureM1,
        mixtureRatio,
        setMixtureRatio,
        quickTest,
        setQuickTest,
        heatStep,
        setHeatStep,
        heatNonce,
        restartHeat,
        selectedDailyCompound,
        setSelectedDailyCompound,
        highlightedElement,
        setHighlightedElement,
        autoRotateMolecule,
        setAutoRotateMolecule,
        solvent,
        setSolvent,
        solute,
        setSolute,
        scoops,
        setScoops,
        isStirring,
        setIsStirring,
        settleSec,
        setSettleSec,
        tyndallOn,
        setTyndallOn,
        m4View,
        setM4View,
        sepCase,
        setSepCase,
        sepMethod,
        setSepMethod,
        sepRunning,
        setSepRunning,
        sepProgress,
        setSepProgress,
        impactCase,
        setImpactCase,
        impactIntensity,
        setImpactIntensity,
        mitigationLevel,
        setMitigationLevel,
        logs,
        addLog,
        deleteLog,
        clearLogs,
        resetCurrentModule,
      }}
    >
      {children}
    </MateriContext.Provider>
  );
};

export function useMateri() {
  const ctx = useContext(MateriContext);
  if (!ctx) throw new Error('useMateri must be used within MateriProvider');
  return ctx;
}
