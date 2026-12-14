import { describe, expect, it } from 'vitest';
import {
  afterAdd,
  behaviour,
  capGrams,
  classify,
  emptySim,
  profile,
  saturation,
  settledSim,
  settleTime95,
  step,
  tyndall,
  zeroAmounts,
  type Cfg,
  type MatId,
  type Medium,
  type Sim,
} from './campuran';

const cfgOf = (medium: Medium, sdm: Partial<Record<MatId, number>>): Cfg => ({ medium, sdm: { ...zeroAmounts(), ...sdm } });

/** pour everything in, then stir for `stirS` real seconds (sim = real) */
function stirred(cfg: Cfg, stirS = 3): Sim {
  let sim = emptySim();
  for (const [id, n] of Object.entries(cfg.sdm)) if (n > 0) sim = afterAdd({ ...cfg, sdm: { ...cfg.sdm, [id]: 0 } }, sim, id as MatId, n);
  for (let i = 0; i < stirS * 60; i++) sim = step(cfg, sim, 1 / 60, true);
  return sim;
}
function wait(cfg: Cfg, sim: Sim, seconds: number, dt = 0.25): Sim {
  for (let t = 0; t < seconds; t += dt) sim = step(cfg, sim, dt, false);
  return sim;
}

describe('material properties per medium', () => {
  it('salt and sugar dissolve in water but not in oil', () => {
    expect(behaviour('garam', 'air').larut).toBe(1);
    expect(behaviour('gula', 'air').ukuran).toBe('molekul');
    expect(behaviour('garam', 'minyak').larut).toBe(0);
    expect(behaviour('garam', 'minyak').arah).toBe('endap');
  });
  it('oil floats on water and mixes with oil', () => {
    const b = behaviour('minyak', 'air');
    expect(b.arah).toBe('apung');
    expect(b.cairan).toBe(true);
    expect(behaviour('minyak', 'minyak').larut).toBe(1);
  });
  it('water-based liquids sink in oil as their own layer', () => {
    expect(behaviour('sirup', 'minyak')).toMatchObject({ arah: 'endap', cairan: true });
    expect(behaviour('susu', 'minyak')).toMatchObject({ arah: 'endap', cairan: true });
  });
  it('particle size classes in water', () => {
    expect(behaviour('susu', 'air').ukuran).toBe('koloid');
    expect(behaviour('pasir', 'air').ukuran).toBe('kasar');
    expect(behaviour('kopi', 'air').ukuran).toBe('kasar');
    expect(behaviour('sirup', 'air').ukuran).toBe('molekul');
  });
  it('settling speed: sand ≪ coffee ≪ flour', () => {
    expect(settleTime95('pasir', 'air')).toBeLessThan(settleTime95('kopi', 'air'));
    expect(settleTime95('kopi', 'air')).toBeLessThan(settleTime95('tepung', 'air'));
  });
});

describe('saturation in 200 mL water (25 °C)', () => {
  it('limits are ~72 g salt and ~400 g sugar', () => {
    expect(capGrams('garam', 'air')).toBeCloseTo(72);
    expect(capGrams('gula', 'air')).toBeCloseTo(400);
  });
  it('status tak jenuh / jenuh / lewat jenuh', () => {
    expect(saturation('garam', 'air', 2).status).toBe('tak jenuh'); // 30 g
    expect(saturation('garam', 'air', 4.8).status).toBe('jenuh'); // 72 g
    const over = saturation('garam', 'air', 6); // 90 g
    expect(over.status).toBe('lewat jenuh');
    expect(over.excessG).toBeCloseTo(18);
    expect(over.conc).toBeCloseTo(36);
    expect(saturation('gula', 'air', 32).status).toBe('jenuh'); // 400 g
  });
  it('insoluble or miscible materials have no limit', () => {
    expect(saturation('pasir', 'air', 3).status).toBe('tidak larut');
    expect(saturation('sirup', 'air', 3).status).toBe('bercampur');
    expect(saturation('kopi', 'air', 3).status).toBe('sebagian larut');
    expect(saturation('garam', 'minyak', 3).status).toBe('tidak larut');
  });
});

describe('classification', () => {
  it('water alone is a pure substance', () => {
    expect(classify(cfgOf('air', {})).golongan).toBe('zat murni');
  });
  it('salt, sugar, syrup water → homogeneous true solution', () => {
    for (const id of ['garam', 'gula', 'sirup'] as MatId[]) {
      const c = classify(cfgOf('air', { [id]: 2 }));
      expect(c.golongan).toBe('homogen');
      expect(c.jenis).toBe('larutan');
    }
  });
  it('milk → colloid', () => {
    const c = classify(cfgOf('air', { susu: 2 }));
    expect(c.jenis).toBe('koloid');
    expect(c.ukuran).toBe('koloid');
  });
  it('sand, coffee, flour → heterogeneous suspension', () => {
    for (const id of ['pasir', 'kopi', 'tepung'] as MatId[]) {
      const c = classify(cfgOf('air', { [id]: 1 }));
      expect(c.golongan).toBe('heterogen');
      expect(c.jenis).toBe('suspensi');
    }
  });
  it('oil + water → two layers', () => {
    expect(classify(cfgOf('air', { minyak: 3 })).jenis).toBe('dua lapisan');
    expect(classify(cfgOf('minyak', { minyak: 3 })).golongan).toBe('homogen');
  });
  it('over-saturated salt water is heterogeneous (crystals settle)', () => {
    const c = classify(cfgOf('air', { garam: 6 }));
    expect(c.golongan).toBe('heterogen');
    expect(c.endapanKristal).toBe(true);
  });
  it('salt in oil does not dissolve', () => {
    expect(classify(cfgOf('minyak', { garam: 1 })).jenis).toBe('suspensi');
  });
});

describe('dynamics', () => {
  it('stirring dissolves salt up to the limit; the excess settles as crystals', () => {
    const cfg = cfgOf('air', { garam: 6 });
    let sim = stirred(cfg, 4);
    expect(sim.dissolved.garam).toBeCloseTo(72, 0);
    sim = wait(cfg, sim, 30);
    const pf = profile(cfg, sim);
    expect(pf.sediment.ids).toContain('garam');
    expect(pf.sediment.y1).toBeGreaterThan(0);
  });
  it('without stirring salt dissolves slowly', () => {
    const cfg = cfgOf('air', { garam: 2 });
    const sim = wait(cfg, afterAdd(cfgOf('air', {}), emptySim(), 'garam', 2), 10);
    expect(sim.dissolved.garam).toBeLessThan(30 * 0.3);
  });
  it('after 10 s sand has settled, coffee and flour have not', () => {
    const cfg = cfgOf('air', { pasir: 1, kopi: 1, tepung: 1 });
    const sim = wait(cfg, stirred(cfg), 10);
    expect(sim.susp.pasir).toBeLessThan(0.01);
    expect(sim.susp.kopi).toBeGreaterThan(0.85);
    expect(sim.susp.tepung).toBeGreaterThan(0.95);
  });
  it('oil separates into a top layer', () => {
    const cfg = cfgOf('air', { minyak: 3 });
    const sim = wait(cfg, stirred(cfg), 60);
    const pf = profile(cfg, sim);
    expect(pf.topLayer.ids).toEqual(['minyak']);
    expect(1 - pf.topLayer.y0).toBeCloseTo(45 / 245, 2);
  });
  it('settledSim reaches equilibrium', () => {
    const sim = settledSim(cfgOf('air', { gula: 4, pasir: 1 }));
    expect(sim.dissolved.gula).toBeCloseTo(50);
    expect(sim.susp.pasir).toBe(0);
  });
});

describe('Tyndall test (beam at mid-height)', () => {
  const mid = 0.5;
  it('true solutions: beam invisible', () => {
    for (const id of ['garam', 'gula', 'sirup'] as MatId[]) {
      const cfg = cfgOf('air', { [id]: 2 });
      expect(tyndall(cfg, stirred(cfg), mid).verdict).toBe("larutan");
    }
  });
  it('milk: visible beam path (colloid)', () => {
    const cfg = cfgOf('air', { susu: 1 });
    const r = tyndall(cfg, wait(cfg, stirred(cfg), 120), mid);
    expect(r.verdict).toBe('koloid');
    expect(r.glow).toBeGreaterThan(0.3);
  });
  it('diluted flour scatters like a colloid; a lot of stirred flour is a suspension', () => {
    const dilute = cfgOf('air', { tepung: 1 });
    expect(tyndall(dilute, stirred(dilute), mid).verdict).toBe('koloid');
    const thick = cfgOf('air', { tepung: 4 });
    expect(tyndall(thick, stirred(thick), mid).verdict).toBe('suspensi');
  });
  it('stirred coffee or sand: scattered / blocked (suspension)', () => {
    for (const id of ['kopi', 'pasir'] as MatId[]) {
      const cfg = cfgOf('air', { [id]: 1 });
      const r = tyndall(cfg, stirred(cfg), mid);
      expect(r.verdict).toBe('suspensi');
      expect(r.transmit).toBeLessThan(0.3);
    }
  });
  it('settled sand: clear water above, beam invisible', () => {
    const cfg = cfgOf('air', { pasir: 1 });
    expect(tyndall(cfg, wait(cfg, stirred(cfg), 20), mid).verdict).toBe('larutan');
  });
  it('beam in the sediment is blocked', () => {
    const cfg = cfgOf('air', { pasir: 4 });
    const r = tyndall(cfg, settledSim(cfg), 0.02);
    expect(r.where).toBe('endapan');
    expect(r.transmit).toBeLessThan(0.01);
  });
});
