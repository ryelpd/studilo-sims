export type ModuleId = 'gacha' | 'wheel' | 'race' | 'designer';

export type ThemePackId = 'hewan_nusantara' | 'jajanan_pasar' | 'planet_roket';

export type CameraPreset = 'iso' | 'front' | 'top';
export type QualityTier = 'high' | 'balanced';

export type ProbabilityScale5 =
  | 'tidak_mungkin'
  | 'kurang_mungkin'
  | 'sama_mungkin'
  | 'lebih_mungkin'
  | 'pasti';

export type WheelSubLab = 'spinner' | 'duel';
export type RaceMode = 'coin' | 'dice_events' | 'custom_dice' | 'two_dice';
export type DesignerTool = 'wheel' | 'gacha' | 'dice';
export type DataChartFormat = 'table' | 'pictogram' | 'bar';

export interface ThemeStickerItem {
  id: string;
  label: string;
  color: string;
  pattern: 'star' | 'heart' | 'bolt' | 'circle' | 'diamond' | 'triangle';
  stickerPath: string;
}

export interface GachaOutcomeStat {
  index: number;
  label: string;
  color: string;
  count: number;
  total: number;
  scale: ProbabilityScale5;
  scaleLabel: string;
  pct: number;
  freq: number;
}

export interface DuelPreset {
  id: string;
  title: string;
  subtitle: string;
  mode: 'gacha' | 'wheel';
  standA: { label: string; targetCount: number; otherCount: number };
  standB: { label: string; targetCount: number; otherCount: number };
  lesson: string;
}

export interface DiceEventChoice {
  id: string;
  label: string;
  faces: number[];
  color: string;
}
