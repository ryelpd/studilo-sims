import React from 'react';
import { Coins, Dices, Disc3, ShoppingBag, Minus, Plus, Trash2 } from 'lucide-react';
import {
  COLORS,
  DEVICE_LABEL,
  MARBLE_COLORS,
  REL_LABEL,
  UNARY_RELS,
  buildEvent,
  eventOutcomes,
  marbles,
  presetEvents,
  quantities,
  relsFor,
  sampleSpace,
  stages,
  type ColorName,
  type DeviceKind,
  type DiceSides,
  type EventSpec,
} from '../../math/devices';
import { setKind, updateCfg, useDevice } from '../../store/deviceStore';
import { useUi } from '../../store/uiStore';
import { LIKELIHOOD_LABEL, likelihood, probTex } from '../../math/fraction';
import { KatexMath } from './KatexMath';
import { Chip, Section } from './ui';

/* ============================================================================
 * HUD pieces shared by Modul 1–3: the device picker (top-left pill), the
 * device settings (inspector), the event statement builder and a P(A) line.
 * ========================================================================== */

const KIND_ICON: Record<DeviceKind, React.ReactNode> = {
  koin: <Coins className="h-3.5 w-3.5" />,
  dadu: <Dices className="h-3.5 w-3.5" />,
  spinner: <Disc3 className="h-3.5 w-3.5" />,
  kelereng: <ShoppingBag className="h-3.5 w-3.5" />,
};

/** Row of device chips for the top-left pill. */
export const DevicePicker: React.FC = () => {
  const kind = useDevice((s) => s.cfg.kind);
  return (
    <div className="flex items-center gap-1">
      {(Object.keys(DEVICE_LABEL) as DeviceKind[]).map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => setKind(k)}
          title={DEVICE_LABEL[k]}
          className={`flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
            kind === k ? 'bg-indigo-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          {KIND_ICON[k]}
          {/* only the chosen device is named; the others show their icon (name on hover) so the row stays clear of the inspector */}
          <span className={kind === k ? '' : 'hidden 2xl:inline'}>{DEVICE_LABEL[k]}</span>
        </button>
      ))}
    </div>
  );
};

/** Sub-lab tabs + device picker in one frosted row. */
export function NavRow<T extends string>({ tabs, value, onChange, devices = true }: { tabs: Array<{ id: T; label: string }>; value: T; onChange: (v: T) => void; devices?: boolean }) {
  return (
    <div className="frosted-hud flex w-max items-center gap-1 rounded-2xl p-1.5">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${value === t.id ? 'bg-slate-900 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {t.label}
        </button>
      ))}
      {devices && (
        <>
          <span className="mx-1 h-5 w-px bg-slate-200" />
          <DevicePicker />
        </>
      )}
    </div>
  );
}

const Stepper: React.FC<{ value: number; min: number; max: number; onChange: (v: number) => void; color?: string }> = ({ value, min, max, onChange, color }) => (
  <div className="flex items-center gap-1">
    <button type="button" disabled={value <= min} onClick={() => onChange(value - 1)} className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-30">
      <Minus className="h-3.5 w-3.5" />
    </button>
    <span className="w-6 text-center text-sm font-bold tabular-nums" style={{ color }}>
      {value}
    </span>
    <button type="button" disabled={value >= max} onClick={() => onChange(value + 1)} className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-30">
      <Plus className="h-3.5 w-3.5" />
    </button>
  </div>
);

const SPINNER_PALETTE: ColorName[] = ['merah', 'biru', 'kuning', 'hijau', 'ungu', 'oranye', 'tosca', 'abu'];

/** Settings of the active device + n(S) with the multiplication rule. */
export const DeviceSettings: React.FC<{ showCount?: boolean }> = ({ showCount = true }) => {
  const cfg = useDevice((s) => s.cfg);
  const n = sampleSpace(cfg).length;
  const st = stages(cfg);
  const rule =
    cfg.kind === 'kelereng' && cfg.kelereng.draws === 2 && !cfg.kelereng.replace
      ? `${st[0].length} \\times ${Math.max(0, st[0].length - 1)}`
      : st.map((s) => s.length).join(' \\times ');
  return (
    <Section title={`Perangkat: ${DEVICE_LABEL[cfg.kind]}`} accent="#4f46e5">
      <div className="space-y-2.5 text-xs text-slate-700">
        {cfg.kind === 'koin' && (
          <div className="flex items-center justify-between">
            <span className="font-semibold">Banyak koin</span>
            <div className="flex gap-1">
              {([1, 2, 3] as const).map((c) => (
                <Chip key={c} active={cfg.koin.count === c} color="#4f46e5" onClick={() => updateCfg({ koin: { count: c } })}>
                  {c} koin
                </Chip>
              ))}
            </div>
          </div>
        )}
        {cfg.kind === 'dadu' && (
          <>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Banyak dadu</span>
              <div className="flex gap-1">
                {([1, 2] as const).map((c) => (
                  <Chip key={c} active={cfg.dadu.count === c} color="#4f46e5" onClick={() => updateCfg({ dadu: { ...cfg.dadu, count: c } })}>
                    {c} dadu
                  </Chip>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Banyak sisi</span>
              <div className="flex gap-1">
                {([4, 6, 8, 12] as DiceSides[]).map((sd) => (
                  <Chip key={sd} active={cfg.dadu.sides === sd} color="#4f46e5" onClick={() => updateCfg({ dadu: { ...cfg.dadu, sides: sd } })}>
                    {sd}
                  </Chip>
                ))}
              </div>
            </div>
          </>
        )}
        {cfg.kind === 'spinner' && (
          <>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Banyak juring (sama besar)</span>
              <Stepper
                value={cfg.spinner.sectors.length}
                min={2}
                max={8}
                onChange={(k) => {
                  const cur = cfg.spinner.sectors;
                  const next = Array.from({ length: k }, (_, i) => cur[i] ?? { color: SPINNER_PALETTE[i % SPINNER_PALETTE.length], num: i + 1 });
                  updateCfg({ spinner: { sectors: next } });
                }}
              />
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {cfg.spinner.sectors.map((sec, i) => (
                <div key={i} className="flex items-center gap-1.5 rounded-xl bg-white px-1.5 py-1 ring-1 ring-slate-200">
                  <button
                    type="button"
                    title="Ganti warna juring"
                    onClick={() => {
                      const nx = SPINNER_PALETTE[(SPINNER_PALETTE.indexOf(sec.color) + 1) % SPINNER_PALETTE.length];
                      updateCfg({ spinner: { sectors: cfg.spinner.sectors.map((s, j) => (j === i ? { ...s, color: nx } : s)) } });
                    }}
                    className="h-6 w-6 shrink-0 rounded-full ring-2 ring-white"
                    style={{ background: COLORS[sec.color].hex, boxShadow: '0 0 0 1px #cbd5e1' }}
                  />
                  <span className="text-[11px] text-slate-500">angka</span>
                  <Stepper value={sec.num} min={0} max={9} onChange={(v) => updateCfg({ spinner: { sectors: cfg.spinner.sectors.map((s, j) => (j === i ? { ...s, num: v } : s)) } })} />
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">Klik bulatan warna untuk mengganti warna juring.</p>
          </>
        )}
        {cfg.kind === 'kelereng' && (
          <>
            <div className="space-y-1">
              {MARBLE_COLORS.map((c) => (
                <div key={c} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold">
                    <span className="h-3.5 w-3.5 rounded-full" style={{ background: COLORS[c].hex }} />
                    {COLORS[c].label}
                  </span>
                  <Stepper
                    value={cfg.kelereng.counts[c] ?? 0}
                    min={0}
                    max={6}
                    color={COLORS[c].hex}
                    onChange={(v) => {
                      const counts = { ...cfg.kelereng.counts, [c]: v };
                      if (Object.values(counts).reduce((a, b) => a + b, 0) < 1) return;
                      updateCfg({ kelereng: { ...cfg.kelereng, counts } });
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Banyak pengambilan</span>
              <div className="flex gap-1">
                {([1, 2] as const).map((d) => (
                  <Chip key={d} active={cfg.kelereng.draws === d} color="#4f46e5" onClick={() => updateCfg({ kelereng: { ...cfg.kelereng, draws: d } })}>
                    {d}×
                  </Chip>
                ))}
              </div>
            </div>
            {cfg.kelereng.draws === 2 && (
              <div className="grid grid-cols-2 gap-1">
                <Chip active={cfg.kelereng.replace} color="#0d9488" onClick={() => updateCfg({ kelereng: { ...cfg.kelereng, replace: true } })}>
                  Dengan pengembalian
                </Chip>
                <Chip active={!cfg.kelereng.replace} color="#0d9488" onClick={() => updateCfg({ kelereng: { ...cfg.kelereng, replace: false } })}>
                  Tanpa pengembalian
                </Chip>
              </div>
            )}
            <p className="text-[11px] text-slate-500">
              Setiap kelereng diberi nama (M1, B2, …) agar titik sampelnya bisa dibedakan. Total {marbles(cfg).length} kelereng.
            </p>
          </>
        )}
        {showCount && (
          <div className="flex items-center justify-between rounded-xl bg-indigo-50 px-3 py-2 text-indigo-900">
            <span className="font-semibold">Banyak titik sampel</span>
            <KatexMath tex={st.length > 1 ? `n(S) = ${rule} = ${n}` : `n(S) = ${n}`} />
          </div>
        )}
      </div>
    </Section>
  );
};

/**
 * Statement builder for an event: quantity · relation · value, plus preset
 * chips (with Mustahil / Pasti examples).
 */
export const EventBuilder: React.FC<{ name: string; color: string; spec: EventSpec; onChange: (s: EventSpec) => void; presets?: boolean }> = ({
  name,
  color,
  spec,
  onChange,
  presets = true,
}) => {
  const cfg = useDevice((s) => s.cfg);
  const qs = quantities(cfg);
  const q = qs.find((x) => x.id === spec.q) ?? qs[0];
  const rels = relsFor(q);
  const ev = buildEvent(cfg, spec);
  const sel = 'w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-400';
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_auto] gap-1.5">
        <select
          className={sel}
          value={q.id}
          onChange={(e) => {
            const nq = qs.find((x) => x.id === e.target.value)!;
            onChange({ q: nq.id, rel: 'eq', v: nq.values[Math.min(1, nq.values.length - 1)] });
          }}
        >
          {qs.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </select>
        <span className="self-center rounded-md px-1.5 text-xs font-black text-white" style={{ background: color }}>
          {name}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <select className={sel} value={spec.rel} onChange={(e) => onChange({ ...spec, q: q.id, rel: e.target.value as EventSpec['rel'] })}>
          {rels.map((r) => (
            <option key={r} value={r}>
              {q.type === 'category' ? (r === 'eq' ? 'adalah' : 'bukan') : REL_LABEL[r]}
            </option>
          ))}
        </select>
        {UNARY_RELS.includes(spec.rel) ? (
          <span className="self-center text-center text-[11px] text-slate-400">—</span>
        ) : (
          <select
            className={sel}
            value={String(spec.v)}
            onChange={(e) => onChange({ ...spec, q: q.id, v: q.type === 'number' ? Number(e.target.value) : e.target.value })}
          >
            {(q.values.includes(spec.v) ? q.values : [...q.values, spec.v]).map((v) => (
              <option key={String(v)} value={String(v)}>
                {q.type === 'category' ? (q.valueLabel?.(v) ?? String(v)) : String(v)}
              </option>
            ))}
          </select>
        )}
      </div>
      <p className="rounded-lg bg-slate-50 px-2 py-1.5 text-xs text-slate-700">
        <b style={{ color }}>{name}</b> = “{ev.label}”
      </p>
      {presets && (
        <div className="flex flex-wrap gap-1">
          {presetEvents(cfg).map((p, i) => {
            const e = buildEvent(cfg, p.spec);
            const active = e.label === ev.label;
            return (
              <button
                key={i}
                type="button"
                onClick={() => onChange(p.spec)}
                className={`rounded-full px-2 py-1 text-[11px] font-semibold ring-1 transition ${
                  active ? 'bg-slate-900 text-white ring-slate-900' : p.tag === 'mustahil' ? 'bg-rose-50 text-rose-700 ring-rose-200 hover:bg-rose-100' : p.tag === 'pasti' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {p.tag === 'mustahil' ? 'Mustahil: ' : p.tag === 'pasti' ? 'Pasti: ' : ''}
                {e.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/** "A = {…}", n(A), n(S) and P(A) in the global format. */
export const EventSummary: React.FC<{ name: string; color: string; spec: EventSpec }> = ({ name, color, spec }) => {
  const cfg = useDevice((s) => s.cfg);
  const fmt = useUi((s) => s.probFormat);
  const S = sampleSpace(cfg);
  const ev = buildEvent(cfg, spec);
  const A = eventOutcomes(S, ev);
  const p = S.length ? A.length / S.length : 0;
  const lk = likelihood(p);
  const list = A.length === 0 ? '\\{\\,\\}' : `\\{${A.slice(0, 12).map((o) => o.label.replace(/,/g, '{,}')).join(', ')}${A.length > 12 ? ', \\dots' : ''}\\}`;
  return (
    <div className="space-y-1.5 text-xs text-slate-700">
      <div className="lab-scroll overflow-x-auto rounded-lg bg-white px-2 py-1.5 ring-1 ring-slate-200">
        <KatexMath tex={`${name} = ${list}`} />
      </div>
      <div className="flex items-center justify-between">
        <KatexMath tex={`n(${name}) = ${A.length},\\; n(S) = ${S.length}`} />
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${lk === 'mustahil' ? 'bg-rose-100 text-rose-700' : lk === 'pasti' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>
          {LIKELIHOOD_LABEL[lk]}
        </span>
      </div>
      <div className="rounded-xl px-3 py-2 text-[15px]" style={{ background: `${color}14`, color: '#0f172a' }}>
        <KatexMath tex={`P(${name}) = \\dfrac{n(${name})}{n(S)} = ${probTex(A.length, S.length, fmt)}`} />
      </div>
    </div>
  );
};

/** Small helper so other modules can show a remove button consistently. */
export const RemoveButton: React.FC<{ onClick: () => void; title?: string }> = ({ onClick, title = 'Hapus' }) => (
  <button type="button" title={title} onClick={onClick} className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
    <Trash2 className="h-3.5 w-3.5" />
  </button>
);
