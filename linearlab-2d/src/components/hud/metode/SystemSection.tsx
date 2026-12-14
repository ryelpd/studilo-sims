import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Save, Trash2, X } from 'lucide-react';
import { LinearSystem, SOLUTION_LABEL, analyzeSystem, eqTex } from '../../../math/spldv';
import { systemKey } from '../../../math/methodSteps';
import {
  METODE_PRESETS,
  deleteCustomSystem,
  saveCustomSystem,
  setMethodSystem,
  setNote,
  useMethod,
} from '../../../store/methodStore';
import { COLORS } from '../../canvas/planeParts';
import { Chip, NumberInput, Section, StatusBadge } from '../ui';
import { KatexMath } from '../KatexMath';

/* Shared SPLDV of Modul 2: presets, typing a custom system, saved systems. */

export const SystemSection: React.FC = () => {
  const system = useMethod((s) => s.system);
  const presetId = useMethod((s) => s.presetId);
  const customs = useMethod((s) => s.customSystems);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<LinearSystem>(system);
  const [name, setName] = useState('');
  useEffect(() => setDraft(system), [system]);
  const a = useMemo(() => analyzeSystem(system), [system]);
  const key = systemKey(system);
  const tone = a.type === 'unique' ? 'good' : a.type === 'none' ? 'bad' : a.type === 'infinite' ? 'info' : 'warn';

  const setCoef = (which: 'eq1' | 'eq2', k: 'a' | 'b' | 'c', v: number) => setDraft((d) => ({ ...d, [which]: { ...d[which], [k]: v } }));

  return (
    <Section
      title="SPLDV Bersama"
      right={
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
        >
          {editing ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
          {editing ? 'Tutup' : 'Ketik sendiri'}
        </button>
      }
    >
      <div className="text-[15px] text-slate-900">
        <KatexMath display tex={`\\begin{cases} ${eqTex(system.eq1)} & (1)\\\\ ${eqTex(system.eq2)} & (2)\\end{cases}`} />
      </div>
      <div className="mb-2 mt-1">
        <StatusBadge tone={tone}>{SOLUTION_LABEL[a.type]}</StatusBadge>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {METODE_PRESETS.map((p) => (
          <Chip key={p.id} active={presetId === p.id && systemKey(p.system) === key} onClick={() => setMethodSystem(p.system, p.id)} title={p.hint}>
            {p.label}
          </Chip>
        ))}
      </div>
      {customs.length > 0 && (
        <div className="mt-2 space-y-1">
          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-400">Tersimpan</div>
          {customs.map((c) => (
            <div key={c.id} className="flex items-center gap-1">
              <Chip active={systemKey(c.system) === key} onClick={() => setMethodSystem(c.system, 'kustom')} color="#475569" className="min-w-0 flex-1 justify-start truncate">
                {c.name}
              </Chip>
              <button
                type="button"
                title="Hapus dari daftar"
                onClick={() => deleteCustomSystem(c.id)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
      {editing && (
        <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-2.5">
          {(['eq1', 'eq2'] as const).map((w, i) => (
            <div key={w} className="flex items-center gap-1 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: i === 0 ? COLORS.eq1 : COLORS.eq2 }} />
              <NumberInput width="w-14" value={draft[w].a} onChange={(v) => setCoef(w, 'a', v)} ariaLabel={`a${i + 1}`} />
              <span className="font-bold italic text-slate-600">x +</span>
              <NumberInput width="w-14" value={draft[w].b} onChange={(v) => setCoef(w, 'b', v)} ariaLabel={`b${i + 1}`} />
              <span className="font-bold italic text-slate-600">y =</span>
              <NumberInput width="w-[72px]" value={draft[w].c} onChange={(v) => setCoef(w, 'c', v)} ariaLabel={`c${i + 1}`} />
            </div>
          ))}
          <div className="flex gap-1.5">
            <Chip active color="#0f172a" onClick={() => setMethodSystem(draft, 'kustom')}>
              Pakai SPLDV ini
            </Chip>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama (mis. Soal LKS 3)"
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs outline-none focus:border-sky-400"
            />
            <Chip
              onClick={() => {
                setMethodSystem(draft, 'kustom');
                saveCustomSystem(name.trim() || `${eqTexPlain(draft)}`, draft);
                setName('');
              }}
            >
              <Save className="h-3.5 w-3.5" /> Simpan
            </Chip>
          </div>
          <p className="text-[11px] leading-snug text-slate-500">Desimal pakai koma (mis. 1,5). SPLDV tersimpan di perangkat ini.</p>
        </div>
      )}
    </Section>
  );
};

function eqTexPlain(s: LinearSystem) {
  const f = (e: LinearSystem['eq1']) => `${e.a}x${e.b < 0 ? '−' : '+'}${Math.abs(e.b)}y=${e.c}`;
  return `${f(s.eq1)}; ${f(s.eq2)}`;
}

/** Student's own notes for the current system (saved in localStorage). */
export const NotesSection: React.FC = () => {
  const system = useMethod((s) => s.system);
  const notes = useMethod((s) => s.notes);
  const key = systemKey(system);
  return (
    <Section title="Catatan Langkahku">
      <textarea
        value={notes[key] ?? ''}
        onChange={(e) => setNote(system, e.target.value)}
        rows={3}
        placeholder="Tulis cara atau kesimpulanmu untuk SPLDV ini…"
        className="w-full resize-y rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[13px] text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
      />
      <p className="mt-1 text-[11px] text-slate-400">Tersimpan otomatis untuk SPLDV ini.</p>
    </Section>
  );
};
