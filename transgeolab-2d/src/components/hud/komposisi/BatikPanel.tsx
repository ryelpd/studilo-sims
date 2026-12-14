import React, { useMemo } from 'react';
import { Shapes } from 'lucide-react';
import { Transform, coordTex } from '../../../math/transform';
import { BATIK_FABRIC, BatikGen, batikBlock, batikCopies, batikFit, batikRepeats } from '../../../math/scenarios';
import { setKomp, useKomp } from '../../../store/komposisiStore';
import { COLORS } from '../../canvas/geoParts';
import { CHAIN_COLORS } from '../../scenes/komposisi/common';
import { KatexMath } from '../KatexMath';
import { Chip, CoefSlider, Section, StatusBadge } from '../ui';
import { MathLine, StoryCard } from './common';

/* ============================================================================
 * Motif Batik / Pengubinan: block generators + translation repeat + check.
 * ========================================================================== */

const GENS: Array<{ id: BatikGen; label: string; note: string }> = [
  { id: 'translasi', label: 'Translasi saja', note: 'Motif hanya digeser berulang-ulang.' },
  { id: 'refleksi', label: 'Refleksi', note: 'Motif dicerminkan terhadap garis x = 2 dan y = 2 sehingga membentuk blok simetris 4 × 4.' },
  { id: 'rotasi90', label: 'Rotasi 90°', note: 'Motif diputar 90°, 180°, 270° pada pusat P(2, 2): pola baling-baling seperti kawung.' },
  { id: 'rotasi180', label: 'Rotasi 180°', note: 'Motif diputar setengah putaran pada pusat P(2, 1): blok 4 × 2.' },
];

function genTex(chain: Transform[]): string {
  if (chain.length === 0) return '\\text{motif asal}';
  return chain
    .map((t) => {
      if (t.kind === 'refleksi') return t.mirror === 'x=h' ? `M_{x=${coordTex(t.h)}}` : `M_{y=${coordTex(t.k)}}`;
      if (t.kind === 'rotasi') return `R[P(${coordTex(t.cx)},${coordTex(t.cy)}),\\,${t.deg}^\\circ]`;
      return '';
    })
    .join(' \\text{ lalu } ');
}

const FIT_TEXT = { pas: 'pas', celah: 'ada celah', tumpang: 'tumpang tindih' } as const;

export const BatikPanel: React.FC = () => {
  const gen = useKomp((s) => s.batikGen);
  const a = useKomp((s) => s.batikA);
  const b = useKomp((s) => s.batikB);
  const block = useMemo(() => batikBlock(gen), [gen]);
  const copies = useMemo(() => batikCopies(gen, a, b), [gen, a, b]);
  const fit = batikFit(gen, a, b);
  const { nx, ny } = batikRepeats(a, b);
  const info = GENS.find((g) => g.id === gen)!;

  return (
    <div className="space-y-3">
      <StoryCard
        title="Motif Batik & Pengubinan"
        icon={<Shapes className="h-4 w-4" />}
        accent="#92400e"
        task={<>pilih transformasi pembentuk blok, lalu atur vektor geser agar kain {BATIK_FABRIC.w} × {BATIK_FABRIC.h} tertutup rapat tanpa celah dan tanpa tumpang tindih.</>}
      >
        Perajin batik membuat satu <b className="text-blue-700">motif dasar</b>, lalu mencerminkan, memutar, dan menggesernya berulang kali hingga kain penuh pola simetris.
      </StoryCard>

      <Section title="1 · Transformasi Pembentuk Blok" accent={COLORS.helper}>
        <div className="grid grid-cols-2 gap-1.5">
          {GENS.map((g) => (
            <Chip key={g.id} active={gen === g.id} color={COLORS.helper} onClick={() => setKomp({ batikGen: g.id, progress: 0, playing: true })}>
              {g.label}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-[12px] leading-snug text-slate-600">{info.note}</p>
        <ul className="mt-2 space-y-1">
          {block.chains.map((chain, i) => (
            <li key={i} className="flex items-center gap-2 rounded-xl bg-slate-50 px-2 py-1 text-[12px]">
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: CHAIN_COLORS[i % CHAIN_COLORS.length] }} />
              <span className="shrink-0 font-semibold text-slate-600">Ubin {i + 1}</span>
              <span className="lab-scroll min-w-0 flex-1 overflow-x-auto whitespace-nowrap py-0.5">
                <KatexMath tex={genTex(chain)} />
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Ukuran satu blok: <b>{block.w} × {block.h}</b> satuan.
        </p>
      </Section>

      <Section title="2 · Translasi Pengulangan" accent={COLORS.helper}>
        <CoefSlider label="a" value={a} min={1} max={8} step={1} color={COLORS.helper} onChange={(v) => setKomp({ batikA: Math.max(1, Math.round(v)), progress: 1, playing: false })} />
        <CoefSlider label="b" value={b} min={1} max={8} step={1} color={COLORS.helper} onChange={(v) => setKomp({ batikB: Math.max(1, Math.round(v)), progress: 1, playing: false })} />
        <MathLine className="mt-1.5 text-center">
          <KatexMath tex={`T_1 = \\binom{${a}}{0},\\quad T_2 = \\binom{0}{${b}}`} />
        </MathLine>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Blok diulang {nx} × {ny} kali → {copies.length} motif.
        </p>
      </Section>

      <Section title="Cek Pengubinan" accent={fit.perfect ? '#16a34a' : '#d97706'}>
        {fit.perfect ? <StatusBadge tone="good">Rapat: tanpa celah & tanpa tumpang tindih</StatusBadge> : <StatusBadge tone="warn">Belum rapat</StatusBadge>}
        <div className="mt-2 grid grid-cols-2 gap-2 text-[12px]">
          <div className="rounded-xl bg-slate-50 px-2 py-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Arah mendatar</div>
            <div className="font-semibold text-slate-800">
              a = {a} vs lebar {block.w}: {FIT_TEXT[fit.x]}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 px-2 py-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Arah tegak</div>
            <div className="font-semibold text-slate-800">
              b = {b} vs tinggi {block.h}: {FIT_TEXT[fit.y]}
            </div>
          </div>
        </div>
        <p className="mt-1.5 text-[12px] leading-snug text-slate-600">
          Pengubinan rapat terjadi jika vektor geser sama dengan ukuran blok: a = {block.w} dan b = {block.h}.
        </p>
        {!fit.perfect && (
          <button
            type="button"
            onClick={() => setKomp({ batikA: block.w, batikB: block.h, progress: 0, playing: true })}
            className="mt-2 w-full rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            Samakan vektor geser dengan ukuran blok
          </button>
        )}
      </Section>
    </div>
  );
};
