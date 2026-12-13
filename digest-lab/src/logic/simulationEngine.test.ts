import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_CARE_HABITS,
  DEFAULT_OVERRIDES,
  buildReflectionExportText,
  computeStageSimulation,
  evaluateDigestiveCare,
  evaluatePlateBalance,
  evaluateReagentTest,
} from "./simulationEngine";

test("reagent tests accurately detect amilum, glukosa (requiring heat), protein, and lemak", () => {
  const nasiLugol = evaluateReagentTest("nasi", "lugol", false);
  assert.equal(nasiLugol.isPositive, true);
  assert.equal(nasiLugol.resultColorLabel, "Biru kehitaman");

  const jerukUnheated = evaluateReagentTest("jeruk", "benedict", false);
  assert.equal(jerukUnheated.isPositive, false);
  assert.match(jerukUnheated.conclusion, /memerlukan pemanasan/i);

  const jerukHeated = evaluateReagentTest("jeruk", "benedict", true);
  assert.equal(jerukHeated.isPositive, true);
  assert.equal(jerukHeated.resultColorLabel, "Endapan merah bata");

  const telurBiuret = evaluateReagentTest("telur", "biuret", false);
  assert.equal(telurBiuret.isPositive, true);
  assert.equal(telurBiuret.resultColorLabel, "Ungu / Violet");

  const alpukatLemak = evaluateReagentTest("alpukat", "kertas_buram", false);
  assert.equal(alpukatLemak.isPositive, true);
  assert.equal(alpukatLemak.resultColorLabel, "Noda transparan permanen");

  const airLugol = evaluateReagentTest("air", "lugol", false);
  assert.equal(airLugol.isPositive, false);
});

test("Isi Piringku balance detects complete 6-nutrient balanced plate vs missing groups", () => {
  const emptyPlate = evaluatePlateBalance([]);
  assert.equal(emptyPlate.totalItems, 0);
  assert.equal(emptyPlate.missingGroups.length, 6);

  const balanced = evaluatePlateBalance(["nasi", "telur", "bayam", "alpukat", "air"]);
  assert.equal(balanced.coveredGroups.length, 6);
  assert.equal(balanced.missingGroups.length, 0);
  assert.match(balanced.balanceLabel, /Seimbang/i);
});

test("Mechanical vs Chemical What-If experiments measurably change particle size and absorption", () => {
  const normalSmallIntestine = computeStageSimulation(
    "roti_telur_mentega",
    3,
    DEFAULT_OVERRIDES
  );
  const skipChewSmallIntestine = computeStageSimulation("roti_telur_mentega", 3, {
    ...DEFAULT_OVERRIDES,
    skipChewing: true,
  });
  const noLipaseSmallIntestine = computeStageSimulation("roti_telur_mentega", 3, {
    ...DEFAULT_OVERRIDES,
    disableLipase: true,
  });

  assert.ok(skipChewSmallIntestine.particleSizeMm > normalSmallIntestine.particleSizeMm);
  assert.ok(skipChewSmallIntestine.villiAbsorptionPct < normalSmallIntestine.villiAbsorptionPct);
  assert.ok(noLipaseSmallIntestine.fatDigestedPct < 15);
  assert.ok(noLipaseSmallIntestine.villiAbsorptionPct < normalSmallIntestine.villiAbsorptionPct);
  assert.ok(noLipaseSmallIntestine.activeImpacts.length >= 1);
});

test("Digestive Care time-lapse differentiates healthy vs poor habits across 3 months", () => {
  const healthyMonth3 = evaluateDigestiveCare(DEFAULT_CARE_HABITS, 3);
  const poorMonth3 = evaluateDigestiveCare(
    {
      mealRegularity: 1,
      fiberBalance: 1,
      waterLiters: 0.7,
      chewingPace: 1,
      foodHygiene: 1,
      oralAndActivity: 1,
    },
    3
  );

  assert.equal(healthyMonth3.mucosaStatus, "Optimal");
  assert.equal(healthyMonth3.colonStatus, "Lancar");
  assert.equal(poorMonth3.mucosaStatus, "Rentan Iritasi");
  assert.equal(poorMonth3.colonStatus, "Berisiko Sembelit / Diare");
  assert.ok(poorMonth3.guidance.length >= 5);
});

test("Reflection journal export text includes student name, tests, and reflections", () => {
  const text = buildReflectionExportText(
    "Aulia Kelas 8A",
    ["Mulut", "Lambung", "Usus Halus"],
    [
      {
        id: "t1",
        timestamp: "10:00",
        ...evaluateReagentTest("nasi", "lugol", false),
      },
    ],
    {
      p1_mechanical_need: {
        tags: ["Memperluas permukaan makanan"],
        note: "Mengunyah memperkecil ukuran makanan sehingga enzim bekerja cepat.",
      },
    }
  );
  assert.match(text, /Aulia Kelas 8A/);
  assert.match(text, /Nasi Putih/);
  assert.match(text, /Memperluas permukaan makanan/);
});
