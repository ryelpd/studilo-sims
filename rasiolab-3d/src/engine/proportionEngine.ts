import type { ProportionSolveResult, UnknownSlot } from '../types/ratio';

function clampInt(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(1000, Math.round(n)));
}

/**
 * Solves proportion A : B = C : D for any chosen unknownSlot ('a' | 'b' | 'c' | 'd')
 * with two pedagogical Grade 6 SD reasoning paths (Multiplier Factor & Unit Rate).
 */
export function solveProportion(
  rawA: number,
  rawB: number,
  rawC: number,
  rawD: number,
  unknownSlot: UnknownSlot
): ProportionSolveResult {
  const a = clampInt(rawA);
  const b = clampInt(rawB);
  const c = clampInt(rawC);
  const d = clampInt(rawD);

  let solved = 1;
  let finalA = a;
  let finalB = b;
  let finalC = c;
  let finalD = d;

  if (unknownSlot === 'd') {
    solved = (b * c) / a;
    finalD = Math.round(solved);
  } else if (unknownSlot === 'c') {
    solved = (a * d) / b;
    finalC = Math.round(solved);
  } else if (unknownSlot === 'b') {
    solved = (a * d) / c;
    finalB = Math.round(solved);
  } else {
    solved = (b * c) / d;
    finalA = Math.round(solved);
  }

  const isExactWhole = Number.isInteger(solved) && solved >= 1 && solved <= 1000;

  if (unknownSlot === 'd') {
    const k = Number((c / a).toFixed(2));
    const unit = Number((b / a).toFixed(2));
    return {
      a: finalA,
      b: finalB,
      c: finalC,
      d: finalD,
      unknownSlot,
      solvedValue: Number(solved.toFixed(2)),
      isExactWhole,
      factorLabel: `Jalur Faktor Pengali (× ${k})`,
      factorSteps: [
        `Bandingkan sisi kiri ke kanan: ${a} → ${c} (dikali ${k}).`,
        `Terapkan pengali yang sama ke bagian bawah: ${b} × ${k} = ${Number(solved.toFixed(2))}.`,
      ],
      unitRateLabel: `Jalur Rasio Satuan (${unit} per 1 satuan)`,
      unitRateSteps: [
        `Cari nilai untuk 1 satuan: ${b} ÷ ${a} = ${unit}.`,
        `Kalikan dengan target ${c}: ${unit} × ${c} = ${Number(solved.toFixed(2))}.`,
      ],
    };
  }

  const baseKnown = unknownSlot === 'c' ? d / b : unknownSlot === 'b' ? a / c : b / d;
  const k = Number(baseKnown.toFixed(2));
  return {
    a: finalA,
    b: finalB,
    c: finalC,
    d: finalD,
    unknownSlot,
    solvedValue: Number(solved.toFixed(2)),
    isExactWhole,
    factorLabel: `Jalur Faktor Pengali (× ${k})`,
    factorSteps: [
      `Susun perbandingan senilai ${finalA} : ${finalB} = ${finalC} : ${finalD}.`,
      `Gunakan faktor perkalian silang/sebanding untuk menemukan □ = ${Number(solved.toFixed(2))}.`,
    ],
    unitRateLabel: 'Jalur Rasio Satuan',
    unitRateSteps: [
      `Sederhanakan perbandingan ke nilai 1 satuan terlebih dahulu.`,
      `Kalikan dengan pasangan yang diketahui sehingga □ = ${Number(solved.toFixed(2))}.`,
    ],
  };
}

export function buildProportionExportPayload(
  result: ProportionSolveResult,
  studentName: string,
  contextLabel: string
) {
  return {
    module_id: 'MAT-SD6-RASIO-PROPORSI-3D',
    exported_at: new Date().toISOString(),
    student_name: studentName.trim() || 'Penjelajah Matematika',
    context: contextLabel,
    proportion_sandbox: {
      equation: {
        a: result.a,
        b: result.b,
        c: result.c,
        d: result.d,
        unknown_slot: result.unknownSlot,
      },
      resolved_value: result.solvedValue,
      solving_paths: [result.factorLabel, result.unitRateLabel],
    },
  };
}
