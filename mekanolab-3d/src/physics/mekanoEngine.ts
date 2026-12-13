/**
 * Pure Analytical Physics & Photosynthesis Engine for MekanoLab 3D
 * Covers IPA SMP Kelas VIII: Usaha, Daya, Bentuk & Transformasi Energi, Fotosintesis,
 * dan Pesawat Sederhana (TP 1–9).
 */

export type ModuleId = 'usaha' | 'energi' | 'pesawat' | 'lab_km';

/* ============================================================================
 * MODUL 1: USAHA, GAYA & DAYA (TP 1–4)
 * ============================================================================ */

export type WorkScenarioId = 'dorong_kotak' | 'tarik_koper' | 'angkat_rak' | 'dorong_tembok' | 'bawa_buku';

export interface WorkScenarioInput {
  scenario: WorkScenarioId;
  pushForceN: number; // 0 .. 200 N
  angleDeg: number; // 0 .. 90 deg
  frictionN: number; // 0 .. 120 N
  massKg: number; // 1 .. 40 kg
  distanceM: number; // 0 .. 20 m
  gravity?: number; // 9.8 or 10 m/s^2
}

export interface WorkScenarioResult {
  scenario: WorkScenarioId;
  scenarioTitle: string;
  appliedAngleDeg: number;
  effectiveForceN: number;
  opposingForceN: number;
  netForceN: number;
  actualDistanceM: number;
  workJ: number;
  accelerationMs2: number;
  isZeroWork: boolean;
  zeroWorkReason: string;
  formulaSteps: string[];
}

export const WORK_SCENARIO_META: Record<
  WorkScenarioId,
  { title: string; subtitle: string; defaultAngle: number; defaultFriction: number }
> = {
  dorong_kotak: {
    title: 'Dorong Troli/Kotak',
    subtitle: 'Gaya dorong sejajar perpindahan di atas lantai (opsional gesekan).',
    defaultAngle: 0,
    defaultFriction: 20,
  },
  tarik_koper: {
    title: 'Tarik Koper Bersudut',
    subtitle: 'Gaya tarik membentuk sudut theta terhadap arah gerak mendatar.',
    defaultAngle: 35,
    defaultFriction: 15,
  },
  angkat_rak: {
    title: 'Angkat Beban ke Rak',
    subtitle: 'Gaya angkat vertikal searah kenaikan ketinggian rak.',
    defaultAngle: 0,
    defaultFriction: 0,
  },
  dorong_tembok: {
    title: 'Dorong Tembok Kokoh (W=0)',
    subtitle: 'Kasus batas: gaya besar diberikan, namun tembok tidak berpindah (s = 0).',
    defaultAngle: 0,
    defaultFriction: 0,
  },
  bawa_buku: {
    title: 'Bawa Buku Mendatar (W=0)',
    subtitle: 'Kasus batas: gaya angkat ke atas tegak lurus terhadap perpindahan mendatar (F _|_ s).',
    defaultAngle: 90,
    defaultFriction: 0,
  },
};

export function computeWorkScenario(input: WorkScenarioInput): WorkScenarioResult {
  const g = input.gravity ?? 9.8;
  const F = Math.max(0, Math.min(200, input.pushForceN));
  const m = Math.max(1, input.massKg);
  const s = Math.max(0, Math.min(20, input.distanceM));
  const f = Math.max(0, input.frictionN);
  const meta = WORK_SCENARIO_META[input.scenario];

  if (input.scenario === 'dorong_tembok') {
    return {
      scenario: input.scenario,
      scenarioTitle: meta.title,
      appliedAngleDeg: 0,
      effectiveForceN: F,
      opposingForceN: F,
      netForceN: 0,
      actualDistanceM: 0,
      workJ: 0,
      accelerationMs2: 0,
      isZeroWork: true,
      zeroWorkReason: 'Usaha = 0 J karena perpindahan s = 0 m (tembok kokoh tidak bergeser).',
      formulaSteps: [
        `F = ${F.toFixed(0)} N, s = 0 m`,
        `W = F x s = ${F.toFixed(0)} N x 0 m = 0 J`,
      ],
    };
  }

  if (input.scenario === 'bawa_buku') {
    const liftN = Number((m * g).toFixed(1));
    return {
      scenario: input.scenario,
      scenarioTitle: meta.title,
      appliedAngleDeg: 90,
      effectiveForceN: 0,
      opposingForceN: 0,
      netForceN: 0,
      actualDistanceM: s,
      workJ: 0,
      accelerationMs2: 0,
      isZeroWork: true,
      zeroWorkReason: 'Usaha gaya angkat = 0 J karena arah gaya (ke atas) tegak lurus perpindahan mendatar (cos 90 deg = 0).',
      formulaSteps: [
        `F_angkat = m x g = ${m.toFixed(0)} x ${g} = ${liftN} N (vertikal)`,
        `theta = 90 deg -> F_x = ${liftN} x cos(90 deg) = 0 N`,
        `W = 0 N x ${s.toFixed(1)} m = 0 J`,
      ],
    };
  }

  if (input.scenario === 'angkat_rak') {
    const weightN = Number((m * g).toFixed(1));
    const canLift = F >= weightN && s > 0;
    const actualDist = canLift ? s : 0;
    const workJ = Number((canLift ? F * actualDist : 0).toFixed(1));
    const netVertical = canLift ? Number((F - weightN).toFixed(1)) : 0;
    const accel = canLift ? Number((netVertical / m).toFixed(2)) : 0;
    return {
      scenario: input.scenario,
      scenarioTitle: meta.title,
      appliedAngleDeg: 0,
      effectiveForceN: F,
      opposingForceN: weightN,
      netForceN: netVertical,
      actualDistanceM: actualDist,
      workJ,
      accelerationMs2: accel,
      isZeroWork: workJ === 0,
      zeroWorkReason:
        F < weightN
          ? `Gaya angkat (${F.toFixed(0)} N) < berat beban (${weightN} N), beban belum terangkat (s = 0).`
          : s === 0
            ? 'Perpindahan vertikal s = 0 m sehingga usaha W = 0 J.'
            : '',
      formulaSteps: [
        `Berat beban w = m x g = ${m.toFixed(0)} x ${g} = ${weightN} N`,
        canLift
          ? `F_angkat = ${F.toFixed(0)} N >= ${weightN} N -> benda terangkat h = ${actualDist.toFixed(1)} m`
          : `F_angkat = ${F.toFixed(0)} N < ${weightN} N -> benda diam (h = 0 m)`,
        `W = F x h = ${F.toFixed(0)} N x ${actualDist.toFixed(1)} m = ${workJ} J`,
      ],
    };
  }

  // dorong_kotak (theta = 0) or tarik_koper (theta = angleDeg)
  const theta = input.scenario === 'dorong_kotak' ? 0 : Math.max(0, Math.min(89, input.angleDeg));
  const rad = (theta * Math.PI) / 180;
  const effForce = Number((F * Math.cos(rad)).toFixed(1));
  const netForce = Number(Math.max(0, effForce - f).toFixed(1));
  const canMove = netForce > 0 && s > 0;
  const actualDist = canMove ? s : 0;
  const workJ = Number((netForce * actualDist).toFixed(1));
  const accel = canMove ? Number((netForce / m).toFixed(2)) : 0;

  return {
    scenario: input.scenario,
    scenarioTitle: meta.title,
    appliedAngleDeg: theta,
    effectiveForceN: effForce,
    opposingForceN: f,
    netForceN: netForce,
    actualDistanceM: actualDist,
    workJ,
    accelerationMs2: accel,
    isZeroWork: workJ === 0,
    zeroWorkReason:
      netForce === 0
        ? `Gaya mendatar (${effForce} N) <= gaya gesek (${f.toFixed(0)} N), benda diam (W = 0 J).`
        : s === 0
          ? 'Perpindahan s = 0 m sehingga usaha W = 0 J.'
          : '',
    formulaSteps:
      theta > 0
        ? [
            `F_x = F cos(${theta} deg) = ${F.toFixed(0)} x ${Math.cos(rad).toFixed(2)} = ${effForce} N`,
            `Sigma F = ${effForce} N - ${f.toFixed(0)} N = ${netForce} N`,
            `W = Sigma F x s = ${netForce} N x ${actualDist.toFixed(1)} m = ${workJ} J`,
          ]
        : [
            `Sigma F = F_dorong - f_gesek = ${F.toFixed(0)} N - ${f.toFixed(0)} N = ${netForce} N`,
            `W = Sigma F x s = ${netForce} N x ${actualDist.toFixed(1)} m = ${workJ} J`,
          ],
  };
}

export interface PowerComparisonInput {
  massKg: number;
  heightM: number;
  timeSlowS: number; // 2 .. 20 s
  timeFastS: number; // 1 .. 15 s
  gravity?: number;
}

export interface PowerComparisonResult {
  workJ: number;
  powerSlowW: number;
  powerFastW: number;
  powerRatio: number;
  fasterLabel: string;
  formulaSteps: string[];
}

export function computePowerComparison(input: PowerComparisonInput): PowerComparisonResult {
  const g = input.gravity ?? 9.8;
  const m = Math.max(1, input.massKg);
  const h = Math.max(0.5, input.heightM);
  const tSlow = Math.max(0.5, input.timeSlowS);
  const tFast = Math.max(0.5, input.timeFastS);
  const workJ = Number((m * g * h).toFixed(1));
  const powerSlowW = Number((workJ / tSlow).toFixed(1));
  const powerFastW = Number((workJ / tFast).toFixed(1));
  const powerRatio = Number((powerFastW / Math.max(0.1, powerSlowW)).toFixed(2));
  const fasterLabel =
    Math.abs(powerFastW - powerSlowW) < 0.2
      ? 'Kedua mesin berdaya sama karena waktunya sama.'
      : powerFastW > powerSlowW
        ? `Mesin B menghasilkan daya ${powerRatio}x lebih besar karena t lebih singkat.`
        : `Mesin A menghasilkan daya ${(1 / Math.max(0.01, powerRatio)).toFixed(2)}x lebih besar.`;

  return {
    workJ,
    powerSlowW,
    powerFastW,
    powerRatio,
    fasterLabel,
    formulaSteps: [
      `W = m x g x h = ${m.toFixed(0)} x ${g} x ${h.toFixed(1)} = ${workJ} J (sama untuk A & B)`,
      `P_A = W / t_A = ${workJ} / ${tSlow.toFixed(1)} s = ${powerSlowW} Watt`,
      `P_B = W / t_B = ${workJ} / ${tFast.toFixed(1)} s = ${powerFastW} Watt`,
    ],
  };
}

/* ============================================================================
 * MODUL 2: BENTUK ENERGI, EK vs EP & FOTOSINTESIS (TP 5–7)
 * ============================================================================ */

export type EnergySourceId = 'matahari' | 'air' | 'angin' | 'baterai' | 'bahan_bakar';
export type EnergyConverterId = 'panel_surya' | 'turbin_generator' | 'motor_listrik' | 'elemen_pemanas';
export type EnergyOutputId = 'lampu' | 'kipas' | 'speaker' | 'pemanas_air';

export type EnergyFormColorKey = 'cahaya' | 'potensial' | 'kinetik' | 'kimia' | 'listrik' | 'kalor' | 'bunyi';

export const ENERGY_FORM_COLORS: Record<EnergyFormColorKey, { label: string; hex: string }> = {
  cahaya: { label: 'Energi Cahaya', hex: '#facc15' },
  potensial: { label: 'Energi Potensial', hex: '#3b82f6' },
  kinetik: { label: 'Energi Kinetik', hex: '#10b981' },
  kimia: { label: 'Energi Kimia', hex: '#22c55e' },
  listrik: { label: 'Energi Listrik', hex: '#06b6d4' },
  kalor: { label: 'Energi Panas (Kalor)', hex: '#f97316' },
  bunyi: { label: 'Energi Bunyi', hex: '#8b5cf6' },
};

export interface EnergyChainResult {
  compatible: boolean;
  hint: string;
  inputPowerW: number;
  efficiency01: number;
  usefulPowerW: number;
  heatLossW: number;
  stages: { title: string; form: EnergyFormColorKey }[];
  energyEquation: string;
}

const SOURCE_INFO: Record<EnergySourceId, { name: string; form: EnergyFormColorKey; powerW: number }> = {
  matahari: { name: 'Cahaya Matahari', form: 'cahaya', powerW: 1000 },
  air: { name: 'Aliran Air Bendungan', form: 'potensial', powerW: 1200 },
  angin: { name: 'Angin Kencang', form: 'kinetik', powerW: 850 },
  baterai: { name: 'Baterai / Makanan', form: 'kimia', powerW: 600 },
  bahan_bakar: { name: 'Bahan Bakar Kimia', form: 'kimia', powerW: 1400 },
};

const CONVERTER_INFO: Record<
  EnergyConverterId,
  { name: string; accepts: EnergySourceId[]; outputForm: EnergyFormColorKey; eff: number }
> = {
  panel_surya: { name: 'Panel Surya', accepts: ['matahari'], outputForm: 'listrik', eff: 0.24 },
  turbin_generator: { name: 'Turbin & Generator', accepts: ['air', 'angin', 'bahan_bakar'], outputForm: 'listrik', eff: 0.72 },
  motor_listrik: { name: 'Motor Listrik', accepts: ['baterai'], outputForm: 'kinetik', eff: 0.82 },
  elemen_pemanas: { name: 'Elemen Pemanas', accepts: ['baterai', 'bahan_bakar'], outputForm: 'kalor', eff: 0.88 },
};

const OUTPUT_INFO: Record<
  EnergyOutputId,
  { name: string; acceptsConverterForms: EnergyFormColorKey[]; form: EnergyFormColorKey; eff: number }
> = {
  lampu: { name: 'Lampu LED', acceptsConverterForms: ['listrik'], form: 'cahaya', eff: 0.78 },
  kipas: { name: 'Kipas Angin', acceptsConverterForms: ['listrik', 'kinetik'], form: 'kinetik', eff: 0.84 },
  speaker: { name: 'Speaker Audio', acceptsConverterForms: ['listrik'], form: 'bunyi', eff: 0.65 },
  pemanas_air: { name: 'Teko Pemanas Air', acceptsConverterForms: ['listrik', 'kalor'], form: 'kalor', eff: 0.9 },
};

export function computeEnergyChain(
  source: EnergySourceId,
  converter: EnergyConverterId,
  output: EnergyOutputId,
): EnergyChainResult {
  const s = SOURCE_INFO[source];
  const c = CONVERTER_INFO[converter];
  const o = OUTPUT_INFO[output];

  const sourceOk = c.accepts.includes(source);
  const outputOk = o.acceptsConverterForms.includes(c.outputForm);
  const compatible = sourceOk && outputOk;

  const totalEff = compatible ? Number((c.eff * o.eff).toFixed(2)) : 0;
  const usefulPowerW = Math.round(s.powerW * totalEff);
  const heatLossW = compatible ? s.powerW - usefulPowerW : 0;

  let hint = `Rantai valid: ${s.name} -> ${c.name} -> ${o.name} (${Math.round(totalEff * 100)}% energi berguna, sisanya terlepas sebagai kalor).`;
  if (!sourceOk) {
    const allowed = c.accepts.map((id) => SOURCE_INFO[id].name).join(' / ');
    hint = `${c.name} hanya memproses energi dari: ${allowed}. Pilih pasangan yang sesuai!`;
  } else if (!outputOk) {
    hint = `${o.name} membutuhkan masukan energi ${o.acceptsConverterForms.join('/')} dari konverter.`;
  }

  return {
    compatible,
    hint,
    inputPowerW: s.powerW,
    efficiency01: totalEff,
    usefulPowerW,
    heatLossW,
    stages: [
      { title: s.name, form: s.form },
      { title: c.name, form: c.outputForm },
      { title: o.name, form: o.form },
    ],
    energyEquation: `${ENERGY_FORM_COLORS[s.form].label} -> ${ENERGY_FORM_COLORS[c.outputForm].label} -> ${ENERGY_FORM_COLORS[o.form].label} (+ Kalor)`,
  };
}

export type MechanicalArenaId = 'skate_ramp' | 'apel_jatuh' | 'bandul';

export interface MechanicalEnergyInput {
  arena: MechanicalArenaId;
  massKg: number; // 1 .. 80 kg
  initialHeightM: number; // 1 .. 15 m
  gravity: 9.8 | 10;
  phase01: number; // 0 .. 1 cyclic or progress
  frictionOn: boolean;
  decayCycles?: number; // accumulated cycles for damped heat loss
}

export interface MechanicalEnergyResult {
  heightM: number;
  speedMs: number;
  epJ: number;
  ekJ: number;
  thermalJ: number;
  emJ: number;
  normalizedX: number; // -1 .. +1
  normalizedY: number; // 0 .. 1 fraction of initialHeightM
  formulaSteps: string[];
}

export function computeMechanicalEnergy(input: MechanicalEnergyInput): MechanicalEnergyResult {
  const m = Math.max(0.5, input.massKg);
  const h0 = Math.max(0.5, input.initialHeightM);
  const g = input.gravity;
  const emTotal = m * g * h0;

  // Cyclic height ratio yNorm in [0, 1] and horizontal coordinate xNorm in [-1, 1]
  let yNorm = 1;
  let xNorm = -1;
  if (input.arena === 'skate_ramp' || input.arena === 'bandul') {
    const theta = input.phase01 * Math.PI * 2;
    // x swings from -1 (t=0) through 0 (bottom, t=0.25) to +1 (right peak, t=0.5) and back
    xNorm = -Math.cos(theta);
    yNorm = xNorm * xNorm;
  } else {
    // apel_jatuh: realistic accelerated drop (0..0.56), brief ground pause (0.56..0.68),
    // smooth eased return up to the branch (0.68..0.94), brief settle (0.94..1.0)
    const p = input.phase01;
    if (p < 0.56) {
      const fallT = p / 0.56;
      yNorm = Math.max(0, 1 - fallT * fallT);
    } else if (p < 0.68) {
      yNorm = 0;
    } else if (p < 0.94) {
      const u = (p - 0.68) / 0.26;
      yNorm = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    } else {
      yNorm = 1;
    }
    xNorm = 0;
  }

  // When friction is enabled, mechanical energy slowly dissipates into thermal energy
  let mechFraction = 1;
  if (input.frictionOn) {
    if (input.arena === 'apel_jatuh') {
      const p = input.phase01;
      if (p < 0.56) {
        const fallT = p / 0.56;
        mechFraction = Math.max(0.1, 1 - fallT * 0.22);
      } else if (p < 0.68) {
        mechFraction = 0;
      } else if (p < 0.94) {
        const u = (p - 0.68) / 0.26;
        mechFraction = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      } else {
        mechFraction = 1;
      }
    } else {
      const cycles = Math.max(0, input.decayCycles ?? 0);
      mechFraction = Math.max(0.08, Math.exp(-0.32 * (cycles + input.phase01)));
    }
  }

  // Exact conservation: Ep + Ek + Thermal = Em_total
  const effectiveH =
    input.arena === 'apel_jatuh'
      ? h0 * yNorm
      : h0 * yNorm * (input.frictionOn ? mechFraction : 1);
  const epRaw = Math.min(emTotal * mechFraction, m * g * effectiveH);
  const ekRaw = Math.max(0, emTotal * mechFraction - epRaw);
  const thermalRaw = Math.max(0, emTotal - epRaw - ekRaw);
  const speedMs = Math.sqrt((2 * ekRaw) / m);

  const epJ = Number(epRaw.toFixed(1));
  const thermalJ = Number(thermalRaw.toFixed(1));
  const ekJ = Number(Math.max(0, emTotal - epJ - thermalJ).toFixed(1));
  const emJ = Number((epJ + ekJ + thermalJ).toFixed(1));

  return {
    heightM: Number(effectiveH.toFixed(2)),
    speedMs: Number(speedMs.toFixed(2)),
    epJ,
    ekJ,
    thermalJ,
    emJ,
    normalizedX: xNorm,
    normalizedY: h0 > 0 ? effectiveH / h0 : 0,
    formulaSteps: [
      `Ep = m x g x h = ${m.toFixed(1)} x ${g} x ${effectiveH.toFixed(2)} = ${epJ} J`,
      `Ek = 1/2 m v^2 = 0.5 x ${m.toFixed(1)} x (${speedMs.toFixed(2)})^2 = ${ekJ} J`,
      `Em = Ep + Ek + Kalor = ${epJ} + ${ekJ} + ${thermalJ} = ${emJ} J`,
    ],
  };
}

export interface PhotosynthesisInput {
  lightPct: number; // 0 .. 100
  waterPct: number; // 0 .. 100
  co2Pct: number; // 0 .. 100
}

export interface PhotosynthesisResult {
  ratePct: number;
  glucoseRate: number; // arbitrary mg/jam unit
  o2Rate: number; // mL/jam unit
  isDark: boolean;
  limitingFactor: string;
  energyFlowSummary: string;
}

export function computePhotosynthesis(input: PhotosynthesisInput): PhotosynthesisResult {
  const light = Math.max(0, Math.min(100, input.lightPct));
  const water = Math.max(0, Math.min(100, input.waterPct));
  const co2 = Math.max(0, Math.min(100, input.co2Pct));

  const isDark = light < 5;
  const ratePct = isDark ? 0 : Math.round(Math.min(light, water, co2));
  const glucoseRate = Number((ratePct * 0.48).toFixed(1));
  const o2Rate = Number((ratePct * 0.64).toFixed(1));

  let limitingFactor = 'Semua faktor mencukupi (Fotosintesis Optimal).';
  if (isDark) {
    limitingFactor = 'Kondisi Gelap: tidak ada energi foton cahaya sehingga reaksi terang & pembentukan glukosa berhenti.';
  } else if (water <= light && water <= co2 && water < 85) {
    limitingFactor = 'Faktor pembatas: Pasokan Air (H2O) dari xilem rendah.';
  } else if (co2 <= light && co2 <= water && co2 < 85) {
    limitingFactor = 'Faktor pembatas: Konsentrasi CO2 melalui stomata rendah.';
  } else if (light < 85) {
    limitingFactor = 'Faktor pembatas: Intensitas Cahaya Matahari belum maksimal.';
  }

  return {
    ratePct,
    glucoseRate,
    o2Rate,
    isDark,
    limitingFactor,
    energyFlowSummary: isDark
      ? 'Gelap: 0% Foton -> Tidak terbentuk Glukosa (C6H12O6); daun hanya berespirasi seluler.'
      : `Cahaya (${light}%) + 6 H2O (${water}%) + 6 CO2 (${co2}%) -> Glukosa (${glucoseRate} mg/jam) + 6 O2 (${o2Rate} mL/jam).`,
  };
}

/* ============================================================================
 * MODUL 3: EKSPLORASI PESAWAT SEDERHANA (TP 8)
 * ============================================================================ */

export type SimpleMachineStationId = 'tuas' | 'bidang_miring' | 'katrol' | 'roda_berporos';

export interface SimpleMachineExampleSpec {
  id: string;
  station: SimpleMachineStationId;
  name: string;
  subClass: string;
  parts: { key: string; label: string; detail: string }[];
  usageNote: string;
}

export const SIMPLE_MACHINE_CATALOG: SimpleMachineExampleSpec[] = [
  // Tuas Gol I, II, III
  {
    id: 'gunting',
    station: 'tuas',
    name: 'Gunting Baja',
    subClass: 'Tuas Golongan I (Tumpu di Tengah)',
    parts: [
      { key: 'T', label: 'Titik Tumpu (T)', detail: 'Sekrup engsel poros di bagian tengah bilah.' },
      { key: 'B', label: 'Titik Beban (B)', detail: 'Benda/kertas yang dipotong pada ujung bilah tajam.' },
      { key: 'K', label: 'Titik Kuasa (K)', detail: 'Gagang tempat jari tangan menekan.' },
    ],
    usageNote: 'Mengubah arah dan memperbesar gaya potong ketika lengan kuasa > lengan beban.',
  },
  {
    id: 'jungkat_jungkit',
    station: 'tuas',
    name: 'Jungkat-jungkit',
    subClass: 'Tuas Golongan I (Tumpu di Tengah)',
    parts: [
      { key: 'T', label: 'Titik Tumpu (T)', detail: 'Penyangga besi segitiga tepat di bawah tengah papan.' },
      { key: 'B', label: 'Titik Beban (B)', detail: 'Anak timbangan/beban di sisi kiri papan.' },
      { key: 'K', label: 'Titik Kuasa (K)', detail: 'Gaya dorong/tekan di sisi kanan papan.' },
    ],
    usageNote: 'Menyeimbangkan beban berat dengan menggeser posisi kuasa lebih jauh dari tumpu.',
  },
  {
    id: 'gerobak_dorong',
    station: 'tuas',
    name: 'Gerobak Dorong Satu Roda',
    subClass: 'Tuas Golongan II (Beban di Tengah)',
    parts: [
      { key: 'T', label: 'Titik Tumpu (T)', detail: 'Poros roda depan gerobak.' },
      { key: 'B', label: 'Titik Beban (B)', detail: 'Bak muatan berisi beban di tengah.' },
      { key: 'K', label: 'Titik Kuasa (K)', detail: 'Pegangan tangan di ujung belakang (lk selalu > lb).' },
    ],
    usageNote: 'Selalu menghasilkan KM > 1 sehingga muatan berat terasa ringan saat diangkat.',
  },
  {
    id: 'pemecah_kemiri',
    station: 'tuas',
    name: 'Pemecah Kemiri / Kacang',
    subClass: 'Tuas Golongan II (Beban di Tengah)',
    parts: [
      { key: 'T', label: 'Titik Tumpu (T)', detail: 'Engsel kuningan di ujung penjepit.' },
      { key: 'B', label: 'Titik Beban (B)', detail: 'Biji kemiri di antara rahang bergerigi.' },
      { key: 'K', label: 'Titik Kuasa (K)', detail: 'Ujung gagang tempat tangan meremas.' },
    ],
    usageNote: 'Memusatkan gaya tekan tangan menjadi gaya pecah berlipat pada cangkang keras.',
  },
  {
    id: 'pinset',
    station: 'tuas',
    name: 'Pinset Laboratorium',
    subClass: 'Tuas Golongan III (Kuasa di Tengah)',
    parts: [
      { key: 'T', label: 'Titik Tumpu (T)', detail: 'Pangkal sambungan pelat baja pegas.' },
      { key: 'K', label: 'Titik Kuasa (K)', detail: 'Jepitan ibu jari & telunjuk di bagian tengah.' },
      { key: 'B', label: 'Titik Beban (B)', detail: 'Ujung lancip penjepit objek kecil.' },
    ],
    usageNote: 'Memperbesar ketelitian & jarak gerak ujung penjepit (lb > lk).',
  },
  {
    id: 'lengan_manusia',
    station: 'tuas',
    name: 'Lengan Manusia (Bisep)',
    subClass: 'Tuas Golongan III (Kuasa di Tengah)',
    parts: [
      { key: 'T', label: 'Titik Tumpu (T)', detail: 'Sendi siku penghubung tulang lengan atas & bawah.' },
      { key: 'K', label: 'Titik Kuasa (K)', detail: 'Tendon otot bisep yang menarik lengan bawah dekat siku.' },
      { key: 'B', label: 'Titik Beban (B)', detail: 'Telapak tangan memegang barbel/beban.' },
    ],
    usageNote: 'Contoh biomekanika tubuh: gerak kecil otot bisep menghasilkan ayunan cepat pada tangan.',
  },
  // Bidang Miring
  {
    id: 'papan_truk',
    station: 'bidang_miring',
    name: 'Papan Muat Barang ke Truk',
    subClass: 'Bidang Miring (s & h)',
    parts: [
      { key: 's', label: 'Panjang Papan (s)', detail: 'Lintasan miring dari lantai ke bak truk.' },
      { key: 'h', label: 'Ketinggian (h)', detail: 'Tinggi vertikal bak truk dari tanah.' },
    ],
    usageNote: 'Memperpanjang lintasan s agar gaya dorong lebih kecil daripada mengangkat langsung.',
  },
  {
    id: 'jalan_gunung',
    station: 'bidang_miring',
    name: 'Jalan Berkelok Pegunungan',
    subClass: 'Bidang Miring Melingkar',
    parts: [
      { key: 's', label: 'Lintasan Berkelok (s)', detail: 'Jalan landai melingkari lereng gunung.' },
      { key: 'h', label: 'Tinggi Puncak (h)', detail: 'Beda ketinggian dari lembah ke puncak.' },
    ],
    usageNote: 'Memperkecil sudut tanjakan sehingga kendaraan mampu mendaki puncak dengan aman.',
  },
  {
    id: 'kapak_baji',
    station: 'bidang_miring',
    name: 'Kapak & Baji Pembelah',
    subClass: 'Bidang Miring Ganda (Baji)',
    parts: [
      { key: 's', label: 'Sisi Miring Bilah (s)', detail: 'Dua bidang miring bertemu membentuk mata tajam.' },
      { key: 'h', label: 'Tebal Punggung Baji (h)', detail: 'Mendorong serat kayu memisah ke samping.' },
    ],
    usageNote: 'Mengubah gaya ayun ke bawah menjadi gaya belah menyamping yang sangat besar.',
  },
  {
    id: 'sekrup',
    station: 'bidang_miring',
    name: 'Sekrup Berulir Baja',
    subClass: 'Bidang Miring Memilin Silinder',
    parts: [
      { key: 's', label: 'Alur Ulir (s)', detail: 'Bidang miring yang dililitkan mengitari poros silinder.' },
      { key: 'h', label: 'Jarak Ulir / Pitch (h)', detail: 'Jarak masuk vertikal setiap 1 putaran penuh.' },
    ],
    usageNote: 'Putaran kecil obeng mengikat kayu/logam dengan gaya cengkeram sangat kuat.',
  },
  // Katrol
  {
    id: 'katrol_tetap',
    station: 'katrol',
    name: 'Katrol Tetap (Sumur)',
    subClass: 'KM = 1 (Mengubah Arah Gaya)',
    parts: [
      { key: 'T', label: 'Poros Tetap', detail: 'Terikat permanen pada palang kayu atas.' },
      { key: 'n', label: '1 Tali Penopang', detail: 'Tarik ke bawah terasa lebih alami untuk menaikkan ember.' },
    ],
    usageNote: 'Gaya kuasa F sama dengan beban w, namun memanfaatkan berat badan saat menarik ke bawah.',
  },
  {
    id: 'katrol_bebas',
    station: 'katrol',
    name: 'Katrol Bebas (Konstruksi)',
    subClass: 'KM = 2 (Melipatgandakan Gaya)',
    parts: [
      { key: 'T', label: 'Roda Bergerak', detail: 'Katrol ikut naik-turun bersama beban di bawah.' },
      { key: 'n', label: '2 Segmen Tali Penopang', detail: 'Beban dibagi rata oleh 2 segmen tali (F = w / 2).' },
    ],
    usageNote: 'Mengurangi gaya tarik menjadi setengah beban dengan konsekuensi tali ditarik 2x lebih panjang.',
  },
  {
    id: 'katrol_majemuk',
    station: 'katrol',
    name: 'Katrol Majemuk / Takal Derek',
    subClass: 'KM >= 3 (Katrol Tetap + Bebas)',
    parts: [
      { key: 'T', label: 'Blok Atas & Bawah', detail: 'Gabungan roda tetap atas dan roda bebas bawah.' },
      { key: 'n', label: 'Banyak Tali Penopang (n)', detail: 'Semakin banyak lilitan tali, gaya tarik kian ringan.' },
    ],
    usageNote: 'Digunakan derek bengkel dan konstruksi untuk mengangkat mesin/beton ratusan kilogram.',
  },
  // Roda Berporos
  {
    id: 'setir_mobil',
    station: 'roda_berporos',
    name: 'Roda Kemudi (Setir)',
    subClass: 'Roda Berporos (KM = R / r)',
    parts: [
      { key: 'R', label: 'Jari-jari Lingkar Setir (R)', detail: 'Roda luar berjari-jari besar tempat tangan memutar.' },
      { key: 'r', label: 'Jari-jari Kolom Poros (r)', detail: 'Batang poros kecil di tengah menuju sistem kemudi.' },
    ],
    usageNote: 'Memutar lingkar luar R menghasilkan torsi besar pada poros kemudi r.',
  },
  {
    id: 'gagang_pintu',
    station: 'roda_berporos',
    name: 'Gagang Pintu Putar',
    subClass: 'Roda Berporos (Tuas Putar)',
    parts: [
      { key: 'R', label: 'Lengan Gagang (R)', detail: 'Panjang gagang luar tempat tangan menekan.' },
      { key: 'r', label: 'Poros Penggerak Latch (r)', detail: 'Silinder baja kecil penggerak lidah kunci pintu.' },
    ],
    usageNote: 'Mempermudah menarik pegas selot pintu yang kaku dengan dorongan ringan.',
  },
  {
    id: 'gir_sepeda',
    station: 'roda_berporos',
    name: 'Gir & Rantai Sepeda',
    subClass: 'Sistem Roda Gigi Berporos',
    parts: [
      { key: 'R', label: 'Gir Depan & Pedal (R)', detail: 'Roda gigi penggerak dihubungkan rantai ke roda belakang.' },
      { key: 'r', label: 'Poros & Gir Belakang (r)', detail: 'Memutar roda belakang lebih cepat atau bertenaga di tanjakan.' },
    ],
    usageNote: 'Mengubah kecepatan dan torsi kayuhan kaki sesuai rasio jari-jari roda gigi.',
  },
  {
    id: 'obeng',
    station: 'roda_berporos',
    name: 'Obeng Mekanik',
    subClass: 'Roda Berporos (Gagang & Batang)',
    parts: [
      { key: 'R', label: 'Gagang Karet Tebal (R)', detail: 'Diameter genggaman besar untuk memperbesar lengan torsi.' },
      { key: 'r', label: 'Batang Baja Ramping (r)', detail: 'Poros logam penggerak kepala sekrup.' },
    ],
    usageNote: 'Semakin besar rasio diameter gagang R terhadap poros r, semakin mudah memutar sekrup ketat.',
  },
];

/* ============================================================================
 * MODUL 4: LAB KUANTITATIF KEUNTUNGAN MEKANIK (TP 9)
 * ============================================================================ */

export interface LeverBalanceInput {
  loadWeightN: number; // 10 .. 120 N
  loadArmCm: number; // 10 .. 80 cm
  effortArmCm: number; // 10 .. 100 cm
  appliedEffortN: number; // 5 .. 150 N
}

export interface LeverBalanceResult {
  loadTorqueNcm: number;
  effortTorqueNcm: number;
  requiredEffortN: number;
  mechanicalAdvantage: number;
  tiltDeg: number; // -22 .. +22 deg (0 = seimbang)
  isBalanced: boolean;
  formulaSteps: string[];
}

export function computeLeverBalance(input: LeverBalanceInput): LeverBalanceResult {
  const w = Math.max(1, input.loadWeightN);
  const lb = Math.max(5, input.loadArmCm);
  const lk = Math.max(5, input.effortArmCm);
  const F = Math.max(0, input.appliedEffortN);

  const loadTorqueNcm = Number((w * lb).toFixed(1));
  const effortTorqueNcm = Number((F * lk).toFixed(1));
  const requiredEffortN = Number((loadTorqueNcm / lk).toFixed(1));
  const mechanicalAdvantage = Number((lk / lb).toFixed(2));
  const relDiff = (loadTorqueNcm - effortTorqueNcm) / Math.max(1, loadTorqueNcm);
  const isBalanced = Math.abs(relDiff) <= 0.03;
  // Positive tiltDeg = left load pulls beam down-left; zero when balanced
  const tiltDeg = isBalanced ? 0 : Number(Math.max(-22, Math.min(22, relDiff * 36)).toFixed(1));

  return {
    loadTorqueNcm,
    effortTorqueNcm,
    requiredEffortN,
    mechanicalAdvantage,
    tiltDeg,
    isBalanced,
    formulaSteps: [
      `Momen beban: w x lb = ${w.toFixed(0)} N x ${lb.toFixed(0)} cm = ${loadTorqueNcm} N.cm`,
      `Momen kuasa: F x lk = ${F.toFixed(1)} N x ${lk.toFixed(0)} cm = ${effortTorqueNcm} N.cm`,
      `F_seimbang = (w x lb) / lk = ${requiredEffortN} N | KM = lk / lb = ${mechanicalAdvantage}`,
    ],
  };
}

export interface InclinedPlaneMAInput {
  loadWeightN: number; // 20 .. 120 N
  lengthM: number; // 1.5 .. 5.0 m
  heightM: number; // 0.3 .. 2.5 m
  frictionCoeff: number; // 0 (ideal) or ~0.18 (kayu)
}

export interface InclinedPlaneMAResult {
  clampedHeightM: number;
  angleDeg: number;
  idealMA: number;
  idealEffortN: number;
  actualEffortN: number;
  actualMA: number;
  efficiencyPct: number;
  formulaSteps: string[];
}

export function computeInclinedPlaneMA(input: InclinedPlaneMAInput): InclinedPlaneMAResult {
  const w = Math.max(1, input.loadWeightN);
  const s = Math.max(1, input.lengthM);
  const h = Math.max(0.2, Math.min(s * 0.85, input.heightM));
  const mu = Math.max(0, input.frictionCoeff);

  const sinTheta = h / s;
  const cosTheta = Math.sqrt(Math.max(0, 1 - sinTheta * sinTheta));
  const angleDeg = Number(((Math.asin(sinTheta) * 180) / Math.PI).toFixed(1));
  const idealMA = Number((s / h).toFixed(2));
  const idealEffortN = Number((w * sinTheta).toFixed(1));
  const actualEffortN = Number((w * (sinTheta + mu * cosTheta)).toFixed(1));
  const actualMA = Number((w / Math.max(0.1, actualEffortN)).toFixed(2));
  const efficiencyPct = Math.round((idealEffortN / Math.max(0.1, actualEffortN)) * 100);

  return {
    clampedHeightM: Number(h.toFixed(2)),
    angleDeg,
    idealMA,
    idealEffortN,
    actualEffortN,
    actualMA,
    efficiencyPct,
    formulaSteps: [
      `KM_ideal = s / h = ${s.toFixed(2)} m / ${h.toFixed(2)} m = ${idealMA} (sudut ${angleDeg} deg)`,
      `F_ideal = w / KM_ideal = ${w.toFixed(0)} / ${idealMA} = ${idealEffortN} N`,
      mu > 0
        ? `Dengan gesekan (mu=${mu.toFixed(2)}): F_nyata = ${actualEffortN} N | KM_aktual = ${actualMA} (efisiensi ${efficiencyPct}%)`
        : `Permukaan licin ideal: F_tarik = ${actualEffortN} N | KM = ${actualMA}`,
    ],
  };
}

export type PulleyMATypeId = 'tetap' | 'bebas' | 'majemuk_3' | 'majemuk_4';

export interface PulleyMAResult {
  pulleyType: PulleyMATypeId;
  title: string;
  km: number;
  supportingStrands: number;
  effortN: number;
  ropePulledM: number;
  workLoadJ: number;
  workEffortJ: number;
  formulaSteps: string[];
}

export function computePulleyMA(
  loadWeightN: number,
  pulleyType: PulleyMATypeId,
  liftHeightM = 1.0,
): PulleyMAResult {
  const w = Math.max(1, loadWeightN);
  const h = Math.max(0.2, liftHeightM);
  const specs: Record<PulleyMATypeId, { title: string; km: number }> = {
    tetap: { title: 'Katrol Tetap', km: 1 },
    bebas: { title: 'Katrol Bebas', km: 2 },
    majemuk_3: { title: 'Katrol Majemuk (3 Tali)', km: 3 },
    majemuk_4: { title: 'Katrol Majemuk (4 Tali)', km: 4 },
  };
  const spec = specs[pulleyType];
  const effortN = Number((w / spec.km).toFixed(1));
  const ropePulledM = Number((h * spec.km).toFixed(2));
  const workLoadJ = Number((w * h).toFixed(1));
  const workEffortJ = Number((effortN * ropePulledM).toFixed(1));

  return {
    pulleyType,
    title: spec.title,
    km: spec.km,
    supportingStrands: spec.km,
    effortN,
    ropePulledM,
    workLoadJ,
    workEffortJ,
    formulaSteps: [
      `Jumlah tali penopang beban n = ${spec.km} -> KM = ${spec.km}`,
      `Gaya dinamometer F = w / KM = ${w.toFixed(0)} N / ${spec.km} = ${effortN} N`,
      `Tali ditarik s = KM x h = ${spec.km} x ${h.toFixed(2)} m = ${ropePulledM} m (W = ${workLoadJ} J kekal!)`,
    ],
  };
}
