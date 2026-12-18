import type {
  EcosystemConditionState,
  EcosystemId,
  EcosystemPreset,
  EnergyChartType,
  EnergyDiagramExportMeta,
  EnergyDiagramSlot,
  EnergyDisruptionScenario,
  EnergyDisruptionScenarioId,
  EnergyPyramidLevel,
  EnergySimulationResult,
  Organism,
  TrophicLevel,
  TrophicRole,
} from '../types/ecosystem';

export const DEFAULT_PRODUCER_ENERGY_KKAL = 10000;
export const DEFAULT_SUNLIGHT_INPUT_KKAL = 100000;

export const ENERGY_DISRUPTION_SCENARIOS: Record<
  EnergyDisruptionScenarioId,
  EnergyDisruptionScenario
> = {
  normal: {
    id: 'normal',
    title: 'Aliran Energi Seimbang',
    shortLabel: 'Normal',
    conditionState: 'normal',
    description:
      'Cahaya matahari optimal, produsen berfotosintesis lancar, dekomposer mengembalikan nutrisi, dan konsumen puncak menjaga keseimbangan.',
    impactSummary:
      'Setiap tingkat trofik menerima sekitar 10% energi dari tingkat di bawahnya (10.000 → 1.000 → 100 → 10 kkal).',
  },
  asap: {
    id: 'asap',
    title: '1. Cahaya Terhalang Asap Tebal',
    shortLabel: 'Tertutup Asap',
    conditionState: 'asap',
    description:
      'Asap tebal menghalangi cahaya matahari sehingga produsen tidak bisa berfotosintesis secara maksimal.',
    impactSummary:
      'Energi awal produsen menyusut drastis (30%). Akibatnya seluruh konsumen I, II, dan III kekurangan energi dan ikut menyusut.',
  },
  'tanpa-pengurai': {
    id: 'tanpa-pengurai',
    title: '2. Pengurai (Dekomposer) Hilang',
    shortLabel: 'Tanpa Pengurai',
    conditionState: 'tanpa-pengurai',
    description:
      'Jamur, bakteri, dan cacing pengurai hilang sehingga sisa makhluk hidup mati menumpuk.',
    impactSummary:
      'Nutrisi tanah tidak kembali ke produsen. Pertumbuhan produsen terhambat dan siklus materi ekosistem macet.',
  },
  'tanpa-predator': {
    id: 'tanpa-predator',
    title: '3. Konsumen Puncak Hilang',
    shortLabel: 'Tanpa Predator',
    conditionState: 'tanpa-predator',
    description:
      'Predator puncak hilang akibat perburuan atau rusaknya habitat.',
    impactSummary:
      'Konsumen di bawahnya berkembang biak tak terkendali, menghabiskan produsen hingga akhirnya semua ikut kelaparan.',
  },
};

const LEVEL_META: Array<{
  level: TrophicLevel;
  role: TrophicRole;
  roleLabel: string;
}> = [
  { level: 1, role: 'produsen', roleLabel: 'Produsen' },
  { level: 2, role: 'konsumen_1', roleLabel: 'Konsumen I' },
  { level: 3, role: 'konsumen_2', roleLabel: 'Konsumen II' },
  { level: 4, role: 'konsumen_3', roleLabel: 'Konsumen III (Puncak)' },
];

/**
 * Menghitung deret aturan transfer energi 10% untuk 4 tingkat trofik utama:
 * default: [10000, 1000, 100, 10] kkal.
 */
export function calculateTenPercentChain(
  baseProducerKkal = DEFAULT_PRODUCER_ENERGY_KKAL,
): number[] {
  const l1 = Math.max(0, Math.round(baseProducerKkal));
  const l2 = Math.round(l1 * 0.1);
  const l3 = Math.round(l2 * 0.1);
  const l4 = Math.round(l3 * 0.1);
  return [l1, l2, l3, l4];
}

function splitEnergyPackage(incomingKkal: number): {
  activityEnergyKkal: number;
  heatLossKkal: number;
  storedEnergyKkal: number;
} {
  const storedEnergyKkal = Math.round(incomingKkal * 0.1);
  const heatLossKkal = Math.round(incomingKkal * 0.3);
  const activityEnergyKkal = Math.max(
    0,
    Math.round(incomingKkal) - storedEnergyKkal - heatLossKkal,
  );
  return { activityEnergyKkal, heatLossKkal, storedEnergyKkal };
}

/**
 * Mensimulasikan aliran energi 10% dan 3 skenario gangguan keseimbangan alam
 * secara deterministik.
 */
export function simulateEnergyFlow(
  ecosystemId: EcosystemId,
  organisms: Organism[],
  scenarioId: EnergyDisruptionScenarioId,
  baseProducerKkal = DEFAULT_PRODUCER_ENERGY_KKAL,
): EnergySimulationResult {
  const scenario = ENERGY_DISRUPTION_SCENARIOS[scenarioId];
  const conditionState: EcosystemConditionState = scenario.conditionState;

  let sunlightInputKkal = DEFAULT_SUNLIGHT_INPUT_KKAL;
  let producerMultiplier = 1;
  let levelMultipliers: Record<number, number> = { 1: 1, 2: 1, 3: 1, 4: 1 };
  let healthByLevel: Record<number, number> = { 1: 100, 2: 100, 3: 100, 4: 100 };
  let statusNotes: Record<number, string> = {
    1: 'Menangkap energi cahaya matahari dan menyimpannya dalam bentuk makanan.',
    2: 'Memakan produsen; 10% energi tersimpan dan siap berpindah.',
    3: 'Memakan konsumen I; energi yang tersedia makin mengecil.',
    4: 'Konsumen puncak menerima energi paling kecil sehingga jumlah individunya paling sedikit.',
  };
  let decomposerNote =
    'Dekomposer menguraikan sisa organisme mati dari semua tingkat menjadi nutrisi bagi produsen.';
  let overallBalancePct = 100;

  if (scenarioId === 'asap') {
    sunlightInputKkal = Math.round(DEFAULT_SUNLIGHT_INPUT_KKAL * 0.3);
    producerMultiplier = 0.3;
    levelMultipliers = { 1: 0.3, 2: 0.3, 3: 0.3, 4: 0.3 };
    healthByLevel = { 1: 30, 2: 30, 3: 25, 4: 20 };
    statusNotes = {
      1: 'Fotosintesis terganggu karena cahaya matahari terhalang asap tebal.',
      2: 'Kekurangan makanan karena pertumbuhan produsen merosot.',
      3: 'Pasokan energi menyusut drastis dari tingkat di bawahnya.',
      4: 'Sangat terancam kelaparan karena energi puncak tinggal sedikit.',
    };
    overallBalancePct = 28;
  } else if (scenarioId === 'tanpa-pengurai') {
    producerMultiplier = 0.55;
    levelMultipliers = { 1: 0.55, 2: 0.55, 3: 0.55, 4: 0.5 };
    healthByLevel = { 1: 55, 2: 60, 3: 55, 4: 50 };
    statusNotes = {
      1: 'Kekurangan mineral & humus karena sampah organik tidak terurai.',
      2: 'Populasi mulai menyusut seiring berkurangnya produsen.',
      3: 'Aliran energi melemah karena rantai bawah terganggu.',
      4: 'Ikut terdampak penyusutan energi ekosistem.',
    };
    decomposerNote =
      'Dekomposer hilang! Sisa tumbuhan dan bangkai hewan menumpuk, siklus nutrisi terhenti.';
    overallBalancePct = 48;
  } else if (scenarioId === 'tanpa-predator') {
    producerMultiplier = 0.35;
    levelMultipliers = { 1: 0.35, 2: 1.45, 3: 0.85, 4: 0 };
    healthByLevel = { 1: 35, 2: 45, 3: 70, 4: 0 };
    statusNotes = {
      1: 'Habis dimakan oleh konsumen herbivora yang populasinya membludak!',
      2: 'Populasi melonjak tak terkendali lalu terancam kelaparan setelah produsen habis.',
      3: 'Tidak lagi dikendalikan oleh predator puncak.',
      4: 'Konsumen puncak hilang dari ekosistem.',
    };
    overallBalancePct = 35;
  }

  const baseChain = calculateTenPercentChain(
    Math.round(baseProducerKkal * producerMultiplier),
  );

  const levels: EnergyPyramidLevel[] = LEVEL_META.map((meta, idx) => {
    const rawLevelEnergy =
      idx === 0
        ? baseChain[0]
        : Math.round(
            calculateTenPercentChain(baseProducerKkal)[idx] *
              levelMultipliers[meta.level],
          );
    const { activityEnergyKkal, heatLossKkal, storedEnergyKkal } =
      splitEnergyPackage(rawLevelEnergy);

    const levelOrganisms = organisms.filter(
      (o) => o.trophicLevel === meta.level,
    );

    return {
      level: meta.level,
      role: meta.role,
      roleLabel: meta.roleLabel,
      incomingEnergyKkal: rawLevelEnergy,
      activityEnergyKkal,
      heatLossKkal,
      storedEnergyKkal,
      organisms: levelOrganisms,
      healthPct: healthByLevel[meta.level] ?? 100,
      statusNote: statusNotes[meta.level] ?? '',
    };
  });

  return {
    ecosystemId,
    scenarioId,
    conditionState,
    sunlightInputKkal,
    levels,
    decomposerNote,
    overallBalancePct,
    explanation: scenario.impactSummary,
  };
}

/**
 * Membuat dokumen default Bagan / Piramida Transfer Energi (Modul 4)
 * sesuai skema `IPAS-SD5-HARMONI-EKOSISTEM-2D`.
 */
export function buildDefaultEnergyDiagram(
  preset: EcosystemPreset,
  chartType: EnergyChartType = 'piramida_energi',
): EnergyDiagramExportMeta {
  const slots: EnergyDiagramSlot[] = [
    { trophicLevel: 1, roleLabel: 'Produsen', organismIds: [] },
    { trophicLevel: 2, roleLabel: 'Konsumen I', organismIds: [] },
    { trophicLevel: 3, roleLabel: 'Konsumen II', organismIds: [] },
    { trophicLevel: 4, roleLabel: 'Konsumen III (Puncak)', organismIds: [] },
    { trophicLevel: 0, roleLabel: 'Dekomposer / Pengurai', organismIds: [] },
  ];

  // Isi contoh awal dari rantai makanan sampel ekosistem agar langsung siap dieksplorasi
  for (const orgId of preset.sampleFoodChainIds) {
    const org = preset.organisms.find((o) => o.id === orgId);
    if (!org) continue;
    const slot = slots.find((s) => s.trophicLevel === org.trophicLevel);
    if (slot && !slot.organismIds.includes(org.id)) {
      slot.organismIds.push(org.id);
    }
  }

  return {
    module_id: 'IPAS-SD5-HARMONI-EKOSISTEM-2D',
    ecosystem_id: preset.id,
    student_name: '',
    chart_type: chartType,
    title: `Bagan Transfer Energi ${preset.name}`,
    show_heat_loss_arrows: true,
    show_sun_source: true,
    show_decomposer_cycle: true,
    slots,
    custom_links: [],
    updated_at: new Date().toISOString(),
  };
}

export interface EnergyDiagramValidation {
  isValid: boolean;
  readyLevelsCount: number;
  messages: string[];
}

/**
 * Validasi struktur visual real-time (non-skor) untuk Modul 4.
 */
export function validateEnergyDiagram(
  diagram: EnergyDiagramExportMeta,
  organisms: Organism[],
): EnergyDiagramValidation {
  const byId = new Map(organisms.map((o) => [o.id, o]));
  const messages: string[] = [];
  let readyLevelsCount = 0;

  for (const slot of diagram.slots) {
    if (slot.organismIds.length > 0) {
      readyLevelsCount += 1;
    }
    for (const orgId of slot.organismIds) {
      const org = byId.get(orgId);
      if (org && org.trophicLevel !== slot.trophicLevel) {
        messages.push(
          `${org.name} lebih tepat ditempatkan pada tingkat ${org.roleLabel}.`,
        );
      }
    }
  }

  const hasProducer =
    (diagram.slots.find((s) => s.trophicLevel === 1)?.organismIds.length ?? 0) >
    0;
  if (!hasProducer) {
    messages.push('Tambahkan minimal satu Produsen di dasar bagan energi.');
  }

  return {
    isValid: messages.length === 0 && hasProducer,
    readyLevelsCount,
    messages,
  };
}
