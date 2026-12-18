export type ModuleId = 'addsub' | 'multiply' | 'divide' | 'decimal';
export type VisualTool = 'bar' | 'cake' | 'beaker';
export type AddSubOp = 'add' | 'sub';
export type MultiplySubLab = 'scale' | 'part_of_set';
export type DivideSubLab = 'partitive' | 'measurement';
export type DecimalSubLab = 'converter' | 'numberline';
export type DecimalContextId = 'lompat_jauh' | 'timbangan_buah' | 'volume_botol' | 'bebas';
export type CameraPreset = 'iso' | 'front' | 'top';
export type QualityTier = 'high' | 'balanced';

export interface Rational {
  num: number;
  den: number;
}

export interface MixedNumber {
  whole: number;
  num: number;
  den: number;
}

export interface DecimalItem {
  id: string;
  label: string;
  valueTenths: number; // integer tenths (e.g. 16 => 1,6)
  unit: string;
  color: string;
}

export interface DecimalContextPreset {
  id: DecimalContextId;
  title: string;
  unit: string;
  items: DecimalItem[];
}
