export type EcosystemId = 'sawah' | 'hutan' | 'sungai' | 'karang';

export type ModuleId = 'ekosistem' | 'jaring' | 'energi' | 'bagan';

export type HierarchyLevel = 'individu' | 'populasi' | 'komunitas' | 'ekosistem';

export type ComponentKind = 'biotik' | 'abiotik';

export type AbioticSliderKey = 'cahaya' | 'air' | 'suhu';

export interface AbioticConditions {
  /** Intensitas cahaya matahari (0–100) */
  cahaya: number;
  /** Ketersediaan air (0–100) */
  air: number;
  /** Suhu lingkungan (0–100, optimal ~45–65) */
  suhu: number;
}

export type EcosystemConditionState =
  | 'normal'
  | 'subur'
  | 'kering'
  | 'asap'
  | 'tanpa-pengurai'
  | 'tanpa-predator';

export type TrophicRole =
  | 'produsen'
  | 'konsumen_1'
  | 'konsumen_2'
  | 'konsumen_3'
  | 'pengurai';

/**
 * 1 = Produsen
 * 2 = Konsumen I (Herbivora)
 * 3 = Konsumen II (Karnivora/Omnivora)
 * 4 = Konsumen III (Konsumen Puncak)
 * 0 = Dekomposer / Pengurai
 */
export type TrophicLevel = 0 | 1 | 2 | 3 | 4;

export interface Organism {
  id: string;
  ecosystemId: EcosystemId;
  name: string;
  role: TrophicRole;
  roleLabel: string;
  trophicLevel: TrophicLevel;
  dietDescription: string;
  funFact: string;
  /** Path relatif di bawah public/assets/ */
  assetPath: string;
  /** Posisi awal pada kanvas jaring-jaring makanan (0–100%) */
  defaultX: number;
  defaultY: number;
  /** Koordinat hotspot akurat pada diorama normal.png (0–100%) */
  dioramaX?: number;
  dioramaY?: number;
  isApexPredator?: boolean;
}

export interface AbioticComponent {
  id: string;
  name: string;
  sliderKey?: AbioticSliderKey;
  description: string;
  roleInEcosystem: string;
  assetPath?: string;
  /** Koordinat hotspot akurat pada diorama normal.png (0–100%) */
  dioramaX?: number;
  dioramaY?: number;
}

export interface FoodWebLink {
  id: string;
  /** ID organisme sumber energi / yang dimakan */
  from: string;
  /** ID organisme pemakan / penerima energi */
  to: string;
  /** Persentase energi yang berpindah (aturan 10%) */
  energyPctTransferred: number;
  label?: string;
}

export interface FoodChainPath {
  id: string;
  organismIds: string[];
  isCompleteCycle: boolean;
}

export type PopulationChange = 'turun' | 'hilang' | 'naik' | 'normal';

export type DisruptionImpactDirection = 'naik' | 'turun' | 'stabil' | 'terancam';

export interface OrganismImpact {
  organismId: string;
  direction: DisruptionImpactDirection;
  /** Perubahan relatif (-100 sampai +100) */
  deltaScore: number;
  reason: string;
}

export interface FoodWebDisruptionResult {
  ecosystemId: EcosystemId;
  targetOrganismId: string;
  change: PopulationChange;
  impacts: Record<string, OrganismImpact>;
  summary: string;
  affectedCount: number;
  /** Indeks keseimbangan ekosistem (0–100) */
  ecosystemStability: number;
}

export interface AbioticImpactResult {
  conditionState: EcosystemConditionState;
  /** Kesehatan produsen (0–100) */
  producerHealth: number;
  /** Kesehatan konsumen (0–100) */
  consumerHealth: number;
  /** Aktivitas fotosintesis (0–100) */
  photosynthesisRate: number;
  /** Keseimbangan keseluruhan (0–100) */
  overallHealth: number;
  /** Deskripsi ramah anak SD */
  summary: string;
  /** Catatan peran balik biotik ke abiotik */
  bioticFeedbackNote: string;
}

export type EnergyDisruptionScenarioId =
  | 'normal'
  | 'asap'
  | 'tanpa-pengurai'
  | 'tanpa-predator';

export interface EnergyDisruptionScenario {
  id: EnergyDisruptionScenarioId;
  title: string;
  shortLabel: string;
  conditionState: EcosystemConditionState;
  description: string;
  impactSummary: string;
}

export interface EnergyPyramidLevel {
  level: TrophicLevel;
  role: TrophicRole;
  roleLabel: string;
  incomingEnergyKkal: number;
  activityEnergyKkal: number;
  heatLossKkal: number;
  storedEnergyKkal: number;
  organisms: Organism[];
  healthPct: number;
  statusNote: string;
}

export interface EnergySimulationResult {
  ecosystemId: EcosystemId;
  scenarioId: EnergyDisruptionScenarioId;
  conditionState: EcosystemConditionState;
  sunlightInputKkal: number;
  levels: EnergyPyramidLevel[];
  decomposerNote: string;
  overallBalancePct: number;
  explanation: string;
}

export type EnergyChartType = 'bagan_alir' | 'piramida_energi';

export interface EnergyDiagramSlot {
  trophicLevel: TrophicLevel;
  roleLabel: string;
  organismIds: string[];
}

export interface EnergyDiagramExportMeta {
  module_id: 'IPAS-SD5-HARMONI-EKOSISTEM-2D';
  ecosystem_id: EcosystemId;
  student_name: string;
  chart_type: EnergyChartType;
  title: string;
  show_heat_loss_arrows: boolean;
  show_sun_source: boolean;
  show_decomposer_cycle: boolean;
  slots: EnergyDiagramSlot[];
  custom_links: FoodWebLink[];
  updated_at: string;
}

export interface EcosystemAssets {
  dioramas: Record<EcosystemConditionState, string>;
  hierarchy: Record<HierarchyLevel, string>;
  depthMap: string;
  bioticMask: string;
}

export interface HierarchyDescription {
  level: HierarchyLevel;
  title: string;
  caption: string;
  exampleText: string;
}

export interface EcosystemPreset {
  id: EcosystemId;
  name: string;
  shortName: string;
  subtitle: string;
  accentColor: string;
  badgeBg: string;
  description: string;
  bioticFeedbackText: string;
  assets: EcosystemAssets;
  hierarchyDescriptions: Record<HierarchyLevel, HierarchyDescription>;
  abioticComponents: AbioticComponent[];
  organisms: Organism[];
  defaultFoodWebLinks: FoodWebLink[];
  sampleFoodChainIds: string[];
}
