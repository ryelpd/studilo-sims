import React, { useRef, useState } from 'react';
import { Check, FileDown, ImageDown, Lightbulb } from 'lucide-react';
import { formatNumber } from '../../../math/bilangan';
import { filledCount } from '../../../math/masalah';
import { clearAnswers, formKeyOf, setAnswer, setMasalah, setNote, useMasalah } from '../../../store/masalahStore';
import { FORMS, HINTS, dataItems } from '../../scenes/masalah/data';
import { printReportPdf, saveReportPng } from '../../scenes/masalah/report';
import { Chip, Note, Section } from '../ui';

/* ============================================================================
 * Langkah 3 — Tulis Kesimpulan & Simpan Laporan: a sentence with blanks the
 * child fills in their own words (never checked or scored), number chips to
 * drop the story's numbers into a blank, gentle hints, a note, and the
 * Kartu Laporan export (PNG / PDF). The draft autosaves.
 * ========================================================================== */

const WIDTH = { sm: 'w-16', md: 'w-28', lg: 'w-[86%]' } as const;

export const ConclusionForm: React.FC = () => {
  const key = useMasalah((s) => formKeyOf(s));
  const answers = useMasalah((s) => s.answers[formKeyOf(s)]);
  const note = useMasalah((s) => s.notes[formKeyOf(s)] ?? '');
  const name = useMasalah((s) => s.name);
  const itemsKey = useMasalah((s) => JSON.stringify(dataItems(s).map((i) => [i.label, i.value])));
  const items = JSON.parse(itemsKey) as Array<[string, number]>;
  const segs = FORMS[key] ?? [];
  const a = answers ?? {};
  const last = useRef<string | null>(null);
  const [hint, setHint] = useState(-1);
  const hints = HINTS[key] ?? [];
  const { filled, total } = filledCount(segs, a);

  const insert = (text: string) => {
    const blanks = segs.filter((s): s is Exclude<(typeof segs)[number], string> => typeof s !== 'string');
    const target = last.current ?? blanks.find((b) => !(a[b.k] ?? '').trim())?.k ?? blanks[0]?.k;
    if (!target) return;
    const cur = (a[target] ?? '').trim();
    setAnswer(key, target, cur ? `${cur} ${text}` : text);
  };

  return (
    <>
      <Section title="Kesimpulanku" right={<span className="text-[11px] font-bold text-slate-500">{filled}/{total} terisi</span>}>
        <div className="text-[14px] leading-[2.4] text-slate-800">
          {segs.map((s, i) =>
            typeof s === 'string' ? (
              <span key={i}>{s}</span>
            ) : (
              <input
                key={i}
                value={a[s.k] ?? ''}
                placeholder={s.ph ?? '…'}
                onFocus={() => (last.current = s.k)}
                onChange={(e) => setAnswer(key, s.k, e.target.value)}
                className={`${WIDTH[s.w ?? 'md']} font-hand mx-0.5 inline-block h-9 rounded-md border-0 border-b-2 border-dashed border-sky-400 bg-sky-50/70 px-1.5 align-middle text-[17px] font-bold text-sky-800 outline-none placeholder:font-sans placeholder:text-[12px] placeholder:font-normal placeholder:text-slate-400 focus:border-solid focus:border-[var(--mod)] focus:bg-white`}
              />
            ),
          )}
        </div>
        {items.length > 0 && (
          <div className="mt-2 border-t border-dashed border-slate-200 pt-2">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Ketuk untuk menyalin ke isian</div>
            <div className="flex flex-wrap gap-1">
              {items.map(([label, v], i) => (
                <button key={i} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(formatNumber(v))} className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[12px] font-semibold text-slate-700 hover:bg-slate-50" title={label}>
                  {label}: <b className="tabular-nums">{formatNumber(v)}</b>
                </button>
              ))}
              {['ratusan', 'puluhan', 'satuan'].map((w) => (
                <button key={w} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => insert(w)} className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[12px] font-semibold text-slate-700 hover:bg-slate-50">
                  {w}
                </button>
              ))}
            </div>
          </div>
        )}
        <textarea
          value={note}
          onChange={(e) => setNote(key, e.target.value)}
          placeholder="Catatan atau cara lain yang kamu temukan (boleh kosong)"
          rows={2}
          className="font-hand mt-2 w-full resize-none rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[16px] text-sky-800 outline-none placeholder:font-sans placeholder:text-[12px] placeholder:text-slate-400 focus:border-[var(--mod)]"
        />
        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <Check className="h-3.5 w-3.5" /> Draf tersimpan otomatis
          </span>
          <button type="button" onClick={() => clearAnswers(key)} className="font-semibold underline decoration-dotted hover:text-slate-800">
            Hapus tulisan
          </button>
        </div>
      </Section>

      <Chip onClick={() => setHint((h) => (h + 1) % Math.max(1, hints.length))} className="w-full">
        <Lightbulb className="h-4 w-4" /> {hint < 0 ? 'Butuh petunjuk?' : 'Petunjuk lain'}
      </Chip>
      {hint >= 0 && hints[hint] && <Note title="Petunjuk">{hints[hint]}</Note>}

      <Section title="Kartu Laporan">
        <label className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-slate-700">
          Nama
          <input value={name} onChange={(e) => setMasalah({ name: e.target.value.slice(0, 40) })} placeholder="tulis namamu" className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-[15px] outline-none focus:border-[var(--mod)]" />
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          <ExportButton label="Simpan PNG" icon={<ImageDown className="h-4 w-4" />} run={saveReportPng} primary />
          <ExportButton label="Simpan PDF" icon={<FileDown className="h-4 w-4" />} run={printReportPdf} />
        </div>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">PDF: pilih "Simpan sebagai PDF" di jendela cetak.</p>
      </Section>
    </>
  );
};

export const ExportButton: React.FC<{ label: string; icon: React.ReactNode; run: () => Promise<void>; primary?: boolean; compact?: boolean }> = ({ label, icon, run, primary, compact }) => {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await run();
        } finally {
          setBusy(false);
        }
      }}
      className={`inline-flex ${compact ? 'min-h-12 px-4' : 'h-12'} items-center justify-center gap-1.5 whitespace-nowrap rounded-xl text-[13px] font-bold transition disabled:opacity-50 ${primary ? 'text-white hover:brightness-110' : 'border-2 border-[var(--mod)] bg-white text-slate-800 hover:bg-[var(--mod-tint)]'}`}
      style={primary ? { background: 'var(--mod)' } : undefined}
    >
      {icon}
      {busy ? 'Menyiapkan…' : label}
    </button>
  );
};
