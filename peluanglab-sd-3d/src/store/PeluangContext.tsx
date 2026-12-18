import React, { createContext, useContext, useState } from 'react';
import { DICE_EVENT_PAIRS, DUEL_PRESETS, THEME_PACKS } from '../data/peluangData';
import { playCarnivalSfx } from '../engine/audioSfx';
import { pickWeightedIndex, runBatchTrials, runDuelTrials } from '../engine/probabilityEngine';
import { flipCoin, rollDie } from '../engine/raceEngine';
import { wheelLandingDelta } from '../engine/wheelGeometry';
import type {
  CameraPreset,
  DataChartFormat,
  DesignerTool,
  ModuleId,
  QualityTier,
  RaceMode,
  ThemePackId,
  WheelSubLab,
} from '../types/probability';

interface PeluangContextValue {
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  themePackId: ThemePackId;
  setThemePackId: (id: ThemePackId) => void;
  cameraPreset: CameraPreset;
  setCameraPreset: (p: CameraPreset) => void;
  cameraTriggerId: number;
  resetCamera: () => void;
  qualityTier: QualityTier;
  setQualityTier: (q: QualityTier) => void;
  sfxEnabled: boolean;
  setSfxEnabled: (v: boolean) => void;
  showNumbers: boolean;
  setShowNumbers: (v: boolean) => void;
  hudHidden: boolean;
  setHudHidden: (v: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (v: boolean) => void;

  // Module 1: Gacha
  gachaCounts: [number, number, number, number];
  setGachaSlotCount: (idx: number, delta: number) => void;
  withReplacement: boolean;
  setWithReplacement: (v: boolean) => void;
  gachaFreqs: [number, number, number, number];
  lastGachaIndex: number | null;
  gachaPullTrigger: number;
  pullGachaOnce: () => void;
  pullGachaBatch: (n: number) => void;

  // Module 2: Wheel & Duel
  wheelSubLab: WheelSubLab;
  setWheelSubLab: (s: WheelSubLab) => void;
  wheelSectorCount: number;
  setWheelSectorCount: (n: number) => void;
  wheelSectors: number[]; // indices 0..3
  paintWheelSector: (sectorIdx: number, colorIdx: number) => void;
  selectedBrushIdx: number;
  setSelectedBrushIdx: (idx: number) => void;
  wheelRotationRad: number;
  wheelFreqs: [number, number, number, number];
  spinWheelOnce: () => void;
  spinWheelBatch: (n: number) => void;

  // Duel 2B
  duelPresetId: string;
  setDuelPresetId: (id: string) => void;
  duelTargetA: number;
  setDuelTargetA: (n: number) => void;
  duelOtherA: number;
  setDuelOtherA: (n: number) => void;
  duelTargetB: number;
  setDuelTargetB: (n: number) => void;
  duelOtherB: number;
  setDuelOtherB: (n: number) => void;
  duelResult: { winsA: number; winsB: number; total: number };
  /** what each stand drew in the most recent round (true = the gold prize), null before the first round */
  duelLast: { a: boolean; b: boolean } | null;
  /** increments every round (the stands animate on it) */
  duelRound: number;
  runDuelBatch: (n: number) => void;

  // Module 3: Dice & Coin Race
  raceMode: RaceMode;
  setRaceMode: (m: RaceMode) => void;
  raceEventPairId: string;
  setRaceEventPairId: (id: string) => void;
  customDiceFaces: [number, number, number, number, number, number];
  setCustomDiceFace: (faceIdx: number, colorIdx: number) => void;
  raceTrackSteps: 5 | 15 | 50;
  setRaceTrackSteps: (n: 5 | 15 | 50) => void;
  raceProgressA: number;
  raceProgressB: number;
  twoDiceFreqs: number[]; // length 11 for sums 2..12
  lastRollValue: string;
  rollTrigger: number;
  runRaceOnce: () => void;
  runRaceBatch: (n: number) => void;

  // Module 4: Designer & Data Report
  designerTool: DesignerTool;
  setDesignerTool: (t: DesignerTool) => void;
  designerDiceFreqs: [number, number, number, number];
  designerDiceTrigger: number;
  designerDiceLastFace: number;
  rollDesignerDice: (n?: number) => void;
  designerMission: 'adil' | 'langka' | 'bebas';
  setDesignerMission: (m: 'adil' | 'langka' | 'bebas') => void;
  dataChartFormat: DataChartFormat;
  setDataChartFormat: (f: DataChartFormat) => void;
  pictogramScale: 1 | 2 | 5;
  setPictogramScale: (s: 1 | 2 | 5) => void;
  sortDescending: boolean;
  setSortDescending: (v: boolean) => void;
  studentReflection: string;
  setStudentReflection: (s: string) => void;

  resetExperiments: () => void;
}

const PeluangContext = createContext<PeluangContextValue | null>(null);

export const PeluangProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeModule, setActiveModule] = useState<ModuleId>('gacha');
  const [themePackId, setThemePackId] = useState<ThemePackId>('hewan_nusantara');
  const [cameraPreset, setCameraPresetState] = useState<CameraPreset>('iso');
  const [cameraTriggerId, setCameraTriggerId] = useState(0);
  const [qualityTier, setQualityTier] = useState<QualityTier>('high');
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [showNumbers, setShowNumbers] = useState(true);
  const [hudHidden, setHudHidden] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);

  // Module 1: Gacha
  const [gachaCounts, setGachaCounts] = useState<[number, number, number, number]>([5, 3, 2, 2]);
  const [withReplacement, setWithReplacement] = useState(true);
  const [gachaFreqs, setGachaFreqs] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [lastGachaIndex, setLastGachaIndex] = useState<number | null>(null);
  const [gachaPullTrigger, setGachaPullTrigger] = useState(0);

  // Module 2: Wheel & Duel
  const [wheelSubLab, setWheelSubLab] = useState<WheelSubLab>('spinner');
  const [wheelSectorCount, setWheelSectorCountState] = useState(8);
  const [wheelSectors, setWheelSectors] = useState<number[]>([0, 0, 0, 0, 0, 1, 1, 2]);
  const [selectedBrushIdx, setSelectedBrushIdx] = useState(0);
  const [wheelRotationRad, setWheelRotationRad] = useState(0);
  const [wheelFreqs, setWheelFreqs] = useState<[number, number, number, number]>([0, 0, 0, 0]);

  // Duel 2B
  const [duelPresetId, setDuelPresetIdState] = useState(DUEL_PRESETS[0].id);
  const [duelTargetA, setDuelTargetA] = useState(2);
  const [duelOtherA, setDuelOtherA] = useState(2);
  const [duelTargetB, setDuelTargetB] = useState(3);
  const [duelOtherB, setDuelOtherB] = useState(9);
  const [duelResult, setDuelResult] = useState({ winsA: 0, winsB: 0, total: 0 });
  const [duelLast, setDuelLast] = useState<{ a: boolean; b: boolean } | null>(null);
  const [duelRound, setDuelRound] = useState(0);

  // Module 3: Race
  const [raceMode, setRaceMode] = useState<RaceMode>('coin');
  const [raceEventPairId, setRaceEventPairId] = useState(DICE_EVENT_PAIRS[0].id);
  const [customDiceFaces, setCustomDiceFaces] = useState<[number, number, number, number, number, number]>([
    0, 0, 0, 1, 1, 2,
  ]);
  const [raceTrackSteps, setRaceTrackSteps] = useState<5 | 15 | 50>(15);
  const [raceProgressA, setRaceProgressA] = useState(0);
  const [raceProgressB, setRaceProgressB] = useState(0);
  const [twoDiceFreqs, setTwoDiceFreqs] = useState<number[]>(Array(11).fill(0));
  const [lastRollValue, setLastRollValue] = useState('Siap Main');
  const [rollTrigger, setRollTrigger] = useState(0);

  // Module 4: Designer
  const [designerTool, setDesignerTool] = useState<DesignerTool>('wheel');
  const [designerDiceFreqs, setDesignerDiceFreqs] = useState<[number, number, number, number]>([0, 0, 0, 0]);
  const [designerDiceTrigger, setDesignerDiceTrigger] = useState(0);
  const [designerDiceLastFace, setDesignerDiceLastFace] = useState(1);
  const [designerMission, setDesignerMissionState] = useState<'adil' | 'langka' | 'bebas'>('adil');
  const [dataChartFormat, setDataChartFormat] = useState<DataChartFormat>('bar');
  const [pictogramScale, setPictogramScale] = useState<1 | 2 | 5>(1);
  const [sortDescending, setSortDescending] = useState(true);
  const [studentReflection, setStudentReflection] = useState(
    'Kejadian yang paling banyak bagiannya memiliki kemungkinan paling besar.'
  );

  const setCameraPreset = (p: CameraPreset) => {
    setCameraPresetState(p);
    setCameraTriggerId((v) => v + 1);
  };

  const resetCamera = () => {
    setCameraPresetState('iso');
    setCameraTriggerId((v) => v + 1);
  };

  const setGachaSlotCount = (idx: number, delta: number) => {
    setGachaCounts((prev) => {
      const total = prev.reduce((a, b) => a + b, 0);
      const next = [...prev] as [number, number, number, number];
      const proposed = Math.max(0, next[idx] + delta);
      if (delta > 0 && total >= 20) return prev;
      if (delta < 0 && total <= 1) return prev;
      next[idx] = proposed;
      return next;
    });
    playCarnivalSfx('click', sfxEnabled);
  };

  const pullGachaOnce = () => {
    const sum = gachaCounts.reduce((a, b) => a + b, 0);
    if (sum <= 0) return;
    const picked = pickWeightedIndex(gachaCounts);
    setLastGachaIndex(picked);
    setGachaPullTrigger((v) => v + 1);
    setGachaFreqs((prev) => {
      const next = [...prev] as [number, number, number, number];
      next[picked] += 1;
      return next;
    });
    if (!withReplacement) {
      setGachaCounts((prev) => {
        const next = [...prev] as [number, number, number, number];
        if (next[picked] > 0) next[picked] -= 1;
        return next;
      });
    }
    playCarnivalSfx('pop', sfxEnabled);
  };

  const pullGachaBatch = (n: number) => {
    const { freqs, remaining } = runBatchTrials(gachaCounts, n, withReplacement);
    setGachaFreqs((prev) => [
      prev[0] + freqs[0],
      prev[1] + freqs[1],
      prev[2] + freqs[2],
      prev[3] + freqs[3],
    ]);
    if (!withReplacement) {
      setGachaCounts(remaining as [number, number, number, number]);
    }
    const topIdx = freqs.indexOf(Math.max(...freqs));
    setLastGachaIndex(topIdx);
    setGachaPullTrigger((v) => v + 1);
    playCarnivalSfx('win', sfxEnabled);
  };

  const setWheelSectorCount = (n: number) => {
    setWheelSectorCountState(n);
    setWheelSectors((prev) =>
      Array.from({ length: n }, (_, i) => prev[i] ?? i % 4)
    );
  };

  const paintWheelSector = (sectorIdx: number, colorIdx: number) => {
    setWheelSectors((prev) => {
      const next = [...prev];
      next[sectorIdx] = colorIdx;
      return next;
    });
    playCarnivalSfx('click', sfxEnabled);
  };

  const spinWheelOnce = () => {
    const pickedSector = Math.floor(Math.random() * wheelSectors.length);
    const colorIdx = wheelSectors[pickedSector] ?? 0;
    // the 3D wheel stops with the picked sector under its pointer, never exactly on a peg
    const offset = (Math.random() - 0.5) * 0.5;
    const turns = 3 + Math.floor(Math.random() * 2);
    setWheelRotationRad((prev) => prev + wheelLandingDelta(prev, pickedSector, wheelSectors.length, offset, turns));
    setWheelFreqs((prev) => {
      const next = [...prev] as [number, number, number, number];
      next[colorIdx] += 1;
      return next;
    });
    playCarnivalSfx('pop', sfxEnabled);
  };

  const spinWheelBatch = (n: number) => {
    const counts = [0, 1, 2, 3].map((c) => wheelSectors.filter((s) => s === c).length);
    const { freqs } = runBatchTrials(counts, n, true);
    const landing = Math.floor(Math.random() * wheelSectors.length);
    const offset = (Math.random() - 0.5) * 0.5;
    setWheelRotationRad((prev) => prev + wheelLandingDelta(prev, landing, wheelSectors.length, offset, 4));
    setWheelFreqs((prev) => [
      prev[0] + freqs[0],
      prev[1] + freqs[1],
      prev[2] + freqs[2],
      prev[3] + freqs[3],
    ]);
    playCarnivalSfx('win', sfxEnabled);
  };

  const setDuelPresetId = (id: string) => {
    setDuelPresetIdState(id);
    const p = DUEL_PRESETS.find((d) => d.id === id);
    if (p) {
      setDuelTargetA(p.standA.targetCount);
      setDuelOtherA(p.standA.otherCount);
      setDuelTargetB(p.standB.targetCount);
      setDuelOtherB(p.standB.otherCount);
      setDuelResult({ winsA: 0, winsB: 0, total: 0 });
      setDuelLast(null);
    }
  };

  const runDuelBatch = (n: number) => {
    // The final round is drawn on its own so the stands can show what it was;
    // the rest of the batch is simulated in bulk. Both count towards the tally.
    const lastA = pickWeightedIndex([duelTargetA, duelOtherA]) === 0;
    const lastB = pickWeightedIndex([duelTargetB, duelOtherB]) === 0;
    const rest = n > 1 ? runDuelTrials(duelTargetA, duelOtherA, duelTargetB, duelOtherB, n - 1) : { winsA: 0, winsB: 0 };
    setDuelResult((prev) => ({
      winsA: prev.winsA + rest.winsA + (lastA ? 1 : 0),
      winsB: prev.winsB + rest.winsB + (lastB ? 1 : 0),
      total: prev.total + n,
    }));
    setDuelLast({ a: lastA, b: lastB });
    setDuelRound((v) => v + 1);
    playCarnivalSfx(n > 1 ? 'win' : 'pop', sfxEnabled);
  };

  const setCustomDiceFace = (faceIdx: number, colorIdx: number) => {
    setCustomDiceFaces((prev) => {
      const next = [...prev] as [number, number, number, number, number, number];
      next[faceIdx] = colorIdx;
      return next;
    });
    playCarnivalSfx('click', sfxEnabled);
  };

  const runRaceOnce = () => {
    setRollTrigger((v) => v + 1);
    playCarnivalSfx('roll', sfxEnabled);

    if (raceMode === 'coin') {
      const side = flipCoin();
      setLastRollValue(side === 'gambar' ? 'Koin: Gambar' : 'Koin: Angka');
      if (side === 'gambar') setRaceProgressA((p) => Math.min(raceTrackSteps, p + 1));
      else setRaceProgressB((p) => Math.min(raceTrackSteps, p + 1));
      return;
    }

    if (raceMode === 'dice_events') {
      const d = rollDie();
      const pair = DICE_EVENT_PAIRS.find((p) => p.id === raceEventPairId) ?? DICE_EVENT_PAIRS[0];
      setLastRollValue(`Dadu: ${d}`);
      if (pair.a.faces.includes(d)) setRaceProgressA((p) => Math.min(raceTrackSteps, p + 1));
      if (pair.b.faces.includes(d)) setRaceProgressB((p) => Math.min(raceTrackSteps, p + 1));
      return;
    }

    if (raceMode === 'custom_dice') {
      const faceIdx = rollDie() - 1;
      const pickedColor = customDiceFaces[faceIdx];
      const themeItems = THEME_PACKS[themePackId].items;
      setLastRollValue(`Dadu Stiker: ${themeItems[pickedColor]?.label ?? 'Ikon'}`);
      if (pickedColor === 0) setRaceProgressA((p) => Math.min(raceTrackSteps, p + 1));
      else setRaceProgressB((p) => Math.min(raceTrackSteps, p + 1));
      return;
    }

    // Two dice (sums 2..12)
    const sum = rollDie() + rollDie();
    setLastRollValue(`2 Dadu = ${sum}`);
    setTwoDiceFreqs((prev) => {
      const next = [...prev];
      next[sum - 2] += 1;
      return next;
    });
  };

  const runRaceBatch = (n: number) => {
    setRollTrigger((v) => v + 1);
    playCarnivalSfx('win', sfxEnabled);

    if (raceMode === 'two_dice') {
      const added = Array(11).fill(0);
      for (let i = 0; i < n; i++) {
        const s = rollDie() + rollDie();
        added[s - 2] += 1;
      }
      setTwoDiceFreqs((prev) => prev.map((v, i) => v + added[i]));
      setLastRollValue(`Uji ${n}× 2 Dadu selesai`);
      return;
    }

    let addA = 0;
    let addB = 0;
    const pair = DICE_EVENT_PAIRS.find((p) => p.id === raceEventPairId) ?? DICE_EVENT_PAIRS[0];
    for (let i = 0; i < n; i++) {
      if (raceMode === 'coin') {
        if (flipCoin() === 'gambar') addA += 1;
        else addB += 1;
      } else if (raceMode === 'dice_events') {
        const d = rollDie();
        if (pair.a.faces.includes(d)) addA += 1;
        if (pair.b.faces.includes(d)) addB += 1;
      } else {
        const pickedColor = customDiceFaces[rollDie() - 1];
        if (pickedColor === 0) addA += 1;
        else addB += 1;
      }
    }
    setRaceProgressA((p) => Math.min(raceTrackSteps, p + addA));
    setRaceProgressB((p) => Math.min(raceTrackSteps, p + addB));
    setLastRollValue(`Uji ${n}× selesai`);
  };

  const rollDesignerDice = (n = 1) => {
    setDesignerDiceTrigger((c) => c + 1);
    const nextFreqs: [number, number, number, number] = [...designerDiceFreqs];
    let lastFace = designerDiceLastFace;
    for (let i = 0; i < n; i++) {
      const face = rollDie();
      lastFace = face;
      const colorIdx = customDiceFaces[face - 1] ?? 0;
      nextFreqs[colorIdx] = (nextFreqs[colorIdx] ?? 0) + 1;
    }
    setDesignerDiceLastFace(lastFace);
    setDesignerDiceFreqs(nextFreqs);
    playCarnivalSfx('roll', sfxEnabled);
  };

  const setDesignerMission = (m: 'adil' | 'langka' | 'bebas') => {
    setDesignerMissionState(m);
    if (m === 'adil') {
      setWheelSectorCountState(8);
      setWheelSectors([0, 0, 1, 1, 2, 2, 3, 3]);
      setGachaCounts([3, 3, 3, 3]);
      setCustomDiceFaces([0, 1, 2, 0, 1, 2]);
    } else if (m === 'langka') {
      setWheelSectorCountState(8);
      setWheelSectors([0, 1, 1, 1, 1, 1, 1, 1]);
      setGachaCounts([1, 7, 2, 2]);
      setCustomDiceFaces([0, 1, 1, 2, 2, 3]);
    }
  };

  const resetExperiments = () => {
    setGachaCounts([5, 3, 2, 2]);
    setGachaFreqs([0, 0, 0, 0]);
    setLastGachaIndex(null);
    setWheelFreqs([0, 0, 0, 0]);
    setDuelResult({ winsA: 0, winsB: 0, total: 0 });
    setDuelLast(null);
    setRaceProgressA(0);
    setRaceProgressB(0);
    setTwoDiceFreqs(Array(11).fill(0));
    setDesignerDiceFreqs([0, 0, 0, 0]);
    setLastRollValue('Siap Main');
    resetCamera();
  };

  return (
    <PeluangContext.Provider
      value={{
        activeModule,
        setActiveModule,
        themePackId,
        setThemePackId,
        cameraPreset,
        setCameraPreset,
        cameraTriggerId,
        resetCamera,
        qualityTier,
        setQualityTier,
        sfxEnabled,
        setSfxEnabled,
        showNumbers,
        setShowNumbers,
        hudHidden,
        setHudHidden,
        inspectorOpen,
        setInspectorOpen,
        gachaCounts,
        setGachaSlotCount,
        withReplacement,
        setWithReplacement,
        gachaFreqs,
        lastGachaIndex,
        gachaPullTrigger,
        pullGachaOnce,
        pullGachaBatch,
        wheelSubLab,
        setWheelSubLab,
        wheelSectorCount,
        setWheelSectorCount,
        wheelSectors,
        paintWheelSector,
        selectedBrushIdx,
        setSelectedBrushIdx,
        wheelRotationRad,
        wheelFreqs,
        spinWheelOnce,
        spinWheelBatch,
        duelPresetId,
        setDuelPresetId,
        duelTargetA,
        setDuelTargetA,
        duelOtherA,
        setDuelOtherA,
        duelTargetB,
        setDuelTargetB,
        duelOtherB,
        setDuelOtherB,
        duelResult,
        duelLast,
        duelRound,
        runDuelBatch,
        raceMode,
        setRaceMode,
        raceEventPairId,
        setRaceEventPairId,
        customDiceFaces,
        setCustomDiceFace,
        raceTrackSteps,
        setRaceTrackSteps,
        raceProgressA,
        raceProgressB,
        twoDiceFreqs,
        lastRollValue,
        rollTrigger,
        runRaceOnce,
        runRaceBatch,
        designerTool,
        setDesignerTool,
        designerDiceFreqs,
        designerDiceTrigger,
        designerDiceLastFace,
        rollDesignerDice,
        designerMission,
        setDesignerMission,
        dataChartFormat,
        setDataChartFormat,
        pictogramScale,
        setPictogramScale,
        sortDescending,
        setSortDescending,
        studentReflection,
        setStudentReflection,
        resetExperiments,
      }}
    >
      {children}
    </PeluangContext.Provider>
  );
};

export function usePeluang() {
  const ctx = useContext(PeluangContext);
  if (!ctx) throw new Error('usePeluang must be used inside PeluangProvider');
  return ctx;
}
