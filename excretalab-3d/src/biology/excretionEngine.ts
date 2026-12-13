/**
 * Pure Excretory Anatomy, Physiology, Nephron, Pathology & Lifestyle Engine
 * Covers IPA SMP Kelas VIII: Sistem Ekskresi Manusia (TP 1–7).
 */

export type ModuleId = 'anatomi' | 'jalur' | 'nefron' | 'klinik';
export type OrganFocusId = 'torso' | 'ginjal' | 'kulit' | 'paru_paru' | 'hati';
export type WasteTag = 'all' | 'urine' | 'keringat' | 'gas' | 'empedu';
export type PathwaySubId = 'urine' | 'keringat' | 'paru';
export type NephronStageId = 'all' | 'filtrasi' | 'reabsorpsi' | 'augmentasi';
export type ClinicSubId = 'penyakit' | 'gaya_hidup';
export type PathologyId =
  | 'sehat'
  | 'batu_ginjal'
  | 'albuminuria'
  | 'diabetes_melitus'
  | 'nefritis'
  | 'gagal_ginjal'
  | 'hepatitis_sirosis'
  | 'biang_keringat'
  | 'emfisema_asma';

export interface OrganStructureSpec {
  id: string;
  organId: 'ginjal' | 'ureter' | 'kandung_kemih' | 'uretra' | 'kulit' | 'paru_paru' | 'hati';
  name: string;
  latinName?: string;
  wasteTag: Exclude<WasteTag, 'all'>;
  wasteOutput: string;
  roleSummary: string;
  subStructures: { id: string; label: string; detail: string }[];
}

/**
 * Modul 1 (TP 1 & 2): 7 Organ & Saluran Penyusun Sistem Ekskresi Manusia
 */
export const EXCRETORY_ORGANS: Record<OrganStructureSpec['organId'], OrganStructureSpec> = {
  ginjal: {
    id: 'ginjal',
    organId: 'ginjal',
    name: 'Ginjal (Ren)',
    latinName: 'Renal',
    wasteTag: 'urine',
    wasteOutput: 'Urine (Air, Urea, Garam Mineral)',
    roleSummary:
      'Menyaring darah dari zat sisa metabolisme nitrogen (urea, kreatinin), mengatur keseimbangan air, elektrolit, dan pH darah melalui jutaan nefron.',
    subStructures: [
      { id: 'korteks', label: 'Korteks (Kulit Ginjal)', detail: 'Tempat badan Malpighi (glomerulus & kapsul Bowman) melakukan filtrasi darah.' },
      { id: 'medula', label: 'Medula (Sumsum Ginjal)', detail: 'Mengandung piramida ginjal berisi lengkung Henle dan tubulus kolektivus.' },
      { id: 'pelvis', label: 'Pelvis Renalis', detail: 'Rongga penampung sementara urine sebelum disalurkan menuju ureter.' },
    ],
  },
  ureter: {
    id: 'ureter',
    organId: 'ureter',
    name: 'Ureter',
    wasteTag: 'urine',
    wasteOutput: 'Menyalurkan Urine',
    roleSummary:
      'Sepasang saluran berotot polos yang mengalirkan urine dari pelvis renalis menuju kandung kemih melalui gerak peristaltik.',
    subStructures: [
      { id: 'dinding_otot', label: 'Otot Polos Peristaltik', detail: 'Mendorong tetesan urine satu arah menuju kandung kemih.' },
    ],
  },
  kandung_kemih: {
    id: 'kandung_kemih',
    organId: 'kandung_kemih',
    name: 'Kandung Kemih',
    latinName: 'Vesika Urinaria',
    wasteTag: 'urine',
    wasteOutput: 'Penampung Urine Sementara',
    roleSummary:
      'Kantong otot elastis (kapasitas ~300–500 mL) yang menampung urine sebelum dikeluarkan melalui uretra.',
    subStructures: [
      { id: 'sfingter', label: 'Otot Sfingter', detail: 'Katup otot melingkar yang menahan atau membuka jalan keluar urine.' },
    ],
  },
  uretra: {
    id: 'uretra',
    organId: 'uretra',
    name: 'Uretra',
    wasteTag: 'urine',
    wasteOutput: 'Saluran Pengeluaran Akhir Urine',
    roleSummary: 'Saluran akhir tempat keluarnya urine dari kandung kemih ke luar tubuh.',
    subStructures: [{ id: 'muara', label: 'Muara Uretra', detail: 'Ujung pengeluaran urine saat berkemih.' }],
  },
  kulit: {
    id: 'kulit',
    organId: 'kulit',
    name: 'Kulit (Integumen)',
    latinName: 'Derma',
    wasteTag: 'keringat',
    wasteOutput: 'Keringat (Air, Garam NaCl, sedikit Urea)',
    roleSummary:
      'Mengekskresikan keringat lewat kelenjar keringat sekaligus menjaga suhu tubuh tetap stabil (termoregulasi) dan melindungi jaringan dalam.',
    subStructures: [
      { id: 'epidermis', label: 'Epidermis (Kulit Ari)', detail: 'Lapisan luar pelindung berisi pori-pori tempat keluarnya keringat.' },
      { id: 'dermis', label: 'Dermis (Kulit Jangat)', detail: 'Berisi kelenjar keringat (glandula sudorifera), pembuluh kapiler, folikel rambut, dan saraf.' },
      { id: 'hipodermis', label: 'Hipodermis', detail: 'Jaringan ikat bawah kulit kaya lemak sebagai isolator panas dan cadangan energi.' },
    ],
  },
  paru_paru: {
    id: 'paru_paru',
    organId: 'paru_paru',
    name: 'Paru-paru (Pulmo)',
    latinName: 'Pulmo',
    wasteTag: 'gas',
    wasteOutput: 'Gas CO2 & Uap Air (H2O)',
    roleSummary:
      'Membuang karbon dioksida (CO2) dan uap air (H2O) sisa respirasi seluler melalui proses difusi pada gelembung alveolus.',
    subStructures: [
      { id: 'bronkus', label: 'Bronkus & Bronkiolus', detail: 'Cabang saluran napas menuju paru-paru kiri dan kanan.' },
      { id: 'alveolus', label: 'Alveolus', detail: 'Kantung udara berdinding sangat tipis tempat pertukaran CO2 dan O2 dengan kapiler darah.' },
    ],
  },
  hati: {
    id: 'hati',
    organId: 'hati',
    name: 'Hati (Hepar)',
    latinName: 'Hepar',
    wasteTag: 'empedu',
    wasteOutput: 'Cairan Empedu (Bilirubin) & Urea',
    roleSummary:
      'Merombak sel darah merah tua (hemoglobin menjadi bilirubin/empedu), menawarkan racun, serta membentuk urea dari kelebihan asam amino melalui siklus ornitin.',
    subStructures: [
      { id: 'lobus', label: 'Lobus Hati & Lobulus', detail: 'Tempat sel hepatosit mendetoksifikasi racun dan menyintesis urea.' },
      { id: 'empedu', label: 'Kantong & Saluran Empedu', detail: 'Menampung cairan empedu berwarna hijau kekuningan sebelum dialirkan ke usus halus.' },
    ],
  },
};

/* ============================================================================
 * MODUL 2: JALUR EKSKRESI & TERMOREGULASI (TP 3)
 * ============================================================================ */

export interface SweatThermoregulationResult {
  vasodilation01: number;
  sweatRateMlHr: number;
  skinCoolingC: number;
  bodyTempC: number;
  description: string;
}

export function computeSweatThermoregulation(
  ambientTempC: number,
  activityLevel: 0 | 1 | 2,
): SweatThermoregulationResult {
  const safeT = Math.max(15, Math.min(40, ambientTempC));
  const heatLoad = (safeT - 15) / 25 * 0.62 + (activityLevel / 2) * 0.38;
  const vasodilation01 = Math.max(0.1, Math.min(1, heatLoad));
  const sweatRateMlHr = Math.round(25 + Math.pow(vasodilation01, 1.35) * 950);
  const skinCoolingC = Number((vasodilation01 * 1.4).toFixed(2));
  const bodyTempC = Number((36.6 + activityLevel * 0.35 + (safeT > 32 ? (safeT - 32) * 0.04 : 0) - skinCoolingC * 0.2).toFixed(1));
  const description =
    vasodilation01 > 0.65
      ? 'Suhu panas/aktivitas tinggi: hipotalamus memicu vasodilatasi kapiler dermis dan kelenjar keringat aktif mengeluarkan keringat ke pori-pori untuk mendinginkan tubuh.'
      : vasodilation01 < 0.3
        ? 'Suhu sejuk/istirahat: pembuluh kapiler dermis menyempit (vasokonstriksi) agar panas tubuh terjaga dan produksi keringat minimal.'
        : 'Termoregulasi seimbang: kelenjar keringat memproduksi keringat ringan secara berkala.';
  return { vasodilation01, sweatRateMlHr, skinCoolingC, bodyTempC, description };
}

export interface AlveolarExchangeResult {
  breathRatePerMin: number;
  co2ExhaleRate: number;
  waterVaporRate: number;
  limewaterTurbidity01: number;
  mirrorFog01: number;
}

export function computeAlveolarGasExchange(activityLevel: 0 | 1 | 2): AlveolarExchangeResult {
  const breathRatePerMin = activityLevel === 0 ? 14 : activityLevel === 1 ? 22 : 36;
  const co2ExhaleRate = activityLevel === 0 ? 210 : activityLevel === 1 ? 420 : 880;
  const waterVaporRate = activityLevel === 0 ? 12 : activityLevel === 1 ? 24 : 46;
  const factor = activityLevel === 0 ? 0.35 : activityLevel === 1 ? 0.68 : 1.0;
  return {
    breathRatePerMin,
    co2ExhaleRate,
    waterVaporRate,
    limewaterTurbidity01: factor,
    mirrorFog01: factor,
  };
}

/* ============================================================================
 * MODUL 3: NEFRON & FAKTOR PRODUKSI URINE (TP 4)
 * ============================================================================ */

export const NEPHRON_STAGES = [
  {
    stage: 'filtrasi' as const,
    title: '1. Filtrasi (Penyaringan)',
    location: 'Glomerulus & Kapsul Bowman',
    output: 'Urine Primer (Filtrat Glomerulus)',
    retained: ['Sel Darah Merah', 'Protein'],
    filtered: ['Air', 'Glukosa', 'Asam Amino', 'Garam Mineral (Na+)', 'Urea'],
    description:
      'Darah bertekanan tinggi masuk glomerulus. Molekul besar (sel darah merah & protein) tertahan; air dan zat terlarut kecil lolos ke kapsul Bowman.',
  },
  {
    stage: 'reabsorpsi' as const,
    title: '2. Reabsorpsi (Penyerapan Kembali)',
    location: 'Tubulus Kontortus Proksimal (TKP) & Lengkung Henle',
    output: 'Urine Sekunder',
    reabsorbed: ['100% Glukosa & Asam Amino', 'Sebagian Besar Air', 'Sebagian Garam'],
    description:
      'Zat yang masih berguna bagi tubuh (seluruh glukosa, asam amino, dan sebagian besar air) diserap kembali ke kapiler peritubuler.',
  },
  {
    stage: 'augmentasi' as const,
    title: '3. Augmentasi (Penambahan Zat Sisa)',
    location: 'Tubulus Kontortus Distal (TKD) & Tubulus Kolektivus',
    output: 'Urine Sesungguhnya',
    secreted: ['Ion H+', 'Ion K+', 'Urea Berlebih', 'Kreatinin', 'Sisa Obat'],
    description:
      'Pembuluh darah menyekresikan zat sisa berlebih ke dalam tubulus untuk membentuk urine sesungguhnya menuju pelvis renalis.',
  },
];

export interface UrineFactorInput {
  waterIntakeL: number; // 0.5 .. 3.5 L
  adhLevel01: number; // 0 .. 1
  ambientTempC: number; // 15 .. 40 C
  saltCaffeine01: number; // 0 .. 1
  stressAdrenaline01: number; // 0 .. 1
}

export interface UrineProductionResult {
  volumeMlPerDay: number;
  concentration01: number;
  urineColorHex: string;
  urineColorLabel: string;
  filtrationRatePct: number;
  reabsorptionPct: number;
  waterPct: number;
  ureaPct: number;
  saltPct: number;
  summary: string;
}

export function computeUrineProduction(input: UrineFactorInput): UrineProductionResult {
  const waterNorm = Math.max(0, Math.min(1, (input.waterIntakeL - 0.5) / 3.0));
  const sweatShift = Math.max(0, (input.ambientTempC - 22) / 18) * 0.35;
  const adhEffect = input.adhLevel01 * 0.42;
  const diureticBoost = input.saltCaffeine01 * 0.22;
  const stressShift = input.stressAdrenaline01 * 0.14;

  const rawVol = 1450 + waterNorm * 1450 - adhEffect * 1150 - sweatShift * 780 + diureticBoost * 520 + stressShift * 260;
  const volumeMlPerDay = Math.round(Math.max(380, Math.min(3100, rawVol)));

  const conc = Math.max(
    0.05,
    Math.min(1, 0.46 - waterNorm * 0.42 + adhEffect * 0.48 + sweatShift * 0.35 + input.saltCaffeine01 * 0.16),
  );

  let urineColorHex = '#facc15';
  let urineColorLabel = 'Kuning Muda (Hidrasi Baik)';
  if (conc < 0.28) {
    urineColorHex = '#fef08a';
    urineColorLabel = 'Sangat Jernih / Pucat (Banyak Minum)';
  } else if (conc > 0.65) {
    urineColorHex = '#b45309';
    urineColorLabel = 'Kuning Pekat / Amber (Dehidrasi / ADH Tinggi)';
  } else if (conc > 0.5) {
    urineColorHex = '#d97706';
    urineColorLabel = 'Kuning Sedang (Cukup Cairan)';
  }

  const reabsorptionPct = Math.round(55 + input.adhLevel01 * 38 - waterNorm * 12);
  const filtrationRatePct = Math.round(85 + input.stressAdrenaline01 * 20 + waterNorm * 10 - sweatShift * 8);

  const waterPct = Number((97.2 - conc * 3.8).toFixed(1));
  const ureaPct = Number((1.4 + conc * 2.1).toFixed(1));
  const saltPct = Number((100 - waterPct - ureaPct).toFixed(1));

  const summary =
    volumeMlPerDay < 750
      ? 'Volume urine rendah & pekat: reabsorpsi air di tubulus tinggi (ADH meningkat atau banyak berkeringat).'
      : volumeMlPerDay > 2100
        ? 'Volume urine tinggi & encer: kelebihan air cepat diekskresikan dan kadar ADH menurun.'
        : 'Produksi urine normal (~1.000–1.800 mL/hari) dengan keseimbangan cairan tubuh terjaga.';

  return {
    volumeMlPerDay,
    concentration01: Number(conc.toFixed(2)),
    urineColorHex,
    urineColorLabel,
    filtrationRatePct,
    reabsorptionPct: Math.min(99, Math.max(40, reabsorptionPct)),
    waterPct,
    ureaPct,
    saltPct,
    summary,
  };
}

/* ============================================================================
 * MODUL 4: KLINIK GANGGUAN, HOMEOSTASIS & GAYA HIDUP SEHAT (TP 5, 6, 7)
 * ============================================================================ */

export interface PathologyPreset {
  id: PathologyId;
  name: string;
  organ: 'ginjal' | 'hati' | 'kulit' | 'paru_paru';
  assetKey: 'healthy' | 'kidney_stone' | 'kidney_nefritis' | 'liver_cirrhosis' | 'skin_miliaria' | 'lungs_emphysema';
  cause: string;
  mechanism: string;
  symptoms: string[];
  urineColorHex: string;
  urineTurbidity: number;
  benedictResult: string;
  biuretResult: string;
  homeostasis: {
    bloodToxinPct: number;
    fluidBalancePct: number;
    tempPhStabilityPct: number;
    overallHealthPct: number;
  };
}

export const PATHOLOGY_PRESETS: Record<PathologyId, PathologyPreset> = {
  sehat: {
    id: 'sehat',
    name: 'Kondisi Sehat Normal',
    organ: 'ginjal',
    assetKey: 'healthy',
    cause: 'Seluruh organ ekskresi berfungsi optimal tanpa sumbatan atau kebocoran.',
    mechanism: 'Filtrasi glomerulus, reabsorpsi TKP, dan pembuangan zat sisa berjalan seimbang.',
    symptoms: ['Urine kuning muda jernih', 'Kadar urea & gula darah normal', 'Tidak ada edema/nyeri'],
    urineColorHex: '#fef08a',
    urineTurbidity: 0.08,
    benedictResult: 'Biru (Negatif Glukosa)',
    biuretResult: 'Biru (Negatif Protein)',
    homeostasis: { bloodToxinPct: 8, fluidBalancePct: 96, tempPhStabilityPct: 95, overallHealthPct: 98 },
  },
  batu_ginjal: {
    id: 'batu_ginjal',
    name: 'Batu Ginjal (Nefrolitiasis)',
    organ: 'ginjal',
    assetKey: 'kidney_stone',
    cause: 'Endapan kristal kalsium oksalat / asam urat akibat kurang minum air dan sering menahan kencing.',
    mechanism: 'Kristal mengeras di pelvis renalis dan menyumbat aliran urine ke ureter.',
    symptoms: ['Nyeri pinggang hebat', 'Urine sedikit/tersendat', 'Kadang kemerahan (hematuria)'],
    urineColorHex: '#dc2626',
    urineTurbidity: 0.55,
    benedictResult: 'Biru (Negatif)',
    biuretResult: 'Biru (Negatif)',
    homeostasis: { bloodToxinPct: 48, fluidBalancePct: 58, tempPhStabilityPct: 78, overallHealthPct: 52 },
  },
  albuminuria: {
    id: 'albuminuria',
    name: 'Albuminuria',
    organ: 'ginjal',
    assetKey: 'kidney_nefritis',
    cause: 'Kerusakan membran filtrasi glomerulus sehingga molekul besar tidak tersaring sempurna.',
    mechanism: 'Protein plasma (albumin) lolos dari glomerulus masuk ke kapsul Bowman dan terbawa ke urine.',
    symptoms: ['Urine berbusa pekat', 'Uji Biuret berwarna Ungu (+)', 'Pembengkakan (edema) kaki/wajah'],
    urineColorHex: '#fde047',
    urineTurbidity: 0.65,
    benedictResult: 'Biru (Negatif)',
    biuretResult: 'Ungu (+) — Kebocoran Protein!',
    homeostasis: { bloodToxinPct: 35, fluidBalancePct: 52, tempPhStabilityPct: 80, overallHealthPct: 56 },
  },
  diabetes_melitus: {
    id: 'diabetes_melitus',
    name: 'Diabetes Melitus (Glukosuria)',
    organ: 'ginjal',
    assetKey: 'kidney_nefritis',
    cause: 'Kekurangan hormon insulin atau resistensi insulin menyebabkan kadar glukosa darah sangat tinggi.',
    mechanism: 'Kadar glukosa melampaui kapasitas reabsorpsi TKP sehingga sebagian glukosa terbawa dalam urine.',
    symptoms: ['Sering buang air kecil & haus', 'Uji Benedict Merah Bata (+)', 'Lemas'],
    urineColorHex: '#fef08a',
    urineTurbidity: 0.22,
    benedictResult: 'Merah Bata (+) — Mengandung Glukosa!',
    biuretResult: 'Biru (Negatif)',
    homeostasis: { bloodToxinPct: 42, fluidBalancePct: 46, tempPhStabilityPct: 70, overallHealthPct: 54 },
  },
  nefritis: {
    id: 'nefritis',
    name: 'Nefritis (Infeksi Nefron)',
    organ: 'ginjal',
    assetKey: 'kidney_nefritis',
    cause: 'Infeksi bakteri Streptococcus pada nefron (terutama glomerulus) yang memicu peradangan.',
    mechanism: 'Radang merusak jaringan penyaring sehingga urea kembali masuk ke darah (uremia) & cairan tertahan.',
    symptoms: ['Demam & nyeri pinggang', 'Edema akibat retensi air/garam', 'Urine keruh'],
    urineColorHex: '#ca8a04',
    urineTurbidity: 0.72,
    benedictResult: 'Biru (Negatif)',
    biuretResult: 'Ungu Lemah (+)',
    homeostasis: { bloodToxinPct: 68, fluidBalancePct: 42, tempPhStabilityPct: 65, overallHealthPct: 40 },
  },
  gagal_ginjal: {
    id: 'gagal_ginjal',
    name: 'Gagal Ginjal (Uremia)',
    organ: 'ginjal',
    assetKey: 'kidney_nefritis',
    cause: 'Kerusakan permanen sebagian besar nefron sehingga ginjal gagal menyaring zat sisa.',
    mechanism: 'Urea dan racun metabolik menumpuk tinggi di pembuluh darah; penderita butuh hemodialisis (cuci darah).',
    symptoms: ['Produksi urine sangat sedikit (oliguria)', 'Mual, sesak & racun darah tinggi', 'Pembengkakan berat'],
    urineColorHex: '#92400e',
    urineTurbidity: 0.85,
    benedictResult: 'Biru (Negatif)',
    biuretResult: 'Ungu (+)',
    homeostasis: { bloodToxinPct: 92, fluidBalancePct: 24, tempPhStabilityPct: 44, overallHealthPct: 20 },
  },
  hepatitis_sirosis: {
    id: 'hepatitis_sirosis',
    name: 'Hepatitis & Penyakit Kuning / Sirosis',
    organ: 'hati',
    assetKey: 'liver_cirrhosis',
    cause: 'Infeksi virus hepatitis atau paparan racun/alkohol berkepanjangan yang membentuk jaringan parut di hati.',
    mechanism: 'Sel hati gagal memproses bilirubin ke empedu sehingga bilirubin menumpuk di darah (kulit/mata kuning).',
    symptoms: ['Kulit & sklera mata menguning (Jaundice)', 'Urine cokelat seperti teh', 'Perut membengkak'],
    urineColorHex: '#9a3412',
    urineTurbidity: 0.55,
    benedictResult: 'Biru (Negatif)',
    biuretResult: 'Biru (Negatif)',
    homeostasis: { bloodToxinPct: 78, fluidBalancePct: 62, tempPhStabilityPct: 68, overallHealthPct: 38 },
  },
  biang_keringat: {
    id: 'biang_keringat',
    name: 'Biang Keringat (Miliaria) & Jerawat',
    organ: 'kulit',
    assetKey: 'skin_miliaria',
    cause: 'Penyumbatan saluran kelenjar keringat oleh sel kulit mati/debu saat suhu panas & lembap.',
    mechanism: 'Keringat terperangkap di lapisan dermis memicu ruam kemerahan, gatal, dan gangguan pelepasan panas.',
    symptoms: ['Bintik merah gatal di kulit', 'Kulit terasa panas', 'Pengeluaran keringat terhambat'],
    urineColorHex: '#fef08a',
    urineTurbidity: 0.1,
    benedictResult: 'Biru (Negatif)',
    biuretResult: 'Biru (Negatif)',
    homeostasis: { bloodToxinPct: 16, fluidBalancePct: 84, tempPhStabilityPct: 58, overallHealthPct: 72 },
  },
  emfisema_asma: {
    id: 'emfisema_asma',
    name: 'Emfisema / Asma / Bronkitis',
    organ: 'paru_paru',
    assetKey: 'lungs_emphysema',
    cause: 'Asap rokok, polusi udara berkepanjangan, atau alergen yang menyempitkan bronkiolus & merusak alveolus.',
    mechanism: 'Luas permukaan difusi alveolus menyusut sehingga pembuangan CO2 melambat dan memicu keasaman pH darah.',
    symptoms: ['Sesak napas & mengi', 'Batuk kronis', 'Penurunan kadar O2 dan penumpukan CO2'],
    urineColorHex: '#fde047',
    urineTurbidity: 0.12,
    benedictResult: 'Biru (Negatif)',
    biuretResult: 'Biru (Negatif)',
    homeostasis: { bloodToxinPct: 52, fluidBalancePct: 82, tempPhStabilityPct: 38, overallHealthPct: 45 },
  },
};

export interface LifestyleHabits {
  waterL: number; // 0.5 .. 2.5
  holdUrine01: number; // 0 = never, 1 = frequent
  saltySweetDiet01: number; // 0 = balanced, 1 = excessive salt/sugar/processed
  skinHygiene01: number; // 0 = poor, 1 = clean daily bathing & dry clothes
  exerciseRest01: number; // 0 = sedentary/sleep-deprived, 1 = regular exercise & rest
  smokePollution01: number; // 0 = clean air, 1 = heavy smoke exposure
}

export interface LifestyleImpactResult {
  kidneyDamage01: number;
  liverDamage01: number;
  skinDamage01: number;
  lungDamage01: number;
  homeostasisScorePct: number;
  recommendations: string[];
}

export function computeLifestyleImpact(habits: LifestyleHabits, months: number): LifestyleImpactResult {
  const timeFactor = Math.max(0.05, Math.min(1, months / 6));
  const waterDeficit = Math.max(0, (2.0 - habits.waterL) / 1.5);

  const kidneyRisk = Math.min(1, waterDeficit * 0.45 + habits.holdUrine01 * 0.38 + habits.saltySweetDiet01 * 0.35);
  const liverRisk = Math.min(1, habits.saltySweetDiet01 * 0.45 + (1 - habits.exerciseRest01) * 0.3 + habits.smokePollution01 * 0.25);
  const skinRisk = Math.min(1, (1 - habits.skinHygiene01) * 0.65 + waterDeficit * 0.25 + habits.smokePollution01 * 0.15);
  const lungRisk = Math.min(1, habits.smokePollution01 * 0.78 + (1 - habits.exerciseRest01) * 0.25);

  const kidneyDamage01 = Number((kidneyRisk * timeFactor).toFixed(2));
  const liverDamage01 = Number((liverRisk * timeFactor).toFixed(2));
  const skinDamage01 = Number((skinRisk * timeFactor).toFixed(2));
  const lungDamage01 = Number((lungRisk * timeFactor).toFixed(2));

  const avgDamage = (kidneyDamage01 + liverDamage01 + skinDamage01 + lungDamage01) / 4;
  const homeostasisScorePct = Math.round(Math.max(12, Math.min(99, (1 - avgDamage) * 100)));

  const recommendations: string[] = [];
  if (habits.waterL < 1.8) recommendations.push('Minum air putih minimal 2 L/hari untuk mencegah pengendapan batu ginjal.');
  if (habits.holdUrine01 > 0.35) recommendations.push('Hindari menahan buang air kecil agar tidak memicu infeksi kandung kemih & batu ginjal.');
  if (habits.saltySweetDiet01 > 0.4) recommendations.push('Kurangi makanan tinggi garam, gula, dan pengawet guna meringankan beban nefron & hati.');
  if (habits.skinHygiene01 < 0.7) recommendations.push('Mandi teratur dan ganti pakaian berkeringat untuk mencegah penyumbatan kelenjar keringat (biang keringat).');
  if (habits.smokePollution01 > 0.25) recommendations.push('Hindari paparan asap rokok dan gunakan masker di area berpolusi untuk melindungi alveolus paru-paru.');
  if (habits.exerciseRest01 < 0.6) recommendations.push('Lakukan olahraga teratur dan tidur cukup untuk memperlancar sirkulasi dan regenerasi sel.');
  if (recommendations.length === 0) {
    recommendations.push('Pola hidup sudah sangat baik! Pertahankan hidrasi, kebersihan, dan udara bersih agar keempat organ ekskresi tetap optimal.');
  }

  return {
    kidneyDamage01,
    liverDamage01,
    skinDamage01,
    lungDamage01,
    homeostasisScorePct,
    recommendations,
  };
}
