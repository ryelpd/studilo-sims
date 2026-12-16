/* ============================================================================
 * TirtaLab 3D — Pure Hydrology, Human Impact, Scarcity & Conservation Engine
 * IPAS SD Kelas V (Fase C) — 100% Exploratory & Non-Quiz
 * ========================================================================== */

export type CycleStageId = 'evaporasi' | 'transpirasi' | 'kondensasi' | 'presipitasi' | 'infiltrasi';

export interface CycleStageInfo {
  id: CycleStageId;
  order: number;
  everydayTitle: string;
  ipaTitle: string;
  shortStory: string;
  phaseRange: [number, number];
  color: string;
}

export const CYCLE_STAGES: CycleStageInfo[] = [
  {
    id: 'evaporasi',
    order: 1,
    everydayTitle: 'Air Menguap',
    ipaTitle: 'Evaporasi',
    shortStory: 'Panas Matahari menghangatkan air laut dan sungai sehingga berubah menjadi uap air yang naik ke langit.',
    phaseRange: [0, 0.22],
    color: '#d97706',
  },
  {
    id: 'transpirasi',
    order: 2,
    everydayTitle: 'Uap dari Daun Pohon',
    ipaTitle: 'Transpirasi',
    shortStory: 'Pepohonan hijau di hutan lereng ikut melepaskan uap air halus dari daunnya ke udara.',
    phaseRange: [0.22, 0.38],
    color: '#15803d',
  },
  {
    id: 'kondensasi',
    order: 3,
    everydayTitle: 'Membentuk Awan',
    ipaTitle: 'Kondensasi',
    shortStory: 'Di udara atas yang dingin, uap air berkumpul menjadi titik-titik air kecil dan membentuk awan 3D yang makin gelap.',
    phaseRange: [0.38, 0.58],
    color: '#3b82f6',
  },
  {
    id: 'presipitasi',
    order: 4,
    everydayTitle: 'Hujan Turun',
    ipaTitle: 'Presipitasi',
    shortStory: 'Saat awan sudah jenuh dan berat, titik-titik air jatuh ke daratan dan pegunungan sebagai hujan.',
    phaseRange: [0.58, 0.76],
    color: '#2563eb',
  },
  {
    id: 'infiltrasi',
    order: 5,
    everydayTitle: 'Meresap ke Tanah & Mengalir',
    ipaTitle: 'Infiltrasi & Runoff',
    shortStory: 'Sebagian air hujan meresap melalui pori tanah menuju cadangan air tanah (akuifer), sebagian mengalir lewat sungai kembali ke laut.',
    phaseRange: [0.76, 1.0],
    color: '#0d9488',
  },
];

export function stageFromPhase(phase01: number): CycleStageId {
  const p = ((phase01 % 1) + 1) % 1;
  for (const st of CYCLE_STAGES) {
    if (p >= st.phaseRange[0] && p < st.phaseRange[1]) return st.id;
  }
  return 'infiltrasi';
}

export interface CycleRates {
  evapRate: number; // 0..1
  transpRate: number; // 0..1
  cloudSaturation: number; // 0..1
  rainRate: number; // 0..1
  infiltrationRate: number; // 0..1
  runoffRate: number; // 0..1
  aquiferTargetPct: number; // 25..92
}

export function computeCycleRates(sunPct: number, windPct: number): CycleRates {
  const sun = Math.max(0, Math.min(100, sunPct)) / 100;
  const wind = Math.max(0, Math.min(100, windPct)) / 100;
  const evapRate = 0.15 + sun * 0.85;
  const transpRate = 0.2 + sun * 0.65;
  const cloudSaturation = Math.min(1, 0.25 + evapRate * 0.5 + wind * 0.3);
  const rainRate = Math.max(0, (cloudSaturation - 0.3) / 0.7) * (0.45 + wind * 0.55);
  const infiltrationRate = rainRate * 0.62;
  const runoffRate = rainRate * 0.38;
  const aquiferTargetPct = Math.round(35 + infiltrationRate * 55);
  return { evapRate, transpRate, cloudSaturation, rainRate, infiltrationRate, runoffRate, aquiferTargetPct };
}

function lerp3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const DROPLET_WAYPOINTS: { p: number; pos: [number, number, number] }[] = [
  { p: 0.0, pos: [-3.6, 1.55, 0.4] },
  { p: 0.12, pos: [-3.3, 3.05, 0.2] },
  { p: 0.22, pos: [-2.4, 4.3, 0.0] },
  { p: 0.3, pos: [-0.8, 3.9, 0.45] },
  { p: 0.38, pos: [-0.4, 4.75, 0.1] },
  { p: 0.48, pos: [1.1, 4.95, 0.0] },
  { p: 0.58, pos: [2.7, 4.85, 0.1] },
  { p: 0.68, pos: [2.85, 3.55, 0.2] },
  { p: 0.76, pos: [2.65, 2.55, 0.35] },
  { p: 0.84, pos: [1.65, 1.35, 1.2] },
  { p: 0.92, pos: [-0.7, 1.05, 1.45] },
  { p: 1.0, pos: [-3.6, 1.55, 0.4] },
];

export function dropletPosition(phase01: number): [number, number, number] {
  const p = ((phase01 % 1) + 1) % 1;
  for (let i = 0; i < DROPLET_WAYPOINTS.length - 1; i++) {
    const a = DROPLET_WAYPOINTS[i];
    const b = DROPLET_WAYPOINTS[i + 1];
    if (p >= a.p && p <= b.p) {
      const span = Math.max(1e-5, b.p - a.p);
      const u = (p - a.p) / span;
      const smooth = u * u * (3 - 2 * u);
      return lerp3(a.pos, b.pos, smooth);
    }
  }
  return DROPLET_WAYPOINTS[0].pos;
}

/* ============================ MODUL 2: HUMAN IMPACT ============================ */

export type ForestCover = 'lebat' | 'gundul';
export type SurfaceType = 'berpori' | 'beton_penuh';
export type RiverCleanliness = 'bersih' | 'penuh_sampah';
export type GroundwaterExtraction = 'wajar' | 'berlebih';

export interface ImpactEnvState {
  forestCover: ForestCover;
  surfaceType: SurfaceType;
  riverCleanliness: RiverCleanliness;
  groundwaterExtraction: GroundwaterExtraction;
  stormActive: boolean;
}

export interface ImpactMetrics {
  infiltrationRatePct: number; // 10..78
  surfaceRunoffPct: number; // 22..90
  aquiferLevelPct: number; // 18..90
  floodDepth: number; // 0..1
  waterClarity: number; // 0..1 (1 = clear blue, 0 = murky brown)
  balanceTone: 'good' | 'warn' | 'bad';
  balanceTitle: string;
  explanation: string;
}

export function computeHumanImpact(env: ImpactEnvState): ImpactMetrics {
  let infiltration = 72;
  if (env.forestCover === 'gundul') infiltration -= 26;
  if (env.surfaceType === 'beton_penuh') infiltration -= 34;

  const infiltrationRatePct = Math.max(10, Math.min(80, Math.round(infiltration)));
  const surfaceRunoffPct = 100 - infiltrationRatePct;

  let aquifer = 38 + infiltrationRatePct * 0.65;
  if (env.groundwaterExtraction === 'berlebih') aquifer -= 28;
  if (env.stormActive && infiltrationRatePct >= 45) aquifer += 6;
  const aquiferLevelPct = Math.max(18, Math.min(92, Math.round(aquifer)));

  let floodRaw = (surfaceRunoffPct - 30) / 60;
  if (env.riverCleanliness === 'penuh_sampah') floodRaw += 0.32;
  const floodDepth = env.stormActive ? Math.max(0, Math.min(1, floodRaw)) : Math.max(0, Math.min(0.45, floodRaw * 0.35));

  const waterClarity = env.riverCleanliness === 'bersih' ? 0.95 : 0.2;

  const badCount =
    (env.forestCover === 'gundul' ? 1 : 0) +
    (env.surfaceType === 'beton_penuh' ? 1 : 0) +
    (env.riverCleanliness === 'penuh_sampah' ? 1 : 0) +
    (env.groundwaterExtraction === 'berlebih' ? 1 : 0);

  let balanceTone: 'good' | 'warn' | 'bad' = 'good';
  let balanceTitle = 'Siklus Air Seimbang';
  let explanation = 'Akar pohon dan tanah berpori menyerap hujan dengan baik ke akuifer sehingga sungai jernih dan bebas banjir.';

  if (badCount >= 3) {
    balanceTone = 'bad';
    balanceTitle = 'Keseimbangan Air Terganggu Berat';
    explanation = 'Air hujan tidak bisa meresap sehingga memicu banjir di permukaan, sementara air tanah terus menyusut.';
  } else if (badCount >= 1) {
    balanceTone = 'warn';
    balanceTitle = 'Keseimbangan Air Mulai Menurun';
    if (env.surfaceType === 'beton_penuh') {
      explanation = 'Permukaan aspal dan beton menutup pori tanah, sehingga sebagian besar air hujan menjadi aliran permukaan.';
    } else if (env.forestCover === 'gundul') {
      explanation = 'Tanpa akar pohon di lereng, air hujan mengalir deras ke bawah tanpa sempat meresap ke dalam tanah.';
    } else if (env.riverCleanliness === 'penuh_sampah') {
      explanation = 'Sampah dan limbah menyumbat aliran sungai, mengeruhkan air, dan mempercepat luapan saat hujan deras.';
    } else {
      explanation = 'Penyedotan pompa berlebihan membuat muka air tanah turun lebih cepat daripada kecepatan peresapan hujan.';
    }
  }

  return {
    infiltrationRatePct,
    surfaceRunoffPct,
    aquiferLevelPct,
    floodDepth,
    waterClarity,
    balanceTone,
    balanceTitle,
    explanation,
  };
}

export interface ClarificationCard {
  id: string;
  title: string;
  kind: 'membantu' | 'merusak';
  stageAffected: string;
  explanation: string;
  previewEnv: ImpactEnvState;
}

export const CLARIFICATION_CARDS: ClarificationCard[] = [
  {
    id: 'reboisasi',
    title: 'Menanam pohon (reboisasi) di lereng',
    kind: 'membantu',
    stageAffected: 'Transpirasi & Infiltrasi',
    explanation: 'Akar pohon menggemburkan tanah agar hujan mudah meresap, sedangkan daunnya menambah uap air alami.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'berpori', riverCleanliness: 'bersih', groundwaterExtraction: 'wajar', stormActive: true },
  },
  {
    id: 'biopori',
    title: 'Membuat lubang resapan biopori',
    kind: 'membantu',
    stageAffected: 'Infiltrasi Air Tanah',
    explanation: 'Lubang biopori membantu air hujan cepat masuk ke pori tanah dan mengurangi genangan di halaman.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'berpori', riverCleanliness: 'bersih', groundwaterExtraction: 'wajar', stormActive: true },
  },
  {
    id: 'sumur_resapan',
    title: 'Membuat sumur resapan di halaman',
    kind: 'membantu',
    stageAffected: 'Cadangan Akuifer',
    explanation: 'Air hujan dari atap rumah dialirkan ke sumur resapan sehingga mengisi ulang cadangan air tanah.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'berpori', riverCleanliness: 'bersih', groundwaterExtraction: 'wajar', stormActive: true },
  },
  {
    id: 'panen_hujan',
    title: 'Menampung air hujan untuk menyiram',
    kind: 'membantu',
    stageAffected: 'Penghematan Air Tanah',
    explanation: 'Mengurangi penyedotan air sumur sehingga cadangan akuifer tetap terjaga hingga musim kemarau.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'berpori', riverCleanliness: 'bersih', groundwaterExtraction: 'wajar', stormActive: false },
  },
  {
    id: 'bersih_sungai',
    title: 'Membersihkan sampah dari selokan & sungai',
    kind: 'membantu',
    stageAffected: 'Aliran Permukaan (Runoff)',
    explanation: 'Sungai yang bersih mengalir lancar menuju laut tanpa menyumbat atau mencemari air bersih.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'berpori', riverCleanliness: 'bersih', groundwaterExtraction: 'wajar', stormActive: true },
  },
  {
    id: 'sampah_selokan',
    title: 'Membuang sampah ke selokan & sungai',
    kind: 'merusak',
    stageAffected: 'Aliran Permukaan & Kualitas Air',
    explanation: 'Sampah menyumbat saluran air sehingga hujan deras cepat meluap menjadi banjir dan air menjadi kotor.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'berpori', riverCleanliness: 'penuh_sampah', groundwaterExtraction: 'wajar', stormActive: true },
  },
  {
    id: 'beton_halaman',
    title: 'Membeton seluruh halaman tanpa resapan',
    kind: 'merusak',
    stageAffected: 'Infiltrasi Terhambat',
    explanation: 'Beton menutup pori tanah sehingga air hujan langsung mengalir di permukaan dan cadangan air tanah menyusut.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'beton_penuh', riverCleanliness: 'bersih', groundwaterExtraction: 'wajar', stormActive: true },
  },
  {
    id: 'bakar_hutan',
    title: 'Membakar atau menebang hutan secara liar',
    kind: 'merusak',
    stageAffected: 'Transpirasi & Infiltrasi',
    explanation: 'Lahan gundul kehilangan akar penahan air sehingga rawan banjir saat hujan dan kering saat kemarau.',
    previewEnv: { forestCover: 'gundul', surfaceType: 'berpori', riverCleanliness: 'bersih', groundwaterExtraction: 'wajar', stormActive: true },
  },
  {
    id: 'keran_bocor',
    title: 'Membiarkan keran bocor & pompa boros',
    kind: 'merusak',
    stageAffected: 'Cadangan Air Tanah',
    explanation: 'Penyedotan air tanah berlebih menguras akuifer lebih cepat daripada pengisian alami oleh air hujan.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'berpori', riverCleanliness: 'bersih', groundwaterExtraction: 'berlebih', stormActive: false },
  },
  {
    id: 'limbah_deterjen',
    title: 'Membuang limbah deterjen ke parit',
    kind: 'merusak',
    stageAffected: 'Kualitas Air Sungai & Tanah',
    explanation: 'Limbah cair mencemari air sungai dan meresap ke tanah, membuat air tidak layak dipakai makhluk hidup.',
    previewEnv: { forestCover: 'lebat', surfaceType: 'berpori', riverCleanliness: 'penuh_sampah', groundwaterExtraction: 'wajar', stormActive: false },
  },
];

/* ============================ MODUL 3: SCARCITY & DROUGHT ============================ */

export interface WaterPortionStep {
  step: number;
  title: string;
  saltMl: number;
  iceMl: number;
  deepGroundMl: number;
  usableMl: number;
  caption: string;
}

export const WATER_PORTION_STEPS: WaterPortionStep[] = [
  {
    step: 0,
    title: 'Seluruh Air di Bumi (1.000 mL)',
    saltMl: 1000,
    iceMl: 0,
    deepGroundMl: 0,
    usableMl: 0,
    caption: 'Bayangkan seluruh air di Bumi dimasukkan ke dalam tabung ukur 1.000 mL (1 liter).',
  },
  {
    step: 1,
    title: '97% Air Asin vs 3% Air Tawar',
    saltMl: 970,
    iceMl: 30,
    deepGroundMl: 0,
    usableMl: 0,
    caption: 'Sebanyak 970 mL (97%) adalah air laut yang asin. Hanya 30 mL (3%) yang berupa air tawar!',
  },
  {
    step: 2,
    title: 'Sebagian Besar Air Tawar Membeku',
    saltMl: 970,
    iceMl: 20.6,
    deepGroundMl: 8.6,
    usableMl: 0.8,
    caption: 'Dari 30 mL air tawar, sekitar 20,6 mL membeku di es kutub/gletser dan 8,6 mL berada jauh di bawah batuan dalam.',
  },
  {
    step: 3,
    title: 'Kurang dari 1% Siap Dipakai (< 1 mL!)',
    saltMl: 970,
    iceMl: 20.6,
    deepGroundMl: 8.6,
    usableMl: 0.8,
    caption: 'Hanya 0,8 mL (kurang dari 1%, kira-kira 16 tetes!) berupa air tawar cair di sungai, danau, dan sumur dangkal yang bisa langsung dipakai.',
  },
];

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export type ConsumptionMode = 'hemat' | 'boros';

export interface DroughtMonthData {
  monthIndex: number; // 0..11
  monthName: string;
  season: 'Musim Hujan' | 'Peralihan' | 'Kemarau Panjang';
  rainfallMm: number;
  wellWaterPct: number; // 0..100
  riverLevelPct: number; // 0..100
  tankLevelPct: number; // 0..100
  cropHealth: number; // 0..1
  narrative: string;
}

const MONTHLY_RAIN_MM = [280, 260, 210, 120, 65, 22, 10, 5, 8, 18, 130, 240];

export function computeDroughtTimeline(mode: ConsumptionMode): DroughtMonthData[] {
  const result: DroughtMonthData[] = [];
  let well = 88;
  let tank = 92;

  for (let i = 0; i < 12; i++) {
    const rain = MONTHLY_RAIN_MM[i];
    const season: DroughtMonthData['season'] = rain >= 180 ? 'Musim Hujan' : rain >= 60 ? 'Peralihan' : 'Kemarau Panjang';
    const recharge = rain * 0.085;
    const draw = mode === 'boros' ? 16.5 : 6.2;

    if (i > 0) {
      well = Math.max(4, Math.min(95, well + recharge - draw));
      const tankDraw = mode === 'boros' ? 19 : 7;
      const tankRefill = rain >= 100 ? 22 : well > 25 ? (mode === 'boros' ? 10 : 7) : 2;
      tank = Math.max(5, Math.min(98, tank + tankRefill - tankDraw));
    }

    const river = Math.max(8, Math.min(95, Math.round(rain * 0.25 + well * 0.45)));
    const cropHealth = Math.max(0.12, Math.min(1, well / 72));

    let narrative = '';
    if (season === 'Musim Hujan') {
      narrative = 'Hujan rutin mengisi ulang sumur warga, sungai, dan tandon air desa.';
    } else if (mode === 'boros' && well < 25) {
      narrative = 'Air sumur hampir kering karena pemakaian boros! Tanaman mulai layu sebelum hujan kembali.';
    } else if (mode === 'boros') {
      narrative = 'Hujan mulai jarang, sementara pemakaian air yang boros menguras sumur dengan cepat.';
    } else if (season === 'Kemarau Panjang') {
      narrative = 'Meski kemarau panjang, pola hemat menjaga cadangan sumur dan tandon tetap cukup.';
    } else {
      narrative = 'Memasuki musim peralihan; warga menampung hujan dan memakai air secukupnya.';
    }

    result.push({
      monthIndex: i,
      monthName: MONTH_NAMES_ID[i],
      season,
      rainfallMm: rain,
      wellWaterPct: Math.round(well),
      riverLevelPct: river,
      tankLevelPct: Math.round(tank),
      cropHealth: Number(cropHealth.toFixed(2)),
      narrative,
    });
  }

  return result;
}

/* ============================ MODUL 4: CONSERVATION STUDIO ============================ */

export type ConservationLocation = 'rumah' | 'sekolah';
export type ActionSchedule = 'Setiap Hari' | 'Setiap Hari Sekolah' | 'Mingguan';

export interface ConservationHotspot {
  id: string;
  site: ConservationLocation;
  room: string;
  wastefulTitle: string;
  actionTitle: string;
  tip: string;
  savingLitersPerDay: number;
  defaultSchedule: ActionSchedule;
  pos3D: [number, number, number];
}

export const CONSERVATION_HOTSPOTS: ConservationHotspot[] = [
  // RUMAH 3D
  {
    id: 'home_teeth_tap',
    site: 'rumah',
    room: 'Kamar Mandi',
    wastefulTitle: 'Keran wastafel terbuka saat sikat gigi',
    actionTitle: 'Menutup keran saat menggosok gigi & menyabuni tangan',
    tip: 'Keran yang menyala 2 menit membuang sekitar 12 liter air bersih.',
    savingLitersPerDay: 12,
    defaultSchedule: 'Setiap Hari',
    pos3D: [-2.4, 1.35, -0.7],
  },
  {
    id: 'home_shower',
    site: 'rumah',
    room: 'Kamar Mandi',
    wastefulTitle: 'Mandi berlama-lama & keran menetes',
    actionTitle: 'Mandi pancuran singkat / pakai gayung secukupnya & perbaiki keran',
    tip: 'Mengurangi waktu mandi 3 menit menghemat hingga 20 liter air per hari.',
    savingLitersPerDay: 20,
    defaultSchedule: 'Setiap Hari',
    pos3D: [-1.15, 1.65, -1.35],
  },
  {
    id: 'home_veggie_basin',
    site: 'rumah',
    room: 'Dapur & Cuci',
    wastefulTitle: 'Mencuci sayur di bawah keran mengalir deras',
    actionTitle: 'Mencuci sayur & buah di baskom, pakai air cucian beras untuk tanaman',
    tip: 'Mencuci dalam wadah menghemat 10 liter dan air bilasannya menyuburkan tanaman.',
    savingLitersPerDay: 10,
    defaultSchedule: 'Setiap Hari',
    pos3D: [1.35, 1.25, -1.1],
  },
  {
    id: 'home_laundry',
    site: 'rumah',
    room: 'Dapur & Cuci',
    wastefulTitle: 'Mencuci sedikit pakaian berkali-kali',
    actionTitle: 'Mencuci pakaian sekaligus saat cucian sudah penuh',
    tip: 'Mengurangi siklus mesin cuci menghemat rata-rata 15 liter per hari.',
    savingLitersPerDay: 15,
    defaultSchedule: 'Mingguan',
    pos3D: [2.45, 1.05, -0.9],
  },
  {
    id: 'home_rain_barrel',
    site: 'rumah',
    room: 'Halaman',
    wastefulTitle: 'Air hujan terbuang & menyiram siang terik',
    actionTitle: 'Menyiram tanaman pagi/sore & pasang tong penampung air hujan',
    tip: 'Menyiram pagi/sore mengurangi penguapan dan tong hujan menyediakan air gratis.',
    savingLitersPerDay: 14,
    defaultSchedule: 'Setiap Hari',
    pos3D: [1.85, 0.95, 1.75],
  },
  {
    id: 'home_biopore',
    site: 'rumah',
    room: 'Halaman',
    wastefulTitle: 'Halaman tanpa lubang resapan',
    actionTitle: 'Membuat lubang resapan biopori di halaman rumah',
    tip: 'Biopori meresapkan air hujan langsung ke akuifer halaman.',
    savingLitersPerDay: 8,
    defaultSchedule: 'Mingguan',
    pos3D: [-1.75, 0.35, 1.85],
  },

  // SEKOLAH 3D
  {
    id: 'school_wudu_tap',
    site: 'sekolah',
    room: 'Tempat Wudu',
    wastefulTitle: 'Keran tempat wudu dibuka terlalu deras',
    actionTitle: 'Membuka keran aliran sedang & menutup rapat setelah wudu',
    tip: 'Aliran sedang sudah cukup bersih dan menghemat 10 liter per siswa setiap hari.',
    savingLitersPerDay: 10,
    defaultSchedule: 'Setiap Hari Sekolah',
    pos3D: [-2.2, 1.2, -0.8],
  },
  {
    id: 'school_sink_leak',
    site: 'sekolah',
    room: 'Wastafel Kelas',
    wastefulTitle: 'Keran wastafel sekolah bocor menetes',
    actionTitle: 'Melapor ke guru/petugas bila ada keran rusak atau bocor',
    tip: 'Satu keran bocor di sekolah bisa membuang lebih dari 16 liter air sehari.',
    savingLitersPerDay: 16,
    defaultSchedule: 'Setiap Hari Sekolah',
    pos3D: [-0.65, 1.25, -1.2],
  },
  {
    id: 'school_toilet',
    site: 'sekolah',
    room: 'Toilet Sekolah',
    wastefulTitle: 'Menyiram berlebihan & membuang tisu ke kloset',
    actionTitle: 'Menyiram toilet secukupnya & buang sampah di tempatnya',
    tip: 'Mencegah penyumbatan dan menghemat 9 liter air bersih per hari.',
    savingLitersPerDay: 9,
    defaultSchedule: 'Setiap Hari Sekolah',
    pos3D: [1.55, 1.15, -1.0],
  },
  {
    id: 'school_garden_can',
    site: 'sekolah',
    room: 'Taman Sekolah',
    wastefulTitle: 'Menyiram taman dengan selang menyala terus',
    actionTitle: 'Menyiram tanaman taman sekolah memakai gembor terukur',
    tip: 'Gembor mengarahkan air langsung ke akar tanaman, hemat 12 liter per hari.',
    savingLitersPerDay: 12,
    defaultSchedule: 'Setiap Hari Sekolah',
    pos3D: [1.7, 0.65, 1.65],
  },
  {
    id: 'school_shade_tree',
    site: 'sekolah',
    room: 'Taman Sekolah',
    wastefulTitle: 'Halaman sekolah gersang & cepat menguap',
    actionTitle: 'Menanam pohon peneduh & menjaga area resapan sekolah',
    tip: 'Pohon peneduh menjaga kelembapan tanah halaman dan meresapkan air hujan.',
    savingLitersPerDay: 8,
    defaultSchedule: 'Mingguan',
    pos3D: [-1.7, 1.1, 1.75],
  },
];

export const LITERS_PER_GALLON = 19;

export interface ConservationSummary {
  dailyLiters: number;
  weeklyGallons: number;
  monthlyGallons: number;
  homeFixedCount: number;
  schoolFixedCount: number;
  selectedActions: {
    id: string;
    site: ConservationLocation;
    room: string;
    action: string;
    schedule: ActionSchedule;
    savingLitersPerDay: number;
  }[];
}

export function computeConservationSummary(
  fixedIds: string[],
  schedules: Record<string, ActionSchedule>
): ConservationSummary {
  const fixedSet = new Set(fixedIds);
  const selected = CONSERVATION_HOTSPOTS.filter((h) => fixedSet.has(h.id));
  const dailyLiters = selected.reduce((sum, h) => sum + h.savingLitersPerDay, 0);
  const homeFixedCount = selected.filter((h) => h.site === 'rumah').length;
  const schoolFixedCount = selected.filter((h) => h.site === 'sekolah').length;

  return {
    dailyLiters,
    weeklyGallons: Number(((dailyLiters * 7) / LITERS_PER_GALLON).toFixed(1)),
    monthlyGallons: Number(((dailyLiters * 30) / LITERS_PER_GALLON).toFixed(1)),
    homeFixedCount,
    schoolFixedCount,
    selectedActions: selected.map((h) => ({
      id: h.id,
      site: h.site,
      room: h.room,
      action: h.actionTitle,
      schedule: schedules[h.id] ?? h.defaultSchedule,
      savingLitersPerDay: h.savingLitersPerDay,
    })),
  };
}
