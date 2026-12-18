import { PLACE_COLUMNS, type PlaceKey } from '../types/numberLab';

const ONES = [
  '',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
];

function spellUnderThousand(n: number): string {
  const num = Math.trunc(n);
  if (num === 0) return '';
  if (num < 12) return ONES[num];
  if (num < 20) return `${ONES[num - 10]} belas`;
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const rem = num % 10;
    return rem === 0 ? `${ONES[tens]} puluh` : `${ONES[tens]} puluh ${ONES[rem]}`;
  }
  const hundreds = Math.floor(num / 100);
  const rem = num % 100;
  const head = hundreds === 1 ? 'seratus' : `${ONES[hundreds]} ratus`;
  return rem === 0 ? head : `${head} ${spellUnderThousand(rem)}`;
}

export function terbilangId(value: number): string {
  const n = Math.max(0, Math.min(1_000_000, Math.trunc(value)));
  if (n === 0) return 'nol';
  if (n === 1_000_000) return 'satu juta';

  const thousands = Math.floor(n / 1000);
  const units = n % 1000;
  const parts: string[] = [];

  if (thousands > 0) {
    parts.push(thousands === 1 ? 'seribu' : `${spellUnderThousand(thousands)} ribu`);
  }
  if (units > 0) {
    parts.push(spellUnderThousand(units));
  }
  return parts.join(' ');
}

export interface ClassSpeechSegment {
  classGroup: 'Jutaan' | 'Ribuan' | 'Satuan';
  text: string;
  color: string;
  bgSoft: string;
}

export function terbilangSegments(value: number): ClassSpeechSegment[] {
  const n = Math.max(0, Math.min(1_000_000, Math.trunc(value)));
  if (n === 0) {
    return [{ classGroup: 'Satuan', text: 'nol', color: '#dc2626', bgSoft: '#fee2e2' }];
  }
  if (n === 1_000_000) {
    return [{ classGroup: 'Jutaan', text: 'satu juta', color: '#9333ea', bgSoft: '#f3e8ff' }];
  }
  const segs: ClassSpeechSegment[] = [];
  const thousands = Math.floor(n / 1000);
  const units = n % 1000;
  if (thousands > 0) {
    segs.push({
      classGroup: 'Ribuan',
      text: thousands === 1 ? 'seribu' : `${spellUnderThousand(thousands)} ribu`,
      color: '#2563eb',
      bgSoft: '#dbeafe',
    });
  }
  if (units > 0) {
    segs.push({
      classGroup: 'Satuan',
      text: spellUnderThousand(units),
      color: '#16a34a',
      bgSoft: '#dcfce7',
    });
  }
  return segs;
}

export function formatIdNumber(n: number): string {
  return Math.trunc(n).toLocaleString('id-ID');
}

export function formatRupiah(n: number): string {
  return `Rp ${formatIdNumber(n)}`;
}

export function getDigitsMap(value: number): Record<PlaceKey, number> {
  const n = Math.max(0, Math.min(1_000_000, Math.trunc(value)));
  return {
    jutaan: Math.floor(n / 1_000_000) % 10,
    ratusan_ribu: Math.floor(n / 100_000) % 10,
    puluhan_ribu: Math.floor(n / 10_000) % 10,
    ribuan: Math.floor(n / 1_000) % 10,
    ratusan: Math.floor(n / 100) % 10,
    puluhan: Math.floor(n / 10) % 10,
    satuan: n % 10,
  };
}

export function fromDigitsMap(map: Record<PlaceKey, number>): number {
  let total = 0;
  for (const col of PLACE_COLUMNS) {
    total += (map[col.key] ?? 0) * col.unitValue;
  }
  return Math.min(1_000_000, Math.max(0, total));
}

export function getZeroPlaceholders(value: number): PlaceKey[] {
  const n = Math.max(0, Math.min(1_000_000, Math.trunc(value)));
  const map = getDigitsMap(n);
  let started = false;
  const zeros: PlaceKey[] = [];
  for (const col of PLACE_COLUMNS) {
    const d = map[col.key];
    if (d > 0) started = true;
    else if (started) zeros.push(col.key);
  }
  return zeros;
}

export function decomposeExpanded(value: number): { key: PlaceKey; expanded: number; color: string }[] {
  const map = getDigitsMap(value);
  return PLACE_COLUMNS.map((col) => ({
    key: col.key,
    expanded: map[col.key] * col.unitValue,
    color: col.color,
  })).filter((item) => item.expanded > 0);
}
