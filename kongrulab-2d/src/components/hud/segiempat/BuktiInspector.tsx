import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, Trash2 } from 'lucide-react';
import { fmtDeg, fmtNum } from '../../../math/geom';
import { CRITERIA, CRITERION_HINT, Criterion, NAMES_1, NAMES_2, diagStatement, diagonalCheck, scenarioById } from '../../../math/segiEmpat';
import {
  ProofTool,
  clearSaved,
  patchProgress,
  resetScenarioProgress,
  saveProof,
  setSE,
  setTool,
  useSE,
} from '../../../store/segiEmpatStore';
import { PAIR_COLORS } from '../../canvas/notation';
import { deriveMatch, diagonalRows, matcherRows, rigidState } from '../../scenes/segiempat/logic';
import { KatexMath } from '../KatexMath';
import { Chip, Section, StatusBadge } from '../ui';
import { CheckRow, ProofTable } from './ProofTable';

/* Inspector for Sub-Lab 3B — Interactive Proof Workspace. */

const TOOLS: Array<{ id: ProofTool; label: string }> = [
  { id: 'cocok', label: 'Pencocokan' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'gerak', label: 'Gerak Kaku' },
];

const Flash: React.FC = () => {
  const flash = useSE((s) => s.flash);
  if (!flash) return null;
  const cls = { good: 'bg-green-50 text-green-800 ring-green-200', bad: 'bg-red-50 text-red-700 ring-red-200', info: 'bg-sky-50 text-sky-800 ring-sky-200' }[flash.tone];
  return <p className={`rounded-xl px-3 py-2 text-[12px] font-semibold leading-snug ring-1 ${cls}`}>{flash.text}</p>;
};

/* ----------------------------------------------------------------- matcher */

const MatcherSection: React.FC = () => {
  const scenarioId = useSE((s) => s.scenario);
  const log = useSE((s) => s.progress[s.scenario].log);
  const sel = useSE((s) => s.sel);
  const sc = scenarioById(scenarioId);
  const m = useMemo(() => deriveMatch(log, sc), [log, sc]);
  const rows = useMemo(() => matcherRows(sc, log), [sc, log]);
  const step =
    m.nVert < 4
      ? 'Ketuk satu titik sudut ABCD, lalu titik pasangannya pada PQRS (bandingkan besar sudut dan urutannya).'
      : m.complete
        ? 'Pembuktian lengkap dan tersimpan di perangkat ini.'
        : 'Ketuk sisi (bagian tengah garis) atau sudut (pojok dalam) ABCD, lalu pasangannya pada PQRS.';
  const pill = (label: string, n: number) => (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${n === 4 ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'}`}>
      {label} {n}/4
    </span>
  );
  return (
    <Section
      title="Pencocokan Korespondensi"
      right={
        <button type="button" onClick={() => resetScenarioProgress(scenarioId)} className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800">
          <RotateCcw className="h-3 w-3" /> Ulangi
        </button>
      }
    >
      <div className="mb-2 flex flex-wrap gap-1.5">
        {pill('Titik', m.nVert)}
        {pill('Sisi', m.nSide)}
        {pill('Sudut', m.nAngle)}
      </div>
      <p className="mb-2 text-[12px] leading-snug text-slate-600">{step}</p>
      {sel && (
        <p className="mb-2 text-[12px] font-semibold text-amber-700">
          Terpilih: {sel.kind === 'sudut' ? '∠' : ''}
          {sel.kind === 'sisi'
            ? `${(sel.fig === 0 ? NAMES_1 : NAMES_2)[sel.idx]}${(sel.fig === 0 ? NAMES_1 : NAMES_2)[(sel.idx + 1) % 4]}`
            : (sel.fig === 0 ? NAMES_1 : NAMES_2)[sel.idx]}{' '}
          → ketuk pasangannya pada {sel.fig === 0 ? 'PQRS' : 'ABCD'}
        </p>
      )}
      <div className="mb-2">
        <Flash />
      </div>
      <ProofTable rows={rows} empty="Tabel pembuktian terisi saat pasangan benar ditemukan." />
    </Section>
  );
};

/* ---------------------------------------------------------------- diagonal */

const PairCard: React.FC<{ pair: 0 | 1 }> = ({ pair }) => {
  const scenarioId = useSE((s) => s.scenario);
  const diag = useSE((s) => s.progress[s.scenario].diag);
  const activePair = useSE((s) => s.activePair);
  const sc = scenarioById(scenarioId);
  const p0 = !!diag[0] && diagonalCheck(sc.abcd, 0, diag[0], false).ok;
  const locked = pair === 1 && !p0;
  const choice = diag[pair];
  const check = choice ? diagonalCheck(sc.abcd, pair, choice, p0) : null;
  const color = PAIR_COLORS[pair];
  const choose = (c: Criterion) => {
    const next: [Criterion | null, Criterion | null] = [...diag];
    next[pair] = c;
    if (pair === 0 && !diagonalCheck(sc.abcd, 0, c, false).ok) next[1] = null;
    patchProgress(scenarioId, { diag: next });
    setSE({ activePair: pair });
    const r0 = next[0] ? diagonalCheck(sc.abcd, 0, next[0], false) : null;
    const r1 = next[1] ? diagonalCheck(sc.abcd, 1, next[1], !!r0?.ok) : null;
    if (r0?.ok && r1?.ok) {
      const { rows } = diagonalRows(sc, next);
      saveProof({
        key: `${sc.id}:diagonal`,
        scenario: sc.id,
        method: 'diagonal',
        title: `${sc.label} · Diagonal`,
        statement: 'ABCD ≅ PQRS',
        rows: rows.map((r) => ({ tex: r.tex, reason: r.reason })),
        at: new Date().toISOString(),
      });
    }
  };
  return (
    <div
      className={`rounded-xl border p-2.5 transition ${activePair === pair ? 'border-slate-300 bg-white' : 'border-slate-200 bg-white/60'} ${locked ? 'opacity-60' : ''}`}
      onClick={() => setSE({ activePair: pair })}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-[13px] font-bold" style={{ color }}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
          <KatexMath tex={diagStatement(pair).replace('\\cong', '\\overset{?}{\\cong}')} />
        </span>
        {check && <StatusBadge tone={check.ok ? 'good' : 'bad'}>{check.ok ? 'Terbukti' : 'Belum sah'}</StatusBadge>}
      </div>
      {locked ? (
        <p className="text-[11px] italic text-slate-500">Buktikan pasangan pertama dulu — setelah itu AC = PR dan potongan sudutnya ikut diketahui.</p>
      ) : (
        <>
          <div className="mb-1.5 flex flex-wrap gap-1">
            {CRITERIA.map((c) => (
              <Chip key={c} active={choice === c} color={color} onClick={() => choose(c)} title={CRITERION_HINT[c]}>
                {c}
              </Chip>
            ))}
          </div>
          {check && (
            <ProofTable
              rows={[
                ...check.lines.map((l) => ({
                  tex: l.tex,
                  reason: !check.ok && !l.given ? 'belum diketahui' : l.reason,
                  bad: !check.ok && !l.given,
                })),
                check.ok
                  ? { tex: check.statement, reason: `dalil ${choice} (${CRITERION_HINT[choice!]})`, final: true }
                  : { tex: '\\therefore\\ ?', reason: check.missing.join('; '), bad: true },
              ]}
            />
          )}
        </>
      )}
    </div>
  );
};

const DiagonalSection: React.FC = () => {
  const scenarioId = useSE((s) => s.scenario);
  const diag = useSE((s) => s.progress[s.scenario].diag);
  const diagT = useSE((s) => s.diagT);
  const sc = scenarioById(scenarioId);
  const summary = useMemo(() => diagonalRows(sc, diag), [sc, diag]);
  return (
    <Section
      title="Pembuktian via Diagonal"
      right={
        <button
          type="button"
          onClick={() => {
            patchProgress(scenarioId, { diag: [null, null] });
            setSE({ activePair: 0 });
          }}
          className="flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
        >
          <RotateCcw className="h-3 w-3" /> Ulangi
        </button>
      }
    >
      {diagT < 1 ? (
        <p className="text-[12px] text-slate-600">
          Tekan <b>Tarik Diagonal</b> untuk menarik AC dan PR.
        </p>
      ) : (
        <div className="space-y-2">
          <p className="text-[12px] leading-snug text-slate-600">
            Diagonal AC dan PR membelah tiap segi empat menjadi dua segitiga. Pilih dalil kekongruenan segitiga untuk tiap pasangan.
          </p>
          <PairCard pair={0} />
          <PairCard pair={1} />
          {summary.done && (
            <div className="rounded-xl bg-green-50 px-3 py-2 text-[12px] text-green-800">
              <KatexMath tex="\triangle ABC \cong \triangle PQR\ \text{dan}\ \triangle ADC \cong \triangle PSR \Rightarrow ABCD \cong PQRS" />
              <p className="mt-1 leading-snug">Dua pasang segitiga kongruen yang menempel pada diagonal yang sama panjang membentuk segi empat yang kongruen.</p>
            </div>
          )}
        </div>
      )}
    </Section>
  );
};

/* ------------------------------------------------------------------- rigid */

const RigidSection: React.FC = () => {
  const scenario = useSE((s) => s.scenario);
  const pose = useSE((s) => s.pose);
  const animT = useSE((s) => s.animT);
  const snapped = useSE((s) => s.snapped);
  const st = useMemo(() => rigidState({ scenario, pose, animT, snapped }), [scenario, pose, animT, snapped]);
  // manual snap: describe the student's own moves; otherwise the automatic fit
  const manual = snapped && animT === 0;
  const shift = manual ? Math.hypot(pose.dx, pose.dy) : Math.hypot(st.fit.to.x - st.fit.from.x, st.fit.to.y - st.fit.from.y);
  const turn = manual ? pose.rot : st.fit.angle;
  const flip = manual ? pose.flip : st.fit.flip;
  const steps: Array<{ id: string; label: string; detail: string; skip?: boolean }> = [
    { id: 'geser', label: 'Translasi', detail: `geser ${fmtNum(shift)} cm` },
    {
      id: 'putar',
      label: 'Rotasi',
      detail: Math.abs(turn) < 0.05 ? 'tidak perlu' : `putar ${fmtDeg(Math.abs(turn))} ${turn > 0 ? 'berlawanan arah jarum jam' : 'searah jarum jam'}`,
      skip: Math.abs(turn) < 0.05,
    },
    { id: 'balik', label: 'Refleksi', detail: flip ? 'balik (cerminkan) bangun' : 'tidak perlu — orientasi sudah sama', skip: !flip },
  ];
  const order = ['geser', 'putar', 'balik', 'selesai'];
  const cur = st.phase ? order.indexOf(st.phase) : -1;
  return (
    <Section title="Verifikasi Gerak Kaku">
      <p className="mb-2 text-[12px] leading-snug text-slate-600">
        Tekan <b>Uji Impit</b> untuk animasi otomatis, atau seret PQRS lalu gunakan <b>Putar 15°</b> dan <b>Balik / Refleksi</b> sampai berimpit.
      </p>
      <ol className="space-y-1">
        {steps.map((s, i) => {
          const state = cur > i || (st.coincide && !s.skip) ? 'done' : cur === i ? 'now' : 'todo';
          return (
            <li
              key={s.id}
              className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] ${
                state === 'now' ? 'bg-violet-50 ring-1 ring-violet-200' : ''
              } ${s.skip ? 'opacity-50' : ''}`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black ${
                  state === 'done' ? 'bg-green-100 text-green-700' : state === 'now' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {state === 'done' ? '✓' : i + 1}
              </span>
              <span className="font-bold text-slate-800">{s.label}</span>
              <span className="text-slate-500">— {s.detail}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-2">
        {st.coincide && st.land ? (
          <div className="rounded-xl bg-green-50 px-3 py-2 text-[12px] text-green-800">
            <p className="font-bold">Berimpit sempurna ✓</p>
            <p>{st.land.map((k, i) => `${NAMES_2[i]} → ${NAMES_1[k]}`).join(', ')}</p>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">
            Pose manual: rotasi {fmtDeg(pose.rot)}
            {pose.flip ? ', dibalik' : ''}.
          </p>
        )}
      </div>
    </Section>
  );
};

/* ------------------------------------------------------- checklist & saved */

const StatusSection: React.FC = () => {
  const scenario = useSE((s) => s.scenario);
  const prog = useSE((s) => s.progress[s.scenario]);
  const pose = useSE((s) => s.pose);
  const animT = useSE((s) => s.animT);
  const snapped = useSE((s) => s.snapped);
  const sc = scenarioById(scenario);
  const m = useMemo(() => deriveMatch(prog.log, sc), [prog.log, sc]);
  const d = useMemo(() => diagonalRows(sc, prog.diag), [sc, prog.diag]);
  const rigid = rigidState({ scenario, pose, animT, snapped }).coincide;
  const by = (cocok: boolean) => [cocok && 'pencocokan', d.done && 'diagonal', rigid && 'gerak kaku'].filter(Boolean).join(', ');
  const sides = m.nSide === 4 || d.done || rigid;
  const angles = m.nAngle === 4 || d.done || rigid;
  const ok = sides && angles;
  return (
    <Section title="Checklist & Kesimpulan">
      <CheckRow ok={sides ? true : null} note={sides ? `terbukti lewat ${by(m.nSide === 4)}` : `pencocokan ${m.nSide}/4 pasang`}>
        Sisi bersesuaian sama panjang
      </CheckRow>
      <CheckRow ok={angles ? true : null} note={angles ? `terbukti lewat ${by(m.nAngle === 4)}` : `pencocokan ${m.nAngle}/4 pasang`}>
        Sudut bersesuaian sama besar
      </CheckRow>
      <div className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 ${ok ? 'bg-green-50' : 'bg-slate-50'}`}>
        <span className={`whitespace-nowrap text-[14px] ${ok ? 'text-green-800' : 'text-slate-500'}`}>
          <KatexMath tex={ok ? 'ABCD \\cong PQRS' : 'ABCD \\overset{?}{\\cong} PQRS'} />
        </span>
        <StatusBadge tone={ok ? 'good' : 'info'}>{ok ? 'Terbukti kongruen' : 'Belum terbukti'}</StatusBadge>
      </div>
    </Section>
  );
};

const SavedSection: React.FC = () => {
  const saved = useSE((s) => s.saved);
  const [open, setOpen] = useState<string | null>(null);
  if (saved.length === 0) return null;
  return (
    <Section
      title={`Tabel Tersimpan (${saved.length})`}
      right={
        <button type="button" onClick={clearSaved} title="Hapus semua tabel tersimpan" className="text-slate-400 hover:text-red-600">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      }
    >
      <ul className="space-y-1">
        {saved.map((p) => (
          <li key={p.key}>
            <button
              type="button"
              onClick={() => setOpen(open === p.key ? null : p.key)}
              className="flex w-full items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[12px] hover:bg-slate-50"
            >
              {open === p.key ? <ChevronDown className="h-3.5 w-3.5 text-slate-400" /> : <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
              <span className="flex-1 font-semibold text-slate-700">{p.title}</span>
              <span className="text-[10px] text-slate-400">{new Date(p.at).toLocaleDateString('id-ID')}</span>
            </button>
            {open === p.key && (
              <div className="mt-1">
                <ProofTable rows={p.rows.map((r, i) => ({ ...r, final: i === p.rows.length - 1 }))} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
};

/* ------------------------------------------------------------------- panel */

export const BuktiInspector: React.FC = () => {
  const scenario = useSE((s) => s.scenario);
  const tool = useSE((s) => s.tool);
  const sc = scenarioById(scenario);
  return (
    <div className="space-y-3">
      <Section title="Skenario" accent="#ea580c">
        <p className="text-[13px] font-bold text-slate-800">{sc.title}</p>
        <p className="mt-0.5 text-[12px] leading-snug text-slate-600">{sc.note}</p>
        <div className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              className={`flex items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1 py-1.5 text-[11px] font-bold transition ${
                tool === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Section>
      {tool === 'cocok' && <MatcherSection />}
      {tool === 'diagonal' && <DiagonalSection />}
      {tool === 'gerak' && <RigidSection />}
      <StatusSection />
      <SavedSection />
    </div>
  );
};
