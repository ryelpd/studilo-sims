import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Bot, Lightbulb, RotateCcw, RotateCw, Trash2 } from 'lucide-react';
import { coordTex } from '../../../math/transform';
import { ROBOT_LEVELS, RobotMove, RobotPose, normHeading, simulateRobot } from '../../../math/scenarios';
import { MAX_ROBOT_MOVES, setKomp, useKomp } from '../../../store/komposisiStore';
import { COLORS } from '../../canvas/geoParts';
import { KatexMath } from '../KatexMath';
import { Chip, NumberInput, Section, StatusBadge } from '../ui';
import { MathLine, SmallIconButton, StoryCard, fmtNum } from './common';

/* ============================================================================
 * Navigasi Robot: map picker, command builder (translations + 90° turns),
 * command list with the pose after each command, and the check.
 * ========================================================================== */

const HEADING_NAME: Record<number, string> = { 0: 'kanan', 90: 'atas', 180: 'kiri', 270: 'bawah' };
const HEADING_ARROW: Record<number, string> = { 0: '→', 90: '↑', 180: '←', 270: '↓' };
const headingText = (h: number) => `${HEADING_NAME[normHeading(h)] ?? `${normHeading(h)}°`} (${normHeading(h)}°)`;

function setMoves(update: (m: RobotMove[]) => RobotMove[]) {
  setKomp((s) => ({ robotMoves: update(s.robotMoves).slice(0, MAX_ROBOT_MOVES), progress: 0, playing: false }));
}

const moveTex = (m: RobotMove, k: number) =>
  m.kind === 'translasi' ? `T\\binom{${coordTex(m.a)}}{${coordTex(m.b)}}` : `R[P_{${k}},\\, ${m.deg > 0 ? '+' : ''}${m.deg}^\\circ]`;

const poseTex = (p: RobotPose, k: number) => `P_{${k}}(${coordTex(p.x)},\\, ${coordTex(p.y)})`;

export const RobotPanel: React.FC = () => {
  const levelIdx = useKomp((s) => s.robotLevel);
  const moves = useKomp((s) => s.robotMoves);
  const level = ROBOT_LEVELS[levelIdx] ?? ROBOT_LEVELS[0];
  const sim = useMemo(() => simulateRobot(level, moves), [level, moves]);
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [hint, setHint] = useState(false);

  const sumA = moves.reduce((s, m) => s + (m.kind === 'translasi' ? m.a : 0), 0);
  const sumB = moves.reduce((s, m) => s + (m.kind === 'translasi' ? m.b : 0), 0);
  const sumDeg = moves.reduce((s, m) => s + (m.kind === 'rotasi' ? m.deg : 0), 0);
  const needA = level.target.x - level.start.x, needB = level.target.y - level.start.y;
  const needDeg = normHeading(level.targetHeading - level.startHeading);
  const last = sim.poses[sim.poses.length - 1];
  const full = moves.length >= MAX_ROBOT_MOVES;

  return (
    <div className="space-y-3">
      <StoryCard
        title="Navigasi Robot"
        icon={<Bot className="h-4 w-4" />}
        accent={COLORS.pre}
        task={<>bawa robot ke kotak hijau dengan arah yang benar, tanpa menabrak peti atau dinding.</>}
      >
        Robot gudang menerima perintah <b>translasi T(a, b)</b> untuk bergeser dan <b>rotasi 90°</b> dengan pusat di tengah robot untuk berbelok.
      </StoryCard>

      <Section title="Peta Gudang">
        <div className="flex flex-wrap gap-1.5">
          {ROBOT_LEVELS.map((lv, i) => (
            <Chip key={lv.name} active={i === levelIdx} color={COLORS.pre} onClick={() => setKomp((s) => ({ robotLevel: i, robotMoves: [], progress: 0, playing: false, frameNonce: s.frameNonce + 1 }))}>
              {lv.name}
            </Chip>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 text-[12px]">
          <div className="rounded-xl bg-slate-50 px-2 py-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Mulai</div>
            <div className="font-semibold text-slate-800">
              P₀({level.start.x}, {level.start.y}) {HEADING_ARROW[normHeading(level.startHeading)]}
            </div>
            <div className="text-[11px] text-slate-500">menghadap {headingText(level.startHeading)}</div>
          </div>
          <div className="rounded-xl bg-green-50 px-2 py-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wide text-green-700">Target</div>
            <div className="font-semibold text-green-800">
              Q({level.target.x}, {level.target.y}) {HEADING_ARROW[normHeading(level.targetHeading)]}
            </div>
            <div className="text-[11px] text-green-700">menghadap {headingText(level.targetHeading)}</div>
          </div>
        </div>
      </Section>

      <Section title="Hasil Rencana" accent={sim.success ? '#16a34a' : sim.collision ? '#dc2626' : '#d97706'}>
        {moves.length === 0 ? (
          <StatusBadge tone="info">Tambahkan perintah untuk robot</StatusBadge>
        ) : sim.collision ? (
          <StatusBadge tone="bad">Tabrakan pada perintah ke-{sim.collision.move + 1} ({sim.collision.reason === 'dinding' ? 'dinding' : 'peti'})</StatusBadge>
        ) : sim.success ? (
          <StatusBadge tone="good">Berhasil! Tiba di target dengan arah benar</StatusBadge>
        ) : sim.reached ? (
          <StatusBadge tone="warn">Sudah di target, arah belum benar</StatusBadge>
        ) : (
          <StatusBadge tone="warn">Robot berhenti di ({fmtNum(last.x)}, {fmtNum(last.y)}), belum di target</StatusBadge>
        )}
        {sim.reached && !sim.headingOk && (
          <p className="mt-1.5 text-[12px] text-slate-600">
            Robot menghadap {headingText(last.heading)}, seharusnya {headingText(level.targetHeading)}.
          </p>
        )}
        <p className="mt-1.5 text-[11px] text-slate-500">Tekan “Jalankan Robot” di dok bawah untuk melihat gerakannya.</p>
      </Section>

      <Section title="Perintah" accent={COLORS.helper} right={<span className="text-[11px] font-semibold text-slate-500">{moves.length}/{MAX_ROBOT_MOVES}</span>}>
        <div className="flex items-center gap-1.5 text-sm">
          <span className="font-bold italic text-violet-700">a</span>
          <NumberInput value={a} onChange={(v) => setA(Math.round(v))} width="w-12" ariaLabel="a" />
          <span className="font-bold italic text-violet-700">b</span>
          <NumberInput value={b} onChange={(v) => setB(Math.round(v))} width="w-12" ariaLabel="b" />
          <button
            type="button"
            disabled={full || (a === 0 && b === 0)}
            onClick={() => setMoves((m) => [...m, { kind: 'translasi', a, b }])}
            className="ml-auto rounded-xl bg-violet-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-40"
          >
            + T({a}, {b})
          </button>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={full}
            onClick={() => setMoves((m) => [...m, { kind: 'rotasi', deg: 90 }])}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Putar +90°
          </button>
          <button
            type="button"
            disabled={full}
            onClick={() => setMoves((m) => [...m, { kind: 'rotasi', deg: -90 }])}
            className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-100 px-2 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 disabled:opacity-40"
          >
            <RotateCw className="h-3.5 w-3.5" /> Putar −90°
          </button>
        </div>

        {moves.length > 0 && (
          <ol className="mt-2.5 space-y-1">
            {moves.map((m, i) => {
              const bad = sim.collision?.move === i;
              const skipped = sim.collision && i > sim.collision.move;
              const pose = sim.poses[i + 1];
              return (
                <li
                  key={i}
                  className={`flex items-center gap-1.5 rounded-xl px-2 py-1 text-[12px] ${bad ? 'bg-red-50 ring-1 ring-red-200' : skipped ? 'bg-slate-50 opacity-50' : 'bg-slate-50'}`}
                >
                  <span className="w-4 text-center font-black text-violet-600">{i + 1}</span>
                  <KatexMath tex={moveTex(m, i)} />
                  <span className="text-slate-400">→</span>
                  <span className={`truncate font-semibold ${bad ? 'text-red-700' : 'text-slate-700'}`}>
                    {pose ? `(${fmtNum(pose.x)}, ${fmtNum(pose.y)}) ${HEADING_ARROW[normHeading(pose.heading)] ?? ''}` : '—'}
                  </span>
                  <span className="ml-auto flex">
                    <SmallIconButton title="Naikkan" onClick={() => setMoves((ms) => swap(ms, i, i - 1))} disabled={i === 0}>
                      <ArrowUp className="h-3 w-3" />
                    </SmallIconButton>
                    <SmallIconButton title="Turunkan" onClick={() => setMoves((ms) => swap(ms, i, i + 1))} disabled={i === moves.length - 1}>
                      <ArrowDown className="h-3 w-3" />
                    </SmallIconButton>
                    <SmallIconButton title="Hapus perintah" tone="danger" onClick={() => setMoves((ms) => ms.filter((_, j) => j !== i))}>
                      <Trash2 className="h-3 w-3" />
                    </SmallIconButton>
                  </span>
                </li>
              );
            })}
          </ol>
        )}
        {moves.length > 0 && (
          <button type="button" onClick={() => setMoves(() => [])} className="mt-2 text-[11px] font-semibold text-slate-500 underline hover:text-slate-800">
            Hapus semua perintah
          </button>
        )}
      </Section>

      <Section title="Matematika Rute">
        <p className="text-[12px] leading-snug text-slate-600">Translasi berturut-turut dapat dijumlahkan, jadi total vektor geser harus sama dengan vektor dari P₀ ke Q:</p>
        <MathLine className="mt-1.5">
          <KatexMath tex={`\\sum T = \\binom{${coordTex(sumA)}}{${coordTex(sumB)}} ${sumA === needA && sumB === needB ? '=' : '\\neq'} \\overrightarrow{P_0Q} = \\binom{${needA}}{${needB}}`} />
        </MathLine>
        <MathLine className="mt-1.5">
          <KatexMath tex={`\\sum \\theta = ${sumDeg}^\\circ ${normHeading(sumDeg) === needDeg ? '\\equiv' : '\\not\\equiv'} ${needDeg}^\\circ \\pmod{360^\\circ}`} />
        </MathLine>
        {sim.poses.length > 1 && (
          <MathLine className="mt-1.5 text-[12px]">
            <KatexMath tex={sim.poses.filter((p, i) => i === 0 || p.x !== sim.poses[i - 1].x || p.y !== sim.poses[i - 1].y).map((p, i) => poseTex(p, i)).join(' \\to ')} />
          </MathLine>
        )}
        <p className="mt-1.5 text-[11px] leading-snug text-slate-500">Urutan translasi tidak mengubah titik akhir, tetapi menentukan jalur dan apakah robot menabrak.</p>
        <button type="button" onClick={() => setHint(!hint)} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:text-amber-900">
          <Lightbulb className="h-3.5 w-3.5" /> {hint ? 'Sembunyikan petunjuk' : 'Lihat petunjuk'}
        </button>
        {hint && <p className="mt-1 rounded-xl bg-amber-50 px-2.5 py-1.5 text-[12px] text-amber-900">{level.hint}</p>}
      </Section>
    </div>
  );
};

function swap<T>(arr: T[], i: number, j: number): T[] {
  if (j < 0 || j >= arr.length) return arr;
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
