import React, { useEffect, useState } from 'react';
import { ClipboardPlus, Flashlight, Plus, RefreshCw, Timer, Trash2, X } from 'lucide-react';
import { Chip, DockButton, NumberInput, Section, StatusBadge } from '../ui';
import { KIND_COLOR } from '../../../theme';
import { MATS, MEDIA } from '../../../data/campuran';
import {
  MAT_IDS,
  TYNDALL_LABEL,
  behaviour,
  capGrams,
  classify,
  coarseG,
  gramsOf,
  liquidMl,
  mlOf,
  saturation,
  settleTime95,
  tyndall,
  type MatId,
  type Medium,
  type Sim,
} from '../../../math/campuran';
import {
  addMat,
  emptyBeaker,
  fmtSdm,
  fmtTime,
  getSim,
  recordObservation,
  removeMat,
  setActive,
  setMedium,
  setSdm,
  setSpeed,
  toggleLaser,
  toggleStir,
  useCampuran,
  type Speed,
} from '../../../store/campuranStore';

/* ============================================================================
 * Modul 3 HUD: medium switch + material chips (nav), inspector (classification,
 * takaran / konsentrasi slider with saturation, composition, Tyndall,
 * settling), dock (Aduk, Timer, Senter Tyndall, Kosongkan, Catat ke Tabel).
 * ========================================================================== */

/** The running mixture, sampled ~7× per second for the HUD. */
function useSimSnapshot(): Sim {
  const [snap, setSnap] = useState<Sim>(getSim());
  useEffect(() => {
    const id = setInterval(() => setSnap(getSim()), 150);
    return () => clearInterval(id);
  }, []);
  return snap;
}

const num = (v: number, d = 1) => v.toFixed(d).replace('.', ',');

/* ------------------------------------------------------------------ nav */

const NAV_SHORT: Record<MatId, string> = { garam: 'Garam', gula: 'Gula', sirup: 'Sirup', kopi: 'Kopi', pasir: 'Pasir', minyak: 'Minyak', susu: 'Susu', tepung: 'Tepung' };

export const CampuranNav: React.FC = () => {
  const medium = useCampuran((s) => s.medium);
  const sdm = useCampuran((s) => s.sdm);
  return (
    <div className="frosted-hud flex max-w-[calc(100vw-390px)] items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
      <span className="shrink-0 pl-1 pr-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Medium</span>
      {(['air', 'minyak'] as Medium[]).map((m) => (
        <Chip key={m} active={medium === m} color={MEDIA[m].color} onClick={() => setMedium(m)} title={MEDIA[m].catatan} className="shrink-0">
          {MEDIA[m].nama}
        </Chip>
      ))}
      <span className="mx-1 h-5 w-px shrink-0 bg-slate-200" />
      <span className="shrink-0 pr-0.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Tuang</span>
      {MAT_IDS.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => addMat(id, 1)}
          title={`Tuang 1 sendok makan ${MATS[id].nama.toLowerCase()}`}
          className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-white px-2 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50"
        >
          <Plus className="h-3 w-3" style={{ color: MATS[id].color }} />
          {NAV_SHORT[id]}
          {sdm[id] > 0 && (
            <span className="ml-0.5 rounded-full px-1.5 text-[10px] font-bold text-white" style={{ background: MATS[id].color }}>
              {fmtSdm(sdm[id])}
            </span>
          )}
        </button>
      ))}
    </div>
  );
};

/* ------------------------------------------------------------------ panel */

const SAT_TONE = { 'tak jenuh': 'good', jenuh: 'warn', 'lewat jenuh': 'bad', 'tidak larut': 'info', bercampur: 'info', 'sebagian larut': 'info' } as const;

export const CampuranPanel: React.FC = () => {
  const medium = useCampuran((s) => s.medium);
  const sdm = useCampuran((s) => s.sdm);
  const active = useCampuran((s) => s.active);
  const laser = useCampuran((s) => s.laser);
  const laserH = useCampuran((s) => s.laserH);
  const sim = useSimSnapshot();
  const cfg = { medium, sdm };
  const cl = classify(cfg);
  const present = MAT_IDS.filter((id) => sdm[id] > 0);
  const clColor = cl.golongan === 'zat murni' ? '#475569' : cl.jenis === 'koloid' ? KIND_COLOR.koloid : cl.golongan === 'homogen' ? KIND_COLOR.homogen : KIND_COLOR.heterogen;

  return (
    <>
      <Section title="Klasifikasi Campuran" accent={clColor}>
        <div className="mb-2 flex flex-wrap gap-1.5">
          <span className="rounded-full px-2.5 py-1 text-xs font-bold text-white" style={{ background: clColor }}>
            {cl.golongan === 'zat murni' ? 'Zat tunggal' : cl.jenis === 'koloid' ? 'Koloid' : cl.golongan === 'homogen' ? 'Homogen' : 'Heterogen'}
          </span>
          {cl.golongan !== 'zat murni' && (
            <StatusBadge tone="info">
              {cl.jenis === 'dua lapisan' ? 'Tidak bercampur' : cl.endapanKristal && cl.jenis === 'larutan' ? 'Larutan + endapan' : cl.jenis[0].toUpperCase() + cl.jenis.slice(1)}
            </StatusBadge>
          )}
          <StatusBadge tone="info">Partikel {cl.ukuran === 'molekul' ? '< 1 nm' : cl.ukuran === 'koloid' ? '1–100 nm' : '> 100 nm'}</StatusBadge>
        </div>
        <p className="text-sm font-semibold text-slate-800">{cl.label}</p>
        <p className="mt-0.5 text-xs text-slate-500">Tampak: {cl.tampak}</p>
        <ul className="mt-2 space-y-1 text-xs leading-snug text-slate-600">
          {cl.alasan.map((a, i) => (
            <li key={i} className="flex gap-1.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
              {a}
            </li>
          ))}
        </ul>
      </Section>

      <TakaranSection active={active} medium={medium} sdm={sdm} sim={sim} />

      <Section title="Komposisi Isi Gelas" accent={MEDIA[medium].color}>
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2 py-1.5">
            <span className="font-semibold text-slate-700">
              {MEDIA[medium].nama} <span className="font-normal text-slate-500">· {MEDIA[medium].zat}</span>
            </span>
            <span className="tabular-nums font-bold text-slate-800">200 mL</span>
          </div>
          {present.length === 0 && <p className="px-1 text-slate-500">Belum ada bahan. Seret bahan dari rak ke gelas atau pakai tombol “Tuang 1 sdm”.</p>}
          {present.map((id) => {
            const b = behaviour(id, medium);
            const g = gramsOf(id, sdm[id]);
            const ml = mlOf(id, sdm[id]);
            const cg = coarseG(id, cfg, sim);
            const state =
              b.larut > 0 && b.kasar === 0
                ? cg > 0.05
                  ? `${num(sim.dissolved[id], 0)} g larut · ${num(cg, 0)} g belum larut`
                  : MATS[id].tint && ml > 0
                    ? 'bercampur sempurna'
                    : 'larut seluruhnya'
                : b.koloid > 0 && b.kasar === 0
                  ? 'tersebar sebagai koloid'
                  : b.cairan
                    ? b.arah === 'apung'
                      ? 'tidak bercampur · mengapung'
                      : 'tidak bercampur · tenggelam'
                    : b.larut > 0
                      ? 'sebagian larut · ampas mengendap'
                      : b.koloid > 0
                        ? 'tidak larut · sebagian halus melayang'
                        : 'tidak larut · mengendap';
            return (
              <div key={id} className={`flex items-start gap-2 rounded-lg px-2 py-1.5 ring-1 ${active === id ? 'bg-cyan-50 ring-cyan-200' : 'bg-white ring-slate-100'}`}>
                <button type="button" onClick={() => setActive(id)} className="min-w-0 flex-1 text-left">
                  <span className="flex items-center gap-1.5 font-semibold text-slate-800">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: MATS[id].color }} />
                    {MATS[id].nama}
                    <span className="ml-auto tabular-nums text-slate-700">
                      {fmtSdm(sdm[id])} sdm · {ml > 0 ? `${num(ml, 0)} mL` : `${num(g, g < 10 ? 1 : 0)} g`}
                    </span>
                  </span>
                  <span className="block text-[11px] text-slate-500">{state}</span>
                </button>
                <button type="button" title={`Keluarkan ${MATS[id].nama.toLowerCase()}`} onClick={() => removeMat(id)} className="mt-0.5 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
          <p className="px-1 pt-0.5 text-[11px] text-slate-500">Volume cairan: {num(liquidMl(cfg), 0)} mL dalam gelas kimia 400 mL.</p>
        </div>
      </Section>

      <TyndallSection laser={laser} laserH={laserH} sim={sim} medium={medium} sdm={sdm} />
      <SettleSection medium={medium} sdm={sdm} sim={sim} />

      <Section title="Larutan · Koloid · Suspensi">
        <table className="w-full text-[11px] leading-snug text-slate-600">
          <thead>
            <tr className="text-left text-slate-500">
              <th className="pb-1 font-semibold" />
              <th className="pb-1 font-bold" style={{ color: KIND_COLOR.homogen }}>
                Larutan
              </th>
              <th className="pb-1 font-bold" style={{ color: KIND_COLOR.koloid }}>
                Koloid
              </th>
              <th className="pb-1 font-bold" style={{ color: KIND_COLOR.heterogen }}>
                Suspensi
              </th>
            </tr>
          </thead>
          <tbody>
            {[
              ['Partikel', '< 1 nm', '1–100 nm', '> 100 nm'],
              ['Tampak', 'bening', 'keruh merata', 'keruh'],
              ['Didiamkan', 'tetap', 'tetap', 'mengendap'],
              ['Senter', 'tak terlihat', 'berkas terlihat', 'terhambur'],
              ['Contoh', 'air gula', 'susu', 'air pasir'],
            ].map((r) => (
              <tr key={r[0]} className="border-t border-slate-100">
                <td className="py-1 pr-1 font-semibold text-slate-500">{r[0]}</td>
                <td className="py-1 pr-1">{r[1]}</td>
                <td className="py-1 pr-1">{r[2]}</td>
                <td className="py-1">{r[3]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </>
  );
};

const TakaranSection: React.FC<{ active: MatId; medium: Medium; sdm: Record<MatId, number>; sim: Sim }> = ({ active, medium, sdm, sim }) => {
  const info = MATS[active];
  const n = sdm[active];
  const sat = saturation(active, medium, n);
  const capG = capGrams(active, medium);
  const liquid = mlOf(active, 1) > 0;
  const dissolvedNow = sim.dissolved[active];
  const finiteCap = Number.isFinite(capG) && capG > 0;
  const capSdm = finiteCap ? capG / gramsOf(active, 1) : 0;
  const conc = (dissolvedNow / 200) * 100;
  return (
    <Section title="Takaran & Konsentrasi" accent={info.color}>
      <div className="mb-2 flex flex-wrap gap-1">
        {MAT_IDS.map((id) => (
          <Chip key={id} active={active === id} color={MATS[id].color} onClick={() => setActive(id)} className="!px-2 !py-1 !text-[11px]">
            {MATS[id].nama}
          </Chip>
        ))}
      </div>
      <p className="mb-1 text-[11px] text-slate-500">{info.komposisi}</p>
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={0}
          max={info.maxSdm}
          step={0.5}
          value={n}
          onChange={(e) => setSdm(active, Number(e.target.value))}
          className="h-1.5 flex-1 cursor-pointer"
          style={{ accentColor: info.color }}
          aria-label={`Takaran ${info.nama}`}
        />
        <NumberInput value={n} onChange={(v) => setSdm(active, v)} ariaLabel="sendok makan" width="w-14" />
        <span className="text-xs font-semibold text-slate-500">sdm</span>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        {liquid ? `${num(mlOf(active, n), 0)} mL` : `${num(gramsOf(active, n), 1)} g`} {info.nama.toLowerCase()} dalam 200 mL {MEDIA[medium].nama.toLowerCase()} · 1 sdm ={' '}
        {liquid ? '15 mL' : `${num(gramsOf(active, 1), 1)} g`}
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-slate-50 px-2 py-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Terlarut</div>
          <div className="text-base font-bold tabular-nums text-slate-900">
            {num(conc, conc < 10 ? 1 : 0)} <span className="text-xs font-semibold text-slate-500">g/100 mL</span>
          </div>
        </div>
        <div className="rounded-xl bg-slate-50 px-2 py-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Status</div>
          <div className="pt-0.5">
            <StatusBadge tone={SAT_TONE[sat.status]}>{sat.status}</StatusBadge>
          </div>
        </div>
      </div>
      {finiteCap && (
        <div className="mt-2">
          <div className="relative h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.min(100, (dissolvedNow / capG) * 100)}%`, background: info.color }} />
            {sat.solubleG > capG && <div className="absolute inset-y-0 right-0 bg-red-200" style={{ width: '4%' }} />}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-slate-500">
            <span>
              {num(dissolvedNow, 0)} g dari maks. {num(capG, 0)} g larut
            </span>
            <span>jenuh ≈ {num(capSdm, 1)} sdm</span>
          </div>
          {sat.excessG > 0 && <p className="mt-1 text-xs font-semibold text-red-700">Kelebihan {num(sat.excessG, 0)} g tidak dapat larut → mengendap sebagai kristal.</p>}
          {dissolvedNow + 0.5 < sat.eqDissolvedG && <p className="mt-1 text-[11px] text-amber-700">Masih melarut… aduk agar lebih cepat larut.</p>}
        </div>
      )}
      <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-[11px] leading-snug text-amber-900">
        Asumsi: suhu ruang 25 °C, 200 mL air. Kelarutan garam ≈ 36 g/100 mL (± 72 g), gula ≈ 200 g/100 mL (± 400 g). Zat terlarut tidak saling memengaruhi; volume zat padat diabaikan. Dalam minyak, garam & gula tidak larut.
      </p>
    </Section>
  );
};

const TyndallSection: React.FC<{ laser: boolean; laserH: number; sim: Sim; medium: Medium; sdm: Record<MatId, number> }> = ({ laser, laserH, sim, medium, sdm }) => {
  if (!laser)
    return (
      <Section title="Uji Senter Tyndall" accent="#dc2626">
        <p className="text-xs text-slate-600">Nyalakan senter laser (dock atau ketuk senter di meja), lalu seret naik-turun untuk menyinari bagian cairan yang berbeda.</p>
      </Section>
    );
  const r = tyndall({ medium, sdm }, sim, laserH);
  const tone = r.verdict === 'larutan' ? 'info' : r.verdict === 'koloid' ? 'warn' : 'bad';
  return (
    <Section title="Uji Senter Tyndall" accent="#dc2626">
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <StatusBadge tone={tone}>{r.where === 'endapan' ? 'Terhalang endapan' : TYNDALL_LABEL[r.verdict]}</StatusBadge>
        <span className="text-[11px] text-slate-500">berkas melewati {r.where}</span>
      </div>
      <p className="text-xs text-slate-700">{r.text}</p>
      <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
        <Meter label="Hamburan (jalur terlihat)" v={r.glow} color="#db2777" />
        <Meter label="Cahaya tembus" v={r.transmit} color="#0284c7" />
      </div>
    </Section>
  );
};

const Meter: React.FC<{ label: string; v: number; color: string }> = ({ label, v, color }) => (
  <div>
    <div className="mb-0.5 flex justify-between text-slate-500">
      <span>{label}</span>
      <span className="font-bold tabular-nums text-slate-700">{Math.round(v * 100)}%</span>
    </div>
    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full" style={{ width: `${Math.round(v * 100)}%`, background: color }} />
    </div>
  </div>
);

const SettleSection: React.FC<{ medium: Medium; sdm: Record<MatId, number>; sim: Sim }> = ({ medium, sdm, sim }) => {
  const cfg = { medium, sdm };
  const rows = MAT_IDS.filter((id) => sdm[id] > 0 && coarseG(id, cfg, sim) > 0.05);
  return (
    <Section title="Timer Pengendapan" accent="#0f766e" right={<span className="text-xs font-bold tabular-nums text-slate-700">{fmtTime(sim.t)}</span>}>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-600">Tidak ada butiran kasar atau cairan tak bercampur — tidak ada yang mengendap atau memisah.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((id) => {
            const b = behaviour(id, medium);
            const done = 1 - sim.susp[id];
            const verb = b.cairan ? (b.arah === 'apung' ? 'memisah ke atas' : 'memisah ke bawah') : b.arah === 'apung' ? 'mengapung' : 'mengendap';
            return (
              <div key={id}>
                <div className="mb-0.5 flex justify-between text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-700">
                    {MATS[id].nama} {verb}
                  </span>
                  <span className="tabular-nums">
                    {Math.round(done * 100)}% · ± {fmtDur(settleTime95(id, medium))}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full" style={{ width: `${Math.round(done * 100)}%`, background: MATS[id].color }} />
                </div>
              </div>
            );
          })}
          <p className="text-[11px] text-slate-500">Persen = bagian butiran yang sudah turun / naik; “±” = perkiraan waktu hingga 95% terpisah. Percepat dengan Timer 10× / 60×.</p>
        </div>
      )}
    </Section>
  );
};

const fmtDur = (s: number) => (s < 60 ? `${Math.round(s)} detik` : s < 3600 ? `${Math.round(s / 60)} menit` : `${num(s / 3600, 1)} jam`);

/* ------------------------------------------------------------------ dock */

export const CampuranDock: React.FC = () => {
  const stirUntil = useCampuran((s) => s.stirUntil);
  const speed = useCampuran((s) => s.speed);
  const laser = useCampuran((s) => s.laser);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!stirUntil) return;
    const id = setTimeout(() => tick((v) => v + 1), Math.max(0, stirUntil - performance.now()) + 30);
    return () => clearTimeout(id);
  }, [stirUntil]);
  const stirring = stirUntil > performance.now();
  return (
    <>
      <DockButton onClick={toggleStir} active={stirring} title="Aduk campuran selama 4 detik">
        <RefreshCw className={`h-4 w-4 ${stirring ? 'animate-spin' : ''}`} />
        {stirring ? 'Mengaduk…' : 'Aduk'}
      </DockButton>
      <span className="mx-0.5 h-6 w-px bg-slate-200" />
      <span className="flex items-center gap-1 pl-1 text-xs font-semibold text-slate-500">
        <Timer className="h-4 w-4" />
        Timer
      </span>
      {([1, 10, 60] as Speed[]).map((v) => (
        <DockButton key={v} active={speed === v} onClick={() => setSpeed(v)} title={`Waktu berjalan ${v}× lebih cepat`}>
          {v}×
        </DockButton>
      ))}
      <span className="mx-0.5 h-6 w-px bg-slate-200" />
      <DockButton active={laser} onClick={toggleLaser} title="Sinari gelas dengan senter laser (efek Tyndall)">
        <Flashlight className="h-4 w-4" />
        Uji Senter Tyndall
      </DockButton>
      <DockButton onClick={emptyBeaker} title="Buang isi gelas dan isi ulang 200 mL medium">
        <Trash2 className="h-4 w-4" />
        Kosongkan
      </DockButton>
      <DockButton primary onClick={recordObservation} title="Catat pengamatan ke Tabel Data">
        <ClipboardPlus className="h-4 w-4" />
        Catat ke Tabel
      </DockButton>
    </>
  );
};
