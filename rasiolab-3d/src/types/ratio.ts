export type ModuleId = 'compare' | 'cafe' | 'unitrate' | 'proportion';

export type CameraPreset = 'iso' | 'front' | 'top';
export type QualityTier = 'high' | 'balanced';

export type ComparePairId = 'fruit' | 'ball' | 'seedling' | 'cube';
export type CompareMode = 'part_to_part' | 'part_to_whole';

export type UnitRateScenarioId = 'shopping' | 'speed' | 'garden';
export type ProportionSubLab = 'visual' | 'sandbox';
export type VisualProportionContextId = 'klepon' | 'park' | 'savings';
export type UnknownSlot = 'a' | 'b' | 'c' | 'd';

export interface ComparePairMeta {
  id: ComparePairId;
  title: string;
  labelA: string;
  labelB: string;
  colorA: string;
  colorB: string;
  stickerA: string;
  stickerB: string;
}

export interface CafeMixEvaluation {
  syrup: number;
  water: number;
  refSyrup: number;
  refWater: number;
  status: 'equivalent' | 'too_sweet' | 'too_watery';
  avatarPath: string;
  avatarMessage: string;
  sweetnessPct: number;
  refSweetnessPct: number;
  scaleMultiplier: number | null;
}

export interface UnitRateComparisonResult {
  scenarioId: UnitRateScenarioId;
  title: string;
  unitLabel: string;
  leftName: string;
  rightName: string;
  leftQty: number;
  leftTotal: number;
  rightQty: number;
  rightTotal: number;
  leftUnitRate: number;
  rightUnitRate: number;
  betterSide: 'left' | 'right' | 'tie';
  targetQty: number;
  leftAtTarget: number;
  rightAtTarget: number;
  savingsOrDiff: number;
  summary: string;
}

export interface ProportionSolveResult {
  a: number;
  b: number;
  c: number;
  d: number;
  unknownSlot: UnknownSlot;
  solvedValue: number;
  isExactWhole: boolean;
  factorLabel: string;
  factorSteps: string[];
  unitRateLabel: string;
  unitRateSteps: string[];
}
