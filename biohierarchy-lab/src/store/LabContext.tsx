import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AssessmentProgress,
  CellSubMode,
  HierarchySubMode,
  HumanSystemId,
  InspectorPayload,
  LabMode,
  ModuleId,
  OrganSubMode,
  SpecimenType,
  TissueSubMode,
} from '../types/lab';
import { computeLabReport, type LabReportSummary } from '../utils/scoring';

const STORAGE_KEY = 'biohierarchy_lab_v1';

const DEFAULT_PROGRESS: AssessmentProgress = {
  studentName: '',
  studentClass: 'VIII-A',
  cellBuilderPlacedAnimal: [],
  cellBuilderPlacedPlant: [],
  cellBuilderMistakes: 0,
  cellCompareAnswers: {},
  tissueDissectLeaf: {},
  tissueDissectStomach: {},
  tissueComparePlaced: {},
  tissueMistakes: 0,
  assembledSystems: {},
  hierarchyAnimalSolved: false,
  hierarchyPlantSolved: false,
  dominoConclusionsSolved: [],
  wrongAttemptsByKey: {},
};

function loadProgress(): AssessmentProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<AssessmentProgress>;
    return { ...DEFAULT_PROGRESS, ...parsed };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export interface CameraState {
  x: number;
  y: number;
  scale: number;
}

interface LabContextValue {
  activeModule: ModuleId;
  setActiveModule: (mod: ModuleId) => void;
  specimen: SpecimenType;
  setSpecimen: (spec: SpecimenType) => void;
  labMode: LabMode;
  setLabMode: (mode: LabMode) => void;

  // Sub-modes per module
  cellSubMode: CellSubMode;
  setCellSubMode: (m: CellSubMode) => void;
  tissueSubMode: TissueSubMode;
  setTissueSubMode: (m: TissueSubMode) => void;
  organSubMode: OrganSubMode;
  setOrganSubMode: (m: OrganSubMode) => void;
  humanSystemId: HumanSystemId;
  setHumanSystemId: (id: HumanSystemId) => void;
  hierarchySubMode: HierarchySubMode;
  setHierarchySubMode: (m: HierarchySubMode) => void;

  // HUD & Inspector
  hudHidden: boolean;
  setHudHidden: (v: boolean) => void;
  inspector: InspectorPayload | null;
  setInspector: (payload: InspectorPayload | null) => void;
  inspectorMinimized: boolean;
  setInspectorMinimized: (v: boolean) => void;

  // Modals
  glossaryOpen: boolean;
  glossarySearch: string;
  openGlossary: (termQuery?: string) => void;
  closeGlossary: () => void;
  setGlossarySearch: (q: string) => void;
  reportOpen: boolean;
  setReportOpen: (v: boolean) => void;

  // Camera & Zoom
  camera: CameraState;
  setCamera: React.Dispatch<React.SetStateAction<CameraState>>;
  resetCamera: () => void;
  bioZoomValue: number; // 0..100 continuous slider
  setBioZoomValue: (val: number) => void;

  // Assessment & Progress mutations
  progress: AssessmentProgress;
  report: LabReportSummary;
  updateStudentInfo: (name: string, studentClass: string) => void;
  recordCellPlacement: (cell: 'animal' | 'plant', organelleId: string) => void;
  resetCellBuilder: (cell: 'animal' | 'plant') => void;
  recordWrongAttempt: (challengeKey: string, category?: 'cell' | 'tissue') => number;
  setCellCompareAnswer: (rowId: string, side: 'plant' | 'animal', val: string) => void;
  setTissueDissectAnswer: (organ: 'leaf' | 'stomach', layerId: string, tissueId: string) => void;
  setTissueComparePlacement: (cardId: string, side: 'plant' | 'animal') => void;
  recordSystemOrganPlaced: (systemId: string, organId: string) => void;
  resetSystemAssembly: (systemId: string) => void;
  markHierarchySolved: (path: 'animal' | 'plant') => void;
  markDominoSolved: (scenarioId: string) => void;
  resetAllProgress: () => void;
}

const LabContext = createContext<LabContextValue | null>(null);

const MODULE_TO_ZOOM: Record<ModuleId, number> = {
  cell: 92,
  tissue: 68,
  organ: 38,
  hierarchy: 10,
};

export const LabProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModuleState] = useState<ModuleId>('cell');
  const [specimen, setSpecimenState] = useState<SpecimenType>('plant');
  const [labMode, setLabMode] = useState<LabMode>('explore');

  const [cellSubMode, setCellSubMode] = useState<CellSubMode>('inspect');
  const [tissueSubMode, setTissueSubMode] = useState<TissueSubMode>('microscope');
  const [organSubMode, setOrganSubMode] = useState<OrganSubMode>('explore');
  const [humanSystemId, setHumanSystemId] = useState<HumanSystemId>('digestive');
  const [hierarchySubMode, setHierarchySubMode] = useState<HierarchySubMode>('chain');

  const [hudHidden, setHudHidden] = useState(false);
  const [inspector, setInspectorState] = useState<InspectorPayload | null>(null);
  const [inspectorMinimized, setInspectorMinimized] = useState(false);

  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [glossarySearch, setGlossarySearch] = useState('');
  const [reportOpen, setReportOpen] = useState(false);

  const [camera, setCamera] = useState<CameraState>({ x: 0, y: 0, scale: 1 });
  const [bioZoomValue, setBioZoomValueState] = useState<number>(92);

  const [progress, setProgress] = useState<AssessmentProgress>(loadProgress);
  // Synchronous mirror of wrong-attempt counts: the setProgress updater may run after
  // recordWrongAttempt returns, so the count it reports must not depend on it.
  const wrongAttemptsRef = useRef<Record<string, number>>(progress.wrongAttemptsByKey);
  useEffect(() => {
    wrongAttemptsRef.current = progress.wrongAttemptsByKey;
  }, [progress.wrongAttemptsByKey]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [progress]);

  const resetCamera = useCallback(() => {
    setCamera({ x: 0, y: 0, scale: 1 });
  }, []);

  const setActiveModule = useCallback(
    (mod: ModuleId) => {
      setActiveModuleState(mod);
      setBioZoomValueState(MODULE_TO_ZOOM[mod]);
      setInspectorState(null);
      setCamera({ x: 0, y: 0, scale: 1 });
    },
    []
  );

  const setSpecimen = useCallback(
    (spec: SpecimenType) => {
      setSpecimenState(spec);
      if (spec === 'compare') {
        if (activeModule === 'cell') setCellSubMode('compare');
        if (activeModule === 'tissue') setTissueSubMode('compare');
      } else {
        if (activeModule === 'cell' && cellSubMode === 'compare') setCellSubMode('inspect');
        if (activeModule === 'tissue' && tissueSubMode === 'compare') setTissueSubMode('microscope');
      }
      setInspectorState(null);
    },
    [activeModule, cellSubMode, tissueSubMode]
  );

  const setBioZoomValue = useCallback((val: number) => {
    setBioZoomValueState(val);
    // Map continuous slider 0..100 to the 4 biological scales
    if (val >= 78) {
      setActiveModuleState('cell');
    } else if (val >= 52) {
      setActiveModuleState('tissue');
    } else if (val >= 22) {
      setActiveModuleState('organ');
    } else {
      setActiveModuleState('hierarchy');
    }
  }, []);

  const setInspector = useCallback((payload: InspectorPayload | null) => {
    setInspectorState(payload);
    setInspectorMinimized(false);
  }, []);

  const openGlossary = useCallback((termQuery?: string) => {
    setGlossarySearch(termQuery ?? '');
    setGlossaryOpen(true);
  }, []);

  const closeGlossary = useCallback(() => {
    setGlossaryOpen(false);
  }, []);

  const updateStudentInfo = useCallback((studentName: string, studentClass: string) => {
    setProgress((p) => ({ ...p, studentName, studentClass }));
  }, []);

  const recordCellPlacement = useCallback((cell: 'animal' | 'plant', organelleId: string) => {
    setProgress((p) => {
      if (cell === 'animal') {
        if (p.cellBuilderPlacedAnimal.includes(organelleId)) return p;
        return { ...p, cellBuilderPlacedAnimal: [...p.cellBuilderPlacedAnimal, organelleId] };
      }
      if (p.cellBuilderPlacedPlant.includes(organelleId)) return p;
      return { ...p, cellBuilderPlacedPlant: [...p.cellBuilderPlacedPlant, organelleId] };
    });
  }, []);

  const resetCellBuilder = useCallback((cell: 'animal' | 'plant') => {
    setProgress((p) =>
      cell === 'animal'
        ? { ...p, cellBuilderPlacedAnimal: [] }
        : { ...p, cellBuilderPlacedPlant: [] }
    );
  }, []);

  const recordWrongAttempt = useCallback((challengeKey: string, category?: 'cell' | 'tissue') => {
    const nextCount = (wrongAttemptsRef.current[challengeKey] ?? 0) + 1;
    wrongAttemptsRef.current = { ...wrongAttemptsRef.current, [challengeKey]: nextCount };
    setProgress((p) => {
      return {
        ...p,
        cellBuilderMistakes: category === 'cell' ? p.cellBuilderMistakes + 1 : p.cellBuilderMistakes,
        tissueMistakes: category === 'tissue' ? p.tissueMistakes + 1 : p.tissueMistakes,
        wrongAttemptsByKey: {
          ...p.wrongAttemptsByKey,
          [challengeKey]: nextCount,
        },
      };
    });
    return nextCount;
  }, []);

  const setCellCompareAnswer = useCallback((rowId: string, side: 'plant' | 'animal', val: string) => {
    setProgress((p) => ({
      ...p,
      cellCompareAnswers: {
        ...p.cellCompareAnswers,
        [rowId]: {
          ...p.cellCompareAnswers[rowId],
          [side]: val,
        },
      },
    }));
  }, []);

  const setTissueDissectAnswer = useCallback(
    (organ: 'leaf' | 'stomach', layerId: string, tissueId: string) => {
      setProgress((p) => {
        if (organ === 'leaf') {
          return { ...p, tissueDissectLeaf: { ...p.tissueDissectLeaf, [layerId]: tissueId } };
        }
        return { ...p, tissueDissectStomach: { ...p.tissueDissectStomach, [layerId]: tissueId } };
      });
    },
    []
  );

  const setTissueComparePlacement = useCallback((cardId: string, side: 'plant' | 'animal') => {
    setProgress((p) => ({
      ...p,
      tissueComparePlaced: { ...p.tissueComparePlaced, [cardId]: side },
    }));
  }, []);

  const recordSystemOrganPlaced = useCallback((systemId: string, organId: string) => {
    setProgress((p) => {
      const prev = p.assembledSystems[systemId] ?? [];
      if (prev.includes(organId)) return p;
      return {
        ...p,
        assembledSystems: {
          ...p.assembledSystems,
          [systemId]: [...prev, organId],
        },
      };
    });
  }, []);

  const resetSystemAssembly = useCallback((systemId: string) => {
    setProgress((p) => ({
      ...p,
      assembledSystems: {
        ...p.assembledSystems,
        [systemId]: [],
      },
    }));
  }, []);

  const markHierarchySolved = useCallback((path: 'animal' | 'plant') => {
    setProgress((p) => ({
      ...p,
      hierarchyAnimalSolved: path === 'animal' ? true : p.hierarchyAnimalSolved,
      hierarchyPlantSolved: path === 'plant' ? true : p.hierarchyPlantSolved,
    }));
  }, []);

  const markDominoSolved = useCallback((scenarioId: string) => {
    setProgress((p) => {
      if (p.dominoConclusionsSolved.includes(scenarioId)) return p;
      return {
        ...p,
        dominoConclusionsSolved: [...p.dominoConclusionsSolved, scenarioId],
      };
    });
  }, []);

  const resetAllProgress = useCallback(() => {
    setProgress(DEFAULT_PROGRESS);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const report = useMemo(() => computeLabReport(progress), [progress]);

  const value = useMemo<LabContextValue>(
    () => ({
      activeModule,
      setActiveModule,
      specimen,
      setSpecimen,
      labMode,
      setLabMode,
      cellSubMode,
      setCellSubMode,
      tissueSubMode,
      setTissueSubMode,
      organSubMode,
      setOrganSubMode,
      humanSystemId,
      setHumanSystemId,
      hierarchySubMode,
      setHierarchySubMode,
      hudHidden,
      setHudHidden,
      inspector,
      setInspector,
      inspectorMinimized,
      setInspectorMinimized,
      glossaryOpen,
      glossarySearch,
      openGlossary,
      closeGlossary,
      setGlossarySearch,
      reportOpen,
      setReportOpen,
      camera,
      setCamera,
      resetCamera,
      bioZoomValue,
      setBioZoomValue,
      progress,
      report,
      updateStudentInfo,
      recordCellPlacement,
      resetCellBuilder,
      recordWrongAttempt,
      setCellCompareAnswer,
      setTissueDissectAnswer,
      setTissueComparePlacement,
      recordSystemOrganPlaced,
      resetSystemAssembly,
      markHierarchySolved,
      markDominoSolved,
      resetAllProgress,
    }),
    [
      activeModule,
      setActiveModule,
      specimen,
      setSpecimen,
      labMode,
      cellSubMode,
      tissueSubMode,
      organSubMode,
      humanSystemId,
      hierarchySubMode,
      hudHidden,
      inspector,
      setInspector,
      inspectorMinimized,
      glossaryOpen,
      glossarySearch,
      openGlossary,
      closeGlossary,
      reportOpen,
      camera,
      resetCamera,
      bioZoomValue,
      setBioZoomValue,
      progress,
      report,
      updateStudentInfo,
      recordCellPlacement,
      resetCellBuilder,
      recordWrongAttempt,
      setCellCompareAnswer,
      setTissueDissectAnswer,
      setTissueComparePlacement,
      recordSystemOrganPlaced,
      resetSystemAssembly,
      markHierarchySolved,
      markDominoSolved,
      resetAllProgress,
    ]
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
};

export function useLab(): LabContextValue {
  const ctx = useContext(LabContext);
  if (!ctx) throw new Error('useLab must be used inside LabProvider');
  return ctx;
}
