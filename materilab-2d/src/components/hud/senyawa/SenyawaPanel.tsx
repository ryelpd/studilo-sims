import React from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, ClipboardPlus, Combine, Split } from 'lucide-react';
import { Chip, CoefSlider, DockButton, Section, StatusBadge } from '../ui';
import { ELEMENTS } from '../../../chem/elements';
import { COMPOUNDS, COMPOUND_BY_ID, CO2_RANGE, CO2_TEXT, type UseItem } from '../../../data/senyawa';
import { co2Level, formulaTokens, warmingC } from '../../../math/senyawa';
import { compositionList, ratioString, recordCompound, selectCompound, setSenyawa, stepCompound, toggleExplode, toggleHighlight, useSenyawa } from '../../../store/senyawaStore';

/* ============================================================================
 * Modul 2 HUD: compound switcher (under the module pill), inspector card
 * (facts, composition, uses) and dock (prev/next, Urai/Rakit, Catat ke Tabel).
 * ========================================================================== */

/** Formula with HTML subscripts. */
export const Formula: React.FC<{ f: string; className?: string }> = ({ f, className }) => (
  <span className={className}>
    {formulaTokens(f).map((t, i) => (t.sub ? <sub key={i}>{t.t}</sub> : t.sup ? <sup key={i}>{t.t}</sup> : <React.Fragment key={i}>{t.t}</React.Fragment>))}
  </span>
);

export const SenyawaNav: React.FC = () => {
  const sel = useSenyawa((s) => s.sel);
  return (
    <div className="frosted-hud flex max-w-[calc(100vw-2rem)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
      {COMPOUNDS.map((c) => (
        <Chip key={c.id} active={c.id === sel} color="#0f766e" onClick={() => selectCompound(c.id)} title={`${c.name} — ${c.item}`}>
          <Formula f={c.formula} className="font-bold" />
          <span className="hidden opacity-80 lg:inline">{c.name}</span>
        </Chip>
      ))}
    </div>
  );
};

const UseList: React.FC<{ items: UseItem[] }> = ({ items }) => (
  <ul className="space-y-1.5">
    {items.map((it, i) => (
      <li key={i} className="flex gap-2 text-[13px] leading-snug text-slate-700">
        <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${it.tone === 'guna' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
          {it.tone === 'guna' ? '✓' : '!'}
        </span>
        <span>{it.text}</span>
      </li>
    ))}
  </ul>
);

export const SenyawaPanel: React.FC = () => {
  const sel = useSenyawa((s) => s.sel);
  const hiEl = useSenyawa((s) => s.hiEl);
  const co2ppm = useSenyawa((s) => s.co2ppm);
  const c = COMPOUND_BY_ID[sel];
  const list = compositionList(sel);
  const total = list.reduce((s, r) => s + r.n, 0);
  const level = co2Level(co2ppm);
  const info = CO2_TEXT[level];
  const dT = warmingC(co2ppm);
  return (
    <>
      <Section title="Senyawa terpilih" accent={c.accent}>
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <div className="text-base font-bold text-slate-900">{c.name}</div>
            <div className="text-xs text-slate-500">{c.chemName}</div>
          </div>
          <Formula f={c.formula} className="text-2xl font-extrabold" />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <StatusBadge tone={c.bondType === 'ion' ? 'info' : 'bad'}>{c.bondType === 'ion' ? 'Senyawa ion' : 'Senyawa kovalen'}</StatusBadge>
          <StatusBadge tone="good">Contoh: {c.item.toLowerCase()}</StatusBadge>
        </div>
        <p className="mt-2 text-[13px] leading-snug text-slate-700">{c.fact}</p>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          {c.props.map(([k, v]) => (
            <React.Fragment key={k}>
              <dt className="text-slate-500">{k}</dt>
              <dd className="font-semibold text-slate-800">{v}</dd>
            </React.Fragment>
          ))}
        </dl>
      </Section>

      <Section title="Komposisi atom" right={<span className="text-xs font-semibold text-slate-500">{total} atom</span>}>
        <div className="space-y-1">
          {list.map((r) => (
            <button
              key={r.el}
              type="button"
              onClick={() => toggleHighlight(r.el)}
              title="Sorot atom ini pada model"
              className={`flex w-full items-center gap-2 rounded-xl px-2 py-1 text-left transition ${hiEl === r.el ? 'bg-cyan-50 ring-1 ring-cyan-300' : 'hover:bg-slate-100'}`}
            >
              <span className="h-4 w-4 rounded-full ring-1" style={{ background: ELEMENTS[r.el].color, boxShadow: `inset -2px -2px 0 ${ELEMENTS[r.el].dark}55`, borderColor: ELEMENTS[r.el].dark }} />
              <span className="w-16 text-sm font-bold text-slate-900">
                {r.n} × {r.el}
              </span>
              <span className="text-xs text-slate-600">{ELEMENTS[r.el].name}</span>
            </button>
          ))}
        </div>
        <div className="mt-2 flex h-4 overflow-hidden rounded ring-1 ring-slate-300">
          {list.map((r) => (
            <span key={r.el} style={{ width: `${(r.n / total) * 100}%`, background: ELEMENTS[r.el].color }} />
          ))}
        </div>
        <p className="mt-1.5 text-xs font-semibold text-slate-700">Perbandingan {ratioString(sel)}</p>
        <p className="mt-1 text-xs leading-snug text-slate-500">
          Pada senyawa, jenis dan perbandingan atom penyusunnya selalu tetap; sifatnya berbeda dari unsur-unsur penyusunnya.
        </p>
      </Section>

      <Section title="Kegunaan bagi manusia" accent="#0ea5e9">
        <UseList items={c.manusia} />
      </Section>

      <Section title="Peran & dampak bagi lingkungan" accent="#22c55e">
        <UseList items={c.lingkungan} />
        {c.id === 'co2' && (
          <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-2">
            <div className="text-xs font-bold text-slate-600">Kadar CO₂ di atmosfer (ppm)</div>
            <CoefSlider label="" value={co2ppm} min={CO2_RANGE.min} max={CO2_RANGE.max} step={10} color="#0f766e" onChange={(v) => setSenyawa({ co2ppm: Math.round(Math.min(CO2_RANGE.max, Math.max(CO2_RANGE.min, v))) })} />
            <div className="flex flex-wrap items-center gap-1.5">
              <StatusBadge tone={info.tone}>{info.title}</StatusBadge>
              <span className="text-xs text-slate-600">
                suhu ≈ {dT >= 0 ? '+' : '−'}
                {Math.abs(dT).toFixed(1).replace('.', ',')} °C
              </span>
            </div>
            <p className="text-[11px] leading-snug text-slate-500">Praindustri ±280 ppm, sekarang ±420 ppm. Angka suhu hanya perkiraan kasar (±3 °C tiap CO₂ menjadi 2 kali lipat).</p>
          </div>
        )}
      </Section>
    </>
  );
};

export const SenyawaDock: React.FC = () => {
  const sel = useSenyawa((s) => s.sel);
  const exploded = useSenyawa((s) => s.exploded);
  const savedAt = useSenyawa((s) => s.savedAt);
  const [, force] = React.useState(0);
  const justSaved = Date.now() - savedAt < 1800;
  React.useEffect(() => {
    if (!justSaved) return;
    const id = setTimeout(() => force((n) => n + 1), 1900 - (Date.now() - savedAt));
    return () => clearTimeout(id);
  }, [justSaved, savedAt]);
  const c = COMPOUND_BY_ID[sel];
  return (
    <>
      <DockButton onClick={() => stepCompound(-1)} title="Senyawa sebelumnya">
        <ChevronLeft className="h-4 w-4" />
      </DockButton>
      <span className="min-w-[124px] px-1 text-center text-xs font-bold text-slate-800">
        <Formula f={c.formula} /> · {c.name}
      </span>
      <DockButton onClick={() => stepCompound(1)} title="Senyawa berikutnya">
        <ChevronRight className="h-4 w-4" />
      </DockButton>
      <span className="mx-1 h-5 w-px bg-slate-200" />
      <DockButton onClick={toggleExplode} active={exploded} title={exploded ? 'Rakit kembali atom-atomnya' : 'Urai molekul menjadi atom-atomnya'}>
        {exploded ? <Combine className="h-4 w-4" /> : <Split className="h-4 w-4" />}
        {exploded ? 'Rakit' : 'Urai'}
      </DockButton>
      <DockButton primary onClick={recordCompound} title="Catat komposisi dan kegunaan ke Tabel Data Pengamatan">
        {justSaved ? <CheckCircle2 className="h-4 w-4" /> : <ClipboardPlus className="h-4 w-4" />}
        {justSaved ? 'Tercatat!' : 'Catat ke Tabel'}
      </DockButton>
    </>
  );
};
