import React from 'react';
import { ClipboardPlus, Layers, RotateCcw, Search, SprayCan, Sprout, Tractor, Recycle } from 'lucide-react';
import { Chip, DockButton, Section, ShareBar, StatusBadge, SubTabs } from '../ui';
import { aimLens, logBiology, logHorizon, pickGroup, pickHorizon, restoreSoil, setHorizon, useHorizon, type HorizonSub } from '../../../store/horizonStore';
import { setUi, useUi } from '../../../store/uiStore';
import { HORIZONS, HORIZON_BY_ID } from '../../../science/horizons';
import { CYCLE_STEPS, DISTURBANCES, HEALTH_LABEL, HORIZON_PROFILE, ORG_BY_ID, ORG_GROUPS, fmt, soilBiology } from '../../../science/organisms';

const TABS: Array<{ id: HorizonSub; label: string }> = [
  { id: '2a', label: '2A · Susunan Horizon' },
  { id: '2b', label: '2B · Organisme & Daur Hara' },
];

export const HorizonNav: React.FC = () => {
  const sub = useHorizon((s) => s.sub);
  const horizon = useHorizon((s) => s.horizon);
  const lensOn = useHorizon((s) => s.lensOn);
  return (
    <SubTabs
      tabs={TABS}
      value={sub}
      onChange={(v) => {
        setHorizon({ sub: v });
        if (v === '2a') setUi({ lens: false });
      }}
    >
      {sub === '2a'
        ? HORIZONS.map((h) => (
            <Chip key={h.id} active={horizon === h.id} color={h.ui} onClick={() => pickHorizon(h.id)} title={h.alias}>
              {h.id}
            </Chip>
          ))
        : (['O', 'A'] as const).map((id) => (
            <Chip key={id} active={lensOn === id} color="#b45309" onClick={() => aimLens(id)}>
              <Search className="h-3.5 w-3.5" />
              Arahkan ke Horizon {id}
            </Chip>
          ))}
    </SubTabs>
  );
};

export const HorizonPanel: React.FC = () => {
  const sub = useHorizon((s) => s.sub);
  return sub === '2a' ? <Panel2A /> : <Panel2B />;
};

/* ------------------------------------------------------------------ 2A --- */

const Panel2A: React.FC = () => {
  const id = useHorizon((s) => s.horizon);
  const h = id ? HORIZON_BY_ID[id] : null;
  return (
    <>
      {h ? (
        <Section title="Kartu horizon" accent={h.ui} right={<button type="button" className="text-[11px] font-semibold text-slate-500 hover:text-slate-800" onClick={() => pickHorizon(null)}>Tutup</button>}>
          <p className="text-base font-bold text-slate-900">{h.name}</p>
          <p className="mb-2 text-xs font-semibold text-slate-500">
            {h.alias} · {HORIZON_PROFILE[h.id].depth}
          </p>
          <dl className="space-y-1.5 text-xs">
            <Row k="Warna" v={h.warna} />
            <Row k="Ukuran butiran" v={h.butiran} />
            <Row k="Penetrasi akar" v={h.akar} />
            <Row k="Fungsi ekologis" v={h.fungsi} />
            <Row k="Organisme" v={h.organisme} />
          </dl>
        </Section>
      ) : (
        <Section title="Penampang tanah" accent="#92400e">
          <p className="text-xs text-slate-600">Klik salah satu lapisan pada monolit (atau labelnya) untuk membedah horizon: warna, ukuran butiran, penetrasi akar, fungsi ekologis, dan organismenya.</p>
        </Section>
      )}
      <Section title="Susunan O → R" accent="#475569">
        <div className="space-y-1">
          {HORIZONS.map((x) => (
            <button key={x.id} type="button" onClick={() => pickHorizon(x.id)} className={`flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left transition ${id === x.id ? 'bg-amber-50 ring-1 ring-amber-300' : 'hover:bg-slate-50'}`}>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white" style={{ background: x.ui }}>
                {x.id}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-slate-800">{x.alias}</span>
                <span className="block text-[11px] text-slate-500">{HORIZON_PROFILE[x.id].depth}</span>
              </span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Kehidupan per lapisan" accent="#15803d">
        <div className="space-y-2">
          {HORIZONS.map((x) => (
            <div key={x.id} className="grid grid-cols-[18px_1fr_1fr] items-center gap-2">
              <span className="text-xs font-bold" style={{ color: x.ui }}>
                {x.id}
              </span>
              <ShareBar label="Akar" value={HORIZON_PROFILE[x.id].akar} color="#a16207" text={lvl(HORIZON_PROFILE[x.id].akar)} />
              <ShareBar label="Organisme" value={HORIZON_PROFILE[x.id].organisme} color="#15803d" text={lvl(HORIZON_PROFILE[x.id].organisme)} />
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">Makin ke bawah: bahan organik, akar, dan organisme makin sedikit; butiran berubah dari remah (A) → padat berliat (B) → pecahan batuan (C) → batuan pejal (R).</p>
      </Section>
    </>
  );
};

const lvl = (v: number) => (v >= 0.8 ? 'banyak' : v >= 0.35 ? 'sedang' : v > 0.02 ? 'sedikit' : 'tidak ada');

const Row: React.FC<{ k: string; v: string }> = ({ k, v }) => (
  <div className="rounded-xl bg-slate-50 px-2 py-1.5">
    <dt className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{k}</dt>
    <dd className="text-slate-800">{v}</dd>
  </div>
);

/* ------------------------------------------------------------------ 2B --- */

const Panel2B: React.FC = () => {
  const lensOn = useHorizon((s) => s.lensOn);
  const group = useHorizon((s) => s.group);
  const pestisida = useHorizon((s) => s.pestisida);
  const pemadatan = useHorizon((s) => s.pemadatan);
  const b = soilBiology({ pestisida, pemadatan });
  const tone = b.health === 'sehat' ? 'good' : b.health === 'terganggu' ? 'warn' : 'bad';
  const g = group ? ORG_BY_ID[group] : null;
  return (
    <>
      <Section title={`Lensa · Horizon ${lensOn}`} accent="#b45309" right={<StatusBadge tone={tone}>{HEALTH_LABEL[b.health]}</StatusBadge>}>
        <p className="text-xs text-slate-600">{lensOn === 'O' ? 'Serasah daun & ranting: tempat jamur, bakteri pengurai, dan serangga tanah bekerja.' : 'Topsoil: agregat remah dengan pori udara & air, akar, cacing tanah, bintil akar, dan mikoriza.'}</p>
      </Section>
      <Section title="Kelompok organisme" accent="#7c3aed">
        <div className="space-y-1">
          {ORG_GROUPS.map((o) => (
            <button key={o.id} type="button" onClick={() => pickGroup(o.id)} className={`w-full rounded-xl p-1.5 text-left transition ${group === o.id ? 'bg-violet-50 ring-1 ring-violet-300' : 'hover:bg-slate-50'}`}>
              <ShareBar label={`${o.no}. ${o.label}`} value={b.pop[o.id]} color={o.color} text={`${Math.round(b.pop[o.id] * 100)}%`} />
            </button>
          ))}
        </div>
        {g && (
          <div className="mt-2 rounded-xl bg-slate-50 p-2 text-xs text-slate-700">
            <p className="font-bold" style={{ color: g.color }}>
              {g.label} · {g.horizon}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">{g.contoh}</p>
            <p className="mt-1">{g.peran}</p>
            {b.pop[g.id] < 0.6 && <p className="mt-1 rounded-lg bg-red-50 p-1.5 text-red-700">{g.dampak}</p>}
          </div>
        )}
        {!g && <p className="mt-1 text-[11px] text-slate-500">Klik organisme di diorama atau di daftar ini untuk melihat perannya. Populasi relatif terhadap tanah sehat.</p>}
      </Section>
      <Section title="Kondisi tanah" accent="#2563eb">
        <div className="grid grid-cols-3 gap-1.5 text-center">
          <Stat label="Porositas" value={`${fmt(b.porosity)}%`} />
          <Stat label="Pori udara" value={`${fmt(b.air)}%`} />
          <Stat label="Pori air" value={`${fmt(b.water)}%`} />
          <Stat label="Infiltrasi" value={`${fmt(b.infiltration, 0)} mm/jam`} />
          <Stat label="Biopori" value={`${b.biopores}/m²`} />
          <Stat label="Urai serasah" value={b.litterWeeks >= 52 ? '> 52 mgg' : `${b.litterWeeks} mgg`} />
        </div>
        <div className="mt-2 space-y-1.5">
          <ShareBar label={b.halted ? 'Laju penguraian (terhenti)' : 'Laju penguraian serasah'} value={b.decomposition} color="#7c3aed" />
          <ShareBar label="Hara N (nitrogen)" value={b.nutrients.N} color="#3b82f6" />
          <ShareBar label="Hara P (fosfor)" value={b.nutrients.P} color="#f97316" />
          <ShareBar label="Hara K (kalium)" value={b.nutrients.K} color="#d946ef" />
        </div>
      </Section>
      <Section title="Eksperimen what-if" accent="#dc2626">
        <div className="space-y-1.5">
          {DISTURBANCES.map((d) => {
            const on = d.id === 'pestisida' ? pestisida : pemadatan;
            return (
              <div key={d.id}>
                <Chip active={on} color="#dc2626" className="w-full !justify-start" onClick={() => setHorizon({ [d.id]: !on })}>
                  {d.id === 'pestisida' ? <SprayCan className="h-3.5 w-3.5" /> : <Tractor className="h-3.5 w-3.5" />}
                  {d.label}
                </Chip>
                {on && <p className="mt-1 px-1 text-[11px] leading-snug text-slate-600">{d.desc}</p>}
              </div>
            );
          })}
          <Chip onClick={restoreSoil} disabled={!pestisida && !pemadatan} color="#15803d" className="w-full">
            <RotateCcw className="h-3.5 w-3.5" />
            Pulihkan
          </Chip>
        </div>
      </Section>
      <Section title="Daur ulang hara" accent="#16a34a">
        <ol className="space-y-1 text-xs text-slate-700">
          {CYCLE_STEPS.map((s, i) => (
            <li key={s.id} className="flex gap-2">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">{i + 1}</span>
              <span>
                <b>{s.label}</b> — {s.desc}
              </span>
            </li>
          ))}
        </ol>
        {b.halted && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-[11px] text-amber-900">Penguraian terhenti: serasah menumpuk utuh, partikel humus & mineral tidak lagi mengalir ke akar.</p>}
      </Section>
    </>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 px-1 py-1.5">
    <div className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">{label}</div>
    <div className="text-[13px] font-bold tabular-nums text-slate-900">{value}</div>
  </div>
);

/* ---------------------------------------------------------------- dock --- */

export const HorizonDock: React.FC = () => {
  const sub = useHorizon((s) => s.sub);
  const explode = useHorizon((s) => s.explode);
  const roots = useHorizon((s) => s.roots);
  const pestisida = useHorizon((s) => s.pestisida);
  const pemadatan = useHorizon((s) => s.pemadatan);
  const cycle = useHorizon((s) => s.cycle);
  const lens = useUi((s) => s.lens);
  if (sub === '2a')
    return (
      <>
        <DockButton primary={!explode} active={explode} onClick={() => setHorizon({ explode: !explode })}>
          <Layers className="h-4 w-4" />
          Tampilan Terurai
        </DockButton>
        <DockButton active={roots} onClick={() => setHorizon({ roots: !roots })}>
          <Sprout className="h-4 w-4" />
          Tampilkan Akar
        </DockButton>
        <span className="mx-0.5 h-5 w-px bg-slate-200" />
        <DockButton onClick={logHorizon} title="Simpan data horizon (yang dipilih atau semua) ke Tabel Data Praktikum">
          <ClipboardPlus className="h-4 w-4" />
          Catat
        </DockButton>
      </>
    );
  return (
    <>
      <DockButton active={lens} onClick={() => setUi({ lens: !lens })} title="Perbesar diorama mikro">
        <Search className="h-4 w-4" />
        Fokus Perbesaran
      </DockButton>
      <DockButton active={cycle} onClick={() => setHorizon({ cycle: !cycle })}>
        <Recycle className="h-4 w-4" />
        Daur Hara
      </DockButton>
      <span className="mx-0.5 h-5 w-px bg-slate-200" />
      <DockButton active={pestisida} onClick={() => setHorizon({ pestisida: !pestisida })}>
        <SprayCan className="h-4 w-4" />
        Semprot Pestisida
      </DockButton>
      <DockButton active={pemadatan} onClick={() => setHorizon({ pemadatan: !pemadatan })}>
        <Tractor className="h-4 w-4" />
        Pemadatan Alat Berat
      </DockButton>
      <DockButton onClick={restoreSoil} disabled={!pestisida && !pemadatan}>
        <RotateCcw className="h-4 w-4" />
        Pulihkan
      </DockButton>
      <span className="mx-0.5 h-5 w-px bg-slate-200" />
      <DockButton primary onClick={logBiology} title="Simpan indikator ke Tabel Data Praktikum">
        <ClipboardPlus className="h-4 w-4" />
        Catat
      </DockButton>
    </>
  );
};
