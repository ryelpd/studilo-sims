import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ClinicSubId,
  LifestyleHabits,
  ModuleId,
  NephronStageId,
  OrganFocusId,
  PathologyId,
  PathwaySubId,
  WasteTag,
} from '../biology/excretionEngine';

export type CameraPreset = 'iso' | 'front' | 'top';
export type SimSpeed = 0.5 | 1 | 2;
export type BreathAnalogy = 'none' | 'cermin' | 'air_kapur';

export interface ObservationLog {
  id: string;
  timestamp: string;
  module: string;
  subLab: string;
  parameters: string;
  measurement: string;
  summary: string;
}

interface ExcretaContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraNonce: number;
  xrayMode: boolean;
  setXrayMode: (v: boolean) => void;
  layerPeel: number;
  setLayerPeel: (v: number) => void;
  showLegend: boolean;
  setShowLegend: (v: boolean) => void;
  showHud: boolean;
  setShowHud: (v: boolean) => void;
  showLogModal: boolean;
  setShowLogModal: (v: boolean) => void;
  isPlaying: boolean;
  setIsPlaying: (v: boolean) => void;
  simSpeed: SimSpeed;
  setSimSpeed: (s: SimSpeed) => void;

  // Modul 1: Anatomi
  activeOrgan: OrganFocusId;
  setActiveOrgan: (o: OrganFocusId) => void;
  selectedStructureId: string;
  setSelectedStructureId: (id: string) => void;
  wasteFilter: WasteTag;
  setWasteFilter: (t: WasteTag) => void;

  // Modul 2: Jalur Ekskresi
  pathwaySub: PathwaySubId;
  setPathwaySub: (p: PathwaySubId) => void;
  ambientTempC: number;
  setAmbientTempC: (t: number) => void;
  activityLevel: 0 | 1 | 2;
  setActivityLevel: (a: 0 | 1 | 2) => void;
  sphincterOpen: boolean;
  setSphincterOpen: (v: boolean) => void;
  breathAnalogy: BreathAnalogy;
  setBreathAnalogy: (a: BreathAnalogy) => void;

  // Modul 3: Simulator Nefron
  nephronStage: NephronStageId;
  setNephronStage: (s: NephronStageId) => void;
  waterIntakeL: number;
  setWaterIntakeL: (v: number) => void;
  adhLevel: number;
  setAdhLevel: (v: number) => void;
  nephronTempC: number;
  setNephronTempC: (v: number) => void;
  saltCaffeine: number;
  setSaltCaffeine: (v: number) => void;
  stressAdrenaline: number;
  setStressAdrenaline: (v: number) => void;

  // Modul 4: Klinik & Gaya Hidup
  clinicSub: ClinicSubId;
  setClinicSub: (c: ClinicSubId) => void;
  activePathology: PathologyId;
  setActivePathology: (p: PathologyId) => void;
  lifestyleMonths: number;
  setLifestyleMonths: (m: number) => void;
  habits: LifestyleHabits;
  setHabits: React.Dispatch<React.SetStateAction<LifestyleHabits>>;

  // Logs & Reset
  logs: ObservationLog[];
  addLog: (entry: Omit<ObservationLog, 'id' | 'timestamp'>) => void;
  deleteLog: (id: string) => void;
  clearLogs: () => void;
  resetCurrentModule: () => void;
}

const STORAGE_KEY = 'excretalab_logs_v1';

const DEFAULT_HABITS: LifestyleHabits = {
  waterL: 1.5,
  holdUrine01: 0.3,
  saltySweetDiet01: 0.4,
  skinHygiene01: 0.7,
  exerciseRest01: 0.6,
  smokePollution01: 0.25,
};

const ExcretaContext = createContext<ExcretaContextValue | null>(null);

export const ExcretaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('anatomi');
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [xrayMode, setXrayMode] = useState(false);
  const [layerPeel, setLayerPeel] = useState(0.35);
  const [showLegend, setShowLegend] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [showLogModal, setShowLogModal] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1);

  // Modul 1
  const [activeOrgan, setActiveOrgan] = useState<OrganFocusId>('torso');
  const [selectedStructureId, setSelectedStructureId] = useState('ginjal');
  const [wasteFilter, setWasteFilter] = useState<WasteTag>('all');

  // Modul 2
  const [pathwaySub, setPathwaySub] = useState<PathwaySubId>('urine');
  const [ambientTempC, setAmbientTempC] = useState(28);
  const [activityLevel, setActivityLevel] = useState<0 | 1 | 2>(1);
  const [sphincterOpen, setSphincterOpen] = useState(false);
  const [breathAnalogy, setBreathAnalogy] = useState<BreathAnalogy>('none');

  // Modul 3
  const [nephronStage, setNephronStage] = useState<NephronStageId>('all');
  const [waterIntakeL, setWaterIntakeL] = useState(2.0);
  const [adhLevel, setAdhLevel] = useState(0.45);
  const [nephronTempC, setNephronTempC] = useState(25);
  const [saltCaffeine, setSaltCaffeine] = useState(0.25);
  const [stressAdrenaline, setStressAdrenaline] = useState(0.2);

  // Modul 4
  const [clinicSub, setClinicSub] = useState<ClinicSubId>('penyakit');
  const [activePathology, setActivePathology] = useState<PathologyId>('batu_ginjal');
  const [lifestyleMonths, setLifestyleMonths] = useState(6);
  const [habits, setHabits] = useState<LifestyleHabits>(DEFAULT_HABITS);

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
      // ignore storage errors
    }
  }, [logs]);

  const setCameraPreset = useCallback((p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraNonce((n) => n + 1);
  }, []);

  const addLog = useCallback((entry: Omit<ObservationLog, 'id' | 'timestamp'>) => {
    const item: ObservationLog = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
    setLogs((prev) => [item, ...prev]);
  }, []);

  const deleteLog = useCallback((id: string) => {
    setLogs((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearLogs = useCallback(() => setLogs([]), []);

  const resetCurrentModule = useCallback(() => {
    setXrayMode(false);
    setCameraPreset('iso');
    setIsPlaying(true);
    setSimSpeed(1);
    if (activeModule === 'anatomi') {
      setActiveOrgan('torso');
      setSelectedStructureId('ginjal');
      setWasteFilter('all');
      setLayerPeel(0.35);
    } else if (activeModule === 'jalur') {
      setAmbientTempC(28);
      setActivityLevel(1);
      setSphincterOpen(false);
      setBreathAnalogy('none');
    } else if (activeModule === 'nefron') {
      setNephronStage('all');
      setWaterIntakeL(2.0);
      setAdhLevel(0.45);
      setNephronTempC(25);
      setSaltCaffeine(0.25);
      setStressAdrenaline(0.2);
    } else {
      setActivePathology('batu_ginjal');
      setLifestyleMonths(6);
      setHabits(DEFAULT_HABITS);
    }
  }, [activeModule, setCameraPreset]);

  return (
    <ExcretaContext.Provider
      value={{
        activeModule,
        setActiveModule,
        cameraPreset,
        setCameraPreset,
        cameraNonce,
        xrayMode,
        setXrayMode,
        layerPeel,
        setLayerPeel,
        showLegend,
        setShowLegend,
        showHud,
        setShowHud,
        showLogModal,
        setShowLogModal,
        isPlaying,
        setIsPlaying,
        simSpeed,
        setSimSpeed,
        activeOrgan,
        setActiveOrgan,
        selectedStructureId,
        setSelectedStructureId,
        wasteFilter,
        setWasteFilter,
        pathwaySub,
        setPathwaySub,
        ambientTempC,
        setAmbientTempC,
        activityLevel,
        setActivityLevel,
        sphincterOpen,
        setSphincterOpen,
        breathAnalogy,
        setBreathAnalogy,
        nephronStage,
        setNephronStage,
        waterIntakeL,
        setWaterIntakeL,
        adhLevel,
        setAdhLevel,
        nephronTempC,
        setNephronTempC,
        saltCaffeine,
        setSaltCaffeine,
        stressAdrenaline,
        setStressAdrenaline,
        clinicSub,
        setClinicSub,
        activePathology,
        setActivePathology,
        lifestyleMonths,
        setLifestyleMonths,
        habits,
        setHabits,
        logs,
        addLog,
        deleteLog,
        clearLogs,
        resetCurrentModule,
      }}
    >
      {children}
    </ExcretaContext.Provider>
  );
};

export function useExcreta() {
  const ctx = useContext(ExcretaContext);
  if (!ctx) throw new Error('useExcreta must be used within ExcretaProvider');
  return ctx;
}
