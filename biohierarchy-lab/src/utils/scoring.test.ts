import { describe, expect, it } from 'vitest';
import {
  ANIMAL_CELL_ORGANELLE_IDS,
  CELL_COMPARISON_ROWS,
  HUMAN_SYSTEMS,
  ORGAN_CROSS_SECTIONS,
  PLANT_CELL_ORGANELLE_IDS,
  PLANT_SYSTEM,
  TISSUE_COMPARE_CARDS,
} from '../data/biologyData';
import type { AssessmentProgress } from '../types/lab';
import {
  computeLabReport,
  evaluateHierarchyOrder,
  validateOrganellePlacement,
} from './scoring';

const EMPTY_PROGRESS: AssessmentProgress = {
  studentName: 'Budi Santoso',
  studentClass: 'VIII-A',
  cellBuilderPlacedAnimal: [],
  cellBuilderPlacedPlant: [],
  cellBuilderMistakes: 0,
  cellCompareAnswers: {},
  tissueDissectLeaf: {},
  tissueDissectStomach: {},
  tissueComparePlaced: {},
  tissueMistakes: 0,
  assembledSystems: {},
  hierarchyAnimalSolved: false,
  hierarchyPlantSolved: false,
  dominoConclusionsSolved: [],
  wrongAttemptsByKey: {},
};

describe('validateOrganellePlacement', () => {
  it('rejects plant-only organelles on animal cells (bounce-back trigger)', () => {
    expect(validateOrganellePlacement('kloroplas', 'animal', 'plant')).toEqual({
      valid: false,
      reason: 'wrong_kingdom',
    });
    expect(validateOrganellePlacement('dinding_sel', 'animal', 'plant')).toEqual({
      valid: false,
      reason: 'wrong_kingdom',
    });
    expect(validateOrganellePlacement('vakuola', 'animal', 'plant')).toEqual({
      valid: false,
      reason: 'wrong_kingdom',
    });
  });

  it('rejects animal-only organelles on plant cells', () => {
    expect(validateOrganellePlacement('sentriol', 'plant', 'animal')).toEqual({
      valid: false,
      reason: 'wrong_kingdom',
    });
    expect(validateOrganellePlacement('lisosom', 'plant', 'animal')).toEqual({
      valid: false,
      reason: 'wrong_kingdom',
    });
  });

  it('accepts shared organelles on both animal and plant cells', () => {
    expect(validateOrganellePlacement('mitokondria', 'animal', 'both')).toEqual({
      valid: true,
      reason: 'ok',
    });
    expect(validateOrganellePlacement('mitokondria', 'plant', 'both')).toEqual({
      valid: true,
      reason: 'ok',
    });
  });
});

describe('evaluateHierarchyOrder', () => {
  it('accepts exact 1..5 order and rejects scrambled order', () => {
    expect(evaluateHierarchyOrder(['1', '2', '3', '4', '5'], ['1', '2', '3', '4', '5'])).toBe(true);
    expect(evaluateHierarchyOrder(['1', '3', '2', '4', '5'], ['1', '2', '3', '4', '5'])).toBe(false);
    expect(evaluateHierarchyOrder(['1', '2'], ['1', '2', '3', '4', '5'])).toBe(false);
  });
});

describe('computeLabReport', () => {
  it('returns 0 score and 0/4 missions for empty progress with exact PRD weights summing to 100%', () => {
    const report = computeLabReport(EMPTY_PROGRESS);
    const weightSum = report.rows.reduce((s, r) => s + r.weight, 0);
    expect(weightSum).toBe(100);
    expect(report.totalScore).toBe(0);
    expect(report.completedMissions).toBe(0);
    expect(report.predicate).toBe('Perlu Pendampingan');
  });

  it('returns 100 score, 4/4 missions, and Sangat Baik predicate when all TP activities are completed', () => {
    const compareAnswers: AssessmentProgress['cellCompareAnswers'] = {};
    for (const row of CELL_COMPARISON_ROWS) {
      compareAnswers[row.id] = { plant: row.plantAnswer, animal: row.animalAnswer };
    }

    const leafAns: Record<string, string> = {};
    for (const l of ORGAN_CROSS_SECTIONS.leaf.layers) {
      leafAns[l.id] = l.correctTissueId;
    }

    const stomachAns: Record<string, string> = {};
    for (const l of ORGAN_CROSS_SECTIONS.stomach.layers) {
      stomachAns[l.id] = l.correctTissueId;
    }

    const tissueCards: Record<string, 'plant' | 'animal'> = {};
    for (const c of TISSUE_COMPARE_CARDS) {
      tissueCards[c.id] = c.organism;
    }

    const systems: Record<string, string[]> = {};
    for (const sys of [...HUMAN_SYSTEMS, PLANT_SYSTEM]) {
      systems[sys.id] = sys.organs.map((o) => o.id);
    }

    const full: AssessmentProgress = {
      ...EMPTY_PROGRESS,
      cellBuilderPlacedAnimal: [...ANIMAL_CELL_ORGANELLE_IDS],
      cellBuilderPlacedPlant: [...PLANT_CELL_ORGANELLE_IDS],
      cellCompareAnswers: compareAnswers,
      tissueDissectLeaf: leafAns,
      tissueDissectStomach: stomachAns,
      tissueComparePlaced: tissueCards,
      assembledSystems: systems,
      hierarchyAnimalSolved: true,
      hierarchyPlantSolved: true,
      dominoConclusionsSolved: ['chloroplast_damage', 'cardiac_weakness'],
    };

    const report = computeLabReport(full);
    expect(report.totalScore).toBe(100);
    expect(report.completedMissions).toBe(4);
    expect(report.predicate).toBe('Sangat Baik');
  });
});
