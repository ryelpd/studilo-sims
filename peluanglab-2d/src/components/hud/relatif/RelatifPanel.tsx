import React from 'react';
import { Play, FastForward, Eraser, FileSpreadsheet, ImageDown, Eye, EyeOff } from 'lucide-react';
import { DeviceSettings, EventBuilder, EventSummary, NavRow } from '../DeviceControls';
import { Chip, DockButton, Section } from '../ui';
import { KatexMath } from '../KatexMath';
import { getDevice, setEventA, useDevice } from '../../../store/deviceStore';
import { useUi } from '../../../store/uiStore';
import { downloadCsv, downloadStagePng } from '../../../store/exportData';
import {
  MAX_TITIK_ROWS,
  SOURCE_LABEL,
  batch,
  clearLog,
  relatifStore,
  setRelatif,
  setRodaTarget,
  setSource,
  throwOnce,
  toggleReveal,
  useRelatif,
  type RelatifSource,
} from '../../../store/relatifStore';
import { COLORS, deviceTitle, sampleSpace, type DeviceKind } from '../../../math/devices';
import { EMPIRICAL_INFO, RODA_SECTORS } from '../../../math/empiris';
import { fmtFixed, fmtNum, probText } from '../../../math/fraction';
import { buildModel, frText } from '../../scenes/relatif/model';

/* ============================================================================
 * Modul 3 HUD: source tabs (+ device picker for symmetric experiments), the
 * inspector (event A / object, table rows, teacher reveal, export) and the
 * dock (Lempar 1×, Batch +10/+100/+500, Hapus log).
 * ========================================================================== */

const TABS: Array<{ id: RelatifSource; label: string }> = [
  { id: 'simetris', label: 'Percobaan Simetris' },
  { id: 'paku', label: 'Paku Payung' },
  { id: 'tutup', label: 'Tutup Botol' },
  { id: 'roda', label: 'Roda Putar Tak Sama' },
];

const THROW: Record<DeviceKind, string> = { koin: 'Lempar 1×', dadu: 'Lempar 1×', spinner: 'Putar 1×', kelereng: 'Ambil 1×' };

export const RelatifNav: React.FC = () => {
  const source = useRelatif((s) => s.source);
  return <NavRow tabs={TABS} value={source} onChange={setSource} devices={source === 'simetris'} />;
};

/* ------------------------------------------------------------- export --- */

function exportCsv() {
  const s = relatifStore.get();
  const d = getDevice();
  const fmt = 'desimal';
  const m = buildModel(s, d.cfg, d.eventA, fmt);
  const n = m.log.n;
  const rows: Array<Array<string | number>> = [];
  rows.push(['Percobaan', SOURCE_LABEL[s.source], m.title, '', '', '', '']);
  rows.push(['Kejadian A', m.eventLabel, '', '', '', '', '']);
  rows.push(['P(A)', m.p !== null ? probText(Math.round(m.p * 10000), 10000, 'desimal') : 'belum diketahui (empiris)', '', '', '', '', '']);
  rows.push([]);
  rows.push(['Kejadian / titik sampel', 'Anggota A', 'f', 'n', 'f/n', 'Desimal', 'Persen']);
  for (const r of m.rows) rows.push([r.label, r.inA ? 'ya' : 'tidak', r.f, n, frText(r.f, n, 'pecahan'), frText(r.f, n, 'desimal'), frText(r.f, n, 'persen')]);
  rows.push(['Jumlah', '', n, n, n ? `${n}/${n}` : '–', n ? '1' : '–', n ? '100%' : '–']);
  rows.push([]);
  rows.push(['Grafik konvergensi (titik tersimpan)', '', '', '', '', '', '']);
  rows.push(['n', 'f(A)', 'fr(A)', '', '', '', '']);
  for (const [k, h] of m.series) rows.push([k, h, fmtFixed(h / k, 4), '', '', '', '']);
  downloadCsv(`peluanglab-frekuensi-relatif-${s.source}.csv`, ['PeluangLab 2D — Modul 3: Frekuensi Relatif & Hukum Bilangan Besar', '', '', '', '', '', ''], rows);
}

/* -------------------------------------------------------------- panel --- */

export const RelatifPanel: React.FC = () => {
  const s = useRelatif((st) => st);
  const cfg = useDevice((d) => d.cfg);
  const spec = useDevice((d) => d.eventA);
  const fmt = useUi((u) => u.probFormat);
  const m = buildModel(s, cfg, spec, fmt);
  const { n, hits } = m.log;
  const nS = sampleSpace(cfg).length;

  return (
    <>
      {s.source === 'simetris' ? (
        <>
          <Section title="Kejadian target A" accent="#16a34a">
            <EventBuilder name="A" color="#16a34a" spec={spec} onChange={setEventA} />
            <p className="mt-2 text-[11px] text-amber-700">Mengganti perangkat atau kejadian A menghapus log percobaan.</p>
          </Section>
          <Section title="Peluang teoretis" accent="#16a34a">
            <EventSummary name="A" color="#16a34a" spec={spec} />
          </Section>
          <Section title="Baris tabel frekuensi" accent="#0ea5e9">
            <div className="grid grid-cols-2 gap-1">
              <Chip active={m.mode === 'titik'} color="#0284c7" disabled={!m.titikAllowed} onClick={() => setRelatif({ rowMode: 'titik' })} title={m.titikAllowed ? undefined : `n(S) = ${nS} terlalu banyak (maks. ${MAX_TITIK_ROWS})`}>
                Per titik sampel
              </Chip>
              <Chip active={m.mode === 'kejadian'} color="#0284c7" onClick={() => setRelatif({ rowMode: 'kejadian' })}>
                Kejadian A
              </Chip>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">
              {m.titikAllowed ? `Setiap titik sampel (n(S) = ${nS}) atau hanya A dan bukan A.` : `n(S) = ${nS} titik sampel terlalu banyak untuk satu tabel — gunakan A dan bukan A.`}
            </p>
          </Section>
          <DeviceSettings />
        </>
      ) : (
        <EmpiricalSection />
      )}

      <Section title="Frekuensi relatif" accent="#2563eb">
        <div className="space-y-1.5 text-xs text-slate-700">
          <KatexMath tex={`f_r(A) = \\dfrac{f(A)}{n} = ${n ? `\\dfrac{${hits}}{${n}}` : '\\dfrac{f(A)}{n}'}${n ? ` \\approx ${fmtFixed(hits / n, 4).replace(',', '{,}')}` : ''}`} display />
          <p>
            <b>f(A)</b> = banyak kali A muncul, <b>n</b> = banyak percobaan. Nilai <KatexMath tex="f_r" /> selalu di antara 0 dan 1.
          </p>
          <p>
            Makin banyak percobaan, <KatexMath tex="f_r" /> makin stabil mendekati peluang {m.empirical ? 'sebenarnya' : 'teoretis'}
            {m.p !== null ? (
              <>
                {' '}
                <b className="text-emerald-700">P(A) = {m.pText}</b>
              </>
            ) : null}
            .
          </p>
        </div>
      </Section>

      <Section title="Laporan praktikum" accent="#64748b">
        <div className="grid grid-cols-2 gap-1.5">
          <Chip onClick={exportCsv} disabled={n === 0}>
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Ekspor CSV
          </Chip>
          <Chip onClick={() => downloadStagePng(`peluanglab-frekuensi-relatif-${s.source}.png`)}>
            <ImageDown className="h-3.5 w-3.5" />
            Simpan PNG
          </Chip>
        </div>
        <p className="mt-1.5 text-[11px] text-slate-500">Log tersimpan otomatis di peramban ini ({fmtNum(n, 0)} percobaan).</p>
      </Section>
    </>
  );
};

const EmpiricalSection: React.FC = () => {
  const source = useRelatif((s) => s.source);
  const reveal = useRelatif((s) => s.reveal);
  const hidden = useRelatif((s) => s.hidden);
  const target = useRelatif((s) => s.rodaTarget);
  const fmt = useUi((u) => u.probFormat);
  if (source === 'simetris') return null;
  const info = EMPIRICAL_INFO[source];
  const shown = reveal[source];
  return (
    <>
      <Section title={info.title} accent="#f59e0b">
        {source === 'roda' ? (
          <div className="space-y-2 text-xs text-slate-700">
            <p>Juring-juring roda ini tidak sama besar, jadi peluang setiap warna belum diketahui. Pilih juring target A:</p>
            <div className="grid grid-cols-2 gap-1">
              {RODA_SECTORS.map((sec, i) => (
                <Chip key={i} active={target === i} color={COLORS[sec.color].hex} onClick={() => setRodaTarget(i)}>
                  <span className="h-3 w-3 rounded-full ring-2 ring-white" style={{ background: COLORS[sec.color].hex }} />
                  {info.cats[i]}
                </Chip>
              ))}
            </div>
            <p className="text-[11px] text-amber-700">Mengganti juring target menghapus log roda.</p>
          </div>
        ) : (
          <div className="space-y-1.5 text-xs text-slate-700">
            <p>
              Benda ini <b>tidak simetris</b>: kedua posisi jatuh tidak sama mungkin, sehingga peluangnya tidak bisa dihitung dari ruang sampel.
            </p>
            <p>
              <b className="text-emerald-700">A = {info.cats[0].toLowerCase()}</b> ({info.catHint[0]}); bukan A = {info.cats[1].toLowerCase()} ({info.catHint[1]}).
            </p>
            <p>Lakukan banyak percobaan dan gunakan frekuensi relatif sebagai perkiraan peluangnya.</p>
          </div>
        )}
      </Section>
      <Section title="Mode guru" accent="#e11d48">
        <button
          type="button"
          onClick={() => toggleReveal(source)}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${shown ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
        >
          {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {source === 'roda' ? (shown ? 'Sembunyikan besar sudut juring' : 'Tampilkan besar sudut juring') : shown ? 'Sembunyikan peluang sebenarnya' : 'Tampilkan peluang sebenarnya'}
        </button>
        {shown ? (
          <div className="mt-2 space-y-1 text-xs text-slate-700">
            {source === 'roda' ? (
              hidden.roda.map((a, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 font-semibold">
                    <span className="h-3 w-3 rounded-full" style={{ background: COLORS[RODA_SECTORS[i].color].hex }} />
                    {info.cats[i]}
                  </span>
                  <KatexMath tex={`\\tfrac{${a}^\\circ}{360^\\circ} = ${probText(a, 360, fmt).replace(',', '{,}').replace('%', '\\%')}`} />
                </div>
              ))
            ) : (
              <p>
                <KatexMath tex={`P(\\text{${info.cats[0].toLowerCase()}}) \\approx ${probText(Math.round((source === 'paku' ? hidden.paku : hidden.tutup) * 100), 100, fmt).replace(',', '{,}').replace('%', '\\%')}`} />
              </p>
            )}
            <p className="text-[11px] text-slate-500">Nilai ini diacak sedikit setiap sesi (Reset data membuat nilai baru). Garis putus-putus P(A) kini tampil di grafik.</p>
          </div>
        ) : (
          <p className="mt-1.5 text-[11px] text-slate-500">Peluang sebenarnya disembunyikan agar siswa menemukannya lewat percobaan.</p>
        )}
      </Section>
    </>
  );
};

/* --------------------------------------------------------------- dock --- */

export const RelatifDock: React.FC = () => {
  const source = useRelatif((s) => s.source);
  const n = useRelatif((s) => s.logs[s.source].n);
  const batchLeft = useRelatif((s) => s.batchLeft);
  const kind = useDevice((d) => d.cfg.kind);
  const label = source === 'simetris' ? THROW[kind] : `${EMPIRICAL_INFO[source].verb} 1×`;
  return (
    <>
      <DockButton primary onClick={throwOnce} title={source === 'simetris' ? deviceTitle(getDevice().cfg) : EMPIRICAL_INFO[source].title}>
        <Play className="h-4 w-4" />
        {label}
      </DockButton>
      {[10, 100, 500].map((k) => (
        <DockButton key={k} onClick={() => batch(k)} active={batchLeft > 0}>
          <FastForward className="h-4 w-4" />
          Batch +{k}×
        </DockButton>
      ))}
      <span className="mx-0.5 h-5 w-px bg-slate-200" />
      <DockButton onClick={() => clearLog()} disabled={n === 0 && batchLeft === 0}>
        <Eraser className="h-4 w-4" />
        Hapus log
      </DockButton>
    </>
  );
};
