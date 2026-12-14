import React from 'react';
import { Activity, Download, ImageDown, OctagonX, Pill, Repeat, Sprout } from 'lucide-react';
import { DockButton, Section, StatusBadge } from '../ui';
import { STEPS, doActivity, expose, getMekanisme, goStep, repeatUses, setMekanisme, stateOf, stopExposure, useMekanisme, type PartId } from '../../../store/mekanismeStore';
import { ACTIVITIES, PHENOMENA, feltPerUse } from '../../../science/mekanisme';
import { downloadCsv, downloadStagePng } from '../../../store/exportData';

/* ============================================================================
 * Modul 1 HUD: sub-mode tabs (nav), inspector (state bars, dopamine /
 * tolerance charts, the 3 phenomena, part details), dock (activity vs
 * exposure, dose, repeat, stop = withdrawal test; 1B timeline).
 * ========================================================================== */

const PARTS: Record<PartId, { title: string; text: string }> = {
  prasinaps: { title: 'Neuron prasinapsis', text: 'Ujung akson neuron pengirim. Saat ada rangsang (mis. aktivitas menyenangkan), vesikel di dalamnya melebur dengan membran dan melepas dopamin ke celah sinapsis.' },
  vesikel: { title: 'Vesikel', text: 'Kantong kecil penyimpan neurotransmiter dopamin. Zat seperti sabu memaksa isi vesikel keluar terus-menerus sehingga persediaan alami terkuras.' },
  celah: { title: 'Celah sinapsis', text: 'Ruang sempit (± 20 nm) antara dua neuron. Di sini dopamin "menyeberang" dari pengirim ke penerima. Zat adiktif membuat dopamin menumpuk di celah ini jauh di atas normal.' },
  reseptor: { title: 'Reseptor dopamin', text: 'Protein penerima pada neuron pascasinapsis. Dopamin yang menempel memicu sinyal listrik baru. Paparan berlebih membuat jumlah reseptor dikurangi (down-regulation) → toleransi.' },
  transporter: { title: 'Transporter dopamin', text: 'Pompa daur ulang yang menyedot dopamin kembali ke neuron pengirim agar sinyal berhenti tepat waktu. Kokain dan sabu menghambat/membalik pompa ini (ikon gembok).' },
  pascasinaps: { title: 'Neuron pascasinapsis', text: 'Neuron penerima. Semakin banyak reseptor yang aktif, semakin kuat sinyal "rasa senang" yang diteruskan ke jalur penghargaan otak.' },
  jalur: { title: 'Jalur penghargaan (reward pathway)', text: 'Jalur dopamin dari VTA di otak tengah ke nukleus akumbens dan korteks prefrontal. Jalur ini membuat kita ingin mengulang hal yang bermanfaat (makan, belajar, berteman). Zat adiktif "membajak" jalur ini.' },
};

function Tabs<T extends string>({ value, tabs, onChange }: { value: T; tabs: Array<{ id: T; label: string }>; onChange: (v: T) => void }) {
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${value === t.id ? 'bg-teal-700 text-white shadow' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const MekanismeNav: React.FC = () => {
  const sub = useMekanisme((s) => s.sub);
  return (
    <Tabs
      value={sub}
      onChange={(v) => setMekanisme({ sub: v })}
      tabs={[
        { id: '1a', label: '1A · Celah Sinapsis & Dopamin' },
        { id: '1b', label: '1B · Siklus Adiksi' },
      ]}
    />
  );
};

const Bar: React.FC<{ label: string; value: number; max: number; color: string; text: string; normal?: number }> = ({ label, value, max, color, text, normal }) => (
  <div>
    <div className="mb-1 flex justify-between text-xs font-semibold text-slate-700">
      <span>{label}</span>
      <span className="tabular-nums">{text}</span>
    </div>
    <div className="relative h-2 rounded-full bg-slate-200">
      <div className="h-2 rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: color }} />
      {normal !== undefined && <div className="absolute -top-1 h-4 w-0.5 bg-slate-900" style={{ left: `${(normal / max) * 100}%` }} title="normal" />}
    </div>
  </div>
);

/** Small SVG chart: felt effect per use (bars) + dose needed (line), normal = 100 %. */
const ToleranceChart: React.FC<{ history: number[]; dose: number }> = ({ history, dose }) => {
  const ref = feltPerUse(dose, 30);
  const W = 290;
  const H = 130;
  const max = Math.max(1000, ...history);
  const y = (v: number) => H - 18 - (v / max) * (H - 30);
  const bw = (W - 30) / 30;
  return (
    <svg width={W} height={H} className="block">
      <line x1={26} y1={y(100)} x2={W} y2={y(100)} stroke="#0f172a" strokeDasharray="3 3" />
      <text x={24} y={y(100) + 3} textAnchor="end" fontSize={9} fill="#0f172a">
        100%
      </text>
      <text x={24} y={y(max) + 8} textAnchor="end" fontSize={9} fill="#64748b">
        {max}%
      </text>
      {ref.map((r, i) => (
        <rect key={i} x={28 + i * bw} y={y(r.felt)} width={bw - 2} height={H - 18 - y(r.felt)} rx={2} fill="#fdba74" opacity={0.35} />
      ))}
      {history.slice(-30).map((v, i) => (
        <rect key={i} x={28 + i * bw} y={y(v)} width={bw - 2} height={H - 18 - y(v)} rx={2} fill="#ea580c" />
      ))}
      <text x={28} y={H - 4} fontSize={9} fill="#64748b">
        pemakaian ke-1
      </text>
      <text x={W} y={H - 4} textAnchor="end" fontSize={9} fill="#64748b">
        ke-30
      </text>
    </svg>
  );
};

export const MekanismePanel: React.FC = () => {
  const st = useMekanisme((s) => s);
  const ns = stateOf(st);
  const activePhen = ns.phase === 'putus' ? 'putus' : ns.tolerance > 0.35 ? 'toleransi' : st.uses > 3 ? 'adiksi' : null;
  const part = st.part ? PARTS[st.part] : null;
  const act = ACTIVITIES.find((a) => a.id === st.activity);
  return (
    <>
      <Section
        title="Keadaan sinapsis"
        accent="#0d9488"
        right={
          ns.phase === 'paparan' ? <StatusBadge tone="warn">Paparan zat</StatusBadge> : ns.phase === 'putus' ? <StatusBadge tone="bad">Putus zat</StatusBadge> : <StatusBadge tone="good">Aktivitas sehat</StatusBadge>
        }
      >
        <div className="space-y-2.5">
          <Bar label="Kadar dopamin di celah" value={ns.dopamine} max={1000} normal={100} color={ns.dopamine > 150 ? '#ea580c' : '#2563eb'} text={`${Math.round(ns.dopamine)}%`} />
          <Bar label="Reseptor aktif (sensitivitas)" value={ns.receptors} max={8} color="#f59e0b" text={`${ns.receptors}/8 · ${Math.round(ns.sensitivity * 100)}%`} />
          <Bar label='Sinyal "rasa senang" diterima' value={ns.signal} max={1000} normal={100} color={ns.signal < 80 ? '#7c3aed' : ns.signal > 200 ? '#ea580c' : '#16a34a'} text={`${Math.round(ns.signal)}%`} />
          <Bar label="Dorongan memakai lagi (craving)" value={ns.craving} max={1} color="#b45309" text={`${Math.round(ns.craving * 100)}%`} />
          {ns.phase === 'putus' && <Bar label="Gejala putus zat" value={ns.withdrawal} max={1} color="#b91c1c" text={`${Math.round(ns.withdrawal * 100)}%`} />}
        </div>
        <p className="mt-2 text-[11px] leading-snug text-slate-600">
          {ns.phase === 'paparan'
            ? `Zat membanjiri celah: dopamin ± ${Math.round(ns.dopamine / 100)}× normal dan ${Math.round(ns.blocked * 100)}% transporter terhambat. Otak menganggap ini "hadiah besar" yang palsu.`
            : ns.phase === 'putus'
              ? 'Paparan dihentikan: dopamin alami di bawah normal dan reseptor masih sedikit, sehingga sinyal lemah → cemas, gelisah, gemetar, sulit konsentrasi. Reseptor pulih perlahan bila tetap bersih.'
              : act
                ? `${act.label}: ${act.note}`
                : 'Dopamin alami dilepas secukupnya lalu didaur ulang oleh transporter.'}
        </p>
      </Section>

      {part && (
        <Section title={part.title} accent="#14b8a6">
          <p className="text-xs leading-relaxed text-slate-700">{part.text}</p>
        </Section>
      )}

      <Section title="Efek terasa per pemakaian" accent="#ea580c">
        <ToleranceChart history={st.history} dose={st.dose} />
        <p className="mt-1 text-[11px] leading-snug text-slate-600">
          Batang oranye = pemakaian yang kamu simulasikan; bayangan = pola umum pada dosis yang sama. Untuk merasakan efek seperti awal kini butuh dosis <b>{ns.doseNeeded.toFixed(1)}×</b> lipat.
        </p>
      </Section>

      <Section title="3 fenomena kunci adiksi" accent="#7c3aed">
        <div className="space-y-2">
          {PHENOMENA.map((p) => (
            <div key={p.id} className={`rounded-xl border p-2 transition ${activePhen === p.id ? 'border-violet-400 bg-violet-50' : 'border-slate-200 bg-white/60'}`}>
              <div className="text-xs font-bold text-slate-900">{p.title}</div>
              <p className="mt-0.5 text-[11px] leading-snug text-slate-600">{p.text}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Catatan & ekspor" accent="#64748b">
        <p className="mb-2 text-[11px] text-slate-600">Pemakaian tersimulasi: {st.uses} kali{st.stopped ? ` · bersih ${st.cleanDays} hari` : ''}.</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              const s = getMekanisme();
              downloadCsv(
                'neurosafe-modul1-toleransi.csv',
                ['Pemakaian ke-', 'Efek terasa (% normal)'],
                s.history.map((v, i) => [i + 1, v]),
              );
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button type="button" onClick={() => downloadStagePng('neurosafe-modul1.png')} className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200">
            <ImageDown className="h-3.5 w-3.5" /> PNG
          </button>
        </div>
      </Section>
    </>
  );
};

export const MekanismeDock: React.FC = () => {
  const sub = useMekanisme((s) => s.sub);
  const exposed = useMekanisme((s) => s.exposed);
  const activity = useMekanisme((s) => s.activity);
  const dose = useMekanisme((s) => s.dose);
  const uses = useMekanisme((s) => s.uses);
  const step = useMekanisme((s) => s.step);
  if (sub === '1b')
    return (
      <>
        {STEPS.map((s, i) => (
          <DockButton key={s.id} active={step === s.id} onClick={() => goStep(s.id)}>
            <span className="opacity-60">{i + 1}</span> {s.label}
          </DockButton>
        ))}
      </>
    );
  return (
    <>
      <DockButton active={!exposed && !!activity} onClick={() => doActivity(activity ?? 'olahraga')} title="Pelepasan dopamin alami dari aktivitas sehat">
        <Sprout className="h-4 w-4" /> Aktivitas Sehat
      </DockButton>
      <DockButton active={exposed} onClick={expose} title="Satu kali paparan zat adiktif">
        <Pill className="h-4 w-4" /> Paparan Zat
      </DockButton>
      <label className="flex items-center gap-2 rounded-xl px-2 text-xs font-semibold text-slate-600" title="Kekuatan paparan zat adiktif">
        <Activity className="h-4 w-4 text-orange-600" />
        <input type="range" min={0.1} max={1} step={0.05} value={dose} onChange={(e) => setMekanisme({ dose: Number(e.target.value) })} className="w-24" style={{ accentColor: '#ea580c' }} />
        <span className="w-9 tabular-nums">{Math.round(dose * 100)}%</span>
      </label>
      <DockButton onClick={() => repeatUses(5)} title="Ulangi paparan 5 kali untuk mengamati toleransi">
        <Repeat className="h-4 w-4" /> Pakai Berulang ×5
      </DockButton>
      <DockButton primary disabled={uses === 0} onClick={stopExposure} title="Hentikan paparan mendadak">
        <OctagonX className="h-4 w-4" /> Hentikan Paparan (Uji Putus Zat)
      </DockButton>
    </>
  );
};
