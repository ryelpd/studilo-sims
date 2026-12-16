export type ModuleId = "nutrisi" | "anatomi" | "simulasi" | "klinik";

export type NutrientGroupId =
  | "karbohidrat"
  | "protein"
  | "lemak"
  | "vitamin"
  | "mineral"
  | "air";

export type ReagentId = "lugol" | "benedict" | "biuret" | "kertas_buram";

export type PlateSection = "pokok" | "lauk" | "sayur" | "buah" | "minuman";

export interface NutrientGroupInfo {
  id: NutrientGroupId;
  name: string;
  shortRole: string;
  biologicalFunction: string;
  keyExamples: string[];
  colorHex: string;
  surfaceClass: string;
  textClass: string;
}

export interface FoodItem {
  id: string;
  name: string;
  plateSection: PlateSection;
  primaryNutrient: NutrientGroupId;
  secondaryNutrients: NutrientGroupId[];
  servingNote: string;
  accentHex: string;
  description: string;
  reagentReactions: {
    lugol: boolean; // Amilum
    benedict: boolean; // Glukosa / gula pereduksi
    biuret: boolean; // Protein
    kertas_buram: boolean; // Lemak
  };
}

export interface ReagentInfo {
  id: ReagentId;
  name: string;
  targetNutrient: string;
  requiresHeating: boolean;
  initialColorHex: string;
  initialColorLabel: string;
  positiveColorHex: string;
  positiveColorLabel: string;
  negativeColorHex: string;
  negativeColorLabel: string;
  procedureTip: string;
}

export type OrganCategory = "saluran_pencernaan" | "kelenjar_pencernaan";

export type MicroViewType = "peristalsis" | "stomach_wall" | "villi" | null;

export interface OrganInfo {
  id: string;
  name: string;
  latinName: string;
  category: OrganCategory;
  order?: number;
  xPercent: number; // Position on 3:4 anatomical base illustration
  yPercent: number;
  summary: string;
  structureDetails: string[];
  secretionsOrRole: string;
  microView: MicroViewType;
  microTitle?: string;
}

export interface ChemicalEnzymeStep {
  name: string;
  substrate: string;
  product: string;
  glandSource: string;
}

export interface DigestiveStage {
  id: string;
  organ: string;
  category: OrganCategory;
  accessoryGland: string;
  optimalPh: number;
  phLabel: string;
  durationLabel: string;
  mechanicalTitle: string;
  mechanicalProcess: string;
  chemicalTitle: string;
  chemicalSummary: string;
  acidNote?: string;
  bileNote?: string;
  enzymes: ChemicalEnzymeStep[];
  substanceTransform: string;
}

export interface MealSample {
  id: string;
  name: string;
  subtitle: string;
  nutrients: {
    amilum: number; // 0..100
    protein: number;
    lemak: number;
    kaseinSusu: number;
    seratAir: number;
  };
  items: string[];
}

export interface DisorderInfo {
  id: string;
  name: string;
  affectedOrganId: string;
  affectedOrganLabel: string;
  severityLabel: string;
  causes: string[];
  symptoms: string[];
  physiologicalImpact: string;
  preventionTips: string[];
  organAccentHex: string;
  visualFocus:
    | "gastritis"
    | "diare"
    | "konstipasi"
    | "apendisitis"
    | "karies"
    | "hepatitis"
    | "malnutrisi";
}

export interface ReflectionPrompt {
  id: string;
  question: string;
  conceptTags: string[];
  placeholder: string;
}

export const GENERATED_ASSETS = {
  anatomyBase: `${import.meta.env.BASE_URL}src/assets/images/anatomy_digestive_base_1796974575781.jpg`,
  microVilli: `${import.meta.env.BASE_URL}src/assets/images/micro_villi_cross_section_1796974569713.jpg`,
  microStomach: `${import.meta.env.BASE_URL}src/assets/images/micro_stomach_wall_1796974571652.jpg`,
  clinicGastritis: `${import.meta.env.BASE_URL}src/assets/images/clinic_gastritis_ulcer_1796974569081.jpg`,
  plateHero: `${import.meta.env.BASE_URL}src/assets/images/plate_isi_piringku_hero_1796974572782.jpg`,
} as const;

export const NUTRIENT_GROUPS: Record<NutrientGroupId, NutrientGroupInfo> = {
  karbohidrat: {
    id: "karbohidrat",
    name: "Karbohidrat",
    shortRole: "Sumber energi utama",
    biologicalFunction:
      "Menyediakan energi utama bagi aktivitas sel, otak, dan otot. Dipecah secara bertahap menjadi glukosa agar mudah diserap darah.",
    keyExamples: ["Nasi putih", "Roti gandum", "Kentang", "Pisang"],
    colorHex: "#D97706",
    surfaceClass: "bg-amber-50/80 border-amber-200",
    textClass: "text-amber-800",
  },
  protein: {
    id: "protein",
    name: "Protein",
    shortRole: "Pembangun & perbaikan sel",
    biologicalFunction:
      "Zat pembangun untuk pertumbuhan jaringan, mengganti sel rusak, serta membentuk enzim pencernaan, hormon, dan antibodi.",
    keyExamples: ["Telur", "Ikan kembung", "Tempe", "Tahu"],
    colorHex: "#0F766E",
    surfaceClass: "bg-teal-50/80 border-teal-200",
    textClass: "text-teal-800",
  },
  lemak: {
    id: "lemak",
    name: "Lemak",
    shortRole: "Cadangan energi & pelarut vitamin A/D/E/K",
    biologicalFunction:
      "Menyimpan energi jangka panjang (9 kkal/gram), melindungi organ dalam, menjaga suhu tubuh, dan melarutkan vitamin A, D, E, K.",
    keyExamples: ["Alpukat", "Minyak zaitun", "Kacang-kacangan", "Ikan berlemak"],
    colorHex: "#CA8A04",
    surfaceClass: "bg-yellow-50/80 border-yellow-200",
    textClass: "text-yellow-800",
  },
  vitamin: {
    id: "vitamin",
    name: "Vitamin",
    shortRole: "Pengatur metabolisme & imunitas",
    biologicalFunction:
      "Berperan sebagai koenzim pengatur reaksi metabolisme tubuh, menjaga kesehatan kulit dan mukosa, serta meningkatkan daya tahan tubuh.",
    keyExamples: ["Jeruk manis", "Bayam hijau", "Wortel", "Pisang"],
    colorHex: "#059669",
    surfaceClass: "bg-emerald-50/80 border-emerald-200",
    textClass: "text-emerald-800",
  },
  mineral: {
    id: "mineral",
    name: "Mineral",
    shortRole: "Penguat tulang & keseimbangan cairan",
    biologicalFunction:
      "Membantu pembentukan tulang dan gigi (kalsium), transportasi oksigen darah (zat besi), serta menjaga keseimbangan cairan sel.",
    keyExamples: ["Susu segar", "Bayam", "Ikan", "Tahu"],
    colorHex: "#4F46E5",
    surfaceClass: "bg-indigo-50/80 border-indigo-200",
    textClass: "text-indigo-800",
  },
  air: {
    id: "air",
    name: "Air",
    shortRole: "Pelarut zat gizi & pengatur suhu tubuh",
    biologicalFunction:
      "Menjadi media reaksi kimia enzimatis, melarutkan sari makanan dan mineral, melancarkan gerak usus besar, serta menjaga suhu tubuh.",
    keyExamples: ["Air putih", "Buah berair", "Sayur kuah", "Susu"],
    colorHex: "#0284C7",
    surfaceClass: "bg-sky-50/80 border-sky-200",
    textClass: "text-sky-800",
  },
};

export const FOOD_ITEMS: FoodItem[] = [
  {
    id: "nasi",
    name: "Nasi Putih",
    plateSection: "pokok",
    primaryNutrient: "karbohidrat",
    secondaryNutrients: ["mineral"],
    servingNote: "1 centong (±150 g)",
    accentHex: "#F59E0B",
    description:
      "Kaya amilum (pati) sebagai bahan bakar utama sel tubuh sepanjang hari.",
    reagentReactions: {
      lugol: true,
      benedict: false,
      biuret: false,
      kertas_buram: false,
    },
  },
  {
    id: "roti",
    name: "Roti Gandum",
    plateSection: "pokok",
    primaryNutrient: "karbohidrat",
    secondaryNutrients: ["vitamin", "mineral"],
    servingNote: "2 lembar (±70 g)",
    accentHex: "#D97706",
    description:
      "Mengandung karbohidrat kompleks dan serat pangan yang membantu gerak usus.",
    reagentReactions: {
      lugol: true,
      benedict: true,
      biuret: false,
      kertas_buram: false,
    },
  },
  {
    id: "telur",
    name: "Telur Rebus",
    plateSection: "lauk",
    primaryNutrient: "protein",
    secondaryNutrients: ["lemak", "vitamin"],
    servingNote: "1 butir (±55 g)",
    accentHex: "#0D9488",
    description:
      "Putih telur tinggi protein hewani lengkap; kuning telur menyimpan lemak sehat dan vitamin A/D.",
    reagentReactions: {
      lugol: false,
      benedict: false,
      biuret: true,
      kertas_buram: true,
    },
  },
  {
    id: "ikan",
    name: "Ikan Kembung",
    plateSection: "lauk",
    primaryNutrient: "protein",
    secondaryNutrients: ["lemak", "mineral"],
    servingNote: "1 potong sedang (±80 g)",
    accentHex: "#0284C7",
    description:
      "Sumber protein tinggi, omega-3 (lemak tak jenuh), serta mineral fosfor dan yodium.",
    reagentReactions: {
      lugol: false,
      benedict: false,
      biuret: true,
      kertas_buram: true,
    },
  },
  {
    id: "tempe",
    name: "Tempe Kedelai",
    plateSection: "lauk",
    primaryNutrient: "protein",
    secondaryNutrients: ["mineral", "vitamin"],
    servingNote: "2 potong (±60 g)",
    accentHex: "#B45309",
    description:
      "Protein nabati hasil fermentasi kedelai yang mudah dicerna dan ramah bagi mikrobiota usus.",
    reagentReactions: {
      lugol: false,
      benedict: false,
      biuret: true,
      kertas_buram: true,
    },
  },
  {
    id: "tahu",
    name: "Tahu Putih",
    plateSection: "lauk",
    primaryNutrient: "protein",
    secondaryNutrients: ["mineral", "air"],
    servingNote: "2 kotak sedang (±80 g)",
    accentHex: "#64748B",
    description:
      "Kaya protein nabati dan kalsium yang mendukung kekuatan tulang serta perbaikan jaringan.",
    reagentReactions: {
      lugol: false,
      benedict: false,
      biuret: true,
      kertas_buram: false,
    },
  },
  {
    id: "alpukat",
    name: "Alpukat",
    plateSection: "buah",
    primaryNutrient: "lemak",
    secondaryNutrients: ["vitamin", "mineral"],
    servingNote: "1/2 buah (±75 g)",
    accentHex: "#16A34A",
    description:
      "Kaya asam lemak tak jenuh tunggal yang membantu melarutkan vitamin A, D, E, dan K.",
    reagentReactions: {
      lugol: false,
      benedict: false,
      biuret: false,
      kertas_buram: true,
    },
  },
  {
    id: "minyak",
    name: "Mentega / Minyak",
    plateSection: "lauk",
    primaryNutrient: "lemak",
    secondaryNutrients: ["vitamin"],
    servingNote: "1 sdm (±15 g)",
    accentHex: "#EAB308",
    description:
      "Sumber lemak pekat sebagai cadangan energi. Diperlukan secukupnya agar tidak memicu penumpukan lemak.",
    reagentReactions: {
      lugol: false,
      benedict: false,
      biuret: false,
      kertas_buram: true,
    },
  },
  {
    id: "bayam",
    name: "Bayam Hijau",
    plateSection: "sayur",
    primaryNutrient: "mineral",
    secondaryNutrients: ["vitamin", "air"],
    servingNote: "1 mangkuk (±100 g)",
    accentHex: "#059669",
    description:
      "Tinggi zat besi, folat, vitamin K, dan serat pangan untuk melancarkan kerja usus besar.",
    reagentReactions: {
      lugol: false,
      benedict: false,
      biuret: false,
      kertas_buram: false,
    },
  },
  {
    id: "wortel",
    name: "Wortel Kukus",
    plateSection: "sayur",
    primaryNutrient: "vitamin",
    secondaryNutrients: ["mineral", "air"],
    servingNote: "1 mangkuk kecil (±70 g)",
    accentHex: "#EA580C",
    description:
      "Kaya beta-karoten (provitamin A) dan serat alami untuk kesehatan mata dan mukosa pencernaan.",
    reagentReactions: {
      lugol: false,
      benedict: true,
      biuret: false,
      kertas_buram: false,
    },
  },
  {
    id: "jeruk",
    name: "Jeruk Manis",
    plateSection: "buah",
    primaryNutrient: "vitamin",
    secondaryNutrients: ["air", "karbohidrat"],
    servingNote: "1 buah sedang (±120 g)",
    accentHex: "#F97316",
    description:
      "Sumber vitamin C untuk imunitas serta gula alami (glukosa/fruktosa) yang cepat diserap.",
    reagentReactions: {
      lugol: false,
      benedict: true,
      biuret: false,
      kertas_buram: false,
    },
  },
  {
    id: "pisang",
    name: "Pisang Matang",
    plateSection: "buah",
    primaryNutrient: "karbohidrat",
    secondaryNutrients: ["vitamin", "mineral"],
    servingNote: "1 buah (±100 g)",
    accentHex: "#CA8A04",
    description:
      "Mengandung amilum dan glukosa alami, kalium tinggi, serta prebiotik untuk bakteri baik usus.",
    reagentReactions: {
      lugol: true,
      benedict: true,
      biuret: false,
      kertas_buram: false,
    },
  },
  {
    id: "susu",
    name: "Susu Segar",
    plateSection: "minuman",
    primaryNutrient: "mineral",
    secondaryNutrients: ["protein", "lemak", "air"],
    servingNote: "1 gelas (±200 ml)",
    accentHex: "#4F46E5",
    description:
      "Kaya kalsium, protein kasein (dicerna renin di lambung), lemak susu, dan laktosa.",
    reagentReactions: {
      lugol: false,
      benedict: true,
      biuret: true,
      kertas_buram: true,
    },
  },
  {
    id: "air",
    name: "Air Putih",
    plateSection: "minuman",
    primaryNutrient: "air",
    secondaryNutrients: ["mineral"],
    servingNote: "1 gelas (±250 ml)",
    accentHex: "#0284C7",
    description:
      "Pelarut utama zat gizi, menjaga kelembapan saluran cerna, dan mencegah konstipasi.",
    reagentReactions: {
      lugol: false,
      benedict: false,
      biuret: false,
      kertas_buram: false,
    },
  },
];

export const REAGENTS: Record<ReagentId, ReagentInfo> = {
  lugol: {
    id: "lugol",
    name: "Lugol / Iodin",
    targetNutrient: "Amilum (Karbohidrat)",
    requiresHeating: false,
    initialColorHex: "#B45309",
    initialColorLabel: "Cokelat kekuningan",
    positiveColorHex: "#1E1B4B",
    positiveColorLabel: "Biru kehitaman",
    negativeColorHex: "#D97706",
    negativeColorLabel: "Tetap kuning kecokelatan",
    procedureTip:
      "Teteskan 3 tetes larutan Lugol ke ekstrak sampel untuk menguji keberadaan amilum (pati).",
  },
  benedict: {
    id: "benedict",
    name: "Benedict + Pemanasan",
    targetNutrient: "Glukosa (Gula Pereduksi)",
    requiresHeating: true,
    initialColorHex: "#0EA5E9",
    initialColorLabel: "Biru terang",
    positiveColorHex: "#B91C1C",
    positiveColorLabel: "Endapan merah bata",
    negativeColorHex: "#38BDF8",
    negativeColorLabel: "Tetap biru bening",
    procedureTip:
      "Teteskan Benedict lalu nyalakan pemanas air agar reaksi gula pereduksi membentuk endapan merah bata.",
  },
  biuret: {
    id: "biuret",
    name: "Biuret",
    targetNutrient: "Protein",
    requiresHeating: false,
    initialColorHex: "#38BDF8",
    initialColorLabel: "Biru muda",
    positiveColorHex: "#6D28D9",
    positiveColorLabel: "Ungu / Violet",
    negativeColorHex: "#60A5FA",
    negativeColorLabel: "Tetap biru muda",
    procedureTip:
      "Teteskan Biuret (CuSO₄ + NaOH) ke ekstrak sampel; ikatan peptida protein menghasilkan warna ungu.",
  },
  kertas_buram: {
    id: "kertas_buram",
    name: "Kertas Buram",
    targetNutrient: "Lemak",
    requiresHeating: false,
    initialColorHex: "#E2D9C5",
    initialColorLabel: "Buram tidak tembus cahaya",
    positiveColorHex: "#FDE68A",
    positiveColorLabel: "Noda transparan permanen",
    negativeColorHex: "#E2D9C5",
    negativeColorLabel: "Kering & tetap buram",
    procedureTip:
      "Oleskan ekstrak makanan pada kertas buram dan amati di depan cahaya: lemak meninggalkan bekas transparan.",
  },
};

export const ORGANS_DATA: OrganInfo[] = [
  {
    id: "mulut",
    name: "Mulut",
    latinName: "Cavum Oris",
    category: "saluran_pencernaan",
    order: 1,
    xPercent: 43,
    yPercent: 14.5,
    summary:
      "Pintu masuk makanan tempat berlangsungnya pencernaan mekanis oleh gigi/lidah dan kimiawi awal oleh amilase ludah.",
    structureDetails: [
      "Gigi seri (memotong), gigi taring (merobek), dan gigi geraham (mengunyah/melumat).",
      "Lidah membantu mengecap rasa, mengaduk makanan dengan ludah, dan mendorong bolus ke faring.",
    ],
    secretionsOrRole: "Membentuk bolus lembap sebelum ditelan.",
    microView: null,
  },
  {
    id: "kelenjar_ludah",
    name: "Kelenjar Ludah",
    latinName: "Glandula Salivaria",
    category: "kelenjar_pencernaan",
    xPercent: 52,
    yPercent: 17.5,
    summary:
      "Tiga pasang kelenjar (parotis, submandibularis, sublingualis) yang menyekresikan air liur bermukus dan enzim amilase.",
    structureDetails: [
      "Kelenjar Parotis (di depan telinga) — penghasil ludah cair kaya enzim.",
      "Kelenjar Submandibularis & Sublingualis (di bawah rahang & lidah).",
    ],
    secretionsOrRole:
      "Menghasilkan enzim Amilase (Ptialin) untuk memecah amilum menjadi maltosa pada pH netral (~7,0).",
    microView: null,
  },
  {
    id: "faring",
    name: "Faring",
    latinName: "Pharynx",
    category: "saluran_pencernaan",
    order: 2,
    xPercent: 48.5,
    yPercent: 21.5,
    summary:
      "Persimpangan saluran pernapasan dan pencernaan yang dilengkapi katup epiglotis agar makanan tidak masuk ke trakea.",
    structureDetails: [
      "Katup epiglotis otomatis menutup saluran napas saat refleks menelan terjadi.",
      "Menyalurkan bolus dengan aman menuju kerongkongan.",
    ],
    secretionsOrRole: "Mengarahkan bolus dari mulut ke kerongkongan.",
    microView: null,
  },
  {
    id: "kerongkongan",
    name: "Kerongkongan",
    latinName: "Esofagus",
    category: "saluran_pencernaan",
    order: 3,
    xPercent: 50,
    yPercent: 34,
    summary:
      "Saluran berotot sepanjang ±25 cm yang mendorong bolus menuju lambung melalui gerak peristaltik berirama.",
    structureDetails: [
      "Dinding tersusun dari otot melingkar dan memanjang yang berkontraksi bergantian.",
      "Katup sfingter kardia mencegah asam lambung naik kembali ke kerongkongan.",
    ],
    secretionsOrRole: "Gerak peristaltik meremas dan mendorong bolus (pencernaan mekanis).",
    microView: "peristalsis",
    microTitle: "Penampang Gerak Peristaltik Kerongkongan",
  },
  {
    id: "hati_empedu",
    name: "Hati & Kantong Empedu",
    latinName: "Hepar & Vesica Fellea",
    category: "kelenjar_pencernaan",
    xPercent: 40,
    yPercent: 52,
    summary:
      "Kelenjar pencernaan terbesar yang memproduksi cairan empedu untuk mengemulsikan lemak serta menyaring racun.",
    structureDetails: [
      "Hati menghasilkan cairan empedu berwarna kuning kehijauan.",
      "Kantong empedu menyimpan & menyalurkan empedu ke usus dua belas jari (duodenum).",
    ],
    secretionsOrRole:
      "Cairan empedu (tanpa enzim) memecah gumpalan lemak menjadi butiran halus (emulsi) agar mudah dicerna lipase.",
    microView: null,
  },
  {
    id: "lambung",
    name: "Lambung",
    latinName: "Ventrikulus",
    category: "saluran_pencernaan",
    order: 4,
    xPercent: 58,
    yPercent: 53.5,
    summary:
      "Kantong berotot berbentuk huruf J yang mengaduk bolus menjadi bubur kimus serta mencerna protein dalam suasana asam.",
    structureDetails: [
      "Dinding berlipat (rugae) dilapisi mukus pelindung dari asam lambung.",
      "Tiga lapis otot polos mengaduk makanan secara intensif.",
    ],
    secretionsOrRole:
      "Menghasilkan HCl (pH ~2,0), Pepsin (protein → pepton), dan Renin (mengendapkan kasein susu).",
    microView: "stomach_wall",
    microTitle: "Penampang Dinding Lambung, Rugae & Kelenjar Getah Lambung",
  },
  {
    id: "pankreas",
    name: "Pankreas",
    latinName: "Pancreas",
    category: "kelenjar_pencernaan",
    xPercent: 54,
    yPercent: 60.5,
    summary:
      "Kelenjar di bawah lambung yang menyekresikan getah pankreas kaya natrium bikarbonat dan tiga enzim pencernaan utama.",
    structureDetails: [
      "Saluran pankreas bermuara langsung ke duodenum (usus 12 jari).",
      "Menetralkan kimus asam dari lambung menjadi pH sedikit basa (~7,8–8,0).",
    ],
    secretionsOrRole:
      "Menghasilkan Amilase pankreas, Tripsin (pepton → asam amino), dan Lipase (lemak → asam lemak + gliserol).",
    microView: null,
  },
  {
    id: "usus_halus",
    name: "Usus Halus",
    latinName: "Intestinum Tenue (Duodenum, Jejunum, Ileum)",
    category: "saluran_pencernaan",
    order: 5,
    xPercent: 51,
    yPercent: 73,
    summary:
      "Saluran terpanjang (±6 meter) tempat puncak pencernaan kimiawi dan penyerapan sari makanan melalui jutaan jonjot vili.",
    structureDetails: [
      "Duodenum (usus 12 jari): muara saluran empedu dan getah pankreas.",
      "Jejunum & Ileum: permukaan berlipat dengan Vili dan Mikrovili untuk memperluas area serap.",
    ],
    secretionsOrRole:
      "Menyerap glukosa & asam amino ke kapiler darah, serta asam lemak & gliserol ke pembuluh kil (lakteal).",
    microView: "villi",
    microTitle: "Penampang Mikro Vili (Jonjot Usus Halus) & Penyerapan Sari Makanan",
  },
  {
    id: "usus_besar",
    name: "Usus Besar",
    latinName: "Kolon (Asendens, Transversum, Desendens)",
    category: "saluran_pencernaan",
    order: 6,
    xPercent: 34,
    yPercent: 72,
    summary:
      "Menyerap kembali air dan garam mineral dari sisa pencernaan, serta tempat pembusukan sisa makanan oleh bakteri E. coli.",
    structureDetails: [
      "Menampung bakteri baik (seperti Escherichia coli) yang membantu sintesis vitamin K.",
      "Memiliki umbai cacing (apendiks) pada pangkal sekum di kanan bawah.",
    ],
    secretionsOrRole: "Mengatur kadar air feses dan memadatkan sisa makanan.",
    microView: null,
  },
  {
    id: "rektum_anus",
    name: "Rektum & Anus",
    latinName: "Rectum & Anus",
    category: "saluran_pencernaan",
    order: 7,
    xPercent: 50,
    yPercent: 89.5,
    summary:
      "Bagian akhir saluran pencernaan yang menyimpan feses sementara (rektum) sebelum dikeluarkan melalui otot sfingter anus.",
    structureDetails: [
      "Rektum memberi sinyal refleks defekasi saat feses terkumpul cukup penuh.",
      "Anus memiliki otot polos dan otot lurik pengatur pengeluaran sisa pencernaan.",
    ],
    secretionsOrRole: "Proses defekasi (pengeluaran zat sisa padat tubuh).",
    microView: null,
  },
];

export const DIGESTIVE_STAGES: DigestiveStage[] = [
  {
    id: "mulut",
    organ: "Mulut",
    category: "saluran_pencernaan",
    accessoryGland: "Kelenjar Ludah",
    optimalPh: 7.0,
    phLabel: "Netral (pH 7,0)",
    durationLabel: "30–60 detik",
    mechanicalTitle: "Pengunyahan Gigi & Pengadukan Lidah",
    mechanicalProcess:
      "Gigi seri, taring, dan geraham memotong serta melumat makanan menjadi potongan kecil; lidah mencampurnya dengan ludah membentuk bolus.",
    chemicalTitle: "Pemecahan Awal Amilum oleh Amilase",
    chemicalSummary:
      "Enzim amilase (ptialin) dalam air liur mulai memotong rantai panjang amilum menjadi gula sederhana maltosa.",
    enzymes: [
      {
        name: "Amilase (Ptialin)",
        substrate: "Amilum (Karbohidrat kompleks)",
        product: "Maltosa (Disakarida)",
        glandSource: "Kelenjar Ludah",
      },
    ],
    substanceTransform: "Makanan padat → Bolus lembap + sebagian amilum menjadi maltosa",
  },
  {
    id: "kerongkongan",
    organ: "Kerongkongan",
    category: "saluran_pencernaan",
    accessoryGland: "Kelenjar Mukus Dinding Esofagus",
    optimalPh: 7.0,
    phLabel: "Netral (pH 7,0)",
    durationLabel: "6–10 detik",
    mechanicalTitle: "Gerak Peristaltik Otot Esofagus",
    mechanicalProcess:
      "Kontraksi bergelombang otot polos dinding kerongkongan meremas dan mendorong bolus menuju lambung tanpa bergantung gravitasi.",
    chemicalTitle: "Tidak Ada Enzim Baru (Lanjutan Amilase)",
    chemicalSummary:
      "Kerongkongan tidak menghasilkan enzim pencernaan; mukus melicinkan jalur bolus sementara sisa amilase ludah masih bekerja singkat.",
    enzymes: [],
    substanceTransform: "Bolus terdorong turun secara mekanis menuju katup lambung",
  },
  {
    id: "lambung",
    organ: "Lambung",
    category: "saluran_pencernaan",
    accessoryGland: "Kelenjar Dinding Lambung",
    optimalPh: 2.0,
    phLabel: "Sangat Asam (pH 2,0)",
    durationLabel: "2–4 jam",
    mechanicalTitle: "Pengadukan & Peremasan Otot Lambung",
    mechanicalProcess:
      "Tiga lapisan otot polos dinding lambung meremas dan mengaduk bolus dengan getah lambung hingga menjadi bubur asam (kimus).",
    chemicalTitle: "Aktivasi HCl & Pemecahan Protein oleh Pepsin",
    chemicalSummary:
      "Asam klorida (HCl) membunuh kuman patogen dan mengaktifkan pepsinogen menjadi pepsin. Pepsin memotong protein menjadi pepton, sedangkan renin mengendapkan kasein susu.",
    acidNote: "HCl (Asam Klorida) — Membunuh kuman & mengaktifkan pepsinogen",
    enzymes: [
      {
        name: "Pepsin",
        substrate: "Protein",
        product: "Pepton (Polipeptida pendek)",
        glandSource: "Kelenjar Lambung",
      },
      {
        name: "Renin",
        substrate: "Kaseinogen susu",
        product: "Kasein (mengendap agar mudah dicerna)",
        glandSource: "Kelenjar Lambung",
      },
    ],
    substanceTransform: "Bolus → Bubur asam (Kimus); protein dipecah menjadi pepton",
  },
  {
    id: "usus_halus",
    organ: "Usus Halus",
    category: "saluran_pencernaan",
    accessoryGland: "Hati (Empedu), Pankreas & Kelenjar Usus",
    optimalPh: 7.8,
    phLabel: "Sedikit Basa (pH 7,8)",
    durationLabel: "4–6 jam",
    mechanicalTitle: "Segmentasi & Emulsifikasi Lemak oleh Empedu",
    mechanicalProcess:
      "Gerak segmentasi mencampur kimus dengan getah cerna; cairan empedu dari hati memecah gumpalan lemak besar menjadi tetesan mikro (emulsifikasi fisik).",
    chemicalTitle: "Pemecahan Tuntas Enzim Pankreas & Penyerapan Vili",
    chemicalSummary:
      "Natrium bikarbonat menetralkan asam kimus. Amilase, Tripsin, dan Lipase memecah seluruh zat gizi menjadi monomer siap serap melalui Vili usus halus.",
    bileNote: "Cairan Empedu (Hati) — Mengemulsikan lemak menjadi tetesan halus",
    enzymes: [
      {
        name: "Amilase Pankreas",
        substrate: "Sisa Amilum & Maltosa",
        product: "Glukosa",
        glandSource: "Pankreas & Dinding Usus",
      },
      {
        name: "Tripsin",
        substrate: "Pepton",
        product: "Asam Amino",
        glandSource: "Pankreas",
      },
      {
        name: "Lipase",
        substrate: "Emulsi Lemak",
        product: "Asam Lemak + Gliserol",
        glandSource: "Pankreas",
      },
    ],
    substanceTransform:
      "Kimus → Glukosa, Asam Amino, Asam Lemak + Gliserol diserap di Vili",
  },
  {
    id: "usus_besar",
    organ: "Usus Besar",
    category: "saluran_pencernaan",
    accessoryGland: "Mikrobiota Usus (E. coli) & Mukus Kolon",
    optimalPh: 6.8,
    phLabel: "Mendekati Netral (pH 6,8)",
    durationLabel: "12–24 jam",
    mechanicalTitle: "Gerak Peristaltik Lambat & Pemadatan Sisa",
    mechanicalProcess:
      "Otot kolon mendorong ampas makanan secara perlahan agar penyerapan air dan elektrolit berjalan optimal.",
    chemicalTitle: "Penyerapan Air & Fermentasi Bakteri Baik",
    chemicalSummary:
      "Tidak ada pencernaan enzim utama; bakteri baik E. coli membusukkan sisa serat tak tercerna sekaligus membantu menghasilkan vitamin K.",
    enzymes: [],
    substanceTransform: "Ampas cair → Feses lunak padat setelah air diserap kembali",
  },
  {
    id: "anus",
    organ: "Rektum & Anus",
    category: "saluran_pencernaan",
    accessoryGland: "Kelenjar Mukus Rektum",
    optimalPh: 6.8,
    phLabel: "Netral (pH 6,8)",
    durationLabel: "Saat defekasi",
    mechanicalTitle: "Penyimpanan Sementara & Defekasi",
    mechanicalProcess:
      "Rektum menampung feses hingga penuh lalu kontraksi otot dinding rektum dan relaksasi sfingter anus mengeluarkan sisa padat.",
    chemicalTitle: "Selesai — Tidak Ada Reaksi Kimiawi",
    chemicalSummary:
      "Seluruh sari makanan penting telah diserap; hanya serat tak tercerna, sisa sel epitel, dan bakteri mati yang dikeluarkan.",
    enzymes: [],
    substanceTransform: "Feses dikeluarkan dari tubuh (Defekasi)",
  },
];

export const MEAL_SAMPLES: MealSample[] = [
  {
    id: "roti_telur_mentega",
    name: "Roti + Telur + Mentega",
    subtitle: "Karbohidrat, Protein & Lemak lengkap",
    nutrients: {
      amilum: 85,
      protein: 80,
      lemak: 75,
      kaseinSusu: 20,
      seratAir: 45,
    },
    items: ["Roti Gandum", "Telur Rebus", "Mentega"],
  },
  {
    id: "nasi_ikan_bayam",
    name: "Nasi + Ikan + Bayam",
    subtitle: "Menu seimbang tinggi serat & protein",
    nutrients: {
      amilum: 90,
      protein: 85,
      lemak: 45,
      kaseinSusu: 0,
      seratAir: 90,
    },
    items: ["Nasi Putih", "Ikan Kembung", "Bayam Hijau"],
  },
  {
    id: "susu_pisang",
    name: "Susu Segar + Pisang",
    subtitle: "Kasein susu (Renin) + Glukosa cepat",
    nutrients: {
      amilum: 55,
      protein: 65,
      lemak: 50,
      kaseinSusu: 95,
      seratAir: 80,
    },
    items: ["Susu Segar", "Pisang Matang"],
  },
];

export const DISORDERS_DATA: DisorderInfo[] = [
  {
    id: "gastritis",
    name: "Maag / Gastritis & Tukak Lambung",
    affectedOrganId: "lambung",
    affectedOrganLabel: "Lambung (Mukosa Dinding Lambung)",
    severityLabel: "Iritasi Mukosa & Luka Asam",
    causes: [
      "Jadwal makan tidak teratur atau sering melewatkan sarapan sehingga asam HCl mengiritasi dinding lambung kosong.",
      "Infeksi bakteri Helicobacter pylori yang merusak lapisan lendir pelindung.",
      "Konsumsi berlebihan makanan terlalu pedas/asam, kafein tinggi, atau stres berkepanjangan.",
    ],
    symptoms: [
      "Nyeri perih atau rasa terbakar di ulu hati.",
      "Mual, kembung, cepat kenyang, dan sering bersendawa.",
      "Pada tukak lambung berat dapat disertai nyeri saat perut kosong malam hari.",
    ],
    physiologicalImpact:
      "Lapisan mukus pelindung menipis sehingga HCl dan pepsin mengikis jaringan epitel dinding lambung.",
    preventionTips: [
      "Makan teratur 3 kali sehari dengan porsi wajar.",
      "Kurangi makanan terlalu pedas/asam saat perut kosong dan kelola stres.",
    ],
    organAccentHex: "#DC2626",
    visualFocus: "gastritis",
  },
  {
    id: "diare",
    name: "Diare",
    affectedOrganId: "usus_besar",
    affectedOrganLabel: "Usus Halus & Usus Besar",
    severityLabel: "Gangguan Penyerapan Air",
    causes: [
      "Infeksi bakteri (mis. Vibrio cholerae, Salmonella), virus (Rotavirus), atau parasit dari makanan/air kurang higienis.",
      "Kebiasaan tidak mencuci tangan dengan sabun sebelum makan.",
      "Intoleransi makanan tertentu atau keracunan makanan basi.",
    ],
    symptoms: [
      "Buang air besar cair/encer lebih dari 3 kali sehari.",
      "Kram atau mulas pada perut bagian bawah.",
      "Lemas, haus berlebih, dan risiko dehidrasi jika cairan tidak segera diganti.",
    ],
    physiologicalImpact:
      "Peradangan dinding usus mempercepat gerak peristaltik sehingga air dan elektrolit tidak sempat diserap kembali di kolon.",
    preventionTips: [
      "Cuci tangan pakai sabun sebelum makan dan setelah dari toilet.",
      "Pilih makanan tertutup bersih, minum air matang, dan konsumsi oralit bila terkena diare.",
    ],
    organAccentHex: "#0284C7",
    visualFocus: "diare",
  },
  {
    id: "konstipasi",
    name: "Konstipasi (Sembelit)",
    affectedOrganId: "usus_besar",
    affectedOrganLabel: "Usus Besar (Kolon & Rektum)",
    severityLabel: "Peristaltik Melambat",
    causes: [
      "Asupan serat dari sayur, buah, dan biji-bijian sangat kurang.",
      "Kurang minum air putih (< 1 liter per hari).",
      "Sering menunda buang air besar serta kurang aktivitas fisik.",
    ],
    symptoms: [
      "Feses keras, kering, dan sulit dikeluarkan.",
      "Frekuensi BAB jarang (< 3 kali seminggu) dan perut terasa penuh.",
    ],
    physiologicalImpact:
      "Sisa makanan tertahan terlalu lama di usus besar sehingga penyerapan air berlangsung berlebihan dan feses mengeras.",
    preventionTips: [
      "Perbanyak konsumsi sayur hijau, buah berserat, dan minum 2–2,5 liter air per hari.",
      "Jangan menunda BAB dan rutin bergerak/berolahraga ringan.",
    ],
    organAccentHex: "#B45309",
    visualFocus: "konstipasi",
  },
  {
    id: "apendisitis",
    name: "Apendisitis (Radang Usus Buntu)",
    affectedOrganId: "usus_besar",
    affectedOrganLabel: "Umbai Cacing (Apendiks — Pangkal Kolon)",
    severityLabel: "Peradangan Akut",
    causes: [
      "Sumbatan rongga umbai cacing oleh feses mengeras (fekalit) atau benda asing.",
      "Infeksi bakteri di dalam rongga apendiks yang tersumbat sehingga memicu pembengkakan.",
    ],
    symptoms: [
      "Nyeri tajam yang berpindah ke perut kanan bawah.",
      "Demam ringan, mual, muntah, dan hilangnya nafsu makan.",
    ],
    physiologicalImpact:
      "Aliran darah ke dinding apendiks terhambat akibat pembengkakan; memerlukan penanganan medis segera agar tidak pecah.",
    preventionTips: [
      "Konsumsi makanan tinggi serat dan cukup air agar feses lunak dan tidak menyumbat pangkal sekum.",
      "Segera periksa ke dokter jika muncul nyeri perut kanan bawah yang makin berat.",
    ],
    organAccentHex: "#E11D48",
    visualFocus: "apendisitis",
  },
  {
    id: "karies",
    name: "Karies Gigi (Gigi Berlubang)",
    affectedOrganId: "mulut",
    affectedOrganLabel: "Mulut (Email & Dentin Gigi)",
    severityLabel: "Demineralisasi Email Gigi",
    causes: [
      "Sisa makanan manis/lengket yang menempel di permukaan gigi diubah bakteri Streptococcus mutans menjadi asam.",
      "Jarang menyikat gigi setelah sarapan dan sebelum tidur malam.",
    ],
    symptoms: [
      "Muncul bercak cokelat/hitam atau lubang pada permukaan gigi.",
      "Ngilu saat mengonsumsi makanan manis, dingin, atau panas.",
      "Mengganggu proses pencernaan mekanis (mengunyah) di mulut.",
    ],
    physiologicalImpact:
      "Asam melarutkan mineral email gigi secara bertahap hingga menembus dentin dan saraf pulpa.",
    preventionTips: [
      "Sikat gigi 2 kali sehari dengan pasta berfluoride dan batasi camilan tinggi gula lengket.",
      "Periksa gigi rutin setiap 6 bulan sekali.",
    ],
    organAccentHex: "#7C2D12",
    visualFocus: "karies",
  },
  {
    id: "hepatitis",
    name: "Hepatitis",
    affectedOrganId: "hati_empedu",
    affectedOrganLabel: "Hati (Hepar)",
    severityLabel: "Peradangan Kelenjar Hati",
    causes: [
      "Infeksi virus Hepatitis A (melalui makanan/minuman tercemar) atau Hepatitis B/C (melalui cairan tubuh).",
      "Paparan zat beracun atau penggunaan obat tidak sesuai anjuran medis.",
    ],
    symptoms: [
      "Kulit dan bagian putih mata tampak menguning (ikterus/jaundice).",
      "Urine berwarna gelap seperti teh, tubuh cepat lelah, mual, dan nyeri perut kanan atas.",
    ],
    physiologicalImpact:
      "Sel hati yang meradang mengganggu produksi cairan empedu untuk emulsifikasi lemak serta menurunkan kemampuan detoksifikasi racun.",
    preventionTips: [
      "Jaga kebersihan makanan/minuman, cuci tangan rutin, dan lengkapi imunisasi Hepatitis.",
      "Hindari berbagi alat pribadi yang dapat bersentuhan dengan darah.",
    ],
    organAccentHex: "#CA8A04",
    visualFocus: "hepatitis",
  },
  {
    id: "malnutrisi",
    name: "Obesitas / Malnutrisi (Gizi Kurang)",
    affectedOrganId: "usus_halus",
    affectedOrganLabel: "Metabolisme Tubuh & Penyerapan Nutrisi",
    severityLabel: "Ketidakseimbangan Energi & Gizi",
    causes: [
      "Obesitas: asupan energi (gula, lemak jenuh, makanan ultra-proses) jauh melebihi kebutuhan aktivitas harian.",
      "Gizi kurang: asupan protein, karbohidrat, vitamin, dan mineral tidak mencukupi kebutuhan tumbuh kembang.",
    ],
    symptoms: [
      "Obesitas: penumpukan lemak berlebih, mudah lelah, peningkatan risiko gangguan metabolik.",
      "Gizi kurang: berat badan di bawah standar, pertumbuhan terhambat, lemah, dan rentan infeksi.",
    ],
    physiologicalImpact:
      "Ketidakseimbangan pasokan zat gizi jangka panjang mengganggu pertumbuhan jaringan, kerja organ, dan sistem kekebalan.",
    preventionTips: [
      "Terapkan pedoman Isi Piringku setiap hari (karbohidrat, lauk protein, sayur, buah, dan air putih seimbang).",
      "Imbangi dengan aktivitas fisik minimal 30–60 menit setiap hari.",
    ],
    organAccentHex: "#6D28D9",
    visualFocus: "malnutrisi",
  },
];

export const REFLECTION_PROMPTS: ReflectionPrompt[] = [
  {
    id: "p1_mechanical_need",
    question:
      "Mengapa makanan tetap perlu dikunyah secara mekanis jika sudah ada enzim kimiawi di mulut dan lambung?",
    conceptTags: [
      "Memperluas permukaan makanan",
      "Enzim bekerja lebih cepat",
      "Mempermudah menelan bolus",
      "Meringankan kerja lambung",
    ],
    placeholder:
      "Tuliskan 1–2 kalimat kesimpulanmu berdasarkan hasil eksperimen What-If...",
  },
  {
    id: "p2_enzyme_specificity",
    question:
      "Bagaimana perbedaan peran organ saluran pencernaan dengan kelenjar pencernaan saat memecah karbohidrat, protein, dan lemak?",
    conceptTags: [
      "Saluran dilewati makanan",
      "Kelenjar penghasil enzim/empedu",
      "Setiap enzim spesifik pada pH tertentu",
      "Vili menyerap sari makanan",
    ],
    placeholder:
      "Jelaskan hubungan saluran dan kelenjar yang paling kamu amati...",
  },
  {
    id: "p3_self_reflection",
    question:
      "Bagian proses pencernaan mana yang paling baru kamu pahami hari ini, dan bagian mana yang ingin kamu amati ulang?",
    conceptTags: [
      "Uji reagen nutrisi",
      "Emulsifikasi lemak oleh empedu",
      "Penyerapan di vili usus halus",
      "Cara merawat lambung & kolon",
    ],
    placeholder:
      "Catat temuan barumu atau pertanyaan yang ingin kamu diskusikan di kelas...",
  },
];
