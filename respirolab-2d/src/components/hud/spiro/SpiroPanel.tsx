import React, { useState } from 'react';
import {
  Activity as ActivityIcon,
  Armchair,
  ArrowDown,
  ArrowUp,
  Check,
  Footprints,
  Hand,
  ImageDown,
  Minus,
  Pause,
  Play,
  RotateCcw,
  Save,
  Table2,
  TimerReset,
  Wind,
} from 'lucide-react';
import {
  STOPWATCH_S,
  clearSpiro,
  currentRate,
  freqCanSave,
  freqResult,
  measuredVolumes,
  resetStopwatch,
  runTest,
  saveFreq,
  saveSpiro,
  setAutoCount,
  setFactor,
  setProfile,
  setSpiro,
  tapBreath,
  toggleStopwatch,
  useSpiro,
  type Speed,
  type SubLab,
} from '../../../store/spiroStore';
import { ACTIVITY_LABEL, useRecords, type Activity, type AgeGroup, type Posture, type Sex } from '../../../store/recordsStore';
import { setUi } from '../../../store/uiStore';
import { AGE_LABEL, PROFILES, TESTS, fmtId, interpretSpiro, profileById, totalCapacity, vitalCapacity, type TestId } from '../../../math/spiro';
import { exportSpirogramPng } from '../../scenes/spiro/exportPng';
import { SPIRO_COLORS } from '../../scenes/spiro/Spirogram';
import { KatexMath } from '../KatexMath';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { FreqChart } from './FreqChart';

/* ============================================================================
 * Modul 2 — Lab Frekuensi & Spirometer Sederhana: sub-lab nav, inspector, dock.
 * ========================================================================== */

const SUBS: Array<{ id: SubLab; label: string }> = [
  { id: 'freq', label: '2A Frekuensi Napas' },
  { id: 'spiro', label: '2B Spirometer' },
];

export const SpiroNav: React.FC = () => {
  const sub = useSpiro((s) => s.sub);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {SUBS.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => setSpiro({ sub: s.id })}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${sub === s.id ? 'bg-rose-600 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {s.label}
        </button>
      ))}
    </div>
  );
};

export const SpiroPanel: React.FC = () => {
  const sub = useSpiro((s) => s.sub);
  return sub === 'freq' ? <FreqPanel /> : <SpiroTestPanel />;
};

export const SpiroDock: React.FC = () => {
  const sub = useSpiro((s) => s.sub);
  return sub === 'freq' ? <FreqDock /> : <SpiroTestDock />;
};

/* ================================================================== 2A == */

const ACTIVITIES: Array<{ k: Activity; icon: React.ReactNode; desc: string; color: string }> = [
  { k: 'istirahat', icon: <Armchair className="h-4 w-4" />, desc: 'Duduk tenang ±5 menit', color: '#0ea5e9' },
  { k: 'bergerak', icon: <Footprints className="h-4 w-4" />, desc: 'Berjalan santai', color: '#14b8a6' },
  { k: 'olahraga', icon: <ActivityIcon className="h-4 w-4" />, desc: 'Tepat setelah berlari 5 menit', color: '#f97316' },
];
const AGES: AgeGroup[] = ['anak', 'remaja', 'dewasa'];
const POSTURES: Array<{ k: Posture; label: string }> = [
  { k: 'berbaring', label: 'Berbaring' },
  { k: 'duduk', label: 'Duduk' },
  { k: 'berdiri', label: 'Berdiri' },
];
const SEXES: Array<{ k: Sex; label: string }> = [
  { k: 'laki-laki', label: 'Laki-laki' },
  { k: 'perempuan', label: 'Perempuan' },
];

const Toggle: React.FC<{ on: boolean; onChange: (v: boolean) => void; label: string }> = ({ on, onChange, label }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-center justify-between gap-2 rounded-xl px-1 py-1 text-left">
    <span className="text-[13px] font-semibold text-slate-700">{label}</span>
    <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? 'bg-rose-600' : 'bg-slate-300'}`}>
      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
    </span>
  </button>
);

const signed = (v: number) => (Math.abs(v) < 0.05 ? '0' : `${v > 0 ? '+' : '−'}${fmtId(Math.abs(v), Math.abs(v) % 1 > 0.05 ? 1 : 0)}`);

const FreqPanel: React.FC = () => {
  const s = useSpiro((x) => x);
  const freq = useRecords((r) => r.freq);
  const rate = currentRate(s);
  const result = freqResult(s);
  const canSave = freqCanSave(s);
  const feverish = s.tempC >= 37.5;

  return (
    <>
      <Section title="Kondisi aktivitas" accent="#f97316">
        <div className="space-y-1.5">
          {ACTIVITIES.map((a) => {
            const on = s.activity === a.k;
            return (
              <button
                key={a.k}
                type="button"
                onClick={() => setFactor({ activity: a.k })}
                className={`flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition ${on ? 'bg-white ring-2' : 'hover:bg-slate-50'}`}
                style={on ? ({ '--tw-ring-color': a.color } as React.CSSProperties) : undefined}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: a.color }}>
                  {a.icon}
                </span>
                <span>
                  <span className="block text-[13px] font-bold text-slate-800">{ACTIVITY_LABEL[a.k]}</span>
                  <span className="block text-[11px] text-slate-500">{a.desc}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Faktor pengaruh" accent="#7c3aed">
        <div className="space-y-3">
          <div>
            <p className="mb-1 text-[11px] font-bold text-slate-500">Usia</p>
            <div className="flex flex-wrap gap-1">
              {AGES.map((a) => (
                <Chip key={a} active={s.age === a} color="#7c3aed" onClick={() => setFactor({ age: a })} title={AGE_LABEL[a]}>
                  {a[0].toUpperCase() + a.slice(1)}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-bold text-slate-500">Jenis kelamin</p>
            <div className="flex flex-wrap gap-1">
              {SEXES.map((x) => (
                <Chip key={x.k} active={s.sex === x.k} color="#7c3aed" onClick={() => setFactor({ sex: x.k })}>
                  {x.label}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <p className="text-[11px] font-bold text-slate-500">Suhu tubuh</p>
              <span className={`text-sm font-bold tabular-nums ${feverish ? 'text-red-600' : 'text-slate-800'}`}>
                {fmtId(s.tempC, 1)} °C {feverish ? '· demam' : '· normal'}
              </span>
            </div>
            <input
              type="range"
              min={36}
              max={40}
              step={0.1}
              value={s.tempC}
              onChange={(e) => setFactor({ tempC: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer"
              style={{ accentColor: feverish ? '#dc2626' : '#0ea5e9' }}
              aria-label="Suhu tubuh"
            />
            <div className="mt-1 flex gap-1">
              <Chip active={Math.abs(s.tempC - 36.5) < 0.05} color="#0ea5e9" onClick={() => setFactor({ tempC: 36.5 })}>
                Normal 36,5 °C
              </Chip>
              <Chip active={Math.abs(s.tempC - 39) < 0.05} color="#dc2626" onClick={() => setFactor({ tempC: 39 })}>
                Demam 39 °C
              </Chip>
            </div>
          </div>
          <div>
            <p className="mb-1 text-[11px] font-bold text-slate-500">Posisi tubuh</p>
            <div className="flex flex-wrap gap-1">
              {POSTURES.map((p) => (
                <Chip key={p.k} active={s.posture === p.k} color="#7c3aed" onClick={() => setFactor({ posture: p.k })}>
                  {p.label}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <Section title="Mengapa?" accent="#0ea5e9" right={<StatusBadge tone="info">≈ {rate.bpm} napas/menit</StatusBadge>}>
        <ul className="space-y-1.5">
          {rate.factors.map((f) => {
            const up = f.key !== 'usia' && f.delta > 0.05;
            const down = f.key !== 'usia' && f.delta < -0.05;
            return (
              <li key={f.key} className="flex gap-2 rounded-xl bg-slate-50 p-2">
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    f.key === 'usia' ? 'bg-slate-800 text-white' : up ? 'bg-red-100 text-red-600' : down ? 'bg-sky-100 text-sky-600' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {f.key === 'usia' ? <Wind className="h-3 w-3" /> : up ? <ArrowUp className="h-3 w-3" /> : down ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[12px] font-bold text-slate-800">{f.label}</span>
                    <span className="text-[12px] font-bold tabular-nums text-slate-700">{f.key === 'usia' ? `dasar ${fmtId(f.delta)}` : signed(f.delta)}</span>
                  </span>
                  <span className="block text-[11px] leading-snug text-slate-600">{f.text}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[11px] leading-snug text-slate-500">
          Pusat pernapasan di otak (medula oblongata) mempercepat napas bila kadar CO₂ darah naik, misalnya saat otot bekerja keras atau tubuh demam.
        </p>
      </Section>

      <Section title="Pengukuran 60 detik" accent="#16a34a">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-50 p-2">
            <p className="text-[10px] font-bold uppercase text-slate-500">Waktu</p>
            <p className="text-lg font-bold tabular-nums text-slate-900">{fmtId(Math.min(STOPWATCH_S, s.swElapsed), 0)} s</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-2">
            <p className="text-[10px] font-bold uppercase text-slate-500">Hitungan</p>
            <p className="text-lg font-bold tabular-nums text-slate-900">{s.count}</p>
          </div>
          <div className="rounded-xl bg-green-50 p-2">
            <p className="text-[10px] font-bold uppercase text-green-700">napas/mnt</p>
            <p className="text-lg font-bold tabular-nums text-green-800">{s.swElapsed >= 10 && s.count > 0 ? result : '—'}</p>
          </div>
        </div>
        <div className="mt-2">
          <Toggle on={s.autoCount} onChange={setAutoCount} label="Penghitung otomatis" />
        </div>
        <p className="mt-1 text-[11px] leading-snug text-slate-500">
          {s.autoCount
            ? 'Setiap kali dada naik penuh, hitungan bertambah sendiri.'
            : 'Ketuk “Hitung Napas” (atau tombol Spasi / dada subjek) setiap kali dada naik.'}
        </p>
        <button
          type="button"
          disabled={!canSave}
          onClick={saveFreq}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {s.freqSaved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {s.freqSaved ? 'Tersimpan di Tabel Data' : 'Simpan hasil ke Tabel Data'}
        </button>
      </Section>

      <Section
        title="Grafik frekuensi"
        accent="#f97316"
        right={
          <button type="button" onClick={() => setUi({ dataOpen: true, legendOpen: false })} className="flex items-center gap-1 rounded-lg px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100">
            <Table2 className="h-3.5 w-3.5" /> Tabel
          </button>
        }
      >
        {freq.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-2 text-[12px] text-slate-500">Belum ada hasil tersimpan. Ukur tiap kondisi aktivitas, lalu bandingkan rata-ratanya di sini.</p>
        ) : (
          <>
            <FreqChart records={freq} />
            <p className="text-[11px] leading-snug text-slate-500">Batang = rata-rata napas/menit; titik = tiap pengukuran.</p>
          </>
        )}
      </Section>
    </>
  );
};

const SPEEDS: Speed[] = [1, 2, 4];

const FreqDock: React.FC = () => {
  const running = useSpiro((s) => s.swRunning);
  const elapsed = useSpiro((s) => s.swElapsed);
  const speed = useSpiro((s) => s.speed);
  const auto = useSpiro((s) => s.autoCount);
  const canSave = useSpiro(freqCanSave);
  const saved = useSpiro((s) => s.freqSaved);
  return (
    <>
      <DockButton primary onClick={toggleStopwatch}>
        {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        {running ? 'Jeda' : elapsed > 0 && elapsed < STOPWATCH_S ? 'Lanjutkan' : 'Mulai Stopwatch'}
      </DockButton>
      <DockButton onClick={resetStopwatch} title="Ulang stopwatch">
        <TimerReset className="h-4 w-4" />
        Ulang
      </DockButton>
      <span className="mx-0.5 h-6 w-px bg-slate-200" />
      <button
        type="button"
        disabled={!running || auto}
        onClick={tapBreath}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-orange-500 px-3 py-2 text-xs font-bold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Hand className="h-4 w-4" />
        Hitung Napas
      </button>
      <span className="mx-0.5 h-6 w-px bg-slate-200" />
      <div className="flex items-center gap-0.5 rounded-xl bg-slate-100 p-0.5">
        {SPEEDS.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setSpiro({ speed: v })}
            className={`rounded-lg px-2 py-1.5 text-xs font-bold transition ${speed === v ? 'bg-violet-600 text-white' : 'text-slate-600 hover:bg-white'}`}
            title={`Kecepatan ${v}×`}
          >
            {v}×
          </button>
        ))}
      </div>
      <DockButton active={auto} onClick={() => setAutoCount(!auto)} title="Penghitung otomatis">
        <Wind className="h-4 w-4" />
        Otomatis
      </DockButton>
      <DockButton disabled={!canSave} onClick={saveFreq}>
        {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
        {saved ? 'Tersimpan' : 'Simpan'}
      </DockButton>
    </>
  );
};

/* ================================================================== 2B == */

const TEST_SHORT: Record<TestId, string> = { vt: 'VT', vci: 'VCI', vce: 'VCE', vr: 'VR' };

const RangeBar: React.FC<{ kv: number; lo: number; hi: number; color: string }> = ({ kv, lo, hi, color }) => {
  const max = Math.max(hi * 1.25, kv * 1.05);
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <div className="mt-2">
      <div className="relative h-3 rounded-full bg-slate-100">
        <div className="absolute inset-y-0 rounded-full bg-green-200" style={{ left: pct(lo), width: `calc(${pct(hi)} - ${pct(lo)})` }} />
        <div className="absolute -top-1 h-5 w-1.5 -translate-x-1/2 rounded-full ring-2 ring-white" style={{ left: pct(kv), background: color }} />
      </div>
      <div className="mt-1 flex justify-between text-[10px] font-semibold text-slate-500">
        <span>0</span>
        <span>
          normal {fmtId(lo)}–{fmtId(hi)} mL
        </span>
        <span>{fmtId(Math.round(max / 100) * 100)}</span>
      </div>
    </div>
  );
};

const SpiroTestPanel: React.FC = () => {
  const profileId = useSpiro((s) => s.profile);
  const measured = useSpiro((s) => s.measured);
  const test = useSpiro((s) => s.test);
  const saved = useSpiro((s) => s.spiroSaved);
  const [exporting, setExporting] = useState(false);
  const profile = profileById(profileId);
  const v = measuredVolumes(measured);
  const interp = v ? interpretSpiro(profile, v) : null;
  const n = (k: TestId) => (measured[k] !== undefined ? fmtId(measured[k]!) : `\\text{${TEST_SHORT[k]}}`);
  const kvKnown = measured.vt !== undefined && measured.vci !== undefined && measured.vce !== undefined;
  const kv = kvKnown ? vitalCapacity({ vt: measured.vt!, vci: measured.vci!, vce: measured.vce! }) : null;

  return (
    <>
      <Section title="Profil subjek" accent="#e11d48">
        <div className="grid grid-cols-2 gap-1.5">
          {PROFILES.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={!!test}
              onClick={() => setProfile(p.id)}
              title={p.desc}
              className={`rounded-xl px-2 py-1.5 text-left text-[12px] font-semibold transition disabled:opacity-50 ${
                profileId === p.id ? 'bg-rose-600 text-white shadow-sm' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {p.short}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-600">
          <b>{profile.label}.</b> {profile.desc} Frekuensi napas istirahat ±{profile.bpm} napas/menit.
        </p>
      </Section>

      <Section title="Uji napas" accent="#0ea5e9">
        <div className="space-y-1.5">
          {TESTS.map((t, i) => {
            const val = measured[t.id];
            const running = test === t.id;
            return (
              <button
                key={t.id}
                type="button"
                disabled={!!test}
                onClick={() => runTest(t.id)}
                className={`flex w-full items-center gap-2 rounded-xl p-2 text-left transition disabled:cursor-not-allowed ${running ? 'bg-rose-50 ring-1 ring-rose-300' : 'hover:bg-slate-50'}`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white" style={{ background: SPIRO_COLORS[t.id] }}>
                  {val !== undefined ? <Check className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold text-slate-800">{t.label}</span>
                  <span className="block text-[11px] text-slate-500">{t.measures}</span>
                </span>
                <span className="text-[13px] font-bold tabular-nums text-slate-800">{running ? '…' : val !== undefined ? `${fmtId(val)} mL` : ''}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 rounded-xl bg-violet-50 p-2 text-[11px] leading-snug text-violet-800">
          VR tidak dapat diukur dengan botol: udara ini selalu tertinggal di paru-paru agar alveolus tidak mengempis. Nilainya diambil dari pengukuran laboratorium.
        </p>
      </Section>

      <Section title="Rumus kapasitas" accent="#e11d48">
        <div className="space-y-2 text-[13px] text-slate-800">
          <div className="overflow-x-auto">
            <KatexMath tex={`\\text{KV} = \\text{VT} + \\text{VCI} + \\text{VCE}`} />
          </div>
          {kvKnown && (
            <div className="overflow-x-auto rounded-lg bg-rose-50 px-2 py-1">
              <KatexMath tex={`\\text{KV} = ${n('vt')} + ${n('vci')} + ${n('vce')} = \\mathbf{${fmtId(kv!)}}\\ \\text{mL}`} />
            </div>
          )}
          <div className="overflow-x-auto">
            <KatexMath tex={`\\text{KTP} = \\text{KV} + \\text{VR}`} />
          </div>
          {v && (
            <div className="overflow-x-auto rounded-lg bg-slate-100 px-2 py-1">
              <KatexMath tex={`\\text{KTP} = ${fmtId(kv!)} + ${fmtId(v.vr)} = \\mathbf{${fmtId(totalCapacity(v))}}\\ \\text{mL}`} />
            </div>
          )}
        </div>
      </Section>

      <Section title="Interpretasi fungsi paru" accent="#16a34a" right={interp ? <StatusBadge tone={interp.tone}>{interp.badge}</StatusBadge> : undefined}>
        {interp && v ? (
          <>
            <p className="text-[12px] font-bold leading-snug text-slate-800">{interp.summary}</p>
            <RangeBar kv={vitalCapacity(v)} lo={profile.kvRange[0]} hi={profile.kvRange[1]} color={SPIRO_COLORS.kv} />
            <p className="mt-2 text-[12px] leading-snug text-slate-600">{interp.detail}</p>
          </>
        ) : (
          <p className="text-[12px] leading-snug text-slate-500">Lakukan keempat uji napas untuk menghitung KV dan KTP, lalu bandingkan dengan rentang normal {profile.refGroup}.</p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!v || saved}
            onClick={saveSpiro}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-2 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {saved ? 'Tersimpan' : 'Simpan percobaan'}
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={async () => {
              setExporting(true);
              await exportSpirogramPng();
              setExporting(false);
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-2 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
          >
            <ImageDown className="h-4 w-4" />
            Ekspor PNG
          </button>
        </div>
      </Section>
    </>
  );
};

const SpiroTestDock: React.FC = () => {
  const test = useSpiro((s) => s.test);
  const measured = useSpiro((s) => s.measured);
  const saved = useSpiro((s) => s.spiroSaved);
  const complete = measuredVolumes(measured) !== null;
  return (
    <>
      {TESTS.map((t) => (
        <DockButton key={t.id} active={test === t.id} disabled={!!test && test !== t.id} onClick={() => runTest(t.id)} title={`${t.label} → ${t.measures}`}>
          {measured[t.id] !== undefined ? <Check className="h-4 w-4" style={{ color: SPIRO_COLORS[t.id] }} /> : <Wind className="h-4 w-4" style={{ color: SPIRO_COLORS[t.id] }} />}
          {t.label}
        </DockButton>
      ))}
      <span className="mx-0.5 h-6 w-px bg-slate-200" />
      <DockButton primary disabled={!complete || saved} onClick={saveSpiro}>
        {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
        {saved ? 'Tersimpan' : 'Simpan'}
      </DockButton>
      <DockButton onClick={() => void exportSpirogramPng()} title="Ekspor spirogram sebagai PNG">
        <ImageDown className="h-4 w-4" />
        PNG
      </DockButton>
      <DockButton disabled={!!test} onClick={clearSpiro} title="Hapus hasil uji & kurva">
        <RotateCcw className="h-4 w-4" />
        Ulangi
      </DockButton>
    </>
  );
};
