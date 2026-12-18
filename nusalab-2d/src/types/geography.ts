export type ModuleId = 'peta' | 'zamrud' | 'bentang' | 'masyarakat';

export type RegionId =
  | 'sumatra'
  | 'jawa'
  | 'kalimantan'
  | 'sulawesi'
  | 'balinusra'
  | 'malukupapua';

export type MapLayerId =
  | 'benua_samudra'
  | 'maritim_agraris'
  | 'batas_wilayah'
  | 'konvensional_digital';

export type TerrainId =
  | 'pesisir_laut'
  | 'dataran_rendah'
  | 'dataran_tinggi'
  | 'sungai_rawa'
  | 'selat_pelabuhan';

export type AspectId =
  | 'ekonomi'
  | 'sosial_budaya'
  | 'transportasi'
  | 'lingkungan';

export type BiodiversityZone = 'asiatis' | 'peralihan' | 'australis';

export type MyRegionTerrainId =
  | 'pesisir'
  | 'dataran_rendah'
  | 'dataran_tinggi'
  | 'tepi_sungai';

export interface QuickJumpRegion {
  id: RegionId;
  label: string;
  center: [number, number]; // Leaflet L.CRS.Simple [lat(y), lng(x)] on 1000x562 map space
  zoom: number;
  highlightFact: string;
}

export interface NeighborPin {
  id: string;
  name: string;
  borderType: 'darat' | 'laut';
  direction: string;
  coords: [number, number];
  note: string;
}

export interface FloraFaunaItem {
  id: string;
  name: string;
  kind: 'flora' | 'fauna';
  zone: BiodiversityZone;
  zoneLabel: string;
  regionLabel: string;
  assetPath: string;
  coords: [number, number];
  description: string;
}

export interface TerrainZone {
  id: TerrainId;
  name: string;
  shortLabel: string;
  examples: string[];
  dioramaPath: string;
  professionCutoutPath: string;
  coords: [number, number];
  livelihoods: string[];
  workTools: string[];
  naturalProducts: string[];
  geographicReason: string;
  geographicImpacts: {
    economy: string;
    culture: string;
    transport: string;
  };
}

export interface LifeAspectInfo {
  id: AspectId;
  title: string;
  shortLabel: string;
  cutoutPath: string;
  causeChain: string[];
  summary: string;
  advantage: string;
  challenge: string;
  mapFocusCoords: [number, number];
}

export interface MonsoonState {
  monthIndex: number; // 0..11
  monthName: string;
  seasonType: 'hujan' | 'kemarau';
  seasonLabel: string;
  windName: string;
  windDirectionText: string;
  windAngleDeg: number;
  rainfallPct: number;
  sunlightPct: number;
  tempRangeC: string;
  humidityPct: number;
  forestFertilityPct: number;
  forestStatus: string;
  coralHealthPct: number;
  coralStatus: string;
  dioramaPath: string;
  ecologicalNote: string;
}

export interface StudentAnalysisCard {
  studentName: string;
  myRegionTerrain: MyRegionTerrainId;
  livelihoodFocus: string;
  cultureFoodFocus: string;
  transportFocus: string;
}
