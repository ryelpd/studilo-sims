import { describe, expect, it } from 'vitest';
import { COMPOUNDS } from '../data/senyawa';
import { ELEMENTS } from '../chem/elements';
import { BALL_K, buildMolecule, co2Level, compositionOf, formulaTokens, formulaUnicode, parseFormula, simplestRatio, trayLayout, warmingC, wrapText } from './senyawa';

describe('parseFormula', () => {
  it('counts repeated elements', () => {
    expect(parseFormula('CH3COOH')).toEqual({ C: 2, H: 4, O: 2 });
    expect(parseFormula('NaHCO3')).toEqual({ Na: 1, H: 1, C: 1, O: 3 });
    expect(parseFormula('C12H22O11')).toEqual({ C: 12, H: 22, O: 11 });
  });
});

describe('compound structures', () => {
  for (const c of COMPOUNDS) {
    it(`${c.id}: atoms match ${c.formula}`, () => {
      const m = buildMolecule(c.structure);
      expect(compositionOf(m)).toEqual(parseFormula(c.formula));
      // every element in the formula appears in the display order exactly once
      expect([...c.order].sort()).toEqual(Object.keys(parseFormula(c.formula)).sort());
    });
    it(`${c.id}: atoms do not overlap badly`, () => {
      const m = buildMolecule(c.structure);
      for (let i = 0; i < m.atoms.length; i++)
        for (let j = i + 1; j < m.atoms.length; j++) {
          const a = m.atoms[i];
          const b = m.atoms[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          const rr = (ELEMENTS[a.el].r + ELEMENTS[b.el].r) * BALL_K;
          expect(d, `${c.id} atoms ${i}/${j}`).toBeGreaterThan(rr * 1.05);
        }
    });
    it(`${c.id}: bonds reference existing atoms`, () => {
      const m = buildMolecule(c.structure);
      for (const [a, b] of m.bonds) {
        expect(a).toBeLessThan(m.atoms.length);
        expect(b).toBeLessThan(m.atoms.length);
      }
    });
  }
  it('sucrose has 45 atoms', () => {
    expect(buildMolecule(COMPOUNDS.find((c) => c.id === 'gula')!.structure).atoms).toHaveLength(45);
  });
});

describe('ratios & formula text', () => {
  it('simplifies ratios', () => {
    expect(simplestRatio([2, 1])).toEqual([2, 1]);
    expect(simplestRatio([2, 4, 2])).toEqual([1, 2, 1]);
    expect(simplestRatio([12, 22, 11])).toEqual([12, 22, 11]);
  });
  it('renders subscripts', () => {
    expect(formulaUnicode('C12H22O11')).toBe('C₁₂H₂₂O₁₁');
    expect(formulaUnicode('Na+')).toBe('Na⁺');
    expect(formulaTokens('H2O')).toEqual([{ t: 'H' }, { t: '2', sub: true }, { t: 'O' }]);
    expect(formulaTokens('Cl−')).toEqual([{ t: 'Cl' }, { t: '−', sup: true }]);
  });
});

describe('tray layout', () => {
  it('gives every atom a slot inside the box and one label per element', () => {
    const m = buildMolecule(COMPOUNDS.find((c) => c.id === 'gula')!.structure);
    const box = { x: 0, y: 0, w: 600, h: 280 };
    const { slots, rows } = trayLayout(m.atoms, ['C', 'H', 'O'], box, (el) => ELEMENTS[el].r * 20, 90);
    expect(slots).toHaveLength(45);
    expect(rows.map((r) => [r.el, r.count])).toEqual([
      ['C', 12],
      ['H', 22],
      ['O', 11],
    ]);
    for (const s of slots) {
      expect(s.x).toBeGreaterThan(box.x);
      expect(s.x).toBeLessThan(box.x + box.w);
      expect(s.y).toBeGreaterThan(box.y);
      expect(s.y).toBeLessThan(box.y + box.h);
    }
  });
});

describe('CO₂ cause–effect', () => {
  it('classifies levels', () => {
    expect(co2Level(180)).toBe('rendah');
    expect(co2Level(280)).toBe('seimbang');
    expect(co2Level(420)).toBe('meningkat');
    expect(co2Level(600)).toBe('berlebih');
  });
  it('warming is zero at pre-industrial and ~3 °C per doubling', () => {
    expect(warmingC(280)).toBeCloseTo(0);
    expect(warmingC(560)).toBeCloseTo(3);
    expect(warmingC(140)).toBeCloseTo(-3);
  });
});

describe('wrapText', () => {
  it('keeps lines under the width', () => {
    const lines = wrapText('Satu dua tiga empat lima enam tujuh delapan sembilan sepuluh', 120, 20);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(l.length * 20 * 0.52).toBeLessThanOrEqual(120 + 20 * 0.52 * 10);
  });
});
