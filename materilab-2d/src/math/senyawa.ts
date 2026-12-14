import { ELEMENTS, type El } from '../chem/elements';

/* ============================================================================
 * Modul 2 "Bedah Senyawa Sehari-hari": pure helpers.
 * Structures are written in BOND units (one C–C bond ≈ 1, +y = down) with
 * heavy atoms only; hydrogens are attached automatically (or at fixed angles)
 * by `buildMolecule`, so the data stays short and the counts stay honest.
 * ========================================================================== */

export type BondKind = 1 | 2 | 'ion';
export type Charge = '+' | '−';

export interface HeavyAtom {
  el: El;
  x: number;
  y: number;
  /** number of H atoms bonded to this atom */
  h?: number;
  /** fixed H directions in degrees (0 = +x, 90 = down); overrides automatic placement */
  hAngles?: number[];
  charge?: Charge;
}

export interface StructureDef {
  atoms: HeavyAtom[];
  bonds: Array<[number, number, BondKind]>;
}

export interface PlacedAtom {
  el: El;
  x: number;
  y: number;
  charge?: Charge;
}

export interface BuiltMolecule {
  atoms: PlacedAtom[];
  bonds: Array<[number, number, BondKind]>;
  /** bounding box in bond units, including atom radii */
  box: { x0: number; y0: number; x1: number; y1: number };
}

/** O–H / C–H bond length in bond units. */
export const H_BOND = 0.72;
/** Ball-and-stick atom radius per ELEMENTS[el].r, in bond units. */
export const BALL_K = 0.4;

const deg = (a: number) => (a * Math.PI) / 180;

/** Attach hydrogens (fixed angles or the free direction farthest from every other atom). */
export function buildMolecule(def: StructureDef, ballK = BALL_K): BuiltMolecule {
  const atoms: PlacedAtom[] = def.atoms.map((a) => ({ el: a.el, x: a.x, y: a.y, charge: a.charge }));
  const bonds: Array<[number, number, BondKind]> = def.bonds.map((b) => [b[0], b[1], b[2]]);
  def.atoms.forEach((a, i) => {
    const n = a.hAngles?.length ?? a.h ?? 0;
    for (let k = 0; k < n; k++) {
      let best: [number, number] = [a.x + H_BOND, a.y];
      if (a.hAngles) {
        best = [a.x + Math.cos(deg(a.hAngles[k])) * H_BOND, a.y + Math.sin(deg(a.hAngles[k])) * H_BOND];
      } else {
        let bestScore = -Infinity;
        for (let ang = 0; ang < 360; ang += 5) {
          const px = a.x + Math.cos(deg(ang)) * H_BOND;
          const py = a.y + Math.sin(deg(ang)) * H_BOND;
          let score = Infinity;
          atoms.forEach((q, j) => {
            if (j === i) return;
            score = Math.min(score, Math.hypot(px - q.x, py - q.y));
          });
          if (score > bestScore + 1e-9) {
            bestScore = score;
            best = [px, py];
          }
        }
      }
      atoms.push({ el: 'H', x: best[0], y: best[1] });
      bonds.push([i, atoms.length - 1, 1]);
    }
  });
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const p of atoms) {
    const r = ELEMENTS[p.el].r * ballK;
    x0 = Math.min(x0, p.x - r);
    y0 = Math.min(y0, p.y - r);
    x1 = Math.max(x1, p.x + r);
    y1 = Math.max(y1, p.y + r);
  }
  return { atoms, bonds, box: { x0, y0, x1, y1 } };
}

/** Element counts of a built molecule. */
export function compositionOf(m: { atoms: Array<{ el: El }> }): Partial<Record<El, number>> {
  const out: Partial<Record<El, number>> = {};
  for (const a of m.atoms) out[a.el] = (out[a.el] ?? 0) + 1;
  return out;
}

/** Element counts of a plain formula such as "CH3COOH" or "NaHCO3". */
export function parseFormula(f: string): Partial<Record<El, number>> {
  const out: Partial<Record<El, number>> = {};
  const re = /([A-Z][a-z]?)(\d*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(f))) {
    if (!m[1]) break;
    const el = m[1] as El;
    out[el] = (out[el] ?? 0) + (m[2] ? Number(m[2]) : 1);
  }
  return out;
}

/** Formula tokens for rendering subscripts: [{ t: 'C' }, { t: '12', sub: true }, …]. */
export function formulaTokens(f: string): Array<{ t: string; sub?: boolean; sup?: boolean }> {
  const out: Array<{ t: string; sub?: boolean; sup?: boolean }> = [];
  const re = /(\d+)|([+−-])|([^\d+−-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(f))) {
    if (m[1]) out.push({ t: m[1], sub: true });
    else if (m[2]) out.push({ t: m[2] === '-' ? '−' : m[2], sup: true });
    else out.push({ t: m[3] });
  }
  return out;
}

const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '⁺', '−': '⁻', '-': '⁻' };
/** "C12H22O11" → "C₁₂H₂₂O₁₁" (for plain text such as the data table). */
export const formulaUnicode = (f: string) => f.replace(/[\d+−-]/g, (c) => SUB[c] ?? c);

export const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** Simplest whole-number ratio of counts, e.g. [2, 4, 2] → [1, 2, 1]. */
export function simplestRatio(counts: number[]): number[] {
  const g = counts.reduce((acc, c) => gcd(acc, c), 0) || 1;
  return counts.map((c) => c / g);
}

/* ------------------------------------------------------------ atom tray ---- */

export interface TraySlot {
  x: number;
  y: number;
}
export interface TrayRow {
  el: El;
  count: number;
  /** label anchor (right edge, baseline centre) */
  lx: number;
  ly: number;
}

/**
 * "Urai" layout: atoms sorted into rows by element (order given), wrapped to the
 * box width, centred in the box. `r(el)` gives the world radius of an atom.
 * Returns one slot per atom index of `atoms` plus the row labels.
 */
export function trayLayout(
  atoms: Array<{ el: El }>,
  order: El[],
  box: { x: number; y: number; w: number; h: number },
  r: (el: El) => number,
  labelW: number,
): { slots: TraySlot[]; rows: TrayRow[] } {
  const gap = 6;
  const lines: Array<{ el: El; idx: number[]; rr: number; first: boolean; count: number }> = [];
  const availW = box.w - labelW;
  for (const el of order) {
    const idx = atoms.map((a, i) => (a.el === el ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) continue;
    const rr = r(el);
    const per = Math.max(1, Math.floor((availW + gap) / (2 * rr + gap)));
    for (let k = 0; k < idx.length; k += per) lines.push({ el, idx: idx.slice(k, k + per), rr, first: k === 0, count: idx.length });
  }
  const vgap = 12;
  const totalH = lines.reduce((s, l) => s + 2 * l.rr, 0) + vgap * Math.max(0, lines.length - 1);
  const widest = Math.max(...lines.map((l) => l.idx.length * (2 * l.rr + gap) - gap));
  const left = box.x + labelW + Math.max(0, (availW - widest) / 2);
  let y = box.y + Math.max(0, (box.h - totalH) / 2);
  const slots: TraySlot[] = atoms.map(() => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 }));
  const rows: TrayRow[] = [];
  for (const l of lines) {
    const cy = y + l.rr;
    l.idx.forEach((ai, k) => {
      slots[ai] = { x: left + l.rr + k * (2 * l.rr + gap), y: cy };
    });
    if (l.first) rows.push({ el: l.el, count: l.count, lx: left - 14, ly: cy });
    y += 2 * l.rr + vgap;
  }
  return { slots, rows };
}

/* ----------------------------------------------------------------- CO₂ ---- */

export type Co2Level = 'rendah' | 'seimbang' | 'meningkat' | 'berlebih';

/** Atmospheric CO₂ band (ppm). Pre-industrial ≈ 280 ppm, today ≈ 420 ppm. */
export function co2Level(ppm: number): Co2Level {
  if (ppm < 220) return 'rendah';
  if (ppm <= 320) return 'seimbang';
  if (ppm <= 450) return 'meningkat';
  return 'berlebih';
}

/**
 * Rough long-term warming relative to pre-industrial (≈ 3 °C per doubling of CO₂).
 * Only an order-of-magnitude illustration for the cause–effect slider.
 */
export function warmingC(ppm: number): number {
  return 3 * Math.log2(Math.max(1, ppm) / 280);
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smoothstep = (e0: number, e1: number, v: number) => {
  const t = clamp01((v - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Greedy word wrap by an approximate glyph width (world units). */
export function wrapText(text: string, maxW: number, size: number, k = 0.52): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length * size * k > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}
