import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  AcousticsLabType,
  EchoLabType,
  MediumType,
  ModuleId,
  RoomMaterialType,
  VibrationObjectType,
  WaveModeType,
} from '../physics/waveEngine';

export type CameraPreset = 'iso' | 'front' | 'top';
export type SlowMoFactor = 1 | 0.5 | 0.25;

export interface ObservationLog {
  id: string;
  timestamp: string;
  module: string;
  subLab: string;
  parameters: string;
  measurement: string;
  formulaSummary: string;
}

interface VibraContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;

  // Sub-labs
  vibrationObject: VibrationObjectType;
  setVibrationObject: (o: VibrationObjectType) => void;
  waveMode: WaveModeType;
  setWaveMode: (m: WaveModeType) => void;
  acousticsLab: AcousticsLabType;
  setAcousticsLab: (l: AcousticsLabType) => void;
  echoLab: EchoLabType;
  setEchoLab: (l: EchoLabType) => void;

  // Time & Global Controls
  isPlaying: boolean;
  setIsPlaying: (v: boolean) => void;
  slowMo: SlowMoFactor;
  setSlowMo: (s: SlowMoFactor) => void;
  stepNonce: number;
  triggerStepFrame: () => void;
  simTimeRef: React.MutableRefObject<number>;

  audioEnabled: boolean;
  setAudioEnabled: (v: boolean) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraNonce: number;
  showTools: boolean;
  setShowTools: (v: boolean) => void;
  showHud: boolean;
  setShowHud: (v: boolean) => void;
  showLogModal: boolean;
  setShowLogModal: (v: boolean) => void;
  showWaveBenefitsModal: boolean;
  setShowWaveBenefitsModal: (v: boolean) => void;

  // Modul 1: Getaran
  pendulumLength: number;
  setPendulumLength: (v: number) => void;
  pendulumMass: number;
  setPendulumMass: (v: number) => void;
  springK: number;
  setSpringK: (v: number) => void;
  rulerLengthCm: number;
  setRulerLengthCm: (v: number) => void;
  vibAmplitude: number;
  setVibAmplitude: (v: number) => void;
  stopwatchRunning: boolean;
  setStopwatchRunning: (v: boolean) => void;
  stopwatchSec: number;
  setStopwatchSec: React.Dispatch<React.SetStateAction<number>>;
  cycleCount: number;
  setCycleCount: React.Dispatch<React.SetStateAction<number>>;
  resetStopwatch: () => void;

  // Modul 2: Gelombang
  waveFreq: number;
  setWaveFreq: (v: number) => void;
  waveAmp: number;
  setWaveAmp: (v: number) => void;
  waveSpeed: number;
  setWaveSpeed: (v: number) => void;
  rulerOffsetX: number;
  setRulerOffsetX: (v: number) => void;

  // Modul 3: Akustik & Resonansi
  vacuumOn: boolean;
  setVacuumOn: (v: boolean) => void;
  airDensity: number;
  setAirDensity: (v: number) => void;
  mediumType: MediumType;
  setMediumType: (m: MediumType) => void;
  mediumPulseNonce: number;
  triggerMediumPulse: () => void;
  spectrumFreq: number;
  setSpectrumFreq: (v: number) => void;
  spectrumAmp: number;
  setSpectrumAmp: (v: number) => void;
  forkFreqA: number;
  setForkFreqA: (v: number) => void;
  forkFreqB: number;
  setForkFreqB: (v: number) => void;
  forkStrikeNonce: number;
  triggerForkStrike: () => void;
  airColumnCm: number;
  setAirColumnCm: (v: number) => void;
  columnFreqHz: number;
  setColumnFreqHz: (v: number) => void;

  // Modul 4: Pemantulan & Kelajuan Bunyi
  cliffDistanceM: number;
  setCliffDistanceM: (v: number) => void;
  airTempC: number;
  setAirTempC: (v: number) => void;
  echoPulseNonce: number;
  triggerEchoPulse: () => void;
  sonarDepthM: number;
  setSonarDepthM: (v: number) => void;
  sonarPulseNonce: number;
  triggerSonarPulse: () => void;
  roomMaterial: RoomMaterialType;
  setRoomMaterial: (m: RoomMaterialType) => void;
  studioClapNonce: number;
  triggerStudioClap: () => void;

  // Logs & Reset
  logs: ObservationLog[];
  addLog: (entry: Omit<ObservationLog, 'id' | 'timestamp'>) => void;
  deleteLog: (id: string) => void;
  clearLogs: () => void;
  resetCurrentModule: () => void;
}

const STORAGE_KEY = 'vibrawave_logs_v1';

const VibraContext = createContext<VibraContextValue | null>(null);

export const VibraProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('getaran');
  const [vibrationObject, setVibrationObject] = useState<VibrationObjectType>('bandul');
  const [waveMode, setWaveMode] = useState<WaveModeType>('transversal');
  const [acousticsLab, setAcousticsLab] = useState<AcousticsLabType>('vakum');
  const [echoLab, setEchoLab] = useState<EchoLabType>('tebing');

  const [isPlaying, setIsPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState<SlowMoFactor>(1);
  const [stepNonce, setStepNonce] = useState(0);
  const simTimeRef = useRef(0);

  const [audioEnabled, setAudioEnabled] = useState(false);
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraNonce, setCameraNonce] = useState(0);
  const [showTools, setShowTools] = useState(true);
  const [showHud, setShowHud] = useState(true);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showWaveBenefitsModal, setShowWaveBenefitsModal] = useState(false);

  // Modul 1: Getaran
  const [pendulumLength, setPendulumLength] = useState(1.2);
  const [pendulumMass, setPendulumMass] = useState(0.8);
  const [springK, setSpringK] = useState(28);
  const [rulerLengthCm, setRulerLengthCm] = useState(20);
  const [vibAmplitude, setVibAmplitude] = useState(0.65);
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [stopwatchSec, setStopwatchSec] = useState(0);
  const [cycleCount, setCycleCount] = useState(0);

  // Modul 2: Gelombang
  const [waveFreq, setWaveFreq] = useState(1.5);
  const [waveAmp, setWaveAmp] = useState(0.65);
  const [waveSpeed, setWaveSpeed] = useState(6.0);
  const [rulerOffsetX, setRulerOffsetX] = useState(0);

  // Modul 3: Akustik
  const [vacuumOn, setVacuumOn] = useState(false);
  const [airDensity, setAirDensity] = useState(1);
  const [mediumType, setMediumType] = useState<MediumType>('udara');
  const [mediumPulseNonce, setMediumPulseNonce] = useState(1);
  const [spectrumFreq, setSpectrumFreq] = useState(440);
  const [spectrumAmp, setSpectrumAmp] = useState(0.65);
  const [forkFreqA, setForkFreqA] = useState(440);
  const [forkFreqB, setForkFreqB] = useState(440);
  const [forkStrikeNonce, setForkStrikeNonce] = useState(0);
  const [airColumnCm, setAirColumnCm] = useState(25);
  const [columnFreqHz, setColumnFreqHz] = useState(340);

  // Modul 4: Pemantulan
  const [cliffDistanceM, setCliffDistanceM] = useState(240);
  const [airTempC, setAirTempC] = useState(25);
  const [echoPulseNonce, setEchoPulseNonce] = useState(0);
  const [sonarDepthM, setSonarDepthM] = useState(900);
  const [sonarPulseNonce, setSonarPulseNonce] = useState(0);
  const [roomMaterial, setRoomMaterial] = useState<RoomMaterialType>('beton');
  const [studioClapNonce, setStudioClapNonce] = useState(0);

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
      // ignore quota errors
    }
  }, [logs]);

  const setCameraPreset = useCallback((p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraNonce((n) => n + 1);
  }, []);

  const triggerStepFrame = useCallback(() => {
    setIsPlaying(false);
    setStepNonce((n) => n + 1);
  }, []);

  const resetStopwatch = useCallback(() => {
    setStopwatchRunning(false);
    setStopwatchSec(0);
    setCycleCount(0);
  }, []);

  const triggerMediumPulse = useCallback(() => setMediumPulseNonce((n) => n + 1), []);
  const triggerForkStrike = useCallback(() => setForkStrikeNonce((n) => n + 1), []);
  const triggerEchoPulse = useCallback(() => setEchoPulseNonce((n) => n + 1), []);
  const triggerSonarPulse = useCallback(() => setSonarPulseNonce((n) => n + 1), []);
  const triggerStudioClap = useCallback(() => setStudioClapNonce((n) => n + 1), []);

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
    setIsPlaying(true);
    setSlowMo(1);
    if (activeModule === 'getaran') {
      setPendulumLength(1.2);
      setPendulumMass(0.8);
      setSpringK(28);
      setRulerLengthCm(20);
      setVibAmplitude(0.65);
      resetStopwatch();
    } else if (activeModule === 'gelombang') {
      setWaveFreq(1.5);
      setWaveAmp(0.65);
      setWaveSpeed(6.0);
      setRulerOffsetX(0);
    } else if (activeModule === 'akustik') {
      setVacuumOn(false);
      setAirDensity(1);
      setMediumType('udara');
      setSpectrumFreq(440);
      setSpectrumAmp(0.65);
      setForkFreqA(440);
      setForkFreqB(440);
      setAirColumnCm(25);
      setColumnFreqHz(340);
    } else if (activeModule === 'pemantulan') {
      setCliffDistanceM(240);
      setAirTempC(25);
      setSonarDepthM(900);
      setRoomMaterial('beton');
    }
  }, [activeModule, resetStopwatch]);

  return (
    <VibraContext.Provider
      value={{
        activeModule,
        setActiveModule,
        vibrationObject,
        setVibrationObject,
        waveMode,
        setWaveMode,
        acousticsLab,
        setAcousticsLab,
        echoLab,
        setEchoLab,
        isPlaying,
        setIsPlaying,
        slowMo,
        setSlowMo,
        stepNonce,
        triggerStepFrame,
        simTimeRef,
        audioEnabled,
        setAudioEnabled,
        cameraPreset,
        setCameraPreset,
        cameraNonce,
        showTools,
        setShowTools,
        showHud,
        setShowHud,
        showLogModal,
        setShowLogModal,
        showWaveBenefitsModal,
        setShowWaveBenefitsModal,
        pendulumLength,
        setPendulumLength,
        pendulumMass,
        setPendulumMass,
        springK,
        setSpringK,
        rulerLengthCm,
        setRulerLengthCm,
        vibAmplitude,
        setVibAmplitude,
        stopwatchRunning,
        setStopwatchRunning,
        stopwatchSec,
        setStopwatchSec,
        cycleCount,
        setCycleCount,
        resetStopwatch,
        waveFreq,
        setWaveFreq,
        waveAmp,
        setWaveAmp,
        waveSpeed,
        setWaveSpeed,
        rulerOffsetX,
        setRulerOffsetX,
        vacuumOn,
        setVacuumOn,
        airDensity,
        setAirDensity,
        mediumType,
        setMediumType,
        mediumPulseNonce,
        triggerMediumPulse,
        spectrumFreq,
        setSpectrumFreq,
        spectrumAmp,
        setSpectrumAmp,
        forkFreqA,
        setForkFreqA,
        forkFreqB,
        setForkFreqB,
        forkStrikeNonce,
        triggerForkStrike,
        airColumnCm,
        setAirColumnCm,
        columnFreqHz,
        setColumnFreqHz,
        cliffDistanceM,
        setCliffDistanceM,
        airTempC,
        setAirTempC,
        echoPulseNonce,
        triggerEchoPulse,
        sonarDepthM,
        setSonarDepthM,
        sonarPulseNonce,
        triggerSonarPulse,
        roomMaterial,
        setRoomMaterial,
        studioClapNonce,
        triggerStudioClap,
        logs,
        addLog,
        deleteLog,
        clearLogs,
        resetCurrentModule,
      }}
    >
      {children}
    </VibraContext.Provider>
  );
};

export function useVibra() {
  const ctx = useContext(VibraContext);
  if (!ctx) throw new Error('useVibra must be used within VibraProvider');
  return ctx;
}
