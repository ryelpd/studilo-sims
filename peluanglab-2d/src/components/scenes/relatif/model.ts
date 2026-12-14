import { COLORS, buildEvent, deviceTitle, eventOutcomes, sampleSpace, type DeviceCfg, type EventSpec } from '../../../math/devices';
import { EMPIRICAL_INFO, RODA_SECTORS, trueProbs } from '../../../math/empiris';
import { fmtFixed, fmtNum, probText, type ProbFormat } from '../../../math/fraction';
import { plotSeries, type SeriesPoint, type TrialLog } from '../../../math/relatif';
import { MAX_TITIK_ROWS, type RelatifState } from '../../../store/relatifStore';
import type { EmpiricalItem } from '../../devices/DeviceArt';

/* ============================================================================
 * What Modul 3 shows for the active source: table rows, event A, P(A) (when
 * known / revealed), the series to plot. Shared by the scene, the inspector
 * and the CSV export.
 * ========================================================================== */

export interface Row {
  key: string;
  label: string;
  f: number;
  inA: boolean;
  /** colour swatch (spinner sector / marble) */
  color?: string;
  /** thumbtack / bottle cap pose icon */
  icon?: { item: EmpiricalItem; up: boolean };
}

export interface RelatifModel {
  title: string;
  /** statement of event A */
  eventLabel: string;
  rows: Row[];
  /** effective row mode (titik is refused for very large sample spaces) */
  mode: 'titik' | 'kejadian';
  titikAllowed: boolean;
  log: TrialLog;
  series: SeriesPoint[];
  /** P(A) drawn on the chart, null while hidden */
  p: number | null;
  /** P(A) as text in the current format ('?' while hidden) */
  pText: string;
  /** the true value, for the teacher toggle and export */
  pTrue: number;
  pTrueText: string;
  empirical: boolean;
}

export function buildModel(s: RelatifState, cfg: DeviceCfg, spec: EventSpec, fmt: ProbFormat): RelatifModel {
  const log = s.logs[s.source];
  const series = plotSeries(log);
  if (s.source === 'simetris') {
    const S = sampleSpace(cfg);
    const ev = buildEvent(cfg, spec);
    const nA = eventOutcomes(S, ev).length;
    const titikAllowed = S.length <= MAX_TITIK_ROWS;
    const mode = s.rowMode === 'titik' && titikAllowed ? 'titik' : 'kejadian';
    const rows: Row[] =
      mode === 'titik'
        ? S.map((o, i) => ({
            key: o.id,
            label: o.label,
            f: log.counts[i] ?? 0,
            inA: ev.test(o),
            color: cfg.kind === 'spinner' || (cfg.kind === 'kelereng' && o.parts.length === 1) ? COLORS[o.parts[0].color ?? 'abu'].hex : undefined,
          }))
        : [
            { key: 'A', label: 'A', f: log.hits, inA: true },
            { key: 'bukanA', label: 'Bukan A', f: log.n - log.hits, inA: false },
          ];
    const p = S.length ? nA / S.length : 0;
    const pText = probText(nA, S.length, fmt);
    return { title: deviceTitle(cfg), eventLabel: ev.label, rows, mode, titikAllowed, log, series, p, pText, pTrue: p, pTrueText: pText, empirical: false };
  }
  const kind = s.source;
  const info = EMPIRICAL_INFO[kind];
  const probs = trueProbs(kind, s.hidden);
  const target = kind === 'roda' ? s.rodaTarget : 0;
  const rows: Row[] = info.cats.map((label, i) => ({
    key: String(i),
    label,
    f: log.counts[i] ?? 0,
    inA: i === target,
    color: kind === 'roda' ? COLORS[RODA_SECTORS[i].color].hex : undefined,
    icon: kind === 'roda' ? undefined : { item: kind, up: i === 0 },
  }));
  const pTrue = probs[target];
  const pTrueText = kind === 'roda' ? probText(s.hidden.roda[target], 360, fmt) : probText(Math.round(pTrue * 100), 100, fmt);
  const shown = s.reveal[kind];
  const eventLabel =
    kind === 'roda'
      ? `Jarum berhenti di juring ${info.cats[target]}`
      : `${info.title} jatuh ${info.cats[0].toLowerCase()} (${info.catHint[0]})`;
  return {
    title: info.title,
    eventLabel,
    rows,
    mode: 'titik',
    titikAllowed: true,
    log,
    series,
    p: shown ? pTrue : null,
    pText: shown ? pTrueText : '?',
    pTrue,
    pTrueText,
    empirical: true,
  };
}

/** f/n in one format: unsimplified fraction, 4-decimal, or percent. */
export function frText(f: number, n: number, fmt: ProbFormat): string {
  if (n <= 0) return '–';
  if (fmt === 'pecahan') return `${f}/${n}`;
  if (fmt === 'desimal') return fmtFixed(f / n, 4);
  return `${fmtNum((f / n) * 100, 2)}%`;
}

export const OTHER_FORMATS: Record<ProbFormat, ProbFormat[]> = {
  pecahan: ['desimal', 'persen'],
  desimal: ['pecahan', 'persen'],
  persen: ['pecahan', 'desimal'],
};

/** Y-axis label of a probability tick in the current format. */
export function tickText(v: number, fmt: ProbFormat): string {
  if (fmt === 'persen') return `${Math.round(v * 100)}%`;
  if (fmt === 'desimal') return fmtNum(v, 2);
  const q = Math.round(v * 4);
  return q === 0 ? '0' : q === 4 ? '1' : q === 2 ? '1/2' : `${q}/4`;
}
