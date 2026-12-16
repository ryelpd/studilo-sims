import React from 'react';
import { ArrowRight, Droplets, FlaskConical, ImageDown, Leaf, Ruler, Table2, TestTubes, Trash2, Undo2 } from 'lucide-react';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { Formula } from '../../chem/Formula';
import { setUi, useUi } from '../../../store/uiStore';
import { downloadCsv, downloadStagePng } from '../../../store/exportData';
import { MAX_DILUTION, addWater, getAsamBasa, setAsamBasa, undoWater, useAsamBasa, type AsamBasaMode, type IndicatorTool } from '../../../store/asambasaStore';
import {
  LEVEL_TEXT,
  NATURAL,
  SAMPLES,
  SAMPLE_BY_ID,
  SOILS,
  SOIL_BY_ID,
  big,
  dilutionSeries,
  ecologyStatus,
  fmt,
  impacts,
  indicators,
  kategori,
  level,
  litmusVerdict,
  properties,
  record,
  sampleKind,
  sci,
  timesVsWater,
  type NaturalId,
} from '../../../science/asambasa';
import { ghs, hFromPh, ohFromPh, universal } from '../../../science/ph';
import { getSheet } from '../../canvas/art';

/* ============================================================================
 * Modul 2 HUD — Nav (sub-labs), Panel (inspector ≤ 330 px), Dock.
 * ========================================================================== */

const MODES: Array<{ id: AsamBasaMode; label: string; icon: React.ReactNode }> = [
  { id: 'skala', label: '2A Skala pH, Ion & Keselamatan', icon: <Ruler className="h-3.5 w-3.5" /> },
  { id: 'indikator', label: '2B Uji 4 Indikator', icon: <TestTubes className="h-3.5 w-3.5" /> },
  { id: 'tanah', label: '2C pH Tanah & Lingkungan', icon: <Leaf className="h-3.5 w-3.5" /> },
];

export const AsamBasaNav: React.FC = () => {
  const mode = useAsamBasa((s) => s.mode);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {MODES.map((m) => (
        <Chip key={m.id} active={mode === m.id} color="#0f172a" onClick={() => setAsamBasa({ mode: m.id, focus: m.id === 'tanah' ? 'dampak' : 'sampel' })}>
          {m.icon}
          {m.label}
        </Chip>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ dock --- */

const TOOL_COLS: Array<{ id: IndicatorTool; label: string }> = [
  { id: 'lakmus_merah', label: 'Lakmus merah' },
  { id: 'lakmus_biru', label: 'Lakmus biru' },
  { id: 'universal', label: 'Universal' },
  { id: 'kubis', label: 'Kubis ungu' },
  { id: 'kunyit', label: 'Kunyit' },
  { id: 'sepatu', label: 'Bunga sepatu' },
  { id: 'meter', label: 'pH meter' },
];

function exportResults() {
  const r = getAsamBasa().results;
  downloadCsv(
    'reaksilab-uji-indikator.csv',
    ['Sampel', ...TOOL_COLS.map((c) => c.label), 'pH dari kartu warna'],
    SAMPLES.filter((s) => r[s.id]).map((s) => [s.name, ...TOOL_COLS.map((c) => r[s.id]?.[c.id] ?? ''), r[s.id]?.universalPh ?? '']),
  );
}

export const AsamBasaDock: React.FC = () => {
  const mode = useAsamBasa((s) => s.mode);
  const sample = useAsamBasa((s) => s.sample);
  const dilution = useAsamBasa((s) => s.dilution);
  const testSample = useAsamBasa((s) => s.testSample);
  const hasRow = useAsamBasa((s) => !!s.results[s.testSample]);
  const nResults = useAsamBasa((s) => Object.keys(s.results).length);
  const soil = useAsamBasa((s) => s.soil);
  const png = (
    <DockButton onClick={() => downloadStagePng(`reaksilab-asambasa-${mode}.png`)} title="Simpan gambar kanvas (PNG)">
      <ImageDown className="h-3.5 w-3.5" /> PNG
    </DockButton>
  );
  if (mode === 'skala')
    return (
      <>
        <DockButton primary disabled={!sample || dilution >= MAX_DILUTION} onClick={addWater} title="Ambil 10 mL larutan + 90 mL air murni → 100 mL (10× lebih encer)">
          <Droplets className="h-3.5 w-3.5" /> Tambah Air (Pengenceran)
        </DockButton>
        <DockButton disabled={!sample || dilution === 0} onClick={undoWater} title="Kembali satu langkah pengenceran">
          <Undo2 className="h-3.5 w-3.5" /> Batal 1 langkah
        </DockButton>
        <DockButton disabled={!sample || dilution === 0} onClick={() => setAsamBasa({ dilution: 0 })} title="Kembali ke larutan stok">
          <FlaskConical className="h-3.5 w-3.5" /> Larutan stok
        </DockButton>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <DockButton onClick={() => setUi({ dataOpen: true })} title="Tabel Laporan Praktikum">
          <Table2 className="h-3.5 w-3.5" /> Catat & Ekspor Data
        </DockButton>
        {png}
      </>
    );
  if (mode === 'indikator') {
    const i = SAMPLES.findIndex((s) => s.id === testSample);
    return (
      <>
        <DockButton primary onClick={() => setAsamBasa({ testSample: SAMPLES[(i + 1) % SAMPLES.length].id, focus: 'sampel' })} title="Uji sampel berikutnya di rak">
          Sampel berikutnya <ArrowRight className="h-3.5 w-3.5" />
        </DockButton>
        <DockButton
          disabled={!hasRow}
          onClick={() =>
            setAsamBasa((s) => {
              const r = { ...s.results };
              delete r[s.testSample];
              return { results: r };
            })
          }
          title="Ulangi semua uji untuk sampel ini"
        >
          <Trash2 className="h-3.5 w-3.5" /> Ulangi uji sampel
        </DockButton>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <DockButton disabled={!nResults} onClick={exportResults} title="Unduh tabel hasil uji indikator (CSV)">
          <Table2 className="h-3.5 w-3.5" /> Ekspor Tabel Hasil
        </DockButton>
        {png}
      </>
    );
  }
  const j = SOILS.findIndex((s) => s.id === soil);
  return (
    <>
      <DockButton primary onClick={() => setAsamBasa({ soil: SOILS[(j + 1) % SOILS.length].id, focus: 'dampak' })} title="Sampel lingkungan berikutnya">
        Sampel berikutnya <ArrowRight className="h-3.5 w-3.5" />
      </DockButton>
      <span className="mx-1 h-5 w-px bg-slate-200" />
      <DockButton onClick={() => setUi({ dataOpen: true })} title="Tabel Laporan Praktikum">
        <Table2 className="h-3.5 w-3.5" /> Catat & Ekspor Data
      </DockButton>
      {png}
    </>
  );
};

/* ----------------------------------------------------------------- panel --- */

export const AsamBasaPanel: React.FC = () => {
  const mode = useAsamBasa((s) => s.mode);
  return (
    <>
      {mode === 'skala' && <SkalaPanel />}
      {mode === 'indikator' && <IndikatorPanel />}
      {mode === 'tanah' && <TanahPanel />}
    </>
  );
};

const Row: React.FC<{ k: React.ReactNode; children: React.ReactNode }> = ({ k, children }) => (
  <div className="flex items-baseline justify-between gap-3 py-0.5 text-xs">
    <span className="shrink-0 text-slate-500">{k}</span>
    <span className="text-right font-semibold text-slate-800">{children}</span>
  </div>
);

const Swatch: React.FC<{ hex: string; name?: string; ph?: number }> = ({ hex, name, ph }) => {
  const labels = useUi((s) => s.colorLabels);
  return (
    <span className="inline-flex items-center gap-1" title={name}>
      <span className="inline-block h-3.5 w-3.5 rounded-[4px] ring-1 ring-slate-900/15" style={{ background: hex }} />
      {labels && name && (
        <span className="text-[10px] font-semibold text-slate-600">
          {name}
          {ph !== undefined ? ` · ${kategori(ph)}` : ''}
        </span>
      )}
    </span>
  );
};

const ghsBadge = (ph: number) => {
  const g = ghs(ph);
  const it = g !== 'none' ? getSheet('m2-benda')?.items[g === 'korosif' ? 'ghs_korosif' : 'ghs_iritan'] : null;
  return g === 'none' ? (
    <StatusBadge tone="good">Tanpa piktogram</StatusBadge>
  ) : (
    <span className="inline-flex items-center gap-1.5">
      {it && <img src={`${import.meta.env.BASE_URL}assets/layers/m2-benda/${it.file}`} alt="" className="h-7 w-7" />}
      <StatusBadge tone={g === 'korosif' ? 'bad' : 'warn'}>{g === 'korosif' ? 'Korosif' : 'Iritan'}</StatusBadge>
    </span>
  );
};

/* --------------------------------------------------------------- 2A ------- */

const SkalaPanel: React.FC = () => {
  const id = useAsamBasa((s) => s.sample);
  const dilution = useAsamBasa((s) => s.dilution);
  const micro = useUi((s) => s.micro);
  if (!id)
    return (
      <Section title="Pita Skala pH 0–14">
        <p className="text-xs leading-relaxed text-slate-600">
          Klik salah satu dari 10 larutan di rak. Larutan dituang ke gelas kimia, ditetesi <b>indikator universal</b>, lalu gelas bergeser ke posisi pH-nya pada pita warna.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          pH &lt; 7 <b className="text-red-700">asam</b>, pH = 7 <b className="text-green-700">netral</b>, pH &gt; 7 <b className="text-indigo-700">basa</b>.
        </p>
        <AcidBaseTable />
      </Section>
    );
  const s = SAMPLE_BY_ID[id];
  const series = dilutionSeries(s, dilution);
  const ph = series[series.length - 1].ph;
  const p = properties(s, ph);
  const u = universal(ph);
  return (
    <>
      <Section title="Larutan di gelas" accent={u.hex} right={ghsBadge(ph)}>
        <div className="mb-1 text-sm font-bold text-slate-900">{s.name}</div>
        <Row k="Zat utama">
          {s.zat} (<Formula f={s.formula} />)
        </Row>
        <Row k="pH">
          <span className="text-base font-black">{fmt(ph, 2)}</span> · {sampleKind(s)}
        </Row>
        <Row k="Warna indikator">
          <Swatch hex={u.hex} name={u.name} ph={ph} />
        </Row>
        <Row k={<>[H⁺]</>}>{sci(hFromPh(ph))} mol/L</Row>
        <Row k={<>[OH⁻]</>}>{sci(ohFromPh(ph))} mol/L</Row>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">{s.context}</p>
      </Section>
      <Section title="Tabel sifat & keselamatan" accent="#dc2626">
        <Row k="Rasa">{p.rasa} — jangan dicicipi!</Row>
        <Row k="Sentuhan">{p.sentuhan}</Row>
        <Row k="Bahaya">{p.bahaya}</Row>
        <Row k="Daya hantar listrik">{p.hantar}</Row>
        <AcidBaseTable />
      </Section>
      <Section title="Pengenceran 10×" accent="#0284c7" right={<span className="text-[11px] font-semibold text-slate-500">{dilution}/{MAX_DILUTION}</span>}>
        <table className="w-full text-[11px]">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="font-semibold">Langkah</th>
              <th className="font-semibold">Encer</th>
              <th className="font-semibold">pH</th>
              <th className="font-semibold">ΔpH</th>
              <th className="font-semibold">[H⁺]</th>
            </tr>
          </thead>
          <tbody>
            {series.map((r, i) => (
              <tr key={r.n} className="border-t border-slate-100 text-slate-800">
                <td>{r.n === 0 ? 'stok' : r.n}</td>
                <td>{big(r.factor)}×</td>
                <td className="font-bold">{fmt(r.ph, 2)}</td>
                <td>{i ? `${r.ph - series[i - 1].ph >= 0 ? '+' : ''}${fmt(r.ph - series[i - 1].ph, 2)}` : '—'}</td>
                <td>{sci(r.h)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
          Tiap langkah: 10 mL larutan + 90 mL air murni = 100 mL. [H⁺] (atau [OH⁻]) turun 10×, tetapi pH tidak pernah melewati 7.
        </p>
      </Section>
      {micro && (
        <Section title="Lensa Ion (×10 per pH)" accent="#7c3aed">
          <p className="text-xs leading-relaxed text-slate-600">
            pH {fmt(ph)} berarti <b>{big(timesVsWater(ph))}×</b> lebih banyak {ph <= 7 ? 'H⁺' : 'OH⁻'} daripada air murni. Turun 1 satuan pH = H⁺ <b>10× lipat</b>, turun 2 satuan = <b>100×</b> — skala pH bersifat logaritmik, bukan linear.
          </p>
        </Section>
      )}
    </>
  );
};

const AcidBaseTable: React.FC = () => (
  <table className="mt-2 w-full text-[11px]">
    <thead>
      <tr className="text-left text-slate-500">
        <th className="font-semibold">Sifat</th>
        <th className="font-semibold text-red-700">Asam</th>
        <th className="font-semibold text-indigo-700">Basa</th>
      </tr>
    </thead>
    <tbody className="text-slate-700">
      {[
        ['Rasa*', 'masam', 'pahit'],
        ['Sentuhan', 'perih (kuat)', 'licin'],
        ['Kuat →', 'korosif (logam)', 'kaustik (kulit)'],
        ['Lakmus', 'biru → merah', 'merah → biru'],
        ['Ion', 'H⁺', 'OH⁻'],
        ['Listrik', 'menghantar', 'menghantar'],
      ].map(([a, b, c]) => (
        <tr key={a} className="border-t border-slate-100">
          <td className="text-slate-500">{a}</td>
          <td>{b}</td>
          <td>{c}</td>
        </tr>
      ))}
    </tbody>
  </table>
);

/* --------------------------------------------------------------- 2B ------- */

const FOCUS_TEXT: Record<string, { title: string; body: string }> = {
  lakmus: { title: 'Kertas lakmus', body: 'Asam memerahkan lakmus biru. Basa membirukan lakmus merah. Larutan netral tidak mengubah keduanya. Lakmus hanya membedakan asam/basa, tidak menunjukkan nilai pH.' },
  universal: { title: 'Indikator universal', body: 'Bantalan strip berubah warna untuk setiap nilai pH 0–14. Geser Kartu Pembanding Warna sampai kotak di samping strip paling mirip — cara ini mengatasi warna proyektor yang bergeser.' },
  meter: { title: 'pH meter digital', body: 'Elektroda kaca mengukur [H⁺] dan menampilkan pH dengan 1 desimal. Paling teliti dan tidak bergantung pada penglihatan warna.' },
  alami: { title: 'Indikator alami', body: 'Tumbuk bahan di lumpang dengan sedikit air untuk mengeluarkan zat warnanya, lalu teteskan ekstraknya ke tabung berisi sampel.' },
  sampel: { title: 'Cara menguji', body: 'Pilih sampel di rak. Seret kertas lakmus, strip universal, atau pH meter ke gelas sampel. Tumbuk bahan alami di lumpang, lalu seret botol ekstraknya ke tabung.' },
};

const IndikatorPanel: React.FC = () => {
  const id = useAsamBasa((s) => s.testSample);
  const focus = useAsamBasa((s) => s.focus);
  const results = useAsamBasa((s) => s.results);
  const extracts = useAsamBasa((s) => s.extracts);
  const s = SAMPLE_BY_ID[id];
  const ind = indicators(s.ph);
  const row = results[id] ?? {};
  const f = FOCUS_TEXT[focus] ?? FOCUS_TEXT.sampel;
  return (
    <>
      <Section title={`Sampel: ${s.short}`} accent="#2563eb">
        <div className="text-sm font-bold text-slate-900">{s.name}</div>
        <p className="mt-0.5 text-[11px] text-slate-500">
          {s.zat} (<Formula f={s.formula} />)
        </p>
        <div className="mt-2 space-y-1">
          {TOOL_COLS.map((c) => {
            const v = row[c.id];
            const sw = c.id === 'lakmus_merah' ? ind.lakmusMerah : c.id === 'lakmus_biru' ? ind.lakmusBiru : c.id === 'universal' ? ind.universal : c.id === 'meter' ? null : ind[c.id as NaturalId];
            return (
              <div key={c.id} className="flex items-center justify-between gap-1 text-[11px]">
                <span className="text-slate-500">{c.label}</span>
                {v ? sw ? <Swatch hex={sw.hex} name={sw.name} ph={s.ph} /> : <b className="text-slate-900">pH {v}</b> : <span className="text-slate-300">—</span>}
              </div>
            );
          })}
        </div>
        {row.lakmus_merah && row.lakmus_biru && <p className="mt-2 text-xs font-bold text-slate-800">{litmusVerdict(s.ph)}</p>}
      </Section>
      <Section title={f.title} accent="#f59e0b">
        <p className="text-xs leading-relaxed text-slate-600">{f.body}</p>
        {focus === 'alami' && (
          <ul className="mt-1.5 space-y-1 text-[11px] text-slate-600">
            {(Object.keys(NATURAL) as NaturalId[]).map((n) => (
              <li key={n}>
                <b>{NATURAL[n].name}</b> ({NATURAL[n].zat}) {extracts[n] ? '✓' : '— belum ditumbuk'}: {NATURAL[n].note}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Tabel hasil uji" accent="#0f172a">
        <div className="overflow-x-auto">
          <table className="w-full text-[10.5px]">
            <thead>
              <tr className="text-left text-slate-500">
                <th className="pr-1 font-semibold">Sampel</th>
                <th title="Lakmus merah" className="font-semibold">LM</th>
                <th title="Lakmus biru" className="font-semibold">LB</th>
                <th title="Indikator universal" className="font-semibold">Uni</th>
                <th title="Kubis ungu" className="font-semibold">Kb</th>
                <th title="Kunyit" className="font-semibold">Ky</th>
                <th title="Bunga sepatu" className="font-semibold">Sp</th>
                <th title="pH meter" className="font-semibold">pH</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLES.map((sm) => {
                const r = results[sm.id];
                const ii = indicators(sm.ph);
                const cell = (k: IndicatorTool, hex: string, name: string) => <td key={k}>{r?.[k] ? <Swatch hex={hex} name={undefined} /> : <span className="text-slate-300">·</span>}{r?.[k] ? <span className="sr-only">{name}</span> : null}</td>;
                return (
                  <tr key={sm.id} className={`border-t border-slate-100 ${sm.id === id ? 'bg-sky-50' : ''}`} onClick={() => setAsamBasa({ testSample: sm.id })} style={{ cursor: 'pointer' }}>
                    <td className="pr-1 font-semibold text-slate-700">{sm.short}</td>
                    {cell('lakmus_merah', ii.lakmusMerah.hex, ii.lakmusMerah.name)}
                    {cell('lakmus_biru', ii.lakmusBiru.hex, ii.lakmusBiru.name)}
                    {cell('universal', ii.universal.hex, ii.universal.name)}
                    {cell('kubis', ii.kubis.hex, ii.kubis.name)}
                    {cell('kunyit', ii.kunyit.hex, ii.kunyit.name)}
                    {cell('sepatu', ii.sepatu.hex, ii.sepatu.name)}
                    <td className="font-bold text-slate-900">{r?.meter ?? <span className="font-normal text-slate-300">·</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">Klik baris untuk memilih sampel. Nama warna: nyalakan Label Warna.</p>
      </Section>
    </>
  );
};

/* --------------------------------------------------------------- 2C ------- */

const TanahPanel: React.FC = () => {
  const id = useAsamBasa((s) => s.soil);
  const tests = useAsamBasa((s) => s.soilTests[s.soil]) ?? {};
  const s = SOIL_BY_ID[id];
  const measured = tests.meter !== undefined || tests.universal !== undefined || tests.lakmus !== undefined;
  const rec = record(s.id, s.ph, ecologyStatus(s));
  return (
    <>
      <Section title="Sampel lingkungan" accent="#16a34a">
        <div className="mb-2 flex flex-wrap gap-1">
          {SOILS.map((o) => (
            <Chip key={o.id} active={o.id === id} color="#15803d" onClick={() => setAsamBasa({ soil: o.id, focus: 'dampak' })}>
              {o.short}
            </Chip>
          ))}
        </div>
        <div className="text-sm font-bold text-slate-900">{s.name}</div>
        <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{s.cause}</p>
        <div className="mt-2">
          <Row k="pH meter">{tests.meter !== undefined ? `pH ${fmt(tests.meter)}` : '—'}</Row>
          <Row k="Universal">{tests.universal !== undefined ? <Swatch hex={universal(s.ph).hex} name={`pH ≈ ${tests.universal}`} /> : '—'}</Row>
          <Row k="Lakmus">{tests.lakmus ?? '—'}</Row>
        </div>
      </Section>
      <Section title="Dampak" accent="#16a34a">
        {!measured ? (
          <p className="text-xs text-slate-500">Celupkan pH meter, strip universal, atau kedua lakmus ke ekstrak sampel untuk membuka penilaian dampak.</p>
        ) : (
          <>
            <ul className="space-y-1">
              {impacts(s).map((it) => {
                const lv = level(it.value);
                return (
                  <li key={it.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-600">{it.label}</span>
                    <span className="font-bold" style={{ color: LEVEL_TEXT[lv].color }}>
                      {LEVEL_TEXT[lv].label}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-xs font-semibold text-slate-800">{ecologyStatus(s)}</p>
            <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
              {s.kind === 'sungai'
                ? 'Ikan hidup baik pada pH 6,5–8,5. Limbah basa kuat merusak insang dan membunuh mikroba pengurai.'
                : s.ph < 6
                  ? 'Tanah masam mengikat fosfor (P) dan melarutkan aluminium beracun; cacing & bakteri menghindari tanah masam. Perbaikan: pengapuran (lihat Modul 3 Netralisasi).'
                  : 'pH 6–7 membuat hara N, P, K paling mudah diserap akar; cacing & mikroba aktif menggemburkan tanah.'}
            </p>
          </>
        )}
      </Section>
      {measured && (
        <Section title="Data sampel (m2_acid_base_soil)" accent="#64748b">
          <Row k="sample_id">{rec.sample_id}</Row>
          <Row k="ph_value">{fmt(rec.ph_value)}</Row>
          <Row k="h_ion_molarity">{sci(rec.h_ion_molarity)}</Row>
          <Row k="ghs_pictogram">{rec.ghs_pictogram}</Row>
          <Row k="lakmus merah / biru">
            {rec.indicators.red_litmus} / {rec.indicators.blue_litmus}
          </Row>
          <Row k="universal · kubis">
            <span className="inline-flex gap-1.5">
              <Swatch hex={rec.indicators.universal_hex} name={rec.indicators.universal_hex} />
              <Swatch hex={rec.indicators.purple_cabbage_hex} name={rec.indicators.purple_cabbage_hex} />
            </span>
          </Row>
        </Section>
      )}
    </>
  );
};
