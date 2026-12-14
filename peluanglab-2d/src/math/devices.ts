import type { Rng } from './random';
import { randInt } from './random';

/* ============================================================================
 * Random devices (koin, dadu, roda putar, kantong kelereng), their sample
 * spaces (equally likely outcomes, one Part per stage) and events built from
 * "quantity + relation + value" statements.
 * ========================================================================== */

export type DeviceKind = 'koin' | 'dadu' | 'spinner' | 'kelereng';

export const DEVICE_LABEL: Record<DeviceKind, string> = {
  koin: 'Uang Logam',
  dadu: 'Dadu',
  spinner: 'Roda Putar',
  kelereng: 'Kantong Kelereng',
};

export type DiceSides = 4 | 6 | 8 | 12;

export type ColorName = 'merah' | 'biru' | 'hijau' | 'kuning' | 'ungu' | 'oranye' | 'tosca' | 'abu';

export const COLORS: Record<ColorName, { label: string; hex: string; initial: string }> = {
  merah: { label: 'Merah', hex: '#ef4444', initial: 'M' },
  biru: { label: 'Biru', hex: '#3b82f6', initial: 'B' },
  hijau: { label: 'Hijau', hex: '#22c55e', initial: 'H' },
  kuning: { label: 'Kuning', hex: '#facc15', initial: 'K' },
  ungu: { label: 'Ungu', hex: '#a855f7', initial: 'U' },
  oranye: { label: 'Oranye', hex: '#f97316', initial: 'O' },
  tosca: { label: 'Tosca', hex: '#14b8a6', initial: 'T' },
  abu: { label: 'Abu-abu', hex: '#94a3b8', initial: 'A' },
};

/** Marble colours that have generated art. */
export const MARBLE_COLORS: ColorName[] = ['merah', 'biru', 'hijau', 'kuning', 'ungu'];

export interface SpinnerSector {
  color: ColorName;
  num: number;
}

export interface DeviceCfg {
  kind: DeviceKind;
  koin: { count: 1 | 2 | 3 };
  dadu: { count: 1 | 2; sides: DiceSides };
  spinner: { sectors: SpinnerSector[] };
  kelereng: { counts: Record<ColorName, number>; draws: 1 | 2; replace: boolean };
}

export const DEFAULT_SPINNER: SpinnerSector[] = [
  { color: 'merah', num: 1 },
  { color: 'biru', num: 2 },
  { color: 'kuning', num: 3 },
  { color: 'hijau', num: 4 },
];

export const DEFAULT_CFG: DeviceCfg = {
  kind: 'dadu',
  koin: { count: 2 },
  dadu: { count: 2, sides: 6 },
  spinner: { sectors: DEFAULT_SPINNER },
  kelereng: { counts: { merah: 3, biru: 2, hijau: 1, kuning: 0, ungu: 0, oranye: 0, tosca: 0, abu: 0 }, draws: 1, replace: true },
};

/** One stage of an outcome (one coin, one die, one spin, one draw). */
export interface Part {
  /** coin: 'A' | 'G'; die: face number; spinner: sector index; marble: marble index */
  v: number | string;
  /** short label used in sets / tables, e.g. "A", "5", "M2" */
  label: string;
  /** spinner sector or marble colour */
  color?: ColorName;
  /** spinner sector number */
  num?: number;
}

export interface Outcome {
  id: string;
  parts: Part[];
  /** "(A, G)", "(3, 4)", "M1", ... */
  label: string;
}

/** Individual marbles in the bag, in a stable order (M1, M2, B1, ...). */
export function marbles(cfg: DeviceCfg): Part[] {
  const out: Part[] = [];
  let idx = 0;
  for (const c of Object.keys(COLORS) as ColorName[]) {
    const n = Math.max(0, Math.round(cfg.kelereng.counts[c] ?? 0));
    for (let k = 1; k <= n; k++) out.push({ v: idx++, label: `${COLORS[c].initial}${k}`, color: c });
  }
  return out;
}

/** Options of each stage (stage 2 of drawing without replacement excludes the first marble at outcome level). */
export function stages(cfg: DeviceCfg): Part[][] {
  switch (cfg.kind) {
    case 'koin': {
      const side: Part[] = [
        { v: 'A', label: 'A' },
        { v: 'G', label: 'G' },
      ];
      return Array.from({ length: cfg.koin.count }, () => side);
    }
    case 'dadu': {
      const faces: Part[] = Array.from({ length: cfg.dadu.sides }, (_, i) => ({ v: i + 1, label: String(i + 1) }));
      return Array.from({ length: cfg.dadu.count }, () => faces);
    }
    case 'spinner':
      return [cfg.spinner.sectors.map((s, i) => ({ v: i, label: String(s.num), color: s.color, num: s.num }))];
    case 'kelereng': {
      const m = marbles(cfg);
      return Array.from({ length: cfg.kelereng.draws }, () => m);
    }
  }
}

export function stageNames(cfg: DeviceCfg): string[] {
  const n = stages(cfg).length;
  switch (cfg.kind) {
    case 'koin':
      return Array.from({ length: n }, (_, i) => `Koin ${i + 1}`);
    case 'dadu':
      return Array.from({ length: n }, (_, i) => (n === 1 ? 'Dadu' : `Dadu ${i + 1}`));
    case 'spinner':
      return ['Putaran'];
    case 'kelereng':
      return Array.from({ length: n }, (_, i) => (n === 1 ? 'Ambil' : `Ambil ke-${i + 1}`));
  }
}

const outcomeLabel = (parts: Part[]) => (parts.length === 1 ? parts[0].label : `(${parts.map((p) => p.label).join(', ')})`);

/** All equally likely outcomes, in tree / reading order. */
export function sampleSpace(cfg: DeviceCfg): Outcome[] {
  const st = stages(cfg);
  if (st.some((s) => s.length === 0)) return [];
  const noRepeat = cfg.kind === 'kelereng' && !cfg.kelereng.replace;
  let acc: Part[][] = [[]];
  for (const opts of st) {
    const next: Part[][] = [];
    for (const prefix of acc)
      for (const o of opts) {
        if (noRepeat && prefix.some((p) => p.v === o.v)) continue;
        next.push([...prefix, o]);
      }
    acc = next;
  }
  return acc.map((parts) => ({ id: parts.map((p) => String(p.v)).join('|'), parts, label: outcomeLabel(parts) }));
}

/** One random outcome (each element of the sample space equally likely). */
export function roll(cfg: DeviceCfg, rng: Rng): Outcome {
  const st = stages(cfg);
  const parts: Part[] = [];
  const used = new Set<number | string>();
  const noRepeat = cfg.kind === 'kelereng' && !cfg.kelereng.replace;
  for (const opts of st) {
    const pool = noRepeat ? opts.filter((o) => !used.has(o.v)) : opts;
    const p = pool[randInt(rng, pool.length)];
    used.add(p.v);
    parts.push(p);
  }
  return { id: parts.map((p) => String(p.v)).join('|'), parts, label: outcomeLabel(parts) };
}

/* ---------------------------------------------------------------------------
 * Events = quantity · relation · value
 * ------------------------------------------------------------------------- */

export type Rel = 'eq' | 'neq' | 'lt' | 'le' | 'gt' | 'ge' | 'genap' | 'ganjil' | 'prima' | 'kelipatan';

export const REL_LABEL: Record<Rel, string> = {
  eq: 'sama dengan',
  neq: 'bukan',
  lt: 'kurang dari',
  le: 'paling banyak',
  gt: 'lebih dari',
  ge: 'paling sedikit',
  genap: 'bilangan genap',
  ganjil: 'bilangan ganjil',
  prima: 'bilangan prima',
  kelipatan: 'kelipatan',
};

/** Relations that need no value. */
export const UNARY_RELS: Rel[] = ['genap', 'ganjil', 'prima'];

export interface Quantity {
  id: string;
  label: string;
  type: 'number' | 'category';
  /** suggested values for the value picker (numbers can go outside to test "mustahil") */
  values: Array<number | string>;
  /** display text of a category value */
  valueLabel?: (v: number | string) => string;
  get: (o: Outcome) => number | string;
}

const isPrime = (n: number) => {
  if (n < 2 || !Number.isInteger(n)) return false;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return false;
  return true;
};

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

export function quantities(cfg: DeviceCfg): Quantity[] {
  switch (cfg.kind) {
    case 'koin': {
      const n = cfg.koin.count;
      const q: Quantity[] = [
        { id: 'nA', label: 'Banyak sisi Angka (A)', type: 'number', values: range(0, n + 1), get: (o) => o.parts.filter((p) => p.v === 'A').length },
        { id: 'nG', label: 'Banyak sisi Gambar (G)', type: 'number', values: range(0, n + 1), get: (o) => o.parts.filter((p) => p.v === 'G').length },
      ];
      for (let i = 0; i < n; i++)
        q.push({
          id: `k${i}`,
          label: n === 1 ? 'Sisi koin' : `Sisi koin ${i + 1}`,
          type: 'category',
          values: ['A', 'G'],
          valueLabel: (v) => (v === 'A' ? 'Angka (A)' : 'Gambar (G)'),
          get: (o) => o.parts[i].v,
        });
      return q;
    }
    case 'dadu': {
      const s = cfg.dadu.sides;
      if (cfg.dadu.count === 1)
        return [{ id: 'mata', label: 'Mata dadu', type: 'number', values: range(0, s + 1), get: (o) => Number(o.parts[0].v) }];
      return [
        { id: 'jumlah', label: 'Jumlah mata dadu', type: 'number', values: range(1, 2 * s + 1), get: (o) => Number(o.parts[0].v) + Number(o.parts[1].v) },
        { id: 'selisih', label: 'Selisih mata dadu', type: 'number', values: range(0, s), get: (o) => Math.abs(Number(o.parts[0].v) - Number(o.parts[1].v)) },
        { id: 'kali', label: 'Hasil kali mata dadu', type: 'number', values: range(1, s * s), get: (o) => Number(o.parts[0].v) * Number(o.parts[1].v) },
        { id: 'd1', label: 'Mata dadu 1', type: 'number', values: range(0, s + 1), get: (o) => Number(o.parts[0].v) },
        { id: 'd2', label: 'Mata dadu 2', type: 'number', values: range(0, s + 1), get: (o) => Number(o.parts[1].v) },
      ];
    }
    case 'spinner': {
      const secs = cfg.spinner.sectors;
      const colorVals = [...new Set(secs.map((s) => s.color))] as string[];
      const all = (Object.keys(COLORS) as ColorName[]).filter((c) => !colorVals.includes(c));
      return [
        {
          id: 'warna',
          label: 'Warna juring',
          type: 'category',
          values: [...colorVals, ...all.slice(0, 1)],
          valueLabel: (v) => COLORS[v as ColorName]?.label ?? String(v),
          get: (o) => o.parts[0].color ?? '',
        },
        { id: 'angka', label: 'Angka juring', type: 'number', values: range(0, Math.max(...secs.map((s) => s.num), 1) + 1), get: (o) => o.parts[0].num ?? 0 },
      ];
    }
    case 'kelereng': {
      const present = (Object.keys(COLORS) as ColorName[]).filter((c) => (cfg.kelereng.counts[c] ?? 0) > 0);
      const absent = MARBLE_COLORS.filter((c) => !present.includes(c));
      const colorVals = [...present, ...absent.slice(0, 1)];
      const vl = (v: number | string) => COLORS[v as ColorName]?.label ?? String(v);
      if (cfg.kelereng.draws === 1)
        return [{ id: 'w1', label: 'Warna kelereng', type: 'category', values: colorVals, valueLabel: vl, get: (o) => o.parts[0].color ?? '' }];
      const q: Quantity[] = [
        { id: 'w1', label: 'Warna pengambilan ke-1', type: 'category', values: colorVals, valueLabel: vl, get: (o) => o.parts[0].color ?? '' },
        { id: 'w2', label: 'Warna pengambilan ke-2', type: 'category', values: colorVals, valueLabel: vl, get: (o) => o.parts[1].color ?? '' },
      ];
      for (const c of present)
        q.push({ id: `n_${c}`, label: `Banyak kelereng ${COLORS[c].label.toLowerCase()}`, type: 'number', values: range(0, 3), get: (o) => o.parts.filter((p) => p.color === c).length });
      return q;
    }
  }
}

export interface EventSpec {
  q: string;
  rel: Rel;
  v: number | string;
}

export interface EventDef {
  spec: EventSpec;
  label: string;
  test: (o: Outcome) => boolean;
}

export function relsFor(q: Quantity): Rel[] {
  return q.type === 'category' ? ['eq', 'neq'] : ['eq', 'neq', 'lt', 'le', 'gt', 'ge', 'genap', 'ganjil', 'prima', 'kelipatan'];
}

export function buildEvent(cfg: DeviceCfg, spec: EventSpec): EventDef {
  const q = quantities(cfg).find((x) => x.id === spec.q) ?? quantities(cfg)[0];
  const v = spec.v;
  const n = Number(v);
  const test = (o: Outcome) => {
    const x = q.get(o);
    if (q.type === 'category') return spec.rel === 'neq' ? x !== v : x === v;
    const k = Number(x);
    switch (spec.rel) {
      case 'eq':
        return k === n;
      case 'neq':
        return k !== n;
      case 'lt':
        return k < n;
      case 'le':
        return k <= n;
      case 'gt':
        return k > n;
      case 'ge':
        return k >= n;
      case 'genap':
        return k % 2 === 0;
      case 'ganjil':
        return k % 2 !== 0;
      case 'prima':
        return isPrime(k);
      case 'kelipatan':
        return n !== 0 && k % n === 0;
    }
  };
  const vText = q.type === 'category' ? (q.valueLabel?.(v) ?? String(v)).toLowerCase() : String(v);
  let label: string;
  if (UNARY_RELS.includes(spec.rel)) label = `${q.label} ${REL_LABEL[spec.rel]}`;
  else if (q.type === 'category') label = `${q.label} ${spec.rel === 'neq' ? 'bukan' : ''} ${vText}`.replace(/\s+/g, ' ');
  else label = `${q.label} ${REL_LABEL[spec.rel]} ${vText}`;
  return { spec: { q: q.id, rel: spec.rel, v }, label, test };
}

/** Outcomes of an event and n(A). */
export function eventOutcomes(space: Outcome[], ev: EventDef): Outcome[] {
  return space.filter(ev.test);
}

export interface PresetEvent {
  spec: EventSpec;
  /** classroom tag shown on the chip */
  tag?: 'mustahil' | 'pasti';
}

/** Ready-made statements per device, including impossible / certain examples. */
export function presetEvents(cfg: DeviceCfg): PresetEvent[] {
  switch (cfg.kind) {
    case 'koin': {
      const n = cfg.koin.count;
      return [
        { spec: { q: 'nA', rel: 'eq', v: 1 } },
        { spec: { q: 'nG', rel: 'ge', v: 1 } },
        { spec: { q: 'nA', rel: 'eq', v: n } },
        { spec: { q: 'nA', rel: 'eq', v: n + 1 }, tag: 'mustahil' },
        { spec: { q: 'nA', rel: 'le', v: n }, tag: 'pasti' },
      ];
    }
    case 'dadu': {
      const s = cfg.dadu.sides;
      if (cfg.dadu.count === 1)
        return [
          { spec: { q: 'mata', rel: 'genap', v: 0 } },
          { spec: { q: 'mata', rel: 'prima', v: 0 } },
          { spec: { q: 'mata', rel: 'gt', v: Math.max(1, s - 2) } },
          { spec: { q: 'mata', rel: 'eq', v: s + 1 }, tag: 'mustahil' },
          { spec: { q: 'mata', rel: 'lt', v: s + 1 }, tag: 'pasti' },
        ];
      return [
        { spec: { q: 'jumlah', rel: 'eq', v: s + 1 } },
        { spec: { q: 'jumlah', rel: 'eq', v: 2 } },
        { spec: { q: 'selisih', rel: 'eq', v: 0 } },
        { spec: { q: 'jumlah', rel: 'eq', v: 1 }, tag: 'mustahil' },
        { spec: { q: 'jumlah', rel: 'ge', v: 2 }, tag: 'pasti' },
      ];
    }
    case 'spinner': {
      const first = cfg.spinner.sectors[0]?.color ?? 'merah';
      const absent = (Object.keys(COLORS) as ColorName[]).find((c) => !cfg.spinner.sectors.some((s) => s.color === c)) ?? 'abu';
      const maxNum = Math.max(...cfg.spinner.sectors.map((s) => s.num), 1);
      return [
        { spec: { q: 'warna', rel: 'eq', v: first } },
        { spec: { q: 'angka', rel: 'genap', v: 0 } },
        { spec: { q: 'warna', rel: 'eq', v: absent }, tag: 'mustahil' },
        { spec: { q: 'angka', rel: 'le', v: maxNum }, tag: 'pasti' },
      ];
    }
    case 'kelereng': {
      const present = (Object.keys(COLORS) as ColorName[]).filter((c) => (cfg.kelereng.counts[c] ?? 0) > 0);
      const absent = MARBLE_COLORS.find((c) => !present.includes(c)) ?? 'ungu';
      const first = present[0] ?? 'merah';
      const out: PresetEvent[] = [{ spec: { q: 'w1', rel: 'eq', v: first } }, { spec: { q: 'w1', rel: 'neq', v: first } }];
      if (cfg.kelereng.draws === 2) out.push({ spec: { q: `n_${first}`, rel: 'eq', v: 2 } });
      out.push({ spec: { q: 'w1', rel: 'eq', v: absent }, tag: 'mustahil' });
      // "terambil kelereng berwarna" — every marble is coloured: number of a colour ≤ draws is certain
      out.push({ spec: { q: 'w1', rel: 'neq', v: absent }, tag: 'pasti' });
      return out;
    }
  }
}

/** Short title of the device setup, e.g. "2 dadu bersisi 6". */
export function deviceTitle(cfg: DeviceCfg): string {
  switch (cfg.kind) {
    case 'koin':
      return `${cfg.koin.count} uang logam`;
    case 'dadu':
      return `${cfg.dadu.count} dadu bersisi ${cfg.dadu.sides}`;
    case 'spinner':
      return `Roda putar ${cfg.spinner.sectors.length} juring`;
    case 'kelereng': {
      const total = marbles(cfg).length;
      return `${total} kelereng · ${cfg.kelereng.draws} kali ambil${cfg.kelereng.draws === 2 ? (cfg.kelereng.replace ? ' (dikembalikan)' : ' (tanpa pengembalian)') : ''}`;
    }
  }
}
