import type { AssessmentProgress } from '../types/lab';
import {
  ANIMAL_CELL_ORGANELLE_IDS,
  CELL_COMPARISON_ROWS,
  HUMAN_SYSTEMS,
  ORGAN_CROSS_SECTIONS,
  PLANT_CELL_ORGANELLE_IDS,
  PLANT_SYSTEM,
  TISSUE_COMPARE_CARDS,
} from '../data/biologyData';

export interface RubricRow {
  id: string;
  tpLabel: string;
  title: string;
  weight: number;
  rawScorePct: number; // 0..100
  weightedPoints: number;
  detail: string;
}

export interface LabReportSummary {
  rows: RubricRow[];
  totalScore: number; // 0..100
  predicate: 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Pendampingan';
  completedMissions: number;
  totalMissions: number;
  recommendation: string;
}

export function validateOrganellePlacement(
  _organelleId: string,
  targetCell: 'animal' | 'plant',
  presence: 'both' | 'plant' | 'animal'
): { valid: boolean; reason: 'ok' | 'wrong_kingdom' } {
  if (presence === 'both') return { valid: true, reason: 'ok' };
  if (presence === targetCell) return { valid: true, reason: 'ok' };
  return { valid: false, reason: 'wrong_kingdom' };
}

export function evaluateHierarchyOrder(orderedIds: string[], expectedIds: string[]): boolean {
  if (orderedIds.length !== expectedIds.length) return false;
  return orderedIds.every((id, idx) => id === expectedIds[idx]);
}

export function computeLabReport(progress: AssessmentProgress): LabReportSummary {
  // TP 1 (20%): Cell Builder (Animal + Plant organelles)
  const animalPlacedCount = progress.cellBuilderPlacedAnimal.filter((id) =>
    ANIMAL_CELL_ORGANELLE_IDS.includes(id)
  ).length;
  const plantPlacedCount = progress.cellBuilderPlacedPlant.filter((id) =>
    PLANT_CELL_ORGANELLE_IDS.includes(id)
  ).length;
  const totalCellTargets = ANIMAL_CELL_ORGANELLE_IDS.length + PLANT_CELL_ORGANELLE_IDS.length;
  const tp1Raw = Math.round(((animalPlacedCount + plantPlacedCount) / totalCellTargets) * 100);

  // TP 4 (15%): Cell Comparator (5 rows × 2 sides = 10 slots)
  let compareCorrect = 0;
  for (const row of CELL_COMPARISON_ROWS) {
    const ans = progress.cellCompareAnswers[row.id];
    if (ans?.plant === row.plantAnswer) compareCorrect += 1;
    if (ans?.animal === row.animalAnswer) compareCorrect += 1;
  }
  const tp4Raw = Math.round((compareCorrect / (CELL_COMPARISON_ROWS.length * 2)) * 100);

  // TP 2 & TP 5 (25%): Tissue Layer Picker (8 layers = 12.5%) + Tissue Comparator (12 cards = 12.5%)
  const leafLayers = ORGAN_CROSS_SECTIONS.leaf.layers;
  const stomachLayers = ORGAN_CROSS_SECTIONS.stomach.layers;
  let layerCorrect = 0;
  for (const l of leafLayers) {
    if (progress.tissueDissectLeaf[l.id] === l.correctTissueId) layerCorrect += 1;
  }
  for (const l of stomachLayers) {
    if (progress.tissueDissectStomach[l.id] === l.correctTissueId) layerCorrect += 1;
  }
  const layerPct = (layerCorrect / (leafLayers.length + stomachLayers.length)) * 100;

  let cardCorrect = 0;
  for (const card of TISSUE_COMPARE_CARDS) {
    if (progress.tissueComparePlaced[card.id] === card.organism) cardCorrect += 1;
  }
  const cardPct = (cardCorrect / TISSUE_COMPARE_CARDS.length) * 100;
  const tp25Raw = Math.round((layerPct + cardPct) / 2);

  // TP 3 (20%): Organ & System Mapper (4 Human + 1 Plant = 5 systems)
  const allSystems = [...HUMAN_SYSTEMS, PLANT_SYSTEM];
  let systemUnitsCorrect = 0;
  let systemUnitsTotal = 0;
  for (const sys of allSystems) {
    systemUnitsTotal += sys.organs.length;
    const placed = progress.assembledSystems[sys.id] ?? [];
    const validIds = new Set(sys.organs.map((o) => o.id));
    systemUnitsCorrect += placed.filter((id) => validIds.has(id)).length;
  }
  const tp3Raw = Math.round((systemUnitsCorrect / Math.max(1, systemUnitsTotal)) * 100);

  // TP 6 (20%): Hierarchy Chain (Animal + Plant = 10%) + Domino Conclusions (2 scenarios = 10%)
  const chainScore =
    ((progress.hierarchyAnimalSolved ? 50 : 0) + (progress.hierarchyPlantSolved ? 50 : 0));
  const dominoScore = Math.min(100, progress.dominoConclusionsSolved.length * 50);
  const tp6Raw = Math.round((chainScore + dominoScore) / 2);

  const rows: RubricRow[] = [
    {
      id: 'tp1',
      tpLabel: 'TP 1',
      title: 'Struktur & Fungsi Sel (Cell Builder)',
      weight: 20,
      rawScorePct: tp1Raw,
      weightedPoints: Number(((tp1Raw * 20) / 100).toFixed(1)),
      detail: `${animalPlacedCount}/${ANIMAL_CELL_ORGANELLE_IDS.length} organel hewan & ${plantPlacedCount}/${PLANT_CELL_ORGANELLE_IDS.length} organel tumbuhan terpasang.`,
    },
    {
      id: 'tp4',
      tpLabel: 'TP 4',
      title: 'Komparasi Sel Tumbuhan vs Hewan',
      weight: 15,
      rawScorePct: tp4Raw,
      weightedPoints: Number(((tp4Raw * 15) / 100).toFixed(1)),
      detail: `${compareCorrect}/${CELL_COMPARISON_ROWS.length * 2} parameter pembeda terisi tepat.`,
    },
    {
      id: 'tp2_5',
      tpLabel: 'TP 2 & 5',
      title: 'Jaringan Penyusun Organ & Komparasi Jaringan',
      weight: 25,
      rawScorePct: tp25Raw,
      weightedPoints: Number(((tp25Raw * 25) / 100).toFixed(1)),
      detail: `${layerCorrect}/${leafLayers.length + stomachLayers.length} lapisan organ & ${cardCorrect}/${TISSUE_COMPARE_CARDS.length} kartu jaringan tepat.`,
    },
    {
      id: 'tp3',
      tpLabel: 'TP 3',
      title: 'Organ & Sistem Organ',
      weight: 20,
      rawScorePct: tp3Raw,
      weightedPoints: Number(((tp3Raw * 20) / 100).toFixed(1)),
      detail: `${systemUnitsCorrect}/${systemUnitsTotal} organ terpasang pada jalur sistem organ.`,
    },
    {
      id: 'tp6',
      tpLabel: 'TP 6',
      title: 'Hubungan Hierarki & Analisis Dampak Domino',
      weight: 20,
      rawScorePct: tp6Raw,
      weightedPoints: Number(((tp6Raw * 20) / 100).toFixed(1)),
      detail: `${(progress.hierarchyAnimalSolved ? 1 : 0) + (progress.hierarchyPlantSolved ? 1 : 0)}/2 rantai hierarki & ${progress.dominoConclusionsSolved.length}/2 uji dampak selesai.`,
    },
  ];

  const totalScore = Math.round(rows.reduce((acc, r) => acc + r.weightedPoints, 0));

  let predicate: LabReportSummary['predicate'] = 'Perlu Pendampingan';
  if (totalScore >= 85) predicate = 'Sangat Baik';
  else if (totalScore >= 70) predicate = 'Baik';
  else if (totalScore >= 55) predicate = 'Cukup';

  const m1Done = tp1Raw >= 80 && tp4Raw >= 80;
  const m2Done = tp25Raw >= 80;
  const m3Done = tp3Raw >= 80;
  const m4Done = tp6Raw >= 80;
  const completedMissions = [m1Done, m2Done, m3Done, m4Done].filter(Boolean).length;

  const lowestRow = [...rows].sort((a, b) => a.rawScorePct - b.rawScorePct)[0];
  let recommendation =
    'Luar biasa! Penguasaan seluruh tingkat organisasi kehidupan dari sel hingga organisme sudah sangat mantap.';
  if (totalScore < 85) {
    recommendation = `Fokuskan eksplorasi ulang pada ${lowestRow.tpLabel} (${lowestRow.title}) untuk memperkuat pemahaman konsep dan menaikkan skor akhir.`;
  }

  return {
    rows,
    totalScore,
    predicate,
    completedMissions,
    totalMissions: 4,
    recommendation,
  };
}
