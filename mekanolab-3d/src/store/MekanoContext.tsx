import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  EnergyConverterId,
  EnergyOutputId,
  EnergySourceId,
  MechanicalArenaId,
  ModuleId,
  PulleyMATypeId,
  SimpleMachineStationId,
  WORK_SCENARIO_META,
  WorkScenarioId,
} from '../physics/mekanoEngine';

export type CameraPreset = 'iso' | 'front' | 'top';
export type QualityPreset = 'high' | 'balanced' | 'lite';
export type SimSpeed = 0.25 | 1 | 2;
export type WorkSubId = 'usaha' | 'daya';
export type EnergySubId = 'rantai' | 'ek_ep' | 'fotosintesis';
export type LabKmSubId = 'tuas' | 'bidang_miring' | 'katrol';

export interface ExperimentTrial {
  id: string;
  trialNo: number;
  timestamp: string;
  module: ModuleId;
  experimentType: string;
  label: string;
  variables: string;
  measurement: string;
  formulaSummary: string;
  xLabel: string;
  yLabel: string;
  xValue: number;
  yValue: number;
  // Optional structured lever schema fields matching PRD
  loadWeightN?: number;
  loadArmCm?: number;
  effortArmCm?: number;
  measuredEffortN?: number;
  mechanicalAdvantage?: number;
  isBalanced?: boolean;
}

interface MekanoContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraNonce: number;
  quality: QualityPreset;
  setQuality: (q: QualityPreset) => void;
  isPlaying: boolean;
  setIsPlaying: (v: boolean) => void;
  simSpeed: SimSpeed;
  setSimSpeed: (s: SimSpeed) => void;
  stepNonce: number;
  triggerStepForward: () => void;
  showVectors: boolean;
  setShowVectors: (v: boolean) => void;
  showTools: boolean;
  setShowTools: (v: boolean) => void;
  showEnergyChart: boolean;
  setShowEnergyChart: (v: boolean) => void;
  showHud: boolean;
  setShowHud: (v: boolean) => void;
  showLogModal: boolean;
  setShowLogModal: (v: boolean) => void;

  // Modul 1: Usaha & Daya
  workSub: WorkSubId;
  setWorkSub: (s: WorkSubId) => void;
  workScenario: WorkScenarioId;
  setWorkScenario: (s: WorkScenarioId) => void;
  pushForceN: number;
  setPushForceN: (v: number) => void;
  angleDeg: number;
  setAngleDeg: (v: number) => void;
  frictionN: number;
  setFrictionN: (v: number) => void;
  workMassKg: number;
  setWorkMassKg: (v: number) => void;
  workDistanceM: number;
  setWorkDistanceM: (v: number) => void;
  powerHeightM: number;
  setPowerHeightM: (v: number) => void;
  powerTimeSlowS: number;
  setPowerTimeSlowS: (v: number) => void;
  powerTimeFastS: number;
  setPowerTimeFastS: (v: number) => void;

  // Modul 2: Energi & Fotosintesis
  energySub: EnergySubId;
  setEnergySub: (s: EnergySubId) => void;
  energySource: EnergySourceId;
  setEnergySource: (s: EnergySourceId) => void;
  energyConverter: EnergyConverterId;
  setEnergyConverter: (c: EnergyConverterId) => void;
  energyOutput: EnergyOutputId;
  setEnergyOutput: (o: EnergyOutputId) => void;
  mechArena: MechanicalArenaId;
  setMechArena: (a: MechanicalArenaId) => void;
  mechMassKg: number;
  setMechMassKg: (v: number) => void;
  mechHeightM: number;
  setMechHeightM: (v: number) => void;
  mechGravity: 9.8 | 10;
  setMechGravity: (g: 9.8 | 10) => void;
  mechFrictionOn: boolean;
  setMechFrictionOn: (v: boolean) => void;
  liveMechPhase: number;
  setLiveMechPhase: (v: number) => void;
  liveDecayCycles: number;
  setLiveDecayCycles: (v: number) => void;
  lightPct: number;
  setLightPct: (v: number) => void;
  waterPct: number;
  setWaterPct: (v: number) => void;
  co2Pct: number;
  setCo2Pct: (v: number) => void;

  // Modul 3: Pesawat Sederhana
  machineStation: SimpleMachineStationId;
  setMachineStation: (s: SimpleMachineStationId) => void;
  selectedExampleId: string;
  setSelectedExampleId: (id: string) => void;
  highlightMachineParts: boolean;
  setHighlightMachineParts: (v: boolean) => void;
  machineOperation: number;
  setMachineOperation: (v: number) => void;

  // Modul 4: Lab Kuantitatif KM
  labKmSub: LabKmSubId;
  setLabKmSub: (s: LabKmSubId) => void;
  leverLoadN: number;
  setLeverLoadN: (v: number) => void;
  leverLoadArmCm: number;
  setLeverLoadArmCm: (v: number) => void;
  leverEffortArmCm: number;
  setLeverEffortArmCm: (v: number) => void;
  leverEffortN: number;
  setLeverEffortN: (v: number) => void;
  inclineLengthM: number;
  setInclineLengthM: (v: number) => void;
  inclineHeightM: number;
  setInclineHeightM: (v: number) => void;
  inclineFrictionOn: boolean;
  setInclineFrictionOn: (v: boolean) => void;
  pulleyType: PulleyMATypeId;
  setPulleyType: (t: PulleyMATypeId) => void;
  pulleyLoadN: number;
  setPulleyLoadN: (v: number) => void;
  pulleyLiftM: number;
  setPulleyLiftM: (v: number) => void;

  // Trials & Reset
  trials: ExperimentTrial[];
  addTrial: (entry: Omit<ExperimentTrial, 'id' | 'trialNo' | 'timestamp'>) => void;
  deleteTrial: (id: string) => void;
  clearTrials: () => void;
  resetCurrentModule: () => void;
}

const STORAGE_KEY = 'mekanolab_trials_v1';

const MekanoContext = createContext<MekanoContextValue | null>(null);

export const MekanoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('usaha');
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [quality, setQuality] = useState<QualityPreset>('high');
  const [isPlaying, setIsPlaying] = useState(true);
  const [simSpeed, setSimSpeed] = useState<SimSpeed>(1);
  const [stepNonce, setStepNonce] = useState(0);
  const [showVectors, setShowVectors] = useState(true);
  const [showTools, setShowTools] = useState(false);
  const [showEnergyChart, setShowEnergyChart] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [showLogModal, setShowLogModal] = useState(false);

  // Modul 1
  const [workSub, setWorkSub] = useState<WorkSubId>('usaha');
  const [workScenario, setWorkScenarioState] = useState<WorkScenarioId>('dorong_kotak');
  const [pushForceN, setPushForceN] = useState(120);
  const [angleDeg, setAngleDeg] = useState(0);
  const [frictionN, setFrictionN] = useState(20);
  const [workMassKg, setWorkMassKg] = useState(12);
  const [workDistanceM, setWorkDistanceM] = useState(8);
  const [powerHeightM, setPowerHeightM] = useState(4);
  const [powerTimeSlowS, setPowerTimeSlowS] = useState(8);
  const [powerTimeFastS, setPowerTimeFastS] = useState(3);

  // Modul 2
  const [energySub, setEnergySub] = useState<EnergySubId>('rantai');
  const [energySource, setEnergySource] = useState<EnergySourceId>('matahari');
  const [energyConverter, setEnergyConverter] = useState<EnergyConverterId>('panel_surya');
  const [energyOutput, setEnergyOutput] = useState<EnergyOutputId>('kipas');
  const [mechArena, setMechArena] = useState<MechanicalArenaId>('skate_ramp');
  const [mechMassKg, setMechMassKg] = useState(20);
  const [mechHeightM, setMechHeightM] = useState(6);
  const [mechGravity, setMechGravity] = useState<9.8 | 10>(10);
  const [mechFrictionOn, setMechFrictionOn] = useState(false);
  const [liveMechPhase, setLiveMechPhase] = useState(0.15);
  const [liveDecayCycles, setLiveDecayCycles] = useState(0);
  const [lightPct, setLightPct] = useState(85);
  const [waterPct, setWaterPct] = useState(80);
  const [co2Pct, setCo2Pct] = useState(75);

  // Modul 3
  const [machineStation, setMachineStationState] = useState<SimpleMachineStationId>('tuas');
  const [selectedExampleId, setSelectedExampleId] = useState('gunting');
  const [highlightMachineParts, setHighlightMachineParts] = useState(true);
  const [machineOperation, setMachineOperation] = useState(0.5);

  // Modul 4
  const [labKmSub, setLabKmSub] = useState<LabKmSubId>('tuas');
  const [leverLoadN, setLeverLoadN] = useState(60);
  const [leverLoadArmCm, setLeverLoadArmCm] = useState(20);
  const [leverEffortArmCm, setLeverEffortArmCm] = useState(40);
  const [leverEffortN, setLeverEffortN] = useState(30);
  const [inclineLengthM, setInclineLengthM] = useState(4);
  const [inclineHeightM, setInclineHeightM] = useState(1);
  const [inclineFrictionOn, setInclineFrictionOn] = useState(false);
  const [pulleyType, setPulleyType] = useState<PulleyMATypeId>('bebas');
  const [pulleyLoadN, setPulleyLoadN] = useState(120);
  const [pulleyLiftM, setPulleyLiftM] = useState(1.2);

  const [trials, setTrials] = useState<ExperimentTrial[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ExperimentTrial[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(trials));
    } catch {
      // ignore storage quota errors
    }
  }, [trials]);

  const setCameraPreset = useCallback((p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraNonce((n) => n + 1);
  }, []);

  const triggerStepForward = useCallback(() => {
    setIsPlaying(false);
    setStepNonce((n) => n + 1);
  }, []);

  const setWorkScenario = useCallback((s: WorkScenarioId) => {
    setWorkScenarioState(s);
    const meta = WORK_SCENARIO_META[s];
    setAngleDeg(meta.defaultAngle);
    setFrictionN(meta.defaultFriction);
  }, []);

  const setMachineStation = useCallback((s: SimpleMachineStationId) => {
    setMachineStationState(s);
    if (s === 'tuas') setSelectedExampleId('gunting');
    else if (s === 'bidang_miring') setSelectedExampleId('papan_truk');
    else if (s === 'katrol') setSelectedExampleId('katrol_tetap');
    else setSelectedExampleId('gir_sepeda');
  }, []);

  const addTrial = useCallback((entry: Omit<ExperimentTrial, 'id' | 'trialNo' | 'timestamp'>) => {
    setTrials((prev) => {
      const item: ExperimentTrial = {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        trialNo: prev.length + 1,
        timestamp: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      return [item, ...prev];
    });
  }, []);

  const deleteTrial = useCallback((id: string) => {
    setTrials((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearTrials = useCallback(() => setTrials([]), []);

  const resetCurrentModule = useCallback(() => {
    setCameraPreset('iso');
    setIsPlaying(true);
    setSimSpeed(1);
    setShowVectors(true);
    if (activeModule === 'usaha') {
      setWorkScenario('dorong_kotak');
      setPushForceN(120);
      setWorkMassKg(12);
      setWorkDistanceM(8);
      setPowerHeightM(4);
      setPowerTimeSlowS(8);
      setPowerTimeFastS(3);
    } else if (activeModule === 'energi') {
      setEnergySource('matahari');
      setEnergyConverter('panel_surya');
      setEnergyOutput('kipas');
      setMechMassKg(20);
      setMechHeightM(6);
      setMechGravity(10);
      setMechFrictionOn(false);
      setLiveMechPhase(0.15);
      setLiveDecayCycles(0);
      setLightPct(85);
      setWaterPct(80);
      setCo2Pct(75);
    } else if (activeModule === 'pesawat') {
      setHighlightMachineParts(true);
      setMachineOperation(0.5);
    } else {
      setLeverLoadN(60);
      setLeverLoadArmCm(20);
      setLeverEffortArmCm(40);
      setLeverEffortN(30);
      setInclineLengthM(4);
      setInclineHeightM(1);
      setInclineFrictionOn(false);
      setPulleyType('bebas');
      setPulleyLoadN(120);
      setPulleyLiftM(1.2);
    }
  }, [activeModule, setCameraPreset, setWorkScenario]);

  return (
    <MekanoContext.Provider
      value={{
        activeModule,
        setActiveModule,
        cameraPreset,
        setCameraPreset,
        cameraNonce,
        quality,
        setQuality,
        isPlaying,
        setIsPlaying,
        simSpeed,
        setSimSpeed,
        stepNonce,
        triggerStepForward,
        showVectors,
        setShowVectors,
        showTools,
        setShowTools,
        showEnergyChart,
        setShowEnergyChart,
        showHud,
        setShowHud,
        showLogModal,
        setShowLogModal,
        workSub,
        setWorkSub,
        workScenario,
        setWorkScenario,
        pushForceN,
        setPushForceN,
        angleDeg,
        setAngleDeg,
        frictionN,
        setFrictionN,
        workMassKg,
        setWorkMassKg,
        workDistanceM,
        setWorkDistanceM,
        powerHeightM,
        setPowerHeightM,
        powerTimeSlowS,
        setPowerTimeSlowS,
        powerTimeFastS,
        setPowerTimeFastS,
        energySub,
        setEnergySub,
        energySource,
        setEnergySource,
        energyConverter,
        setEnergyConverter,
        energyOutput,
        setEnergyOutput,
        mechArena,
        setMechArena,
        mechMassKg,
        setMechMassKg,
        mechHeightM,
        setMechHeightM,
        mechGravity,
        setMechGravity,
        mechFrictionOn,
        setMechFrictionOn,
        liveMechPhase,
        setLiveMechPhase,
        liveDecayCycles,
        setLiveDecayCycles,
        lightPct,
        setLightPct,
        waterPct,
        setWaterPct,
        co2Pct,
        setCo2Pct,
        machineStation,
        setMachineStation,
        selectedExampleId,
        setSelectedExampleId,
        highlightMachineParts,
        setHighlightMachineParts,
        machineOperation,
        setMachineOperation,
        labKmSub,
        setLabKmSub,
        leverLoadN,
        setLeverLoadN,
        leverLoadArmCm,
        setLeverLoadArmCm,
        leverEffortArmCm,
        setLeverEffortArmCm,
        leverEffortN,
        setLeverEffortN,
        inclineLengthM,
        setInclineLengthM,
        inclineHeightM,
        setInclineHeightM,
        inclineFrictionOn,
        setInclineFrictionOn,
        pulleyType,
        setPulleyType,
        pulleyLoadN,
        setPulleyLoadN,
        pulleyLiftM,
        setPulleyLiftM,
        trials,
        addTrial,
        deleteTrial,
        clearTrials,
        resetCurrentModule,
      }}
    >
      {children}
    </MekanoContext.Provider>
  );
};

export function useMekano() {
  const ctx = useContext(MekanoContext);
  if (!ctx) throw new Error('useMekano must be used within MekanoProvider');
  return ctx;
}
