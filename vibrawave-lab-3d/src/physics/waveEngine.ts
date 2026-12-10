/**
 * Pure analytical physics engine for VibraWave Lab 3D
 * Covers IPA SMP Kelas VIII Bab 8: Getaran, Gelombang, dan Bunyi (TP 1–10).
 */

export type ModuleId = 'getaran' | 'gelombang' | 'akustik' | 'pemantulan';
export type VibrationObjectType = 'bandul' | 'pegas' | 'penggaris';
export type WaveModeType = 'transversal' | 'longitudinal' | 'split';
export type AcousticsLabType = 'vakum' | 'medium' | 'spektrum' | 'garpu' | 'kolom';
export type EchoLabType = 'tebing' | 'sonar' | 'studio';
export type MediumType = 'udara' | 'air' | 'besi';
export type RoomMaterialType = 'beton' | 'kayu' | 'busa';
export type SoundZoneId = 'infrasonik' | 'audiosonik' | 'ultrasonik';

export interface OscillationResult {
  period: number;
  frequency: number;
  angularFreq: number;
}

export const EARTH_GRAVITY = 9.81;

/**
 * Modul 1 (TP 1 & 2): Bandul Sederhana
 * T = 2 * pi * sqrt(l / g), f = 1 / T
 */
export function computePendulum(lengthM: number, g: number = EARTH_GRAVITY): OscillationResult {
  const safeL = Math.max(0.05, lengthM);
  const safeG = Math.max(0.1, g);
  const period = 2 * Math.PI * Math.sqrt(safeL / safeG);
  const frequency = 1 / period;
  const angularFreq = 2 * Math.PI * frequency;
  return { period, frequency, angularFreq };
}

/**
 * Modul 1 (TP 1 & 2): Pegas Bermassa
 * T = 2 * pi * sqrt(m / k), f = 1 / T
 */
export function computeSpring(massKg: number, kNPerM: number): OscillationResult {
  const safeM = Math.max(0.05, massKg);
  const safeK = Math.max(1, kNPerM);
  const period = 2 * Math.PI * Math.sqrt(safeM / safeK);
  const frequency = 1 / period;
  const angularFreq = 2 * Math.PI * frequency;
  return { period, frequency, angularFreq };
}

/**
 * Modul 1 (TP 1 & 2): Penggaris / Senar di Tepi Meja
 * Cantilever model: natural frequency scales inversely with L^2.
 * Calibrated for a thin 10–30 cm lab steel ruler (visible slow-mo friendly ~1.2–10.8 Hz).
 */
export function computeRuler(lengthCm: number, stiffnessFactor: number = 1080): OscillationResult {
  const safeLen = Math.max(5, lengthCm);
  const frequency = stiffnessFactor / (safeLen * safeLen);
  const period = 1 / frequency;
  const angularFreq = 2 * Math.PI * frequency;
  return { period, frequency, angularFreq };
}

/**
 * Modul 1 (TP 2): Hubungan Periode & Frekuensi dari Stopwatch
 * T = t / n, f = n / t
 */
export function computeOscillationMetrics(cyclesN: number, elapsedSec: number): { period: number; frequency: number } {
  if (cyclesN <= 0 || elapsedSec <= 0) {
    return { period: 0, frequency: 0 };
  }
  return {
    period: elapsedSec / cyclesN,
    frequency: cyclesN / elapsedSec,
  };
}

export interface WaveKinematicsResult {
  period: number;
  wavelength: number;
  waveNumber: number;
  angularFreq: number;
}

/**
 * Modul 2 (TP 3 & 4): Kinematika Gelombang Mekanik
 * v = lambda * f  =>  lambda = v / f = v * T
 */
export function computeWaveKinematics(frequencyHz: number, waveSpeedMs: number): WaveKinematicsResult {
  const safeF = Math.max(0.05, frequencyHz);
  const safeV = Math.max(0.1, waveSpeedMs);
  const period = 1 / safeF;
  const wavelength = safeV / safeF;
  const waveNumber = (2 * Math.PI) / wavelength;
  const angularFreq = 2 * Math.PI * safeF;
  return { period, wavelength, waveNumber, angularFreq };
}

export interface WaveApplicationCard {
  id: string;
  title: string;
  waveCategory: string;
  frequencyRange: string;
  description: string;
  accentColor: string;
}

/**
 * Modul 2 (TP 5): Etalase Manfaat Gelombang dalam Kehidupan Sehari-hari
 */
export const WAVE_APPLICATIONS: WaveApplicationCard[] = [
  {
    id: 'radio-wifi',
    title: 'Gelombang Radio & Wi-Fi',
    waveCategory: 'Gelombang Transversal Elektromagnetik',
    frequencyRange: '3 kHz - 300 GHz (Wi-Fi 2,4 / 5 GHz)',
    description:
      'Merambat tanpa medium melalui ruang hampa maupun udara untuk mentransmisikan suara, video, dan data internet nirkabel jarak jauh.',
    accentColor: '#0284c7',
  },
  {
    id: 'microwave',
    title: 'Gelombang Mikro (Microwave)',
    waveCategory: 'Gelombang Transversal Elektromagnetik',
    frequencyRange: '2,45 GHz (Oven) & Radar',
    description:
      'Menggetarkan molekul air dalam makanan secara cepat untuk memanaskan secara merata, serta digunakan dalam radar pesawat dan satelit.',
    accentColor: '#d97706',
  },
  {
    id: 'xray',
    title: 'Sinar-X (Rontgen Medis)',
    waveCategory: 'Gelombang Transversal Berenergi Tinggi',
    frequencyRange: '30 PHz - 30 EHz',
    description:
      'Memiliki panjang gelombang sangat pendek dan daya tembus tinggi untuk memotret struktur tulang dan organ dalam tanpa pembedahan.',
    accentColor: '#059669',
  },
  {
    id: 'seismic-water',
    title: 'Seismograf & Gelombang Air',
    waveCategory: 'Gelombang Mekanik (Longitudinal & Transversal)',
    frequencyRange: '0,01 Hz - 20 Hz',
    description:
      'Gelombang P (longitudinal) dan S (transversal) gempa bumi dicatat seismograf untuk mendeteksi episentrum dan peringatan dini tsunami.',
    accentColor: '#7c3aed',
  },
];

export interface MediumDescriptor {
  id: MediumType;
  name: string;
  speedMs: number;
  stateLabel: string;
  explanation: string;
}

/**
 * Modul 3 (TP 6): Kecepatan Rambat Bunyi pada Berbagai Medium
 */
export const MEDIUM_DESCRIPTORS: Record<MediumType, MediumDescriptor> = {
  udara: {
    id: 'udara',
    name: 'Udara (Gas)',
    speedMs: 340,
    stateLabel: 'Partikel renggang',
    explanation: 'Jarak antar partikel gas berjauhan sehingga tumbukan antar molekul membutuhkan waktu lebih lama (~340 m/s pada 15 °C).',
  },
  air: {
    id: 'air',
    name: 'Air (Zat Cair)',
    speedMs: 1500,
    stateLabel: 'Partikel agak rapat',
    explanation: 'Molekul zat cair lebih rapat dibanding gas sehingga getaran bunyi berpindah ~4,4 kali lebih cepat (~1.500 m/s).',
  },
  besi: {
    id: 'besi',
    name: 'Besi (Zat Padat)',
    speedMs: 5100,
    stateLabel: 'Partikel sangat rapat',
    explanation: 'Ikatan atom padatan sangat kaku dan rapat, menyebabkan gelombang longitudinal merambat paling cepat (~5.100 m/s).',
  },
};

export interface SpectrumClassification {
  zone: SoundZoneId;
  label: string;
  rangeLabel: string;
  hearableByHuman: boolean;
  examples: string[];
  description: string;
}

/**
 * Modul 3 (TP 7): Klasifikasi Spektrum Frekuensi Bunyi
 * Infrasonik: < 20 Hz | Audiosonik: 20 - 20.000 Hz | Ultrasonik: > 20.000 Hz
 */
export function classifySoundSpectrum(freqHz: number): SpectrumClassification {
  if (freqHz < 20) {
    return {
      zone: 'infrasonik',
      label: 'Infrasonik',
      rangeLabel: '< 20 Hz',
      hearableByHuman: false,
      examples: ['Gajah', 'Paus Biru', 'Jangkrik', 'Gelombang Gempa (Seismograf)'],
      description: 'Frekuensi terlalu rendah untuk didengar manusia, namun mampu merambat sangat jauh menembus tanah dan lautan.',
    };
  }
  if (freqHz <= 20000) {
    return {
      zone: 'audiosonik',
      label: 'Audiosonik',
      rangeLabel: '20 - 20.000 Hz',
      hearableByHuman: true,
      examples: ['Suara Manusia', 'Alat Musik', 'Garpu Tala', 'Bel Sekolah'],
      description: 'Rentang frekuensi yang dapat ditangkap oleh telinga manusia normal. Frekuensi tinggi terdengar nyaring (pitch tinggi).',
    };
  }
  return {
    zone: 'ultrasonik',
    label: 'Ultrasonik',
    rangeLabel: '> 20.000 Hz',
    hearableByHuman: false,
    examples: ['Kelelawar', 'Lumba-lumba', 'USG Medis', 'SONAR Kapal'],
    description: 'Frekuensi sangat tinggi dengan panjang gelombang pendek, ideal untuk ekolokasi dan pencitraan presisi tinggi.',
  };
}

export interface TuningForkResonanceResult {
  isResonant: boolean;
  couplingRatio: number;
  sympatheticAmplitude: number;
  deltaHz: number;
}

/**
 * Modul 3 (TP 8): Resonansi Garpu Tala Kembar
 * Peaks sharply at 1.0 when freqA === freqB.
 */
export function computeTuningForkResonance(freqA: number, freqB: number): TuningForkResonanceResult {
  const deltaHz = Math.abs(freqA - freqB);
  const bandwidth = 14; // Hz half-width for clear educational contrast
  const couplingRatio = 1 / (1 + Math.pow(deltaHz / bandwidth, 2));
  const isResonant = deltaHz < 1e-6;
  const sympatheticAmplitude = isResonant ? 1.0 : Math.min(0.22, couplingRatio * 0.45);
  return { isResonant, couplingRatio, sympatheticAmplitude, deltaHz };
}

export interface AirColumnResonanceResult {
  wavelengthCm: number;
  harmonicsCm: [number, number, number];
  resonanceIntensity: number;
  activeHarmonic: 1 | 2 | 3 | null;
}

/**
 * Modul 3 (TP 8): Resonansi Kolom Udara (Tabung Tertutup Satu Ujung)
 * Resonansi terjadi pada L_n = (2n - 1) * lambda / 4, untuk n = 1, 2, 3.
 */
export function computeAirColumnResonance(
  freqHz: number,
  airColumnCm: number,
  speedMs: number = 340,
): AirColumnResonanceResult {
  const safeF = Math.max(50, freqHz);
  const wavelengthCm = (speedMs / safeF) * 100;
  const l1 = wavelengthCm / 4;
  const l2 = (3 * wavelengthCm) / 4;
  const l3 = (5 * wavelengthCm) / 4;
  const harmonicsCm: [number, number, number] = [l1, l2, l3];

  let bestIntensity = 0;
  let activeHarmonic: 1 | 2 | 3 | null = null;
  const toleranceCm = Math.max(2.2, wavelengthCm * 0.045);

  harmonicsCm.forEach((targetL, idx) => {
    const diff = Math.abs(airColumnCm - targetL);
    const intensity = Math.exp(-Math.pow(diff / toleranceCm, 2));
    if (intensity > bestIntensity) {
      bestIntensity = intensity;
      if (intensity > 0.65) {
        activeHarmonic = (idx + 1) as 1 | 2 | 3;
      }
    }
  });

  return {
    wavelengthCm,
    harmonicsCm,
    resonanceIntensity: bestIntensity,
    activeHarmonic,
  };
}

/**
 * Modul 4 (TP 9): Kelajuan Bunyi di Udara berdasarkan Suhu
 * v = 331 + 0.6 * T (m/s)
 */
export function computeSoundSpeedAir(tempC: number): number {
  return 331 + 0.6 * tempC;
}

export interface EchoResult {
  speedMs: number;
  oneWaySec: number;
  roundTripSec: number;
  isDistinctEcho: boolean;
}

/**
 * Modul 4 (TP 9 & 10): Pemantulan Bunyi di Tebing / Lapangan Terbuka
 * s = (v * t) / 2  =>  t = 2s / v
 * Gema terdengar jelas terpisah dari bunyi asli bila jeda >= 0,1 detik.
 */
export function computeEcho(distanceM: number, tempC: number): EchoResult {
  const safeDist = Math.max(1, distanceM);
  const speedMs = computeSoundSpeedAir(tempC);
  const oneWaySec = safeDist / speedMs;
  const roundTripSec = (2 * safeDist) / speedMs;
  return {
    speedMs,
    oneWaySec,
    roundTripSec,
    isDistinctEcho: roundTripSec >= 0.1,
  };
}

export interface SonarResult {
  speedMs: number;
  roundTripSec: number;
  computedDepthM: number;
}

/**
 * Modul 4 (TP 10): SONAR Kapal (Kedalaman Laut)
 * d = (v * t) / 2
 */
export function computeSonar(depthM: number, waterSpeedMs: number = 1500): SonarResult {
  const safeDepth = Math.max(5, depthM);
  const speedMs = Math.max(100, waterSpeedMs);
  const roundTripSec = (2 * safeDepth) / speedMs;
  const computedDepthM = (speedMs * roundTripSec) / 2;
  return {
    speedMs,
    roundTripSec,
    computedDepthM,
  };
}

export interface RoomMaterialDescriptor {
  id: RoomMaterialType;
  label: string;
  reflectionCoeff: number;
  absorptionCoeff: number;
  reverberationTimeSec: number;
  acousticEffect: string;
  description: string;
}

/**
 * Modul 4 (TP 10): Studio Akustik — Gaung (Kerdam) vs Peredam Bunyi
 */
export const ROOM_MATERIALS: Record<RoomMaterialType, RoomMaterialDescriptor> = {
  beton: {
    id: 'beton',
    label: 'Beton & Kaca Keras',
    reflectionCoeff: 0.92,
    absorptionCoeff: 0.08,
    reverberationTimeSec: 1.85,
    acousticEffect: 'Gaung Kuat (Kerdam)',
    description:
      'Permukaan keras memantulkan ~92% energi bunyi sehingga bunyi pantul menumpuk sebagian pada bunyi asli dan membuat suara bergema tidak jelas.',
  },
  kayu: {
    id: 'kayu',
    label: 'Panel Kayu Akustik',
    reflectionCoeff: 0.55,
    absorptionCoeff: 0.45,
    reverberationTimeSec: 0.68,
    acousticEffect: 'Pantulan Sedang (Hangat)',
    description:
      'Kayu menyerap sebagian frekuensi tinggi dan memantulkan sisanya secara merata, sering dipakai pada aula musik dan teater.',
  },
  busa: {
    id: 'busa',
    label: 'Busa Akustik & Karpet',
    reflectionCoeff: 0.12,
    absorptionCoeff: 0.88,
    reverberationTimeSec: 0.16,
    acousticEffect: 'Peredam Maksimal (Suara Jernih)',
    description:
      'Pori-pori busa piramidal dan karpet tebal menyerap ~88% gelombang bunyi, menghilangkan gaung sehingga rekaman terdengar sangat jernih.',
  },
};
