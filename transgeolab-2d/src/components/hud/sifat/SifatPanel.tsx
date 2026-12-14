import React, { useMemo } from 'react';
import { Layers, Ruler, Triangle, Square, RotateCw, BadgeCheck } from 'lucide-react';
import { ORIENTATION_LABEL, applyAll, compareProperties, fmtCoord } from '../../../math/transform';
import { getGeo, setGeo, useActiveTransform, useGeo } from '../../../store/geoStore';
import { COLORS } from '../../canvas/geoParts';
import { lengthText } from '../../scenes/TransformScene';
import { DockButton, Section, StatusBadge } from '../ui';
import { AnimationControls, ParamSection, ShapeSection } from '../transformasi/TransformPanel';

/* ============================================================================
 * Modul 2 — Inspektor Sifat Bayangan: five properties compared live.
 * ========================================================================== */

const num = (v: number, digits = 2) => {
  if (Math.abs(v - Math.round(v)) < 1e-9) return `${Math.round(v)}`;
  return Number(v.toFixed(digits)).toString().replace('.', ',');
};

const Row: React.FC<{
  icon: React.ReactNode;
  title: string;
  pre: string;
  img: string;
  verdict: string;
  ok: boolean;
}> = ({ icon, title, pre, img, verdict, ok }) => (
  <div className="rounded-2xl bg-white/70 p-2.5 ring-1 ring-slate-200/70">
    <div className="flex items-center gap-2">
      <span className={`flex h-6 w-6 items-center justify-center rounded-lg ${ok ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{icon}</span>
      <span className="text-[13px] font-bold text-slate-800">{title}</span>
      <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold ${ok ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>{verdict}</span>
    </div>
    <div className="mt-1.5 grid grid-cols-2 gap-2 text-[12px] tabular-nums">
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-wide text-blue-500">Asal</div>
        <div className="font-semibold text-blue-700">{pre}</div>
      </div>
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-wide text-teal-500">Bayangan</div>
        <div className="font-semibold text-teal-700">{img}</div>
      </div>
    </div>
  </div>
);

export const SifatPanel: React.FC = () => {
  const t = useActiveTransform();
  const pre = useGeo((s) => s.vertices);
  const notes = useGeo((s) => s.notes);
  const img = useMemo(() => applyAll(t, pre), [t, pre]);
  const r = useMemo(() => compareProperties(pre, img), [pre, img]);

  const k = t.kind === 'dilatasi' ? t.k : 1;
  const ratioText = r.sides.ratio === null ? '—' : num(r.sides.ratio);

  return (
    <div className="space-y-3">
      <Section title="Hubungan Bangun" accent={COLORS.helper}>
        <div className="flex items-center gap-2">
          <BadgeCheck className="h-5 w-5 text-violet-600" />
          {r.relation === 'kongruen' && <StatusBadge tone="good">KONGRUEN (≅)</StatusBadge>}
          {r.relation === 'sebangun' && <StatusBadge tone="info">SEBANGUN (∼), skala {ratioText}</StatusBadge>}
          {r.relation === 'tidak-terdefinisi' && <StatusBadge tone="warn">Tidak terdefinisi (k = 0 / titik segaris)</StatusBadge>}
        </div>
        <p className="mt-1.5 text-[12px] leading-snug text-slate-600">
          {r.relation === 'kongruen'
            ? 'Bentuk dan ukuran sama persis. Translasi, refleksi, dan rotasi adalah isometri (mempertahankan jarak).'
            : r.relation === 'sebangun'
              ? `Bentuk sama, ukuran berubah. Panjang sisi ×|k| = ${num(Math.abs(k))}, luas ×k² = ${num(k * k)}.`
              : 'Bayangan menyusut menjadi satu titik atau garis.'}
        </p>
      </Section>

      <Section title="5 Sifat Bayangan">
        <div className="space-y-2">
          <Row
            icon={<Ruler className="h-3.5 w-3.5" />}
            title="Panjang sisi"
            pre={r.sides.pre.map(lengthText).join(' · ')}
            img={r.sides.img.map(lengthText).join(' · ')}
            verdict={r.sides.preserved ? 'Tetap' : `×${ratioText}`}
            ok={r.sides.preserved}
          />
          <Row
            icon={<Triangle className="h-3.5 w-3.5" />}
            title="Besar sudut"
            pre={r.angles.pre.map((a) => `${num(a, 1)}°`).join(' · ')}
            img={r.angles.img.map((a) => `${num(a, 1)}°`).join(' · ')}
            verdict={r.angles.preserved ? 'Tetap' : 'Berubah'}
            ok={r.angles.preserved}
          />
          <Row
            icon={<Square className="h-3.5 w-3.5" />}
            title="Luas"
            pre={`${num(r.area.pre)} satuan²`}
            img={`${num(r.area.img)} satuan²`}
            verdict={r.area.preserved ? 'Tetap' : `×${r.area.ratio === null ? '—' : num(r.area.ratio)}`}
            ok={r.area.preserved}
          />
          <Row
            icon={<RotateCw className="h-3.5 w-3.5" />}
            title="Orientasi (A→B→C)"
            pre={ORIENTATION_LABEL[r.orientation.pre]}
            img={ORIENTATION_LABEL[r.orientation.img]}
            verdict={r.orientation.preserved ? 'Tetap' : 'Terbalik'}
            ok={r.orientation.preserved}
          />
        </div>
        {t.kind === 'refleksi' && (
          <p className="mt-2 text-[11px] leading-snug text-slate-500">
            Refleksi membalik urutan titik: bayangan tetap kongruen, tetapi seperti melihat tangan kanan di cermin menjadi tangan kiri.
          </p>
        )}
        {t.kind === 'dilatasi' && t.k < 0 && (
          <p className="mt-2 text-[11px] leading-snug text-slate-500">
            k = {fmtCoord(t.k)}: bayangan terbalik di sisi lain pusat, tetapi orientasinya tetap (setara rotasi 180° lalu diperbesar).
          </p>
        )}
      </Section>

      <ParamSection />
      <ShapeSection />

      <Section title="Catatan Pengamatan">
        <textarea
          value={notes}
          onChange={(e) => setGeo({ notes: e.target.value })}
          placeholder="Tulis kesimpulanmu… (tersimpan otomatis)"
          rows={3}
          className="w-full resize-none rounded-xl bg-white/80 p-2 text-[13px] text-slate-700 outline-none ring-1 ring-slate-200 focus:ring-violet-400"
        />
      </Section>
    </div>
  );
};

export const SifatDock: React.FC = () => {
  const overlay = useGeo((s) => s.overlay);
  return (
    <>
      <AnimationControls />
      <span className="mx-1 h-6 w-px bg-slate-200" />
      <DockButton
        primary={!overlay}
        onClick={() => setGeo(getGeo().overlay ? { overlay: false, overlayT: 0 } : { overlay: true, overlayT: 0, progress: 1, playing: false })}
        title="Geser bayangan kembali ke bangun asal untuk membandingkan"
      >
        <Layers className="h-4 w-4" /> {overlay ? 'Lepas Tumpukan' : 'Tumpuk untuk Cek Kongruensi'}
      </DockButton>
    </>
  );
};
