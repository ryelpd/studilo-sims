import type { ModuleId } from '../../physics/opticsEngine';

/**
 * Height of the optical table top per module. The eye model (radius 2.4) is
 * larger than the bench optics, so it gets a lower table and a display stand.
 */
export const TABLE_TOP_BY_MODULE: Record<ModuleId, number> = {
  bench: -2.06,
  raylab: -2.06,
  instruments: -2.06,
  eye: -3.3,
};
