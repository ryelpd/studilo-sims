export type ModuleId = 'peta' | 'museum' | 'lorong' | 'studio';

export type PresetRegionId =
  | 'sumatra'
  | 'jawa'
  | 'kalimantan'
  | 'sulawesi'
  | 'bali-nusra'
  | 'maluku-papua'
  | 'daerahku';

export type HistoricalEra = 'kerajaan' | 'kolonial' | 'tradisional';

export type HeritageCategory = 'benda' | 'tak_benda';

export type MuseumLens = 'asal' | 'makna' | 'akulturasi' | 'bandingkan';

export type AudioInstrumentId = 'angklung' | 'gamelan' | 'sasando' | 'tifa';

export type PreservationMode = 'dijaga' | 'diabaikan';

export type PreservationSceneId = 'candi' | 'sanggar' | 'kampung';

export interface HistoricalSite {
  id: string;
  name: string;
  regionId: PresetRegionId;
  era: HistoricalEra;
  type: string;
  approxPeriod: string;
  heroOrFigure: string;
  historicalClue: string;
  locationLabel: string;
  /** Normalized coordinates (0..100%) on the interactive map / diorama canvas */
  x: number;
  y: number;
  cutoutImage?: string;
  isCustom?: boolean;
}

export interface CulturalItem {
  id: string;
  name: string;
  regionId: PresetRegionId;
  regionLabel: string;
  category: HeritageCategory;
  compareGroup: 'rumah' | 'musik' | 'kain' | 'tari' | 'kuliner' | 'maritim';
  image: string;
  shortDesc: string;
  lensAsalBahan: string;
  lensMaknaKearifan: string;
  lensAkulturasi: string;
  presentDayImpact: string;
  audioInstrument?: AudioInstrumentId;
  isCustom?: boolean;
}

export interface RegionPreset {
  id: Exclude<PresetRegionId, 'daerahku'>;
  name: string;
  shortName: string;
  subtitle: string;
  /** Map focus center (0..100%) on the Nusantara map */
  mapX: number;
  mapY: number;
  dioramaBg: string;
  dioramaFg: string;
  accentColor: string;
}

export interface TimelineHotspot {
  id: string;
  label: string;
  x: number;
  y: number;
  pastCause: string;
  presentEffect: string;
}

export interface TimelineScenario {
  id: 'arsitektur' | 'toponimi' | 'ekonomi' | 'kebinekaan';
  title: string;
  shortTitle: string;
  subtitle: string;
  duluImage: string;
  kiniImage: string;
  duluBadge: string;
  kiniBadge: string;
  hotspots: TimelineHotspot[];
}

export interface PreservationScene {
  id: PreservationSceneId;
  title: string;
  subtitle: string;
  awalImage: string;
  terawatImage: string;
  lestari30Image: string;
  rentan10Image: string;
  lapukImage: string;
  depthImage: string;
  keptActions: string[];
  neglectRisks: string[];
}

export interface PreservationInput {
  mode: PreservationMode;
  year: number; // 0..30
  kesadaranMasyarakat: number; // 0..100
  perawatanRutin: number; // 0..100
  dokumentasiSekolah: number; // 0..100
}

export interface PreservationResult {
  year: number;
  kelestarianIndex: number; // 0..100
  decayRatio: number; // 0..1 (0 = pristine terawat, 1 = heavily lapuk)
  /** Continuous -1..+1 diorama evolution axis: -1=lapuk30, -0.5=rentan10, 0=awal(day0), +0.5=terawat15, +1=lestari30 */
  stageValue: number;
  stageLabel: string;
  status: 'terawat' | 'rentan' | 'terancam';
  statusLabel: string;
  summary: string;
  milestones: Array<{ year: number; index: number }>;
}

export interface StorySticker {
  id: string;
  label: string;
  image: string;
}

export interface PlacedSticker {
  uid: string;
  stickerId: string;
  x: number; // 10..90%
  y: number; // 15..85%
  scale: number; // 0.6..1.6
  flipX?: boolean;
}

export interface StoryBubble {
  uid: string;
  text: string;
  x: number; // 14..86%
  y: number; // 14..82%
  variant: 'speech' | 'thought' | 'banner';
}

export interface StoryboardPanel {
  panelNo: 1 | 2 | 3 | 4;
  stage: 'Kenalan' | 'Keistimewaan' | 'Tantangan' | 'Aksiku';
  promptHint: string;
  backdrop: string;
  caption: string;
  stickers: PlacedSticker[];
  bubbles?: StoryBubble[];
}

export interface StoryboardDocument {
  module_id: 'IPAS-SD5-SEJARAH-DAERAHKU-2D';
  studentName: string;
  regionName: string;
  title: string;
  panels: StoryboardPanel[];
}
