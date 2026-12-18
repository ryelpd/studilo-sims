import React, { createContext, useContext, useState } from 'react';
import { DATA_CONTEXT_PACKS } from '../data/jutaData';
import { playLabSfx, speakIndonesian } from '../engine/audioSfx';
import { makeGreedyRupiah } from '../engine/operationTrace';
import { fromDigitsMap, getDigitsMap, terbilangId } from '../engine/terbilang';
import type {
  CompareSubLab,
  ComposeSubLab,
  DataContextId,
  ModuleId,
  MoneyMode,
  OperationType,
  PlaceKey,
  RealDataCard,
} from '../types/numberLab';

interface JutaContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  sfxEnabled: boolean;
  setSfxEnabled: (v: boolean) => void;
  showDiskMode: boolean;
  setShowDiskMode: (v: boolean) => void;
  hudHidden: boolean;
  setHudHidden: (v: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (v: boolean) => void;

  // Module 1: Place Value & Number Line
  pvValue: number;
  setPvValue: (v: number) => void;
  addPlaceDisk: (key: PlaceKey, delta: number) => void;
  regroupFlashCol: PlaceKey | null;
  zoomStep: number; // 100000, 10000, 1000, 100, 10, 1
  setZoomStep: (s: number) => void;
  speakCurrentNumber: (n?: number) => void;

  // Module 2: Compare & Order
  compareSubLab: CompareSubLab;
  setCompareSubLab: (s: CompareSubLab) => void;
  cmpA: number;
  setCmpA: (v: number) => void;
  cmpB: number;
  setCmpB: (v: number) => void;
  scanColIndex: number | null; // 0..6 when scanning left to right
  runLeftToRightScan: () => void;
  dataContextId: DataContextId;
  setDataContextId: (id: DataContextId) => void;
  sorterCards: RealDataCard[];
  updateSorterCardValue: (id: string, val: number) => void;
  moveSorterCard: (id: string, dir: -1 | 1) => void;
  sortCards: (order: 'asc' | 'desc') => void;
  showSorterNumberLine: boolean;
  setShowSorterNumberLine: (v: boolean) => void;

  // Module 3: Compose & Rupiah
  composeSubLab: ComposeSubLab;
  setComposeSubLab: (s: ComposeSubLab) => void;
  arrowValue: number;
  setArrowValue: (v: number) => void;
  arrowStacked: boolean;
  setArrowStacked: (v: boolean) => void;
  moneyMode: MoneyMode;
  setMoneyMode: (m: MoneyMode) => void;
  targetMoney: number;
  setTargetMoney: (v: number) => void;
  billCounts: Record<number, number>;
  adjustBillCount: (denom: number, delta: number) => void;
  breakBill: (fromDenom: number, toDenom: number) => void;
  cartQuantities: Record<string, number>;
  adjustCartQty: (itemId: string, delta: number) => void;
  paidCounts: Record<number, number>;
  adjustPaidCount: (denom: number, delta: number) => void;

  // Module 4: Operations
  opType: OperationType;
  setOpType: (t: OperationType) => void;
  opA: number;
  setOpA: (v: number) => void;
  opB: number;
  setOpB: (v: number) => void;
  revealedSteps: number;
  revealNextStep: () => void;
  setStepCount: (count: number) => void;
  resetSteps: () => void;

  resetDesk: () => void;
}

const JutaContext = createContext<JutaContextValue | null>(null);

export const JutaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('place_value');
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [showDiskMode, setShowDiskMode] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(() => window.innerWidth >= 1100);

  // Module 1
  const [pvValue, setPvValueState] = useState(405_070);
  const [regroupFlashCol, setRegroupFlashCol] = useState<PlaceKey | null>(null);
  const [zoomStep, setZoomStep] = useState(100_000);

  const setPvValue = (v: number) => {
    setPvValueState(Math.max(0, Math.min(1_000_000, Math.trunc(v))));
  };

  const addPlaceDisk = (key: PlaceKey, delta: number) => {
    const map = getDigitsMap(pvValue);
    const current = map[key];
    if (delta > 0 && current === 9 && key !== 'jutaan') {
      // Base-10 carry animation! 10 disks merge into 1 disk on the left column
      const order: PlaceKey[] = ['jutaan', 'ratusan_ribu', 'puluhan_ribu', 'ribuan', 'ratusan', 'puluhan', 'satuan'];
      const idx = order.indexOf(key);
      const nextVal = Math.min(1_000_000, pvValue + (key === 'satuan' ? 1 : order[idx] === 'puluhan' ? 10 : order[idx] === 'ratusan' ? 100 : order[idx] === 'ribuan' ? 1000 : order[idx] === 'puluhan_ribu' ? 10000 : 100000));
      setPvValueState(nextVal);
      if (idx > 0) {
        setRegroupFlashCol(order[idx - 1]);
        setTimeout(() => setRegroupFlashCol(null), 650);
      }
      playLabSfx('regroup', sfxEnabled);
      return;
    }
    const nextDigit = Math.max(0, Math.min(9, current + delta));
    map[key] = nextDigit;
    setPvValueState(fromDigitsMap(map));
    playLabSfx('disk', sfxEnabled);
  };

  const speakCurrentNumber = (n = pvValue) => {
    speakIndonesian(terbilangId(n), true);
  };

  // Module 2
  const [compareSubLab, setCompareSubLab] = useState<CompareSubLab>('scanner');
  const [cmpA, setCmpAState] = useState(98_750);
  const [cmpB, setCmpBState] = useState(102_300);
  const [scanColIndex, setScanColIndex] = useState<number | null>(null);
  const [dataContextId, setDataContextIdState] = useState<DataContextId>('elektronik_sepeda');
  const [sorterCards, setSorterCards] = useState<RealDataCard[]>(DATA_CONTEXT_PACKS.elektronik_sepeda.cards);
  const [showSorterNumberLine, setShowSorterNumberLine] = useState(false);

  const scanTimer = React.useRef<number | undefined>(undefined);
  const stopScan = () => window.clearInterval(scanTimer.current);
  React.useEffect(() => stopScan, []);

  const setCmpA = (v: number) => {
    setCmpAState(Math.max(0, Math.min(1_000_000, Math.trunc(v))));
    stopScan();
    setScanColIndex(null);
  };
  const setCmpB = (v: number) => {
    setCmpBState(Math.max(0, Math.min(1_000_000, Math.trunc(v))));
    stopScan();
    setScanColIndex(null);
  };

  const runLeftToRightScan = () => {
    const mapA = getDigitsMap(cmpA);
    const mapB = getDigitsMap(cmpB);
    const keys: PlaceKey[] = ['jutaan', 'ratusan_ribu', 'puluhan_ribu', 'ribuan', 'ratusan', 'puluhan', 'satuan'];
    let firstDiff = 6;
    for (let i = 0; i < keys.length; i++) {
      if (mapA[keys[i]] !== mapB[keys[i]]) {
        firstDiff = i;
        break;
      }
    }
    let step = 0;
    setScanColIndex(0);
    playLabSfx('scan', sfxEnabled);
    stopScan();
    scanTimer.current = window.setInterval(() => {
      step += 1;
      if (step > firstDiff) {
        stopScan();
        return;
      }
      setScanColIndex(step);
      playLabSfx('scan', sfxEnabled);
    }, 340);
  };

  const setDataContextId = (id: DataContextId) => {
    setDataContextIdState(id);
    setSorterCards(DATA_CONTEXT_PACKS[id].cards);
  };

  const updateSorterCardValue = (id: string, val: number) => {
    const clean = Math.max(0, Math.min(1_000_000, Math.trunc(val)));
    setSorterCards((prev) => prev.map((c) => (c.id === id ? { ...c, value: clean } : c)));
  };

  const moveSorterCard = (id: string, dir: -1 | 1) => {
    setSorterCards((prev) => {
      const idx = prev.findIndex((c) => c.id === id);
      const next = idx + dir;
      if (idx < 0 || next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(next, 0, item);
      return copy;
    });
    playLabSfx('click', sfxEnabled);
  };

  const sortCards = (order: 'asc' | 'desc') => {
    setSorterCards((prev) =>
      [...prev].sort((a, b) => (order === 'asc' ? a.value - b.value : b.value - a.value)),
    );
    playLabSfx('regroup', sfxEnabled);
  };

  // Module 3
  const [composeSubLab, setComposeSubLab] = useState<ComposeSubLab>('arrow_cards');
  const [arrowValue, setArrowValueState] = useState(643_528);
  const [arrowStacked, setArrowStacked] = useState(false);
  const [moneyMode, setMoneyMode] = useState<MoneyMode>('decompose');
  const [targetMoney, setTargetMoneyState] = useState(275_500);
  const [billCounts, setBillCounts] = useState<Record<number, number>>(() => makeGreedyRupiah(275_500));
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>({
    k_sepatu: 1,
    k_tas: 1,
    k_buku: 1,
  });
  const [paidCounts, setPaidCounts] = useState<Record<number, number>>(() => makeGreedyRupiah(400_000));

  const setArrowValue = (v: number) => {
    setArrowValueState(Math.max(0, Math.min(999_999, Math.trunc(v))));
  };

  const setTargetMoney = (v: number) => {
    const clean = Math.max(100, Math.min(1_000_000, Math.round(v / 100) * 100));
    setTargetMoneyState(clean);
    setBillCounts(makeGreedyRupiah(clean));
  };

  const adjustBillCount = (denom: number, delta: number) => {
    setBillCounts((prev) => ({
      ...prev,
      [denom]: Math.max(0, (prev[denom] ?? 0) + delta),
    }));
    playLabSfx('cash', sfxEnabled);
  };

  const breakBill = (fromDenom: number, toDenom: number) => {
    if (fromDenom <= toDenom || fromDenom % toDenom !== 0) return;
    setBillCounts((prev) => {
      if ((prev[fromDenom] ?? 0) < 1) return prev;
      const ratio = fromDenom / toDenom;
      return {
        ...prev,
        [fromDenom]: (prev[fromDenom] ?? 0) - 1,
        [toDenom]: (prev[toDenom] ?? 0) + ratio,
      };
    });
    playLabSfx('regroup', sfxEnabled);
  };

  const adjustCartQty = (itemId: string, delta: number) => {
    setCartQuantities((prev) => ({
      ...prev,
      [itemId]: Math.max(0, Math.min(5, (prev[itemId] ?? 0) + delta)),
    }));
    playLabSfx('click', sfxEnabled);
  };

  const adjustPaidCount = (denom: number, delta: number) => {
    setPaidCounts((prev) => ({
      ...prev,
      [denom]: Math.max(0, (prev[denom] ?? 0) + delta),
    }));
    playLabSfx('cash', sfxEnabled);
  };

  // Module 4
  const [opType, setOpTypeState] = useState<OperationType>('sub');
  const [opA, setOpAState] = useState(500_000);
  const [opB, setOpBState] = useState(124_750);
  const [revealedSteps, setRevealedSteps] = useState(1);

  const setOpType = (t: OperationType) => {
    setOpTypeState(t);
    setRevealedSteps(1);
    if (t === 'add') {
      setOpAState(485_750);
      setOpBState(264_500);
    } else if (t === 'sub') {
      setOpAState(500_000);
      setOpBState(124_750);
    } else if (t === 'mul') {
      setOpAState(2_450);
      setOpBState(25);
    } else {
      setOpAState(648_000);
      setOpBState(4);
    }
  };

  const setOpA = (v: number) => {
    setOpAState(Math.max(1, Math.min(1_000_000, Math.trunc(v))));
    setRevealedSteps(1);
  };
  const setOpB = (v: number) => {
    setOpBState(Math.max(1, Math.min(1_000_000, Math.trunc(v))));
    setRevealedSteps(1);
  };
  const revealNextStep = () => {
    setRevealedSteps((s) => s + 1);
    playLabSfx('regroup', sfxEnabled);
  };
  const setStepCount = (count: number) => {
    setRevealedSteps(count);
    playLabSfx('regroup', sfxEnabled);
  };
  const resetSteps = () => setRevealedSteps(1);

  const resetDesk = () => {
    setPvValueState(405_070);
    setZoomStep(100_000);
    setCmpAState(98_750);
    setCmpBState(102_300);
    stopScan();
    setScanColIndex(null);
    setArrowValueState(643_528);
    setArrowStacked(false);
    setTargetMoney(275_500);
    setOpType('sub');
    setRevealedSteps(1);
  };

  return (
    <JutaContext.Provider
      value={{
        activeModule,
        setActiveModule,
        sfxEnabled,
        setSfxEnabled,
        showDiskMode,
        setShowDiskMode,
        hudHidden,
        setHudHidden,
        inspectorOpen,
        setInspectorOpen,
        pvValue,
        setPvValue,
        addPlaceDisk,
        regroupFlashCol,
        zoomStep,
        setZoomStep,
        speakCurrentNumber,
        compareSubLab,
        setCompareSubLab,
        cmpA,
        setCmpA,
        cmpB,
        setCmpB,
        scanColIndex,
        runLeftToRightScan,
        dataContextId,
        setDataContextId,
        sorterCards,
        updateSorterCardValue,
        moveSorterCard,
        sortCards,
        showSorterNumberLine,
        setShowSorterNumberLine,
        composeSubLab,
        setComposeSubLab,
        arrowValue,
        setArrowValue,
        arrowStacked,
        setArrowStacked,
        moneyMode,
        setMoneyMode,
        targetMoney,
        setTargetMoney,
        billCounts,
        adjustBillCount,
        breakBill,
        cartQuantities,
        adjustCartQty,
        paidCounts,
        adjustPaidCount,
        opType,
        setOpType,
        opA,
        setOpA,
        opB,
        setOpB,
        revealedSteps,
        revealNextStep,
        setStepCount,
        resetSteps,
        resetDesk,
      }}
    >
      {children}
    </JutaContext.Provider>
  );
};

export function useJuta() {
  const ctx = useContext(JutaContext);
  if (!ctx) throw new Error('useJuta must be used inside JutaProvider');
  return ctx;
}
