import { describe, expect, it } from 'vitest';
import { CASES, METHODS, caseById } from '../data/pemisahan';
import {
  chromatogram,
  evaluate,
  evaluationMatrix,
  evaporationAt,
  filterOutput,
  filtrationAt,
  initDistill,
  magnetAt,
  oralitState,
  predictVerdict,
  receiverPurity,
  riverState,
  rfOf,
  smogState,
  stepDistill,
  sumMl,
  type DistillState,
} from './pemisahan';

const run = (id: Parameters<typeof caseById>[0], seconds = 40) => {
  const c = caseById(id);
  let s: DistillState = initDistill(c);
  const temps: number[] = [];
  for (let i = 0; i < seconds * 20 && !s.done; i++) {
    s = stepDistill(s, c, 0.05, true);
    temps.push(s.T);
  }
  return { s, temps };
};

describe('evaluation (data-driven)', () => {
  it('filtrasi on air laut asin is not effective', () => {
    const e = evaluate('air_laut_asin', 'filtrasi');
    expect(e.verdict).toBe('Tidak efektif');
    expect(e.reason).toMatch(/pori/);
  });
  it('destilasi on air + alkohol is effective', () => {
    expect(evaluate('air_alkohol', 'destilasi').verdict).toBe('Efektif');
  });
  it('magnetik on besi + pasir is effective', () => {
    const e = evaluate('besi_pasir', 'magnetik');
    expect(e.verdict).toBe('Efektif');
    expect(e.recommended).toBe(true);
  });
  it('evaporasi recovers salt crystals from sea water', () => {
    expect(evaluate('air_laut_asin', 'evaporasi').recovered).toMatch(/NaCl/);
  });
  it('kromatografi separates the marker ink', () => {
    expect(evaluate('tinta_spidol', 'kromatografi').verdict).toBe('Efektif');
  });

  it('5×5 matrix: every cell has a verdict, a reason and each case has an effective recommended method', () => {
    const m = evaluationMatrix();
    expect(Object.keys(m)).toHaveLength(5);
    for (const c of CASES) {
      expect(Object.keys(m[c.mixture_id])).toHaveLength(5);
      for (const meth of METHODS) {
        const e = evaluate(c.mixture_id, meth.id);
        expect(['Efektif', 'Tidak efektif', 'Sebagian']).toContain(e.verdict);
        expect(e.reason.length).toBeGreaterThan(20);
        if (e.verdict === 'Efektif') expect(c.separation_compatibility[meth.id].target_recovered).toBeTruthy();
      }
      expect(c.recommended.length).toBeGreaterThan(0);
      for (const r of c.recommended) expect(m[c.mixture_id][r]).toBe('Efektif');
    }
    expect(m).toEqual({
      air_keruh: { filtrasi: 'Efektif', evaporasi: 'Sebagian', destilasi: 'Efektif', kromatografi: 'Tidak efektif', magnetik: 'Tidak efektif' },
      air_laut_asin: { filtrasi: 'Tidak efektif', evaporasi: 'Efektif', destilasi: 'Efektif', kromatografi: 'Tidak efektif', magnetik: 'Tidak efektif' },
      air_alkohol: { filtrasi: 'Tidak efektif', evaporasi: 'Tidak efektif', destilasi: 'Efektif', kromatografi: 'Tidak efektif', magnetik: 'Tidak efektif' },
      tinta_spidol: { filtrasi: 'Tidak efektif', evaporasi: 'Sebagian', destilasi: 'Sebagian', kromatografi: 'Efektif', magnetik: 'Tidak efektif' },
      besi_pasir: { filtrasi: 'Tidak efektif', evaporasi: 'Tidak efektif', destilasi: 'Tidak efektif', kromatografi: 'Tidak efektif', magnetik: 'Efektif' },
    });
  });

  it('the data table agrees with a rule-based prediction from component properties', () => {
    for (const c of CASES) for (const meth of METHODS) expect([c.mixture_id, meth.id, predictVerdict(c.components, meth.id)]).toEqual([c.mixture_id, meth.id, evaluate(c.mixture_id, meth.id).verdict]);
  });
});

describe('simple distillation', () => {
  it('ethanol (78 °C) distils first and the thermometer plateaus near 78 °C', () => {
    const { s, temps } = run('air_alkohol');
    expect(s.done).toBe(true);
    const plateau = temps.filter((T) => T >= 77 && T <= 85).length;
    expect(plateau).toBeGreaterThan(40);
    expect(Math.max(...temps)).toBeLessThan(90);
    const p = receiverPurity(s);
    expect(p.formula).toBe('C₂H₅OH');
    expect(p.purity).toBeGreaterThan(0.8);
    expect(p.purity).toBeLessThan(1);
  });
  it('sea water gives pure water in the receiver and leaves the salt behind', () => {
    const { s, temps } = run('air_laut_asin');
    expect(s.done).toBe(true);
    expect(Math.max(...temps)).toBeCloseTo(100, 5);
    expect(Object.keys(s.receiver)).toEqual(['H₂O']);
    expect(s.receiver['H₂O']).toBeGreaterThan(80);
  });
  it('iron + sand: nothing boils, nothing is collected', () => {
    const { s } = run('besi_pasir');
    expect(sumMl(s.receiver)).toBe(0);
    expect(s.T).toBeLessThan(50);
  });
  it('without the flame the vapour cools and nothing distils', () => {
    const c = caseById('air_laut_asin');
    let s = { ...initDistill(c), T: 90 };
    for (let i = 0; i < 20; i++) s = stepDistill(s, c, 0.1, false);
    expect(s.T).toBeLessThan(90);
    expect(sumMl(s.receiver)).toBe(0);
  });
  it('conserves volume', () => {
    const { s } = run('air_alkohol');
    expect(sumMl(s.flask) + sumMl(s.receiver)).toBeCloseTo(100, 6);
  });
});

describe('other processes', () => {
  it('filtration: muddy water gives a clear filtrate and a residue; salt water stays the same colour', () => {
    const k = filtrationAt(caseById('air_keruh'), 1);
    expect(k.filtrateClear).toBe(true);
    expect(k.residue).toBe(1);
    const l = filtrationAt(caseById('air_laut_asin'), 1);
    expect(l.residue).toBe(0);
    expect(l.filtrateColor).toBe(caseById('air_laut_asin').liquid);
  });
  it('evaporation: sea water dries to salt crystals, alcohol + water leaves nothing', () => {
    const e = evaporationAt(caseById('air_laut_asin'), 1);
    expect(e.level).toBeLessThan(0.01);
    expect(e.residueKind).toBe('kristal');
    expect(e.residue).toBeGreaterThan(0.99);
    expect(evaporationAt(caseById('air_alkohol'), 1).residue).toBe(0);
  });
  it('chromatography: bands rise in Rf order and Rf is recovered from distances', () => {
    const { front, bands } = chromatogram(caseById('tinta_spidol'), 1);
    expect(front).toBeGreaterThan(0.9);
    const sorted = [...bands].sort((a, b) => b.pos - a.pos).map((b) => b.name);
    expect(sorted[0]).toMatch(/kuning/);
    expect(sorted[2]).toMatch(/biru/);
    for (const b of bands) expect(rfOf(b.pos, front)).toBeCloseTo(b.rf, 6);
    expect(chromatogram(caseById('besi_pasir'), 1).bands).toHaveLength(0);
  });
  it('magnet lifts the iron only when there is iron', () => {
    expect(magnetAt(caseById('besi_pasir'), 1).lifted).toBe(1);
    expect(magnetAt(caseById('air_laut_asin'), 1).lifted).toBe(0);
  });
});

describe('studi kasus models', () => {
  it('more river waste blocks light and oxygen; mitigation helps', () => {
    const clean = riverState(0, false, false);
    const dirty = riverState(90, false, false);
    const fixed = riverState(90, true, true);
    expect(clean.fish).toBe('Sehat');
    expect(dirty.light).toBeLessThan(clean.light / 3);
    expect(dirty.o2).toBeLessThan(3);
    expect(dirty.fish).toBe('Sekarat');
    expect(fixed.o2).toBeGreaterThan(dirty.o2);
    expect(fixed.light).toBeGreaterThan(dirty.light);
  });
  it('smog: particulate filter lowers PM2.5', () => {
    const a = smogState(60, 80, false, false);
    const b = smogState(60, 80, true, true);
    expect(b.pm25).toBeLessThan(a.pm25);
    expect(smogState(0, 0, false, false).category).toBe('Baik');
  });
  it('layered filter: every layer makes the water clearer', () => {
    const none = filterOutput({ kerikil: false, pasir: false, arang: false, ijuk: false });
    const all = filterOutput({ kerikil: true, pasir: true, arang: true, ijuk: true });
    expect(none.turbidity).toBe(1);
    expect(all.turbidity).toBeLessThan(0.3);
    expect(all.label).toBe('Jernih');
  });
  it('oralit: one sachet per 200 mL is right', () => {
    expect(oralitState(200).good).toBe(true);
    expect(oralitState(100).label).toBe('Terlalu pekat');
    expect(oralitState(400).label).toBe('Terlalu encer');
  });
});
