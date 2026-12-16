import { createStore } from './createStore';

export type ModuleId = 'siklus' | 'dampak' | 'hemat' | 'aksi';
export type QualityPreset = 'high' | 'balanced';
export type LabelMode = 'both' | 'everyday' | 'ipa';
export type CameraPresetId = 'default' | 'front' | 'top' | 'aquifer';

export const MODULES: { id: ModuleId; no: string; label: string }[] = [
  { id: 'siklus', no: '1', label: 'Siklus Air' },
  { id: 'dampak', no: '2', label: 'Dampak Manusia' },
  { id: 'hemat', no: '3', label: 'Kenapa Hemat?' },
  { id: 'aksi', no: '4', label: 'Rencana Aksi' },
];

export interface UiState {
  activeModule: ModuleId;
  showHud: boolean;
  inspectorOpen: boolean;
  quality: QualityPreset;
  labelMode: LabelMode;
  cameraPreset: CameraPresetId;
  cameraNonce: number;
  actionCardOpen: boolean;
}

const initial: UiState = {
  activeModule: 'siklus',
  showHud: true,
  inspectorOpen: true,
  quality: 'high',
  labelMode: 'both',
  cameraPreset: 'default',
  cameraNonce: 0,
  actionCardOpen: false,
};

export const uiStore = createStore<UiState>(initial, 'tirtalab3d_ui_v1', (s) => ({
  activeModule: s.activeModule,
  quality: s.quality,
  labelMode: s.labelMode,
}));

export const useUi = uiStore.use;
export const setUi = uiStore.set;

export function setModule(activeModule: ModuleId) {
  uiStore.set((s) => ({ activeModule, cameraPreset: 'default', cameraNonce: s.cameraNonce + 1 }));
}

export function triggerCameraPreset(cameraPreset: CameraPresetId) {
  uiStore.set((s) => ({ cameraPreset, cameraNonce: s.cameraNonce + 1 }));
}
