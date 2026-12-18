import React, { createContext, useContext, useState } from 'react';
import { DECIMAL_CONTEXTS } from '../data/pecahData';
import { playLabSfx } from '../engine/audioSfx';
import { lcm } from '../engine/rationalEngine';
import type {
  AddSubOp,
  CameraPreset,
  DecimalContextId,
  DecimalItem,
  DecimalSubLab,
  DivideSubLab,
  ModuleId,
  MultiplySubLab,
  QualityTier,
  Rational,
  VisualTool,
} from '../types/fraction';

interface PecahContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  visualTool: VisualTool;
  setVisualTool: (v: VisualTool) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraTriggerId: number;
  resetCamera: () => void;
  qualityTier: QualityTier;
  setQualityTier: (q: QualityTier) => void;
  sfxEnabled: boolean;
  setSfxEnabled: (v: boolean) => void;
  showLabels: boolean;
  setShowLabels: (v: boolean) => void;
  showMathSteps: boolean;
  setShowMathSteps: (v: boolean) => void;
  hudHidden: boolean;
  setHudHidden: (v: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (v: boolean) => void;

  // Module 1: Add & Sub
  addSubOp: AddSubOp;
  setAddSubOp: (op: AddSubOp) => void;
  fracA: Rational;
  setFracA: (r: Rational) => void;
  fracB: Rational;
  setFracB: (r: Rational) => void;
  slicerDen: number;
  setSlicerDen: (d: number) => void;
  matchCommonDenominator: () => void;
  addSubCombined: boolean;
  toggleAddSubCombine: () => void;
  addSubSimplified: boolean;
  toggleAddSubSimplify: () => void;

  // Module 2: Multiply
  multiplySubLab: MultiplySubLab;
  setMultiplySubLab: (s: MultiplySubLab) => void;
  mulWhole: number;
  setMulWhole: (n: number) => void;
  mulFrac: Rational;
  setMulFrac: (r: Rational) => void;
  mulPoured: boolean;
  setMulPoured: (v: boolean) => void;
  mulGrouped: boolean;
  setMulGrouped: (v: boolean) => void;

  // Module 3: Divide
  divideSubLab: DivideSubLab;
  setDivideSubLab: (s: DivideSubLab) => void;
  divFrac: Rational;
  setDivFrac: (r: Rational) => void;
  divWhole: number;
  setDivWhole: (n: number) => void;
  divCrossSliced: boolean;
  setDivCrossSliced: (v: boolean) => void;
  pouredCups: number;
  pourNextCup: () => void;
  pourAllCups: () => void;
  resetCups: () => void;

  // Module 4: Decimal
  decimalSubLab: DecimalSubLab;
  setDecimalSubLab: (s: DecimalSubLab) => void;
  decWhole: number;
  setDecWhole: (w: number) => void;
  decFrac: Rational;
  setDecFrac: (r: Rational) => void;
  convertedToTenths: boolean;
  setConvertedToTenths: (v: boolean) => void;
  decimalContextId: DecimalContextId;
  setDecimalContextId: (id: DecimalContextId) => void;
  decimalItems: DecimalItem[];
  updateDecimalItemTenths: (id: string, tenths: number) => void;
  compareIds: [string, string];
  setCompareIds: (ids: [string, string]) => void;
  decimalSortOrder: 'none' | 'asc' | 'desc';
  setDecimalSortOrder: (o: 'none' | 'asc' | 'desc') => void;
  studentNote: string;
  setStudentNote: (s: string) => void;

  resetDesk: () => void;
}

const PecahContext = createContext<PecahContextValue | null>(null);

export const PecahProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('addsub');
  const [visualTool, setVisualTool] = useState<VisualTool>('bar');
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraTriggerId, setCameraTriggerId] = useState(0);
  const [qualityTier, setQualityTier] = useState<QualityTier>('high');
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showMathSteps, setShowMathSteps] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  // Module 1
  const [addSubOp, setAddSubOpState] = useState<AddSubOp>('add');
  const [fracA, setFracAState] = useState<Rational>({ num: 1, den: 2 });
  const [fracB, setFracBState] = useState<Rational>({ num: 1, den: 3 });
  const [slicerDen, setSlicerDen] = useState<number>(2);
  const [addSubCombined, setAddSubCombined] = useState(false);
  const [addSubSimplified, setAddSubSimplified] = useState(false);

  const setFracA = (r: Rational) => {
    setFracAState(r);
    setAddSubCombined(false);
    setAddSubSimplified(false);
  };
  const setFracB = (r: Rational) => {
    setFracBState(r);
    setAddSubCombined(false);
    setAddSubSimplified(false);
  };
  const setAddSubOp = (op: AddSubOp) => {
    setAddSubOpState(op);
    setAddSubCombined(false);
    setAddSubSimplified(false);
  };
  const matchCommonDenominator = () => {
    const common = lcm(fracA.den, fracB.den);
    setSlicerDen(common);
    setAddSubCombined(false);
    setAddSubSimplified(false);
    playLabSfx('slice', sfxEnabled);
  };
  const toggleAddSubCombine = () => {
    const common = lcm(fracA.den, fracB.den);
    if (slicerDen !== common) setSlicerDen(common);
    setAddSubCombined((v) => !v);
    setAddSubSimplified(false);
    playLabSfx('snap', sfxEnabled);
  };
  const toggleAddSubSimplify = () => {
    setAddSubSimplified((v) => !v);
    playLabSfx('snap', sfxEnabled);
  };

  // Module 2
  const [multiplySubLab, setMultiplySubLab] = useState<MultiplySubLab>('scale');
  const [mulWhole, setMulWholeState] = useState(4);
  const [mulFrac, setMulFracState] = useState<Rational>({ num: 2, den: 3 });
  const [mulPoured, setMulPoured] = useState(false);
  const [mulGrouped, setMulGrouped] = useState(false);

  const setMulWhole = (n: number) => {
    setMulWholeState(n);
    setMulPoured(false);
    setMulGrouped(false);
  };
  const setMulFrac = (r: Rational) => {
    setMulFracState(r);
    setMulPoured(false);
    setMulGrouped(false);
  };

  // Module 3
  const [divideSubLab, setDivideSubLab] = useState<DivideSubLab>('partitive');
  const [divFrac, setDivFracState] = useState<Rational>({ num: 3, den: 4 });
  const [divWhole, setDivWholeState] = useState(2);
  const [divCrossSliced, setDivCrossSliced] = useState(false);
  const [pouredCups, setPouredCups] = useState(0);

  const setDivFrac = (r: Rational) => {
    setDivFracState(r);
    setDivCrossSliced(false);
    setPouredCups(0);
  };
  const setDivWhole = (n: number) => {
    setDivWholeState(n);
    setDivCrossSliced(false);
    setPouredCups(0);
  };
  const maxCups = Math.ceil((divWhole * divFrac.den) / Math.max(1, divFrac.num));
  const pourNextCup = () => {
    setPouredCups((c) => Math.min(maxCups, c + 1));
    playLabSfx('pour', sfxEnabled);
  };
  const pourAllCups = () => {
    setPouredCups(maxCups);
    playLabSfx('pour', sfxEnabled);
  };
  const resetCups = () => {
    setPouredCups(0);
    playLabSfx('click', sfxEnabled);
  };

  // Module 4
  const [decimalSubLab, setDecimalSubLab] = useState<DecimalSubLab>('converter');
  const [decWhole, setDecWholeState] = useState(1);
  const [decFrac, setDecFracState] = useState<Rational>({ num: 3, den: 5 });
  const [convertedToTenths, setConvertedToTenths] = useState(false);
  const [decimalContextId, setDecimalContextIdState] = useState<DecimalContextId>('timbangan_buah');
  const [decimalItems, setDecimalItems] = useState<DecimalItem[]>(DECIMAL_CONTEXTS.timbangan_buah.items);
  const [compareIds, setCompareIds] = useState<[string, string]>([
    DECIMAL_CONTEXTS.timbangan_buah.items[0].id,
    DECIMAL_CONTEXTS.timbangan_buah.items[2].id,
  ]);
  const [decimalSortOrder, setDecimalSortOrder] = useState<'none' | 'asc' | 'desc'>('none');
  const [studentNote, setStudentNote] = useState(
    'Untuk menjumlahkan pecahan berpenyebut beda, potongannya harus disamakan dulu ukurannya.',
  );

  const setDecWhole = (w: number) => {
    setDecWholeState(w);
    setConvertedToTenths(false);
  };
  const setDecFrac = (r: Rational) => {
    setDecFracState(r);
    setConvertedToTenths(false);
  };
  const setDecimalContextId = (id: DecimalContextId) => {
    setDecimalContextIdState(id);
    const items = DECIMAL_CONTEXTS[id].items;
    setDecimalItems(items);
    setCompareIds([items[0].id, items[2].id]);
    setDecimalSortOrder('none');
  };
  const updateDecimalItemTenths = (id: string, tenths: number) => {
    setDecimalItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, valueTenths: Math.max(1, Math.min(99, tenths)) } : it)),
    );
  };

  const setCameraPreset = (p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraTriggerId((v) => v + 1);
  };
  const resetCamera = () => {
    setCameraPresetState('iso');
    setCameraTriggerId((v) => v + 1);
  };

  const resetDesk = () => {
    setFracAState({ num: 1, den: 2 });
    setFracBState({ num: 1, den: 3 });
    setSlicerDen(2);
    setAddSubCombined(false);
    setAddSubSimplified(false);
    setMulWholeState(4);
    setMulFracState({ num: 2, den: 3 });
    setMulPoured(false);
    setMulGrouped(false);
    setDivFracState({ num: 3, den: 4 });
    setDivWholeState(2);
    setDivCrossSliced(false);
    setPouredCups(0);
    setDecWholeState(1);
    setDecFracState({ num: 3, den: 5 });
    setConvertedToTenths(false);
    setDecimalSortOrder('none');
    resetCamera();
  };

  return (
    <PecahContext.Provider
      value={{
        activeModule,
        setActiveModule,
        visualTool,
        setVisualTool,
        cameraPreset,
        setCameraPreset,
        cameraTriggerId,
        resetCamera,
        qualityTier,
        setQualityTier,
        sfxEnabled,
        setSfxEnabled,
        showLabels,
        setShowLabels,
        showMathSteps,
        setShowMathSteps,
        hudHidden,
        setHudHidden,
        inspectorOpen,
        setInspectorOpen,
        addSubOp,
        setAddSubOp,
        fracA,
        setFracA,
        fracB,
        setFracB,
        slicerDen,
        setSlicerDen,
        matchCommonDenominator,
        addSubCombined,
        toggleAddSubCombine,
        addSubSimplified,
        toggleAddSubSimplify,
        multiplySubLab,
        setMultiplySubLab,
        mulWhole,
        setMulWhole,
        mulFrac,
        setMulFrac,
        mulPoured,
        setMulPoured,
        mulGrouped,
        setMulGrouped,
        divideSubLab,
        setDivideSubLab,
        divFrac,
        setDivFrac,
        divWhole,
        setDivWhole,
        divCrossSliced,
        setDivCrossSliced,
        pouredCups,
        pourNextCup,
        pourAllCups,
        resetCups,
        decimalSubLab,
        setDecimalSubLab,
        decWhole,
        setDecWhole,
        decFrac,
        setDecFrac,
        convertedToTenths,
        setConvertedToTenths,
        decimalContextId,
        setDecimalContextId,
        decimalItems,
        updateDecimalItemTenths,
        compareIds,
        setCompareIds,
        decimalSortOrder,
        setDecimalSortOrder,
        studentNote,
        setStudentNote,
        resetDesk,
      }}
    >
      {children}
    </PecahContext.Provider>
  );
};

export function usePecah() {
  const ctx = useContext(PecahContext);
  if (!ctx) throw new Error('usePecah must be used inside PecahProvider');
  return ctx;
}
