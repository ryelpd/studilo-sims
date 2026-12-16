import React from 'react';
import { Activity, Check, Download, ImageDown, Map as MapIcon, Plus, Stethoscope, Trash2, Undo2, Shapes, X } from 'lucide-react';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { setEffect, setUi, useUi } from '../../../store/uiStore';
import { addToTable, dropInBin, getMacam, removeFromTable, selectExample, selectSubstance, setMacam, setTableNote, unsort, useMacam, type MacamMode } from '../../../store/macamStore';
import { downloadCsv, downloadStagePng } from '../../../store/exportData';
import { ACTIVITY, CATEGORY_ORDER, EXAMPLE_BY_ID, TABLE_HEADER, categoryReason, examplesOf, sortProgress, tableCsvRow } from '../../../science/macam';
import { CATEGORY, EFFECT, SUBSTANCES, SUBSTANCE_BY_ID, hasEffect, type NervousEffect, type Substance } from '../../../science/substances';
import { getSheet } from '../../canvas/art';

/* ============================================================================
 * Modul 2 HUD: Nav (sub-modes), Panel (inspector), Dock (effect toggle +
 * exports).
 * ========================================================================== */

const MODES: Array<{ id: MacamMode; label: string; icon: React.ReactNode }> = [
  { id: 'peta', label: 'Peta Klasifikasi', icon: <MapIcon className="h-3.5 w-3.5" /> },
  { id: 'sortir', label: 'Sortir Contoh', icon: <Shapes className="h-3.5 w-3.5" /> },
  { id: 'saraf', label: 'Efek pada Saraf', icon: <Activity className="h-3.5 w-3.5" /> },
];

const EFFECTS: NervousEffect[] = ['stimulan', 'depresan', 'halusinogen'];

export const MacamNav: React.FC = () => {
  const mode = useMacam((s) => s.mode);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {MODES.map((m) => (
        <Chip key={m.id} active={mode === m.id} color="#0f172a" onClick={() => setMacam({ mode: m.id })}>
          {m.icon}
          {m.label}
        </Chip>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ dock --- */

const exportTable = () => downloadCsv('neurosafe-tabel-perbandingan-zat.csv', TABLE_HEADER, getMacam().table.map(tableCsvRow));

export const MacamDock: React.FC = () => {
  const effect = useUi((s) => s.effect);
  const mode = useMacam((s) => s.mode);
  const nTable = useMacam((s) => s.table.length);
  const nSorted = useMacam((s) => Object.keys(s.sorted).length);
  return (
    <>
      <span className="px-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">Efek saraf</span>
      <DockButton active={effect === null} onClick={() => setUi({ effect: null })} title="Tanpa filter (aktivitas normal)">
        Normal
      </DockButton>
      {EFFECTS.map((e) => (
        <DockButton key={e} active={effect === e} onClick={() => setEffect(e)} title={EFFECT[e].desc}>
          <span className="h-2 w-2 rounded-full" style={{ background: EFFECT[e].color }} />
          {EFFECT[e].label}
        </DockButton>
      ))}
      <span className="mx-1 h-5 w-px bg-slate-200" />
      {mode === 'sortir' && (
        <DockButton disabled={!nSorted} onClick={() => setMacam({ sorted: {}, feedback: null })} title="Kembalikan semua benda ke rak">
          <Undo2 className="h-3.5 w-3.5" /> Kosongkan kotak
        </DockButton>
      )}
      <DockButton disabled={!nTable} onClick={exportTable} title="Unduh tabel perbandingan jenis zat (CSV)">
        <Download className="h-3.5 w-3.5" /> CSV
      </DockButton>
      <DockButton onClick={() => downloadStagePng(`neurosafe-macam-${mode}.png`)} title="Simpan gambar kanvas (PNG)">
        <ImageDown className="h-3.5 w-3.5" /> PNG
      </DockButton>
    </>
  );
};

/* ----------------------------------------------------------------- panel --- */

export const MacamPanel: React.FC = () => {
  const mode = useMacam((s) => s.mode);
  const sel = useMacam((s) => s.selected);
  const sub = sel ? (sel.kind === 'substance' ? SUBSTANCE_BY_ID[sel.id] : SUBSTANCE_BY_ID[EXAMPLE_BY_ID[sel.id]?.substance]) : null;
  const example = sel?.kind === 'example' ? EXAMPLE_BY_ID[sel.id] : null;
  return (
    <>
      {mode === 'peta' && <PetaIntro />}
      {mode === 'sortir' && <SortirInfo exampleId={example?.id ?? null} />}
      {mode === 'saraf' && <SarafInfo />}
      {sub ? <SubstanceDetail s={sub} exampleId={example?.id ?? null} /> : <EmptyDetail mode={mode} />}
      <TableSection />
    </>
  );
};

const PetaIntro: React.FC = () => {
  const effect = useUi((s) => s.effect);
  return (
    <Section title="Peta Klasifikasi">
      <p className="text-xs leading-relaxed text-slate-600">
        Zat adiktif dikelompokkan menjadi <b>3 kelompok utama</b>. Klik kartu zat atau gambar contohnya untuk melihat golongan, cara kerja, dampak, dan status hukumnya.
      </p>
      <div className="mt-2 space-y-1">
        {CATEGORY_ORDER.map((c) => (
          <div key={c} className="flex items-center gap-2 text-xs">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CATEGORY[c].color }} />
            <b className="text-slate-800">{CATEGORY[c].label}</b>
            <span className="text-slate-500">{SUBSTANCES.filter((s) => s.category === c).length} zat</span>
          </div>
        ))}
      </div>
      {effect && (
        <p className="mt-2 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold" style={{ background: `${EFFECT[effect].color}14`, color: EFFECT[effect].color }}>
          Filter {EFFECT[effect].label}: {SUBSTANCES.filter((s) => hasEffect(s, effect)).length} zat disorot, sisanya diredupkan.
        </p>
      )}
    </Section>
  );
};

const TONE = {
  tepat: { cls: 'border-green-200 bg-green-50 text-green-800', badge: 'good' as const, label: 'Masuk kotak' },
  catatan: { cls: 'border-amber-200 bg-amber-50 text-amber-900', badge: 'warn' as const, label: 'Ada catatan' },
  belum: { cls: 'border-sky-200 bg-sky-50 text-sky-900', badge: 'info' as const, label: 'Coba kotak lain' },
};

const SortirInfo: React.FC<{ exampleId: string | null }> = ({ exampleId }) => {
  const sorted = useMacam((s) => s.sorted);
  const fb = useMacam((s) => s.feedback);
  const p = sortProgress(sorted);
  const placed = exampleId ? sorted[exampleId] : undefined;
  return (
    <Section title="Sortir Contoh" right={<span className="text-[11px] font-bold tabular-nums text-slate-500">{p.done}/{p.total} benda</span>}>
      <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-slate-800 transition-all" style={{ width: `${(100 * p.done) / p.total}%` }} />
      </div>
      {fb ? (
        <div className={`rounded-xl border p-2.5 text-xs leading-relaxed ${TONE[fb.tone].cls}`}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <StatusBadge tone={TONE[fb.tone].badge}>{TONE[fb.tone].label}</StatusBadge>
            <span className="text-[10px] font-semibold opacity-70">kotak: {CATEGORY[fb.bin].short}</span>
          </div>
          <p className="font-bold">{fb.title}</p>
          {fb.note && <p className="mt-1">{fb.note}</p>}
          <p className="mt-1 opacity-90">{fb.why}</p>
          {fb.accepted && <p className="mt-1 text-[11px] font-semibold opacity-80">Zat ini otomatis ditambahkan ke tabel perbandinganmu.</p>}
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-slate-600">
          Seret benda dari rak ke salah satu dari 3 kotak. Setiap kotak menyala dan inspektor menjelaskan <b>mengapa</b> benda itu termasuk kelompoknya. Tidak ada skor — jelajahi sesukamu.
        </p>
      )}
      {exampleId && (
        <div className="mt-2">
          {placed ? (
            <button type="button" onClick={() => unsort(exampleId)} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200">
              <Undo2 className="h-3.5 w-3.5" /> Kembalikan ke rak
            </button>
          ) : (
            <>
              <p className="mb-1 text-[11px] font-semibold text-slate-500">Masukkan {EXAMPLE_BY_ID[exampleId].label.toLowerCase()} ke kotak:</p>
              <div className="flex flex-wrap gap-1">
                {CATEGORY_ORDER.map((c) => (
                  <Chip key={c} color={CATEGORY[c].color} onClick={() => dropInBin(exampleId, c)}>
                    <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY[c].color }} />
                    {CATEGORY[c].short}
                  </Chip>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </Section>
  );
};

const SarafInfo: React.FC = () => {
  const effect = useUi((s) => s.effect);
  const act = ACTIVITY[effect ?? 'normal'];
  return (
    <Section title="Efek pada Sistem Saraf" accent={effect ? EFFECT[effect].color : '#16a34a'}>
      <div className="mb-2 flex flex-wrap gap-1">
        <Chip active={effect === null} color="#16a34a" onClick={() => setUi({ effect: null })}>
          Normal
        </Chip>
        {EFFECTS.map((e) => (
          <Chip key={e} active={effect === e} color={EFFECT[e].color} onClick={() => setEffect(e)}>
            {EFFECT[e].label}
          </Chip>
        ))}
      </div>
      {effect ? (
        <>
          <p className="text-xs leading-relaxed text-slate-700">
            <b style={{ color: EFFECT[effect].color }}>
              {EFFECT[effect].label} ({EFFECT[effect].alias})
            </b>{' '}
            — {EFFECT[effect].desc}
          </p>
          <p className="mt-1.5 text-[11px] text-slate-500">
            Jarum: <b>{act.label}</b> · grafik: {act.desc}
          </p>
          <div className="mt-2 flex flex-wrap gap-1">
            {SUBSTANCES.filter((s) => hasEffect(s, effect)).map((s) => (
              <button key={s.id} type="button" onClick={() => selectSubstance(s.id)} className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200">
                {s.name.split(' (')[0]}
                {s.effect !== effect && <span className="ml-1 text-[10px] text-slate-400">(dosis tinggi)</span>}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="text-xs leading-relaxed text-slate-600">Tanpa zat, aktivitas saraf pusat teratur. Pilih sebuah efek untuk melihat jarum, grafik, dan zat-zat yang bekerja seperti itu.</p>
      )}
    </Section>
  );
};

const EmptyDetail: React.FC<{ mode: MacamMode }> = ({ mode }) => (
  <Section title="Detail Zat">
    <p className="text-xs text-slate-500">{mode === 'sortir' ? 'Klik sebuah benda di rak atau di kotak untuk melihat detailnya.' : 'Klik sebuah kartu zat di kanvas untuk melihat detailnya.'}</p>
  </Section>
);

const sprite = (id: string) => {
  const ex = EXAMPLE_BY_ID[id];
  const it = ex && getSheet(ex.set)?.items[id];
  return it ? `${import.meta.env.BASE_URL}assets/layers/${ex.set}/${it.file}` : null;
};

const Row: React.FC<{ k: string; children: React.ReactNode }> = ({ k, children }) => (
  <div>
    <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k}</dt>
    <dd className="text-xs leading-relaxed text-slate-700">{children}</dd>
  </div>
);

const SubstanceDetail: React.FC<{ s: Substance; exampleId: string | null }> = ({ s, exampleId }) => {
  const inTable = useMacam((st) => st.table.some((r) => r.id === s.id));
  const c = CATEGORY[s.category];
  const ex = examplesOf(s.id);
  return (
    <Section title="Detail Zat" accent={c.color}>
      <h4 className="text-base font-bold leading-tight text-slate-900">{s.name}</h4>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: c.color }}>
          {c.label}
        </span>
        {[s.effect, ...(s.also ?? [])].map((e, i) => (
          <span key={e} className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: `${EFFECT[e].color}14`, color: EFFECT[e].color }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: EFFECT[e].color }} />
            {EFFECT[e].label}
            {i > 0 && <span className="font-medium opacity-70">(dosis tinggi)</span>}
          </span>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ex.map((e) => {
          const src = sprite(e.id);
          return (
            <button
              key={e.id}
              type="button"
              title={e.label}
              onClick={() => selectExample(e.id)}
              className={`flex h-14 w-14 items-center justify-center rounded-xl border bg-white p-1 ${exampleId === e.id ? 'border-slate-900 ring-2 ring-slate-200' : 'border-slate-200 hover:border-slate-400'}`}
            >
              {src && <img src={src} alt={e.label} className="max-h-full max-w-full object-contain" draggable={false} />}
            </button>
          );
        })}
      </div>
      {exampleId && <p className="mt-1 text-[11px] font-semibold text-slate-500">Dipilih: {EXAMPLE_BY_ID[exampleId].label}</p>}
      <dl className="mt-2 space-y-2">
        <Row k="Definisi kelompok">{c.desc}</Row>
        <Row k="Mengapa di kelompok ini">{categoryReason(s)}</Row>
        <Row k="Golongan">{s.golongan ?? 'Tidak termasuk golongan narkotika/psikotropika'}</Row>
        <Row k="Contoh / sumber">{s.sources.join('; ')}</Row>
        <Row k="Asal">{s.origin}</Row>
        <Row k="Cara kerja di otak">{s.mechanism}</Row>
        <Row k="Efek pada saraf pusat">{EFFECT[s.effect].desc}</Row>
        <Row k="Ringkasan dampak">
          <ul className="mt-0.5 space-y-0.5">
            <li>
              <b className="text-slate-800">Fisik:</b> {s.impacts.physiological.join('; ')}
            </li>
            <li>
              <b className="text-slate-800">Psikologis:</b> {s.impacts.psychological.join('; ')}
            </li>
            <li>
              <b className="text-slate-800">Sosial:</b> {s.impacts.social.join('; ')}
            </li>
          </ul>
        </Row>
        <Row k="Status hukum">{s.legal}</Row>
      </dl>
      {s.medical && (
        <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 text-xs leading-relaxed text-emerald-900">
          <p className="mb-0.5 flex items-center gap-1.5 font-bold">
            <Stethoscope className="h-3.5 w-3.5" /> Pemanfaatan terbatas di bawah pengawasan ketat dokter
          </p>
          {s.medical}
        </div>
      )}
      <button
        type="button"
        disabled={inTable}
        onClick={() => addToTable(s.id)}
        className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-500"
      >
        {inTable ? (
          <>
            <Check className="h-3.5 w-3.5" /> Sudah ada di tabel perbandingan
          </>
        ) : (
          <>
            <Plus className="h-3.5 w-3.5" /> Tambahkan ke tabel perbandingan
          </>
        )}
      </button>
    </Section>
  );
};

const TableSection: React.FC = () => {
  const table = useMacam((s) => s.table);
  return (
    <Section
      title="Tabel Perbandingan Jenis Zat"
      right={
        <button type="button" disabled={!table.length} onClick={exportTable} title="Ekspor CSV" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30">
          <Download className="h-3.5 w-3.5" />
        </button>
      }
    >
      {table.length === 0 ? (
        <p className="text-xs text-slate-500">Belum ada baris. Tambahkan zat dari detail, atau pilah benda di mode Sortir Contoh. Tabel tersimpan otomatis di perangkat ini.</p>
      ) : (
        <div className="space-y-1.5">
          {table.map((r) => {
            const s = SUBSTANCE_BY_ID[r.id];
            if (!s) return null;
            return (
              <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-2">
                <div className="flex items-start gap-2">
                  <button type="button" onClick={() => selectSubstance(s.id)} className="min-w-0 flex-1 text-left">
                    <p className="truncate text-xs font-bold text-slate-900">{s.name}</p>
                    <p className="text-[11px] text-slate-500">
                      <span style={{ color: CATEGORY[s.category].color }} className="font-semibold">
                        {CATEGORY[s.category].short}
                      </span>
                      {s.golongan ? ` · ${s.golongan.split('·')[0].trim()}` : ''} ·{' '}
                      <span style={{ color: EFFECT[s.effect].color }} className="font-semibold">
                        {EFFECT[s.effect].label}
                      </span>
                    </p>
                  </button>
                  <button type="button" title="Hapus baris" onClick={() => removeFromTable(r.id)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={r.note}
                  onChange={(e) => setTableNote(r.id, e.target.value)}
                  placeholder="Catatanmu (mis. contoh yang pernah kamu lihat)"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 outline-none focus:border-sky-400 focus:bg-white"
                />
              </div>
            );
          })}
          <div className="flex gap-1.5 pt-1">
            <button type="button" onClick={exportTable} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white">
              <Download className="h-3.5 w-3.5" /> Ekspor CSV
            </button>
            <button type="button" onClick={() => setMacam({ table: [] })} title="Kosongkan tabel" className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-200">
              <Trash2 className="h-3.5 w-3.5" /> Kosongkan
            </button>
          </div>
        </div>
      )}
    </Section>
  );
};
