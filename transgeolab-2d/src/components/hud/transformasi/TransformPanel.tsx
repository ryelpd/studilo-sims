import React, { useMemo } from 'react';
import { Crosshair, Minus, Pause, Play, Plus } from 'lucide-react';
import {
  MIRROR_LABEL,
  MirrorKind,
  ROTATION_SNAPS,
  SHAPE_LABEL,
  ShapeKind,
  Transform,
  apply,
  applyAll,
  center,
  coordTex,
  describe,
  ptTex,
  ruleTex,
  vertexLabel,
  fmtCoord,
} from '../../../math/transform';
import {
  animateBoardView,
  frameView,
  getGeo,
  patchTransform,
  setGeo,
  setShape,
  useActiveTransform,
  useGeo,
} from '../../../store/geoStore';
import { playAnimation } from '../../../store/useAnimation';
import { COLORS } from '../../canvas/geoParts';
import { KatexMath } from '../KatexMath';
import { Chip, CoefSlider, DockButton, NumberInput, Section } from '../ui';

/* ============================================================================
 * Modul 1 — Lab 4 Transformasi Geometri (inspector + dock). The shape and
 * coordinate sections are reused by Modul 2.
 * ========================================================================== */

export const ShapeSection: React.FC = () => {
  const shape = useGeo((s) => s.shape);
  const n = useGeo((s) => s.vertices.length);
  const addVertex = () =>
    setGeo((s) => {
      if (s.vertices.length >= 8) return {};
      const a = s.vertices[s.vertices.length - 1];
      const b = s.vertices[0];
      return { shape: 'bebas', vertices: [...s.vertices, { x: Math.round((a.x + b.x) / 2) - 1, y: Math.round((a.y + b.y) / 2) + 1 }] };
    });
  const removeVertex = () => setGeo((s) => (s.vertices.length <= 3 ? {} : { shape: 'bebas', vertices: s.vertices.slice(0, -1) }));
  return (
    <Section title="Bangun Asal" accent={COLORS.pre}>
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(SHAPE_LABEL) as ShapeKind[]).map((k) => (
          <Chip key={k} active={shape === k} color={COLORS.pre} onClick={() => setShape(k)}>
            {SHAPE_LABEL[k]}
          </Chip>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
        <span>Seret titik sudut biru di kanvas.</span>
        <span className="ml-auto flex items-center gap-1">
          <button type="button" title="Kurangi titik sudut" onClick={removeVertex} disabled={n <= 3} className="rounded-lg bg-slate-100 p-1 disabled:opacity-40">
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-12 text-center font-semibold">{n} titik</span>
          <button type="button" title="Tambah titik sudut" onClick={addVertex} disabled={n >= 8} className="rounded-lg bg-slate-100 p-1 disabled:opacity-40">
            <Plus className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>
    </Section>
  );
};

const MIRRORS: MirrorKind[] = ['sumbu-x', 'sumbu-y', 'O', 'y=x', 'y=-x', 'x=h', 'y=k'];

const CenterPicker: React.FC<{ t: Transform & { center: 'O' | 'P'; cx: number; cy: number } }> = ({ t }) => (
  <div className="space-y-1.5">
    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
      Pusat:
      <Chip active={t.center === 'O'} color={COLORS.helper} onClick={() => patchTransform({ center: 'O' })}>
        O(0, 0)
      </Chip>
      <Chip active={t.center === 'P'} color={COLORS.helper} onClick={() => patchTransform({ center: 'P' })}>
        Titik P(a, b)
      </Chip>
    </div>
    {t.center === 'P' && (
      <div className="flex items-center gap-2 text-sm">
        <span className="font-bold italic text-violet-700">a</span>
        <NumberInput value={t.cx} onChange={(cx) => patchTransform({ cx })} />
        <span className="font-bold italic text-violet-700">b</span>
        <NumberInput value={t.cy} onChange={(cy) => patchTransform({ cy })} />
        <span className="text-[11px] text-slate-500">atau seret P</span>
      </div>
    )}
  </div>
);

export const ParamSection: React.FC = () => {
  const t = useActiveTransform();
  const snap = useGeo((s) => s.snap);
  return (
    <Section title={`Parameter ${t.kind === 'translasi' ? 'Translasi' : t.kind === 'refleksi' ? 'Refleksi' : t.kind === 'rotasi' ? 'Rotasi' : 'Dilatasi'}`} accent={COLORS.helper}>
      {t.kind === 'translasi' && (
        <div className="space-y-1.5">
          <div className="mb-1 text-center">
            <KatexMath tex={`T = \\begin{pmatrix} ${coordTex(t.a)} \\\\ ${coordTex(t.b)} \\end{pmatrix}`} className="text-base" />
          </div>
          <CoefSlider label="a" value={t.a} min={-10} max={10} step={0.5} color={COLORS.helper} onChange={(a) => patchTransform({ a })} />
          <CoefSlider label="b" value={t.b} min={-10} max={10} step={0.5} color={COLORS.helper} onChange={(b) => patchTransform({ b })} />
          <p className="text-[11px] leading-snug text-slate-500">a: kanan (+) / kiri (−), b: atas (+) / bawah (−). Seret ujung panah ungu di kanvas.</p>
        </div>
      )}
      {t.kind === 'refleksi' && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {MIRRORS.map((m) => (
              <Chip key={m} active={t.mirror === m} color={COLORS.helper} onClick={() => patchTransform({ mirror: m })}>
                {MIRROR_LABEL[m]}
              </Chip>
            ))}
          </div>
          {t.mirror === 'x=h' && <CoefSlider label="h" value={t.h} min={-10} max={10} step={0.5} color={COLORS.helper} onChange={(h) => patchTransform({ h })} />}
          {t.mirror === 'y=k' && <CoefSlider label="k" value={t.k} min={-10} max={10} step={0.5} color={COLORS.helper} onChange={(k) => patchTransform({ k })} />}
          {(t.mirror === 'x=h' || t.mirror === 'y=k') && <p className="text-[11px] text-slate-500">Seret pegangan ungu pada garis cermin untuk menggesernya.</p>}
        </div>
      )}
      {t.kind === 'rotasi' && (
        <div className="space-y-2">
          <CenterPicker t={t} />
          <div className="grid grid-cols-3 gap-1.5">
            {ROTATION_SNAPS.map((d) => (
              <Chip key={d} active={t.deg === d} color={COLORS.helper} onClick={() => patchTransform({ deg: d })}>
                {d > 0 ? `+${d}°` : `${d}°`}
              </Chip>
            ))}
          </div>
          <CoefSlider label="θ" value={t.deg} min={-360} max={360} step={snap ? 90 : 15} color={COLORS.helper} onChange={(deg) => patchTransform({ deg })} />
          <p className="text-[11px] text-slate-500">
            θ positif = berlawanan arah jarum jam, θ negatif = searah jarum jam.
            {snap ? ' Slider terkunci ke kelipatan 90° (matikan Snap untuk sudut lain).' : ''}
          </p>
        </div>
      )}
      {t.kind === 'dilatasi' && (
        <div className="space-y-2">
          <CenterPicker t={t} />
          <CoefSlider label="k" value={t.k} min={-3} max={3} step={0.25} color={COLORS.helper} onChange={(k) => patchTransform({ k })} />
          <div className="flex flex-wrap gap-1.5">
            {[-2, -1, -0.5, 0.5, 1.5, 2, 3].map((k) => (
              <Chip key={k} active={t.k === k} color={COLORS.helper} onClick={() => patchTransform({ k })}>
                {k === 0.5 ? '½' : k === -0.5 ? '−½' : fmtCoord(k)}
              </Chip>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-slate-500">
            {Math.abs(t.k) > 1 ? 'Perbesaran' : Math.abs(t.k) < 1 && t.k !== 0 ? 'Pengecilan' : t.k === 0 ? 'k = 0: semua titik menyatu di pusat' : 'Ukuran tetap'}
            {t.k < 0 ? ' · k negatif: bayangan terbalik di sisi lain pusat.' : '.'}
          </p>
        </div>
      )}
    </Section>
  );
};

export const FormulaSection: React.FC = () => {
  const t = useActiveTransform();
  const pre = useGeo((s) => s.vertices);
  const a = pre[0];
  const a1 = apply(t, a);
  const example = useMemo(() => {
    switch (t.kind) {
      case 'translasi':
        return `A${ptTex(a)} \\to A'(${coordTex(a.x)} + ${t.a < 0 ? `(${coordTex(t.a)})` : coordTex(t.a)},\\; ${coordTex(a.y)} + ${t.b < 0 ? `(${coordTex(t.b)})` : coordTex(t.b)}) = A'${ptTex(a1)}`;
      case 'dilatasi': {
        const c = center(t);
        const k = t.k < 0 ? `(${coordTex(t.k)})` : coordTex(t.k);
        if (t.center === 'O') return `A${ptTex(a)} \\to A'(${k}\\cdot${coordTex(a.x)},\\; ${k}\\cdot${coordTex(a.y)}) = A'${ptTex(a1)}`;
        return `A${ptTex(a)} \\to A'${ptTex(a1)}\\;\\text{(jarak ke P dikali } ${coordTex(t.k)}\\text{; P}${ptTex(c)}\\text{)}`;
      }
      default:
        return `A${ptTex(a)} \\to A'${ptTex(a1)}`;
    }
  }, [t, a, a1]);
  return (
    <Section title="Rumus Bayangan">
      <p className="mb-1 text-xs font-semibold text-slate-600">{describe(t)}</p>
      <div className="overflow-x-auto rounded-xl bg-slate-50 px-2 py-2 text-[13px]">
        <KatexMath tex={ruleTex(t)} />
      </div>
      <div className="mt-1.5 overflow-x-auto px-1 text-[13px] text-slate-700">
        <KatexMath tex={example} />
      </div>
    </Section>
  );
};

export const CoordTable: React.FC = () => {
  const t = useActiveTransform();
  const pre = useGeo((s) => s.vertices);
  const img = useMemo(() => applyAll(t, pre), [t, pre]);
  return (
    <Section title="Tabel Koordinat">
      <table className="w-full text-[13px] tabular-nums">
        <thead>
          <tr className="text-[11px] uppercase tracking-wide text-slate-500">
            <th className="py-1 text-left">Titik</th>
            <th className="py-1 text-left text-blue-600">Asal</th>
            <th className="py-1 text-left text-teal-600">Bayangan</th>
          </tr>
        </thead>
        <tbody>
          {pre.map((p, i) => (
            <tr key={i} className="border-t border-slate-100">
              <td className="py-1 font-bold text-slate-700">{vertexLabel(i)}</td>
              <td className="py-1 font-semibold text-blue-700">({fmtCoord(p.x)}, {fmtCoord(p.y)})</td>
              <td className="py-1 font-semibold text-teal-700">
                {vertexLabel(i, 1)}({fmtCoord(img[i].x)}, {fmtCoord(img[i].y)})
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
};

export const TransformPanel: React.FC = () => (
  <div className="space-y-3">
    <ParamSection />
    <FormulaSection />
    <CoordTable />
    <ShapeSection />
  </div>
);

/* --------------------------------------------------------------------- dock */

export function centerOnShapes() {
  const s = getGeo();
  const t = s.transforms[s.tab];
  const pts = [...s.vertices, ...applyAll(t, s.vertices)];
  if (t.kind === 'rotasi' || t.kind === 'dilatasi') pts.push(center(t));
  animateBoardView(frameView(pts));
}

export const AnimationControls: React.FC = () => {
  const progress = useGeo((s) => s.progress);
  const playing = useGeo((s) => s.playing);
  return (
    <>
      <DockButton primary onClick={() => (playing ? setGeo({ playing: false }) : playAnimation())} title="Putar animasi dari bangun asal ke bayangan">
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {playing ? 'Jeda' : 'Putar Animasi Transformasi'}
      </DockButton>
      <label className="flex items-center gap-2 px-2 text-xs font-semibold text-slate-600">
        Progres
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(progress * 100)}
          onChange={(e) => setGeo({ progress: Number(e.target.value) / 100, playing: false })}
          className="w-32 cursor-pointer"
          style={{ accentColor: COLORS.img }}
          aria-label="Progres animasi"
        />
        <span className="w-9 text-right tabular-nums">{Math.round(progress * 100)}%</span>
      </label>
    </>
  );
};

export const TransformDock: React.FC = () => (
  <>
    <AnimationControls />
    <span className="mx-1 h-6 w-px bg-slate-200" />
    <DockButton onClick={centerOnShapes} title="Bingkai bangun asal dan bayangan">
      <Crosshair className="h-4 w-4" /> Pusatkan
    </DockButton>
  </>
);
