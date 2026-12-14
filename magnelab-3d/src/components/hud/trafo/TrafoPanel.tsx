import React from 'react';
import { Camera, ClipboardPlus, Download, FileJson, Magnet, Navigation, Plug, RotateCcw, Trash2, UtilityPole, Zap } from 'lucide-react';
import { Chip, DockButton, FactorSlider, NumberInput, Section, StatusBadge, SubTabs } from '../ui';
import {
  CASES,
  clearTable,
  deleteRow,
  exportJson,
  exportTableCsv,
  recordRow,
  setCase,
  setRowNote,
  setTrafo,
  trafoInput,
  useTrafo,
  type CaseId,
  type TrafoPart,
  type TrafoSub,
} from '../../../store/trafoStore';
import { downloadCanvasPng } from '../../../store/dataLog';
import { fmt, fmtUnit, transformer, WIRE_OHM_PER_TURN } from '../../../science/trafo';
import { SandboxDock, SandboxPanel } from './SandboxPanel';

/* ============================================================================
 * Modul 4 HUD: Nav (4A / 4B), inspector (sliders, meters, waveform, part
 * info, persistent data table with notes) and dock.
 * ========================================================================== */

const TABS: Array<{ id: TrafoSub; label: string }> = [
  { id: '4a', label: '4A · Bengkel Transformator' },
  { id: '4b', label: '4B · Kasus Nyata (Langkah demi Langkah)' },
];

export const TrafoNav: React.FC = () => {
  const sub = useTrafo((s) => s.sub);
  return <SubTabs tabs={TABS} value={sub} onChange={(v) => setTrafo({ sub: v })} />;
};

export const TrafoPanel: React.FC = () => {
  const sub = useTrafo((s) => s.sub);
  return sub === '4a' ? <BengkelPanel /> : <SandboxPanel />;
};

const CASE_ICON: Record<CaseId, React.ReactNode> = {
  transmisi: <UtilityPole className="h-4 w-4" />,
  adaptor: <Plug className="h-4 w-4" />,
  lorentz: <Magnet className="h-4 w-4" />,
  kompas: <Navigation className="h-4 w-4" />,
};

export const TrafoDock: React.FC = () => {
  const sub = useTrafo((s) => s.sub);
  const source = useTrafo((s) => s.source);
  const kase = useTrafo((s) => s.kase);
  if (sub === '4b')
    return (
      <>
        {CASES.map((c) => (
          <DockButton key={c.id} active={kase === c.id} onClick={() => setCase(c.id)} title={c.label}>
            {CASE_ICON[c.id]}
            {c.short}
          </DockButton>
        ))}
        <span className="mx-1 h-6 w-px bg-slate-200" />
        <SandboxDock />
      </>
    );
  return (
    <>
      <DockButton active={source === 'AC'} onClick={() => setTrafo({ source: 'AC' })} title="Sumber tegangan bolak-balik">
        <Zap className="h-4 w-4" />
        Sumber AC
      </DockButton>
      <DockButton active={source === 'DC'} onClick={() => setTrafo({ source: source === 'DC' ? 'AC' : 'DC' })} title="Uji dengan sumber searah konstan">
        <Zap className="h-4 w-4 rotate-90" />
        Uji DC
      </DockButton>
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton onClick={() => setTrafo({ Vp: 220, Np: 1000, Ns: 100, R: 10, etaPct: 90, source: 'AC' })} title="Contoh trafo step-down (PRD)">
        Contoh Step-Down
      </DockButton>
      <DockButton onClick={() => setTrafo({ Vp: 12, Np: 200, Ns: 1000, R: 1000, etaPct: 90, source: 'AC' })} title="Contoh trafo step-up">
        Contoh Step-Up
      </DockButton>
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton primary onClick={() => recordRow()}>
        <ClipboardPlus className="h-4 w-4" />
        Catat Data
      </DockButton>
      <DockButton onClick={() => downloadCanvasPng('magnelab-transformator.png')} title="Simpan gambar PNG">
        <Camera className="h-4 w-4" />
        PNG
      </DockButton>
    </>
  );
};

/* ------------------------------------------------------------------------- */

const R_MIN = 1;
const R_MAX = 1000;
const LogSlider: React.FC<{ value: number; onChange: (v: number) => void }> = ({ value, onChange }) => {
  const u = Math.log(Math.min(R_MAX, Math.max(R_MIN, value)) / R_MIN) / Math.log(R_MAX / R_MIN);
  const toR = (x: number) => {
    const r = R_MIN * Math.pow(R_MAX / R_MIN, x);
    const mag = Math.pow(10, Math.floor(Math.log10(r)));
    return Math.round(r / (mag / 10)) * (mag / 10);
  };
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-slate-800">Hambatan beban R</span>
        <NumberInput value={value} onChange={(v) => onChange(Math.min(100000, Math.max(0.1, v)))} width="w-20" ariaLabel="Hambatan beban" />
      </span>
      <input type="range" min={0} max={1} step={0.001} value={u} onChange={(e) => onChange(toR(Number(e.target.value)))} className="mt-1 h-1.5 w-full cursor-pointer" style={{ accentColor: '#334155' }} />
      <span className="block text-[11px] leading-snug text-slate-500">Ω — skala logaritmik 1 Ω … 1 kΩ, atau geser tuas rheostat di meja</span>
    </label>
  );
};

const Meter: React.FC<{ sym: string; value: string; color: string; hint?: string }> = ({ sym, value, color, hint }) => (
  <div className="rounded-xl bg-slate-900 px-2 py-1.5" title={hint}>
    <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{sym}</div>
    <div className="truncate text-sm font-bold tabular-nums" style={{ color }}>
      {value}
    </div>
  </div>
);

/** Static waveform sketch: Vp, Vs (solid) and Φ (dashed, 90° behind). */
const Waveform: React.FC<{ Vp: number; Vs: number; dc: boolean }> = ({ Vp, Vs, dc }) => {
  const W = 290;
  const H = 76;
  const mid = H / 2;
  const max = Math.max(Vp, Vs, 1e-9);
  const path = (amp: number, f: (x: number) => number) =>
    Array.from({ length: 81 }, (_, i) => {
      const x = (i / 80) * W;
      return `${i ? 'L' : 'M'}${x.toFixed(1)},${(mid - f((i / 80) * Math.PI * 4) * amp * (H * 0.42)).toFixed(1)}`;
    }).join('');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-xl bg-slate-50 ring-1 ring-slate-200">
      <line x1={0} x2={W} y1={mid} y2={mid} stroke="#cbd5e1" strokeWidth={1} />
      {dc ? (
        <>
          <path d={`M0,${mid - H * 0.42} L${W},${mid - H * 0.42}`} stroke="#b45309" strokeWidth={2.2} fill="none" />
          <path d={`M0,${mid - H * 0.3} L${W},${mid - H * 0.3}`} stroke="#0072B2" strokeWidth={1.6} strokeDasharray="5 4" fill="none" />
          <path d={`M0,${mid} L${W},${mid}`} stroke="#0369a1" strokeWidth={2.2} fill="none" />
        </>
      ) : (
        <>
          <path d={path(1, Math.sin)} stroke="#0072B2" strokeWidth={1.6} strokeDasharray="5 4" fill="none" />
          <path d={path(Vp / max, Math.cos)} stroke="#b45309" strokeWidth={2.2} fill="none" />
          <path d={path(Vs / max, Math.cos)} stroke="#0369a1" strokeWidth={2.2} fill="none" />
        </>
      )}
    </svg>
  );
};

const PART_INFO: Record<TrafoPart, { title: string; text: string }> = {
  sumber: { title: 'Catu daya AC/DC', text: 'Memberi tegangan primer Vp. Pada AC arah arus berbalik 50 kali per detik (di sini diperlambat) sehingga medan magnet di inti terus berubah.' },
  primer: { title: 'Kumparan primer (Np)', text: 'Arus bolak-balik di kumparan ini membuat fluks magnet yang berubah-ubah di inti besi. Lilitan yang terlihat sebanding dengan Np.' },
  inti: { title: 'Inti besi lunak berlapis', text: 'Pelat baja silikon tipis yang saling terisolasi menyalurkan fluks dari kumparan primer ke sekunder. Dibuat berlapis agar arus pusar (arus Eddy) kecil sehingga inti tidak cepat panas.' },
  sekunder: { title: 'Kumparan sekunder (Ns)', text: 'Fluks yang berubah menembus kumparan ini dan menimbulkan GGL induksi Vs = Vp·Ns/Np. Arah arus induksinya melawan perubahan fluks (hukum Lenz).' },
  beban: { title: 'Beban R (lampu + rheostat)', text: 'Beban menentukan arus sekunder: Is = Vs/R. Makin kecil R, makin besar Is dan Ps, sehingga arus primer Ip ikut naik.' },
  meter: { title: 'Multimeter digital', text: 'Mengukur nilai efektif (rms) tegangan Vs dan arus Is pada sisi sekunder. Vp dan Ip terbaca di layar catu daya.' },
};

const BengkelPanel: React.FC = () => {
  const s = useTrafo((st) => st);
  const r = transformer(trafoInput(s));
  const dc = s.source === 'DC';
  const ideal = s.etaPct >= 100;
  return (
    <>
      <Section title="Sumber tegangan" accent="#b45309" right={<StatusBadge tone={dc ? 'warn' : 'info'}>{dc ? 'DC konstan' : 'AC 50 Hz'}</StatusBadge>}>
        <div className="flex gap-1.5">
          <Chip active={!dc} onClick={() => setTrafo({ source: 'AC' })} color="#b45309">
            AC (bolak-balik)
          </Chip>
          <Chip active={dc} onClick={() => setTrafo({ source: 'DC' })} color="#15803d">
            Uji DC
          </Chip>
        </div>
        {dc && (
          <p className="mt-2 rounded-xl bg-amber-50 p-2 text-[11px] leading-snug text-amber-900 ring-1 ring-amber-200">
            Arus searah membuat fluks di inti <b>tetap</b>. Karena ΔΦ/Δt = 0, tidak ada GGL induksi di kumparan sekunder: <b>Vs = 0</b> dan lampu padam. Arus primer hanya dibatasi hambatan kawat (≈ {fmt(WIRE_OHM_PER_TURN * s.Np, 3)} Ω), jadi
            kumparan cepat panas. Itulah sebabnya trafo hanya bekerja dengan AC.
          </p>
        )}
      </Section>

      <Section title="Atur transformator" accent="#0f172a">
        <div className="space-y-2.5">
          <FactorSlider label="Tegangan primer Vp" value={s.Vp} min={1} max={240} unit="V" color="#b45309" onChange={(v) => setTrafo({ Vp: v })} />
          <FactorSlider label="Lilitan primer Np" value={s.Np} min={50} max={2000} step={10} color="#b45309" onChange={(v) => setTrafo({ Np: v })} />
          <FactorSlider label="Lilitan sekunder Ns" value={s.Ns} min={10} max={2000} step={10} color="#0369a1" onChange={(v) => setTrafo({ Ns: v })} />
          <LogSlider value={s.R} onChange={(v) => setTrafo({ R: v })} />
          <FactorSlider label="Efisiensi η" value={s.etaPct} min={50} max={100} unit="%" color="#7c3aed" hint="η = Ps / Pp × 100%. Sisa daya menjadi panas di inti & kawat." onChange={(v) => setTrafo({ etaPct: v })} />
        </div>
      </Section>

      <Section
        title="Hasil pengukuran"
        accent="#0369a1"
        right={<StatusBadge tone={dc ? 'bad' : r.type === 'Step-Up' ? 'warn' : r.type === 'Step-Down' ? 'info' : 'good'}>{dc ? 'Tidak bekerja' : r.type}</StatusBadge>}
      >
        <div className="grid grid-cols-3 gap-1.5">
          <Meter sym="Vp" value={`${fmt(s.Vp)} V`} color="#fcd34d" />
          <Meter sym="Ip" value={fmtUnit(r.Ip, 'A')} color="#fca5a5" />
          <Meter sym="Pp" value={fmtUnit(r.Pp, 'W')} color="#e2e8f0" />
          <Meter sym="Vs" value={fmtUnit(r.Vs, 'V')} color="#86efac" />
          <Meter sym="Is" value={fmtUnit(r.Is, 'A')} color="#fca5a5" />
          <Meter sym="Ps" value={fmtUnit(r.Ps, 'W')} color="#e2e8f0" />
        </div>
        <div className="mt-2">
          <Waveform Vp={s.Vp} Vs={r.Vs} dc={dc} />
          <div className="mt-1 flex flex-wrap gap-x-3 text-[10px] font-semibold text-slate-500">
            <span style={{ color: '#b45309' }}>━ Vp</span>
            <span style={{ color: '#0369a1' }}>━ Vs</span>
            <span style={{ color: '#0072B2' }}>┅ fluks Φ</span>
          </div>
        </div>
        {!dc && (
          <div className="mt-2 space-y-1 rounded-xl bg-slate-50 p-2 text-[11px] leading-snug text-slate-700 ring-1 ring-slate-200">
            <div>
              Vs = Vp · Ns/Np = {fmt(s.Vp)} · {fmt(s.Ns, 4)}/{fmt(s.Np, 4)} = <b>{fmt(r.Vs)} V</b>
            </div>
            <div>
              Is = Vs/R = {fmt(r.Vs)}/{fmt(s.R)} = <b>{fmt(r.Is)} A</b> → Ps = Vs·Is = <b>{fmt(r.Ps)} W</b>
            </div>
            <div>
              Pp = Ps/η = {fmt(r.Ps)}/{fmt(s.etaPct / 100, 3)} = <b>{fmt(r.Pp)} W</b> → Ip = Pp/Vp = <b>{fmt(r.Ip)} A</b>
            </div>
            <div className="border-t border-slate-200 pt-1">
              Vp/Vs = {fmt(s.Vp / Math.max(r.Vs, 1e-9))} · Np/Ns = {fmt(s.Np / s.Ns)} · Is/Ip = {fmt(r.Is / Math.max(r.Ip, 1e-12))}
              {ideal ? ' — trafo ideal: ketiganya sama.' : ` — karena η < 100%, Is/Ip lebih kecil dari Np/Ns (Ip lebih besar).`}
            </div>
            {r.Vs > 1000 && <div className="font-semibold text-red-700">Tegangan sekunder sangat tinggi, berbahaya bila disentuh.</div>}
          </div>
        )}
      </Section>

      {s.selected && (
        <Section title="Bagian terpilih" accent="#64748b" right={<button type="button" onClick={() => setTrafo({ selected: null })} className="text-[11px] font-semibold text-slate-500 hover:text-slate-800">tutup</button>}>
          <p className="text-xs font-bold text-slate-800">{PART_INFO[s.selected].title}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{PART_INFO[s.selected].text}</p>
        </Section>
      )}

      <DataTableSection />
    </>
  );
};

const DataTableSection: React.FC = () => {
  const table = useTrafo((s) => s.table);
  const notes = useTrafo((s) => s.notes);
  return (
    <Section
      title="Tabel data transformator"
      accent="#16a34a"
      right={
        <button type="button" onClick={() => recordRow()} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white">
          <ClipboardPlus className="h-3.5 w-3.5" /> Catat
        </button>
      }
    >
      {!table.length ? (
        <p className="text-[11px] leading-snug text-slate-500">Belum ada baris. Atur Np, Ns, Vp, R, η lalu tekan “Catat”. Data tersimpan otomatis di perangkat ini.</p>
      ) : (
        <div className="lab-scroll -mx-1 max-h-60 overflow-auto px-1">
          <table className="w-full border-separate border-spacing-y-1 text-[10.5px] tabular-nums">
            <thead className="text-slate-500">
              <tr>
                <th className="text-left">#</th>
                <th>Np:Ns</th>
                <th>Vp→Vs</th>
                <th>Ip / Is</th>
                <th>η</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {table.map((r, i) => (
                <React.Fragment key={r.id}>
                  <tr className="bg-white text-slate-800">
                    <td className="rounded-l-lg pl-1 font-bold">{i + 1}</td>
                    <td className="text-center">
                      {r.Np}:{r.Ns}
                    </td>
                    <td className="text-center">
                      {fmt(r.Vp)}→{fmt(r.Vs)} V
                    </td>
                    <td className="text-center">
                      {fmt(r.Ip)} / {fmt(r.Is)} A
                    </td>
                    <td className="text-center">{r.source === 'DC' ? 'DC' : `${r.eta}%`}</td>
                    <td className="rounded-r-lg pr-1 text-right">
                      <button type="button" title="Hapus baris" onClick={() => deleteRow(r.id)} className="text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={6}>
                      <input
                        value={r.note}
                        onChange={(e) => setRowNote(r.id, e.target.value)}
                        placeholder={`Catatan baris ${i + 1} (${r.type}, R = ${fmt(r.R)} Ω)…`}
                        className="w-full rounded-md border border-slate-200 bg-white/80 px-1.5 py-0.5 text-[10.5px] text-slate-700 outline-none focus:border-sky-400"
                      />
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-1 text-[10.5px] leading-snug text-slate-500">Setiap baris juga masuk ke Tabel Data Eksperimen (ikon tabel di kanan atas).</p>
      <textarea
        value={notes}
        onChange={(e) => setTrafo({ notes: e.target.value })}
        rows={2}
        placeholder="Catatan eksplorasi: pola apa yang kamu temukan antara Np, Ns, V dan I?"
        className="mt-2 w-full resize-y rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[11px] text-slate-700 outline-none focus:border-sky-400"
      />
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        <Chip onClick={exportTableCsv} disabled={!table.length && !notes.trim()}>
          <Download className="h-3.5 w-3.5" /> CSV
        </Chip>
        <Chip onClick={exportJson} title="Data percobaan saat ini (format JSON PRD)">
          <FileJson className="h-3.5 w-3.5" /> JSON
        </Chip>
        <Chip onClick={clearTable} disabled={!table.length}>
          <RotateCcw className="h-3.5 w-3.5" /> Kosongkan
        </Chip>
      </div>
    </Section>
  );
};

