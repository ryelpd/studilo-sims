import { spokenOf } from './belasan';

/* ============================================================================
 * Modul 4 · Panggung Soal Cerita (PRD §3): everyday stories up to 20 in three
 * places. Whatever the child acts out becomes the maths sentence.
 * ========================================================================== */

export type SceneId = 'bus' | 'panen' | 'rak';
export type Sign = '+' | '-';
export const SCENES: SceneId[] = ['bus', 'panen', 'rak'];

export type Actor = 'anak' | 'apel_merah' | 'jeruk' | 'mangga' | 'buku_merah' | 'buku_biru' | 'boneka' | 'mobil';

export interface Story {
  scene: SceneId;
  sign: Sign;
  a: number;
  b: number;
  actor: Actor;
  /** noun after a number: "15 anak" */
  noun: string;
  lines: [string, string, string];
}

export const SCENE: Record<SceneId, { tab: string; bg: string; wadah: string; inside: string; outsidePlus: string; outsideMinus: string }> = {
  bus: { tab: 'Bus Sekolah', bg: 'latar-bus', wadah: 'wadah-bus', inside: 'di dalam bus', outsidePlus: 'mau naik', outsideMinus: 'sudah turun' },
  panen: { tab: 'Panen Buah', bg: 'latar-kebun', wadah: 'wadah-peti', inside: 'di peti', outsidePlus: 'baru dipetik', outsideMinus: 'dibagikan' },
  rak: { tab: 'Rak Kelas', bg: 'latar-kelas', wadah: 'wadah-rak', inside: 'di rak', outsidePlus: 'baru datang', outsideMinus: 'dipinjam' },
};

const S = (scene: SceneId, sign: Sign, a: number, b: number, actor: Actor, noun: string, l1: string, l2: string, l3: string): Story => ({ scene, sign, a, b, actor, noun, lines: [l1, l2, l3] });

export const STORIES: Story[] = [
  S('bus', '-', 15, 6, 'anak', 'anak', 'Ada 15 anak di dalam bus.', 'Di halte, 6 anak turun.', 'Berapa anak yang masih di bus?'),
  S('bus', '+', 9, 4, 'anak', 'anak', 'Ada 9 anak di dalam bus.', 'Di halte, 4 anak naik.', 'Berapa anak di bus sekarang?'),
  S('bus', '+', 12, 5, 'anak', 'anak', 'Ada 12 anak di dalam bus.', 'Lalu 5 anak naik lagi.', 'Berapa anak di bus sekarang?'),
  S('bus', '-', 18, 8, 'anak', 'anak', 'Ada 18 anak di dalam bus.', 'Di sekolah, 8 anak turun.', 'Berapa anak yang masih di bus?'),
  S('panen', '+', 8, 5, 'apel_merah', 'apel', 'Ada 8 apel di dalam peti.', 'Ayah memetik 5 apel lagi.', 'Berapa apel di peti sekarang?'),
  S('panen', '-', 14, 6, 'jeruk', 'jeruk', 'Ada 14 jeruk di dalam peti.', 'Ibu membagikan 6 jeruk ke teman.', 'Berapa jeruk yang tersisa?'),
  S('panen', '+', 11, 7, 'mangga', 'mangga', 'Ada 11 mangga di dalam peti.', 'Kakek memetik 7 mangga lagi.', 'Berapa mangga di peti sekarang?'),
  S('panen', '-', 17, 9, 'apel_merah', 'apel', 'Ada 17 apel di dalam peti.', 'Nenek membagikan 9 apel ke tetangga.', 'Berapa apel yang tersisa?'),
  S('rak', '+', 7, 6, 'buku_biru', 'buku', 'Ada 7 buku di rak kelas.', 'Bu Guru menaruh 6 buku baru.', 'Berapa buku di rak sekarang?'),
  S('rak', '-', 13, 5, 'boneka', 'boneka', 'Ada 13 boneka di rak kelas.', 'Teman-teman meminjam 5 boneka.', 'Berapa boneka yang masih di rak?'),
  S('rak', '+', 10, 8, 'mobil', 'mobil', 'Ada 10 mobil mainan di rak.', 'Datang 8 mobil mainan baru.', 'Berapa mobil mainan sekarang?'),
  S('rak', '-', 20, 7, 'buku_merah', 'buku', 'Ada 20 buku di rak kelas.', 'Teman-teman meminjam 7 buku.', 'Berapa buku yang masih di rak?'),
];

export const storiesOf = (scene: SceneId) => STORIES.filter((s) => s.scene === scene);
export const storySpoken = (s: Story) => spokenOf(s.lines.join(' '));
export const resultOf = (s: Story, sign: Sign, moved: number) => (sign === '+' ? s.a + moved : s.a - moved);
