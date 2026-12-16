import { createStore } from './createStore';
import { ActionSchedule, ConservationLocation } from '../science/hydrology';

export interface ActionState {
  location: ConservationLocation;
  fixedIds: string[];
  schedules: Record<string, ActionSchedule>;
  studentName: string;
  studentClass: string;
  lastToggledId: string | null;
}

const initial: ActionState = {
  location: 'rumah',
  fixedIds: ['home_teeth_tap', 'school_wudu_tap'],
  schedules: {
    home_teeth_tap: 'Setiap Hari',
    school_wudu_tap: 'Setiap Hari Sekolah',
  },
  studentName: '',
  studentClass: 'Kelas V SD',
  lastToggledId: null,
};

export const actionStore = createStore<ActionState>(initial, 'tirtalab3d_plan_v1');
export const useActionPlan = actionStore.use;

export function toggleHotspot(id: string) {
  actionStore.set((s) => {
    const exists = s.fixedIds.includes(id);
    const fixedIds = exists ? s.fixedIds.filter((x) => x !== id) : [...s.fixedIds, id];
    return { fixedIds, lastToggledId: id };
  });
}

export function setHotspotSchedule(id: string, schedule: ActionSchedule) {
  actionStore.set((s) => ({
    schedules: { ...s.schedules, [id]: schedule },
  }));
}
