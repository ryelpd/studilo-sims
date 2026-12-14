import React, { useMemo, useState } from 'react';
import { House, Image } from 'lucide-react';
import { applyAll, area, coordTex, ruleTex, sideLengths, vertexLabel } from '../../../math/transform';
import { DENAH_K_CHOICES, DenahMode } from '../../../math/scenarios';
import { setKomp, useKomp } from '../../../store/komposisiStore';
import { COLORS } from '../../canvas/geoParts';
import { denahCenter, denahShape, dilatasiOf } from '../../scenes/komposisi/common';
import { lengthText } from '../../scenes/TransformScene';
import { KatexMath } from '../KatexMath';
import { Chip, CoefSlider, Section, StatusBadge } from '../ui';
import { MathLine, StoryCard, fmtNum } from './common';

/* ============================================================================
 * Penskalaan Foto & Denah: dilation by k, measured sides, area × k² and a
 * "berapa luas sebenarnya?" question with feedback.
 * ========================================================================== */

const kLabel = (k: number) => (k === 0.5 ? '½' : k === 0.25 ? '¼' : k === 0.75 ? '¾' : fmtNum(k));

function update(patch: Partial<{ denahMode: DenahMode; denahK: number; denahCenter: 'O' | 'A' }>, reframe = true) {
  setKomp((s) => ({ ...patch, denahAnswer: '', denahChecked: false, progress: 1, playing: false, frameNonce: reframe ? s.frameNonce + 1 : s.frameNonce }));
}

export const DenahPanel: React.FC = () => {
  const mode = useKomp((s) => s.denahMode);
  const k = useKomp((s) => s.denahK);
  const centerMode = useKomp((s) => s.denahCenter);
  const answer = useKomp((s) => s.denahAnswer);
  const checked = useKomp((s) => s.denahChecked);
  const [wrong, setWrong] = useState<string | null>(null);

  const pre = denahShape({ denahMode: mode });
  const c = denahCenter({ denahMode: mode, denahCenter: centerMode });
  const t = useMemo(() => dilatasiOf(k, c), [k, c.x, c.y]);
  const img = useMemo(() => applyAll(t, pre), [t, pre]);
  const L = area(pre), L2 = area(img);
  const sp = sideLengths(pre), si = sideLengths(img);
  const unit = mode === 'denah' ? 'm' : 'cm';
  const enlarge = k > 1;

  const check = () => {
    const v = Number(answer.replace(/\s/g, '').replace(',', '.'));
    if (!Number.isFinite(v) || answer.trim() === '') {
      setWrong('Tuliskan sebuah bilangan.');
      return;
    }
    if (Math.abs(v - L2) < 0.01) {
      setWrong(null);
      setKomp({ denahChecked: true });
    } else if (Math.abs(v - L * k) < 0.01) {
      setWrong(`Itu L × k. Ingat: panjang dikali k, tetapi luas dikali k² (k × k).`);
    } else {
      setWrong('Belum tepat. Hitung panjang sisi bayangan, atau gunakan L′ = k² × L.');
    }
  };

  return (
    <div className="space-y-3">
      <StoryCard
        title={mode === 'denah' ? 'Penskalaan Denah Rumah' : 'Penskalaan Foto'}
        icon={mode === 'denah' ? <House className="h-4 w-4" /> : <Image className="h-4 w-4" />}
        accent={COLORS.img}
        task={<>tentukan koordinat sudut baru dan luas bayangan untuk faktor skala k yang dipilih.</>}
      >
        {mode === 'denah'
          ? 'Denah rumah berbentuk L digambar pada bidang koordinat (1 satuan = 1 m). Arsitek mendilatasi denah dengan faktor k: k > 1 untuk rancangan yang lebih besar, 0 < k < 1 untuk maket yang lebih kecil.'
          : 'Foto berukuran 4 cm × 3 cm akan dicetak ulang. Ukuran cetakan baru diperoleh dengan dilatasi faktor k: k = 2 atau 3 untuk memperbesar, k = ½ untuk pas foto kecil.'}
      </StoryCard>

      <Section title="Objek">
        <div className="flex gap-1.5">
          <Chip active={mode === 'denah'} color={COLORS.img} onClick={() => update({ denahMode: 'denah' })}>
            <House className="h-3.5 w-3.5" /> Denah rumah
          </Chip>
          <Chip active={mode === 'foto'} color={COLORS.img} onClick={() => update({ denahMode: 'foto' })}>
            <Image className="h-3.5 w-3.5" /> Foto
          </Chip>
        </div>
      </Section>

      <Section title="Dilatasi" accent={COLORS.helper}>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          Faktor skala:
          {DENAH_K_CHOICES.map((v) => (
            <Chip key={v} active={k === v} color={COLORS.helper} onClick={() => update({ denahK: v })}>
              k = {kLabel(v)}
            </Chip>
          ))}
        </div>
        <div className="mt-1.5">
          <CoefSlider label="k" value={k} min={0.25} max={3} step={0.25} color={COLORS.helper} onChange={(v) => update({ denahK: Math.max(0.25, v) })} />
        </div>
        <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          Pusat:
          <Chip active={centerMode === 'O'} color={COLORS.helper} onClick={() => update({ denahCenter: 'O' })}>
            O(0, 0)
          </Chip>
          <Chip active={centerMode === 'A'} color={COLORS.helper} onClick={() => update({ denahCenter: 'A' })}>
            Pojok A({pre[0].x}, {pre[0].y})
          </Chip>
        </div>
        <MathLine className="mt-2 text-[12px]">
          <KatexMath tex={ruleTex(t)} />
        </MathLine>
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
          {enlarge ? 'k > 1: bayangan diperbesar.' : k < 1 ? '0 < k < 1: bayangan diperkecil.' : 'k = 1: ukuran tetap.'} Bentuk tetap sama (sebangun), semua sudut tetap.
        </p>
      </Section>

      <Section title="Ukuran Sisi">
        <table className="w-full text-[12px] tabular-nums">
          <thead>
            <tr className="text-[11px] tracking-wide text-slate-500">
              <th className="py-1 text-left">Sisi</th>
              <th className="py-1 text-left text-blue-600">Asal</th>
              <th className="py-1 text-left text-teal-600">Bayangan</th>
              <th className="py-1 text-right">Rasio</th>
            </tr>
          </thead>
          <tbody>
            {sp.map((len, i) => (
              <tr key={i} className="border-t border-slate-100">
                <td className="py-0.5 font-bold text-slate-700">
                  {vertexLabel(i)}
                  {vertexLabel((i + 1) % sp.length)}
                </td>
                <td className="py-0.5 font-semibold text-blue-700">
                  {lengthText(len)} {unit}
                </td>
                <td className="py-0.5 font-semibold text-teal-700">
                  {lengthText(si[i])} {unit}
                </td>
                <td className="py-0.5 text-right font-semibold text-slate-600">×{fmtNum(si[i] / len)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title={enlarge ? 'Berapa Luas Sebenarnya?' : 'Berapa Luas Bayangannya?'} accent={checked ? '#16a34a' : '#d97706'}>
        <p className="text-[12.5px] leading-snug text-slate-700">
          Luas {mode === 'denah' ? 'denah' : 'foto'} asal <b className="text-blue-700">L = {fmtNum(L)} {unit}²</b>. Setelah dilatasi dengan k = {kLabel(k)}, berapa luas{' '}
          {mode === 'denah' ? (enlarge ? 'rumah hasil rancangan' : 'maketnya') : 'cetakan barunya'} <b className="text-teal-700">L′</b>?
        </p>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-sm font-bold text-teal-700">L′ =</span>
          <input
            value={answer}
            inputMode="decimal"
            onChange={(e) => {
              setKomp({ denahAnswer: e.target.value, denahChecked: false });
              setWrong(null);
            }}
            onKeyDown={(e) => e.key === 'Enter' && check()}
            aria-label="Jawaban luas bayangan"
            className="w-20 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-sm font-semibold tabular-nums text-slate-800 outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
          />
          <span className="text-sm text-slate-600">{unit}²</span>
          <button type="button" onClick={check} className="ml-auto rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800">
            Periksa
          </button>
        </div>
        <div className="mt-2">
          {checked ? (
            <StatusBadge tone="good">Benar! L′ = {fmtNum(L2)} {unit}²</StatusBadge>
          ) : wrong ? (
            <StatusBadge tone="bad">{wrong}</StatusBadge>
          ) : null}
        </div>
        {checked && (
          <MathLine className="mt-2">
            <KatexMath tex={`L' = k^2 \\times L = \\left(${coordTex(k)}\\right)^2 \\times ${coordTex(L)} = ${coordTex(k * k)} \\times ${coordTex(L)} = ${coordTex(L2)}\\ \\text{${unit}}^2`} />
          </MathLine>
        )}
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">Panjang setiap sisi dikali k, jadi luas dikali k × k = k².</p>
      </Section>
    </div>
  );
};
