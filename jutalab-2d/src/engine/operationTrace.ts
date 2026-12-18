import { formatIdNumber, getDigitsMap } from './terbilang';
import { PLACE_COLUMNS, RUPIAH_DENOMS } from '../types/numberLab';

export interface OperationStep {
  title: string;
  detail: string;
  exchangeFrom?: number; // First column giving a disk in this step
  topDigits?: number[];
  highlightCol?: number; // 0 = jutaan .. 6 = satuan
}

export interface AddTrace {
  a: number;
  b: number;
  result: number;
  carries: number[]; // length 7, carry INTO column i
  steps: OperationStep[];
}

export function buildAddTrace(aRaw: number, bRaw: number): AddTrace {
  const a = Math.max(0, Math.min(1_000_000, Math.trunc(aRaw)));
  const b = Math.max(0, Math.min(1_000_000 - a, Math.trunc(bRaw)));
  const result = a + b;
  const mapA = getDigitsMap(a);
  const mapB = getDigitsMap(b);
  const carries = Array(7).fill(0);
  const steps: OperationStep[] = [];

  let carry = 0;
  for (let i = 6; i >= 0; i--) {
    const col = PLACE_COLUMNS[i];
    const da = mapA[col.key];
    const db = mapB[col.key];
    carries[i] = carry;
    const sum = da + db + carry;
    const digit = sum % 10;
    const nextCarry = Math.floor(sum / 10);
    if (i === 6 || result >= col.unitValue) {
      steps.push({
        title: `Kolom ${col.label}`,
        detail: `${da} + ${db}${carry > 0 ? ` + ${carry} (simpan)` : ''} = ${sum} → tulis ${digit}${
          nextCarry > 0 ? `, simpan ${nextCarry} ke kiri` : ''
        }`,
        highlightCol: i,
        exchangeFrom: nextCarry ? i : undefined,
      });
    }
    carry = nextCarry;
  }

  return { a, b, result, carries, steps };
}

export interface SubTrace {
  a: number;
  b: number;
  result: number;
  borrowingAcrossZeros: boolean;
  adjustedTop: number[];
  steps: OperationStep[];
}

export function buildSubTrace(aRaw: number, bRaw: number): SubTrace {
  const a = Math.max(0, Math.min(1_000_000, Math.trunc(aRaw)));
  const b = Math.max(0, Math.min(a, Math.trunc(bRaw)));
  const result = a - b;
  const mapA = getDigitsMap(a);
  const mapB = getDigitsMap(b);
  const top = PLACE_COLUMNS.map((c) => mapA[c.key]);
  const bot = PLACE_COLUMNS.map((c) => mapB[c.key]);
  const steps: OperationStep[] = [];
  let borrowingAcrossZeros = false;

  for (let i = 6; i >= 0; i--) {
    const col = PLACE_COLUMNS[i];
    if (top[i] < bot[i]) {
      let j = i - 1;
      while (j >= 0 && top[j] === 0) {
        borrowingAcrossZeros = true;
        j--;
      }
      if (j >= 0) {
        top[j] -= 1;
        for (let k = j + 1; k < i; k++) {
          top[k] += 9;
        }
        top[i] += 10;
        steps.push({
          title: `Pinjam untuk ${col.label}`,
          detail:
            j < i - 1
              ? `Melintasi nol dari ${PLACE_COLUMNS[j].label}: nilai menjadi ${top[i]}, lalu ${top[i]} − ${bot[i]} = ${top[i] - bot[i]}`
              : `Pinjam 1 dari ${PLACE_COLUMNS[j].label}: ${top[i]} − ${bot[i]} = ${top[i] - bot[i]}`,
          highlightCol: i,
          exchangeFrom: j,
          topDigits: [...top],
        });
      }
    } else if (i === 6 || a >= col.unitValue) {
      steps.push({
        title: `Kolom ${col.label}`,
        detail: `${top[i]} − ${bot[i]} = ${top[i] - bot[i]}`,
        highlightCol: i,
        topDigits: [...top],
      });
    }
  }

  return { a, b, result, borrowingAcrossZeros, adjustedTop: top, steps };
}

export interface AreaCell {
  partA: number;
  partB: number;
  product: number;
}

export interface MulTrace {
  a: number;
  b: number;
  result: number;
  partsA: number[];
  partsB: number[];
  grid: AreaCell[][];
  steps: OperationStep[];
}

function splitNonZeroParts(n: number): number[] {
  const s = String(Math.trunc(n));
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const d = Number(s[i]);
    if (d > 0) out.push(d * Math.pow(10, s.length - 1 - i));
  }
  return out.length ? out : [0];
}

export function buildMulTrace(aRaw: number, bRaw: number): MulTrace {
  const a = Math.max(1, Math.min(1_000_000, Math.trunc(aRaw)));
  const maxB = Math.max(1, Math.floor(1_000_000 / a));
  const b = Math.max(1, Math.min(maxB, Math.trunc(bRaw)));
  const result = a * b;
  const partsA = splitNonZeroParts(a);
  const partsB = splitNonZeroParts(b);
  const grid: AreaCell[][] = partsB.map((pb) =>
    partsA.map((pa) => ({ partA: pa, partB: pb, product: pa * pb })),
  );
  const steps: OperationStep[] = partsB.map((pb, rIdx) => {
    const rowSum = grid[rIdx].reduce((s, c) => s + c.product, 0);
    return {
      title: `Baris × ${formatIdNumber(pb)}`,
      detail: `${formatIdNumber(a)} × ${formatIdNumber(pb)} = ${formatIdNumber(rowSum)}`,
    };
  });
  steps.push({
    title: 'Jumlahkan Hasil Kali Bagian',
    detail: `Total akhir = ${formatIdNumber(result)}`,
  });
  return { a, b, result, partsA, partsB, grid, steps };
}

export interface PorogapitRow {
  bringDown: number;
  partialDividend: number;
  quotientDigit: number;
  product: number;
  remainder: number;
}

export interface DivTrace {
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: number;
  rows: PorogapitRow[];
  steps: OperationStep[];
}

export function buildDivTrace(dividendRaw: number, divisorRaw: number): DivTrace {
  const dividend = Math.max(1, Math.min(1_000_000, Math.trunc(dividendRaw)));
  const divisor = Math.max(1, Math.min(99, Math.trunc(divisorRaw)));
  const quotient = Math.floor(dividend / divisor);
  const remainder = dividend % divisor;

  const digits = String(dividend).split('').map(Number);
  const rows: PorogapitRow[] = [];
  const steps: OperationStep[] = [];
  let current = 0;

  for (let i = 0; i < digits.length; i++) {
    current = current * 10 + digits[i];
    const qDigit = Math.floor(current / divisor);
    const prod = qDigit * divisor;
    const rem = current - prod;
    if (rows.length > 0 || qDigit > 0 || i === digits.length - 1) {
      rows.push({
        bringDown: digits[i],
        partialDividend: current,
        quotientDigit: qDigit,
        product: prod,
        remainder: rem,
      });
      steps.push({
        title: `Langkah ${rows.length}`,
        detail: `Bagi ${formatIdNumber(current)} ÷ ${divisor} = ${qDigit}, sisa ${rem} (${qDigit} × ${divisor} = ${prod})`,
      });
    }
    current = rem;
  }

  return { dividend, divisor, quotient, remainder, rows, steps };
}

export function makeGreedyRupiah(amount: number): Record<number, number> {
  let rem = Math.max(0, Math.round(amount / 100) * 100);
  const counts: Record<number, number> = {};
  for (const d of RUPIAH_DENOMS) {
    const q = Math.floor(rem / d.value);
    if (q > 0) {
      counts[d.value] = q;
      rem -= q * d.value;
    } else {
      counts[d.value] = 0;
    }
  }
  return counts;
}

export function sumRupiah(counts: Record<number, number>): number {
  let total = 0;
  for (const d of RUPIAH_DENOMS) {
    total += (counts[d.value] ?? 0) * d.value;
  }
  return total;
}
