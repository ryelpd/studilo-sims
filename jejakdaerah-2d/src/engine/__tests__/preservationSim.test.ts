import { describe, expect, it } from 'vitest';
import {
  CULTURAL_ITEMS,
  DEFAULT_STORYBOARD,
  HISTORICAL_SITES,
  PRESERVATION_SCENES,
  REGION_PRESETS,
  TIMELINE_SCENARIOS,
} from '../../data/heritagePresets';
import { simulatePreservation } from '../preservationSim';

describe('JejakDaerah 2D — Preservation 30-Year Engine', () => {
  it('stays well preserved when actively cared for over 30 years', () => {
    const start = simulatePreservation({
      mode: 'dijaga',
      year: 0,
      kesadaranMasyarakat: 85,
      perawatanRutin: 85,
      dokumentasiSekolah: 80,
    });
    const end = simulatePreservation({
      mode: 'dijaga',
      year: 30,
      kesadaranMasyarakat: 85,
      perawatanRutin: 85,
      dokumentasiSekolah: 80,
    });

    expect(start.kelestarianIndex).toBeGreaterThanOrEqual(70);
    expect(end.kelestarianIndex).toBeGreaterThan(start.kelestarianIndex);
    expect(end.status).toBe('terawat');
    expect(end.decayRatio).toBeLessThan(0.2);
    expect(end.milestones).toHaveLength(4);
  });

  it('degrades significantly when neglected over 30 years', () => {
    const y10 = simulatePreservation({
      mode: 'diabaikan',
      year: 10,
      kesadaranMasyarakat: 20,
      perawatanRutin: 20,
      dokumentasiSekolah: 20,
    });
    const y30 = simulatePreservation({
      mode: 'diabaikan',
      year: 30,
      kesadaranMasyarakat: 20,
      perawatanRutin: 20,
      dokumentasiSekolah: 20,
    });

    expect(y30.kelestarianIndex).toBeLessThan(y10.kelestarianIndex);
    expect(y30.kelestarianIndex).toBeLessThan(40);
    expect(y30.status).toBe('terancam');
    expect(y30.decayRatio).toBeGreaterThan(0.7);
  });

  it('clamps extreme out-of-range inputs safely within [0, 100]', () => {
    const res = simulatePreservation({
      mode: 'dijaga',
      year: 999,
      kesadaranMasyarakat: 500,
      perawatanRutin: -50,
      dokumentasiSekolah: 120,
    });
    expect(res.year).toBe(30);
    expect(res.kelestarianIndex).toBeGreaterThanOrEqual(0);
    expect(res.kelestarianIndex).toBeLessThanOrEqual(100);
    expect(res.decayRatio).toBeGreaterThanOrEqual(0);
    expect(res.decayRatio).toBeLessThanOrEqual(1);
  });
});

describe('JejakDaerah 2D — PRD Data Completeness', () => {
  it('contains all 6 Nusantara regional presets and sites across 3 historical eras', () => {
    expect(REGION_PRESETS).toHaveLength(6);
    const regionIds = new Set(HISTORICAL_SITES.map((s) => s.regionId));
    expect(regionIds.size).toBe(6);

    const eras = new Set(HISTORICAL_SITES.map((s) => s.era));
    expect(eras.has('kerajaan')).toBe(true);
    expect(eras.has('kolonial')).toBe(true);
    expect(eras.has('tradisional')).toBe(true);
  });

  it('covers both tangible and intangible cultural items across all 6 regions, 4 timeline scenarios, 3 preservation scenes, and 4 storyboard panels', () => {
    expect(CULTURAL_ITEMS).toHaveLength(24);
    expect(CULTURAL_ITEMS.filter((c) => c.category === 'benda')).toHaveLength(12);
    expect(CULTURAL_ITEMS.filter((c) => c.category === 'tak_benda')).toHaveLength(12);
    expect(new Set(CULTURAL_ITEMS.map((c) => c.regionId)).size).toBe(6);
    expect(TIMELINE_SCENARIOS).toHaveLength(4);
    expect(PRESERVATION_SCENES).toHaveLength(3);
    expect(DEFAULT_STORYBOARD.panels).toHaveLength(4);
    expect(DEFAULT_STORYBOARD.panels.map((p) => p.stage)).toEqual([
      'Kenalan',
      'Keistimewaan',
      'Tantangan',
      'Aksiku',
    ]);
  });
});
