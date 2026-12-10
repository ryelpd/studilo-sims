export type ModuleId = 'cell' | 'tissue' | 'organ' | 'hierarchy';
export type SpecimenType = 'animal' | 'plant' | 'compare';
export type LabMode = 'explore' | 'mission';

export type CellSubMode = 'inspect' | 'builder' | 'compare';
export type TissueSubMode = 'microscope' | 'dissect' | 'compare';
export type OrganSubMode = 'explore' | 'assemble';
export type HierarchySubMode = 'chain' | 'domino';

export type HumanSystemId = 'digestive' | 'respiratory' | 'circulatory' | 'excretory';

export interface HotspotCoord {
  cx: number; // 0..1000 normalized
  cy: number; // 0..1000 normalized
  r?: number;
}

export interface OrganelleData {
  id: string;
  name: string;
  englishName: string;
  presence: 'both' | 'plant' | 'animal';
  animalLayerKey?: string;
  plantLayerKey?: string;
  spriteKey: string;
  analogy: string;
  structure: string;
  functionDesc: string;
  builderHint: string;
  wrongKingdomMsg: string;
  animalHotspot?: HotspotCoord;
  plantHotspot?: HotspotCoord;
  accentColor: string;
}

export interface CellComparisonRow {
  id: string;
  parameter: string;
  highlightOrganelleIds: string[];
  plantAnswer: string;
  animalAnswer: string;
  plantOptions: string[];
  animalOptions: string[];
  explanation: string;
}

export interface TissueSlideData {
  id: string;
  name: string;
  organism: 'plant' | 'animal';
  category: string;
  stain: string;
  optimalFocus: number; // 0..100
  location: string;
  characteristics: string;
  functionDesc: string;
  assetKey: string;
  annotations: {
    id: string;
    label: string;
    desc: string;
    cx: number;
    cy: number;
  }[];
}

export interface OrganCrossSectionLayer {
  id: string;
  order: number;
  layerKey: string;
  correctTissueId: string;
  tissueName: string;
  role: string;
  bboxHint: { x: number; y: number; w: number; h: number };
}

export interface OrganCrossSectionData {
  id: 'leaf' | 'stomach';
  title: string;
  organism: 'plant' | 'animal';
  masterKey: string;
  subtitle: string;
  layers: OrganCrossSectionLayer[];
  options: { id: string; label: string }[];
}

export interface TissueCompareCard {
  id: string;
  statement: string;
  organism: 'plant' | 'animal';
  hint: string;
  explanation: string;
}

export interface OrganItemData {
  id: string;
  name: string;
  systemId: string;
  assetKey: string;
  orderIndex: number;
  role: string;
  structure: string;
  hint: string;
}

export interface ParticleFlowPath {
  id: string;
  label: string;
  color: string;
  secondaryColor?: string;
  svgPath: string; // 0..900 x 0..1200 viewBox
  durationSec: number;
  description: string;
}

export interface OrganSystemData {
  id: HumanSystemId | 'plant_system';
  organism: 'animal' | 'plant';
  name: string;
  missionPrompt: string;
  summary: string;
  baseAssetKey?: string;
  organs: OrganItemData[];
  flows: ParticleFlowPath[];
}

export interface HierarchyTierItem {
  level: 1 | 2 | 3 | 4 | 5;
  tier: 'Sel' | 'Jaringan' | 'Organ' | 'Sistem Organ' | 'Organisme';
  name: string;
  magnification: string;
  assetKey: string;
  functionDesc: string;
  targetModule: ModuleId;
}

export interface HierarchyPathData {
  id: 'animal' | 'plant';
  title: string;
  organismLabel: string;
  tiers: HierarchyTierItem[];
}

export interface DisruptionStage {
  level: 1 | 2 | 3 | 4 | 5;
  tier: string;
  componentName: string;
  healthyText: string;
  disruptedText: string;
  causeEffect: string;
}

export interface DisruptionScenario {
  id: 'chloroplast_damage' | 'cardiac_weakness';
  organism: 'plant' | 'animal';
  title: string;
  triggerLabel: string;
  initialTrigger: string;
  stages: DisruptionStage[];
  conclusionTemplate: {
    beforeBlank1: string;
    options1: string[];
    correct1: string;
    betweenBlanks: string;
    options2: string[];
    correct2: string;
    afterBlank2: string;
  };
}

export interface GlossaryTerm {
  id: string;
  term: string;
  aliases?: string[];
  category: 'Sel' | 'Jaringan' | 'Organ' | 'Hierarki';
  definition: string;
  example?: string;
}

export interface InspectorPayload {
  title: string;
  subtitle?: string;
  badge?: string;
  badgeColor?: 'green' | 'blue' | 'rose' | 'amber' | 'violet';
  analogy?: string;
  imageUrl?: string;
  sections: {
    label: string;
    content: string;
  }[];
  actionHint?: string;
}

export interface AssessmentProgress {
  studentName: string;
  studentClass: string;
  // TP 1: Cell Builder (20%)
  cellBuilderPlacedAnimal: string[];
  cellBuilderPlacedPlant: string[];
  cellBuilderMistakes: number;
  // TP 4: Cell Comparator (15%)
  cellCompareAnswers: Record<string, { plant?: string; animal?: string }>;
  // TP 2 & TP 5: Tissue Layer Picker (12.5%) + Tissue Comparator (12.5%)
  tissueDissectLeaf: Record<string, string>;
  tissueDissectStomach: Record<string, string>;
  tissueComparePlaced: Record<string, 'plant' | 'animal'>;
  tissueMistakes: number;
  // TP 3: Organ & System Mapper (20%)
  assembledSystems: Record<string, string[]>;
  // TP 6: Hierarchy Chain (10%) + Domino Conclusion (10%)
  hierarchyAnimalSolved: boolean;
  hierarchyPlantSolved: boolean;
  dominoConclusionsSolved: string[];
  // Per-challenge mistake counter for scaffolded hints
  wrongAttemptsByKey: Record<string, number>;
}
