import React, { useState } from 'react';
import { Check, Copy, FileImage, Image as ImageIcon, Pause, Phone, Play, Printer, Shield, Star, Trash2 } from 'lucide-react';
import { Chip, DockButton, Section } from '../ui';
import { getSheet } from '../../canvas/art';
import {
  ASSERTIVE_GUIDE,
  HELP_CHANNELS,
  PILLARS,
  RESPONSES,
  RISKS,
  SCENARIOS,
  TECHNIQUE,
  deflectChance,
  levelWord,
  pillarById,
  refusalsFor,
  REFUSALS,
  responseById,
  riskById,
  scenarioById,
  type PillarId,
} from '../../../science/pencegahan';
import { clearNotes, getPc, setLevel, setNote, setPc, toggleFavorite, toggleRisk, usePc } from '../../../store/pencegahanStore';
import { downloadPlanPng, printPlan } from '../../scenes/pencegahan/planExport';
import { downloadStagePng } from '../../../store/exportData';

/* ============================================================================
 * Modul 4 HUD: Nav (4A / 4B), inspector panel, dock.
 * ========================================================================== */

const Icon: React.FC<{ set: string; id: string; className?: string }> = ({ set, id, className = 'h-8 w-8' }) => {
  const it = getSheet(set)?.items[id];
  if (!it) return null;
  return <img src={`${import.meta.env.BASE_URL}assets/layers/${set}/${it.file}`} alt="" className={`${className} shrink-0 object-contain`} draggable={false} />;
};

const planData = () => {
  const s = getPc();
  return { name: s.planName, levels: s.levels, activeRisks: s.activeRisks, notes: s.notes };
};

/* ------------------------------------------------------------------ Nav ---- */

export const PencegahanNav: React.FC = () => {
  const sub = usePc((s) => s.sub);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      <Chip active={sub === 'perisai'} color="#0891b2" onClick={() => setPc({ sub: 'perisai' })}>
        4A · Peta Perisai Diri
      </Chip>
      <Chip active={sub === 'skenario'} color="#0891b2" onClick={() => setPc({ sub: 'skenario' })}>
        4B · Simulator Skenario Sosial
      </Chip>
    </div>
  );
};

/* ---------------------------------------------------------------- Panel ---- */

export const PencegahanPanel: React.FC = () => {
  const sub = usePc((s) => s.sub);
  return sub === 'perisai' ? <PerisaiPanel /> : <SkenarioPanel />;
};

const Range: React.FC<{ value: number; color: string; onChange: (v: number) => void; label: string }> = ({ value, color, onChange, label }) => (
  <input
    type="range"
    aria-label={label}
    min={0}
    max={100}
    step={5}
    value={Math.round(value * 100)}
    onChange={(e) => onChange(Number(e.target.value) / 100)}
    className="h-1.5 w-full cursor-pointer"
    style={{ accentColor: color }}
  />
);

const PerisaiPanel: React.FC = () => {
  const levels = usePc((s) => s.levels);
  const selPillar = usePc((s) => s.selPillar);
  const notes = usePc((s) => s.notes);
  const planName = usePc((s) => s.planName);
  const active = usePc((s) => s.activeRisks);
  const selRisk = usePc((s) => s.selRisk);
  const events = usePc((s) => s.events);
  const p = pillarById(selPillar);
  const [busy, setBusy] = useState(false);

  return (
    <>
      <Section title={`Pilar ${p.no}`} accent={p.color}>
        <div className="flex items-start gap-2.5">
          <Icon set="m4-ikon" id={p.icon} className="h-12 w-12" />
          <div className="min-w-0">
            <p className="text-sm font-bold leading-snug text-slate-900">{p.name}</p>
            <p className="mt-0.5 text-xs font-semibold" style={{ color: p.color }}>
              {levelWord(levels[p.id])}
            </p>
          </div>
        </div>
        <div className="mt-2.5">
          <Range label={p.name} value={levels[p.id]} color={p.color} onChange={(v) => setLevel(p.id, v)} />
          <div className="mt-0.5 flex justify-between text-[10px] font-semibold text-slate-400">
            <span>masih tipis</span>
            <span>terbangun kuat</span>
          </div>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">{p.desc}</p>
        <ul className="mt-1.5 space-y-0.5 text-xs text-slate-600">
          {p.examples.map((e) => (
            <li key={e} className="flex gap-1.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.color }} />
              {e}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Rencana Ketahanan Diri" accent="#0891b2">
        <input
          value={planName}
          onChange={(e) => setPc({ planName: e.target.value.slice(0, 60) })}
          placeholder="Nama (opsional)"
          className="mb-2 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
        />
        <div className="mb-2 grid grid-cols-6 gap-1">
          {PILLARS.map((q) => (
            <button
              key={q.id}
              type="button"
              title={q.name}
              onClick={() => setPc({ selPillar: q.id })}
              className={`relative flex h-10 items-center justify-center rounded-lg border transition ${selPillar === q.id ? 'bg-white shadow-sm' : 'border-transparent bg-slate-100 hover:bg-slate-200'}`}
              style={selPillar === q.id ? { borderColor: q.color } : undefined}
            >
              <Icon set="m4-ikon" id={q.icon} className="h-7 w-7" />
              {notes[q.id]?.trim() && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full" style={{ background: q.color }} />}
            </button>
          ))}
        </div>
        <label className="mb-1 block text-[11px] font-semibold text-slate-500">
          Catatan untuk pilar “{p.short}”
        </label>
        <textarea
          value={notes[p.id]}
          onChange={(e) => setNote(p.id, e.target.value)}
          placeholder={p.prompt}
          rows={4}
          className="w-full resize-y rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs leading-relaxed outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
        />
        <p className="mt-1 text-[10px] text-slate-400">Tersimpan otomatis di perangkat ini. Ini refleksi pribadi, bukan nilai.</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Chip
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await downloadPlanPng(planData()).catch(() => {});
              setBusy(false);
            }}
          >
            <FileImage className="h-3.5 w-3.5" /> Simpan PNG
          </Chip>
          <Chip onClick={() => printPlan(planData())}>
            <Printer className="h-3.5 w-3.5" /> Cetak / PDF
          </Chip>
          <Chip
            title="Hapus semua catatan rencana"
            onClick={() => {
              if (window.confirm('Hapus semua catatan Rencana Ketahanan Diri?')) clearNotes();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Chip>
        </div>
      </Section>

      <Section title="Semua pilar">
        <div className="space-y-1.5">
          {PILLARS.map((q) => (
            <div key={q.id} className="flex items-center gap-2">
              <button type="button" title={q.name} onClick={() => setPc({ selPillar: q.id })} className="shrink-0">
                <Icon set="m4-ikon" id={q.icon} className="h-7 w-7" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-1">
                  <span className={`truncate text-[11px] font-semibold ${selPillar === q.id ? 'text-slate-900' : 'text-slate-600'}`}>{q.short}</span>
                  <span className="shrink-0 text-[10px] font-semibold" style={{ color: q.color }}>
                    {levelWord(levels[q.id])}
                  </span>
                </div>
                <Range label={q.name} value={levels[q.id]} color={q.color} onChange={(v) => setLevel(q.id, v)} />
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Faktor risiko di sekitarku" accent="#f97316">
        <p className="mb-2 text-[11px] leading-snug text-slate-500">Nyalakan tekanan yang benar-benar kamu temui. Batang menunjukkan seberapa mungkin perisaimu menangkisnya.</p>
        <div className="space-y-1">
          {RISKS.map((r) => {
            const on = active.includes(r.id);
            const ch = deflectChance(r, levels);
            return (
              <div key={r.id} className={`rounded-xl border px-2 py-1.5 transition ${selRisk === r.id ? 'border-slate-800 bg-white' : 'border-transparent'} ${on ? '' : 'opacity-50'}`}>
                <div className="flex items-center gap-2">
                  <input type="checkbox" checked={on} onChange={() => toggleRisk(r.id)} aria-label={r.name} className="h-3.5 w-3.5 accent-orange-500" />
                  <button type="button" onClick={() => setPc({ selRisk: selRisk === r.id ? null : r.id })} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <Icon set="m4-ikon" id={r.icon} className="h-7 w-7" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11px] font-semibold text-slate-700">{r.name}</span>
                      <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-orange-100">
                        <span className="block h-full rounded-full bg-sky-500" style={{ width: `${ch * 100}%` }} />
                      </span>
                    </span>
                  </button>
                </div>
                {selRisk === r.id && (
                  <p className="mt-1.5 text-[11px] leading-snug text-slate-600">
                    {r.desc} <span className="text-slate-400">Dijaga oleh: {Object.keys(r.guards).map((g) => pillarById(g as PillarId).short).join(' & ')}.</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      {events.length > 0 && (
        <Section title="Jejak simulasi">
          <ul className="space-y-1 text-[11px] leading-snug">
            {events.map((e) => (
              <li key={e.id} className="flex items-start gap-1.5">
                <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${e.deflected ? 'bg-sky-500' : 'bg-orange-500'}`} />
                <span className="text-slate-600">
                  <b className="text-slate-800">{riskById(e.risk).name}</b> {e.deflected ? 'ditangkis berkat' : 'lolos lewat celah'} <b style={{ color: pillarById(e.pillar).color }}>{pillarById(e.pillar).short}</b>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <HelpSection compact />
    </>
  );
};

/* ------------------------------------------------------------ 4B panel ---- */

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

const SentenceRow: React.FC<{ id: string; text: string; highlight?: boolean; tag?: string }> = ({ id, text, highlight, tag }) => {
  const favorites = usePc((s) => s.favorites);
  const fav = favorites.includes(id);
  const [copied, setCopied] = useState(false);
  return (
    <li className={`flex items-start gap-1.5 rounded-lg px-2 py-1.5 ${highlight ? 'bg-green-50 ring-1 ring-green-200' : 'bg-slate-50'}`}>
      <span className="min-w-0 flex-1 text-xs leading-snug text-slate-700">
        {tag && <span className="mr-1 text-[10px] font-bold uppercase text-slate-400">{tag}</span>}“{text}”
      </span>
      <button
        type="button"
        title="Salin kalimat"
        onClick={async () => {
          if (await copyText(text)) {
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
          }
        }}
        className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700"
      >
        {copied ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
      <button type="button" title={fav ? 'Hapus dari favorit' : 'Simpan ke favorit'} onClick={() => toggleFavorite(id)} className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-amber-500">
        <Star className={`h-3.5 w-3.5 ${fav ? 'fill-amber-400 text-amber-500' : ''}`} />
      </button>
    </li>
  );
};

const SkenarioPanel: React.FC = () => {
  const scenarioId = usePc((s) => s.scenario);
  const response = usePc((s) => s.response);
  const selStep = usePc((s) => s.selStep);
  const favorites = usePc((s) => s.favorites);
  const sc = scenarioById(scenarioId);
  const out = response ? sc.outcomes[response] : null;
  const bank = refusalsFor(scenarioId);
  const favList = REFUSALS.filter((r) => favorites.includes(r.id));

  return (
    <>
      <Section title={`Skenario ${sc.no}`} accent="#0891b2">
        <p className="text-sm font-bold leading-snug text-slate-900">{sc.title}</p>
        <p className="mt-0.5 text-[11px] text-slate-500">{sc.place}</p>
        <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs italic text-slate-700">{sc.offer}</p>
        <div className="mt-2 rounded-lg border border-sky-100 bg-sky-50 px-2.5 py-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">Kenapa perlu waspada?</p>
          <p className="mt-0.5 text-xs leading-relaxed text-sky-900">{sc.fact}</p>
        </div>
      </Section>

      <Section title="Jenis respons">
        <div className="flex flex-wrap gap-1.5">
          {RESPONSES.map((r) => (
            <Chip key={r.id} active={response === r.id} color={r.color} onClick={() => setPc({ response: response === r.id ? null : r.id })}>
              {r.label}
            </Chip>
          ))}
        </div>
        {response && out ? (
          <div className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600">
            <p>{responseById(response).desc}</p>
            <p>
              <span className="font-semibold text-slate-800">Bahasa tubuh:</span> {out.body}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">Pilih respons, lalu amati gambar dan alur konsekuensinya. Tidak ada skor: bandingkan saja ketiga cabangnya.</p>
        )}
      </Section>

      <Section title="Bank Kalimat Penolakan Asertif" accent="#16a34a">
        <div className="space-y-2">
          {TECHNIQUE.map((t) => {
            const list = bank.filter((b) => b.step === t.id);
            const hi = selStep === t.id;
            return (
              <div key={t.id}>
                <button type="button" onClick={() => setPc({ selStep: hi ? null : t.id })} className={`mb-1 flex w-full items-center gap-1.5 text-left text-[11px] font-bold ${hi ? 'text-green-700' : 'text-slate-700'}`}>
                  <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] text-white ${hi ? 'bg-green-600' : 'bg-slate-400'}`}>{t.no}</span>
                  {t.label}
                </button>
                <ul className="space-y-1">
                  {list.map((r) => (
                    <SentenceRow key={r.id} id={r.id} text={r.text} highlight={hi} />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Section>

      <Section title="Kalimat favoritku" accent="#f59e0b">
        {favList.length ? (
          <ul className="space-y-1">
            {favList.map((r) => (
              <SentenceRow key={r.id} id={r.id} text={r.text} tag={scenarioById(r.scenario).short} />
            ))}
          </ul>
        ) : (
          <p className="text-xs text-slate-500">
            Ketuk <Star className="inline h-3 w-3" /> pada kalimat yang paling cocok denganmu untuk menyimpannya di sini.
          </p>
        )}
      </Section>

      <Section title="Panduan komunikasi asertif" accent="#9333ea">
        <ul className="space-y-1 text-xs leading-snug text-slate-600">
          {ASSERTIVE_GUIDE.map((g) => (
            <li key={g} className="flex gap-1.5">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-purple-500" />
              {g}
            </li>
          ))}
        </ul>
      </Section>

      <HelpSection />
    </>
  );
};

/* --------------------------------------------------------- help channels ---- */

const HelpSection: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <Section title="Kanal bantuan & konseling" accent="#0d9488">
    <ul className="space-y-2">
      {HELP_CHANNELS.map((h) => (
        <li key={h.id} className="flex items-start gap-2">
          <Icon set={h.sheet} id={h.icon} className="h-8 w-8" />
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-800">
              {h.id === 'bnn' ? (
                <a href="tel:184" className="inline-flex items-center gap-1 text-teal-700 hover:underline">
                  <Phone className="h-3 w-3" /> {h.name}
                </a>
              ) : (
                h.name
              )}
            </p>
            {!compact && <p className="text-[11px] leading-snug text-slate-500">{h.how}</p>}
          </div>
        </li>
      ))}
    </ul>
    {compact && <p className="mt-2 text-[11px] leading-snug text-slate-500">Bercerita dan meminta bantuan adalah tanda kuat, bukan lemah.</p>}
  </Section>
);

/* ----------------------------------------------------------------- Dock ---- */

export const PencegahanDock: React.FC = () => {
  const sub = usePc((s) => s.sub);
  const running = usePc((s) => s.running);
  const scenario = usePc((s) => s.scenario);
  const [busy, setBusy] = useState(false);
  if (sub === 'perisai') {
    return (
      <>
        <DockButton primary onClick={() => setPc({ running: !running })} title="Jalankan atau jeda faktor risiko yang menguji perisai">
          {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {running ? 'Jeda uji perisai' : 'Jalankan uji perisai'}
        </DockButton>
        <span className="mx-1 h-6 w-px bg-slate-200" />
        <DockButton
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await downloadPlanPng(planData()).catch(() => {});
            setBusy(false);
          }}
          title="Simpan kartu Rencana Ketahanan Diri sebagai PNG"
        >
          <Shield className="h-4 w-4" /> Rencana PNG
        </DockButton>
        <DockButton onClick={() => printPlan(planData())} title="Cetak atau simpan sebagai PDF">
          <Printer className="h-4 w-4" /> Cetak / PDF
        </DockButton>
      </>
    );
  }
  return (
    <>
      {SCENARIOS.map((s) => (
        <DockButton key={s.id} active={scenario === s.id} onClick={() => setPc({ scenario: s.id, response: null, selStep: null })} title={s.title}>
          <span className="opacity-60">{s.no}</span> {s.short}
        </DockButton>
      ))}
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton onClick={() => downloadStagePng(`skenario-${scenario}.png`)} title="Simpan tampilan kanvas sebagai PNG">
        <ImageIcon className="h-4 w-4" /> PNG
      </DockButton>
    </>
  );
};
