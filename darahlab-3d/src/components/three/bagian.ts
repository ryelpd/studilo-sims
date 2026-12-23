/** Parts of the body that can shine by themselves. */
export const SEMUA_BAGIAN = ['kepala', 'rambut', 'mata', 'telinga', 'hidung', 'mulut', 'leher', 'bahu', 'tangan', 'jari', 'lutut', 'kaki'] as const;
export type BagianId = (typeof SEMUA_BAGIAN)[number];
