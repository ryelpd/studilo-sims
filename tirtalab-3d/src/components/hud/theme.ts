import { useUi, type ModuleId } from '../../store/uiStore';

/* Crayon colour per module (tabs, washi tape, highlighter, primary buttons). */
export const MODULE_THEME: Record<ModuleId, { color: string; tint: string; tape: string }> = {
  siklus: { color: '#0284c7', tint: '#e0f2fe', tape: 'rgba(56, 189, 248, 0.72)' },
  dampak: { color: '#ea580c', tint: '#ffedd5', tape: 'rgba(251, 146, 60, 0.75)' },
  hemat: { color: '#d97706', tint: '#fef3c7', tape: 'rgba(250, 204, 21, 0.78)' },
  aksi: { color: '#16a34a', tint: '#dcfce7', tape: 'rgba(74, 222, 128, 0.72)' },
};

export function useModuleColor() {
  return MODULE_THEME[useUi((s) => s.activeModule)];
}
