import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LAB,
  PRESETS,
  PRESET_ORDER,
  THERMO,
  curve,
  deltaT,
  eqVolume,
  flaskColor,
  heatFlow,
  lensCounts,
  phAt,
  presetStatus,
  progressAt,
  residue,
  tempAt,
  zoneOf,
  DONE_T,
} from './netral';
import { countAtoms } from '../components/chem/Formula';

describe('3A titrasi HCl + NaOH', () => {
  it('equivalence volume 25,0 mL for 25 mL 0,1 M HCl + 0,1 M NaOH', () => {
    expect(eqVolume(DEFAULT_LAB)).toBeCloseTo(25, 6);
  });
  it('matches the PRD titration log', () => {
    expect(phAt('lab', 0)).toBeCloseTo(1.0, 2);
    expect(phAt('lab', 25)).toBeCloseTo(7.0, 2);
    expect(phAt('lab', 35)).toBeCloseTo(12.2, 1);
  });
  it('is monotonic with a sharp jump at the equivalence point', () => {
    const pts = curve('lab', 50);
    for (let i = 1; i < pts.length; i++) expect(pts[i][1]).toBeGreaterThanOrEqual(pts[i - 1][1] - 1e-9);
    const jump = phAt('lab', 25.1) - phAt('lab', 24.9);
    expect(jump).toBeGreaterThan(5);
    // halfway: [H+] = 1,25 mmol / 37,5 mL
    expect(phAt('lab', 12.5)).toBeCloseTo(-Math.log10(1.25 / 37.5), 3);
  });
  it('follows the concentrations', () => {
    expect(eqVolume({ acidM: 0.1, acidMl: 25, baseM: 0.2 })).toBeCloseTo(12.5, 6);
    expect(phAt('lab', 12.5, { acidM: 0.1, acidMl: 25, baseM: 0.2 })).toBeCloseTo(7, 2);
  });
  it('zones', () => {
    expect(zoneOf(10, 25)).toBe('asam');
    expect(zoneOf(25, 25)).toBe('lonjakan');
    expect(zoneOf(30, 25)).toBe('basa');
  });
  it('bromothymol: yellow → green → blue', () => {
    expect(flaskColor('lab', phAt('lab', 0)).name).toBe('kuning');
    expect(flaskColor('lab', 7).name).toBe('hijau');
    expect(flaskColor('lab', phAt('lab', 35)).name).toBe('biru');
  });
});

describe('3A preset kontekstual', () => {
  it('start at their sample pH and pass pH 7 at the equivalence dose', () => {
    for (const id of PRESET_ORDER.filter((p) => p !== 'lab')) {
      const p = PRESETS[id];
      expect(phAt(id, 0)).toBeCloseTo(p.ph0, 2);
      expect(phAt(id, p.eqDose)).toBeCloseTo(7, 2);
    }
  });
  it('weak / sparingly soluble bases level off (no strongly basic overshoot)', () => {
    expect(phAt('dolomit', 4)).toBeCloseTo(8.3, 5);
    expect(phAt('antasida', 4)).toBeLessThanOrEqual(8.5);
    expect(residue('antasida', 3)).toBeCloseTo(1, 6);
    expect(residue('antasida', 1)).toBe(0);
  });
  it('soil recovers between pH 5,5 and 7,5', () => {
    expect(presetStatus('dolomit', phAt('dolomit', 0)).level).toBe('buruk');
    expect(presetStatus('dolomit', phAt('dolomit', 2)).level).toBe('baik');
  });
  it('lens counts conserve the acid units', () => {
    const c = lensCounts('lab', 0.5);
    expect(c.h + c.water).toBe(14);
    const d = lensCounts('lab', 1.5);
    expect(d.h).toBe(0);
    expect(d.base).toBe(7);
  });
  it('balanced equations', () => {
    for (const id of PRESET_ORDER) {
      const p = PRESETS[id];
      const sum = (terms: typeof p.reactants) => {
        const acc: Record<string, number> = {};
        for (const t of terms) for (const [el, n] of Object.entries(countAtoms(t.f))) acc[el] = (acc[el] ?? 0) + n * (t.coef ?? 1);
        return acc;
      };
      expect(sum(p.reactants)).toEqual(sum(p.products));
    }
  });
});

describe('3B eksoterm & endoterm', () => {
  it('NaOH(s) 6,4 g in 100 g water: 25 → 42 °C, heat flows system → surroundings', () => {
    const r = THERMO.naoh;
    expect(T(r, r.mass)).toBeCloseTo(42, 0);
    expect(heatFlow(r)).toBe('system_to_surroundings');
  });
  it('neutralisation 0,125 mol: 25 → 42 °C', () => {
    expect(T(THERMO.netralisasi, THERMO.netralisasi.mass)).toBeCloseTo(42, 0);
  });
  it('NH4NO3 18,2 g and urea 22,8 g: 25 → 11 °C, heat flows surroundings → system', () => {
    expect(T(THERMO.nh4no3, THERMO.nh4no3.mass)).toBeCloseTo(11, 0);
    expect(T(THERMO.urea, THERMO.urea.mass)).toBeCloseTo(11, 0);
    expect(heatFlow(THERMO.nh4no3)).toBe('surroundings_to_system');
    expect(deltaT(THERMO.nh4no3, 10)).toBeLessThan(0);
  });
  it('temperature rises smoothly and settles', () => {
    expect(progressAt(0)).toBe(0);
    expect(tempAt(THERMO.naoh, 6.4, 1)).toBeLessThan(tempAt(THERMO.naoh, 6.4, 3));
    expect(progressAt(DONE_T)).toBeCloseTo(0.995, 3);
  });
});

function T(r: (typeof THERMO)[keyof typeof THERMO], g: number) {
  return 25 + deltaT(r, g);
}
