/**
 * Pure analytical chemistry, particle, mixing, and separation engine for MateriLab 3D.
 * Covers IPA SMP Kelas VIII: Unsur, Senyawa, dan Campuran (TP 1–6).
 */

export type ModuleId = 'partikel' | 'senyawa' | 'campuran' | 'pemisahan';
export type ElementSampleId = 'Fe' | 'Cu' | 'O2' | 'C';
export type CompoundM1Id = 'H2O' | 'NaCl' | 'CO2';
export type MixtureM1Id = 'air_garam' | 'udara' | 'besi_belerang';
export type DailyCompoundId = 'H2O' | 'NaCl' | 'CO2' | 'C12H22O11' | 'NaHCO3' | 'CH3COOH';
export type SolventId = 'air' | 'minyak';
export type SoluteId =
  | 'garam'
  | 'gula'
  | 'sirup'
  | 'kopi'
  | 'pasir'
  | 'minyak_goreng'
  | 'susu'
  | 'tepung';
export type SeparationCaseId = 'air_berpasir' | 'air_laut' | 'air_alkohol' | 'tinta_spidol' | 'besi_pasir';
export type SeparationMethodId = 'filtrasi' | 'evaporasi' | 'destilasi' | 'kromatografi' | 'magnetik';
export type ImpactCaseId = 'filter_air' | 'aloi_logam' | 'oralit_medis' | 'limbah_sungai' | 'polusi_udara';

export type QuickTestType = 'none' | 'magnet' | 'heat';

/* ============================================================================
 * MODUL 1: UNSUR, SENYAWA & CAMPURAN (TP 1)
 * ============================================================================ */

export interface ElementSample {
  id: ElementSampleId;
  name: string;
  formula: string;
  state: 'solid' | 'gas';
  colorHex: string;
  magnetic: boolean;
  particleType: 'lattice' | 'diatomic';
  description: string;
}

export const ELEMENTS_M1: Record<ElementSampleId, ElementSample> = {
  Fe: {
    id: 'Fe',
    name: 'Besi (Ferrum)',
    formula: 'Fe',
    state: 'solid',
    colorHex: '#525b66',
    magnetic: true,
    particleType: 'lattice',
    description: 'Unsur logam feromagnetik berkilau abu-abu yang tersusun dari atom-atom besi sejenis dan tertarik kuat oleh magnet.',
  },
  Cu: {
    id: 'Cu',
    name: 'Tembaga (Cuprum)',
    formula: 'Cu',
    state: 'solid',
    colorHex: '#c87137',
    magnetic: false,
    particleType: 'lattice',
    description: 'Unsur logam kemerahan penghantar listrik dan panas yang sangat baik, tidak ditarik magnet.',
  },
  O2: {
    id: 'O2',
    name: 'Gas Oksigen',
    formula: 'O2',
    state: 'gas',
    colorHex: '#38bdf8',
    magnetic: false,
    particleType: 'diatomic',
    description: 'Unsur nonlogam berbentuk molekul diatomik (O2) yang esensial untuk pernapasan dan pembakaran.',
  },
  C: {
    id: 'C',
    name: 'Karbon (Grafit)',
    formula: 'C',
    state: 'solid',
    colorHex: '#22262b',
    magnetic: false,
    particleType: 'lattice',
    description: 'Unsur nonlogam padat berwarna hitam yang tersusun atas atom karbon murni.',
  },
};

export interface CompoundM1Sample {
  id: CompoundM1Id;
  name: string;
  formula: string;
  state: 'liquid' | 'solid' | 'gas';
  lockedRatioText: string;
  propertyComparison: string;
}

export const COMPOUNDS_M1: Record<CompoundM1Id, CompoundM1Sample> = {
  H2O: {
    id: 'H2O',
    name: 'Air Murni',
    formula: 'H2O',
    state: 'liquid',
    lockedRatioText: '2 Hidrogen : 1 Oksigen (Terkunci)',
    propertyComparison:
      'Gas H2 (mudah terbakar) + gas O2 (pendukung api) bereaksi kimia membentuk air (H2O) cair yang justru memadamkan api.',
  },
  NaCl: {
    id: 'NaCl',
    name: 'Garam Dapur',
    formula: 'NaCl',
    state: 'solid',
    lockedRatioText: '1 Natrium : 1 Klorin (Terkunci)',
    propertyComparison:
      'Logam Natrium (Na) sangat reaktif meledak di air dan gas Klorin (Cl2) beracun, namun senyawanya NaCl aman dikonsumsi sebagai bumbu.',
  },
  CO2: {
    id: 'CO2',
    name: 'Karbon Dioksida',
    formula: 'CO2',
    state: 'gas',
    lockedRatioText: '1 Karbon : 2 Oksigen (Terkunci)',
    propertyComparison:
      'Arang karbon hitam + gas oksigen berikatan kovalen tetap menjadi gas tak berwarna CO2.',
  },
};

export interface MixtureM1Sample {
  id: MixtureM1Id;
  name: string;
  formula: string;
  state: 'liquid' | 'gas' | 'solid';
  ratioLabel: string;
  componentA: string;
  componentB: string;
  propertyNote: string;
}

export const MIXTURES_M1: Record<MixtureM1Id, MixtureM1Sample> = {
  besi_belerang: {
    id: 'besi_belerang',
    name: 'Serbuk Besi + Belerang',
    formula: 'Fe + S',
    state: 'solid',
    ratioLabel: 'Kadar Serbuk Besi',
    componentA: 'Serbuk Besi (Fe)',
    componentB: 'Serbuk Belerang (S)',
    propertyNote:
      'Besi tetap bersifat magnetik dan belerang tetap kuning karena keduanya hanya bercampur secara fisika tanpa ikatan kimia.',
  },
  air_garam: {
    id: 'air_garam',
    name: 'Air Garam',
    formula: 'H2O + NaCl',
    state: 'liquid',
    ratioLabel: 'Kadar Garam Terlarut',
    componentA: 'Garam (NaCl)',
    componentB: 'Air (H2O)',
    propertyNote:
      'Rasa asin berubah mengikuti rasio garam dan air tetap bisa dipisahkan kembali lewat penguapan (evaporasi).',
  },
  udara: {
    id: 'udara',
    name: 'Udara',
    formula: 'N2 + O2 + CO2',
    state: 'gas',
    ratioLabel: 'Kadar Gas Oksigen',
    componentA: 'Oksigen (O2)',
    componentB: 'Nitrogen & CO2',
    propertyNote:
      'Komposisi gas penyusun udara dapat bervariasi antar tempat dan tiap gas mempertahankan sifat aslinya.',
  },
};

export interface QuickTestEvaluation {
  separated: boolean;
  magneticPull: boolean;
  evaporatesSolvent: boolean;
  summary: string;
}

export function evaluateQuickTest(
  kind: 'unsur' | 'senyawa' | 'campuran',
  sampleId: string,
  test: QuickTestType,
): QuickTestEvaluation {
  if (test === 'none') {
    return {
      separated: false,
      magneticPull: false,
      evaporatesSolvent: false,
      summary: 'Pilih uji magnet atau pemanasan untuk membandingkan sifat fisika dan ikatan zat.',
    };
  }

  if (test === 'magnet') {
    if (kind === 'unsur' && sampleId === 'Fe') {
      return {
        separated: false,
        magneticPull: true,
        evaporatesSolvent: false,
        summary: 'Seluruh serbuk unsur Besi (Fe) ditarik magnet karena memang satu jenis atom feromagnetik (tidak ada pemisahan zat berbeda).',
      };
    }
    if (kind === 'campuran' && sampleId === 'besi_belerang') {
      return {
        separated: true,
        magneticPull: true,
        evaporatesSolvent: false,
        summary: 'BERHASIL TERPISAH: Magnet menarik serbuk Besi (Fe) dan meninggalkan serbuk Belerang (S) karena campuran masih membawa sifat asli penyusunnya.',
      };
    }
    return {
      separated: false,
      magneticPull: false,
      evaporatesSolvent: false,
      summary:
        kind === 'senyawa'
          ? 'Tidak terpisah oleh magnet: atom-atom dalam senyawa terikat secara kimia dengan sifat baru.'
          : 'Tidak ada komponen feromagnetik bebas yang dapat ditarik oleh magnet.',
    };
  }

  // heat test
  if (kind === 'campuran' && sampleId === 'air_garam') {
    return {
      separated: true,
      magneticPull: false,
      evaporatesSolvent: true,
      summary: 'BERHASIL TERPISAH: Air menguap lebih dulu pada 100 C dan menyisakan kristal garam putih NaCl di dasar wadah.',
    };
  }
  if (kind === 'senyawa' && sampleId === 'H2O') {
    return {
      separated: false,
      magneticPull: false,
      evaporatesSolvent: true,
      summary: 'Air hanya berubah wujud menjadi uap air (H2O tetap H2O) dan tidak terurai menjadi gas H2 dan O2 lewat pemanasan pembakar biasa.',
    };
  }
  if (kind === 'senyawa') {
    return {
      separated: false,
      magneticPull: false,
      evaporatesSolvent: false,
      summary: 'Senyawa stabil tidak terurai menjadi unsur penyusunnya hanya dengan pemanasan lab sederhana.',
    };
  }
  return {
    separated: false,
    magneticPull: false,
    evaporatesSolvent: false,
    summary:
      kind === 'unsur'
        ? 'Unsur murni tidak dapat diuraikan lagi menjadi zat yang lebih sederhana.'
        : 'Pemanasan tidak memisahkan komponen campuran ini di wadah terbuka; gunakan sifat fisik lain (seperti magnet untuk Fe+S).',
  };
}

/* ============================================================================
 * MODUL 2: BEDAH 6 SENYAWA SEHARI-HARI (TP 2)
 * ============================================================================ */

export interface AtomNode {
  id: number;
  symbol: 'H' | 'C' | 'O' | 'Na' | 'Cl';
  elementName: string;
  color: string;
  radius: number;
  pos: [number, number, number];
}

export interface BondEdge {
  a: number;
  b: number;
  order: 1 | 2;
}

export interface DailyCompoundSpec {
  id: DailyCompoundId;
  name: string;
  formula: string;
  bondType: string;
  macroDescription: string;
  humanUses: string;
  environmentImpact: string;
  atoms: AtomNode[];
  bonds: BondEdge[];
}

const EL_META: Record<AtomNode['symbol'], { name: string; color: string; radius: number }> = {
  H: { name: 'Hidrogen (H)', color: '#f8fafc', radius: 0.24 },
  C: { name: 'Karbon (C)', color: '#334155', radius: 0.36 },
  O: { name: 'Oksigen (O)', color: '#ef4444', radius: 0.38 },
  Na: { name: 'Natrium (Na+)', color: '#8b5cf6', radius: 0.36 },
  Cl: { name: 'Klorin (Cl-)', color: '#10b981', radius: 0.44 },
};

function atom(id: number, symbol: AtomNode['symbol'], pos: [number, number, number]): AtomNode {
  const m = EL_META[symbol];
  return { id, symbol, elementName: m.name, color: m.color, radius: m.radius, pos };
}

function buildSucroseGeometry(): { atoms: AtomNode[]; bonds: BondEdge[] } {
  const atoms: AtomNode[] = [];
  const bonds: BondEdge[] = [];
  let nextId = 0;

  const addAtom = (symbol: AtomNode['symbol'], pos: [number, number, number]) => {
    const id = nextId++;
    atoms.push(atom(id, symbol, pos));
    return id;
  };
  const bond = (a: number, b: number) => bonds.push({ a, b, order: 1 });

  // Pyranose Glucose ring on left (x centered around -1.45): 5 C + 1 O in ring
  const gRing: number[] = [];
  const gCoords: [number, number, number][] = [];
  const gCenterX = -1.45;
  const ringR = 0.85;
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const y = (i % 2 === 0 ? 0.14 : -0.14);
    const p: [number, number, number] = [gCenterX + Math.cos(ang) * ringR, y, Math.sin(ang) * ringR];
    gCoords.push(p);
    gRing.push(addAtom(i === 5 ? 'O' : 'C', p)); // indices 0..4 are C (5 C), index 5 is O
  }
  for (let i = 0; i < 6; i++) bond(gRing[i], gRing[(i + 1) % 6]);

  // Glycosidic bridge O between Glucose C0 and Fructose C7
  const oBridge = addAtom('O', [0, 0.25, 0]);
  bond(gRing[0], oBridge);

  // Glucose exocyclic CH2OH on C4 (6th C of glucose -> total C=6)
  const gC6Pos: [number, number, number] = [gCoords[4][0] - 0.35, gCoords[4][1] + 0.72, gCoords[4][2] - 0.3];
  const gC6 = addAtom('C', gC6Pos);
  bond(gRing[4], gC6);
  const gO6 = addAtom('O', [gC6Pos[0] - 0.45, gC6Pos[1] + 0.48, gC6Pos[2]]);
  bond(gC6, gO6);
  bond(gO6, addAtom('H', [gC6Pos[0] - 0.85, gC6Pos[1] + 0.65, gC6Pos[2] + 0.15]));
  bond(gC6, addAtom('H', [gC6Pos[0] + 0.35, gC6Pos[1] + 0.35, gC6Pos[2] - 0.35]));
  bond(gC6, addAtom('H', [gC6Pos[0] - 0.1, gC6Pos[1] + 0.25, gC6Pos[2] + 0.48]));

  // Glucose ring H & OH substituents: C0 gets H, C1..C3 get OH+H, C4 gets H
  bond(gRing[0], addAtom('H', [gCoords[0][0] + 0.15, gCoords[0][1] - 0.55, gCoords[0][2]]));
  for (const idx of [1, 2, 3]) {
    const cPos = gCoords[idx];
    const dirX = cPos[0] - gCenterX;
    const dirZ = cPos[2];
    const norm = Math.hypot(dirX, dirZ) || 1;
    const oPos: [number, number, number] = [cPos[0] + (dirX / norm) * 0.65, cPos[1] - 0.3, cPos[2] + (dirZ / norm) * 0.65];
    const oId = addAtom('O', oPos);
    bond(gRing[idx], oId);
    bond(oId, addAtom('H', [oPos[0] + (dirX / norm) * 0.38, oPos[1] - 0.25, oPos[2] + (dirZ / norm) * 0.38]));
    bond(gRing[idx], addAtom('H', [cPos[0] + (dirX / norm) * 0.2, cPos[1] + 0.58, cPos[2] + (dirZ / norm) * 0.2]));
  }
  bond(gRing[4], addAtom('H', [gCoords[4][0], gCoords[4][1] - 0.56, gCoords[4][2]]));
  // Now Glucose side has: C=6, O=5 (+1 bridge = 6), H = 1+2+2+2+1+3 = 11.

  // Fructose Furanose 5-membered ring on right (x centered around +1.45): 4 C + 1 O
  const fRing: number[] = [];
  const fCoords: [number, number, number][] = [];
  const fCenterX = 1.45;
  const fR = 0.78;
  for (let i = 0; i < 5; i++) {
    const ang = Math.PI + (i / 5) * Math.PI * 2;
    const y = i % 2 === 0 ? -0.1 : 0.12;
    const p: [number, number, number] = [fCenterX + Math.cos(ang) * fR, y, Math.sin(ang) * fR];
    fCoords.push(p);
    fRing.push(addAtom(i === 4 ? 'O' : 'C', p)); // 4 C (total C = 10) + 1 O
  }
  for (let i = 0; i < 5; i++) bond(fRing[i], fRing[(i + 1) % 5]);
  bond(oBridge, fRing[0]);

  // Fructose C0 also carries CH2OH (#11 C, +1 O, +3 H)
  const fC1Pos: [number, number, number] = [fCoords[0][0] - 0.1, fCoords[0][1] - 0.72, fCoords[0][2] + 0.45];
  const fC1 = addAtom('C', fC1Pos);
  bond(fRing[0], fC1);
  const fO1 = addAtom('O', [fC1Pos[0] - 0.35, fC1Pos[1] - 0.5, fC1Pos[2] + 0.2]);
  bond(fC1, fO1);
  bond(fO1, addAtom('H', [fO1 ? fC1Pos[0] - 0.7 : 0, fC1Pos[1] - 0.68, fC1Pos[2] + 0.38]));
  bond(fC1, addAtom('H', [fC1Pos[0] + 0.35, fC1Pos[1] - 0.25, fC1Pos[2] + 0.35]));
  bond(fC1, addAtom('H', [fC1Pos[0] - 0.2, fC1Pos[1] - 0.2, fC1Pos[2] + 0.88]));

  // Fructose C3 carries CH2OH (#12 C, +1 O, +3 H)
  const fC6Pos: [number, number, number] = [fCoords[3][0] + 0.35, fCoords[3][1] + 0.72, fCoords[3][2] - 0.2];
  const fC6 = addAtom('C', fC6Pos);
  bond(fRing[3], fC6);
  const fO6 = addAtom('O', [fC6Pos[0] + 0.48, fC6Pos[1] + 0.45, fC6Pos[2]]);
  bond(fC6, fO6);
  bond(fO6, addAtom('H', [fC6Pos[0] + 0.85, fC6Pos[1] + 0.65, fC6Pos[2] + 0.15]));
  bond(fC6, addAtom('H', [fC6Pos[0] - 0.3, fC6Pos[1] + 0.38, fC6Pos[2] - 0.3]));
  bond(fC6, addAtom('H', [fC6Pos[0] + 0.1, fC6Pos[1] + 0.32, fC6Pos[2] + 0.45]));

  // Fructose C1, C2 get OH+H (+4 H, +2 O); C3 gets H (+1 H)
  for (const idx of [1, 2]) {
    const cPos = fCoords[idx];
    const dirX = cPos[0] - fCenterX;
    const dirZ = cPos[2];
    const norm = Math.hypot(dirX, dirZ) || 1;
    const oPos: [number, number, number] = [cPos[0] + (dirX / norm) * 0.65, cPos[1] - 0.32, cPos[2] + (dirZ / norm) * 0.65];
    const oId = addAtom('O', oPos);
    bond(fRing[idx], oId);
    bond(oId, addAtom('H', [oPos[0] + (dirX / norm) * 0.38, oPos[1] - 0.25, oPos[2] + (dirZ / norm) * 0.38]));
    bond(fRing[idx], addAtom('H', [cPos[0] + (dirX / norm) * 0.2, cPos[1] + 0.58, cPos[2] + (dirZ / norm) * 0.2]));
  }
  bond(fRing[3], addAtom('H', [fCoords[3][0], fCoords[3][1] - 0.56, fCoords[3][2]]));

  // Verify total count: C = 6+6 = 12, O = 6+5 = 11, H = 11+3+3+4+1 = 22.
  return { atoms, bonds };
}

const SUCROSE = buildSucroseGeometry();

export const DAILY_COMPOUNDS: Record<DailyCompoundId, DailyCompoundSpec> = {
  H2O: {
    id: 'H2O',
    name: 'Air Murni',
    formula: 'H2O',
    bondType: 'Ikatan Kovalen Polar (Sudut 104,5 derajat)',
    macroDescription: 'Cairan jernih tak berwarna pada suhu ruang, pelarut universal.',
    humanUses:
      'Kebutuhan vital tubuh manusia (hidrasi, pelarut nutrisi & darah), sanitasi, irigasi pertanian, dan pembangkit listrik tenaga air.',
    environmentImpact:
      'Menjaga siklus hidrologi bumi, menstabilkan suhu ekosistem perairan, serta menjadi habitat bagi organisme akuatik.',
    atoms: [
      atom(0, 'O', [0, 0.28, 0]),
      atom(1, 'H', [-0.78, -0.32, 0]),
      atom(2, 'H', [0.78, -0.32, 0]),
    ],
    bonds: [
      { a: 0, b: 1, order: 1 },
      { a: 0, b: 2, order: 1 },
    ],
  },
  NaCl: {
    id: 'NaCl',
    name: 'Garam Dapur (Natrium Klorida)',
    formula: 'NaCl',
    bondType: 'Kisi Kristal Ionik Kubik (Na+ dan Cl-)',
    macroDescription: 'Kristal padat putih berbentuk kubus kecil dengan titik leleh tinggi.',
    humanUses:
      'Bumbu masakan, pengawet alami makanan, serta sumber elektrolit tubuh untuk fungsi saraf dan keseimbangan cairan.',
    environmentImpact:
      'Membentuk salinitas alami lautan; namun limpasan garam berlebih di darat dapat merusak kesuburan tanah dan air tawar.',
    atoms: [
      atom(0, 'Na', [-0.55, -0.55, -0.55]),
      atom(1, 'Cl', [0.55, -0.55, -0.55]),
      atom(2, 'Cl', [-0.55, 0.55, -0.55]),
      atom(3, 'Na', [0.55, 0.55, -0.55]),
      atom(4, 'Cl', [-0.55, -0.55, 0.55]),
      atom(5, 'Na', [0.55, -0.55, 0.55]),
      atom(6, 'Na', [-0.55, 0.55, 0.55]),
      atom(7, 'Cl', [0.55, 0.55, 0.55]),
    ],
    bonds: [
      { a: 0, b: 1, order: 1 },
      { a: 0, b: 2, order: 1 },
      { a: 0, b: 4, order: 1 },
      { a: 3, b: 1, order: 1 },
      { a: 3, b: 2, order: 1 },
      { a: 3, b: 7, order: 1 },
      { a: 5, b: 1, order: 1 },
      { a: 5, b: 4, order: 1 },
      { a: 5, b: 7, order: 1 },
      { a: 6, b: 2, order: 1 },
      { a: 6, b: 4, order: 1 },
      { a: 6, b: 7, order: 1 },
    ],
  },
  CO2: {
    id: 'CO2',
    name: 'Karbon Dioksida',
    formula: 'CO2',
    bondType: 'Ikatan Kovalen Rangkap Linear (O=C=O)',
    macroDescription: 'Gas tak berwarna dan tidak berbau pada kondisi atmosfer normal.',
    humanUses:
      'Bahan karbonasi minuman ringan, isi alat pemadam api ringan (APAR), dan pendingin es kering.',
    environmentImpact:
      'Bahan baku utama fotosintesis tumbuhan dan penjaga suhu bumi alami, namun kadar berlebih memicu pemanasan global dan pengasaman laut.',
    atoms: [
      atom(0, 'C', [0, 0, 0]),
      atom(1, 'O', [-1.1, 0, 0]),
      atom(2, 'O', [1.1, 0, 0]),
    ],
    bonds: [
      { a: 0, b: 1, order: 2 },
      { a: 0, b: 2, order: 2 },
    ],
  },
  C12H22O11: {
    id: 'C12H22O11',
    name: 'Gula Pasir (Sukrosa)',
    formula: 'C12H22O11',
    bondType: 'Molekul Disakarida Kovalen (Glukosa + Fruktosa)',
    macroDescription: 'Kristal padat putih manis yang sangat mudah larut dalam air hangat.',
    humanUses:
      'Sumber energi cepat bagi metabolisme sel manusia, pemanis alami makanan, dan substrat fermentasi pangan.',
    environmentImpact:
      'Dihasilkan secara terbarukan oleh tebu/bit melalui fotosintesis; limbah cair pabrik gula berisiko menurunkan oksigen sungai jika tidak diolah.',
    atoms: SUCROSE.atoms,
    bonds: SUCROSE.bonds,
  },
  NaHCO3: {
    id: 'NaHCO3',
    name: 'Soda Kue (Natrium Bikarbonat)',
    formula: 'NaHCO3',
    bondType: 'Garam Ionik dengan Ion Bikarbonat Planar (HCO3-)',
    macroDescription: 'Serbuk kristal putih halus bersifat basa lemah.',
    humanUses:
      'Pengembang adonan roti (melepaskan CO2 saat dipanaskan), penetral asam lambung (antasida), dan pembersih rumah tangga aman.',
    environmentImpact:
      'Senyawa biodegradable yang dapat dipakai menetralisir tumpahan asam ringan tanpa merusak lingkungan.',
    atoms: [
      atom(0, 'C', [0.3, 0, 0]),
      atom(1, 'O', [0.3, 0.98, 0]),
      atom(2, 'O', [1.18, -0.52, 0]),
      atom(3, 'O', [-0.58, -0.5, 0]),
      atom(4, 'H', [-1.18, -0.1, 0.35]),
      atom(5, 'Na', [0.3, -1.65, 0.3]),
    ],
    bonds: [
      { a: 0, b: 1, order: 2 },
      { a: 0, b: 2, order: 1 },
      { a: 0, b: 3, order: 1 },
      { a: 3, b: 4, order: 1 },
      { a: 2, b: 5, order: 1 },
    ],
  },
  CH3COOH: {
    id: 'CH3COOH',
    name: 'Asam Cuka (Asam Asetat)',
    formula: 'CH3COOH',
    bondType: 'Asam Karboksilat Kovalen (-COOH)',
    macroDescription: 'Cairan jernih berbau tajam khas masam (larutan cuka dapur 5-25%).',
    humanUses:
      'Pengatur keasaman dan pengawet makanan (acar), pelarut kerak kapur, dan bahan baku industri polimer.',
    environmentImpact:
      'Mudah terurai secara hayati oleh mikroorganisme, namun limbah asam pekat dapat menurunkan pH tanah dan membahayakan biota air.',
    atoms: [
      atom(0, 'C', [-0.72, 0, 0]), // methyl C
      atom(1, 'C', [0.68, 0, 0]), // carboxyl C
      atom(2, 'O', [1.32, 0.92, 0]), // C=O
      atom(3, 'O', [1.32, -0.92, 0]), // C-OH
      atom(4, 'H', [2.15, -0.78, 0]), // acidic H
      atom(5, 'H', [-1.15, 0.78, 0.35]),
      atom(6, 'H', [-1.15, -0.78, 0.35]),
      atom(7, 'H', [-1.15, 0, -0.82]),
    ],
    bonds: [
      { a: 0, b: 1, order: 1 },
      { a: 1, b: 2, order: 2 },
      { a: 1, b: 3, order: 1 },
      { a: 3, b: 4, order: 1 },
      { a: 0, b: 5, order: 1 },
      { a: 0, b: 6, order: 1 },
      { a: 0, b: 7, order: 1 },
    ],
  },
};

export function countElementsInCompound(spec: DailyCompoundSpec): Record<string, { name: string; count: number; color: string }> {
  const map: Record<string, { name: string; count: number; color: string }> = {};
  for (const a of spec.atoms) {
    if (!map[a.symbol]) {
      map[a.symbol] = { name: a.elementName, count: 0, color: a.color };
    }
    map[a.symbol].count += 1;
  }
  return map;
}

/* ============================================================================
 * MODUL 3: LAB CAMPURAN HOMOGEN & HETEROGEN (TP 3 & TP 4)
 * ============================================================================ */

export interface SoluteDescriptor {
  id: SoluteId;
  name: string;
  colorHex: string;
  saturationScoopsInWater: number; // Infinity for completely miscible / insoluble
  baseKindInWater: 'homogen' | 'koloid' | 'heterogen_suspensi' | 'heterogen_fase';
}

export const SOLVENTS: { id: SolventId; name: string; colorHex: string }[] = [
  { id: 'air', name: 'Air Murni (200 mL)', colorHex: '#d9f2ff' },
  { id: 'minyak', name: 'Minyak Jernih (200 mL)', colorHex: '#fef08a' },
];

export const SOLUTES: Record<SoluteId, SoluteDescriptor> = {
  garam: { id: 'garam', name: 'Garam Dapur', colorHex: '#f8fafc', saturationScoopsInWater: 6, baseKindInWater: 'homogen' },
  gula: { id: 'gula', name: 'Gula Pasir', colorHex: '#f1f5f9', saturationScoopsInWater: 7, baseKindInWater: 'homogen' },
  sirup: { id: 'sirup', name: 'Sirup Merah', colorHex: '#e11d48', saturationScoopsInWater: 99, baseKindInWater: 'homogen' },
  susu: { id: 'susu', name: 'Susu Cair/Bubuk', colorHex: '#fefce8', saturationScoopsInWater: 99, baseKindInWater: 'koloid' },
  kopi: { id: 'kopi', name: 'Kopi Bubuk', colorHex: '#451a03', saturationScoopsInWater: 0, baseKindInWater: 'heterogen_suspensi' },
  pasir: { id: 'pasir', name: 'Pasir Halus', colorHex: '#d6b47c', saturationScoopsInWater: 0, baseKindInWater: 'heterogen_suspensi' },
  tepung: { id: 'tepung', name: 'Tepung Terigu', colorHex: '#f5f5f4', saturationScoopsInWater: 0, baseKindInWater: 'heterogen_suspensi' },
  minyak_goreng: { id: 'minyak_goreng', name: 'Minyak Goreng', colorHex: '#eab308', saturationScoopsInWater: 0, baseKindInWater: 'heterogen_fase' },
};

export interface MixtureEvaluation {
  classification: 'homogen' | 'koloid' | 'heterogen';
  categoryLabel: string;
  isSaturated: boolean;
  dissolvedScoops: number;
  undissolvedFraction: number;
  sedimentLevel: number;
  phaseSeparation: number;
  tyndallEffect: 'negatif' | 'positif_kuat' | 'terhalang_keruh';
  liquidColor: string;
  turbidity: number; // 0 = crystal clear, 1 = opaque
  explanation: string;
}

export function evaluateMixture(
  solventId: SolventId,
  soluteId: SoluteId,
  scoops: number,
  stirred: boolean,
  settleSec: number,
): MixtureEvaluation {
  const solute = SOLUTES[soluteId];
  const conc = Math.min(1, scoops / 10);
  const settleNorm = Math.min(1, settleSec / 300);

  if (solventId === 'minyak') {
    if (soluteId === 'minyak_goreng') {
      return {
        classification: 'homogen',
        categoryLabel: 'Campuran Homogen (Minyak-Minyak)',
        isSaturated: false,
        dissolvedScoops: scoops,
        undissolvedFraction: 0,
        sedimentLevel: 0,
        phaseSeparation: 0,
        tyndallEffect: 'negatif',
        liquidColor: '#fde047',
        turbidity: 0.14,
        explanation:
          'Sesama zat nonpolar bercampur sempurna membentuk satu fase homogen tanpa endapan.',
      };
    }
    return {
      classification: 'heterogen',
      categoryLabel: 'Campuran Heterogen (Tak Larut dalam Minyak)',
      isSaturated: false,
      dissolvedScoops: 0,
      undissolvedFraction: 1,
      sedimentLevel: Math.min(1, 0.35 + settleNorm * 0.65),
      phaseSeparation: soluteId === 'sirup' || soluteId === 'susu' ? 0.5 + settleNorm * 0.5 : 0,
      tyndallEffect: 'terhalang_keruh',
      liquidColor: '#fef08a',
      turbidity: 0.35 * (1 - settleNorm * 0.6),
      explanation: `${solute.name} bersifat polar/padat sehingga tidak larut dalam minyak nonpolar dan mengendap atau memisah di dasar gelas.`,
    };
  }

  // Solvent = air
  if (solute.baseKindInWater === 'homogen') {
    const satLimit = solute.saturationScoopsInWater;
    const isSaturated = scoops > satLimit;
    const dissolvedScoops = Math.min(scoops, satLimit);
    const undissolvedFraction = isSaturated ? (scoops - satLimit) / scoops : 0;
    const baseColor = soluteId === 'sirup' ? '#e11d48' : '#bfe9ff';
    const turbidity = soluteId === 'sirup' ? 0.18 + conc * 0.35 : 0.05 + conc * 0.06;

    return {
      classification: isSaturated ? 'heterogen' : 'homogen',
      categoryLabel: isSaturated
        ? 'Larutan Jenuh (Terdapat Kristal Tak Larut)'
        : 'Campuran Homogen (Larutan Sejati)',
      isSaturated,
      dissolvedScoops,
      undissolvedFraction,
      sedimentLevel: isSaturated ? Math.min(1, undissolvedFraction * (stirred ? 0.6 : 1.0)) : 0,
      phaseSeparation: 0,
      tyndallEffect: 'negatif',
      liquidColor: baseColor,
      turbidity,
      explanation: isSaturated
        ? `Batas kelarutan ${solute.name} (maks ~${satLimit} takaran / 200 mL air) terlampaui! Kelebihan kristal mengendap di dasar sebagai larutan lewat jenuh.`
        : `Partikel ${solute.name} terlarut sempurna merata hingga ukuran molekuler/ionik; tembus cahaya (Efek Tyndall negatif).`,
    };
  }

  if (solute.baseKindInWater === 'koloid') {
    return {
      classification: 'koloid',
      categoryLabel: 'Koloid (Tampak Homogen, Efek Tyndall Positif)',
      isSaturated: false,
      dissolvedScoops: scoops,
      undissolvedFraction: 0,
      sedimentLevel: 0,
      phaseSeparation: 0,
      tyndallEffect: 'positif_kuat',
      liquidColor: '#f8fafc',
      turbidity: 0.45 + conc * 0.35,
      explanation:
        'Partikel protein & lemak susu berukuran koloid (1–100 nm): tidak mengendap walau didiamkan lama, tetapi menghamburkan berkas laser (Efek Tyndall positif kuat).',
    };
  }

  if (solute.baseKindInWater === 'heterogen_fase') {
    const sep = stirred ? Math.max(0.25, settleNorm) : Math.max(0.75, settleNorm);
    return {
      classification: 'heterogen',
      categoryLabel: 'Campuran Heterogen (Dua Fase Cair Tak Bercampur)',
      isSaturated: false,
      dissolvedScoops: 0,
      undissolvedFraction: 1,
      sedimentLevel: 0,
      phaseSeparation: sep,
      tyndallEffect: stirred && sep < 0.5 ? 'positif_kuat' : 'negatif',
      liquidColor: '#cceeff',
      turbidity: 0.12 + (1 - sep) * 0.4,
      explanation:
        'Air (polar) dan minyak goreng (nonpolar) tidak saling melarutkan. Minyak bermassa jenis lebih kecil mengapung membentuk lapisan jelas di atas air.',
    };
  }

  // Suspensi (pasir, kopi, tepung)
  const settled = stirred ? Math.max(0.15, settleNorm * 0.95) : Math.max(0.5, settleNorm);
  const liquidColor =
    soluteId === 'kopi' ? '#5c3317' : soluteId === 'tepung' ? '#e7e5e4' : '#d6c6a8';
  return {
    classification: 'heterogen',
    categoryLabel: 'Campuran Heterogen (Suspensi)',
    isSaturated: false,
    dissolvedScoops: 0,
    undissolvedFraction: 1,
    sedimentLevel: settled,
    phaseSeparation: 0,
    tyndallEffect: 'terhalang_keruh',
    liquidColor,
    turbidity: Math.max(0.25, (0.55 + conc * 0.4) * (1 - settled * 0.55)),
    explanation: `Partikel ${solute.name} berukuran kasar (> 100 nm) sehingga keruh, menghalangi sinar laser, dan perlahan mengendap di dasar gelas seiring waktu.`,
  };
}

/* ============================================================================
 * MODUL 4: PEMISAHAN CAMPURAN & ANALISIS DAMPAK (TP 5 & TP 6)
 * ============================================================================ */

export interface SeparationCaseSpec {
  id: SeparationCaseId;
  label: string;
  classification: 'homogen' | 'heterogen';
  components: { formula: string; name: string; boilingPointC: number | null; state: string }[];
  liquidHex: string;
  solidHex: string;
}

export const SEPARATION_CASES: Record<SeparationCaseId, SeparationCaseSpec> = {
  air_berpasir: {
    id: 'air_berpasir',
    label: 'Air Keruh Berpasir',
    classification: 'heterogen',
    components: [
      { formula: 'H2O', name: 'Air', boilingPointC: 100, state: 'liquid' },
      { formula: 'SiO2', name: 'Pasir Halus', boilingPointC: 2230, state: 'solid_insoluble' },
    ],
    liquidHex: '#b8a98e',
    solidHex: '#c8a974',
  },
  air_laut: {
    id: 'air_laut',
    label: 'Air Laut Asin (H2O + NaCl)',
    classification: 'homogen',
    components: [
      { formula: 'H2O', name: 'Air', boilingPointC: 100, state: 'liquid' },
      { formula: 'NaCl', name: 'Natrium Klorida', boilingPointC: 1413, state: 'solid_dissolved' },
    ],
    liquidHex: '#bae6fd',
    solidHex: '#f8fafc',
  },
  air_alkohol: {
    id: 'air_alkohol',
    label: 'Campuran Air & Alkohol (Etanol)',
    classification: 'homogen',
    components: [
      { formula: 'C2H5OH', name: 'Etanol', boilingPointC: 78, state: 'liquid' },
      { formula: 'H2O', name: 'Air', boilingPointC: 100, state: 'liquid' },
    ],
    liquidHex: '#e0f2fe',
    solidHex: '#e0f2fe',
  },
  tinta_spidol: {
    id: 'tinta_spidol',
    label: 'Tinta Spidol Warna',
    classification: 'homogen',
    components: [
      { formula: 'Pigmen', name: 'Zat Warna (Cyan, Kuning, Magenta)', boilingPointC: null, state: 'dissolved_dye' },
      { formula: 'Pelarut', name: 'Air / Etanol', boilingPointC: 100, state: 'liquid' },
    ],
    liquidHex: '#312e81',
    solidHex: '#312e81',
  },
  besi_pasir: {
    id: 'besi_pasir',
    label: 'Serbuk Besi & Pasir',
    classification: 'heterogen',
    components: [
      { formula: 'Fe', name: 'Serbuk Besi', boilingPointC: 2862, state: 'solid_magnetic' },
      { formula: 'SiO2', name: 'Pasir Kuarsa', boilingPointC: 2230, state: 'solid_nonmagnetic' },
    ],
    liquidHex: '#d6b47c',
    solidHex: '#475569',
  },
};

export interface SeparationMethodSpec {
  id: SeparationMethodId;
  name: string;
  principle: string;
}

export const SEPARATION_METHODS: Record<SeparationMethodId, SeparationMethodSpec> = {
  filtrasi: { id: 'filtrasi', name: '1. Filtrasi (Penyaringan)', principle: 'Perbedaan ukuran partikel padat tak larut vs pori kertas saring.' },
  evaporasi: { id: 'evaporasi', name: '2. Evaporasi / Kristalisasi', principle: 'Penguapan pelarut untuk memperoleh zat padat terlarut (kristal).' },
  destilasi: { id: 'destilasi', name: '3. Destilasi Sederhana', principle: 'Perbedaan titik didih zat cair dengan kondensasi uap.' },
  kromatografi: { id: 'kromatografi', name: '4. Kromatografi Kertas', principle: 'Perbedaan kecepatan rambat kapiler pigmen pada fase diam kertas.' },
  magnetik: { id: 'magnetik', name: '5. Pemisahan Magnetik', principle: 'Gaya tarik magnet pada bahan feromagnetik (Besi/Fe).' },
};

export interface SeparationEvaluation {
  effective: boolean;
  recoveryPct: number;
  targetRecovered: string;
  residueLabel: string;
  distillateLabel: string;
  targetTempC: number;
  microExplanation: string;
}

export function evaluateSeparation(
  caseId: SeparationCaseId,
  methodId: SeparationMethodId,
): SeparationEvaluation {
  if (caseId === 'air_berpasir') {
    if (methodId === 'filtrasi') {
      return {
        effective: true,
        recoveryPct: 98,
        targetRecovered: 'Air jernih (Filtrat) + Pasir (Residu)',
        residueLabel: 'Pasir tertahan di kertas saring',
        distillateLabel: 'Air jernih menetes ke labu',
        targetTempC: 25,
        microExplanation:
          'EFEKTIF: Butiran pasir (> 50 mikrometer) jauh lebih besar daripada pori kertas saring (~10 mikrometer) sehingga tertahan sempurna di atas corong.',
      };
    }
    if (methodId === 'evaporasi' || methodId === 'destilasi') {
      return {
        effective: true,
        recoveryPct: 75,
        targetRecovered: methodId === 'destilasi' ? 'Air Murni (Destilat)' : 'Pasir kering (Air terbuang ke udara)',
        residueLabel: 'Pasir tertinggal',
        distillateLabel: methodId === 'destilasi' ? 'Uap air mengembun' : 'Uap air lepas',
        targetTempC: 100,
        microExplanation:
          'Kurang efisien dibanding filtrasi: pemanasan hingga 100 C memakan banyak energi padahal pasir tidak larut dan cukup disaring.',
      };
    }
    return {
      effective: false,
      recoveryPct: 0,
      targetRecovered: 'Tidak terpisah',
      residueLabel: 'Pasir tidak ditarik / merambat',
      distillateLabel: 'Campuran tetap keruh',
      targetTempC: 25,
      microExplanation:
        methodId === 'magnetik'
          ? 'GAGAL: Pasir kuarsa (SiO2) tidak bersifat feromagnetik sehingga magnet tidak menarik partikel pasir.'
          : 'GAGAL: Kromatografi hanya memisahkan zat terlarut mikroskopis, bukan butiran pasir kasar.',
    };
  }

  if (caseId === 'air_laut') {
    if (methodId === 'filtrasi') {
      return {
        effective: false,
        recoveryPct: 0,
        targetRecovered: 'Gagal Memisahkan Garam',
        residueLabel: 'Kertas saring kosong (ion Na+/Cl- lolos!)',
        distillateLabel: 'Filtrat tetap terasa asin',
        targetTempC: 25,
        microExplanation:
          'GAGAL (Lihat Lensa Partikel): Ion garam Na+ dan Cl- berukuran < 1 nm sehingga lolos bebas melewati pori kertas saring (~10.000 nm).',
      };
    }
    if (methodId === 'evaporasi') {
      return {
        effective: true,
        recoveryPct: 96,
        targetRecovered: 'Kristal Garam Dapur (NaCl)',
        residueLabel: 'Kristal putih NaCl di cawan',
        distillateLabel: 'Uap H2O menguap ke udara',
        targetTempC: 100,
        microExplanation:
          'EFEKTIF UNTUK GARAM: Air menguap pada 100 C sedangkan NaCl bertitik leleh 1.413 C sehingga tertinggal mengkristal murni.',
      };
    }
    if (methodId === 'destilasi') {
      return {
        effective: true,
        recoveryPct: 99,
        targetRecovered: 'Air Tawar Murni (H2O) + Garam (NaCl)',
        residueLabel: 'Larutan pekat / kristal NaCl di labu didih',
        distillateLabel: 'Air murni tawar di labu penampung',
        targetTempC: 100,
        microExplanation:
          'SANGAT EFEKTIF: Air mendidih di 100 C, uapnya didinginkan kondensor Liebig menjadi air tawar murni sementara garam tertinggal di labu.',
      };
    }
    return {
      effective: false,
      recoveryPct: 0,
      targetRecovered: 'Tidak terpisah',
      residueLabel: 'Tidak ada pemisahan fase',
      distillateLabel: 'Tetap air garam',
      targetTempC: 25,
      microExplanation:
        'GAGAL: Ion NaCl terlarut tidak bersifat magnetik dan tidak menghasilkan pita warna kapiler seperti tinta.',
    };
  }

  if (caseId === 'air_alkohol') {
    if (methodId === 'destilasi') {
      return {
        effective: true,
        recoveryPct: 95,
        targetRecovered: 'Etanol Murni (mendidih 78 C) terpisah dari Air (100 C)',
        residueLabel: 'Air tertinggal di labu didih',
        distillateLabel: 'Etanol menetes lebih dulu pada 78 C',
        targetTempC: 78,
        microExplanation:
          'EFEKTIF (Destilasi Bertingkat): Etanol menguap lebih dulu pada suhu 78 C dan terkondensasi sebelum air mencapai titik didihnya di 100 C.',
      };
    }
    return {
      effective: false,
      recoveryPct: 0,
      targetRecovered: 'Tidak terpisah',
      residueLabel: 'Kedua cairan lolos atau menguap bersama',
      distillateLabel: 'Campuran tetap bercampur',
      targetTempC: methodId === 'evaporasi' ? 85 : 25,
      microExplanation:
        methodId === 'filtrasi'
          ? 'GAGAL: Molekul etanol dan air bercampur homogen dan sama-sama melewati pori kertas saring.'
          : methodId === 'evaporasi'
            ? 'TIDAK TEPAT: Evaporasi di cawan terbuka membuat alkohol terbuang ke udara tanpa tertampung.'
            : 'GAGAL: Keduanya cairan tak berwarna homogen non-magnetik.',
    };
  }

  if (caseId === 'tinta_spidol') {
    if (methodId === 'kromatografi') {
      return {
        effective: true,
        recoveryPct: 97,
        targetRecovered: 'Pita Pigmen Cyan, Kuning & Magenta terpisah',
        residueLabel: 'Noda terurai sepanjang strip kertas',
        distillateLabel: 'Pelarut merambat naik secara kapiler',
        targetTempC: 25,
        microExplanation:
          'EFEKTIF: Pelarut naik lewat daya kapilaritas membawa setiap molekul pigmen pada kecepatan berbeda (nilai Rf berbeda) sesuai kelarutannya.',
      };
    }
    return {
      effective: false,
      recoveryPct: 0,
      targetRecovered: 'Pigmen warna tetap menyatu',
      residueLabel: 'Tidak memisahkan komponen warna',
      distillateLabel: 'Tinta tetap tercampur',
      targetTempC: 25,
      microExplanation:
        'GAGAL: Molekul pewarna tinta terlarut seragam sehingga tidak bisa disaring, ditarik magnet, atau dipisah hanya dengan pemanasan biasa.',
    };
  }

  // besi_pasir
  if (methodId === 'magnetik') {
    return {
      effective: true,
      recoveryPct: 99,
      targetRecovered: 'Serbuk Besi (Fe) terangkat ke kutub magnet + Pasir bersih',
      residueLabel: 'Pasir kuarsa murni di cawan',
      distillateLabel: 'Serbuk besi menempel di magnet Alnico',
      targetTempC: 25,
      microExplanation:
        'SANGAT EFEKTIF: Hanya serbuk Besi (Fe) yang bersifat feromagnetik sehingga terangkat sempurna oleh medan magnet meninggalkan pasir.',
    };
  }
  return {
    effective: false,
    recoveryPct: 0,
    targetRecovered: 'Tidak terpisah',
    residueLabel: 'Serbuk besi & pasir masih bercampur',
    distillateLabel: 'Tidak ada hasil pemisahan',
    targetTempC: 25,
    microExplanation:
      'GAGAL: Kedua bahan berupa serbuk padat tak larut dengan ukuran butir mirip; gunakan sifat kemagnetan besi (Pemisahan Magnetik).',
  };
}

/* ============================================================================
 * MODUL 4B: STUDI KASUS MANFAAT & DAMPAK CAMPURAN (TP 6)
 * ============================================================================ */

export interface ImpactCaseSpec {
  id: ImpactCaseId;
  category: 'manfaat' | 'dampak';
  title: string;
  mixtureSummary: string;
  mechanism: string;
  mitigationLabel: string;
  intensityLabel: string;
}

export const IMPACT_CASES: Record<ImpactCaseId, ImpactCaseSpec> = {
  filter_air: {
    id: 'filter_air',
    category: 'manfaat',
    title: 'Penjernihan Air Berlapis',
    mixtureSummary: 'Campuran heterogen air keruh disaring bertahap (Kerikil -> Pasir Silika -> Arang Aktif -> Kapas)',
    mechanism:
      'Setiap lapisan media menjebak partikel pengotor dari ukuran kasar hingga bau/kekeruhan halus sehingga menghasilkan air layak pakai.',
    intensityLabel: 'Tingkat Kekeruhan Air Baku',
    mitigationLabel: 'Ketebalan & Kualitas Media Filter',
  },
  aloi_logam: {
    id: 'aloi_logam',
    category: 'manfaat',
    title: 'Paduan Logam / Aloi (Baja & Perunggu)',
    mixtureSummary: 'Campuran padat logam besi + karbon/krom (Baja) atau tembaga + timah (Perunggu)',
    mechanism:
      'Atom karbon/logam pengisi mengunci pergeseran kisi atom logam utama sehingga paduan jauh lebih keras dan tahan karat daripada unsur murninya.',
    intensityLabel: 'Beban Gaya Tekan / Korosi',
    mitigationLabel: 'Persentase Unsur Paduan (Karbon/Krom)',
  },
  oralit_medis: {
    id: 'oralit_medis',
    category: 'manfaat',
    title: 'Larutan Oralit & Infus Medis',
    mixtureSummary: 'Campuran homogen air steril + elektrolit NaCl + glukosa dengan takaran terukur',
    mechanism:
      'Larutan isotonik cepat diserap usus untuk memulihkan cairan dan ion tubuh pasien diare atau dehidrasi berat.',
    intensityLabel: 'Defisit Cairan Tubuh',
    mitigationLabel: 'Ketepatan Konsentrasi Oralit',
  },
  limbah_sungai: {
    id: 'limbah_sungai',
    category: 'dampak',
    title: 'Pencemaran Air oleh Minyak & Deterjen',
    mixtureSummary: 'Campuran heterogen lapisan minyak & emulsi deterjen menutupi permukaan sungai',
    mechanism:
      'Lapisan minyak menghalangi penetrasi cahaya matahari dan difusi oksigen terlarut, mengancam fotosintesis tumbuhan air dan kehidupan ikan.',
    intensityLabel: 'Volume Limbah Minyak/Deterjen',
    mitigationLabel: 'Penyekat Minyak (Oil Skimmer) & Pengolahan Limbah',
  },
  polusi_udara: {
    id: 'polusi_udara',
    category: 'dampak',
    title: 'Polusi Udara & Kabut Asap (PM2.5)',
    mixtureSummary: 'Campuran gas buang + suspensi partikel debu halus/jelaga di atmosfer kota',
    mechanism:
      'Partikel halus PM2.5 melayang lama sebagai aerosol koloid, menurunkan jarak pandang serta memicu gangguan saluran pernapasan.',
    intensityLabel: 'Emisi Kendaraan & Pembakaran',
    mitigationLabel: 'Filter HEPA / Ruang Terbuka Hijau',
  },
};

export function evaluateImpactMetrics(
  caseId: ImpactCaseId,
  intensity01: number,
  mitigation01: number,
): { qualityScorePct: number; statusLabel: string; statusColor: 'emerald' | 'amber' | 'rose' } {
  const c = IMPACT_CASES[caseId];
  let score: number;
  if (c.category === 'manfaat') {
    score = Math.round(Math.max(10, Math.min(100, 35 + mitigation01 * 65 - intensity01 * 20)));
  } else {
    const netPollution = Math.max(0, intensity01 * (1 - mitigation01 * 0.88));
    score = Math.round(Math.max(5, Math.min(100, (1 - netPollution) * 100)));
  }

  if (score >= 75) {
    return {
      qualityScorePct: score,
      statusLabel: c.category === 'manfaat' ? 'Efektivitas Tinggi / Optimal' : 'Ekosistem Pulih / Udara Bersih',
      statusColor: 'emerald',
    };
  }
  if (score >= 45) {
    return {
      qualityScorePct: score,
      statusLabel: c.category === 'manfaat' ? 'Cukup Baik (Dapat Ditingkatkan)' : 'Tercemar Sedang — Perlu Mitigasi',
      statusColor: 'amber',
    };
  }
  return {
    qualityScorePct: score,
    statusLabel: c.category === 'manfaat' ? 'Kurang Optimal' : 'Kritis — Cahaya & Oksigen Terhambat!',
    statusColor: 'rose',
  };
}
