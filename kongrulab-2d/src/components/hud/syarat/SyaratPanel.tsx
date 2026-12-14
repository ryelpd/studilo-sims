import React, { useEffect, useRef } from 'react';
import { Compass, Eye, EyeOff, Layers, Lightbulb, MoveRight, Scaling, Undo2 } from 'lucide-react';
import { compareCorresponding, fmtDeg, fmtNum, rad } from '../../../math/geom';
import {
  ElemKey,
  PRESETS,
  PRESET_ORDER,
  PresetId,
  Vals,
  closingIndex,
  elemName,
  elemTex,
  isSide,
  measure,
  solutions,
  ssaCase,
  triangleType,
  uniqueness,
} from '../../../math/syarat';
import {
  expTri,
  goToSolution,
  playSweep,
  setLock,
  setPreset,
  setScaleK,
  tOf,
  toggleGhosts,
  toggleImpit,
  useSyarat,
  useSyaratAnim,
  valsOf,
} from '../../../store/syaratStore';
import { SHAPE_COLORS } from '../../canvas/notation';
import { KatexMath } from '../KatexMath';
import { Chip, DockButton, Section, StatusBadge } from '../ui';
import { LockTable } from './LockTable';

/* ============================================================================
 * Modul 2 — Lab Uji Dalil Kekongruenan Segitiga: inspector, dock, preset nav.
 * ========================================================================== */

const tx = (v: number, d = 1) => fmtNum(v, d).replace(',', '{,}').replace('−', '-');

function useLab() {
  const s = useSyarat((st) => st);
  const id = s.preset;
  const v = valsOf(s);
  const t = tOf(s);
  const exp = expTri(s);
  const ref = s.refs[id];
  return { s, id, def: PRESETS[id], v, t, exp, ref, closeIdx: closingIndex(id, v, t), uniq: uniqueness(id, v) };
}

const VALID_COLOR = '#16a34a';
const COUNTER_COLOR = '#dc2626';

/* ------------------------------------------------------------------- nav */

export const SyaratNav: React.FC = () => {
  const preset = useSyarat((s) => s.preset);
  const chip = (id: PresetId) => {
    const d = PRESETS[id];
    const active = preset === id || (id === 'aas' && preset === 'hl');
    return (
      <Chip key={id} active={active} color={d.valid ? VALID_COLOR : COUNTER_COLOR} onClick={() => setPreset(id === 'aas' && preset === 'hl' ? 'hl' : id)} title={d.name}>
        {d.code}
      </Chip>
    );
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="frosted-hud flex items-center gap-1 overflow-x-auto rounded-2xl p-1.5">
        <span className="flex shrink-0 items-center gap-1 px-1.5 text-[10px] font-bold uppercase tracking-wider text-green-700">
          <span className="h-2 w-2 rounded-full bg-green-600" /> Valid
        </span>
        {PRESET_ORDER.filter((id) => PRESETS[id].valid).map(chip)}
        <span className="mx-1 h-5 w-px shrink-0 bg-slate-200" />
        <span className="flex shrink-0 items-center gap-1 px-1.5 text-[10px] font-bold uppercase tracking-wider text-red-700">
          <span className="h-2 w-2 rounded-full bg-red-600" /> Penyangkal
        </span>
        {PRESET_ORDER.filter((id) => !PRESETS[id].valid).map(chip)}
      </div>
      {(preset === 'aas' || preset === 'hl') && (
        <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1.5">
          <Chip active={preset === 'aas'} color={VALID_COLOR} onClick={() => setPreset('aas')}>
            Umum
          </Chip>
          <Chip active={preset === 'hl'} color={VALID_COLOR} onClick={() => setPreset('hl')} title="Sisi Miring–Sisi Siku pada segitiga siku-siku">
            Siku-siku (HL)
          </Chip>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ dock */

const solutionButtonLabel = (id: PresetId, i: number, n: number) => {
  if (id === 'sss' || id === 'sas') return i === 0 ? 'Posisi F₁' : 'F₂ (cerminan)';
  if (id === 'ssa') return n === 1 ? 'Ke posisi F' : i === 0 ? 'F₁ (tumpul)' : 'F₂ (lancip)';
  return 'Tutup segitiga';
};

export const SyaratDock: React.FC = () => {
  const { s, id, def, v, t, closeIdx } = useLab();
  const impit = useSyaratAnim((a) => a.impit);
  const sweep = useSyaratAnim((a) => a.sweep);
  const sols = solutions(id, v);
  const k = t / v.c;
  return (
    <>
      <DockButton primary={!impit} active={!!impit} onClick={toggleImpit} title="Geser, putar, dan balik DEF ke atas ABC">
        {impit ? <Undo2 className="h-4 w-4" /> : <Layers className="h-4 w-4" />}
        {impit ? 'Kembalikan' : 'Uji Impit'}
      </DockButton>
      <span className="mx-0.5 h-6 w-px bg-slate-200" />
      <DockButton onClick={playSweep} active={!!sweep && !sweep.done}>
        {def.targetShape === 'circle' ? <Compass className="h-4 w-4" /> : id === 'aaa' ? <Scaling className="h-4 w-4" /> : <MoveRight className="h-4 w-4" />}
        {def.targetShape === 'circle' ? 'Ayun Jangka' : id === 'aaa' ? 'Animasi Perbesaran' : 'Sapu Titik Bebas'}
      </DockButton>
      {sols &&
        sols.map((_, i) => (
          <DockButton key={i} active={closeIdx === i && !impit} onClick={() => goToSolution(i)}>
            {solutionButtonLabel(id, i, sols.length)}
          </DockButton>
        ))}
      {id === 'aaa' && (
        <label className="flex items-center gap-2 rounded-xl px-2 text-xs font-semibold text-slate-700">
          Perbesaran
          <input
            type="range"
            min={0.4}
            max={1.8}
            step={0.05}
            value={Math.min(1.8, Math.max(0.4, k))}
            onChange={(e) => setScaleK(Number(e.target.value))}
            className="h-1.5 w-28 cursor-pointer"
            style={{ accentColor: SHAPE_COLORS.copy }}
          />
          <span className="w-12 tabular-nums">k = {fmtNum(k, 2)}</span>
        </label>
      )}
      <span className="mx-0.5 h-6 w-px bg-slate-200" />
      <DockButton active={s.showGhosts} onClick={toggleGhosts} title="Tampilkan semua posisi yang mungkin (bayangan)">
        {s.showGhosts ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
        Kemungkinan
      </DockButton>
    </>
  );
};

/* ------------------------------------------------------------- inspector */

const FORMULA_CAPTION: Record<PresetId, string> = {
  sss: 'Ketidaksamaan segitiga (dua sisi terpendek > sisi terpanjang):',
  sas: 'Sisi ketiga tidak bisa dipilih — hasilnya selalu:',
  asa: 'Sudut ketiga ikut terkunci:',
  aas: 'Sudut ketiga otomatis:',
  hl: 'Teorema Pythagoras mengunci sisi siku lainnya:',
  aaa: 'Sudut ketiga tidak menambah informasi baru:',
  ssa: 'Jarak E ke garis alas menentukan banyaknya segitiga:',
};

function formulaTex(id: PresetId, v: Vals): string | null {
  switch (id) {
    case 'sss': {
      const [p, q, r] = [v.c, v.b, v.a].sort((x, y) => x - y);
      return `${tx(p)} + ${tx(q)} ${p + q > r ? '>' : '\\le'} ${tx(r)} \\;${p + q > r ? '\\checkmark' : '\\times'}`;
    }
    case 'sas': {
      const a = Math.sqrt(v.b * v.b + v.c * v.c - 2 * v.b * v.c * Math.cos(rad(v.alpha)));
      return `EF \\text{ otomatis } = ${tx(a)} \\text{ cm} = BC`;
    }
    case 'asa':
    case 'aas':
      return `\\angle F = 180^\\circ - ${tx(v.alpha, 0)}^\\circ - ${tx(v.beta, 0)}^\\circ = ${tx(180 - v.alpha - v.beta, 0)}^\\circ`;
    case 'hl':
      return v.a > v.c
        ? `DF = \\sqrt{EF^2 - DE^2} = \\sqrt{${tx(v.a)}^2 - ${tx(v.c)}^2} \\approx ${tx(Math.sqrt(v.a * v.a - v.c * v.c))}`
        : `EF \\le DE \\Rightarrow \\text{sisi miring terlalu pendek}`;
    case 'aaa':
      return `\\angle D + \\angle E + \\angle F = ${tx(v.alpha, 0)}^\\circ + ${tx(v.beta, 0)}^\\circ + ${tx(180 - v.alpha - v.beta, 0)}^\\circ = 180^\\circ`;
    case 'ssa': {
      const h = v.c * Math.sin(rad(v.alpha));
      return `h = DE \\sin \\angle D = ${tx(v.c)} \\sin ${tx(v.alpha, 0)}^\\circ \\approx ${tx(h)} \\text{ cm}`;
    }
  }
}

const UniquenessSection: React.FC = () => {
  const { s, id, def, v, closeIdx, uniq } = useLab();
  const sols = solutions(id, v) ?? [];
  const fName = def.free === 1 ? 'E' : 'F';
  let badge: React.ReactNode;
  let detail: string;
  if (uniq.kind === 'tidak-ada') {
    badge = <StatusBadge tone="warn">Tidak ada segitiga</StatusBadge>;
    detail =
      id === 'sss'
        ? 'Ketiga panjang tidak memenuhi ketidaksamaan segitiga: busur jangka dari E tidak memotong lingkaran lintasan F.'
        : id === 'hl'
          ? 'Sisi miring harus lebih panjang dari sisi siku, jika tidak busur jangka tidak memotong garis siku.'
          : id === 'ssa'
            ? 'Busur jangka dari E terlalu pendek, tidak sampai ke garis alas.'
            : 'Jumlah dua sudut yang dikunci sudah ≥ 180°, kaki-kaki sudut tidak berpotongan.';
  } else if (uniq.kind === 'tak-hingga') {
    badge = <StatusBadge tone="bad">Lebih dari 1 segitiga → tidak menjamin kongruen</StatusBadge>;
    detail = 'Setiap posisi E menghasilkan segitiga yang menutup: tak hingga banyak segitiga sebangun dengan ukuran berbeda.';
  } else if (uniq.kind === 'ganda') {
    badge = <StatusBadge tone="bad">Lebih dari 1 segitiga → tidak menjamin kongruen</StatusBadge>;
    detail = `F bisa menutup di ${sols.length} posisi berbeda: F₁ (segitiga ${triangleType(expTri(s, id, sols[0]))}) dan F₂ (segitiga ${triangleType(expTri(s, id, sols[1]))}). Keduanya memenuhi semua unsur terkunci, tetapi bentuknya berbeda.`;
  } else if (id === 'ssa') {
    badge = <StatusBadge tone="warn">Kali ini hanya 1 segitiga</StatusBadge>;
    detail = 'Dengan ukuran ini busur hanya memotong alas sekali — tetapi S-S-Sd tetap tidak menjamin kongruen, karena untuk ukuran lain bisa muncul 2 segitiga.';
  } else {
    badge = <StatusBadge tone="good">1 segitiga unik → pasti kongruen</StatusBadge>;
    detail = uniq.mirrorPair
      ? `${fName} menutup di 2 posisi yang saling bercermin terhadap DE. Keduanya segitiga yang sama — yang satu hanya dibalik (refleksi), jadi tetap kongruen.`
      : `${fName} hanya bisa menutup di satu posisi. Tidak ada pilihan lain, jadi segitiganya unik.`;
  }
  const f = formulaTex(id, v);
  return (
    <Section title="Status Keunikan" accent={def.valid ? VALID_COLOR : COUNTER_COLOR}>
      <div className="mb-2">{badge}</div>
      <p className="text-xs leading-relaxed text-slate-600">{detail}</p>
      <div className="mt-2 flex items-center gap-2 rounded-xl bg-slate-50 px-2.5 py-1.5 text-xs font-semibold">
        <span className={closeIdx >= 0 ? 'text-green-700' : uniq.kind === 'tidak-ada' ? 'text-red-700' : 'text-amber-700'}>
          {uniq.kind === 'tidak-ada'
            ? 'DEF tidak mungkin menutup — ubah nilai kunci'
            : id === 'aaa' ? 'DEF selalu menutup (sudut sama)' : closeIdx >= 0 ? `✓ DEF menutup${sols.length > 1 ? ` di posisi ${closeIdx + 1}` : ''}` : `DEF belum menutup — geser ${fName}`}
        </span>
      </div>
      {f && (
        <div className="mt-2 rounded-xl bg-slate-50 px-2 py-2">
          <p className="mb-1 text-[11px] font-semibold text-slate-500">{FORMULA_CAPTION[id]}</p>
          <div className="overflow-x-auto text-center text-[13px]">
            <KatexMath tex={f} />
          </div>
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span className="flex items-center gap-1">
          <span className="inline-block w-5 border-t-2 border-dashed border-teal-600" /> lintasan titik bebas
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-5 border-t-2 border-dashed border-violet-600" /> {def.targetShape === 'circle' ? 'busur jangka' : 'kaki sudut'} penutup
        </span>
      </div>
    </Section>
  );
};

const ImpitSection: React.FC = () => {
  const { id, def, exp, ref } = useLab();
  const impit = useSyaratAnim((a) => a.impit);
  const src = impit ? impit.src : exp;
  const rep = compareCorresponding(ref, src);
  const ok = rep.congruent;
  const sim = rep.allAngles;
  const keys: ElemKey[] = ['c', 'a', 'b', 'alpha', 'beta', 'gamma'];
  const mr = measure(ref);
  const me = measure(src);
  const statement = ok
    ? `\\triangle ABC \\cong \\triangle DEF${def.valid ? `\\;(\\text{${def.code}${id === 'hl' ? ', HL' : ''}})` : ''}`
    : sim
      ? `\\triangle ABC \\sim \\triangle DEF,\\quad \\triangle ABC \\not\\cong \\triangle DEF`
      : `\\triangle ABC \\not\\cong \\triangle DEF`;
  return (
    <Section title="Uji Impit & Kesimpulan" accent={SHAPE_COLORS.ok}>
      {!impit && <p className="mb-2 text-xs leading-relaxed text-slate-600">Tekan <b>Uji Impit</b> di dock: DEF digeser, diputar, dan (jika perlu) dibalik ke atas ABC.</p>}
      {impit && !impit.done && <p className="mb-2 text-xs font-semibold text-teal-700">Sedang menguji…</p>}
      {impit?.done && (
        <div className="mb-2">
          {ok ? (
            <StatusBadge tone="good">Berimpit 100%{impit.fit.flip ? ' (setelah dibalik)' : ''}</StatusBadge>
          ) : (
            <StatusBadge tone="bad">Tidak berimpit</StatusBadge>
          )}
        </div>
      )}
      <div className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-2 gap-y-0.5 text-xs tabular-nums">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pasangan</span>
        <span className="text-right text-[10px] font-bold text-blue-600">ABC</span>
        <span className="text-right text-[10px] font-bold text-teal-600">DEF</span>
        <span />
        {keys.map((k) => {
          const eq = Math.abs(mr[k] - me[k]) <= (isSide(k) ? 0.05 : 0.5);
          const f = (x: number) => (isSide(k) ? fmtNum(x) : fmtDeg(x));
          return (
            <React.Fragment key={k}>
              <span className="font-semibold text-slate-700">
                {elemName(k)} ↔ {elemName(k, true)}
              </span>
              <span className="text-right text-slate-700">{f(mr[k])}</span>
              <span className={`text-right ${eq ? 'text-slate-700' : 'font-bold text-red-600'}`}>{f(me[k])}</span>
              <span className={eq ? 'text-green-600' : 'text-red-600'}>{eq ? '✓' : '✗'}</span>
            </React.Fragment>
          );
        })}
      </div>
      <div className={`mt-2 overflow-x-auto rounded-xl px-2 py-2 text-center text-[14px] ${ok ? 'bg-green-50' : 'bg-red-50'}`}>
        <KatexMath tex={statement} />
      </div>
      {ok && !def.valid && (
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">Kali ini kebetulan cocok, tetapi {def.code} sendiri tidak menjamin — coba posisi lain!</p>
      )}
      {!ok && sim && <p className="mt-1.5 text-[11px] leading-snug text-slate-500">Semua sudut sama (sebangun), tetapi sisinya berbeda — tidak kongruen.</p>}
    </Section>
  );
};

const SsaCases: React.FC<{ v: Vals }> = ({ v }) => {
  const { h, kind } = ssaCase(v);
  const rows: Array<{ k: typeof kind; cond: string; res: string; set: number }> = [
    { k: 'nol', cond: `EF < h`, res: '0 segitiga', set: Math.max(1, h * 0.75) },
    { k: 'siku', cond: `EF = h`, res: '1 (siku-siku)', set: h },
    { k: 'dua', cond: `h < EF < DE`, res: '2 segitiga', set: (h + v.c) / 2 },
    { k: 'satu', cond: `EF \\ge DE`, res: '1 segitiga', set: v.c * 1.15 },
  ];
  return (
    <Section title="Analisis Kasus Ambigu" accent={COUNTER_COLOR}>
      <p className="mb-1.5 text-xs text-slate-600">
        Jarak E ke garis alas: <KatexMath tex={`h \\approx ${tx(h)}`} /> cm. Klik baris untuk mencoba.
      </p>
      <div className="space-y-1">
        {rows.map((r) => (
          <button
            key={r.k}
            type="button"
            onClick={() => setLock('a', Math.round(r.set * 100) / 100)}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
              kind === r.k ? 'bg-red-50 font-bold text-red-700 ring-1 ring-red-200' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <KatexMath tex={r.cond} />
            <span>{r.res}</span>
          </button>
        ))}
      </div>
    </Section>
  );
};

export const SyaratPanel: React.FC = () => {
  const { id, def, v, exp, ref } = useLab();
  const box = useRef<HTMLDivElement>(null);
  // a new preset starts reading from the top
  useEffect(() => {
    box.current?.closest('.lab-scroll')?.scrollTo({ top: 0 });
  }, [id]);
  return (
    <div ref={box} className="space-y-3">
      <Section
        title={`Syarat ${def.code}${id === 'hl' ? ' · HL' : ''}`}
        accent={def.valid ? VALID_COLOR : COUNTER_COLOR}
        right={<StatusBadge tone={def.valid ? 'good' : 'bad'}>{def.valid ? 'Syarat Valid' : 'Kasus Penyangkal'}</StatusBadge>}
      >
        <p className="text-sm font-bold text-slate-900">{def.name}</p>
        <p className="mt-0.5 text-xs font-semibold text-slate-600">{def.summary}</p>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{def.explanation}</p>
        <div className="mt-2 overflow-x-auto text-center text-[13px] text-slate-700">
          <KatexMath tex={def.locked.map((k) => `${elemTex(k)} = ${elemTex(k, true)}`).join(',\\; ')} />
        </div>
      </Section>
      <LockTable v={v} exp={exp} ref={ref} />
      <UniquenessSection />
      {id === 'ssa' && <SsaCases v={v} />}
      <ImpitSection />
      <Section title="Coba Ini" accent="#f59e0b">
        <p className="flex gap-2 text-xs leading-relaxed text-slate-600">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <span>
            {def.hint} Seret titik biru B/C di kanvas untuk mengubah segitiga acuan — nilai kunci ikut tersalin.
          </span>
        </p>
      </Section>
    </div>
  );
};
