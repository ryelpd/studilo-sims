import { describe, expect, it } from 'vitest';
import { EMPTY_COUNTS, EMPTY_PLAN, EMPTY_TOGGLES, SCENARIOS, SCENARIO_IDS, cumulativeLoss, derive, diagnose, planNotes, scores, series, stateAt, usedTools, type Plan } from './conservation';

const plan = (p: Partial<{ toggles: Partial<Plan['toggles']>; pupuk: number; counts: Partial<Plan['counts']> }> = {}): Plan => ({
  toggles: { ...EMPTY_TOGGLES, ...p.toggles },
  pupuk: p.pupuk ?? 0,
  counts: { ...EMPTY_COUNTS, ...p.counts },
});

describe('initial scenarios', () => {
  it('Bulan 0 equals the scenario description', () => {
    for (const id of SCENARIO_IDS) {
      const s = stateAt(id, plan({ toggles: { kompos: true, dolomit: true }, pupuk: 100, counts: { cover: 3 } }), 0);
      const i = SCENARIOS[id].init;
      expect(s.pH).toBeCloseTo(i.pH, 6);
      expect(s.porosity).toBeCloseTo(i.porosity, 6);
      expect(s.humus).toBeCloseTo(i.humus, 6);
      expect(s.organisms).toBeCloseTo(i.organisms, 6);
    }
    expect(SCENARIOS.tandus.init.pH).toBe(4.8);
  });
  it('each problem plot starts unbalanced and is diagnosed', () => {
    for (const id of SCENARIO_IDS) {
      const sc = scores(stateAt(id, EMPTY_PLAN, 0), EMPTY_PLAN);
      expect(Math.min(sc.fisik, sc.kimia, sc.biologis)).toBeLessThan(45);
      expect(diagnose(id, stateAt(id, EMPTY_PLAN, 0)).some((n) => n.tone === 'bad')).toBe(true);
    }
  });
  it('scores stay within 0–100 for extreme plans', () => {
    const all = plan({ toggles: { terasering: true, drainase: true, mulsa: true, sampah: true, dolomit: true, kompos: true }, pupuk: 200, counts: { biopori: 10, cover: 6, legum: 4, cacing: 4 } });
    for (const id of SCENARIO_IDS)
      for (const p of [EMPTY_PLAN, all])
        for (const m of [0, 3, 12]) {
          const s = derive(id, p, m).scores;
          for (const v of [s.fisik, s.kimia, s.biologis]) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(100);
          }
        }
  });
});

describe('interventions', () => {
  it('dolomit raises acidic pH toward 6,5 without overshooting', () => {
    const p = plan({ toggles: { dolomit: true } });
    const m3 = stateAt('tandus', p, 3).pH;
    const m12 = stateAt('tandus', p, 12).pH;
    expect(m3).toBeGreaterThan(4.8);
    expect(m12).toBeGreaterThan(m3);
    expect(m12).toBeLessThanOrEqual(6.5);
    expect(m12).toBeGreaterThan(6);
  });
  it('dolomit on alkaline soil is flagged', () => {
    expect(planNotes('halaman', plan({ toggles: { dolomit: true } }), 12).some((n) => n.tone === 'warn' && /tidak masam/.test(n.text))).toBe(true);
  });
  it('fertiliser overdose harms organisms and the chemistry score', () => {
    const right = plan({ toggles: { kompos: true }, pupuk: 100 });
    const over = plan({ toggles: { kompos: true }, pupuk: 200 });
    const a = derive('tandus', right, 12);
    const b = derive('tandus', over, 12);
    expect(stateAt('tandus', over, 12).organisms).toBeLessThan(stateAt('tandus', right, 12).organisms);
    expect(stateAt('tandus', over, 12).pH).toBeLessThan(stateAt('tandus', right, 12).pH);
    expect(b.scores.kimia).toBeLessThan(a.scores.kimia);
    expect(planNotes('tandus', over, 12)[0].tone).toBe('bad');
  });
  it('terasering + cover crops cut soil loss on the slope by > 85%', () => {
    const before = derive('lereng', EMPTY_PLAN, 0).soilLoss;
    expect(before).toBeGreaterThan(50);
    const after = derive('lereng', plan({ toggles: { terasering: true }, counts: { cover: 3 } }), 12).soilLoss;
    expect(after).toBeLessThan(before * 0.15);
    // each alone helps less than the combination
    const terr = derive('lereng', plan({ toggles: { terasering: true } }), 12).soilLoss;
    const cov = derive('lereng', plan({ counts: { cover: 3 } }), 12).soilLoss;
    expect(after).toBeLessThan(terr);
    expect(after).toBeLessThan(cov);
  });
  it('doing nothing on the slope keeps eroding (cumulative loss grows, humus falls)', () => {
    expect(cumulativeLoss('lereng', EMPTY_PLAN, 12)).toBeGreaterThan(cumulativeLoss('lereng', EMPTY_PLAN, 3));
    expect(stateAt('lereng', EMPTY_PLAN, 12).humus).toBeLessThan(SCENARIOS.lereng.init.humus);
    const protectedLoss = cumulativeLoss('lereng', plan({ toggles: { terasering: true, mulsa: true } }), 12);
    expect(protectedLoss).toBeLessThan(cumulativeLoss('lereng', EMPTY_PLAN, 12) * 0.5);
  });
  it('biopori and compost open pores and remove ponding on compacted ground', () => {
    const d0 = derive('halaman', EMPTY_PLAN, 0);
    expect(d0.ponding).toBeGreaterThan(0.8);
    const p = plan({ toggles: { kompos: true, sampah: true }, counts: { biopori: 8, cacing: 2 } });
    const d12 = derive('halaman', p, 12);
    expect(stateAt('halaman', p, 12).porosity).toBeGreaterThan(SCENARIOS.halaman.init.porosity + 10);
    expect(d12.ponding).toBeLessThan(d0.ponding * 0.5);
  });
  it('picking up plastic and a filtered drain clean the yard and bring pH back from alkaline', () => {
    const p = plan({ toggles: { sampah: true, drainase: true } });
    const s = stateAt('halaman', p, 12);
    expect(s.contamination).toBeLessThan(SCENARIOS.halaman.init.contamination * 0.25);
    expect(s.pH).toBeLessThan(SCENARIOS.halaman.init.pH);
  });
  it('earthworms survive better once pH and food are fixed', () => {
    const worms = plan({ counts: { cacing: 3 } });
    const prepared = plan({ toggles: { dolomit: true, kompos: true }, counts: { cacing: 3 } });
    expect(stateAt('tandus', prepared, 12).organisms).toBeGreaterThan(stateAt('tandus', worms, 12).organisms + 15);
    expect(planNotes('tandus', worms, 12).some((n) => /Cacing sulit/.test(n.text))).toBe(true);
  });
  it('compost darkens the soil gradually (humus rises with time)', () => {
    const p = plan({ toggles: { kompos: true } });
    const h = [0, 3, 12].map((m) => stateAt('tandus', p, m).humus);
    expect(h[1]).toBeGreaterThan(h[0]);
    expect(h[2]).toBeGreaterThan(h[1]);
  });
  it('legumes add nitrogen (nutrients) without fertiliser', () => {
    expect(stateAt('tandus', plan({ counts: { legum: 3 } }), 12).nutrients).toBeGreaterThan(stateAt('tandus', EMPTY_PLAN, 12).nutrients + 5);
  });
  it('an integrated plan balances all three scores', () => {
    const p = plan({ toggles: { dolomit: true, kompos: true, mulsa: true }, pupuk: 100, counts: { biopori: 6, cover: 3, legum: 2, cacing: 2 } });
    const s = derive('tandus', p, 12).scores;
    expect(Math.min(s.fisik, s.kimia, s.biologis)).toBeGreaterThan(70);
    const traj = series('tandus', p).map((x) => x.derived.scores.biologis);
    expect(traj[12]).toBeGreaterThan(traj[0]);
  });
  it('terasering does not apply to flat land', () => {
    const a = stateAt('tandus', plan({ toggles: { terasering: true } }), 12);
    const b = stateAt('tandus', EMPTY_PLAN, 12);
    expect(a.erosionRes).toBeCloseTo(b.erosionRes, 6);
  });
  it('usedTools lists the chosen interventions in toolbox order', () => {
    expect(usedTools(plan({ toggles: { kompos: true, terasering: true }, pupuk: 80, counts: { cover: 1 } }))).toEqual(['terasering', 'pupuk', 'kompos', 'cover']);
  });
});
