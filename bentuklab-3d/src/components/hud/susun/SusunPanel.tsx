import React, { useMemo } from 'react';
import { CheckCircle2, Combine, Download, Eraser, FlipHorizontal2, Layers, RotateCw, Scissors, Shapes, Trash2 } from 'lucide-react';
import { Chip, DockButton, Note, Section, SpeakButton } from '../ui';
import {
  CUT_SHAPE,
  CUT_SHAPES,
  PATTERN,
  PATTERNS,
  PIECE,
  classify,
  cutPieces,
  cutSentence,
  patternFill,
  tally,
  type PolyKind,
  type CutShapeId,
} from '../../../math/susun';
import type { Pt } from '../../../math/shapes';
import { sayText } from '../../../math/speech';
import { setSusun, useSusun, type SusunLab } from '../../../store/susunStore';
import { ORIGIN, clearBoard, deleteSelected, flipSelected, rotateSelected } from '../../scenes/susun/actions';
import { guntingNext, pickShape } from '../../scenes/susun/GuntingAjaib';
import { saveCreationPng } from '../../scenes/susun/png';

/* ============================================================================
 * Modul 3 HUD: sub-lab chips (3A Studio Susun / 3B Gunting Ajaib), the
 * inspector (modes, patterns, selected piece / shape picker, pieces list)
 * and the dock (turn, flip, delete, save · cut, join, next shape).
 * ========================================================================== */

const LABS: Array<{ id: SusunLab; label: string; icon: React.ReactNode }> = [
  { id: 'studio', label: '3A. Studio Susun', icon: <Shapes className="h-5 w-5" /> },
  { id: 'gunting', label: '3B. Gunting Ajaib', icon: <Scissors className="h-5 w-5" /> },
];

export const SusunNav: React.FC = () => {
  const lab = useSusun((s) => s.lab);
  return (
    <div className="frosted-hud flex items-center gap-1 rounded-2xl p-1">
      {LABS.map((l) => (
        <Chip key={l.id} active={lab === l.id} onClick={() => setSusun({ lab: l.id, selected: [], armed: null })}>
          {l.icon}
          {l.label}
        </Chip>
      ))}
    </div>
  );
};

/** Small icon of a polygon (any units). */
const MiniPoly: React.FC<{ pts: Pt[]; color: string; size?: number }> = ({ pts, color, size = 44 }) => {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  const w = Math.max(...xs) - x0 || 1;
  const h = Math.max(...ys) - y0 || 1;
  const k = (size - 10) / Math.max(w, h);
  const ox = (size - w * k) / 2;
  const oy = (size - h * k) / 2;
  const d = `M ${pts.map((p) => `${ox + (p[0] - x0) * k} ${oy + (p[1] - y0) * k}`).join(' L ')} Z`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      <path d={d} fill={color} stroke="#fff" strokeWidth={4} strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#222120" strokeOpacity={0.55} strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
};

/* ------------------------------ 3A inspector ------------------------------ */
const StudioPanel: React.FC = () => {
  const mode = useSusun((s) => s.mode);
  const pattern = useSusun((s) => s.pattern);
  const guided = useSusun((s) => s.guided);
  const free = useSusun((s) => s.free);
  const selected = useSusun((s) => s.selected);
  const multi = useSusun((s) => s.multi);
  const name = useSusun((s) => s.childName);
  const pieces = mode === 'pola' ? guided : free;
  const sel = pieces.filter((p) => selected.includes(p.id));
  const fill = useMemo(() => patternFill(pattern, guided, ORIGIN), [pattern, guided]);
  const pat = PATTERN[pattern];

  return (
    <>
      <Section title="Mode Studio">
        <div className="grid grid-cols-2 gap-2">
          <Chip active={mode === 'pola'} onClick={() => setSusun({ mode: 'pola', selected: [], armed: null })}>
            Pola Panduan
          </Chip>
          <Chip active={mode === 'bebas'} onClick={() => setSusun({ mode: 'bebas', selected: [], armed: null })}>
            Kreasi Bebas
          </Chip>
        </div>
      </Section>

      {mode === 'pola' ? (
        <Section title="Pilih Pola" right={<SpeakButton text={`${pat.name}. ${pat.sentence}`} label="" />}>
          <div className="space-y-1.5">
            {PATTERNS.map((p) => {
              const on = p.id === pattern;
              const done = on && fill.complete >= 0;
              return (
                <Chip
                  key={p.id}
                  active={on}
                  className="w-full !justify-between"
                  onClick={() => {
                    setSusun({ pattern: p.id, guided: [], selected: [], armed: null });
                    sayText(`Pola ${p.name}. Butuh ${p.recipe.join(', ')}.`);
                  }}
                >
                  <span>{p.name}</span>
                  {done && <CheckCircle2 className="h-5 w-5" />}
                </Chip>
              );
            })}
          </div>
          <p className="mt-2 text-[14px] leading-snug text-slate-700">
            <b>Butuh:</b> {pat.recipe.join(', ')}
          </p>
          <p className="mt-1 text-[13px] text-slate-500">
            Terisi {fill.filled[fill.best].filter(Boolean).length} dari {fill.filled[fill.best].length} bagian
          </p>
        </Section>
      ) : (
        <Section title="Karyaku">
          <label className="mb-1 block text-[13px] font-semibold text-slate-600">Nama pembuat</label>
          <input value={name} onChange={(e) => setSusun({ childName: e.target.value.slice(0, 24) })} placeholder="tulis namamu" className="h-14 w-full rounded-xl border-2 border-slate-200 bg-white px-3 text-[16px] outline-none focus:border-[var(--mod)]" />
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Chip active={multi} onClick={() => setSusun({ multi: !multi })} title="Ketuk beberapa keping untuk memilih semuanya">
              <Layers className="h-4 w-4" /> Pilih Banyak
            </Chip>
            <Chip onClick={() => setSusun({ selected: free.map((p) => p.id), multi: true })} disabled={!free.length}>
              Pilih Semua
            </Chip>
            <Chip onClick={clearBoard} disabled={!free.length} className="col-span-2">
              <Eraser className="h-4 w-4" /> Kosongkan Papan
            </Chip>
          </div>
          <p className="mt-2 text-[13px] text-slate-500">{free.length} keping di papan</p>
        </Section>
      )}

      <Section title="Keping Terpilih">
        {sel.length === 0 && <p className="text-[14px] text-slate-600">Ketuk sebuah keping di papan untuk memilihnya.</p>}
        {sel.length === 1 && (
          <div className="flex items-center gap-3">
            <MiniPoly pts={PIECE[sel[0].kind].outline} color={PIECE[sel[0].kind].color} size={56} />
            <div className="min-w-0 flex-1">
              <div className="font-hand text-[18px] font-bold leading-tight text-slate-900">{PIECE[sel[0].kind].name}</div>
              <div className="text-[13px] text-slate-600">
                Diputar {sel[0].rot}°{sel[0].flip ? ' · dibalik' : ''}
              </div>
            </div>
            <SpeakButton text={PIECE[sel[0].kind].name} label="" />
          </div>
        )}
        {sel.length > 1 && <p className="text-[14px] text-slate-700">{sel.length} keping terpilih. Geser atau putar bersama-sama.</p>}
      </Section>

      <Note>
        {mode === 'pola' ? (
          <>Keping kertas menempel seperti magnet. Putar keping sampai pas dengan garis putus-putus, lalu polanya terisi.</>
        ) : (
          <>Susun keping sesukamu: rumah, robot, bunga… Bangun baru bisa dibuat dari beberapa bangun datar kecil.</>
        )}
      </Note>
    </>
  );
};

/* ------------------------------ 3B inspector ------------------------------ */
const GuntingPanel: React.FC = () => {
  const shape = useSusun((s) => s.shape);
  const cuts = useSusun((s) => s.cuts);
  const recipe = useSusun((s) => s.recipe);
  const queue = useSusun((s) => s.queue);
  const joined = useSusun((s) => s.joined);
  const def = CUT_SHAPE[shape];
  const pieces = useMemo(() => cutPieces(shape, cuts), [shape, cuts]);
  const t = useMemo(() => tally(pieces), [pieces]);
  const sentence = cutSentence(shape, cuts);
  const sample = (k: PolyKind) => pieces.find((p) => classify(p) === k)!;

  return (
    <>
      <Section title="Bangun Utuh">
        <div className="grid grid-cols-2 gap-2">
          {CUT_SHAPES.map((s) => (
            <Chip key={s.id} active={s.id === shape} onClick={() => pickShape(s.id as CutShapeId)} className={s.id === 'rumah' ? 'col-span-2' : ''}>
              {s.id === 'rumah' ? 'Gabungan Rumah' : s.name}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Cara Menggunting">
        <div className="grid grid-cols-2 gap-1.5">
          {def.recipes.map((r) => (
            <Chip key={r.id} active={recipe === r.id} disabled={queue.length > 0} className="!px-2 text-[13px] leading-tight" onClick={() => setSusun({ recipe: recipe === r.id ? null : r.id })}>
              {r.label}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-[13px] text-slate-500">Garis pilihan menyala oranye. Tekan Gunting, atau ketuk garisnya.</p>
      </Section>

      <Section title="Hasil Potongan" right={<SpeakButton text={sentence.speech} label="" />}>
        {cuts.length === 0 ? (
          <div className="flex items-center gap-3">
            <MiniPoly pts={def.pts} color={def.color} />
            <span className="text-[15px] font-semibold text-slate-700">1 {def.name} masih utuh</span>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {t.map((x) => (
              <li key={x.kind} className="flex items-center gap-3 rounded-xl bg-slate-50 px-2 py-1">
                <MiniPoly pts={sample(x.kind)} color={def.color} />
                <span className="min-w-0 flex-1 text-[15px] font-semibold text-slate-800">{x.name}</span>
                <span className="text-[22px] font-extrabold tabular-nums" style={{ color: 'var(--mod)' }}>
                  ×{x.count}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="font-hand mt-2 text-[17px] font-bold leading-snug text-slate-900">{!cuts.length && joined ? joined : sentence.text}</p>
      </Section>

      <Note>
        Satu bangun datar bisa <b>diurai</b> menjadi beberapa bangun yang lebih kecil. Kalau potongannya disatukan lagi, bangun semula muncul kembali.
      </Note>
    </>
  );
};

export const SusunPanel: React.FC = () => {
  const lab = useSusun((s) => s.lab);
  return lab === 'studio' ? <StudioPanel /> : <GuntingPanel />;
};

/* --------------------------------- dock ---------------------------------- */
export const SusunDock: React.FC = () => {
  const lab = useSusun((s) => s.lab);
  const mode = useSusun((s) => s.mode);
  const nSel = useSusun((s) => s.selected.length);
  const nFree = useSusun((s) => s.free.length);
  const nGuided = useSusun((s) => s.guided.length);
  const cuts = useSusun((s) => s.cuts.length);
  const busy = useSusun((s) => s.queue.length > 0);
  const shape = useSusun((s) => s.shape);

  if (lab === 'studio')
    return (
      <>
        <DockButton onClick={() => rotateSelected(45)} disabled={!nSel}>
          <RotateCw className="h-5 w-5" /> Putar 45°
        </DockButton>
        <DockButton onClick={() => rotateSelected(90)} disabled={!nSel}>
          <RotateCw className="h-5 w-5" /> Putar 90°
        </DockButton>
        <DockButton onClick={flipSelected} disabled={!nSel}>
          <FlipHorizontal2 className="h-5 w-5" /> Balik
        </DockButton>
        <DockButton onClick={deleteSelected} disabled={!nSel}>
          <Trash2 className="h-5 w-5" /> Hapus
        </DockButton>
        {mode === 'bebas' ? (
          <DockButton primary onClick={() => void saveCreationPng()} disabled={!nFree}>
            <Download className="h-5 w-5" /> Simpan PNG
          </DockButton>
        ) : (
          <DockButton onClick={clearBoard} disabled={!nGuided}>
            <Eraser className="h-5 w-5" /> Ulangi Pola
          </DockButton>
        )}
      </>
    );

  const next = () => {
    const i = CUT_SHAPES.findIndex((s) => s.id === shape);
    pickShape(CUT_SHAPES[(i + 1) % CUT_SHAPES.length].id);
  };
  return (
    <>
      <DockButton primary onClick={guntingNext} disabled={busy}>
        <Scissors className="h-5 w-5" /> Gunting
      </DockButton>
      <DockButton onClick={() => setSusun((s) => ({ joinReq: s.joinReq + 1 }))} disabled={!cuts || busy}>
        <Combine className="h-5 w-5" /> Satukan Lagi
      </DockButton>
      <DockButton onClick={next} disabled={busy}>
        <Shapes className="h-5 w-5" /> Bangun Lain
      </DockButton>
    </>
  );
};
