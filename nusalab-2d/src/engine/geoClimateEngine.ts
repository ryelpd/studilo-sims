import { ASSET_PATHS } from '../data/nusalabData';
import type { MonsoonState } from '../types/geography';

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

/**
 * Evaluates Indonesian tropical monsoon conditions for a given month (0=Jan .. 11=Dec).
 * Oct–Mar (months 9,10,11,0,1,2): Angin Muson Barat (from Asia/Indian Ocean -> Rainy Season).
 * Apr–Sep (months 3..8): Angin Muson Timur (from dry Australia -> Dry Season).
 */
export function evaluateMonsoon(monthIndex: number): MonsoonState {
  const idx = ((Math.round(monthIndex) % 12) + 12) % 12;
  const isWestMonsoon = idx >= 9 || idx <= 2;

  if (isWestMonsoon) {
    // Peak rainfall around Dec-Feb
    const peakDist = idx <= 2 ? Math.abs(idx - 1) : Math.abs(idx - 11);
    const rainfallPct = Math.max(68, 94 - peakDist * 7);
    return {
      monthIndex: idx,
      monthName: MONTH_NAMES[idx],
      seasonType: 'hujan',
      seasonLabel: 'Musim Hujan',
      windName: 'Angin Muson Barat',
      windDirectionText: 'Bertiup dari Benua Asia & Samudra Hindia ke arah tenggara',
      windAngleDeg: 35,
      rainfallPct,
      sunlightPct: 68,
      tempRangeC: '25°C – 29°C',
      humidityPct: 86,
      forestFertilityPct: 95,
      forestStatus: 'Sangat Subur • Paru-paru Dunia',
      coralHealthPct: 92,
      coralStatus: 'Laut Hangat • Segitiga Karang',
      dioramaPath: ASSET_PATHS.zamrudHujan,
      ecologicalNote:
        'Angin Muson Barat membawa uap air melimpah dari Samudra Hindia sehingga curah hujan tinggi menyuburkan hutan hujan tropis ("zamrud") dan mengairi lahan pertanian.',
    };
  }

  // East Monsoon (Apr-Sep), peak dryness around Jul-Aug
  const dryPeakDist = Math.abs(idx - 7);
  const rainfallPct = Math.min(48, 22 + dryPeakDist * 6);
  return {
    monthIndex: idx,
    monthName: MONTH_NAMES[idx],
    seasonType: 'kemarau',
    seasonLabel: 'Musim Kemarau',
    windName: 'Angin Muson Timur',
    windDirectionText: 'Bertiup dari Benua Australia yang kering ke arah barat laut',
    windAngleDeg: 215,
    rainfallPct,
    sunlightPct: 92,
    tempRangeC: '27°C – 31°C',
    humidityPct: 64,
    forestFertilityPct: 78,
    forestStatus: 'Hijau Stabil • Sabana Kering',
    coralHealthPct: 96,
    coralStatus: 'Air Jernih • Terumbu Karang Kaya',
    dioramaPath: ASSET_PATHS.zamrudKemarau,
    ecologicalNote:
      'Angin Muson Timur bertiup dari daratan Benua Australia yang relatif kering sehingga langit lebih cerah, curah hujan menurun, dan sinar Matahari tetap hangat sepanjang hari.',
  };
}

export function getAstronomicalVsGeographicComparison() {
  return {
    astronomical: {
      title: 'Letak Astronomis',
      coords: '6° LU – 11° LS dan 95° BT – 141° BT',
      effect: 'Menjadikan Indonesia dilalui Garis Khatulistiwa (0°) dan beriklim tropis hangat sepanjang tahun.',
      highlights: [
        'Sinar Matahari bersinar rata-rata 12 jam setiap hari',
        'Suhu udara hangat stabil (26°C – 30°C)',
        'Memiliki 3 zona waktu: WIB, WITA, dan WIT',
      ],
    },
    geographic: {
      title: 'Letak Geografis',
      coords: 'Di antara Benua Asia & Australia, serta Samudra Hindia & Pasifik',
      effect: 'Membuat Indonesia berada di Posisi Silang Dunia dan mengalami pergantian Angin Muson Barat & Timur.',
      highlights: [
        'Memasok uap air berlimpah dari dua samudra luas',
        'Melahirkan musim hujan dan kemarau yang teratur',
        'Menjadi jalur perdagangan dan pertemuan budaya dunia',
      ],
    },
  };
}
