import {
  FOOD_ITEMS,
  MEAL_SAMPLES,
  REAGENTS,
  type FoodItem,
  type NutrientGroupId,
  type ReagentId,
} from "../data/digestiveData";

export interface FoodTestRecord {
  id: string;
  foodId: string;
  foodName: string;
  reagentId: ReagentId;
  reagentName: string;
  heated: boolean;
  isPositive: boolean;
  resultColorHex: string;
  resultColorLabel: string;
  conclusion: string;
  timestamp: string;
}

export interface PlateBalanceSummary {
  totalItems: number;
  coveredGroups: NutrientGroupId[];
  missingGroups: NutrientGroupId[];
  hasKarbo: boolean;
  hasProtein: boolean;
  hasSayurBuah: boolean;
  hasAir: boolean;
  balanceLabel: string;
  balanceNote: string;
}

export interface SimulationOverrides {
  skipChewing: boolean;
  disableHcl: boolean;
  disableBile: boolean;
  disableLipase: boolean;
  disableAmylase: boolean;
}

export interface StageSimulationMetrics {
  stageIndex: number;
  particleSizeMm: number;
  surfaceAreaFactor: number;
  carbDigestedPct: number;
  proteinDigestedPct: number;
  fatDigestedPct: number;
  villiAbsorptionPct: number;
  activeImpacts: string[];
}

export interface CareHabits {
  mealRegularity: number; // 1 (sangat tidak teratur) .. 5 (teratur 3x)
  fiberBalance: number; // 1 (dominan ultra-proses) .. 5 (sayur/buah cukup)
  waterLiters: number; // 0.5 .. 2.5 L/hari
  chewingPace: number; // 1 (terburu-buru) .. 5 (pelan & halus)
  foodHygiene: number; // 1 (jajanan terbuka tanpa cuci tangan) .. 5 (higienis & cuci tangan)
  oralAndActivity: number; // 1 (jarang sikat gigi & pasif) .. 5 (rutin sikat gigi & aktif)
}

export interface CareOutcome {
  month: number; // 0.25 (Minggu 1) .. 3 (Bulan 3)
  mucosaScore: number;
  mucosaStatus: "Optimal" | "Waspada" | "Rentan Iritasi";
  colonScore: number;
  colonStatus: "Lancar" | "Melambat" | "Berisiko Sembelit / Diare";
  microbiotaScore: number;
  microbiotaStatus: "Seimbang" | "Cukup" | "Terganggu";
  dentalScore: number;
  dentalStatus: "Sehat" | "Perlu Perhatian" | "Rentan Karies";
  overallLabel: string;
  guidance: string[];
}

export const DEFAULT_OVERRIDES: SimulationOverrides = {
  skipChewing: false,
  disableHcl: false,
  disableBile: false,
  disableLipase: false,
  disableAmylase: false,
};

export const DEFAULT_CARE_HABITS: CareHabits = {
  mealRegularity: 4,
  fiberBalance: 4,
  waterLiters: 2.0,
  chewingPace: 4,
  foodHygiene: 5,
  oralAndActivity: 4,
};

export function evaluateReagentTest(
  foodId: string,
  reagentId: ReagentId,
  heated: boolean
): Omit<FoodTestRecord, "id" | "timestamp"> {
  const food: FoodItem | undefined = FOOD_ITEMS.find((f) => f.id === foodId);
  const reagent = REAGENTS[reagentId];
  if (!food || !reagent) {
    throw new Error(`Sampel atau reagen tidak valid: ${foodId}, ${reagentId}`);
  }

  const rawPositive = food.reagentReactions[reagentId];
  const needsHeatMissing = reagent.requiresHeating && !heated;
  const isPositive = needsHeatMissing ? false : rawPositive;

  if (needsHeatMissing) {
    return {
      foodId: food.id,
      foodName: food.name,
      reagentId: reagent.id,
      reagentName: reagent.name,
      heated: false,
      isPositive: false,
      resultColorHex: reagent.initialColorHex,
      resultColorLabel: `${reagent.initialColorLabel} (belum dipanaskan)`,
      conclusion:
        "Reaksi Benedict memerlukan pemanasan agar glukosa mereduksi ion tembaga. Nyalakan pemanas lalu uji ulang.",
    };
  }

  return {
    foodId: food.id,
    foodName: food.name,
    reagentId: reagent.id,
    reagentName: reagent.name,
    heated,
    isPositive,
    resultColorHex: isPositive
      ? reagent.positiveColorHex
      : reagent.negativeColorHex,
    resultColorLabel: isPositive
      ? reagent.positiveColorLabel
      : reagent.negativeColorLabel,
    conclusion: isPositive
      ? `Positif mengandung ${reagent.targetNutrient}.`
      : `Negatif / kadar ${reagent.targetNutrient} tidak terdeteksi signifikan.`,
  };
}

export function evaluatePlateBalance(foodIds: string[]): PlateBalanceSummary {
  const selected = foodIds
    .map((id) => FOOD_ITEMS.find((f) => f.id === id))
    .filter((f): f is FoodItem => Boolean(f));

  const coveredSet = new Set<NutrientGroupId>();
  for (const item of selected) {
    coveredSet.add(item.primaryNutrient);
    for (const sec of item.secondaryNutrients) {
      coveredSet.add(sec);
    }
  }

  const allGroups: NutrientGroupId[] = [
    "karbohidrat",
    "protein",
    "lemak",
    "vitamin",
    "mineral",
    "air",
  ];
  const coveredGroups = allGroups.filter((g) => coveredSet.has(g));
  const missingGroups = allGroups.filter((g) => !coveredSet.has(g));

  const hasKarbo = selected.some((f) => f.plateSection === "pokok");
  const hasProtein = selected.some((f) => f.plateSection === "lauk");
  const hasSayurBuah = selected.some(
    (f) => f.plateSection === "sayur" || f.plateSection === "buah"
  );
  const hasAir = selected.some((f) => f.plateSection === "minuman");

  if (selected.length === 0) {
    return {
      totalItems: 0,
      coveredGroups,
      missingGroups,
      hasKarbo,
      hasProtein,
      hasSayurBuah,
      hasAir,
      balanceLabel: "Piring Belum Terisi",
      balanceNote:
        "Tambahkan bahan makanan pokok, lauk protein, sayur, buah, dan air putih untuk memindai kelengkapan 6 nutrisi.",
    };
  }

  if (coveredGroups.length === 6 && hasKarbo && hasProtein && hasSayurBuah) {
    return {
      totalItems: selected.length,
      coveredGroups,
      missingGroups,
      hasKarbo,
      hasProtein,
      hasSayurBuah,
      hasAir,
      balanceLabel: "Isi Piringku Seimbang (6/6 Nutrisi)",
      balanceNote:
        "Keenam zat gizi esensial terpenuhi dengan proporsi pokok, lauk, sayur/buah, dan cairan.",
    };
  }

  return {
    totalItems: selected.length,
    coveredGroups,
    missingGroups,
    hasKarbo,
    hasProtein,
    hasSayurBuah,
    hasAir,
    balanceLabel: `Terpenuhi ${coveredGroups.length}/6 Kelompok Nutrisi`,
    balanceNote:
      missingGroups.length > 0
        ? `Tambahkan sumber ${missingGroups.join(", ")} untuk melengkapi kebutuhan gizi harian.`
        : "Lengkapi variasi makanan pokok, lauk, dan sayur/buah agar seimbang.",
  };
}

export function computeStageSimulation(
  mealId: string,
  stageIndex: number,
  overrides: SimulationOverrides
): StageSimulationMetrics {
  const clampedStage = Math.max(0, Math.min(5, stageIndex));
  const meal = MEAL_SAMPLES.find((m) => m.id === mealId) ?? MEAL_SAMPLES[0];

  // Mechanical particle size reduction (mm) across 6 stages
  const baseSizes = [18, 9.5, 4.2, 1.1, 0.7, 0.6];
  const chewingPenalty = overrides.skipChewing ? 1.85 : 1.0;
  const bileMechanicalFactor =
    clampedStage >= 3 && overrides.disableBile ? 1.55 : 1.0;

  const particleSizeMm = Number(
    (baseSizes[clampedStage] * chewingPenalty * bileMechanicalFactor).toFixed(1)
  );
  const surfaceAreaFactor = Number(
    (18 / Math.max(0.6, particleSizeMm)).toFixed(1)
  );

  const mechanicalEfficiency = overrides.skipChewing ? 0.66 : 1.0;

  // Chemical digestion progress (0..100%)
  let carb = 0;
  let protein = 0;
  let fat = 0;

  // Stage 0 & 1: Mulut & Kerongkongan (Amilase ludah)
  if (clampedStage >= 0 && !overrides.disableAmylase && meal.nutrients.amilum > 0) {
    carb = Math.round(28 * mechanicalEfficiency);
  }
  if (clampedStage >= 1 && !overrides.disableAmylase && meal.nutrients.amilum > 0) {
    carb = Math.round(35 * mechanicalEfficiency);
  }

  // Stage 2: Lambung (HCl + Pepsin + Renin)
  if (clampedStage >= 2) {
    const hclFactor = overrides.disableHcl ? 0.35 : 1.0;
    protein = Math.round(48 * hclFactor * mechanicalEfficiency);
  }

  // Stage 3+: Usus Halus (Amilase pankreas, Tripsin, Empedu + Lipase)
  if (clampedStage >= 3) {
    const carbFinal = overrides.disableAmylase ? 18 : 96;
    carb = Math.round(carbFinal * mechanicalEfficiency);

    const hclCarry = overrides.disableHcl ? 0.72 : 1.0;
    protein = Math.round(94 * hclCarry * mechanicalEfficiency);

    if (overrides.disableLipase) {
      fat = 8;
    } else if (overrides.disableBile) {
      fat = Math.round(36 * mechanicalEfficiency);
    } else {
      fat = Math.round(92 * mechanicalEfficiency);
    }
  }

  const clampPct = (v: number) => Math.max(0, Math.min(100, v));
  carb = clampPct(carb);
  protein = clampPct(protein);
  fat = clampPct(fat);

  // Villi absorption happens starting at stage 3 (Usus Halus)
  const totalWeight =
    meal.nutrients.amilum + meal.nutrients.protein + meal.nutrients.lemak || 1;
  const weightedDigestion =
    (carb * meal.nutrients.amilum +
      protein * meal.nutrients.protein +
      fat * meal.nutrients.lemak) /
    totalWeight;

  const villiAbsorptionPct =
    clampedStage >= 3 ? clampPct(Math.round(weightedDigestion)) : 0;

  const activeImpacts: string[] = [];
  if (overrides.skipChewing) {
    activeImpacts.push(
      "Pengunyahan mekanis dilewati: bongkahan makanan tetap besar sehingga luas bidang sentuh enzim turun drastis."
    );
  }
  if (overrides.disableAmylase) {
    activeImpacts.push(
      "Enzim amilase nonaktif: pemecahan amilum menjadi maltosa dan glukosa terhambat kuat."
    );
  }
  if (overrides.disableHcl && clampedStage >= 2) {
    activeImpacts.push(
      "Asam lambung (HCl) kurang: aktivasi pepsinogen menjadi pepsin menurun dan kuman lebih mudah lolos."
    );
  }
  if (overrides.disableBile && clampedStage >= 3) {
    activeImpacts.push(
      "Empedu terhambat: lemak tidak teremulsi menjadi butiran mikro sehingga kerja lipase melambat."
    );
  }
  if (overrides.disableLipase && clampedStage >= 3) {
    activeImpacts.push(
      "Enzim lipase nonaktif: lemak gagal dipecah menjadi asam lemak & gliserol sehingga tidak dapat diserap vili."
    );
  }

  return {
    stageIndex: clampedStage,
    particleSizeMm,
    surfaceAreaFactor,
    carbDigestedPct: carb,
    proteinDigestedPct: protein,
    fatDigestedPct: fat,
    villiAbsorptionPct,
    activeImpacts,
  };
}

export function evaluateDigestiveCare(
  habits: CareHabits,
  monthStep: number
): CareOutcome {
  const month = Math.max(0.25, Math.min(3, monthStep));
  // Cumulative effect amplifies over time (Week 1 -> Month 3)
  const timeWeight = 0.45 + (month / 3) * 0.55;

  const waterNorm = Math.max(0, Math.min(1, (habits.waterLiters - 0.5) / 2.0));
  const regNorm = (habits.mealRegularity - 1) / 4;
  const fiberNorm = (habits.fiberBalance - 1) / 4;
  const chewNorm = (habits.chewingPace - 1) / 4;
  const hygieneNorm = (habits.foodHygiene - 1) / 4;
  const oralNorm = (habits.oralAndActivity - 1) / 4;

  const calcScore = (rawRatio: number) => {
    // At Week 1, body starts near 78 baseline and drifts toward habit outcome over 3 months
    const target = Math.round(25 + rawRatio * 75);
    const blended = Math.round(78 * (1 - timeWeight) + target * timeWeight);
    return Math.max(15, Math.min(100, blended));
  };

  const mucosaScore = calcScore(regNorm * 0.55 + chewNorm * 0.25 + hygieneNorm * 0.2);
  const colonScore = calcScore(
    fiberNorm * 0.42 + waterNorm * 0.35 + oralNorm * 0.13 + hygieneNorm * 0.1
  );
  const microbiotaScore = calcScore(
    fiberNorm * 0.45 + hygieneNorm * 0.35 + waterNorm * 0.2
  );
  const dentalScore = calcScore(oralNorm * 0.65 + chewNorm * 0.2 + fiberNorm * 0.15);

  const mucosaStatus: CareOutcome["mucosaStatus"] =
    mucosaScore >= 75 ? "Optimal" : mucosaScore >= 52 ? "Waspada" : "Rentan Iritasi";
  const colonStatus: CareOutcome["colonStatus"] =
    colonScore >= 75
      ? "Lancar"
      : colonScore >= 52
        ? "Melambat"
        : "Berisiko Sembelit / Diare";
  const microbiotaStatus: CareOutcome["microbiotaStatus"] =
    microbiotaScore >= 75
      ? "Seimbang"
      : microbiotaScore >= 52
        ? "Cukup"
        : "Terganggu";
  const dentalStatus: CareOutcome["dentalStatus"] =
    dentalScore >= 75
      ? "Sehat"
      : dentalScore >= 52
        ? "Perlu Perhatian"
        : "Rentan Karies";

  const guidance: string[] = [];
  if (habits.mealRegularity <= 2) {
    guidance.push(
      "Atur jadwal sarapan dan makan utama secara konsisten agar asam lambung tidak mengiritasi mukosa kosong (cegah gastritis)."
    );
  }
  if (habits.fiberBalance <= 2) {
    guidance.push(
      "Tambahkan sayur hijau, buah, dan kurangi jajanan ultra-proses agar feses lunak dan bakteri baik kolon berkembang."
    );
  }
  if (habits.waterLiters < 1.5) {
    guidance.push(
      `Tingkatkan minum air putih dari ${habits.waterLiters.toFixed(1)} L menuju 2,0–2,5 L/hari untuk mencegah konstipasi.`
    );
  }
  if (habits.chewingPace <= 2) {
    guidance.push(
      "Kunyah makanan lebih pelan hingga halus agar luas permukaan makanan meningkat dan beban lambung berkurang."
    );
  }
  if (habits.foodHygiene <= 2) {
    guidance.push(
      "Biasakan cuci tangan dengan sabun sebelum makan dan pilih makanan tertutup higienis untuk mencegah diare & hepatitis A."
    );
  }
  if (habits.oralAndActivity <= 2) {
    guidance.push(
      "Sikat gigi rutin pagi dan malam serta lakukan gerak aktif minimal 30 menit/hari untuk membantu gerak peristaltik usus."
    );
  }
  if (guidance.length === 0) {
    guidance.push(
      "Pola perawatan sistem pencernaanmu sudah sangat baik! Pertahankan jadwal makan teratur, serat, air putih, dan kebersihan harian."
    );
  }

  const avg = Math.round((mucosaScore + colonScore + microbiotaScore + dentalScore) / 4);
  const overallLabel =
    avg >= 78
      ? "Saluran Pencernaan Terjaga Optimal"
      : avg >= 58
        ? "Perlu Penyesuaian Kebiasaan Harian"
        : "Risiko Tinggi Gangguan Pencernaan";

  return {
    month,
    mucosaScore,
    mucosaStatus,
    colonScore,
    colonStatus,
    microbiotaScore,
    microbiotaStatus,
    dentalScore,
    dentalStatus,
    overallLabel,
    guidance,
  };
}

export function buildReflectionExportText(
  studentName: string,
  visitedStages: string[],
  testRecords: FoodTestRecord[],
  reflections: Record<string, { tags: string[]; note: string }>
): string {
  const dateStr = new Date().toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const lines: string[] = [
    "================================================================",
    "JURNAL OBSERVASI & REFLEKSI PENGAMATAN — DIGESTILAB (IPA SMP VIII)",
    "================================================================",
    `Nama Siswa      : ${studentName.trim() || "(Belum diisi)"}`,
    `Tanggal         : ${dateStr}`,
    `Organ Diamati   : ${visitedStages.length > 0 ? visitedStages.join(", ") : "Belum ada"}`,
    "",
    "1. RINGKASAN HASIL UJI REAGEN NUTRISI",
    "----------------------------------------------------------------",
  ];

  if (testRecords.length === 0) {
    lines.push("Belum ada pengujian reagen yang dicatat.");
  } else {
    for (const r of testRecords) {
      lines.push(
        `- ${r.foodName} + ${r.reagentName}${r.heated ? " (Dipanaskan)" : ""} => ${r.resultColorLabel} | ${r.conclusion}`
      );
    }
  }

  lines.push(
    "",
    "2. CATATAN REFLEKSI PENCAKAPAN MEKANIS VS KIMIAWI",
    "----------------------------------------------------------------"
  );

  for (const [promptId, entry] of Object.entries(reflections)) {
    lines.push(`[${promptId}]`);
    lines.push(
      `  Konsep dipilih : ${entry.tags.length > 0 ? entry.tags.join(", ") : "-"}`
    );
    lines.push(`  Catatan siswa  : ${entry.note.trim() || "-"}`);
    lines.push("");
  }

  return lines.join("\n");
}
