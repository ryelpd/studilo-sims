import { afterEach, describe, expect, it } from 'vitest';
import {
  ABIOTIC_CUTOUTS,
  DIAGRAM_TEMPLATE_ASSETS,
  ECOSYSTEM_LIST,
  ECOSYSTEM_PRESETS,
  assetUrl,
} from '../../data/ecosystemData';
import {
  calculateTenPercentChain,
  buildDefaultEnergyDiagram,
  simulateEnergyFlow,
  validateEnergyDiagram,
} from '../energyFlowEngine';
import {
  evaluateAbioticImpact,
  findFoodChains,
  getPossiblePreyAndPredators,
  simulateFoodWebDisruption,
  validateFoodWebLink,
} from '../foodWebEngine';
import {
  loadAbioticConditions,
  loadEnergyDiagram,
  loadFoodWebDraft,
  loadSelectedEcosystem,
  resetEnergyDiagram,
  resetFoodWebDraft,
  saveAbioticConditions,
  saveEnergyDiagram,
  saveFoodWebDraft,
  saveSelectedEcosystem,
} from '../storage';

describe('ecosystemData integrity', () => {
  it('defines all 4 Indonesian ecosystems with 8-10 organisms each', () => {
    expect(ECOSYSTEM_LIST.map((e) => e.id)).toEqual([
      'sawah',
      'hutan',
      'sungai',
      'karang',
    ]);

    for (const preset of ECOSYSTEM_LIST) {
      expect(preset.organisms.length).toBeGreaterThanOrEqual(8);
      expect(preset.organisms.length).toBeLessThanOrEqual(10);

      const hasProducer = preset.organisms.some((o) => o.trophicLevel === 1);
      const hasConsumer = preset.organisms.some((o) => o.trophicLevel >= 2);
      const hasDecomposer = preset.organisms.some((o) => o.trophicLevel === 0);

      expect(hasProducer).toBe(true);
      expect(hasConsumer).toBe(true);
      expect(hasDecomposer).toBe(true);

      const ids = new Set(preset.organisms.map((o) => o.id));
      for (const link of preset.defaultFoodWebLinks) {
        expect(ids.has(link.from)).toBe(true);
        expect(ids.has(link.to)).toBe(true);
        expect(link.energyPctTransferred).toBe(10);
      }

      // Verify asset path format matches public/assets/ structure
      expect(preset.assets.dioramas.normal).toBe(`ecosystems/${preset.id}/normal.png`);
      expect(preset.assets.dioramas.subur).toBe(`ecosystems/${preset.id}/subur.png`);
      expect(preset.assets.dioramas.kering).toBe(`ecosystems/${preset.id}/kering.png`);
      expect(preset.assets.dioramas.asap).toBe(`ecosystems/${preset.id}/asap.png`);
      expect(preset.assets.dioramas['tanpa-pengurai']).toBe(
        `ecosystems/${preset.id}/tanpa-pengurai.png`,
      );
      expect(preset.assets.dioramas['tanpa-predator']).toBe(
        `ecosystems/${preset.id}/tanpa-predator.png`,
      );
      expect(preset.assets.hierarchy.individu).toBe(
        `ecosystems/${preset.id}/individu.png`,
      );
      expect(preset.assets.depthMap).toBe(`ecosystems/${preset.id}/depth.png`);
      expect(preset.assets.bioticMask).toBe(
        `ecosystems/${preset.id}/biotic-mask.png`,
      );

      for (const org of preset.organisms) {
        expect(org.assetPath.startsWith(`cutouts/${preset.id}/`)).toBe(true);
        expect(org.assetPath.endsWith('.png')).toBe(true);
      }
    }

    expect(assetUrl(ABIOTIC_CUTOUTS.matahari)).toBe(
      '/assets/cutouts/abiotic/matahari.png',
    );
    expect(assetUrl(DIAGRAM_TEMPLATE_ASSETS.piramidaEnergi)).toBe(
      '/assets/diagrams/piramida-energi-ekosistem.svg',
    );
  });
});

describe('foodWebEngine', () => {
  const sawah = ECOSYSTEM_PRESETS.sawah;

  it('evaluates abiotic conditions into subur, normal, and kering states', () => {
    const subur = evaluateAbioticImpact({ cahaya: 90, air: 85, suhu: 55 }, sawah);
    expect(subur.conditionState).toBe('subur');
    expect(subur.producerHealth).toBeGreaterThan(80);
    expect(subur.photosynthesisRate).toBeGreaterThan(80);

    const normal = evaluateAbioticImpact({ cahaya: 60, air: 60, suhu: 55 }, sawah);
    expect(normal.conditionState).toBe('normal');

    const keringAir = evaluateAbioticImpact({ cahaya: 80, air: 20, suhu: 60 }, sawah);
    expect(keringAir.conditionState).toBe('kering');
    expect(keringAir.producerHealth).toBeLessThan(65);

    const keringCahaya = evaluateAbioticImpact({ cahaya: 15, air: 75, suhu: 55 }, sawah);
    expect(keringCahaya.conditionState).toBe('kering');
  });

  it('validates food web link directions and cycles', () => {
    const padi = sawah.organisms.find((o) => o.id === 'padi')!;
    const belalang = sawah.organisms.find((o) => o.id === 'belalang')!;
    const elang = sawah.organisms.find((o) => o.id === 'elang')!;
    const pengurai = sawah.organisms.find((o) => o.id === 'pengurai-sawah')!;

    expect(validateFoodWebLink(padi, padi, []).valid).toBe(false);
    expect(validateFoodWebLink(padi, belalang, []).valid).toBe(true);
    expect(validateFoodWebLink(elang, padi, []).valid).toBe(false);
    expect(validateFoodWebLink(elang, pengurai, []).valid).toBe(true);
    expect(validateFoodWebLink(pengurai, padi, []).valid).toBe(true);
    expect(validateFoodWebLink(pengurai, elang, []).valid).toBe(false);

    const dupCheck = validateFoodWebLink(padi, belalang, [
      { id: '1', from: 'padi', to: 'belalang', energyPctTransferred: 10 },
    ]);
    expect(dupCheck.valid).toBe(false);
  });

  it('finds food chains and possible prey/predators', () => {
    const chains = findFoodChains(sawah.organisms, sawah.defaultFoodWebLinks);
    expect(chains.length).toBeGreaterThanOrEqual(4);
    expect(chains.some((c) => c.isCompleteCycle)).toBe(true);

    const katakRel = getPossiblePreyAndPredators('katak', sawah.defaultFoodWebLinks);
    expect(katakRel.preyIds).toContain('belalang');
    expect(katakRel.predatorIds).toContain('ular');
  });

  it('simulates trophic cascade when removing ular in sawah', () => {
    const res = simulateFoodWebDisruption(
      'sawah',
      sawah.organisms,
      sawah.defaultFoodWebLinks,
      'ular',
      'hilang',
    );

    expect(res.impacts.ular.direction).toBe('terancam');
    expect(res.impacts.katak.direction).toBe('naik');
    expect(res.impacts.tikus.direction).toBe('naik');
    expect(res.impacts.elang.direction).toBe('turun');
    // Trophic cascade: tikus/katak boom reduces padi
    expect(res.impacts.padi.direction).toBe('turun');
    expect(res.ecosystemStability).toBeLessThan(85);
    expect(res.affectedCount).toBeGreaterThanOrEqual(4);
  });

  it('simulates population boom and decomposer loss', () => {
    const boom = simulateFoodWebDisruption(
      'sawah',
      sawah.organisms,
      sawah.defaultFoodWebLinks,
      'belalang',
      'naik',
    );
    expect(boom.impacts.padi.direction).toBe('turun');
    expect(boom.impacts.katak.direction).toBe('naik');

    const noDecomposer = simulateFoodWebDisruption(
      'sawah',
      sawah.organisms,
      sawah.defaultFoodWebLinks,
      'pengurai-sawah',
      'hilang',
    );
    expect(noDecomposer.impacts.padi.direction).toBe('turun');
    expect(noDecomposer.impacts.rumput.direction).toBe('turun');

    const normal = simulateFoodWebDisruption(
      'sawah',
      sawah.organisms,
      sawah.defaultFoodWebLinks,
      'ular',
      'normal',
    );
    expect(normal.affectedCount).toBe(0);
    expect(normal.ecosystemStability).toBe(100);
  });
});

describe('energyFlowEngine', () => {
  const hutan = ECOSYSTEM_PRESETS.hutan;

  it('calculates the 10% energy rule chain accurately', () => {
    expect(calculateTenPercentChain(10000)).toEqual([10000, 1000, 100, 10]);
    expect(calculateTenPercentChain(5000)).toEqual([5000, 500, 50, 5]);
  });

  it('simulates normal energy flow with exact activity + heat + stored breakdown', () => {
    const sim = simulateEnergyFlow('hutan', hutan.organisms, 'normal');
    expect(sim.conditionState).toBe('normal');
    expect(sim.overallBalancePct).toBe(100);
    expect(sim.levels.map((l) => l.incomingEnergyKkal)).toEqual([
      10000, 1000, 100, 10,
    ]);

    for (const lvl of sim.levels) {
      expect(
        lvl.activityEnergyKkal + lvl.heatLossKkal + lvl.storedEnergyKkal,
      ).toBe(lvl.incomingEnergyKkal);
      expect(lvl.storedEnergyKkal).toBe(Math.round(lvl.incomingEnergyKkal * 0.1));
    }
  });

  it('simulates all 3 disruption scenarios deterministically', () => {
    const asap = simulateEnergyFlow('hutan', hutan.organisms, 'asap');
    expect(asap.conditionState).toBe('asap');
    expect(asap.levels[0].incomingEnergyKkal).toBe(3000);
    expect(asap.overallBalancePct).toBeLessThan(40);

    const noDecomposer = simulateEnergyFlow(
      'hutan',
      hutan.organisms,
      'tanpa-pengurai',
    );
    expect(noDecomposer.conditionState).toBe('tanpa-pengurai');
    expect(noDecomposer.levels[0].incomingEnergyKkal).toBe(5500);

    const noPredator = simulateEnergyFlow(
      'hutan',
      hutan.organisms,
      'tanpa-predator',
    );
    expect(noPredator.conditionState).toBe('tanpa-predator');
    expect(noPredator.levels[3].incomingEnergyKkal).toBe(0);
    expect(noPredator.levels[3].healthPct).toBe(0);
    expect(noPredator.levels[1].incomingEnergyKkal).toBeGreaterThan(1000);
  });

  it('builds and validates Module 4 energy diagram export schema', () => {
    const diagram = buildDefaultEnergyDiagram(hutan, 'bagan_alir');
    expect(diagram.module_id).toBe('IPAS-SD5-HARMONI-EKOSISTEM-2D');
    expect(diagram.ecosystem_id).toBe('hutan');
    expect(diagram.chart_type).toBe('bagan_alir');

    const validation = validateEnergyDiagram(diagram, hutan.organisms);
    expect(validation.isValid).toBe(true);
    expect(validation.readyLevelsCount).toBe(5);

    // Mismatched trophic level produces gentle guidance
    const broken = {
      ...diagram,
      slots: diagram.slots.map((s) =>
        s.trophicLevel === 1 ? { ...s, organismIds: ['harimau'] } : s,
      ),
    };
    const brokenValidation = validateEnergyDiagram(broken, hutan.organisms);
    expect(brokenValidation.isValid).toBe(false);
    expect(brokenValidation.messages.length).toBeGreaterThan(0);
  });
});

describe('storage persistence', () => {
  const originalLocalStorage = (globalThis as { localStorage?: Storage })
    .localStorage;

  afterEach(() => {
    if (originalLocalStorage === undefined) {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    } else {
      (globalThis as { localStorage?: Storage }).localStorage =
        originalLocalStorage;
    }
  });

  it('falls back safely when localStorage is unavailable', () => {
    delete (globalThis as { localStorage?: Storage }).localStorage;
    expect(loadSelectedEcosystem()).toBe('sawah');
    expect(loadAbioticConditions()).toEqual({ cahaya: 72, air: 72, suhu: 55 });
    expect(loadFoodWebDraft('sawah').length).toBe(
      ECOSYSTEM_PRESETS.sawah.defaultFoodWebLinks.length,
    );
    expect(loadEnergyDiagram('sungai').module_id).toBe(
      'IPAS-SD5-HARMONI-EKOSISTEM-2D',
    );
  });

  it('persists and resets state when localStorage is available', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear(),
      key: (idx: number) => Array.from(store.keys())[idx] ?? null,
      get length() {
        return store.size;
      },
    } as Storage;

    (globalThis as { localStorage?: Storage }).localStorage = mockStorage;

    saveSelectedEcosystem('karang');
    expect(loadSelectedEcosystem()).toBe('karang');

    saveAbioticConditions({ cahaya: 40, air: 90, suhu: 50 });
    expect(loadAbioticConditions()).toEqual({ cahaya: 40, air: 90, suhu: 50 });

    saveFoodWebDraft('sawah', []);
    expect(loadFoodWebDraft('sawah')).toEqual([]);
    const resetLinks = resetFoodWebDraft('sawah');
    expect(resetLinks.length).toBe(
      ECOSYSTEM_PRESETS.sawah.defaultFoodWebLinks.length,
    );

    const diagram = buildDefaultEnergyDiagram(ECOSYSTEM_PRESETS.karang);
    diagram.student_name = 'Budi Santoso';
    saveEnergyDiagram(diagram);
    expect(loadEnergyDiagram('karang').student_name).toBe('Budi Santoso');
    expect(resetEnergyDiagram('karang').student_name).toBe('');
  });
});
