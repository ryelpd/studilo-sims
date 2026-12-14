import React from 'react';
import { Check, Link2, X } from 'lucide-react';
import { fmtDeg, fmtNum } from '../../../math/geom';
import { ElemKey, PRESETS, Tri, Vals, elemEqual, elemName, isSide, measure } from '../../../math/syarat';
import { copyFromRef, setLock, useSyarat } from '../../../store/syaratStore';
import { SHAPE_COLORS } from '../../canvas/notation';
import { ElemStyle, SLATE, derivedElems, lockStyles } from '../../scenes/syarat/style';
import { NumberInput, Section } from '../ui';

/* ============================================================================
 * Inspector table: locked elements (editable, copied from ABC) and the free
 * elements of the experiment with their current values.
 * ========================================================================== */

const fmtVal = (k: ElemKey, v: number) => (isSide(k) ? `${fmtNum(v)} cm` : fmtDeg(v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/** Tiny notation glyph: / // /// ticks for sides, 1–3 arcs for angles. */
export const ElemGlyph: React.FC<{ k: ElemKey; style?: ElemStyle; dashed?: boolean }> = ({ k, style, dashed }) => {
  const color = style?.color ?? SLATE;
  const n = style?.count ?? 0;
  if (isSide(k)) {
    return (
      <svg width={26} height={14} viewBox="0 0 26 14" className="shrink-0">
        <line x1={1} y1={7} x2={25} y2={7} stroke={color} strokeWidth={2} strokeDasharray={dashed ? '4 3' : undefined} />
        {Array.from({ length: n }, (_, i) => {
          const x = 13 + (i - (n - 1) / 2) * 4;
          return <line key={i} x1={x - 1.6} y1={12} x2={x + 1.6} y2={2} stroke={color} strokeWidth={1.8} strokeLinecap="round" />;
        })}
      </svg>
    );
  }
  return (
    <svg width={26} height={14} viewBox="0 0 26 14" className="shrink-0">
      <path d="M4 13 L24 13 M4 13 L18 1" stroke={color} strokeWidth={1.8} fill="none" strokeDasharray={dashed ? '3 2' : undefined} />
      {Array.from({ length: Math.max(1, n) }, (_, i) => {
        const r = 10 - i * 3;
        return <path key={i} d={`M${4 + r} 13 A${r} ${r} 0 0 0 ${4 + r * 0.76} ${13 - r * 0.65}`} stroke={color} strokeWidth={1.6} fill="none" />;
      })}
    </svg>
  );
};

const LockRow: React.FC<{ k: ElemKey; style?: ElemStyle; value: number; current: number; editable: boolean; ok: boolean }> = ({
  k,
  style,
  value,
  current,
  editable,
  ok,
}) => {
  const side = isSide(k);
  const [min, max, step] = side ? [1, 12, 0.1] : [5, 170, 1];
  return (
    <div className="rounded-xl bg-slate-50/80 px-2.5 py-2">
      <div className="flex items-center gap-2 text-[13px]">
        <ElemGlyph k={k} style={style} />
        <span className="font-bold text-slate-800">
          {elemName(k)} = {elemName(k, true)}
        </span>
        <span className="ml-auto flex items-center gap-1 text-xs font-semibold">
          {ok ? (
            <span className="flex items-center gap-0.5 text-green-700">
              <Check className="h-3.5 w-3.5" /> DEF
            </span>
          ) : (
            <span className="flex items-center gap-0.5 text-red-600" title="Nilai saat ini di segitiga DEF">
              <X className="h-3.5 w-3.5" /> DEF: {fmtVal(k, current)}
            </span>
          )}
        </span>
      </div>
      {editable ? (
        <div className="mt-1.5 flex items-center gap-2">
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={Math.min(max, Math.max(min, value))}
            onChange={(e) => setLock(k, Number(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer"
            style={{ accentColor: style?.color ?? SHAPE_COLORS.copy }}
            aria-label={`Nilai ${elemName(k)}`}
          />
          <NumberInput value={round1(value)} onChange={(x) => setLock(k, Math.min(max, Math.max(min, x)))} width="w-14" ariaLabel={elemName(k)} />
          <span className="w-5 text-xs font-semibold text-slate-500">{side ? 'cm' : '°'}</span>
        </div>
      ) : (
        <p className="mt-1 text-xs font-semibold text-slate-600">
          {fmtVal(k, value)} · {k === 'gamma' ? 'otomatis 180° − ∠A − ∠B' : 'siku-siku (tetap)'}
        </p>
      )}
    </div>
  );
};

export const LockTable: React.FC<{ v: Vals; exp: Tri; ref: Tri }> = ({ v, exp, ref }) => {
  const id = useSyarat((s) => s.preset);
  const linked = useSyarat((s) => s.locks[s.preset] === null);
  const def = PRESETS[id];
  const styles = lockStyles(id);
  const m = measure(exp);
  const r = measure(ref);
  const derived = derivedElems(id);
  const all: ElemKey[] = ['c', 'a', 'b', 'alpha', 'beta', 'gamma'];
  const free = all.filter((k) => !def.locked.includes(k));
  const differs = def.locked.some((k) => !elemEqual(k, v[k], r[k]));

  return (
    <Section
      title="Unsur Terkunci"
      accent={SHAPE_COLORS.copy}
      right={
        linked ? (
          <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-500">
            <Link2 className="h-3.5 w-3.5" /> disalin dari ABC
          </span>
        ) : undefined
      }
    >
      <div className="space-y-1.5">
        {def.locked.map((k) => (
          <LockRow
            key={k}
            k={k}
            style={styles[k]}
            value={v[k]}
            current={m[k]}
            editable={!(id === 'hl' && k === 'alpha') && !(id === 'aaa' && k === 'gamma')}
            ok={elemEqual(k, m[k], v[k])}
          />
        ))}
      </div>
      {!linked && (
        <div className={`mt-2 rounded-xl px-2.5 py-2 text-xs ${differs ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-600'}`}>
          {differs ? 'Nilai kunci diubah — tidak sama lagi dengan ABC, jadi DEF tidak akan berimpit dengan ABC.' : 'Nilai kunci diatur manual.'}
          <button type="button" onClick={copyFromRef} className="ml-1 font-bold underline underline-offset-2">
            Salin lagi dari ABC
          </button>
        </div>
      )}
      <h4 className="mb-1 mt-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">Unsur bebas (garis putus-putus)</h4>
      <div className="grid grid-cols-3 gap-1.5">
        {free.map((k) => (
          <div key={k} className="rounded-lg border border-dashed border-slate-300 px-2 py-1 text-xs">
            <div className="flex items-center gap-1 font-bold text-slate-700">
              {elemName(k, true)}
              {derived.includes(k) && <span className="text-[10px] font-semibold text-slate-400">otomatis</span>}
            </div>
            <div className="tabular-nums text-slate-600">{fmtVal(k, m[k])}</div>
          </div>
        ))}
      </div>
    </Section>
  );
};
