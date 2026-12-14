import { beforeEach, describe, expect, it } from 'vitest';
import { getModel, patchProgress, randomizeScenario, requestFrame, resetMasalahStore, selectScenario, setStage } from './modelStore';

describe('Modul 3 canvas view (stage)', () => {
  beforeEach(() => resetMasalahStore());

  it('starts on the illustration and "Pusatkan" switches to the graph', () => {
    expect(getModel().stage).toBe('ilustrasi');
    const n = getModel().frameNonce;
    requestFrame();
    expect(getModel().stage).toBe('grafik');
    expect(getModel().frameNonce).toBe(n + 1);
  });

  it('new story numbers return to the illustration', () => {
    setStage('grafik');
    randomizeScenario();
    expect(getModel().stage).toBe('ilustrasi');
  });

  it('a scenario being solved reopens on the graph, a fresh one on the illustration', () => {
    patchProgress({
      vars: { x: 'hargaBuku', y: 'hargaPensil' },
      rows: [
        { a: '3', b: '2', c: '19000' },
        { a: '2', b: '4', c: '18000' },
      ],
      step: 3,
      method: 'eliminasi',
      revealed: 0,
    });
    selectScenario('parkir');
    expect(getModel().stage).toBe('ilustrasi');
    selectScenario('koperasi');
    expect(getModel().stage).toBe('grafik');
  });
});
