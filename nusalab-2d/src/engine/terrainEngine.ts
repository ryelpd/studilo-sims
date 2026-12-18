import { TERRAIN_ZONES } from '../data/nusalabData';
import type { StudentAnalysisCard, TerrainId, TerrainZone } from '../types/geography';

export interface TerrainComparison {
  left: TerrainZone;
  right: TerrainZone;
  sharedThemes: string[];
  contrastSummary: string;
}

export function compareTwoTerrains(leftId: TerrainId, rightId: TerrainId): TerrainComparison {
  const left = TERRAIN_ZONES.find((t) => t.id === leftId) ?? TERRAIN_ZONES[0];
  const right = TERRAIN_ZONES.find((t) => t.id === rightId) ?? TERRAIN_ZONES[1];

  const same = left.id === right.id;
  return {
    left,
    right,
    sharedThemes: same
      ? ['Keduanya menampilkan zona bentang alam yang sama untuk diamati lebih dekat.']
      : [
          'Keduanya menunjukkan bahwa warga menyesuaikan alat kerja dan mata pencaharian dengan kondisi alam setempat.',
          'Hasil alam dari kedua wilayah saling melengkapi kebutuhan masyarakat Nusantara.',
        ],
    contrastSummary: same
      ? `Pilih dua wilayah berbeda untuk membandingkan perbedaan mata pencaharian antara ${left.shortLabel} dan wilayah lain.`
      : `${left.shortLabel} mengandalkan ${left.naturalProducts[0].toLowerCase()}, sedangkan ${right.shortLabel} mengandalkan ${right.naturalProducts[0].toLowerCase()}.`,
  };
}

export function buildAnalysisExportPayload(card: StudentAnalysisCard) {
  return {
    module_id: 'IPAS-SD5-LETAK-INDONESIA-2D',
    exported_at: new Date().toISOString(),
    student_analysis_card: {
      student_name: card.studentName.trim() || 'Penjelajah Nusantara',
      my_region_terrain: card.myRegionTerrain,
      observed_impacts: {
        livelihood: card.livelihoodFocus,
        culture_food: card.cultureFoodFocus,
        transport: card.transportFocus,
      },
    },
  };
}
