/* ============================================================================
 * Modul 1A — komposisi tanah (persen volume) dan fungsi tanah bagi kehidupan.
 * ========================================================================== */

export type ComponentId = 'mineral' | 'air' | 'udara' | 'organik';

export const COMPONENTS: Array<{ id: ComponentId; label: string; color: string; desc: string }> = [
  { id: 'mineral', label: 'Partikel Mineral', color: '#b7833f', desc: 'Butiran pasir, debu, dan liat hasil pelapukan batuan. Kerangka padat tanah.' },
  { id: 'air', label: 'Air Tanah', color: '#3b82f6', desc: 'Mengisi pori kecil; melarutkan hara agar bisa diserap akar.' },
  { id: 'udara', label: 'Udara Tanah', color: '#94a3b8', desc: 'Mengisi pori besar; oksigen untuk respirasi akar dan organisme tanah.' },
  { id: 'organik', label: 'Bahan Organik / Humus', color: '#3f2a1a', desc: 'Sisa makhluk hidup yang terurai; sumber hara dan perekat butiran tanah.' },
];

export type SampleSite = 'kebun' | 'sekolah' | 'sungai';

export const SITES: Record<SampleSite, { label: string; desc: string; pct: Record<ComponentId, number> }> = {
  kebun: { label: 'Kebun Sekolah', desc: 'Tanah gembur sehat — komposisi ideal.', pct: { mineral: 45, air: 25, udara: 25, organik: 5 } },
  sekolah: { label: 'Halaman Sekolah', desc: 'Sering diinjak sehingga padat: pori udara menyusut.', pct: { mineral: 58, air: 22, udara: 17, organik: 3 } },
  sungai: { label: 'Tepi Sungai', desc: 'Lembap dan sering tergenang: pori terisi air.', pct: { mineral: 47, air: 36, udara: 11, organik: 6 } },
};

export type FunctionId = 'tumbuh' | 'habitat' | 'air' | 'penopang';

export const FUNCTIONS: Array<{ id: FunctionId; no: number; label: string; desc: string }> = [
  { id: 'tumbuh', no: 1, label: 'Tempat tumbuh & penyedia nutrisi', desc: 'Akar menancap di tanah dan menyerap air serta unsur hara (N, P, K) yang larut di dalamnya.' },
  { id: 'habitat', no: 2, label: 'Habitat organisme', desc: 'Cacing, serangga, jamur, dan bakteri hidup di pori tanah dan menguraikan bahan organik.' },
  { id: 'air', no: 3, label: 'Penyimpan & penyaring air', desc: 'Air hujan meresap, disaring butiran tanah, lalu tersimpan sebagai air tanah yang bersih.' },
  { id: 'penopang', no: 4, label: 'Penopang ekosistem & manusia', desc: 'Tanah menopang hutan, sawah, rumah, dan jalan; menjadi dasar pangan dan aktivitas manusia.' },
];
