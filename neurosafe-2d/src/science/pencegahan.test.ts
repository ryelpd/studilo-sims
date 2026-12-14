import { describe, expect, it } from 'vitest';
import {
  CONSEQUENCE_ICONS,
  DEFAULT_LEVELS,
  MAX_DEFLECT,
  MIN_DEFLECT,
  PILLARS,
  PILLAR_IDS,
  REFUSALS,
  RESPONSES,
  RISKS,
  RISK_IDS,
  SCENARIOS,
  TECHNIQUE,
  consequenceFlow,
  deflectChance,
  exposureByPillar,
  levelWord,
  outcomeOf,
  pillarGuardLoad,
  refusalsFor,
  rng,
  shieldReflection,
  shieldStrength,
  weakestPillars,
  type PillarLevels,
} from './pencegahan';

const all = (v: number) => Object.fromEntries(PILLAR_IDS.map((p) => [p, v])) as PillarLevels;

describe('pilar ketahanan diri', () => {
  it('has the 5 PRD pillars plus "Keterampilan Menolak & Percaya Diri"', () => {
    expect(PILLARS).toHaveLength(6);
    expect(PILLARS[5].name).toBe('Keterampilan Menolak & Percaya Diri');
    expect(new Set(PILLAR_IDS).size).toBe(6);
  });

  it('every risk guard weights sum to 1 and every pillar guards something', () => {
    for (const r of RISKS) {
      const sum = Object.values(r.guards).reduce((s, w) => s + (w ?? 0), 0);
      expect(sum).toBeCloseTo(1, 6);
    }
    const load = pillarGuardLoad();
    for (const p of PILLAR_IDS) expect(load[p]).toBeGreaterThan(0);
  });
});

describe('shieldStrength', () => {
  it('is 0 for empty, 1 for full, monotonic per pillar', () => {
    expect(shieldStrength(all(0))).toBe(0);
    expect(shieldStrength(all(1))).toBeCloseTo(1, 9);
    for (const p of PILLAR_IDS) {
      const lo = shieldStrength({ ...DEFAULT_LEVELS, [p]: 0.2 });
      const hi = shieldStrength({ ...DEFAULT_LEVELS, [p]: 0.8 });
      expect(hi).toBeGreaterThan(lo);
    }
  });

  it('a single weak pillar pulls the shield below the plain mean (weakest link)', () => {
    const lv = { ...all(1), menolak: 0 };
    const mean = 5 / 6;
    expect(shieldStrength(lv)).toBeLessThan(mean);
  });

  it('clamps out-of-range and NaN input', () => {
    expect(shieldStrength({ ...all(2) })).toBeCloseTo(1, 9);
    expect(shieldStrength({ ...all(0.5), literasi: Number.NaN })).toBeGreaterThanOrEqual(0);
  });
});

describe('deflectChance', () => {
  it('stays within [MIN, MAX] and is never 0 or 1', () => {
    for (const r of RISK_IDS) {
      expect(deflectChance(r, all(0))).toBeCloseTo(MIN_DEFLECT, 9);
      expect(deflectChance(r, all(1))).toBeCloseTo(MAX_DEFLECT, 9);
    }
  });

  it('depends mostly on the guarding pillars', () => {
    // peer pressure is guarded by teman + menolak
    const strongRelevant = deflectChance('tekanan', { ...all(0.2), teman: 1, menolak: 1 });
    const strongOther = deflectChance('tekanan', { ...all(0.2), literasi: 1, aturan: 1 });
    expect(strongRelevant).toBeGreaterThan(strongOther);
    expect(strongRelevant).toBeGreaterThan(0.6);
  });

  it('raising any pillar never lowers any chance', () => {
    for (const r of RISK_IDS)
      for (const p of PILLAR_IDS) expect(deflectChance(r, { ...DEFAULT_LEVELS, [p]: 0.9 })).toBeGreaterThanOrEqual(deflectChance(r, DEFAULT_LEVELS) - 1e-12);
  });
});

describe('exposureByPillar', () => {
  it('is 0 when every pillar is full, and 0 when no risk is active', () => {
    for (const v of Object.values(exposureByPillar(all(1)))) expect(v).toBe(0);
    for (const v of Object.values(exposureByPillar(all(0), []))) expect(v).toBe(0);
  });

  it('is 1 on every axis with empty pillars and every risk active', () => {
    for (const v of Object.values(exposureByPillar(all(0)))) expect(v).toBeCloseTo(1, 9);
  });

  it('only switches on the axes a risk touches', () => {
    const e = exposureByPillar(all(0.5), ['akses']);
    expect(e.aturan).toBeGreaterThan(0);
    expect(e.teman).toBeGreaterThan(0);
    expect(e.literasi).toBe(0);
    expect(e.menolak).toBe(0);
  });
});

describe('reflection helpers', () => {
  it('finds the weakest pillars first', () => {
    expect(weakestPillars({ ...all(0.8), komunikasi: 0.1, aturan: 0.3 }, 2)).toEqual(['komunikasi', 'aturan']);
  });

  it('words and reflections never use grades or numbers', () => {
    for (const v of [0, 0.3, 0.6, 0.9]) expect(levelWord(v)).not.toMatch(/\d|nilai|skor/i);
    for (const v of [0, 0.4, 0.7, 1]) expect(shieldReflection(all(v))).not.toMatch(/\d|nilai|skor|gagal|lulus/i);
  });

  it('rng is deterministic and in [0, 1)', () => {
    const a = rng(7);
    const b = rng(7);
    for (let i = 0; i < 50; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });
});

describe('skenario & konsekuensi', () => {
  it('has the 4 PRD scenarios, each with all 3 responses', () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(['rokok', 'pil', 'lem', 'minuman']);
    for (const s of SCENARIOS)
      for (const r of RESPONSES) {
        const o = outcomeOf(s.id, r.id);
        expect(o.short.length).toBeGreaterThanOrEqual(2);
        expect(o.long.length).toBeGreaterThanOrEqual(2);
        for (const c of [...o.short, ...o.long]) expect(CONSEQUENCE_ICONS).toContain(c.icon);
      }
  });

  it('tones follow the response type', () => {
    for (const s of SCENARIOS) {
      expect(s.outcomes.pasif.tone).toBe('risiko');
      expect(s.outcomes.agresif.tone).toBe('konflik');
      expect(s.outcomes.asertif.tone).toBe('aman');
    }
  });

  it('consequenceFlow builds a connected tree situasi → respons → pendek → panjang', () => {
    for (const s of SCENARIOS)
      for (const r of RESPONSES) {
        const { nodes, edges } = consequenceFlow(s.id, r.id);
        const ids = new Set(nodes.map((n) => n.id));
        expect(nodes.filter((n) => n.kind === 'situasi')).toHaveLength(1);
        expect(nodes.filter((n) => n.kind === 'respons')).toHaveLength(1);
        for (const e of edges) {
          expect(ids.has(e.from)).toBe(true);
          expect(ids.has(e.to)).toBe(true);
        }
        // every node but the root has exactly one parent
        for (const n of nodes) expect(edges.filter((e) => e.to === n.id)).toHaveLength(n.kind === 'situasi' ? 0 : 1);
        // columns increase along every edge
        const col = new Map(nodes.map((n) => [n.id, n.col]));
        for (const e of edges) expect(col.get(e.to)!).toBe(col.get(e.from)! + 1);
      }
  });

  it('the bank has every technique step for every scenario', () => {
    for (const s of SCENARIOS) {
      const list = refusalsFor(s.id);
      for (const t of TECHNIQUE) expect(list.some((r) => r.step === t.id)).toBe(true);
      // sorted by technique order
      const order = list.map((r) => TECHNIQUE.findIndex((t) => t.id === r.step));
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
    expect(new Set(REFUSALS.map((r) => r.id)).size).toBe(REFUSALS.length);
  });
});
