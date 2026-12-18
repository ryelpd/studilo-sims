import type { PreservationInput, PreservationResult } from '../types/heritage';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Deterministic 0..30-year heritage preservation simulation model (Module 4A).
 * Drives a 5-keyframe Nano Banana 3 diorama evolution spectrum (stageValue in [-1, +1]):
 *  -1.0 : +30 Tahun Diabaikan (Lapuk & Terlupakan)
 *  -0.5 : +10 Tahun Mulai Terabaikan (Sepi & Rentan)
 *   0.0 : Hari Ini / Tahun 0 (Kondisi Awal)
 *  +0.5 : +10..15 Tahun Dijaga (Terawat & Bersih)
 *  +1.0 : +30 Tahun Puncak Lestari (Festival Budaya Hidup & Generasi Muda Aktif)
 */
export function simulatePreservation(input: PreservationInput): PreservationResult {
  const year = clamp(Math.round(input.year), 0, 30);
  const kesadaran = clamp(input.kesadaranMasyarakat, 0, 100);
  const perawatan = clamp(input.perawatanRutin, 0, 100);
  const dokumentasi = clamp(input.dokumentasiSekolah, 0, 100);

  // Weighted stewardship score (0..100)
  const stewardship = 0.4 * kesadaran + 0.35 * perawatan + 0.25 * dokumentasi;
  const progress = year / 30; // 0..1

  const computeAtYear = (t: number): number => {
    const p = t / 30;
    const baseStart = 72; // Starting condition today

    if (input.mode === 'diabaikan') {
      const neglectSeverity = 1 - (stewardship / 100) * 0.22;
      const drop = 62 * Math.pow(p, 0.85) * neglectSeverity;
      return Math.round(clamp(baseStart - drop, 8, 100));
    }

    // Mode 'dijaga': grows toward sustainable peak (or sags if stewardship sliders are very low)
    const target = clamp(40 + stewardship * 0.59, 36, 99);
    const eased = 1 - Math.pow(1 - p, 1.35);
    const val = baseStart + (target - baseStart) * eased;
    return Math.round(clamp(val, 10, 100));
  };

  const kelestarianIndex = computeAtYear(year);
  const decayRatio = Number(clamp((95 - kelestarianIndex) / 85, 0, 1).toFixed(3));

  // Continuous stageValue (-1..+1) so dragging either Garis Waktu OR the 3 Faktor sliders visibly morphs the diorama
  let stageValue = 0;
  if (input.mode === 'diabaikan') {
    const neglectSeverity = 0.78 + (1 - stewardship / 100) * 0.22;
    stageValue = -clamp(Math.pow(progress, 0.88) * neglectSeverity, 0, 1);
  } else {
    // Stewardship 20..100 maps peak potential at year 30 from -0.25 (weak effort) up to +1.0 (vibrant festival)
    const peakStage = ((stewardship - 35) / 58); // ~ -0.26 at 20%, +0.78 at 80%, +1.0 at 93%+
    const eased = 1 - Math.pow(1 - progress, 1.25);
    stageValue = clamp(peakStage * eased, -0.45, 1);
  }
  stageValue = Number(stageValue.toFixed(3));

  let stageLabel = 'Kondisi Awal Hari Ini';
  if (stageValue >= 0.72) {
    stageLabel = 'Puncak Lestari & Festival Budaya Hidup';
  } else if (stageValue >= 0.22) {
    stageLabel = 'Terawat Bersih & Dikunjungi Warga';
  } else if (stageValue <= -0.7) {
    stageLabel = 'Rusak, Lapuk & Mulai Terlupakan';
  } else if (stageValue <= -0.22) {
    stageLabel = 'Mulai Sepi, Kusam & Kurang Terawat';
  }

  let status: PreservationResult['status'] = 'terawat';
  let statusLabel = 'Terawat & Lestari';
  let summary =
    stageValue >= 0.72
      ? 'Luar biasa! Setelah puluhan tahun dijaga bersama, warisan budaya semakin hidup, ramai festival pelajar, dan membanggakan daerah.'
      : stageValue >= 0.22
        ? 'Warisan budaya mulai makin terawat bersih, dipelajari anak-anak sekolah, dan memberi manfaat nyata bagi warga sekitar.'
        : 'Kondisi awal hari ini masih cukup baik. Geser garis waktu atau tingkatkan faktor pelestarian untuk melihat perubahannya hingga 30 tahun ke depan!';

  if (kelestarianIndex < 40) {
    status = 'terancam';
    statusLabel = 'Terancam Pudar';
    summary =
      'Karena lama diabaikan, tempat bersejarah menjadi lapuk/tutup dan generasi muda tak lagi mengenal tradisi daerahnya. Perlu aksi segera!';
  } else if (kelestarianIndex < 70) {
    status = 'rentan';
    statusLabel = 'Perlu Perhatian';
    summary =
      'Warisan budaya mulai sepi dan rentan memudar jika kesadaran warga, perawatan rutin, serta kegiatan sekolah tidak ditingkatkan.';
  }

  const milestones = [0, 10, 20, 30].map((y) => ({
    year: y,
    index: computeAtYear(y),
  }));

  return {
    year,
    kelestarianIndex,
    decayRatio,
    stageValue,
    stageLabel,
    status,
    statusLabel,
    summary,
    milestones,
  };
}
