import type { El } from '../chem/elements';
import type { StructureDef } from '../math/senyawa';

/* ============================================================================
 * Modul 2 — Bedah Senyawa Sehari-hari: six everyday compounds, their 2D
 * structures (heavy atoms in bond units; H atoms are attached by
 * buildMolecule), composition order, uses for people and the environment.
 * ========================================================================== */

export type CompoundId = 'air' | 'garam' | 'co2' | 'gula' | 'sodakue' | 'cuka';

export type LensMode = 'liquid' | 'gas' | 'ionic' | 'crystal' | 'solution';

export interface UseItem {
  text: string;
  /** 'guna' = benefit / positive role, 'awas' = negative impact or caution */
  tone: 'guna' | 'awas';
}

export interface Compound {
  id: CompoundId;
  /** short everyday name */
  name: string;
  /** chemical name */
  chemName: string;
  /** plain formula, digits become subscripts when rendered */
  formula: string;
  /** the everyday object shown on the bench */
  item: string;
  /** layer id in the `senyawa-benda` art set */
  layer: string;
  bondType: 'kovalen' | 'ion';
  /** element display order (composition chips, tray rows) */
  order: El[];
  structure: StructureDef;
  /** caption under the structure model */
  structureNote: string;
  fact: string;
  props: Array<[string, string]>;
  lens: { mode: LensMode; note: string };
  manusia: UseItem[];
  lingkungan: UseItem[];
  /** short texts for the observation table */
  ringkas: { manusia: string; lingkungan: string };
  illManusia: string;
  /** illustration id, or null when the card draws an interactive scene (CO₂) */
  illLingkungan: string | null;
  accent: string;
}

const g = (u: string): UseItem => ({ text: u, tone: 'guna' });
const w = (u: string): UseItem => ({ text: u, tone: 'awas' });

export const COMPOUNDS: Compound[] = [
  {
    id: 'air',
    name: 'Air',
    chemName: 'Dihidrogen monoksida',
    formula: 'H2O',
    item: 'Segelas air minum',
    layer: 'air',
    bondType: 'kovalen',
    order: ['H', 'O'],
    structure: { atoms: [{ el: 'O', x: 0, y: 0, hAngles: [142, 38] }], bonds: [] },
    structureNote: 'Ikatan kovalen: 1 atom O mengikat 2 atom H, membentuk sudut ±104,5°.',
    fact: 'Disebut pelarut universal karena banyak zat dapat larut di dalamnya.',
    props: [
      ['Wujud (suhu kamar)', 'Cair'],
      ['Titik didih', '100 °C'],
      ['Titik beku', '0 °C'],
    ],
    lens: { mode: 'liquid', note: 'Molekul air saling berdekatan dan bergerak bebas (wujud cair).' },
    manusia: [
      g('Minum: ±60% tubuh kita adalah air; air mengangkut zat makanan dan menjaga suhu tubuh.'),
      g('Memasak, mencuci, dan mandi: air melarutkan bahan masakan dan kotoran.'),
      g('Mengairi sawah serta menggerakkan pembangkit listrik tenaga air.'),
    ],
    lingkungan: [
      g('Habitat ikan, katak, dan tumbuhan air; bersama CO₂ menjadi bahan fotosintesis.'),
      g('Siklus air (menguap → awan → hujan) membagikan air tawar dan menyejukkan iklim.'),
      w('Air yang tercemar limbah menjadi sumber penyakit dan merusak ekosistem.'),
    ],
    ringkas: { manusia: 'minum, memasak, mencuci, pertanian', lingkungan: 'habitat makhluk air, siklus air; pencemaran air merusak ekosistem' },
    illManusia: 'senyawa-air-manusia',
    illLingkungan: 'senyawa-air-lingkungan',
    accent: '#0284c7',
  },
  {
    id: 'garam',
    name: 'Garam Dapur',
    chemName: 'Natrium klorida',
    formula: 'NaCl',
    item: 'Tempat garam',
    layer: 'garam',
    bondType: 'ion',
    order: ['Na', 'Cl'],
    structure: {
      atoms: [
        { el: 'Na', x: -0.85, y: 0, charge: '+' },
        { el: 'Cl', x: 0.85, y: 0, charge: '−' },
      ],
      bonds: [[0, 1, 'ion']],
    },
    structureNote: 'Ikatan ion: ion Na⁺ (positif) dan Cl⁻ (negatif) saling tarik-menarik, perbandingan 1 : 1.',
    fact: 'Natrium (logam sangat reaktif) + klorin (gas beracun) membentuk garam yang aman dimakan.',
    props: [
      ['Wujud (suhu kamar)', 'Padat, kristal kubus'],
      ['Titik leleh', '801 °C'],
      ['Larut dalam air', 'Ya'],
    ],
    lens: { mode: 'ionic', note: 'Kisi ion: Na⁺ dan Cl⁻ tersusun bergantian membentuk kristal kubus.' },
    manusia: [
      g('Bumbu masakan yang memberi rasa asin.'),
      g('Pengawet alami: ikan asin dan telur asin awet karena garam menarik air dari kuman.'),
      g('Elektrolit tubuh: ion Na⁺ dan Cl⁻ membantu kerja saraf dan otot (oralit, cairan infus).'),
    ],
    lingkungan: [
      g('Membuat air laut asin: rumah bagi ikan laut, terumbu karang, dan rumput laut.'),
      g('Dipanen dari air laut di tambak garam dengan bantuan panas matahari (penguapan).'),
      w('Air laut yang masuk ke sawah (intrusi) membuat tanah terlalu asin sehingga tanaman layu.'),
    ],
    ringkas: { manusia: 'bumbu, pengawet alami, elektrolit tubuh', lingkungan: 'air laut habitat biota laut, tambak garam; intrusi air laut membuat tanah asin' },
    illManusia: 'senyawa-garam-manusia',
    illLingkungan: 'senyawa-garam-lingkungan',
    accent: '#7c3aed',
  },
  {
    id: 'co2',
    name: 'Karbon Dioksida',
    chemName: 'Karbon dioksida',
    formula: 'CO2',
    item: 'Gelembung minuman soda',
    layer: 'co2',
    bondType: 'kovalen',
    order: ['C', 'O'],
    structure: {
      atoms: [
        { el: 'O', x: -1.16, y: 0 },
        { el: 'C', x: 0, y: 0 },
        { el: 'O', x: 1.16, y: 0 },
      ],
      bonds: [
        [0, 1, 2],
        [1, 2, 2],
      ],
    },
    structureNote: 'Ikatan kovalen rangkap dua O=C=O; molekulnya lurus.',
    fact: 'Dihasilkan saat kita bernapas dan saat bahan bakar dibakar; diserap tumbuhan.',
    props: [
      ['Wujud (suhu kamar)', 'Gas'],
      ['Warna / bau', 'Tidak berwarna, tidak berbau'],
      ['Wujud padat', 'Es kering (−78 °C)'],
    ],
    lens: { mode: 'gas', note: 'Molekul CO₂ saling berjauhan dan bergerak sangat cepat (wujud gas).' },
    manusia: [
      g('Membuat minuman bersoda berbuih (gas CO₂ dilarutkan dengan tekanan).'),
      g('Pemadam kebakaran (APAR CO₂): gas CO₂ menyelimuti api sehingga oksigen terhalang.'),
      g('Es kering (CO₂ padat) untuk mendinginkan makanan beku.'),
    ],
    lingkungan: [
      g('Bahan baku fotosintesis: tumbuhan mengubah CO₂ + air menjadi gula dan oksigen.'),
      g('Efek rumah kaca alami menjaga bumi tetap hangat.'),
      w('Kelebihan CO₂ dari pembakaran bahan bakar fosil dan penebangan hutan memicu pemanasan global.'),
    ],
    ringkas: { manusia: 'minuman bersoda, pemadam api, es kering', lingkungan: 'bahan fotosintesis; kelebihan CO₂ memicu pemanasan global' },
    illManusia: 'senyawa-co2-manusia',
    illLingkungan: null,
    accent: '#475569',
  },
  {
    id: 'gula',
    name: 'Gula (Sukrosa)',
    chemName: 'Sukrosa',
    formula: 'C12H22O11',
    item: 'Gula kubus',
    layer: 'gula',
    bondType: 'kovalen',
    order: ['C', 'H', 'O'],
    structure: {
      atoms: [
        { el: 'O', x: -1.534, y: -0.3 }, // 0 O5 (ring glukosa)
        { el: 'C', x: -1.534, y: 0.7, hAngles: [-25] }, // 1 C1 (H keluar ke celah antar-cincin)
        { el: 'C', x: -2.4, y: 1.2, h: 1 }, // 2 C2
        { el: 'C', x: -3.266, y: 0.7, h: 1 }, // 3 C3
        { el: 'C', x: -3.266, y: -0.3, h: 1 }, // 4 C4
        { el: 'C', x: -2.4, y: -0.8, h: 1 }, // 5 C5
        { el: 'C', x: -2.4, y: -1.8, h: 2 }, // 6 C6
        { el: 'O', x: -2.4, y: 2.2, h: 1 }, // 7 O2-H
        { el: 'O', x: -4.13, y: 1.2, h: 1 }, // 8 O3-H
        { el: 'O', x: -4.13, y: -0.8, h: 1 }, // 9 O4-H
        { el: 'O', x: -1.534, y: -2.3, h: 1 }, // 10 O6-H
        { el: 'O', x: -0.668, y: 1.2 }, // 11 O glikosida (jembatan)
        { el: 'C', x: 0.2, y: 0.7 }, // 12 C2' (ring fruktosa)
        { el: 'O', x: 0.787, y: -0.109 }, // 13 O5'
        { el: 'C', x: 1.738, y: 0.2, h: 1 }, // 14 C5'
        { el: 'C', x: 1.738, y: 1.2, h: 1 }, // 15 C4'
        { el: 'C', x: 0.787, y: 1.509, h: 1 }, // 16 C3'
        { el: 'C', x: -0.1, y: -0.25, h: 2 }, // 17 C1'
        { el: 'O', x: -0.1, y: -1.25, h: 1 }, // 18 O1'-H
        { el: 'O', x: 0.478, y: 2.46, h: 1 }, // 19 O3'-H
        { el: 'O', x: 2.547, y: 1.788, h: 1 }, // 20 O4'-H
        { el: 'C', x: 2.547, y: -0.388, h: 2 }, // 21 C6'
        { el: 'O', x: 2.547, y: -1.388, h: 1 }, // 22 O6'-H
      ],
      bonds: [
        [0, 1, 1], [1, 2, 1], [2, 3, 1], [3, 4, 1], [4, 5, 1], [5, 0, 1],
        [5, 6, 1], [6, 10, 1], [2, 7, 1], [3, 8, 1], [4, 9, 1], [1, 11, 1], [11, 12, 1],
        [12, 13, 1], [13, 14, 1], [14, 15, 1], [15, 16, 1], [16, 12, 1],
        [12, 17, 1], [17, 18, 1], [16, 19, 1], [15, 20, 1], [14, 21, 1], [21, 22, 1],
      ],
    },
    structureNote: 'Satu cincin glukosa (kiri) dan satu cincin fruktosa (kanan) dihubungkan oleh 1 atom O.',
    fact: 'Dibuat oleh tumbuhan (tebu) melalui fotosintesis; 1 molekulnya berisi 45 atom.',
    props: [
      ['Wujud (suhu kamar)', 'Padat, kristal'],
      ['Rasa', 'Manis'],
      ['Dipanaskan', 'Meleleh lalu menjadi karamel'],
    ],
    lens: { mode: 'crystal', note: 'Molekul sukrosa yang besar tersusun teratur di dalam kristal gula.' },
    manusia: [
      g('Sumber energi: dicerna menjadi glukosa yang diolah sel tubuh menjadi energi.'),
      g('Pemanis sekaligus pengawet makanan (selai, manisan buah, sirup).'),
      w('Konsumsi berlebihan memicu gigi berlubang, kegemukan, dan diabetes.'),
    ],
    lingkungan: [
      g('Dibuat tanaman tebu dari CO₂ dan air dengan bantuan cahaya matahari (fotosintesis).'),
      g('Ampas dan tetes tebu dapat diolah menjadi pupuk, pakan ternak, dan bioetanol.'),
      w('Limbah pabrik gula yang dibuang ke sungai membuat bakteri menghabiskan oksigen air, ikan bisa mati.'),
    ],
    ringkas: { manusia: 'sumber energi, pemanis & pengawet (batasi konsumsi)', lingkungan: 'hasil fotosintesis tebu; limbah pabrik gula mencemari sungai' },
    illManusia: 'senyawa-gula-manusia',
    illLingkungan: 'senyawa-gula-lingkungan',
    accent: '#0f766e',
  },
  {
    id: 'sodakue',
    name: 'Soda Kue',
    chemName: 'Natrium bikarbonat',
    formula: 'NaHCO3',
    item: 'Kotak soda kue',
    layer: 'sodakue',
    bondType: 'ion',
    order: ['Na', 'H', 'C', 'O'],
    structure: {
      atoms: [
        { el: 'C', x: 0, y: 0 },
        { el: 'O', x: 0, y: -1.15 },
        { el: 'O', x: -1.0, y: 0.58, h: 1 },
        { el: 'O', x: 1.0, y: 0.58, charge: '−' },
        { el: 'Na', x: 2.15, y: 1.25, charge: '+' },
      ],
      bonds: [
        [0, 1, 2],
        [0, 2, 1],
        [0, 3, 1],
        [3, 4, 'ion'],
      ],
    },
    structureNote: 'Ion Na⁺ + ion bikarbonat HCO₃⁻ (di dalam HCO₃⁻ atom-atomnya berikatan kovalen).',
    fact: 'Melepaskan gas CO₂ bila dipanaskan atau bila bertemu asam (misalnya cuka).',
    props: [
      ['Wujud (suhu kamar)', 'Padat, serbuk putih'],
      ['Sifat', 'Basa lemah'],
      ['Ditetesi cuka', 'Berbuih (gas CO₂)'],
    ],
    lens: { mode: 'ionic', note: 'Kisi ion: ion Na⁺ dan ion HCO₃⁻ tersusun bergantian.' },
    manusia: [
      g('Pengembang kue: saat dipanaskan melepaskan gas CO₂ sehingga adonan mengembang.'),
      g('Penetral asam: antasida untuk meredakan asam lambung berlebih.'),
      g('Menghilangkan bau dan noda membandel di dapur.'),
    ],
    lingkungan: [
      g('Pembersih ramah lingkungan pengganti pembersih kimia keras, aman bagi air limbah.'),
      g('Dapat menetralkan air kolam atau tanah yang terlalu asam.'),
      w('Jika dibuang sangat banyak, kadar natrium tanah naik; gunakan secukupnya.'),
    ],
    ringkas: { manusia: 'pengembang kue, penetral asam lambung, penghilang bau', lingkungan: 'pembersih ramah lingkungan, penetral asam; gunakan secukupnya' },
    illManusia: 'senyawa-sodakue-manusia',
    illLingkungan: 'senyawa-sodakue-lingkungan',
    accent: '#ea580c',
  },
  {
    id: 'cuka',
    name: 'Asam Cuka',
    chemName: 'Asam asetat',
    formula: 'CH3COOH',
    item: 'Botol cuka dapur',
    layer: 'cuka',
    bondType: 'kovalen',
    order: ['C', 'H', 'O'],
    structure: {
      atoms: [
        { el: 'C', x: -0.85, y: 0, h: 3 },
        { el: 'C', x: 0.35, y: 0 },
        { el: 'O', x: 0.95, y: -1.0 },
        { el: 'O', x: 0.95, y: 1.0, h: 1 },
      ],
      bonds: [
        [0, 1, 1],
        [1, 2, 2],
        [1, 3, 1],
      ],
    },
    structureNote: 'Gugus –COOH (karboksil) di kanan membuat cuka terasa asam.',
    fact: 'Cuka dapur adalah campuran: ±5% asam asetat di dalam air.',
    props: [
      ['Wujud (suhu kamar)', 'Cair'],
      ['Rasa / bau', 'Asam, menyengat'],
      ['Cuka dapur', '±5% asam asetat + air'],
    ],
    lens: { mode: 'solution', note: 'Cuka dapur: sedikit molekul asam asetat di antara banyak molekul air.' },
    manusia: [
      g('Pengawet makanan: acar awet karena kuman sulit hidup di suasana asam.'),
      g('Pengatur keasaman dan penyedap (saus, sambal, cuko pempek).'),
      g('Pembersih kerak kapur pada ketel dan keran.'),
    ],
    lingkungan: [
      g('Mudah diuraikan bakteri (biodegradable) menjadi CO₂ dan air.'),
      g('Dapat dipakai sebagai pembasmi gulma alami di sela paving.'),
      w('Cuka pekat bersifat korosif; membuang banyak cuka ke kolam menurunkan pH dan mengganggu makhluk hidup.'),
    ],
    ringkas: { manusia: 'pengawet acar, pengatur keasaman, pembersih kerak', lingkungan: 'mudah terurai bakteri; cuka pekat menurunkan pH air/tanah' },
    illManusia: 'senyawa-cuka-manusia',
    illLingkungan: 'senyawa-cuka-lingkungan',
    accent: '#b45309',
  },
];

export const COMPOUND_BY_ID = Object.fromEntries(COMPOUNDS.map((c) => [c.id, c])) as Record<CompoundId, Compound>;

/** CO₂ slider range (ppm) and reference marks. */
export const CO2_RANGE = { min: 150, max: 800, preindustri: 280, sekarang: 420 } as const;

export const CO2_TEXT: Record<'rendah' | 'seimbang' | 'meningkat' | 'berlebih', { title: string; tone: 'good' | 'warn' | 'bad' | 'info'; lines: string[] }> = {
  rendah: {
    title: 'CO₂ terlalu sedikit',
    tone: 'info',
    lines: ['Tumbuhan kekurangan bahan fotosintesis sehingga tumbuh kerdil.', 'Panas yang tertahan sedikit: bumi menjadi terlalu dingin dan membeku.'],
  },
  seimbang: {
    title: 'CO₂ seimbang',
    tone: 'good',
    lines: ['Fotosintesis berjalan baik: tumbuhan menghasilkan gula dan oksigen.', 'Efek rumah kaca alami menjaga suhu bumi tetap nyaman.'],
  },
  meningkat: {
    title: 'CO₂ meningkat (seperti sekarang)',
    tone: 'warn',
    lines: ['Asap kendaraan, pabrik, dan penebangan hutan menambah CO₂.', 'Panas makin banyak terperangkap: suhu bumi mulai naik.'],
  },
  berlebih: {
    title: 'CO₂ berlebih',
    tone: 'bad',
    lines: ['Pemanasan global: es mencair, kemarau panjang, gagal panen.', 'Solusi: tanam pohon, hemat energi, gunakan transportasi umum.'],
  },
};
