import React, { useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, Shuffle, TriangleAlert } from 'lucide-react';
import {
  RELATION_KINDS,
  RELATION_LABEL,
  Receipt,
  Relation,
  RelationKind,
  TekaMode,
  relationEq,
} from '../../../math/scenarios';
import {
  absurdScenario,
  defaultScenario,
  randomizeScenario,
  setScenarioParams,
  setTekaMode,
  useModel,
} from '../../../store/modelStore';
import { StoryInput } from './fields';
import type { MasalahDerived } from '../../../store/modelStore';

const Row: React.FC<{ label: React.ReactNode; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-center justify-between gap-2 py-0.5 text-[12px] text-slate-600">
    <span className="min-w-0">{label}</span>
    <span className="flex shrink-0 items-center gap-1">{children}</span>
  </div>
);

const KoperasiEditor: React.FC = () => {
  const p = useModel((s) => s.params.koperasi);
  const set = (k: 's1' | 's2', patch: Partial<Receipt>) => setScenarioParams('koperasi', { ...p, [k]: { ...p[k], ...patch } });
  return (
    <div className="space-y-1.5">
      {(['s1', 's2'] as const).map((k, i) => (
        <div key={k} className="rounded-xl bg-slate-50 px-2 py-1.5">
          <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Struk {i + 1}</div>
          <div className="flex flex-wrap items-center gap-1 text-[12px] text-slate-600">
            <StoryInput width="w-9" value={p[k].buku} onChange={(v) => set(k, { buku: v })} ariaLabel={`Banyak buku struk ${i + 1}`} /> buku +
            <StoryInput width="w-9" value={p[k].pensil} onChange={(v) => set(k, { pensil: v })} ariaLabel={`Banyak pensil struk ${i + 1}`} /> pensil =
            <StoryInput width="w-16" prefix="Rp" value={p[k].total} onChange={(v) => set(k, { total: v })} ariaLabel={`Total struk ${i + 1}`} />
          </div>
        </div>
      ))}
    </div>
  );
};

const ParkirEditor: React.FC = () => {
  const p = useModel((s) => s.params.parkir);
  return (
    <div>
      <Row label="Total kendaraan">
        <StoryInput value={p.kendaraan} onChange={(v) => setScenarioParams('parkir', { ...p, kendaraan: v })} ariaLabel="Total kendaraan" />
      </Row>
      <Row label="Total roda (mobil 4, motor 2)">
        <StoryInput value={p.roda} onChange={(v) => setScenarioParams('parkir', { ...p, roda: v })} ariaLabel="Total roda" />
      </Row>
    </div>
  );
};

const TiketEditor: React.FC = () => {
  const p = useModel((s) => s.params.tiket);
  return (
    <div>
      <Row label="Harga tiket dewasa">
        <StoryInput prefix="Rp" width="w-16" value={p.hargaDewasa} onChange={(v) => setScenarioParams('tiket', { ...p, hargaDewasa: v })} ariaLabel="Harga tiket dewasa" />
      </Row>
      <Row label="Harga tiket anak">
        <StoryInput prefix="Rp" width="w-16" value={p.hargaAnak} onChange={(v) => setScenarioParams('tiket', { ...p, hargaAnak: v })} ariaLabel="Harga tiket anak" />
      </Row>
      <Row label="Total pengunjung">
        <StoryInput value={p.pengunjung} onChange={(v) => setScenarioParams('tiket', { ...p, pengunjung: v })} ariaLabel="Total pengunjung" />
      </Row>
      <Row label="Total pendapatan">
        <StoryInput prefix="Rp" width="w-20" value={p.pendapatan} onChange={(v) => setScenarioParams('tiket', { ...p, pendapatan: v })} ariaLabel="Total pendapatan" />
      </Row>
    </div>
  );
};

const FIELD_LABELS: Record<RelationKind, Array<{ key: 'k' | 'n' | 's'; label: string }>> = {
  jumlah: [{ key: 's', label: 'jumlah' }],
  selisih: [{ key: 's', label: 'selisih' }],
  kelipatan: [
    { key: 'k', label: 'kali' },
    { key: 's', label: 'tambah' },
  ],
  lalu: [
    { key: 'n', label: 'tahun lalu' },
    { key: 'k', label: 'kali' },
  ],
  akan: [
    { key: 'n', label: 'tahun lagi' },
    { key: 'k', label: 'kali' },
  ],
  kombinasi: [
    { key: 'k', label: '× A' },
    { key: 'n', label: '× B' },
    { key: 's', label: 'hasil' },
  ],
};

const RelationEditor: React.FC<{ r: Relation; mode: TekaMode; i: 1 | 2; onChange: (r: Relation) => void }> = ({ r, mode, i, onChange }) => (
  <div className="rounded-xl bg-slate-50 px-2 py-1.5">
    <div className="mb-1 flex items-center justify-between gap-2">
      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Petunjuk {i}</span>
      <select
        aria-label={`Jenis hubungan ${i}`}
        value={r.kind}
        onChange={(e) => {
          const kind = e.target.value as RelationKind;
          const base: Relation = { kind, k: Math.max(2, r.k), n: Math.max(1, r.n), s: r.s };
          onChange(base);
        }}
        className="rounded-lg border border-slate-200 bg-white px-1.5 py-0.5 text-[12px] font-semibold text-slate-700"
      >
        {RELATION_KINDS[mode].map((k) => (
          <option key={k} value={k}>
            {RELATION_LABEL[k]}
          </option>
        ))}
      </select>
    </div>
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate-600">
      {FIELD_LABELS[r.kind].map((f) => (
        <label key={f.key} className="flex items-center gap-1">
          {f.label}
          <StoryInput width="w-11" value={r[f.key]} onChange={(v) => onChange({ ...r, [f.key]: v })} ariaLabel={`${f.label} petunjuk ${i}`} />
        </label>
      ))}
    </div>
  </div>
);

const TekaEditor: React.FC = () => {
  const p = useModel((s) => s.params.teka);
  // relations whose kind is not offered in this mode would be confusing: keep them valid
  const fix = (r: Relation): Relation => (RELATION_KINDS[p.mode].includes(r.kind) ? r : { ...r, kind: 'jumlah' });
  return (
    <div className="space-y-1.5">
      <div className="flex gap-1">
        {(['umur', 'bilangan'] as TekaMode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setTekaMode(m)}
            className={`flex-1 rounded-lg px-2 py-1 text-[12px] font-semibold ${p.mode === m ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            {m === 'umur' ? 'Umur (Ayah & Budi)' : 'Dua Bilangan (A & B)'}
          </button>
        ))}
      </div>
      <RelationEditor r={fix(p.r1)} mode={p.mode} i={1} onChange={(r1) => setScenarioParams('teka', { ...p, r1 })} />
      <RelationEditor r={fix(p.r2)} mode={p.mode} i={2} onChange={(r2) => setScenarioParams('teka', { ...p, r2 })} />
      {(() => {
        const [a1, b1] = relationEq(p.r1), [a2, b2] = relationEq(p.r2);
        return a1 * b2 - a2 * b1 === 0 ? (
          <p className="text-[11px] text-amber-700">Kedua petunjuk memberi garis sejajar/berimpit: tidak ada jawaban tunggal.</p>
        ) : null;
      })()}
    </div>
  );
};

/** Story card at the top of the inspector: prompt + editable numbers. */
export const StoryHeader: React.FC<{ d: MasalahDerived }> = ({ d }) => {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cerita · {d.model.title}</h3>
      </div>
      <p className="text-[13px] leading-relaxed text-slate-800">{d.model.prompt}</p>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="mt-2 flex w-full items-center gap-1 rounded-lg px-1 py-1 text-left text-[12px] font-semibold text-sky-700 hover:bg-sky-50"
      >
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        Ubah angka cerita
      </button>
      {open && (
        <div className="mt-1 space-y-2">
          {d.id === 'koperasi' && <KoperasiEditor />}
          {d.id === 'parkir' && <ParkirEditor />}
          {d.id === 'tiket' && <TiketEditor />}
          {d.id === 'teka' && <TekaEditor />}
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={randomizeScenario} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-800">
              <Shuffle className="h-3 w-3" /> Acak
            </button>
            <button type="button" onClick={absurdScenario} className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-200">
              <TriangleAlert className="h-3 w-3" /> Kasus janggal
            </button>
            <button type="button" onClick={defaultScenario} className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200">
              <RotateCcw className="h-3 w-3" /> Contoh awal
            </button>
          </div>
          <p className="text-[11px] leading-snug text-slate-500">Angka boleh diganti bebas. Persamaan yang sudah dirakit akan berubah merah jika tidak cocok lagi dengan cerita.</p>
        </div>
      )}
    </section>
  );
};
