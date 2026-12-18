import { describe, expect, it } from 'vitest';
import {
  ASSET_PATHS,
  BIODIVERSITY_ITEMS,
  DEFAULT_ANALYSIS_CARD,
  LIFE_ASPECTS,
  NEIGHBOR_PINS,
  QUICK_JUMP_REGIONS,
  TERRAIN_ZONES,
} from '../../data/nusalabData';
import { evaluateMonsoon, getAstronomicalVsGeographicComparison } from '../geoClimateEngine';
import { buildAnalysisExportPayload, compareTwoTerrains } from '../terrainEngine';

describe('NusaLab 2D Engines & Data', () => {
  it('evaluates West Monsoon (rainy season) for Oct-Mar and East Monsoon (dry season) for Apr-Sep', () => {
    const jan = evaluateMonsoon(0);
    const dec = evaluateMonsoon(11);
    const jul = evaluateMonsoon(6);
    const aug = evaluateMonsoon(7);

    expect(jan.seasonType).toBe('hujan');
    expect(jan.windName).toBe('Angin Muson Barat');
    expect(dec.seasonType).toBe('hujan');
    expect(jan.rainfallPct).toBeGreaterThan(jul.rainfallPct);

    expect(jul.seasonType).toBe('kemarau');
    expect(jul.windName).toBe('Angin Muson Timur');
    expect(aug.seasonType).toBe('kemarau');
    expect(aug.sunlightPct).toBeGreaterThan(jan.sunlightPct);
  });

  it('provides clear astronomical vs geographic anti-misconception comparison', () => {
    const cmp = getAstronomicalVsGeographicComparison();
    expect(cmp.astronomical.coords).toContain('6° LU');
    expect(cmp.astronomical.coords).toContain('141° BT');
    expect(cmp.geographic.coords).toContain('Asia');
    expect(cmp.geographic.coords).toContain('Australia');
  });

  it('compares two different terrains cleanly and highlights differences', () => {
    const diff = compareTwoTerrains('pesisir_laut', 'dataran_tinggi');
    expect(diff.left.id).toBe('pesisir_laut');
    expect(diff.right.id).toBe('dataran_tinggi');
    expect(diff.contrastSummary).toContain('Pesisir & Laut');
    expect(diff.contrastSummary).toContain('Dataran Tinggi');

    const same = compareTwoTerrains('dataran_rendah', 'dataran_rendah');
    expect(same.contrastSummary).toContain('Pilih dua wilayah berbeda');
  });

  it('builds PRD-compliant export JSON payload without quiz/score fields', () => {
    const payload = buildAnalysisExportPayload({
      ...DEFAULT_ANALYSIS_CARD,
      studentName: 'Bima',
    });
    expect(payload.module_id).toBe('IPAS-SD5-LETAK-INDONESIA-2D');
    expect(payload.student_analysis_card.student_name).toBe('Bima');
    expect(payload.student_analysis_card.observed_impacts.livelihood.length).toBeGreaterThan(5);
  });

  it('contains complete PRD datasets and non-SVG Nano Banana 3 asset paths', () => {
    expect(QUICK_JUMP_REGIONS).toHaveLength(6);
    expect(NEIGHBOR_PINS).toHaveLength(10); // 3 darat + 7 laut
    expect(BIODIVERSITY_ITEMS).toHaveLength(6);
    expect(TERRAIN_ZONES).toHaveLength(5);
    expect(LIFE_ASPECTS).toHaveLength(4);

    const allPaths = [
      ASSET_PATHS.planetEarth,
      ASSET_PATHS.mapBase,
      ASSET_PATHS.mapMaritim,
      ASSET_PATHS.mapKhatulistiwa,
      ASSET_PATHS.zamrudNormal,
      ASSET_PATHS.zamrudHujan,
      ASSET_PATHS.zamrudKemarau,
      ...Object.values(ASSET_PATHS.elemen),
      ...BIODIVERSITY_ITEMS.map((b) => b.assetPath),
      ...TERRAIN_ZONES.flatMap((t) => [t.dioramaPath, t.professionCutoutPath]),
      ...LIFE_ASPECTS.map((a) => a.cutoutPath),
    ];

    for (const p of allPaths) {
      expect(p.endsWith('.png')).toBe(true);
      expect(p.endsWith('.svg')).toBe(false);
    }
  });
});
