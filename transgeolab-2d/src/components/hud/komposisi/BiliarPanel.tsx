import React, { useMemo } from 'react';
import { CircleDot } from 'lucide-react';
import { coordTex, ptTex } from '../../../math/transform';
import { CUSHIONS, CUSHION_LINE, Cushion, POCKETS, POCKET_LABEL, SHOT_PROBLEM_TEXT, billiardShot, onCushion } from '../../../math/scenarios';
import { setKomp, useKomp } from '../../../store/komposisiStore';
import { COLORS } from '../../canvas/geoParts';
import { KatexMath } from '../KatexMath';
import { Chip, Section, StatusBadge } from '../ui';
import { MathLine, StoryCard, fmtNum } from './common';

/* ============================================================================
 * Lintasan Biliar: choose 1–2 cushions and the target pocket; the reflected
 * pocket gives the aim point. Shows the reflection steps and bounce points.
 * ========================================================================== */

const CUSHION_NAME: Record<Cushion, string> = { bawah: 'Bawah', atas: 'Atas', kiri: 'Kiri', kanan: 'Kanan' };

const mirrorTex = (c: Cushion) => `M_{${CUSHION_LINE[c].replace(/\s/g, '')}}`;
const primes = (n: number) => "'".repeat(n);

function setCushions(cushions: Cushion[]) {
  setKomp((s) => ({ cushions, progress: 0, playing: false, frameNonce: s.frameNonce + 1 }));
}

export const BiliarPanel: React.FC = () => {
  const ball = useKomp((s) => s.ball);
  const pocket = useKomp((s) => s.pocket);
  const cushions = useKomp((s) => s.cushions);
  const shot = useMemo(() => billiardShot(ball, pocket, cushions), [ball, pocket, cushions]);
  const target = POCKETS[pocket];
  const n = cushions.length;

  const pickCushion = (slot: number, c: Cushion) => {
    const next = [...cushions];
    next[slot] = c;
    setCushions(next);
  };
  const setCount = (count: number) => {
    if (count === 1) setCushions([cushions[0]]);
    else {
      // prefer a second cushion that gives a working shot
      const options = CUSHIONS.filter((c) => c !== cushions[0] && !onCushion(target, c));
      const good = options.find((c) => billiardShot(ball, pocket, [cushions[0], c]).valid);
      setCushions([cushions[0], good ?? options[0] ?? 'kiri']);
    }
  };

  // reflection steps: T → T' (across the last cushion) → T'' (across the first)
  const reflSteps = [];
  for (let j = n - 1, m = 1; j >= 0; j--, m++) {
    reflSteps.push(`T${primes(m - 1)}${ptTex(shot.virtuals[j + 1])} \\xrightarrow{${mirrorTex(cushions[j])}} T${primes(m)}${ptTex(shot.virtuals[j])}`);
  }
  const aim = shot.virtuals[0];
  const slope = Math.abs(aim.x - ball.x) < 1e-9 ? null : (aim.y - ball.y) / (aim.x - ball.x);

  return (
    <div className="space-y-3">
      <StoryCard
        title="Lintasan Biliar"
        icon={<CircleDot className="h-4 w-4" />}
        accent="#2f855a"
        task={<>pilih tepi pantul (1 atau 2) agar bola putih masuk ke lubang sasaran. Seret bola atau klik lubang lain di kanvas.</>}
      >
        Trik pemain biliar: <b>cerminkan lubang sasaran terhadap tepi meja</b>, lalu bidik bayangannya. Karena sudut datang = sudut pantul, bola memantul tepat ke lubang.
      </StoryCard>

      <Section title="Tepi Pantul" accent={COLORS.helper}>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          Jumlah pantulan:
          <Chip active={n === 1} color={COLORS.helper} onClick={() => setCount(1)}>
            1 tepi
          </Chip>
          <Chip active={n === 2} color={COLORS.helper} onClick={() => setCount(2)}>
            2 tepi
          </Chip>
        </div>
        {cushions.map((cur, slot) => (
          <div key={slot} className="mt-2">
            <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-slate-500">Tepi ke-{slot + 1}</div>
            <div className="grid grid-cols-4 gap-1">
              {CUSHIONS.map((c) => {
                const same = slot > 0 ? cushions[slot - 1] === c : n > 1 && cushions[1] === c;
                const onTarget = slot === n - 1 && onCushion(target, c);
                return (
                  <Chip
                    key={c}
                    active={cur === c}
                    color={COLORS.helper}
                    disabled={same || onTarget}
                    title={onTarget ? 'Lubang sasaran ada di tepi ini' : same ? 'Tidak boleh sama dengan tepi sebelumnya/berikutnya' : CUSHION_LINE[c]}
                    onClick={() => pickCushion(slot, c)}
                    className="px-1! text-[11px]!"
                  >
                    {CUSHION_NAME[c]}
                  </Chip>
                );
              })}
            </div>
          </div>
        ))}
      </Section>

      <Section title="Lubang Sasaran">
        <div className="grid grid-cols-3 gap-1">
          {POCKETS.map((_, i) => (
            <Chip key={i} active={pocket === i} color="#a16207" onClick={() => setKomp((s) => ({ pocket: i, progress: 0, playing: false, frameNonce: s.frameNonce + 1 }))} className="px-1! text-[11px]!">
              {POCKET_LABEL[i]}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Status Pukulan" accent={shot.valid ? '#16a34a' : '#dc2626'}>
        {shot.valid ? <StatusBadge tone="good">Lintasan masuk lubang sasaran</StatusBadge> : <StatusBadge tone="bad">Pukulan belum berhasil</StatusBadge>}
        {shot.problem && <p className="mt-1.5 text-[12px] leading-snug text-slate-600">{SHOT_PROBLEM_TEXT[shot.problem]}</p>}
        <p className="mt-1.5 text-[11px] text-slate-500">Tekan “Pukul Bola” di dok bawah untuk melihat bola bergerak.</p>
      </Section>

      <Section title="Langkah Matematika">
        <p className="text-[12px] leading-snug text-slate-600">
          1. Cerminkan lubang T{ptTexText(target)} terhadap tepi pantul{n > 1 ? ' (mulai dari tepi terakhir)' : ''}:
        </p>
        {reflSteps.map((tex, i) => (
          <MathLine key={i} className="mt-1 text-[12px]">
            <KatexMath tex={tex} />
          </MathLine>
        ))}
        <p className="mt-2 text-[12px] leading-snug text-slate-600">
          2. Bidik dari bola B ke titik bidik T{primes(n)}
          {slope !== null ? ' (gradien garis bidik):' : ' (garis bidik tegak):'}
        </p>
        <MathLine className="mt-1 text-[12px]">
          <KatexMath
            tex={
              slope !== null
                ? `m = \\frac{${coordTex(aim.y)} - ${paren(ball.y)}}{${coordTex(aim.x)} - ${paren(ball.x)}} = ${slopeTex(slope)}`
                : `x = ${coordTex(ball.x)}`
            }
          />
        </MathLine>
        {shot.angles.length > 0 && (
          <>
            <p className="mt-2 text-[12px] leading-snug text-slate-600">3. Titik pantul (perpotongan garis bidik dengan tepi):</p>
            {shot.points.slice(1, 1 + shot.angles.length).map((q, i) => (
              <MathLine key={i} className="mt-1 text-[12px]">
                <KatexMath tex={`P_{${i + 1}}(${coordTex(q.x)},\\, ${coordTex(q.y)})\\ \\text{pada } ${CUSHION_LINE[cushions[i]].replace(/\s/g, '')},\\ \\alpha \\approx ${shot.angles[i].toFixed(1).replace('.', '{,}')}^\\circ`} />
              </MathLine>
            ))}
          </>
        )}
        <p className="mt-2 text-[11px] leading-snug text-slate-500">Sudut datang = sudut pantul (α) karena pencerminan mempertahankan besar sudut.</p>
      </Section>
    </div>
  );
};

const paren = (v: number) => (v < 0 ? `(${coordTex(v)})` : coordTex(v));
const slopeTex = (m: number) => coordTex(m);
const ptTexText = (p: { x: number; y: number }) => `(${fmtNum(p.x)}, ${fmtNum(p.y)})`;
