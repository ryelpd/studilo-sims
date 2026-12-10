import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  BenchSubLab,
  CorrectionLensType,
  EyeCondition,
  InstrumentId,
  MediumBarrierType,
  ModuleId,
  OpticsComponentType,
  PropertyStationId,
} from '../physics/opticsEngine';
import { defaultEyePatient, magnifierMaxAccommodationObjectCm, type EyePatient } from '../physics/opticsEngine';
import type { BenchLens } from '../physics/lensSystem';

export type CameraPreset = 'iso' | 'front' | 'top';

export interface ObservationLogEntry {
  id: string;
  timestamp: string;
  module: string;
  summary: string;
  metrics: string;
  /** Numeric measurement for graphs (Cermin & Lensa). Older entries have none. */
  data?: LensMeasurement;
}

export interface LensMeasurement {
  /** Optic type label used to group points, e.g. "Lensa Cembung". */
  optic: string;
  focalCm: number;
  sCm: number;
  /** Signed image distance; null when the image is at infinity (JSON has no Infinity). */
  sPrimeCm: number | null;
  /** True when s' was read from a sharp image on the screen. */
  fromScreen: boolean;
}

export type RayLabMode = 'single' | 'bench';

/** The free bench reads positions off the rail scale, 0 cm at the left end to 90 cm at the right. */
export const BENCH_RAIL_LENGTH_CM = 90;
export const DEFAULT_BENCH_LENSES: BenchLens[] = [{ id: 'L1', kind: 'convex', focalCm: 10, xCm: 35 }];

const LOGS_STORAGE_KEY = 'optikalab_logs_v1';

function loadLogs(): ObservationLogEntry[] {
  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ObservationLogEntry[]) : [];
  } catch {
    return [];
  }
}

interface OpticsContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  cameraPreset: CameraPreset;
  cameraTriggerId: number;
  setCameraPreset: (p: CameraPreset) => void;
  resetCamera: () => void;

  showTools: boolean;
  setShowTools: (v: boolean) => void;
  hudHidden: boolean;
  setHudHidden: (v: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (v: boolean) => void;
  dataTableOpen: boolean;
  setDataTableOpen: (v: boolean) => void;

  // Module 1: Optical Bench
  benchSubLab: BenchSubLab;
  setBenchSubLab: (s: BenchSubLab) => void;
  propertyStation: PropertyStationId;
  setPropertyStation: (p: PropertyStationId) => void;
  cardboardShift: number; // -1.4..1.4
  setCardboardShift: (v: number) => void;
  barrierType: MediumBarrierType;
  setBarrierType: (b: MediumBarrierType) => void;
  reflectionAngleDeg: number;
  setReflectionAngleDeg: (v: number) => void;
  diffuseSurface: boolean;
  setDiffuseSurface: (v: boolean) => void;
  refractionAngleDeg: number;
  setRefractionAngleDeg: (v: number) => void;
  mediumTopId: 'udara' | 'air' | 'kaca' | 'berlian';
  setMediumTopId: (id: 'udara' | 'air' | 'kaca' | 'berlian') => void;
  mediumBottomId: 'udara' | 'air' | 'kaca' | 'berlian';
  setMediumBottomId: (id: 'udara' | 'air' | 'kaca' | 'berlian') => void;

  // Module 2: Ray Lab (Mirrors & Lenses)
  opticsType: OpticsComponentType;
  setOpticsType: (t: OpticsComponentType) => void;
  focalLengthCm: number;
  setFocalLengthCm: (v: number) => void;
  objectDistanceCm: number;
  setObjectDistanceCm: (v: number) => void;
  objectHeightCm: number;
  setObjectHeightCm: (v: number) => void;
  showPrincipalRays: boolean;
  setShowPrincipalRays: (v: boolean) => void;
  showVirtualExtensions: boolean;
  setShowVirtualExtensions: (v: boolean) => void;
  rayLabMode: RayLabMode;
  setRayLabMode: (m: RayLabMode) => void;
  screenEnabled: boolean;
  setScreenEnabled: (v: boolean) => void;
  /** Single-optic mode: distance from the mirror/lens to the screen, cm. */
  screenDistanceCm: number;
  setScreenDistanceCm: (v: number) => void;
  // Free bench (positions are rail readings in cm, 0..BENCH_RAIL_LENGTH_CM)
  benchObjectXCm: number;
  setBenchObjectXCm: (v: number) => void;
  benchLenses: BenchLens[];
  setBenchLenses: React.Dispatch<React.SetStateAction<BenchLens[]>>;
  benchScreenXCm: number;
  setBenchScreenXCm: (v: number) => void;

  // Module 3: Eye Lab
  eyeCondition: EyeCondition;
  setEyeCondition: (c: EyeCondition) => void;
  eyeObjectMode: 'dekat' | 'jauh';
  setEyeObjectMode: (m: 'dekat' | 'jauh') => void;
  eyeLightIntensity: number;
  setEyeLightIntensity: (v: number) => void;
  eyeCorrectionType: CorrectionLensType;
  setEyeCorrectionType: (t: CorrectionLensType) => void;
  eyeCorrectionDiopter: number;
  setEyeCorrectionDiopter: (v: number) => void;
  eyePatient: EyePatient;
  setEyePatient: (p: EyePatient) => void;

  // Module 4: Optical Instruments
  instrumentId: InstrumentId;
  setInstrumentId: (id: InstrumentId) => void;
  cameraFocusPos: number; // -1..1
  setCameraFocusPos: (v: number) => void;
  cameraAperture: number; // 0.2..1
  setCameraAperture: (v: number) => void;
  lupObjectCm: number;
  setLupObjectCm: (v: number) => void;
  microscopeShift: number; // -0.5..0.5
  setMicroscopeShift: (v: number) => void;
  telescopeTubeDelta: number; // -1..1
  setTelescopeTubeDelta: (v: number) => void;
  periscopeAngle1: number;
  setPeriscopeAngle1: (v: number) => void;
  periscopeAngle2: number;
  setPeriscopeAngle2: (v: number) => void;

  // Data Logs
  logs: ObservationLogEntry[];
  addLog: (module: string, summary: string, metrics: string, data?: LensMeasurement) => void;
  clearLogs: () => void;
}

const OpticsContext = createContext<OpticsContextValue | null>(null);

export const OpticsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('bench');
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraTriggerId, setCameraTriggerId] = useState(0);

  const [showTools, setShowTools] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [dataTableOpen, setDataTableOpen] = useState(false);

  // Module 1
  const [benchSubLab, setBenchSubLab] = useState<BenchSubLab>('properties');
  const [propertyStation, setPropertyStation] = useState<PropertyStationId>('dispersi');
  const [cardboardShift, setCardboardShift] = useState(0);
  const [barrierType, setBarrierType] = useState<MediumBarrierType>('kaca_bening');
  const [reflectionAngleDeg, setReflectionAngleDeg] = useState(35);
  const [diffuseSurface, setDiffuseSurface] = useState(false);
  const [refractionAngleDeg, setRefractionAngleDeg] = useState(40);
  const [mediumTopId, setMediumTopId] = useState<'udara' | 'air' | 'kaca' | 'berlian'>('udara');
  const [mediumBottomId, setMediumBottomId] = useState<'udara' | 'air' | 'kaca' | 'berlian'>('air');

  // Module 2
  const [opticsType, setOpticsType] = useState<OpticsComponentType>('concave_mirror');
  const [focalLengthCm, setFocalLengthCm] = useState(15);
  const [objectDistanceCm, setObjectDistanceCm] = useState(22);
  const [objectHeightCm, setObjectHeightCm] = useState(6);
  const [showPrincipalRays, setShowPrincipalRays] = useState(true);
  const [showVirtualExtensions, setShowVirtualExtensions] = useState(true);
  const [rayLabMode, setRayLabMode] = useState<RayLabMode>('single');
  const [screenEnabled, setScreenEnabled] = useState(false);
  const [screenDistanceCm, setScreenDistanceCm] = useState(30);
  const [benchObjectXCm, setBenchObjectXCm] = useState(5);
  const [benchLenses, setBenchLenses] = useState<BenchLens[]>(DEFAULT_BENCH_LENSES);
  const [benchScreenXCm, setBenchScreenXCm] = useState(65);

  // Module 3
  const [eyeCondition, setEyeConditionState] = useState<EyeCondition>('miopi');
  const [eyeObjectMode, setEyeObjectMode] = useState<'dekat' | 'jauh'>('jauh');
  const [eyeLightIntensity, setEyeLightIntensity] = useState(60);
  const [eyeCorrectionType, setEyeCorrectionType] = useState<CorrectionLensType>('none');
  const [eyeCorrectionDiopter, setEyeCorrectionDiopter] = useState(0);
  const [eyePatient, setEyePatient] = useState<EyePatient>(() => defaultEyePatient('miopi'));

  const setEyeCondition = useCallback((cond: EyeCondition) => {
    setEyeConditionState(cond);
    setEyePatient(defaultEyePatient(cond));
    setEyeCorrectionType('none');
    setEyeCorrectionDiopter(0);
    if (cond === 'miopi') setEyeObjectMode('jauh');
    if (cond === 'hipermetropi') setEyeObjectMode('dekat');
  }, []);

  // Module 4
  const [instrumentId, setInstrumentId] = useState<InstrumentId>('kamera');
  const [cameraFocusPos, setCameraFocusPos] = useState(0.25);
  const [cameraAperture, setCameraAperture] = useState(0.65);
  const [lupObjectCm, setLupObjectCm] = useState(() => magnifierMaxAccommodationObjectCm());
  const [microscopeShift, setMicroscopeShift] = useState(0);
  const [telescopeTubeDelta, setTelescopeTubeDelta] = useState(0);
  const [periscopeAngle1, setPeriscopeAngle1] = useState(45);
  const [periscopeAngle2, setPeriscopeAngle2] = useState(45);

  const [logs, setLogs] = useState<ObservationLogEntry[]>(loadLogs);

  useEffect(() => {
    try {
      localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // ignore storage quota errors
    }
  }, [logs]);

  const setCameraPreset = useCallback((p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraTriggerId((n) => n + 1);
  }, []);

  const resetCamera = useCallback(() => {
    setCameraPresetState('iso');
    setCameraTriggerId((n) => n + 1);
  }, []);

  const addLog = useCallback((module: string, summary: string, metrics: string, data?: LensMeasurement) => {
    const entry: ObservationLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      module,
      summary,
      metrics,
      ...(data ? { data } : {}),
    };
    setLogs((prev) => [entry, ...prev]);
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
    localStorage.removeItem(LOGS_STORAGE_KEY);
  }, []);

  return (
    <OpticsContext.Provider
      value={{
        activeModule,
        setActiveModule,
        cameraPreset,
        cameraTriggerId,
        setCameraPreset,
        resetCamera,
        showTools,
        setShowTools,
        hudHidden,
        setHudHidden,
        inspectorOpen,
        setInspectorOpen,
        dataTableOpen,
        setDataTableOpen,
        benchSubLab,
        setBenchSubLab,
        propertyStation,
        setPropertyStation,
        cardboardShift,
        setCardboardShift,
        barrierType,
        setBarrierType,
        reflectionAngleDeg,
        setReflectionAngleDeg,
        diffuseSurface,
        setDiffuseSurface,
        refractionAngleDeg,
        setRefractionAngleDeg,
        mediumTopId,
        setMediumTopId,
        mediumBottomId,
        setMediumBottomId,
        opticsType,
        setOpticsType,
        focalLengthCm,
        setFocalLengthCm,
        objectDistanceCm,
        setObjectDistanceCm,
        objectHeightCm,
        setObjectHeightCm,
        showPrincipalRays,
        setShowPrincipalRays,
        showVirtualExtensions,
        setShowVirtualExtensions,
        rayLabMode,
        setRayLabMode,
        screenEnabled,
        setScreenEnabled,
        screenDistanceCm,
        setScreenDistanceCm,
        benchObjectXCm,
        setBenchObjectXCm,
        benchLenses,
        setBenchLenses,
        benchScreenXCm,
        setBenchScreenXCm,
        eyeCondition,
        setEyeCondition,
        eyeObjectMode,
        setEyeObjectMode,
        eyeLightIntensity,
        setEyeLightIntensity,
        eyeCorrectionType,
        setEyeCorrectionType,
        eyeCorrectionDiopter,
        setEyeCorrectionDiopter,
        eyePatient,
        setEyePatient,
        instrumentId,
        setInstrumentId,
        cameraFocusPos,
        setCameraFocusPos,
        cameraAperture,
        setCameraAperture,
        lupObjectCm,
        setLupObjectCm,
        microscopeShift,
        setMicroscopeShift,
        telescopeTubeDelta,
        setTelescopeTubeDelta,
        periscopeAngle1,
        setPeriscopeAngle1,
        periscopeAngle2,
        setPeriscopeAngle2,
        logs,
        addLog,
        clearLogs,
      }}
    >
      {children}
    </OpticsContext.Provider>
  );
};

export function useOptics(): OpticsContextValue {
  const ctx = useContext(OpticsContext);
  if (!ctx) throw new Error('useOptics must be used inside OpticsProvider');
  return ctx;
}
