import type { MixedNumber, Rational } from '../types/fraction';

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  const x = Math.abs(Math.trunc(a)) || 1;
  const y = Math.abs(Math.trunc(b)) || 1;
  return (x * y) / gcd(x, y);
}

export function simplify(r: Rational): Rational {
  if (r.den <= 0) throw new Error('Denominator must be positive');
  if (r.num === 0) return { num: 0, den: 1 };
  const g = gcd(r.num, r.den);
  return { num: r.num / g, den: r.den / g };
}

export function toMixed(r: Rational): MixedNumber {
  const s = simplify(r);
  const sign = s.num < 0 ? -1 : 1;
  const absNum = Math.abs(s.num);
  const whole = Math.floor(absNum / s.den) * sign;
  const rem = absNum % s.den;
  return { whole, num: rem, den: s.den };
}

export function formatRational(r: Rational): string {
  const s = simplify(r);
  if (s.num === 0) return '0';
  if (s.den === 1) return String(s.num);
  return `${s.num}/${s.den}`;
}

export function formatMixed(r: Rational): string {
  const m = toMixed(r);
  if (m.num === 0) return String(m.whole);
  // below one in size there is no whole part to carry the sign, so write it here
  if (m.whole === 0) return `${r.num < 0 ? '-' : ''}${m.num}/${m.den}`;
  return `${m.whole} ${m.num}/${m.den}`;
}

export function addRationals(a: Rational, b: Rational): {
  commonDen: number;
  scaledA: Rational;
  scaledB: Rational;
  rawSum: Rational;
  simplified: Rational;
  mixed: MixedNumber;
} {
  const commonDen = lcm(a.den, b.den);
  const scaledA = { num: a.num * (commonDen / a.den), den: commonDen };
  const scaledB = { num: b.num * (commonDen / b.den), den: commonDen };
  const rawSum = { num: scaledA.num + scaledB.num, den: commonDen };
  const simplified = simplify(rawSum);
  return { commonDen, scaledA, scaledB, rawSum, simplified, mixed: toMixed(simplified) };
}

export function subRationals(a: Rational, b: Rational): {
  commonDen: number;
  scaledA: Rational;
  scaledB: Rational;
  rawDiff: Rational;
  simplified: Rational;
  mixed: MixedNumber;
} {
  const commonDen = lcm(a.den, b.den);
  const scaledA = { num: a.num * (commonDen / a.den), den: commonDen };
  const scaledB = { num: b.num * (commonDen / b.den), den: commonDen };
  const rawDiff = { num: scaledA.num - scaledB.num, den: commonDen };
  const simplified = simplify(rawDiff);
  return { commonDen, scaledA, scaledB, rawDiff, simplified, mixed: toMixed(simplified) };
}

export function mulRationalByInt(r: Rational, n: number): {
  raw: Rational;
  simplified: Rational;
  mixed: MixedNumber;
} {
  const raw = { num: r.num * n, den: r.den };
  const simplified = simplify(raw);
  return { raw, simplified, mixed: toMixed(simplified) };
}

export function divRationalByInt(r: Rational, n: number): {
  raw: Rational;
  simplified: Rational;
  mixed: MixedNumber;
} {
  if (n <= 0) throw new Error('Divisor must be positive');
  const raw = { num: r.num, den: r.den * n };
  const simplified = simplify(raw);
  return { raw, simplified, mixed: toMixed(simplified) };
}

export function divIntByRational(n: number, r: Rational): {
  raw: Rational;
  simplified: Rational;
  mixed: MixedNumber;
} {
  if (r.num <= 0) throw new Error('Divisor numerator must be positive');
  const raw = { num: n * r.den, den: r.num };
  const simplified = simplify(raw);
  return { raw, simplified, mixed: toMixed(simplified) };
}

export function convertToTenths(whole: number, r: Rational): {
  exactTenths: number | null;
  approxTenths: number;
  decimalId: string;
  satuan: number;
  persepuluhan: number;
  isExactFactorOfTen: boolean;
} {
  const totalNum = whole * r.den + r.num;
  const isExactFactorOfTen = (10 * totalNum) % r.den === 0;
  const approxTenths = Math.round((totalNum * 10) / r.den);
  const exactTenths = isExactFactorOfTen ? (10 * totalNum) / r.den : null;
  const t = exactTenths ?? approxTenths;
  const satuan = Math.floor(t / 10);
  const persepuluhan = t % 10;
  return {
    exactTenths,
    approxTenths,
    decimalId: formatTenthsId(t),
    satuan,
    persepuluhan,
    isExactFactorOfTen,
  };
}

export function formatTenthsId(tenths: number): string {
  const sign = tenths < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(tenths));
  const whole = Math.floor(abs / 10);
  const dec = abs % 10;
  return `${sign}${whole},${dec}`;
}

export function compareTenths(aTenths: number, bTenths: number): '<' | '=' | '>' {
  if (aTenths < bTenths) return '<';
  if (aTenths > bTenths) return '>';
  return '=';
}

/**
 * What the add / subtract bench shows once the pieces are combined.
 *
 * `takenNum` is for subtraction: how many result-sized pieces were taken away (never more
 * than A had), so the scenes can show them ghosted next to what is left. It is 0 when B is
 * not a whole number of those pieces (a simplified result such as 3/4 − 1/4 = 1/2).
 * `shortfall` is true when B is bigger than A, i.e. there is not enough to take.
 */
export function addSubOutcome(op: 'add' | 'sub', a: Rational, b: Rational, simplified: boolean) {
  const calc = op === 'add' ? addRationals(a, b) : subRationals(a, b);
  const res = simplified ? calc.simplified : 'rawSum' in calc ? calc.rawSum : calc.rawDiff;
  const resNum = Math.max(0, res.num);

  let takenNum = 0;
  if (op === 'sub') {
    const bPieces = (calc.scaledB.num * res.den) / calc.commonDen;
    const aPieces = (calc.scaledA.num * res.den) / calc.commonDen;
    if (Number.isInteger(bPieces) && Number.isInteger(aPieces)) takenNum = Math.min(bPieces, aPieces);
  }

  const wholeCount = Math.floor(resNum / res.den);
  const remNum = resNum % res.den;
  return {
    calc,
    resDen: res.den,
    resNum,
    wholeCount,
    remNum,
    /** how many strips / cakes / cups it takes to lay the answer out: each whole one, then what is left over */
    pieces: wholeCount >= 1 ? wholeCount + (remNum > 0 ? 1 : 0) : 1,
    takenNum,
    shortfall: op === 'sub' && res.num < 0,
  };
}
