import type { LensSpecies } from '../chem/MicroLens';

/* ============================================================================
 * Modul 1 — samples of the three classes of matter, with what each test does.
 * ========================================================================== */

export type Kind = 'unsur' | 'senyawa' | 'campuran';
export type Wadah = 'toples' | 'gelas';
export type HeapId = 'besi' | 'tembaga' | 'karbon' | 'garam' | 'belerang' | 'besi_belerang' | 'natrium' | 'fes' | 'membara' | 'kristal';

export const KIND_LABEL: Record<Kind, string> = { unsur: 'Unsur', senyawa: 'Senyawa', campuran: 'Campuran' };
export const KIND_DEF: Record<Kind, string> = {
  unsur: 'Zat tunggal yang hanya tersusun atas satu jenis atom dan tidak dapat diuraikan lagi menjadi zat lain yang lebih sederhana.',
  senyawa: 'Gabungan dua unsur atau lebih yang terikat secara kimia dengan perbandingan massa yang selalu tetap. Sifatnya berbeda dari unsur penyusunnya.',
  campuran: 'Gabungan dua zat atau lebih tanpa ikatan kimia. Perbandingannya bebas, sifat komponen tetap, dan dapat dipisahkan secara fisik.',
};

export type UnsurId = 'Fe' | 'Cu' | 'O2' | 'C';
export type SenyawaId = 'H2O' | 'NaCl' | 'CO2';
export type CampuranId = 'airgaram' | 'udara' | 'besibelerang';
export type SampleId = UnsurId | SenyawaId | CampuranId;

export interface SampleDef {
  id: SampleId;
  kind: Kind;
  name: string;
  formula: string;
  wadah: Wadah;
  /** what is shown inside the container */
  wujud: 'padat' | 'cair' | 'gas';
  heap?: HeapId;
  /** liquid colour (gelas) or gas tint (toples) */
  tint?: string;
  tintOpacity?: number;
  facts: string[];
  magnetic: boolean;
}

export const SAMPLES: Record<SampleId, SampleDef> = {
  Fe: { id: 'Fe', kind: 'unsur', name: 'Besi', formula: 'Fe', wadah: 'toples', wujud: 'padat', heap: 'besi', magnetic: true, facts: ['Logam abu-abu, padat', 'Tersusun hanya dari atom Fe', 'Tertarik oleh magnet'] },
  Cu: { id: 'Cu', kind: 'unsur', name: 'Tembaga', formula: 'Cu', wadah: 'toples', wujud: 'padat', heap: 'tembaga', magnetic: false, facts: ['Logam kemerahan, mengilap', 'Penghantar listrik yang baik (kabel)', 'Tidak tertarik magnet'] },
  O2: { id: 'O2', kind: 'unsur', name: 'Oksigen', formula: 'O₂', wadah: 'toples', wujud: 'gas', magnetic: false, facts: ['Gas tak berwarna & tak berbau', 'Molekul unsur: 2 atom O yang sama', 'Dibutuhkan untuk bernapas & pembakaran'] },
  C: { id: 'C', kind: 'unsur', name: 'Karbon (arang)', formula: 'C', wadah: 'toples', wujud: 'padat', heap: 'karbon', magnetic: false, facts: ['Padatan hitam (arang, grafit)', 'Tersusun hanya dari atom C', 'Tidak tertarik magnet'] },
  H2O: { id: 'H2O', kind: 'senyawa', name: 'Air', formula: 'H₂O', wadah: 'gelas', wujud: 'cair', tint: '#7dd3fc', tintOpacity: 0.45, magnetic: false, facts: ['Cair, tak berwarna', 'Selalu 2 atom H : 1 atom O', 'Sifatnya berbeda dari H₂ (gas mudah terbakar) & O₂'] },
  NaCl: { id: 'NaCl', kind: 'senyawa', name: 'Garam dapur', formula: 'NaCl', wadah: 'toples', wujud: 'padat', heap: 'garam', magnetic: false, facts: ['Kristal putih berbentuk kubus', 'Ion Na⁺ dan Cl⁻ berselang-seling 1 : 1', 'Aman dimakan, padahal Na & Cl₂ berbahaya'] },
  CO2: { id: 'CO2', kind: 'senyawa', name: 'Karbon dioksida', formula: 'CO₂', wadah: 'toples', wujud: 'gas', magnetic: false, facts: ['Gas tak berwarna', 'Selalu 1 atom C : 2 atom O', 'Tidak menyala & memadamkan api'] },
  airgaram: { id: 'airgaram', kind: 'campuran', name: 'Air garam', formula: 'H₂O + NaCl', wadah: 'gelas', wujud: 'cair', tint: '#bae6fd', tintOpacity: 0.5, magnetic: false, facts: ['Garam larut merata dalam air (homogen)', 'Kadar garam bisa diatur bebas', 'Dipisahkan dengan penguapan'] },
  udara: { id: 'udara', kind: 'campuran', name: 'Udara', formula: 'N₂ + O₂ + CO₂ + …', wadah: 'toples', wujud: 'gas', magnetic: false, facts: ['Campuran gas, terutama N₂ (78%) & O₂ (21%)', 'Komposisi bisa berubah (mis. ruangan pengap)', 'Dipisahkan industri dengan pendinginan & destilasi'] },
  besibelerang: { id: 'besibelerang', kind: 'campuran', name: 'Serbuk besi + belerang', formula: 'Fe + S', wadah: 'toples', wujud: 'padat', heap: 'besi_belerang', magnetic: true, facts: ['Butiran abu-abu & kuning masih terlihat', 'Perbandingan bebas', 'Besi masih tertarik magnet'] },
};

export const SAMPLES_BY_KIND: Record<Kind, SampleId[]> = {
  unsur: ['Fe', 'Cu', 'O2', 'C'],
  senyawa: ['H2O', 'NaCl', 'CO2'],
  campuran: ['airgaram', 'udara', 'besibelerang'],
};

/* ---------------------------------------------------------------- senyawa ratio */

/**
 * A compound always forms in its fixed ratio. Given a reactant ratio
 * (e.g. 3 H per 1 O, from 12 atom "slots"), returns how many product units
 * form and what is left over unbound.
 */
export interface FixedRatio {
  /** label of the two reactant atoms, e.g. ['H', 'O'] */
  atoms: [string, string];
  /** the compound's fixed ratio a : b */
  fixed: [number, number];
  /** leftover molecules of a or b */
  leftover: [{ mol: 'H2' | 'Na' | 'C'; label: string }, { mol: 'O2' | 'Cl2'; label: string }];
  /** slider range for "atoms A per atom B" */
  range: [number, number];
}

export const FIXED: Record<SenyawaId, FixedRatio> = {
  H2O: { atoms: ['H', 'O'], fixed: [2, 1], leftover: [{ mol: 'H2', label: 'H₂' }, { mol: 'O2', label: 'O₂' }], range: [0.5, 4] },
  NaCl: { atoms: ['Na', 'Cl'], fixed: [1, 1], leftover: [{ mol: 'Na', label: 'Na' }, { mol: 'Cl2', label: 'Cl₂' }], range: [0.25, 3] },
  CO2: { atoms: ['C', 'O'], fixed: [1, 2], leftover: [{ mol: 'C', label: 'C' }, { mol: 'O2', label: 'O₂' }], range: [0.125, 2] },
};

/** Atoms of A and B available for a ratio r = A/B with `total` atoms in all. */
export function reactantAtoms(r: number, total: number): [number, number] {
  const b = Math.max(1, Math.round(total / (1 + r)));
  const a = Math.max(1, Math.round(b * r));
  return [a, b];
}

export interface RatioResult {
  a: number;
  b: number;
  products: number;
  /** leftover atoms of A / B */
  leftA: number;
  leftB: number;
  /** leftover molecules (diatomic leftovers are counted in pairs) */
  leftMolA: number;
  leftMolB: number;
  exact: boolean;
}

export function combine(id: SenyawaId, r: number, total = 24): RatioResult {
  const f = FIXED[id];
  const [a, b] = reactantAtoms(r, total);
  const products = Math.min(Math.floor(a / f.fixed[0]), Math.floor(b / f.fixed[1]));
  const leftA = a - products * f.fixed[0];
  const leftB = b - products * f.fixed[1];
  const diaA = f.leftover[0].mol === 'H2';
  return {
    a,
    b,
    products,
    leftA,
    leftB,
    leftMolA: diaA ? Math.ceil(leftA / 2) : leftA,
    leftMolB: Math.ceil(leftB / 2),
    exact: leftA === 0 && leftB === 0,
  };
}

/* ---------------------------------------------------------------- campuran ratio */

/** Mixture ratio slider meaning per sample (0…1). */
export const MIX_RATIO: Record<CampuranId, { label: string; fmt: (v: number) => string; def: number }> = {
  airgaram: { label: 'Kadar garam', fmt: (v) => `${Math.round(v * 36)} g garam / 100 mL air`, def: 0.3 },
  udara: { label: 'Kadar oksigen', fmt: (v) => `O₂ ${Math.round(v * 100)}% · N₂ ${Math.round((1 - v) * 99)}% · CO₂ ±1%`, def: 0.21 },
  besibelerang: { label: 'Porsi besi', fmt: (v) => `Fe ${Math.round(v * 100)}% : S ${Math.round((1 - v) * 100)}%`, def: 0.55 },
};

/* ---------------------------------------------------------------- micro view */

export type ColumnState = 'normal' | 'magnet' | 'panas';

/** Particles shown in the Lensa Partikel for a sample in its current state. */
export function lensSpecies(id: SampleId, opt: { ratio: number; heated: boolean; reacted: boolean; magnetPulled: number }): LensSpecies[] {
  const { ratio, heated, reacted, magnetPulled } = opt;
  switch (id) {
    case 'Fe':
      return [{ mol: 'Fe', count: 60, phase: 'solid', label: true, size: 15 }];
    case 'Cu':
      return [{ mol: 'Cu', count: 60, phase: 'solid', label: true, size: 15 }];
    case 'C':
      return [{ mol: 'C', count: 64, phase: 'solid', label: true, size: 15 }];
    case 'O2':
      return [{ mol: 'O2', count: 12, phase: 'gas', label: true, size: 13 }];
    case 'H2O':
      return heated ? [{ mol: 'H2O', count: 10, phase: 'gas', label: true, size: 13 }] : [{ mol: 'H2O', count: 26, phase: 'liquid', label: true, size: 13 }];
    case 'NaCl':
      return [{ mol: 'Na+', count: 60, phase: 'solid', label: true, size: 13.5, mix: { alt: 'Cl-', frac: 0.5 } }];
    case 'CO2':
      return [{ mol: 'CO2', count: 10, phase: 'gas', label: true, size: 11 }];
    case 'airgaram': {
      const ions = Math.round(ratio * 10) + 1;
      return heated
        ? [
            { mol: 'H2O', count: 6, phase: 'gas', size: 12, region: [0.04, 0.55] },
            { mol: 'Na+', count: ions * 3 + 4, phase: 'settled', label: true, size: 11, mix: { alt: 'Cl-', frac: 0.5 }, region: [0.68, 0.96] },
          ]
        : [
            { mol: 'H2O', count: 22, phase: 'liquid', size: 12 },
            { mol: 'Na+', count: ions, phase: 'dissolved', label: true, size: 11 },
            { mol: 'Cl-', count: ions, phase: 'dissolved', label: true, size: 11 },
          ];
    }
    case 'udara': {
      const n = 18;
      const o = Math.max(1, Math.round(ratio * n));
      return [
        { mol: 'N2', count: Math.max(0, n - o), phase: 'gas', label: true, size: 11 },
        { mol: 'O2', count: o, phase: 'gas', label: true, size: 11 },
        { mol: 'CO2', count: 1, phase: 'gas', label: true, size: 10 },
      ];
    }
    case 'besibelerang': {
      if (reacted) return [{ mol: 'Fe', count: 56, phase: 'solid', label: true, size: 14, mix: { alt: 'S', frac: 0.5 } }];
      return [{ mol: 'S', count: 56, phase: 'settled', label: true, size: 14, region: [0.1, 0.95], mix: { alt: 'Fe', frac: ratio, grain: 2.2, hide: magnetPulled } }];
    }
  }
}

/* ---------------------------------------------------------------- tests */

export interface TestOutcome {
  title: string;
  text: string;
  verdict: string;
  tone: 'good' | 'warn' | 'bad' | 'info';
}

export function magnetOutcome(id: SampleId, reacted: boolean): TestOutcome {
  if (id === 'besibelerang' && reacted)
    return { title: 'Tidak tertarik magnet', text: 'FeS adalah senyawa baru. Atom Fe sudah terikat kimia dengan S, jadi sifat magnet besi hilang.', verdict: 'Senyawa: sifat baru', tone: 'warn' };
  if (id === 'besibelerang')
    return { title: 'Besi terpisah!', text: 'Serbuk besi tertarik ke magnet, belerang kuning tertinggal. Komponen campuran mempertahankan sifatnya, sehingga bisa dipisahkan secara fisik.', verdict: 'Terpisah secara fisik', tone: 'good' };
  if (id === 'Fe') return { title: 'Tertarik magnet', text: 'Besi adalah unsur logam yang bersifat magnetik. Seluruh sampel tertarik karena hanya berisi atom Fe.', verdict: 'Tertarik (sifat unsur)', tone: 'info' };
  const s = SAMPLES[id];
  return {
    title: 'Tidak tertarik magnet',
    text: s.kind === 'senyawa' ? `${s.name} (${s.formula}) tidak magnetik, dan atom-atomnya terikat kimia sehingga tak bisa dipisahkan dengan magnet.` : s.kind === 'campuran' ? `Tak ada komponen ${s.name.toLowerCase()} yang magnetik. Perlu cara fisik lain (penguapan, destilasi).` : `${s.name} bukan logam magnetik.`,
    verdict: 'Tidak tertarik',
    tone: 'info',
  };
}

export function heatOutcome(id: SampleId, reacted: boolean): TestOutcome {
  switch (id) {
    case 'besibelerang':
      return reacted
        ? { title: 'Tetap FeS', text: 'FeS sudah terbentuk. Pemanasan lagi tidak mengembalikannya menjadi besi dan belerang.', verdict: 'Senyawa tetap', tone: 'info' }
        : { title: 'Bereaksi → FeS (senyawa baru)', text: 'Dipanaskan, Fe dan S bereaksi kimia membentuk besi(II) sulfida: padatan hitam, tidak tertarik magnet. Campuran berubah menjadi senyawa: perubahan kimia, bukan pemisahan.', verdict: 'Perubahan kimia', tone: 'warn' };
    case 'airgaram':
      return { title: 'Air menguap, garam tertinggal', text: 'Air berubah menjadi uap, kristal garam tertinggal di dasar. Campuran dipisahkan secara fisik (penguapan) dan garamnya tetap NaCl.', verdict: 'Terpisah secara fisik', tone: 'good' };
    case 'udara':
      return { title: 'Gas memuai', text: 'Udara memuai saat dipanaskan, tetapi N₂, O₂ dan CO₂ tidak terpisah. Memisahkan udara butuh pendinginan sangat rendah lalu destilasi bertingkat.', verdict: 'Belum terpisah', tone: 'info' };
    case 'H2O':
      return { title: 'Mendidih → uap air (tetap H₂O)', text: 'Air mendidih pada 100 °C menjadi uap. Molekulnya tetap H₂O, tidak terurai menjadi H₂ dan O₂. Senyawa tidak dapat dipisahkan secara fisik.', verdict: 'Tidak terurai', tone: 'bad' };
    case 'NaCl':
      return { title: 'Tetap NaCl', text: 'Api pembakar spiritus (±500 °C) belum bisa melelehkan garam (titik leleh 801 °C), apalagi menguraikannya menjadi Na dan Cl₂.', verdict: 'Tidak terurai', tone: 'bad' };
    case 'CO2':
      return { title: 'Gas memuai, tetap CO₂', text: 'CO₂ hanya memuai. Ikatan C=O tidak putus oleh pemanasan biasa, jadi tidak terurai menjadi karbon dan oksigen.', verdict: 'Tidak terurai', tone: 'bad' };
    case 'C':
      return { title: 'Membara', text: 'Arang membara karena bereaksi dengan oksigen di udara. Namun karbon tidak dapat diuraikan menjadi zat yang lebih sederhana, karena ia unsur.', verdict: 'Tetap unsur', tone: 'info' };
    case 'O2':
      return { title: 'Gas memuai', text: 'Oksigen hanya memuai. Ia unsur: tak bisa diuraikan lagi.', verdict: 'Tetap unsur', tone: 'info' };
    default:
      return { title: 'Memanas', text: `${SAMPLES[id].name} memanas dan memerah, tetapi tetap unsur ${SAMPLES[id].formula}: tidak dapat diuraikan lagi.`, verdict: 'Tetap unsur', tone: 'info' };
  }
}

/** Lens particles for a compound whose reactant ratio was changed: product + unbound leftovers. */
export function ratioSpecies(id: SenyawaId, r: number): LensSpecies[] {
  const total = id === 'H2O' ? 39 : id === 'NaCl' ? 48 : 27;
  const c = combine(id, r, total);
  const f = FIXED[id];
  const out: LensSpecies[] = [];
  const top: [number, number] = [0.03, 0.3];
  if (id === 'H2O') out.push({ mol: 'H2O', count: c.products, phase: 'liquid', label: true, size: 12, region: [0.33, 0.97] });
  if (id === 'NaCl') out.push({ mol: 'Na+', count: c.products * 2, phase: 'solid', label: true, size: 12, region: [0.33, 0.97], mix: { alt: 'Cl-', frac: 0.5 } });
  if (id === 'CO2') out.push({ mol: 'CO2', count: c.products, phase: 'gas', label: true, size: 10, region: [0.33, 0.97] });
  if (c.leftMolA) out.push({ mol: f.leftover[0].mol, count: c.leftMolA, phase: f.leftover[0].mol === 'H2' ? 'gas' : 'float', label: true, size: 12, region: top });
  if (c.leftMolB) out.push({ mol: f.leftover[1].mol, count: c.leftMolB, phase: 'gas', label: true, size: 11, region: top });
  return out;
}

export const RATIO_TOTAL: Record<SenyawaId, number> = { H2O: 39, NaCl: 48, CO2: 27 };
