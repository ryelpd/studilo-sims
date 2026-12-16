import React from 'react';
import { Download, HeartPulse, ImageDown, Pause, Play, Scale, ScanLine } from 'lucide-react';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { getDampak, profileOf, setDampak, useDampak, type HarianId } from '../../../store/dampakStore';
import {
  COMPARE,
  GROUP,
  HARIAN,
  LEGAL_NOTE,
  ORGAN_BY_ID,
  ORGAN_NOTES,
  PROFILE,
  PSYCH,
  SOCIAL,
  STAGES,
  SYSTEMS,
  WEEKS,
  catalogImpacts,
  comparePoint,
  doseZone,
  hasInfectionPath,
  healthIndex,
  impactTable,
  organDamage,
  psychLevel,
  severity,
  socialLevel,
  stageAt,
  systemLevel,
  type ProfileId,
} from '../../../science/dampak';
import { SUBSTANCES, hasEffect } from '../../../science/substances';
import { useUi } from '../../../store/uiStore';
import { downloadCsv, downloadStagePng } from '../../../store/exportData';

/* ============================================================================
 * Modul 3 HUD: Nav (sub-mode + pilihan zat), Panel (inspektor), Dock (waktu).
 * ========================================================================== */

const art = (set: string, id: string) => `${import.meta.env.BASE_URL}assets/layers/${set}/${id}.webp`;
const pct = (v: number) => `${Math.round(v * 100)}%`;

function barColor(v: number) {
  return v < 0.2 ? '#16a34a' : v < 0.5 ? '#d97706' : v < 0.75 ? '#dc2626' : '#991b1b';
}

const Bar: React.FC<{ label: string; v: number; hint?: string }> = ({ label, v, hint }) => (
  <div title={hint}>
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <span className="font-semibold text-slate-700">{label}</span>
      <span className="font-bold tabular-nums" style={{ color: barColor(v) }}>
        {pct(v)}
      </span>
    </div>
    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
      <div className="h-1.5 rounded-full transition-all" style={{ width: `${Math.max(3, v * 100)}%`, background: barColor(v) }} />
    </div>
  </div>
);

/* ------------------------------------------------------------------ Nav --- */

export const DampakNav: React.FC = () => {
  const view = useDampak((s) => s.view);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1.5">
      <Chip active={view === 'pemindai'} color="#0f172a" onClick={() => setDampak({ view: 'pemindai', playing: false })} title="Pemindai Tubuh & Pikiran (Multi-System Impact Explorer)">
        <ScanLine className="h-3.5 w-3.5" /> Pemindai Tubuh & Pikiran
      </Chip>
      <Chip active={view === 'komparator'} color="#0f172a" onClick={() => setDampak({ view: 'komparator', playing: false })} title="Komparator Dosis & Risiko">
        <Scale className="h-3.5 w-3.5" /> Komparator Dosis & Risiko
      </Chip>
    </div>
  );
};

/* ---------------------------------------------------------------- Dock --- */

const Caption: React.FC<{ children: React.ReactNode }> = ({ children }) => <span className="px-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">{children}</span>;

const Seg: React.FC<{ active: boolean; color: string; onClick: () => void; title?: string; dim?: boolean; children: React.ReactNode }> = ({ active, color, onClick, title, dim, children }) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${active ? 'text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'} ${dim ? 'opacity-35' : ''}`}
    style={active ? { background: color } : undefined}
  >
    {children}
  </button>
);

export const DampakDock: React.FC = () => {
  const view = useDampak((s) => s.view);
  const t = useDampak((s) => s.t);
  const week = useDampak((s) => s.week);
  const playing = useDampak((s) => s.playing);
  const group = useDampak((s) => s.group);
  const harian = useDampak((s) => s.harian);
  const effect = useUi((s) => s.effect);
  const dim = (p: ProfileId) => !!effect && !catalogImpacts(p).some((x) => hasEffect(x, effect));
  const togglePlay = () => {
    const s = getDampak();
    if (s.playing) return setDampak({ playing: false });
    if (s.view === 'pemindai') setDampak({ t: s.t >= 1 ? 0 : s.t, playing: true });
    else setDampak({ week: s.week >= WEEKS ? 0 : s.week, playing: true });
  };
  const play = (
    <DockButton primary onClick={togglePlay} title={playing ? 'Jeda' : view === 'pemindai' ? 'Putar time-lapse paparan' : 'Putar minggu demi minggu'}>
      {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
    </DockButton>
  );
  if (view === 'komparator') {
    return (
      <>
        {play}
        <div className="flex flex-col px-2">
          <Caption>Minggu pemakaian</Caption>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={WEEKS}
              step={0.5}
              value={week}
              onChange={(e) => setDampak({ week: Number(e.target.value), playing: false })}
              className="h-1.5 w-64 cursor-pointer max-lg:w-44"
              style={{ accentColor: '#0f172a' }}
              aria-label="Minggu ke"
            />
            <span className="w-16 text-xs font-bold tabular-nums text-slate-800">Minggu {Math.round(week)}</span>
          </div>
        </div>
      </>
    );
  }
  const stage = stageAt(t);
  return (
    <>
      <div className="flex flex-col">
        <Caption>{GROUP.harian.label}</Caption>
        <div className="flex items-center gap-0.5">
          {HARIAN.map((p) => (
            <Seg key={p} active={group === 'harian' && harian === p} color={PROFILE[p].color} onClick={() => setDampak({ group: 'harian', harian: p as HarianId })} title={PROFILE[p].label} dim={dim(p)}>
              {PROFILE[p].short}
            </Seg>
          ))}
        </div>
      </div>
      <span className="mx-1 h-8 w-px shrink-0 bg-slate-200" />
      <div className="flex flex-col">
        <Caption>Kategori berat</Caption>
        <Seg active={group === 'narkotika'} color={PROFILE.narkotika.color} onClick={() => setDampak({ group: 'narkotika' })} title={GROUP.narkotika.desc} dim={dim('narkotika')}>
          Psikotropika & Narkotika
        </Seg>
      </div>
      <span className="mx-1 h-8 w-px shrink-0 bg-slate-200" />
      {play}
      <div className="flex flex-col px-1.5">
        <Caption>Waktu paparan</Caption>
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={t}
          onChange={(e) => setDampak({ t: Number(e.target.value), playing: false })}
          className="mt-1 h-1.5 w-56 cursor-pointer max-lg:w-40"
          style={{ accentColor: '#0f172a' }}
          aria-label="Waktu paparan"
        />
        <div className="mt-1 flex justify-between text-[10px] font-bold">
          {STAGES.map((s) => (
            <button key={s.id} type="button" title={`${s.label}: ${s.desc}`} onClick={() => setDampak({ t: s.t, playing: false })} className={stage === s.id ? 'text-slate-900' : 'text-slate-400 hover:text-slate-700'}>
              {s.label.replace('Jangka ', '')}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};

/* --------------------------------------------------------------- Panel --- */

function exportCsv() {
  const header = ['Zat', 'Aspek', 'Dampak', 'Jangka Pendek (%)', 'Jangka Menengah (%)', 'Jangka Panjang (%)', 'Keterangan'];
  const rows: Array<Array<string | number>> = [];
  for (const p of Object.keys(PROFILE) as ProfileId[])
    for (const r of impactTable(p)) rows.push([PROFILE[p].label, r.aspek, r.dampak, Math.round(r.pendek * 100), Math.round(r.menengah * 100), Math.round(r.panjang * 100), r.ket]);
  downloadCsv('neurosafe-dampak-penggunaan.csv', header, rows);
}

const Export: React.FC = () => (
  <Section title="Ekspor">
    <div className="flex flex-wrap gap-1.5">
      <Chip onClick={exportCsv} title="Tabel dampak semua zat × 3 tahap waktu">
        <Download className="h-3.5 w-3.5" /> Tabel dampak (CSV)
      </Chip>
      <Chip onClick={() => downloadStagePng(`neurosafe-dampak-${getDampak().view}.png`)} title="Gambar kanvas saat ini">
        <ImageDown className="h-3.5 w-3.5" /> Gambar kanvas (PNG)
      </Chip>
    </div>
  </Section>
);

const OrganDetail: React.FC<{ profile: ProfileId; t: number }> = ({ profile, t }) => {
  const organ = useDampak((s) => s.organ);
  if (!organ)
    return (
      <Section title="Organ terpilih">
        <p className="text-xs leading-relaxed text-slate-500">Klik organ pada pemindai (otak, jantung & pembuluh darah, paru-paru, hati, ginjal) untuk melihat perubahannya dari waktu ke waktu.</p>
      </Section>
    );
  const o = ORGAN_BY_ID[organ];
  const d = organDamage(profile, organ, t);
  const sev = severity(d);
  const cur = stageAt(t);
  return (
    <Section title="Organ terpilih" accent={o.color} right={<StatusBadge tone={sev.tone}>{sev.label}</StatusBadge>}>
      <p className="text-sm font-bold text-slate-900">{o.label}</p>
      <p className="mb-2 text-xs text-slate-500">{o.fn}</p>
      <Bar label="Kerusakan saat ini" v={d} />
      <ol className="mt-2 space-y-1.5">
        {STAGES.map((s, i) => (
          <li key={s.id} className={`rounded-lg px-2 py-1.5 text-xs leading-snug ${cur === s.id ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-600'}`}>
            <span className="font-bold">{s.label}: </span>
            {ORGAN_NOTES[profile][organ][i]}
          </li>
        ))}
      </ol>
      <button type="button" onClick={() => setDampak({ organ: null })} className="mt-2 text-[11px] font-semibold text-slate-500 hover:text-slate-800">
        Tutup detail organ
      </button>
    </Section>
  );
};

const PemindaiPanel: React.FC = () => {
  const profile = useDampak(profileOf);
  const t = useDampak((s) => s.t);
  const stage = STAGES.find((s) => s.id === stageAt(t))!;
  const P = PROFILE[profile];
  const h = healthIndex(profile, t);
  const narko = hasInfectionPath(profile);
  return (
    <>
      <Section title="Zat & waktu paparan" accent={P.color} right={<StatusBadge tone={h > 0.75 ? 'good' : h > 0.5 ? 'warn' : 'bad'}>Kesehatan {pct(h)}</StatusBadge>}>
        <p className="text-sm font-bold text-slate-900">{P.label}</p>
        <p className="text-xs leading-relaxed text-slate-600">{P.note}</p>
        <p className="mt-2 text-xs text-slate-600">
          <span className="font-bold text-slate-900">{stage.label}</span> — {stage.desc}
        </p>
      </Section>

      <OrganDetail profile={profile} t={t} />

      <Section title="Dampak fisiologis" accent="#dc2626">
        <div className="space-y-2.5">
          {SYSTEMS.filter((s) => s.id !== 'infeksi' || narko).map((s) => (
            <div key={s.id}>
              <Bar label={s.label} v={systemLevel(profile, s.id, t)} hint={s.points} />
              <p className="mt-1 text-[11px] leading-snug text-slate-500">{s.points}</p>
              {s.id === 'infeksi' && (
                <div className="mt-1.5 flex items-center gap-2 rounded-xl bg-red-50 p-2 ring-1 ring-red-100">
                  <img src={art('m3-sosial', 'jarum')} alt="Ikon larangan jarum suntik bergantian" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  <p className="text-[11px] font-semibold leading-snug text-red-800">Jarum suntik yang dipakai bergantian membawa darah orang lain — jalur penularan HIV, Hepatitis B & C.</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Dampak psikologis" accent="#7c3aed">
        <div className="space-y-2">
          {PSYCH.map((x) => (
            <Bar key={x.id} label={x.label} v={psychLevel(profile, x.id, t)} hint={x.desc} />
          ))}
        </div>
      </Section>

      <Section title="Sosial & masa depan" accent="#0891b2">
        <div className="space-y-2">
          {SOCIAL.map((x) => (
            <Bar key={x.id} label={x.label} v={socialLevel(profile, x.id, t)} hint={x.desc} />
          ))}
        </div>
        <p className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] leading-snug text-slate-600">{LEGAL_NOTE[profile]}</p>
      </Section>

      <Section title="Dari katalog zat">
        <div className="space-y-2">
          {catalogImpacts(profile).map((s) => (
            <details key={s.id} className="rounded-lg bg-slate-50 px-2 py-1.5 text-xs">
              <summary className="cursor-pointer font-bold text-slate-800">{s.name}</summary>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] leading-snug text-slate-600">
                {[...s.impacts.physiological, ...s.impacts.psychological, ...s.impacts.social].map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </Section>

      <Section title="Pulih itu mungkin" accent="#16a34a">
        <div className="flex gap-2">
          <img src={art('m3-sosial', 'bantuan')} alt="Raka berbicara dengan guru BK" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
          <p className="text-[11px] leading-snug text-slate-600">
            Sebagian dampak dapat berkurang bila paparan dihentikan sedini mungkin. Ceritakan kepada orang tua, wali kelas, atau guru BK. Layanan rehabilitasi BNN dapat dihubungi lewat <span className="font-bold">Call Center 184</span>.
          </p>
        </div>
      </Section>
      <Export />
    </>
  );
};

const KomparatorPanel: React.FC = () => {
  const week = useDampak((s) => s.week);
  const medical = SUBSTANCES.filter((s) => s.medical);
  return (
    <>
      <Section title={`Minggu ke-${Math.round(week)}`} accent="#0f172a">
        <div className="space-y-3">
          {(['medis', 'tanpa'] as const).map((m) => {
            const p = comparePoint(m, week);
            const z = doseZone(p.dose);
            return (
              <div key={m} className="rounded-xl bg-slate-50 p-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold" style={{ color: COMPARE[m].color }}>
                    {COMPARE[m].label}
                  </span>
                </div>
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Dosis: {p.dose.toFixed(1).replace('.', ',')}× resep</span>
                  <StatusBadge tone={z.tone}>{z.label}</StatusBadge>
                </div>
                <div className="space-y-1.5">
                  <Bar label="Toleransi" v={p.tolerance} />
                  <Bar label="Risiko ketergantungan" v={p.dependence} />
                </div>
              </div>
            );
          })}
        </div>
      </Section>
      {(['medis', 'tanpa'] as const).map((m) => (
        <Section key={m} title={COMPARE[m].label} accent={COMPARE[m].color}>
          <ul className="space-y-1.5">
            {COMPARE[m].points.map((p) => (
              <li key={p.title} className="text-xs leading-snug text-slate-600">
                <span className="font-bold text-slate-900">{p.title}.</span> {p.desc}
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <Section title="Contoh pemakaian medis yang sah" accent="#0d9488">
        <div className="space-y-1.5">
          {medical.map((s) => (
            <p key={s.id} className="text-[11px] leading-snug text-slate-600">
              <span className="font-bold text-slate-900">{s.name}:</span> {s.medical}
            </p>
          ))}
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[11px] font-semibold leading-snug text-slate-700">
          <HeartPulse className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" />
          Obat yang sama bisa menolong atau merusak — yang membedakan adalah resep, dosis, pengawasan, dan cara berhenti.
        </p>
      </Section>
      <Export />
    </>
  );
};

export const DampakPanel: React.FC = () => {
  const view = useDampak((s) => s.view);
  return view === 'pemindai' ? <PemindaiPanel /> : <KomparatorPanel />;
};
