import React from 'react';
import { Download, Eraser, Gauge, ImageDown, Lock, Play, RotateCcw, Square, Table2, Trash2, Wand2 } from 'lucide-react';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { setUi } from '../../../store/uiStore';
import { downloadCsv, downloadStagePng } from '../../../store/exportData';
import {
  BEAKER_COLOR,
  autoPrepare,
  beakerKey,
  bothReady,
  clearResults,
  emptyBeakers,
  isReady,
  placeItem,
  removeCatalyst,
  repeatTest,
  setControl,
  setFactor,
  setLaju,
  setTemperature,
  setupOf,
  shelfInfo,
  startReaction,
  stopReaction,
  useLaju,
  volumeOf,
  type BeakerId,
  type LajuState,
  type ShelfItemId,
} from '../../../store/lajuStore';
import {
  CATALYSTS,
  FACTORS,
  FORMS,
  HCL_LEVELS,
  TARGET_ML,
  activationKJ,
  beakerResult,
  fmt,
  independentValue,
  reactionOf,
  type Factor,
  type Form,
} from '../../../science/laju';
import { SHELF_ITEMS } from '../../scenes/laju/Shelf';

/* ============================================================================
 * Modul 4 HUD: factor tabs (nav), inspector (independent variable, locked
 * controls, the two flasks, selected object, Pencatat Data with CSV/PNG),
 * dock (auto-prepare, Mulai Reaksi Bersamaan, stop/repeat, speed, data).
 * ========================================================================== */

const FACTOR_TEXT: Record<Factor, { why: string; micro: string }> = {
  konsentrasi: {
    why: 'Larutan HCl yang lebih pekat berisi lebih banyak partikel H⁺ dalam volume yang sama.',
    micro: 'Partikel lebih rapat → frekuensi tumbukan dengan permukaan marmer meningkat → tumbukan efektif per detik bertambah.',
  },
  luas_permukaan: {
    why: 'Massa marmer sama (0,25 g), hanya ukurannya: bongkahan, kepingan, serbuk halus.',
    micro: 'Makin halus, makin banyak partikel CaCO₃ di permukaan yang terpapar sehingga dapat ditumbuk bersamaan (bergaris hijau di lensa).',
  },
  suhu: {
    why: 'Penangas (hot plate) mengatur suhu larutan 20–70 °C sebelum reaksi dimulai.',
    micro: 'Partikel bergerak lebih cepat dan lebih banyak yang berenergi ≥ Ea (oranye) → tumbukan efektif naik ±2× tiap +10 °C.',
  },
  katalis: {
    why: 'Penguraian H₂O₂ sangat lambat tanpa katalis. MnO₂ (padat) atau KI (ion I⁻) memberi jalur reaksi lain.',
    micro: 'Katalis menurunkan energi aktivasi (bukit Ea lebih rendah) dan tidak ikut habis: jumlah partikel katalis sama di awal dan akhir.',
  },
};

function Tabs<T extends string>({ value, tabs, onChange, disabled }: { value: T; tabs: Array<{ id: T; label: string }>; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          disabled={disabled && t.id !== value}
          onClick={() => onChange(t.id)}
          className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${value === t.id ? 'bg-violet-700 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const LajuNav: React.FC = () => {
  const f = useLaju((s) => s.independent_variable);
  const phase = useLaju((s) => s.phase);
  return (
    <Tabs
      value={f}
      disabled={phase === 'running' || phase === 'dropping'}
      onChange={setFactor}
      tabs={FACTORS.map((x, i) => ({ id: x.id, label: `4${'ABCD'[i]} · ${x.short}` }))}
    />
  );
};

const LockRow: React.FC<{ label: string; value: string; children?: React.ReactNode }> = ({ label, value, children }) => (
  <div className="rounded-xl bg-teal-50/70 px-2.5 py-1.5">
    <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900">
      <Lock className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1">{label}</span>
      <span className="font-bold tabular-nums">{value}</span>
    </div>
    {children && <div className="mt-1.5 flex flex-wrap gap-1">{children}</div>}
  </div>
);

export const LajuPanel: React.FC = () => {
  const s = useLaju((st) => st);
  const f = s.independent_variable;
  const reaction = reactionOf(f);
  const c = s.controlled_variables;
  const staging = s.phase === 'staging';
  const txt = FACTOR_TEXT[f];
  return (
    <>
      <Section title="Variabel bebas" accent="#7c3aed">
        <div className="grid grid-cols-2 gap-1.5">
          {FACTORS.map((x) => (
            <Chip key={x.id} active={f === x.id} color="#6d28d9" disabled={!staging && s.phase !== 'done' && f !== x.id} onClick={() => setFactor(x.id)}>
              {x.short}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">{txt.why}</p>
        <p className="mt-1.5 rounded-xl bg-violet-50 px-2.5 py-1.5 text-xs leading-relaxed text-violet-900">
          <b>Tingkat partikel:</b> {txt.micro}
        </p>
      </Section>

      <Section title="Variabel kontrol (terkunci, A = B)" accent="#0f766e">
        <div className="space-y-1.5">
          {reaction === 'caco3_hcl' ? (
            <>
              {f !== 'luas_permukaan' ? (
                <LockRow label="Bentuk marmer (0,25 g)" value={FORMS.find((x) => x.id === c.form)!.label}>
                  {staging &&
                    FORMS.map((x) => (
                      <Chip key={x.id} active={c.form === x.id} color="#0f766e" onClick={() => setControl({ form: x.id as Form })}>
                        {x.label}
                      </Chip>
                    ))}
                </LockRow>
              ) : (
                <LockRow label="Massa marmer" value="0,25 g" />
              )}
              {f !== 'konsentrasi' ? (
                <LockRow label="HCl (50 mL)" value={`${fmt(c.hcl_concentration_m, 1)} M`}>
                  {staging &&
                    HCL_LEVELS.map((m) => (
                      <Chip key={m} active={c.hcl_concentration_m === m} color="#0f766e" onClick={() => setControl({ hcl_concentration_m: m })}>
                        {fmt(m, 1)} M
                      </Chip>
                    ))}
                </LockRow>
              ) : (
                <LockRow label="Volume HCl" value="50 mL" />
              )}
              {f !== 'suhu' && (
                <LockRow label="Suhu larutan" value={`${c.temperature_c} °C`}>
                  {staging && <input type="range" min={20} max={70} step={5} value={c.temperature_c} onChange={(e) => setControl({ temperature_c: Number(e.target.value) })} className="h-1.5 w-full cursor-pointer" style={{ accentColor: '#0f766e' }} />}
                </LockRow>
              )}
              <LockRow label="Katalis" value="tanpa" />
            </>
          ) : (
            <>
              <LockRow label="H₂O₂ 3% (diencerkan jadi 50 mL)" value="6 mL" />
              <LockRow label="Suhu larutan" value={`${c.temperature_c} °C`} />
            </>
          )}
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-500">Bahan kontrol yang diseret ke satu wadah otomatis diisikan sama ke Wadah A dan B.</p>
      </Section>

      {(['a', 'b'] as const).map((id) => (
        <BeakerSection key={id} id={id} s={s} />
      ))}

      <SelectionSection s={s} />
      <DataSection s={s} />
    </>
  );
};

const BeakerSection: React.FC<{ id: BeakerId; s: LajuState }> = ({ id, s }) => {
  const f = s.independent_variable;
  const b = s[beakerKey(id)];
  const setup = setupOf(s, id);
  const reaction = reactionOf(f);
  const r = beakerResult(reaction, setup);
  const staging = s.phase === 'staging';
  const ready = isReady(s, id);
  const live = s.phase === 'running' || s.phase === 'done';
  return (
    <Section
      title={`Wadah ${id.toUpperCase()}`}
      accent={BEAKER_COLOR[id]}
      right={<StatusBadge tone={live ? 'info' : ready ? 'good' : 'warn'}>{live ? `${fmt(volumeOf(s, id), 1)} mL` : ready ? 'siap' : 'belum siap'}</StatusBadge>}
    >
      <div className="mb-1.5 text-xs font-semibold text-slate-700">
        Variabel bebas: <span className="text-violet-700">{independentValue(f, setup)}</span>
      </div>
      {staging && (
        <div className="flex flex-wrap gap-1">
          {f === 'konsentrasi' &&
            HCL_LEVELS.map((m) => (
              <Chip key={m} active={b.hcl_concentration_m === m} color={BEAKER_COLOR[id]} onClick={() => placeItem(m === 0.5 ? 'hcl_0.5' : m === 1 ? 'hcl_1' : 'hcl_2', id)}>
                HCl {fmt(m, 1)} M
              </Chip>
            ))}
          {f === 'luas_permukaan' &&
            FORMS.map((x) => (
              <Chip key={x.id} active={b.form === x.id} color={BEAKER_COLOR[id]} onClick={() => placeItem(x.id === 'bongkahan' ? 'marmer_bongkahan' : x.id === 'kepingan' ? 'marmer_kepingan' : 'marmer_serbuk', id)}>
                {x.label}
              </Chip>
            ))}
          {f === 'katalis' &&
            CATALYSTS.map((x) => (
              <Chip key={x.id} active={b.catalyst === x.id} color={BEAKER_COLOR[id]} onClick={() => (x.id === 'tanpa' ? removeCatalyst(id) : placeItem(x.id === 'MnO2' ? 'mno2' : 'ki', id))}>
                {x.label}
              </Chip>
            ))}
          {f === 'suhu' && (
            <div className="flex w-full items-center gap-2">
              <input type="range" min={20} max={70} step={1} value={b.temperature_c} onChange={(e) => setTemperature(id, Number(e.target.value))} className="h-1.5 flex-1 cursor-pointer" style={{ accentColor: BEAKER_COLOR[id] }} />
              <span className="w-12 text-right text-sm font-bold tabular-nums text-slate-800">{b.temperature_c} °C</span>
            </div>
          )}
        </div>
      )}
      <dl className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-600">
        <dt>Konstanta laju k</dt>
        <dd className="text-right font-bold tabular-nums text-slate-800">{fmt(r.k, reaction === 'h2o2' && r.k < 0.001 ? 5 : 3)} s⁻¹</dd>
        <dt>Energi aktivasi Ea</dt>
        <dd className="text-right font-bold tabular-nums text-slate-800">{fmt(activationKJ(reaction, setup), 1)} kJ/mol</dd>
        <dt>Gas maksimum</dt>
        <dd className="text-right font-bold tabular-nums text-slate-800">{fmt(r.pmax, 1)} mL</dd>
        {live && (
          <>
            <dt>Δt ke {TARGET_ML} mL</dt>
            <dd className="text-right font-bold tabular-nums text-slate-800">{r.t50 <= s.t ? `${fmt(r.t50, 1)} s` : 'belum'}</dd>
          </>
        )}
      </dl>
    </Section>
  );
};

const PARTS: Record<string, { title: string; text: string }> = {
  beaker: {
    title: 'Labu erlenmeyer',
    text: 'Berisi larutan 50 mL. Padatan (marmer atau katalis) menunggu di vial kecil yang digantung, jadi reaksi belum terjadi. Tombol “Mulai Reaksi Bersamaan” memiringkan kedua vial serentak.',
  },
  syringe: {
    title: 'Spuit gas (gas syringe)',
    text: 'Gas hasil reaksi mengalir lewat selang dan mendorong pengisap ke kanan. Volume dibaca pada tepi kepala pengisap (skala 0–80 mL). Kecepatan pengisap bergerak = laju reaksi.',
  },
  hotplate: {
    title: 'Penangas (pengatur suhu)',
    text: 'Mengatur suhu larutan sebelum reaksi dimulai. Gunakan tombol − / + di samping penangas atau penggeser di inspektor. Jika suhu bukan variabel bebas, suhu A dan B dikunci sama.',
  },
  stopwatch: {
    title: 'Stopwatch virtual',
    text: 'Satu stopwatch untuk kedua wadah supaya waktunya adil. Stopwatch mulai tepat saat kedua padatan jatuh ke larutan.',
  },
};

const SelectionSection: React.FC<{ s: LajuState }> = ({ s }) => {
  const sel = s.selected;
  if (!sel) return null;
  if (sel.kind === 'shelf') {
    const it = SHELF_ITEMS.find((x) => x.id === sel.item)!;
    const info = shelfInfo(s, sel.item as ShelfItemId);
    return (
      <Section title="Bahan dipilih" accent="#7c3aed">
        <div className="text-sm font-bold text-slate-900">{it.name}</div>
        <div className="mb-2 text-xs text-slate-500">{it.sub}</div>
        <p className="mb-2 text-xs text-slate-600">
          {info.role === 'bebas' ? 'Variabel bebas: masukkan ke satu wadah saja.' : info.role === 'kontrol' ? 'Variabel kontrol: akan diisikan sama ke Wadah A dan B.' : 'Terkunci: bahan ini bukan nilai kontrol yang dipakai.'}
        </p>
        {info.role !== 'terkunci' && s.phase === 'staging' && (
          <div className="flex gap-1.5">
            {(['a', 'b'] as const).map((id) => (
              <Chip key={id} color={BEAKER_COLOR[id]} active onClick={() => placeItem(sel.item, id)}>
                Masukkan ke {id.toUpperCase()}
              </Chip>
            ))}
          </div>
        )}
      </Section>
    );
  }
  const p = PARTS[sel.kind];
  return (
    <Section title={p.title} accent="#334155" right={<button type="button" className="text-[11px] font-semibold text-slate-400 hover:text-slate-700" onClick={() => setLaju({ selected: null })}>tutup</button>}>
      <p className="text-xs leading-relaxed text-slate-600">{p.text}</p>
    </Section>
  );
};

const DataSection: React.FC<{ s: LajuState }> = ({ s }) => {
  const rows = s.results;
  const exportCsv = () =>
    downloadCsv(
      'reaksilab-laju-reaksi.csv',
      ['Uji', 'Variabel bebas', 'Nilai A', 'Nilai B', 'Variabel kontrol', 'Δt50 A (s)', 'Δt50 B (s)', 'Laju rata-rata A (mL/s)', 'Laju rata-rata B (mL/s)', 'k A (1/s)', 'k B (1/s)'],
      rows.map((r) => [
        r.no,
        FACTORS.find((x) => x.id === r.factor)!.label,
        r.a,
        r.b,
        r.control,
        r.t50a === null ? 'belum tercapai' : Math.round(r.t50a * 10) / 10,
        r.t50b === null ? 'belum tercapai' : Math.round(r.t50b * 10) / 10,
        Math.round(r.ratea * 100) / 100,
        Math.round(r.rateb * 100) / 100,
        Math.round(r.ka * 10000) / 10000,
        Math.round(r.kb * 10000) / 10000,
      ]),
    );
  return (
    <Section title="Pencatat data" accent="#2563eb" right={<span className="text-[11px] font-semibold text-slate-400">{rows.length} uji</span>}>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-500">Setiap uji adil tercatat otomatis setelah reaksi selesai (atau dihentikan).</p>
      ) : (
        <div className="lab-scroll max-h-56 overflow-auto rounded-xl border border-slate-200 bg-white/80">
          <table className="w-full text-left text-[11px]">
            <thead className="sticky top-0 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-1.5 py-1">#</th>
                <th className="px-1.5 py-1">A vs B</th>
                <th className="px-1.5 py-1 text-right">Δt50 (s)</th>
                <th className="px-1.5 py-1 text-right">laju (mL/s)</th>
              </tr>
            </thead>
            <tbody>
              {rows
                .slice()
                .reverse()
                .map((r) => (
                  <tr key={r.no} className="border-t border-slate-100 align-top" title={`Kontrol: ${r.control}`}>
                    <td className="px-1.5 py-1 tabular-nums text-slate-400">{r.no}</td>
                    <td className="px-1.5 py-1 text-slate-800">
                      <span className="font-bold text-blue-700">{r.a}</span>
                      <br />
                      <span className="font-bold text-orange-700">{r.b}</span>
                    </td>
                    <td className="px-1.5 py-1 text-right tabular-nums">
                      {r.t50a === null ? '—' : fmt(r.t50a, 1)}
                      <br />
                      {r.t50b === null ? '—' : fmt(r.t50b, 1)}
                    </td>
                    <td className="px-1.5 py-1 text-right tabular-nums">
                      {fmt(r.ratea, 2)}
                      <br />
                      {fmt(r.rateb, 2)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Chip onClick={exportCsv} disabled={!rows.length}>
          <Download className="h-3.5 w-3.5" /> CSV
        </Chip>
        <Chip onClick={() => downloadStagePng('reaksilab-laju-reaksi.png')}>
          <ImageDown className="h-3.5 w-3.5" /> PNG grafik
        </Chip>
        <Chip onClick={() => setUi({ dataOpen: true })}>
          <Table2 className="h-3.5 w-3.5" /> Tabel laporan
        </Chip>
        <Chip onClick={clearResults} disabled={!rows.length}>
          <Trash2 className="h-3.5 w-3.5" />
        </Chip>
      </div>
    </Section>
  );
};

export const LajuDock: React.FC = () => {
  const s = useLaju((st) => st);
  const ready = bothReady(s);
  return (
    <>
      {s.phase === 'staging' && (
        <>
          <DockButton onClick={autoPrepare} title="Isi Wadah A dan B dengan contoh perbandingan">
            <Wand2 className="h-4 w-4" /> Siapkan contoh
          </DockButton>
          <DockButton onClick={emptyBeakers} title="Kosongkan kedua wadah">
            <Eraser className="h-4 w-4" /> Kosongkan
          </DockButton>
          <DockButton primary disabled={!ready} onClick={startReaction} title={ready ? 'Jatuhkan kedua padatan serentak dan mulai stopwatch' : 'Lengkapi bahan Wadah A dan B dulu'}>
            <Play className="h-4 w-4" /> Mulai Reaksi Bersamaan
          </DockButton>
        </>
      )}
      {(s.phase === 'running' || s.phase === 'dropping') && (
        <DockButton primary onClick={stopReaction}>
          <Square className="h-4 w-4" /> Hentikan & catat
        </DockButton>
      )}
      {s.phase === 'done' && (
        <DockButton primary onClick={repeatTest} title="Siapkan wadah baru dengan bahan yang sama">
          <RotateCcw className="h-4 w-4" /> Ulangi uji
        </DockButton>
      )}
      <span className="mx-1 flex items-center gap-1 text-[11px] font-semibold text-slate-500">
        <Gauge className="h-4 w-4" />
      </span>
      {[1, 2, 5].map((v) => (
        <DockButton key={v} active={s.speed === v} onClick={() => setLaju({ speed: v })} title={`Kecepatan simulasi ${v}×`}>
          {v}×
        </DockButton>
      ))}
      <span className="mx-1 h-5 w-px bg-slate-200" />
      <DockButton onClick={() => setUi({ dataOpen: true })} title="Tabel Laporan Praktikum">
        <Table2 className="h-4 w-4" /> Catat & Ekspor Data
      </DockButton>
    </>
  );
};
