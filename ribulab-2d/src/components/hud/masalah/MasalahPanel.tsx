import React from 'react';
import { BookOpen, Bus, FileDown, Hash, ImageDown, Library, PencilLine, RotateCcw, ShoppingBasket, Trash2, Wrench, Plus } from 'lucide-react';
import { storySpeech } from '../../../math/masalah';
import { LIMIT_TEXT, notify, resetModule, setUi } from '../../../store/uiStore';
import { formKeyOf, setFocus, setMasalah, setScenario, setStep, useMasalah, type ScenarioId, type Step } from '../../../store/masalahStore';
import { PHOTOS, SCENARIOS, dataItems, focusItem, storyOf } from '../../scenes/masalah/data';
import { printReportPdf, saveReportPng } from '../../scenes/masalah/report';
import { Chip, DockButton, Note, NumberField, Section, SpeakButton } from '../ui';
import { ColorNum, StoryText } from './StoryText';
import { FocusNote, ScenarioControls, ToolToggles } from './Controls';
import { ConclusionForm, ExportButton } from './Conclusion';

/* ============================================================================
 * Modul 4 HUD: scenario chips (nav), the inspector notebook page with the
 * 3-step Guided Sandbox (Pahami Data Cerita → Uji di Alat Bantu → Tulis
 * Kesimpulan & Simpan Laporan) and the dock (steps, Simpan PNG/PDF, Reset).
 * ========================================================================== */

const ICON: Record<ScenarioId, React.FC<{ className?: string }>> = {
  koperasi: ShoppingBasket,
  perpus: Library,
  antrean: Bus,
  pembuat: Hash,
  sendiri: PencilLine,
};

export const MasalahNav: React.FC = () => {
  const scenario = useMasalah((s) => s.scenario);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {SCENARIOS.map((sc) => {
        const Icon = ICON[sc.id];
        const on = sc.id === scenario;
        return (
          <button
            key={sc.id}
            type="button"
            title={sc.label}
            onClick={() => setScenario(sc.id)}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[13px] font-bold transition ${on ? 'text-white shadow' : 'text-slate-700 hover:bg-slate-100'}`}
            style={on ? { background: 'var(--mod)' } : undefined}
          >
            <Icon className="h-4 w-4" />
            {sc.short}
          </button>
        );
      })}
    </div>
  );
};

const STEPS: Array<{ id: Step; label: string; long: string; icon: React.FC<{ className?: string }> }> = [
  { id: 1, label: 'Pahami', long: 'Pahami Data Cerita', icon: BookOpen },
  { id: 2, label: 'Uji Alat', long: 'Uji di Alat Bantu', icon: Wrench },
  { id: 3, label: 'Simpulan', long: 'Tulis Kesimpulan', icon: PencilLine },
];

export const MasalahPanel: React.FC = () => {
  const step = useMasalah((s) => s.step);
  return (
    <>
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
        {STEPS.map((st) => {
          const on = st.id === step;
          return (
            <button key={st.id} type="button" onClick={() => setStep(st.id)} className={`flex min-h-11 flex-col items-center justify-center rounded-lg px-1 text-[12px] font-bold leading-tight transition ${on ? 'bg-white text-slate-900 shadow' : 'text-slate-500 hover:text-slate-800'}`}>
              <span className="flex items-center gap-1">
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold" style={on ? { background: 'var(--mod)', color: '#fff' } : { background: '#e2e0dd' }}>
                  {st.id}
                </span>
                {st.label}
              </span>
            </button>
          );
        })}
      </div>
      <h2 className="font-hand px-1 text-[19px] font-bold text-slate-900">
        <span className="hl">{STEPS[step - 1].long}</span>
      </h2>
      {step === 1 && <StepPahami />}
      {step === 2 && (
        <>
          <ToolToggles />
          <ScenarioControls />
          <FocusNote />
        </>
      )}
      {step === 3 && <ConclusionForm />}
      <div className="flex justify-between gap-2 pt-1">
        <Chip onClick={() => setStep(Math.max(1, step - 1) as Step)} disabled={step === 1} className="flex-1">
          ← Kembali
        </Chip>
        <Chip active onClick={() => setStep(Math.min(3, step + 1) as Step)} disabled={step === 3} className="flex-1">
          Lanjut →
        </Chip>
      </div>
    </>
  );
};

const StepPahami: React.FC = () => {
  const scenario = useMasalah((s) => s.scenario);
  const kopMode = useMasalah((s) => s.kopMode);
  const antMode = useMasalah((s) => s.antMode);
  const title = useMasalah((s) => storyOf(s).title);
  const story = useMasalah((s) => storyOf(s).story);
  const itemsKey = useMasalah((s) => JSON.stringify(dataItems(s)));
  const focus = useMasalah((s) => focusItem(s)?.id);
  const key = useMasalah((s) => formKeyOf(s));
  const items = JSON.parse(itemsKey) as ReturnType<typeof dataItems>;
  return (
    <>
      {scenario === 'koperasi' && (
        <div className="grid grid-cols-2 gap-1">
          <Chip active={kopMode === 'harga'} onClick={() => setMasalah({ kopMode: 'harga' })}>
            A. Uang Pas
          </Chip>
          <Chip active={kopMode === 'tabungan'} onClick={() => setMasalah({ kopMode: 'tabungan' })}>
            B. Tabungan
          </Chip>
        </div>
      )}
      {scenario === 'antrean' && (
        <div className="grid grid-cols-2 gap-1">
          <Chip active={antMode === 'antrean'} onClick={() => setMasalah({ antMode: 'antrean' })}>
            A. Nomor Antrean
          </Chip>
          <Chip active={antMode === 'kapasitas'} onClick={() => setMasalah({ antMode: 'kapasitas' })}>
            B. Muat atau Tidak?
          </Chip>
        </div>
      )}
      {scenario === 'sendiri' && <CustomEditor />}
      <Section title={title} right={<SpeakButton text={storySpeech(story)} label="Baca" className="!min-h-9 !px-2.5" />}>
        <StoryText src={story} />
      </Section>
      {items.length > 0 && (
        <Section title="Data Penting">
          <div className="grid gap-1">
            {items.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setFocus(it.id)}
                className={`flex min-h-11 items-center justify-between rounded-lg border px-2.5 text-left text-[13px] font-semibold transition ${focus === it.id ? 'border-[var(--mod)] bg-[var(--mod-tint)]' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
              >
                <span className="text-slate-700">{it.label}</span>
                <span className="text-xl">
                  <ColorNum n={it.value} />
                </span>
              </button>
            ))}
          </div>
        </Section>
      )}
      <Note title="Cara membaca warnanya">
        Angka yang berwarna itu penting. <b style={{ color: '#2563EB' }}>Biru</b> = ratusan, <b style={{ color: '#16A34A' }}>hijau</b> = puluhan, <b style={{ color: '#EA580C' }}>oranye</b> = satuan.
        {key === 'pembuat' ? ' Susun kartu angkanya di papan, di meja.' : ' Lalu coba modelkan di meja.'}
      </Note>
    </>
  );
};

const CustomEditor: React.FC = () => {
  const custom = useMasalah((s) => s.custom);
  const set = (patch: Partial<typeof custom>) => setMasalah((s) => ({ custom: { ...s.custom, ...patch } }));
  return (
    <Section title="Tulis Masalahmu">
      <label className="block text-[12px] font-semibold text-slate-500">
        Pertanyaan
        <input value={custom.title} maxLength={70} onChange={(e) => set({ title: e.target.value })} className="mt-0.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-[14px] text-slate-900 outline-none focus:border-[var(--mod)]" />
      </label>
      <label className="mt-2 block text-[12px] font-semibold text-slate-500">
        Cerita (bilangan otomatis berwarna)
        <textarea value={custom.story} maxLength={260} rows={4} onChange={(e) => set({ story: e.target.value })} className="font-hand mt-0.5 w-full resize-none rounded-lg border border-slate-200 bg-white px-2 py-1 text-[16px] leading-snug text-slate-900 outline-none focus:border-[var(--mod)]" />
      </label>
      <div className="mt-2 text-[12px] font-semibold text-slate-500">Bilangan di meja</div>
      <div className="mt-1 space-y-1.5">
        {custom.items.map((it, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <input
              value={it.label}
              maxLength={18}
              placeholder={`Nama ${i + 1}`}
              onChange={(e) => set({ items: custom.items.map((x, k) => (k === i ? { ...x, label: e.target.value } : x)) })}
              className="h-11 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-[14px] outline-none focus:border-[var(--mod)]"
            />
            <NumberField value={it.value} onChange={(v) => set({ items: custom.items.map((x, k) => (k === i ? { ...x, value: v } : x)) })} onLimit={() => notify(LIMIT_TEXT)} className="!h-11 !w-20 !text-xl" ariaLabel={`Bilangan ${i + 1}`} />
            <button type="button" title="Hapus" disabled={custom.items.length <= 1} onClick={() => set({ items: custom.items.filter((_, k) => k !== i) })} className="flex h-11 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
      <Chip onClick={() => set({ items: [...custom.items, { label: '', value: 100 }] })} disabled={custom.items.length >= 4} className="mt-1.5 w-full">
        <Plus className="h-4 w-4" /> Tambah bilangan
      </Chip>
      <div className="mt-2 text-[12px] font-semibold text-slate-500">Foto cerita</div>
      <div className="mt-1 grid grid-cols-4 gap-1">
        {PHOTOS.map((p) => (
          <button key={p.id} type="button" onClick={() => set({ photo: p.id })} title={p.label} className={`overflow-hidden rounded-md border-2 ${custom.photo === p.id ? 'border-[var(--mod)]' : 'border-transparent'}`}>
            <img src={`${import.meta.env.BASE_URL}assets/layers/${p.id}/base.webp`} alt={p.label} className="aspect-video w-full object-cover" />
          </button>
        ))}
      </div>
    </Section>
  );
};

export const MasalahDock: React.FC = () => {
  const step = useMasalah((s) => s.step);
  const go = (st: Step) => {
    setStep(st);
    setUi({ inspectorOpen: true });
  };
  return (
    <>
      {STEPS.map((st) => (
        <DockButton key={st.id} active={step === st.id} onClick={() => go(st.id)} title={st.long}>
          <span className="flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-extrabold" style={step === st.id ? { background: 'var(--mod)', color: '#fff' } : { background: '#e2e0dd' }}>
            {st.id}
          </span>
          <span className="max-md:hidden">{st.label}</span>
        </DockButton>
      ))}
      <span className="mx-1 h-7 w-px bg-slate-200" />
      <ExportButton label="Simpan PNG" icon={<ImageDown className="h-4 w-4" />} run={saveReportPng} primary compact />
      <ExportButton label="PDF" icon={<FileDown className="h-4 w-4" />} run={printReportPdf} compact />
      <DockButton onClick={resetModule} title="Reset meja (tulisanmu tetap tersimpan)">
        <RotateCcw className="h-4 w-4" />
        <span className="max-lg:hidden">Reset</span>
      </DockButton>
    </>
  );
};
