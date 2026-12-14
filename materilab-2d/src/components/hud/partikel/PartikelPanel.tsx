import React from 'react';
import { ClipboardPlus, Flame, FlaskConical, Magnet, RotateCcw, Zap } from 'lucide-react';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import {
  FIXED,
  KIND_DEF,
  KIND_LABEL,
  MIX_RATIO,
  RATIO_TOTAL,
  SAMPLES,
  SAMPLES_BY_KIND,
  combine,
  type CampuranId,
  type Kind,
  type SenyawaId,
} from '../../../data/partikel';
import { clearRun, clock, getPartikel, selectSample, setPartikel, startTest, usePartikel } from '../../../store/partikelStore';
import { addObservation } from '../../../store/recordsStore';
import { KIND_COLOR } from '../../../theme';
import { FES_DUR, NACL_DUR } from '../../scenes/partikel/Sifat';

/* ============================================================================
 * Modul 1 HUD: view + sample switcher (nav), inspector, dock actions.
 * ========================================================================== */

const KINDS: Kind[] = ['unsur', 'senyawa', 'campuran'];

export const PartikelNav: React.FC = () => {
  const view = usePartikel((s) => s.view);
  const focus = usePartikel((s) => s.focus);
  const current = usePartikel((s) => s[s.focus]);
  return (
    <div className="flex flex-nowrap items-center gap-1 whitespace-nowrap">
      <div className="flex gap-1">
        <Chip active={view === 'banding'} color="#0f172a" onClick={() => setPartikel({ view: 'banding' })}>
          Bandingkan 3 Wadah
        </Chip>
        <Chip active={view === 'sifat'} color="#0f172a" onClick={() => setPartikel({ view: 'sifat' })}>
          Uji Sifat
        </Chip>
      </div>
      {view === 'banding' && (
        <div className="flex items-center gap-1">
          <span className="mx-1 h-5 w-px bg-slate-300" />
          {KINDS.map((k) => (
            <Chip key={k} active={focus === k} color={KIND_COLOR[k]} onClick={() => setPartikel({ focus: k })}>
              {KIND_LABEL[k]}
            </Chip>
          ))}
          <span className="mx-1 h-5 w-px bg-slate-300" />
          {SAMPLES_BY_KIND[focus].map((id) => (
            <Chip key={id} active={current === id} color={KIND_COLOR[focus]} onClick={() => selectSample(focus, id)}>
              {SAMPLES[id].formula.length <= 6 ? SAMPLES[id].formula : SAMPLES[id].name}
            </Chip>
          ))}
        </div>
      )}
    </div>
  );
};

export const PartikelPanel: React.FC = () => {
  const view = usePartikel((s) => s.view);
  return view === 'banding' ? <BandingPanel /> : <SifatPanel />;
};

const BandingPanel: React.FC = () => {
  const s = usePartikel((x) => x);
  const k = s.focus;
  const id = s[k];
  const d = SAMPLES[id];
  const run = s.runs[k];
  const fes = id === 'besibelerang' && s.reacted;
  return (
    <div className="space-y-3">
      <Section title={KIND_LABEL[k]} accent={KIND_COLOR[k]}>
        <p className="text-xs leading-relaxed text-slate-600">{KIND_DEF[k]}</p>
      </Section>
      <Section title="Sampel" accent={KIND_COLOR[k]} right={<span className="text-sm font-extrabold" style={{ color: KIND_COLOR[k] }}>{fes ? 'FeS' : d.formula}</span>}>
        <div className="mb-2 text-sm font-bold text-slate-900">{fes ? 'Besi(II) sulfida (hasil pemanasan)' : d.name}</div>
        <ul className="space-y-1 text-xs text-slate-700">
          {(fes ? ['Padatan hitam: zat baru', 'Fe dan S terikat kimia 1 : 1', 'Tidak tertarik magnet'] : d.facts).map((f) => (
            <li key={f} className="flex gap-1.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: KIND_COLOR[k] }} />
              {f}
            </li>
          ))}
        </ul>
      </Section>
      <RatioSection />
      {run && (
        <Section title={run.test === 'magnet' ? 'Hasil uji magnet' : 'Hasil pemanasan'} accent="#0f172a">
          <div className="mb-1.5">
            <StatusBadge tone={run.outcome.tone}>{run.outcome.verdict}</StatusBadge>
          </div>
          <div className="text-sm font-bold text-slate-900">{run.outcome.title}</div>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">{run.outcome.text}</p>
        </Section>
      )}
      {!run && (
        <p className="rounded-2xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-500">
          Pilih wadah (klik kartunya), lalu jalankan <b>Uji Magnet</b> atau <b>Nyalakan Pembakar</b> dari dock. Bandingkan: mana yang bisa dipisahkan secara fisik?
        </p>
      )}
    </div>
  );
};

const RatioSection: React.FC = () => {
  const s = usePartikel((x) => x);
  const k = s.focus;
  const id = s[k];
  if (k === 'unsur')
    return (
      <Section title="Perbandingan" accent={KIND_COLOR.unsur}>
        <p className="text-xs text-slate-600">Unsur hanya berisi satu jenis atom, jadi tidak ada perbandingan yang bisa diatur.</p>
      </Section>
    );
  if (k === 'senyawa') {
    const sid = id as SenyawaId;
    const f = FIXED[sid];
    const r = s.senyawaRatio[sid];
    const c = combine(sid, r, RATIO_TOTAL[sid]);
    const fixedR = f.fixed[0] / f.fixed[1];
    return (
      <Section title="Perbandingan terkunci" accent={KIND_COLOR.senyawa} right={<span className="text-xs font-bold text-slate-500">🔒 {f.fixed[0]} : {f.fixed[1]}</span>}>
        <label className="text-xs font-semibold text-slate-700">
          Coba ubah atom {f.atoms[0]} per atom {f.atoms[1]}: <b>{r.toFixed(r < 1 ? 2 : 1).replace('.', ',')}</b>
        </label>
        <input
          type="range"
          min={f.range[0]}
          max={f.range[1]}
          step={f.range[1] > 2 ? 0.25 : 0.125}
          value={r}
          onChange={(e) => setPartikel((p) => ({ senyawaRatio: { ...p.senyawaRatio, [sid]: Number(e.target.value) } }))}
          className="mt-1 h-1.5 w-full cursor-pointer"
          style={{ accentColor: KIND_COLOR.senyawa }}
        />
        <div className="mt-2 rounded-xl bg-slate-50 p-2 text-xs text-slate-700">
          Tersedia {c.a} atom {f.atoms[0]} & {c.b} atom {f.atoms[1]} → <b>{c.products} {SAMPLES[sid].formula}</b>
          {!c.exact && (
            <>
              {' '}
              + sisa{' '}
              <b className="text-amber-700">
                {[c.leftMolA ? `${c.leftMolA} ${f.leftover[0].label}` : '', c.leftMolB ? `${c.leftMolB} ${f.leftover[1].label}` : ''].filter(Boolean).join(' & ')}
              </b>{' '}
              yang tidak terikat.
            </>
          )}
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
          Senyawa selalu terbentuk dengan perbandingan tetap (Hukum Proust). Kelebihan atom tidak membuat “{SAMPLES[sid].formula} lain”; ia tersisa sebagai zat terpisah.
        </p>
        {Math.abs(r - fixedR) > 1e-6 && (
          <button
            type="button"
            onClick={() => setPartikel((p) => ({ senyawaRatio: { ...p.senyawaRatio, [sid]: fixedR } }))}
            className="mt-2 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            Kembalikan ke {f.fixed[0]} : {f.fixed[1]}
          </button>
        )}
      </Section>
    );
  }
  const cid = id as CampuranId;
  const m = MIX_RATIO[cid];
  const v = s.mixRatio[cid];
  return (
    <Section title="Perbandingan bebas" accent={KIND_COLOR.campuran}>
      <label className="text-xs font-semibold text-slate-700">{m.label}</label>
      <input
        type="range"
        min={0.05}
        max={0.95}
        step={0.01}
        value={v}
        disabled={cid === 'besibelerang' && s.reacted}
        onChange={(e) => setPartikel((p) => ({ mixRatio: { ...p.mixRatio, [cid]: Number(e.target.value) } }))}
        className="mt-1 h-1.5 w-full cursor-pointer disabled:opacity-40"
        style={{ accentColor: KIND_COLOR.campuran }}
      />
      <div className="mt-1 text-sm font-bold tabular-nums text-slate-800">{m.fmt(v)}</div>
      <p className="mt-1 text-[11px] leading-snug text-slate-500">
        {cid === 'besibelerang' && s.reacted ? 'Sudah menjadi FeS: perbandingannya kini tetap.' : 'Berapa pun perbandingannya, zat ini tetap campuran dengan nama yang sama.'}
      </p>
    </Section>
  );
};

const SifatPanel: React.FC = () => (
  <div className="space-y-3">
    <Section title="Na + Cl₂ → NaCl" accent={KIND_COLOR.senyawa}>
      <p className="text-xs leading-relaxed text-slate-600">
        Natrium adalah logam yang meledak bila terkena air, dan klorin adalah gas beracun. Setelah bereaksi, keduanya membentuk <b>garam dapur</b> yang aman dimakan. Senyawa memiliki sifat
        baru yang berbeda dari unsur-unsur penyusunnya.
      </p>
    </Section>
    <Section title="Fe + S: campuran vs senyawa" accent={KIND_COLOR.campuran}>
      <p className="text-xs leading-relaxed text-slate-600">
        Dicampur saja, serbuk besi masih tertarik magnet dan belerang masih kuning: komponen campuran <b>mempertahankan sifatnya</b>. Dipanaskan, keduanya bereaksi menjadi <b>FeS</b> yang hitam dan tidak
        tertarik magnet.
      </p>
    </Section>
    <Section title="Ingat" accent="#0f172a">
      <ul className="space-y-1 text-xs text-slate-700">
        <li>• Campuran → perubahan fisika, bisa dipisah secara fisik.</li>
        <li>• Senyawa → hasil reaksi kimia, perbandingan tetap.</li>
      </ul>
    </Section>
  </div>
);

export const PartikelDock: React.FC = () => {
  const view = usePartikel((s) => s.view);
  const focus = usePartikel((s) => s.focus);
  const run = usePartikel((s) => s.runs[s.focus]);
  const busy = !!run && !run.done;
  if (view === 'sifat')
    return (
      <>
        <DockButton primary onClick={() => setPartikel({ naclT: clock() })}>
          <Zap className="h-4 w-4" /> Reaksikan Na + Cl₂
        </DockButton>
        <DockButton primary onClick={() => setPartikel({ fesT: clock() })}>
          <Flame className="h-4 w-4" /> Panaskan Fe + S
        </DockButton>
        <DockButton onClick={logSifat}>
          <ClipboardPlus className="h-4 w-4" /> Catat ke Tabel
        </DockButton>
        <DockButton onClick={() => setPartikel({ naclT: null, fesT: null })}>
          <RotateCcw className="h-4 w-4" /> Ulangi
        </DockButton>
      </>
    );
  return (
    <>
      <span className="hidden items-center gap-1 px-1 text-[11px] font-semibold text-slate-500 md:flex">
        <FlaskConical className="h-3.5 w-3.5" style={{ color: KIND_COLOR[focus] }} /> {KIND_LABEL[focus]}:
      </span>
      <DockButton primary disabled={busy} onClick={() => startTest('magnet')}>
        <Magnet className="h-4 w-4" /> Uji Magnet
      </DockButton>
      <DockButton primary disabled={busy} onClick={() => startTest('panas')}>
        <Flame className="h-4 w-4" /> Nyalakan Pembakar
      </DockButton>
      <DockButton disabled={!run?.done} onClick={logBanding}>
        <ClipboardPlus className="h-4 w-4" /> Catat ke Tabel
      </DockButton>
      <DockButton disabled={!run} onClick={() => clearRun()}>
        <RotateCcw className="h-4 w-4" /> Ulangi
      </DockButton>
    </>
  );
};

function logBanding() {
  const s = getPartikel();
  const k = s.focus;
  const run = s.runs[k];
  if (!run) return;
  const id = s[k];
  const d = SAMPLES[id];
  addObservation({
    module: 'partikel',
    sample: `${d.name} (${d.formula})`,
    kind: KIND_LABEL[d.kind],
    test: run.test === 'magnet' ? 'Uji magnet' : 'Pemanasan',
    result: `${run.outcome.title}. ${run.outcome.text}`,
    verdict: run.outcome.verdict,
  });
}

function logSifat() {
  const s = getPartikel();
  const now = clock();
  if (s.naclT != null && now - s.naclT >= NACL_DUR)
    addObservation({
      module: 'partikel',
      sample: 'Na + Cl₂ → NaCl',
      kind: 'Senyawa',
      test: 'Uji sifat (reaksi)',
      result: 'Logam reaktif Na + gas beracun Cl₂ membentuk garam dapur NaCl yang aman: sifat senyawa berbeda dari unsurnya.',
      verdict: 'Sifat baru',
    });
  if (s.fesT != null && now - s.fesT >= FES_DUR)
    addObservation({
      module: 'partikel',
      sample: 'Fe + S → FeS',
      kind: 'Campuran → Senyawa',
      test: 'Uji sifat (pemanasan)',
      result: 'Campuran Fe + S masih tertarik magnet; setelah dipanaskan menjadi FeS hitam yang tidak tertarik magnet.',
      verdict: 'Sifat baru',
    });
}
