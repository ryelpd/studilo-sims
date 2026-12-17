import type { UnitRateComparisonResult, UnitRateScenarioId } from '../types/ratio';

export function evaluateUnitRateScenario(
  scenarioId: UnitRateScenarioId,
  targetQty: number
): UnitRateComparisonResult {
  const target = Math.max(1, Math.min(30, Math.round(targetQty)));

  if (scenarioId === 'shopping') {
    // Toko A: 4 buku Rp 16.000 (Rp 4.000/buku) vs Toko B: 6 buku Rp 21.000 (Rp 3.500/buku)
    const leftRate = 4000;
    const rightRate = 3500;
    const leftAtTarget = leftRate * target;
    const rightAtTarget = rightRate * target;
    return {
      scenarioId,
      title: 'Paket Belanja Koperasi (Buku Tulis)',
      unitLabel: 'buku',
      leftName: 'Toko A (4 buku)',
      rightName: 'Toko B (6 buku)',
      leftQty: 4,
      leftTotal: 16000,
      rightQty: 6,
      rightTotal: 21000,
      leftUnitRate: leftRate,
      rightUnitRate: rightRate,
      betterSide: 'right',
      targetQty: target,
      leftAtTarget,
      rightAtTarget,
      savingsOrDiff: Math.abs(leftAtTarget - rightAtTarget),
      summary: `Toko B lebih hemat Rp ${(leftRate - rightRate).toLocaleString('id-ID')} per 1 buku.`,
    };
  }

  if (scenarioId === 'speed') {
    // Sepeda: 12 km in 2 jam (6 km/jam) vs Skuter Listrik: 21 km in 3 jam (7 km/jam)
    const leftRate = 6;
    const rightRate = 7;
    const leftAtTarget = leftRate * target;
    const rightAtTarget = rightRate * target;
    return {
      scenarioId,
      title: 'Lintasan Kecepatan Mini (Jarak / 1 Jam)',
      unitLabel: 'jam',
      leftName: 'Sepeda (12 km / 2 jam)',
      rightName: 'Skuter (21 km / 3 jam)',
      leftQty: 2,
      leftTotal: 12,
      rightQty: 3,
      rightTotal: 21,
      leftUnitRate: leftRate,
      rightUnitRate: rightRate,
      betterSide: 'right',
      targetQty: target,
      leftAtTarget,
      rightAtTarget,
      savingsOrDiff: Math.abs(leftAtTarget - rightAtTarget),
      summary: `Dalam 1 jam, Skuter lebih cepat (${rightRate} km/jam dibanding ${leftRate} km/jam).`,
    };
  }

  // Kebun Sekolah: Petak A (12 pot / 4 m^2 = 3 pot/m^2) vs Petak B (10 pot / 5 m^2 = 2 pot/m^2)
  const leftRate = 3;
  const rightRate = 2;
  const leftAtTarget = leftRate * target;
  const rightAtTarget = rightRate * target;
  return {
    scenarioId,
    title: 'Kebun Sekolah 3D (Pot per 1 m²)',
    unitLabel: 'm²',
    leftName: 'Petak A (12 pot / 4 m²)',
    rightName: 'Petak B (10 pot / 5 m²)',
    leftQty: 4,
    leftTotal: 12,
    rightQty: 5,
    rightTotal: 10,
    leftUnitRate: leftRate,
    rightUnitRate: rightRate,
    betterSide: 'left',
    targetQty: target,
    leftAtTarget,
    rightAtTarget,
    savingsOrDiff: Math.abs(leftAtTarget - rightAtTarget),
    summary: `Petak A lebih padat (${leftRate} pot/m²) dibanding Petak B (${rightRate} pot/m²).`,
  };
}
