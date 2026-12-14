import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, Tag, Wind, Bone } from 'lucide-react';
import { ORGANS, ORGAN_BY_ID } from '../../../data/organs';
import { getAnatomi, setAnatomi, stepOrgan, useAnatomi } from '../../../store/anatomiStore';
import { MODE_LABEL, breathState, fmt, fmtSigned, type BreathMode } from '../../../math/breath';
import { DockButton, Section, StatusBadge } from '../ui';
import { KatexMath } from '../KatexMath';

/* ============================================================================
 * Modul 1 HUD: sub-lab picker, inspector (organ functions / V-P readout and
 * explanation), dock.
 * ========================================================================== */

export const AnatomiNav: React.FC = () => {
  const sub = useAnatomi((s) => s.sub);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {(
        [
          ['organ', '1A Anatomi Organ'],
          ['mekanisme', '1B Inspirasi vs Ekspirasi'],
        ] as const
      ).map(([k, label]) => (
        <button
          key={k}
          type="button"
          onClick={() => setAnatomi({ sub: k })}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${sub === k ? 'bg-rose-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
};

export const AnatomiPanel: React.FC = () => {
  const sub = useAnatomi((s) => s.sub);
  return sub === 'organ' ? <OrganPanel /> : <MekanismePanel />;
};

export const AnatomiDock: React.FC = () => {
  const sub = useAnatomi((s) => s.sub);
  return sub === 'organ' ? <OrganDock /> : <MekanismeDock />;
};

/* ---------------- 1A ---------------- */

const OrganPanel: React.FC = () => {
  const organ = useAnatomi((s) => s.organ);
  const sel = organ ? ORGAN_BY_ID[organ] : null;
  return (
    <>
      <Section title="Organ Pernapasan">
        <div className="grid grid-cols-1 gap-1">
          {ORGANS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => setAnatomi({ organ: organ === o.id ? null : o.id })}
              className={`flex items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs font-semibold transition ${
                organ === o.id ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white" style={{ background: o.color }}>
                {o.no}
              </span>
              {o.name}
            </button>
          ))}
        </div>
      </Section>
      {sel ? (
        <Section title={`Fungsi · ${sel.name}`} accent={sel.color}>
          <p className="mb-2 text-sm font-semibold text-slate-800">{sel.role}</p>
          <ul className="space-y-1.5 text-[13px] leading-snug text-slate-700">
            {sel.functions.map((f) => (
              <li key={f} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: sel.color }} />
                {f}
              </li>
            ))}
          </ul>
          <div className="mt-3 rounded-xl bg-amber-50 p-2.5 text-xs leading-snug text-amber-900 ring-1 ring-amber-200">
            <b>Tahukah kamu?</b> {sel.fact}
          </div>
        </Section>
      ) : (
        <Section title="Petunjuk">
          <p className="text-[13px] leading-snug text-slate-600">
            Klik salah satu organ bernomor pada gambar untuk melihat perbesaran 2D, animasi cara kerjanya, dan fungsinya. Titik biru menunjukkan jalannya udara dari luar sampai ke alveolus.
          </p>
        </Section>
      )}
    </>
  );
};

const OrganDock: React.FC = () => {
  const organ = useAnatomi((s) => s.organ);
  const labels = useAnatomi((s) => s.labels);
  const airflow = useAnatomi((s) => s.airflow);
  const ribsVisible = useAnatomi((s) => s.ribsVisible);
  const sel = organ ? ORGAN_BY_ID[organ] : null;
  return (
    <>
      <DockButton onClick={() => stepOrgan(-1)} title="Organ sebelumnya">
        <ChevronLeft className="h-4 w-4" />
      </DockButton>
      <span className="min-w-[150px] px-1 text-center text-xs font-bold text-slate-800">{sel ? `${sel.no}. ${sel.name.replace(' (Batang Tenggorokan)', '')}` : 'Semua organ'}</span>
      <DockButton onClick={() => stepOrgan(1)} title="Organ berikutnya">
        <ChevronRight className="h-4 w-4" />
      </DockButton>
      <span className="mx-1 h-5 w-px bg-slate-200" />
      <DockButton active={airflow} onClick={() => setAnatomi({ airflow: !airflow })}>
        <Wind className="h-4 w-4" /> Aliran udara
      </DockButton>
      <DockButton active={labels} onClick={() => setAnatomi({ labels: !labels })}>
        <Tag className="h-4 w-4" /> Label
      </DockButton>
      <DockButton active={ribsVisible} onClick={() => setAnatomi({ ribsVisible: !ribsVisible })}>
        <Bone className="h-4 w-4" /> Tulang rusuk
      </DockButton>
    </>
  );
};

/* ---------------- 1B ---------------- */

const MODE_TEXT: Record<BreathMode, { in: string; out: string }> = {
  dada: {
    in: 'Otot antartulang rusuk luar berkontraksi sehingga tulang rusuk terangkat ke atas dan ke luar. Rongga dada membesar ke depan dan ke samping.',
    out: 'Otot antartulang rusuk luar berelaksasi sehingga tulang rusuk turun kembali. Rongga dada mengecil.',
  },
  perut: {
    in: 'Otot diafragma berkontraksi sehingga diafragma yang semula melengkung ke atas menjadi mendatar (turun). Rongga dada membesar ke bawah dan perut sedikit menonjol.',
    out: 'Otot diafragma berelaksasi sehingga diafragma melengkung kembali ke atas. Rongga dada mengecil.',
  },
  gabungan: {
    in: 'Tulang rusuk terangkat dan diafragma mendatar bersamaan, sehingga rongga dada membesar ke segala arah. Inilah yang terjadi saat kita bernapas biasa.',
    out: 'Kedua otot berelaksasi: tulang rusuk turun dan diafragma melengkung ke atas, sehingga rongga dada mengecil.',
  },
};

const MekanismePanel: React.FC = () => {
  const mode = useAnatomi((s) => s.mode);
  const cycle = useAnatomi((s) => s.cycle);
  const playing = useAnatomi((s) => s.playing);
  const st = breathState(cycle, mode);
  const inhale = st.phase === 'inspirasi';
  return (
    <>
      <Section title="Mekanisme">
        <div className="grid grid-cols-3 gap-1">
          {(['dada', 'perut', 'gabungan'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setAnatomi({ mode: m })}
              className={`rounded-xl px-1.5 py-2 text-[11px] font-bold leading-tight transition ${mode === m ? 'bg-rose-600 text-white shadow' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
            >
              {MODE_LABEL[m].replace('Pernapasan ', 'Napas ').replace('Tampilan ', '')}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[13px] leading-snug text-slate-700">{inhale ? MODE_TEXT[mode].in : MODE_TEXT[mode].out}</p>
      </Section>

      <Section title="Siklus Napas" right={<StatusBadge tone={inhale ? 'info' : 'warn'}>{inhale ? 'Inspirasi' : 'Ekspirasi'}</StatusBadge>}>
        <input
          type="range"
          min={0}
          max={999}
          value={Math.round(cycle * 1000)}
          onChange={(e) => setAnatomi({ cycle: Number(e.target.value) / 1000, playing: false })}
          className="w-full cursor-pointer"
          style={{ accentColor: inhale ? '#0284c7' : '#ea580c' }}
          aria-label="Siklus napas"
        />
        <div className="mt-0.5 flex justify-between text-[10px] font-bold text-slate-500">
          <span className="text-sky-700">Inspirasi 0%</span>
          <span>{Math.round(cycle * 100)}%</span>
          <span className="text-orange-700">100% Ekspirasi</span>
        </div>
        <button
          type="button"
          onClick={() => setAnatomi({ playing: !playing })}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'Jeda animasi' : 'Putar animasi'}
        </button>
      </Section>

      <Section title="Gauge V & P">
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-teal-50 p-2 ring-1 ring-teal-200">
            <div className="text-[10px] font-bold uppercase text-teal-700">Volume (V)</div>
            <div className="text-lg font-black tabular-nums text-teal-900">{fmt(st.volumeL, 2)} L</div>
          </div>
          <div className="rounded-xl bg-violet-50 p-2 ring-1 ring-violet-200">
            <div className="text-[10px] font-bold uppercase text-violet-700">P − P luar</div>
            <div className="text-lg font-black tabular-nums text-violet-900">{fmtSigned(st.pressureRel, 2)}</div>
            <div className="text-[10px] font-semibold text-violet-700">cmH₂O</div>
          </div>
        </div>
        <div className="mt-2 rounded-xl bg-slate-50 p-2.5 text-center">
          <KatexMath tex="P \cdot V = \text{konstan}" display />
          <p className="text-xs leading-snug text-slate-600">
            Hukum Boyle: jika volume rongga dada <b>membesar</b>, tekanan udara di paru <b>turun</b> di bawah tekanan udara luar, sehingga udara mengalir <b>masuk</b>. Sebaliknya saat volume mengecil, tekanan naik dan udara <b>keluar</b>.
          </p>
        </div>
      </Section>
    </>
  );
};

const MekanismeDock: React.FC = () => {
  const mode = useAnatomi((s) => s.mode);
  const playing = useAnatomi((s) => s.playing);
  const period = useAnatomi((s) => s.period);
  return (
    <>
      <DockButton primary onClick={() => setAnatomi({ playing: !getAnatomi().playing })}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        {playing ? 'Jeda Napas' : 'Putar Napas'}
      </DockButton>
      <span className="mx-1 h-5 w-px bg-slate-200" />
      {(['dada', 'perut', 'gabungan'] as const).map((m) => (
        <DockButton key={m} active={mode === m} onClick={() => setAnatomi({ mode: m })}>
          {m === 'dada' ? 'Pernapasan Dada' : m === 'perut' ? 'Pernapasan Perut' : 'Gabungan'}
        </DockButton>
      ))}
      <span className="mx-1 h-5 w-px bg-slate-200" />
      {(
        [
          [8, 'Lambat'],
          [5, 'Normal'],
          [3, 'Cepat'],
        ] as const
      ).map(([p, label]) => (
        <DockButton key={p} active={period === p} onClick={() => setAnatomi({ period: p })}>
          {label}
        </DockButton>
      ))}
    </>
  );
};
