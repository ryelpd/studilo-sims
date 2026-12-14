import React, { useEffect, useRef, useState } from 'react';
import { useFrame } from '../../canvas/Stage';
import { Callout, Pill } from '../../canvas/parts';
import { ACTIVITY_LABEL } from '../../../store/recordsStore';
import {
  STOPWATCH_S,
  freqResult,
  freqRuntime,
  tapBreath,
  tickFreq,
  useSpiro,
} from '../../../store/spiroStore';
import { INHALE_FRAC, breathFill, fmtId } from '../../../math/spiro';
import { FigureEffects, FigureGround, StudentFigure, useFigureGeom } from './StudentFigure';
import { Card, HaloText, INK, poly, type P } from './svgUtil';

/* ============================================================================
 * Sub-lab 2A — student figure, 60 s stopwatch, counter, scrolling breath wave.
 * ========================================================================== */

const ACT_COLOR = { istirahat: '#0ea5e9', bergerak: '#14b8a6', olahraga: '#f97316' } as const;
const POSTURE_LABEL = { berbaring: 'Berbaring', duduk: 'Duduk', berdiri: 'Berdiri' } as const;
const AGE_SHORT = { anak: 'Anak', remaja: 'Remaja', dewasa: 'Dewasa' } as const;

/* ------------------------------------------------------------ stopwatch -- */

const SW = { cx: 1000, cy: 330, r: 178 };

const DialFace: React.FC = React.memo(() => {
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const long = i % 5 === 0;
    const r1 = SW.r - 14;
    const r0 = r1 - (long ? 24 : 11);
    ticks.push(
      <line
        key={i}
        x1={SW.cx + Math.sin(a) * r0}
        y1={SW.cy - Math.cos(a) * r0}
        x2={SW.cx + Math.sin(a) * r1}
        y2={SW.cy - Math.cos(a) * r1}
        stroke={INK}
        strokeWidth={long ? 5 : 2.5}
        strokeLinecap="round"
      />,
    );
    if (long) {
      const rl = SW.r - 64;
      ticks.push(
        <text key={`l${i}`} x={SW.cx + Math.sin(a) * rl} y={SW.cy - Math.cos(a) * rl + 9} fontSize={26} fontWeight={800} fill={INK} textAnchor="middle">
          {i === 0 ? 60 : i}
        </text>,
      );
    }
  }
  return (
    <g pointerEvents="none">
      {/* crown & side buttons */}
      <rect x={SW.cx - 22} y={SW.cy - SW.r - 46} width={44} height={30} rx={8} fill="#cbd5e1" stroke={INK} strokeWidth={4} />
      <rect x={SW.cx - 34} y={SW.cy - SW.r - 60} width={68} height={18} rx={9} fill="#94a3b8" stroke={INK} strokeWidth={4} />
      <rect x={SW.cx + SW.r * 0.62} y={SW.cy - SW.r * 0.9} width={34} height={22} rx={7} fill="#94a3b8" stroke={INK} strokeWidth={4} transform={`rotate(40 ${SW.cx + SW.r * 0.62 + 17} ${SW.cy - SW.r * 0.9 + 11})`} />
      <circle cx={SW.cx} cy={SW.cy} r={SW.r + 14} fill="#e2e8f0" stroke={INK} strokeWidth={5} filter="url(#card-shadow)" />
      <circle cx={SW.cx} cy={SW.cy} r={SW.r} fill="#ffffff" stroke={INK} strokeWidth={3} />
      {ticks}
    </g>
  );
});

const Stopwatch: React.FC<{ elapsed: number; running: boolean; speed: number }> = ({ elapsed, running, speed }) => {
  const frac = Math.min(1, elapsed / STOPWATCH_S);
  const a = frac * Math.PI * 2;
  const arcR = SW.r - 4;
  const large = frac > 0.5 ? 1 : 0;
  const ex = SW.cx + Math.sin(a) * arcR;
  const ey = SW.cy - Math.cos(a) * arcR;
  const sec = Math.floor(elapsed);
  const tenth = Math.floor((elapsed - sec) * 10);
  const done = elapsed >= STOPWATCH_S;
  return (
    <g pointerEvents="none">
      <DialFace />
      {frac > 0 && frac < 1 && (
        <path d={`M${SW.cx} ${SW.cy - arcR}A${arcR} ${arcR} 0 ${large} 1 ${ex} ${ey}`} fill="none" stroke="#22c55e" strokeWidth={9} strokeLinecap="round" opacity={0.85} />
      )}
      {frac >= 1 && <circle cx={SW.cx} cy={SW.cy} r={arcR} fill="none" stroke="#22c55e" strokeWidth={9} opacity={0.85} />}
      <rect x={SW.cx - 74} y={SW.cy + 28} width={148} height={46} rx={12} fill={done ? '#dcfce7' : '#0f172a'} stroke={INK} strokeWidth={3} />
      <text x={SW.cx} y={SW.cy + 62} fontSize={30} fontWeight={800} fill={done ? '#166534' : '#f8fafc'} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {`00:${String(sec).padStart(2, '0')},${tenth}`}
      </text>
      {/* hand */}
      <g transform={`rotate(${frac * 360} ${SW.cx} ${SW.cy})`}>
        <line x1={SW.cx} y1={SW.cy + 26} x2={SW.cx} y2={SW.cy - SW.r + 26} stroke="#dc2626" strokeWidth={7} strokeLinecap="round" />
      </g>
      <circle cx={SW.cx} cy={SW.cy} r={14} fill="#dc2626" stroke={INK} strokeWidth={4} />
      <text x={SW.cx} y={SW.cy - 58} fontSize={20} fontWeight={700} fill="#64748b" textAnchor="middle">
        STOPWATCH
      </text>
      {speed > 1 && (
        <g>
          <circle cx={SW.cx + SW.r * 0.86} cy={SW.cy + SW.r * 0.86} r={36} fill="#7c3aed" stroke={INK} strokeWidth={4} />
          <text x={SW.cx + SW.r * 0.86} y={SW.cy + SW.r * 0.86 + 10} fontSize={28} fontWeight={800} fill="#fff" textAnchor="middle">
            {speed}×
          </text>
        </g>
      )}
      <Pill
        x={SW.cx}
        y={SW.cy + SW.r + 62}
        size={20}
        color={done ? '#16a34a' : running ? '#0f172a' : '#64748b'}
        filled={running || done}
        text={done ? 'Selesai! 60 detik' : running ? (speed > 1 ? `Berjalan · ${speed}× lebih cepat` : 'Berjalan…') : elapsed > 0 ? 'Dijeda' : 'Tekan Mulai Stopwatch'}
      />
    </g>
  );
};

/* -------------------------------------------------------------- counter -- */

const CounterCard: React.FC<{ count: number; elapsed: number; running: boolean; auto: boolean; result: number }> = ({ count, elapsed, running, auto, result }) => {
  const done = elapsed >= STOPWATCH_S && !running;
  const partial = !running && elapsed >= 10 && elapsed < STOPWATCH_S && count > 0;
  return (
    <g pointerEvents="none">
      <Card x={1230} y={120} w={330} h={390} />
      <text x={1395} y={168} fontSize={20} fontWeight={800} fill="#64748b" textAnchor="middle" letterSpacing={1.5}>
        NAPAS TERHITUNG
      </text>
      <text x={1395} y={312} fontSize={140} fontWeight={800} fill={INK} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {count}
      </text>
      <text x={1395} y={352} fontSize={22} fontWeight={600} fill="#475569" textAnchor="middle">
        {auto ? 'penghitung otomatis' : 'ketukan manual'}
      </text>
      {done || partial ? (
        <g>
          <rect x={1252} y={380} width={286} height={108} rx={18} fill="#dcfce7" stroke="#16a34a" strokeWidth={3} />
          <text x={1395} y={418} fontSize={20} fontWeight={700} fill="#166534" textAnchor="middle">
            {done ? 'Frekuensi napas' : `Perkiraan dari ${fmtId(elapsed, 0)} detik`}
          </text>
          <text x={1395} y={466} fontSize={34} fontWeight={800} fill="#14532d" textAnchor="middle">
            {result} napas/menit
          </text>
        </g>
      ) : (
        <g>
          <rect x={1252} y={380} width={286} height={108} rx={18} fill="#f1f5f9" />
          <text x={1395} y={424} fontSize={19} fontWeight={600} fill="#475569" textAnchor="middle">
            Hitung setiap kali
          </text>
          <text x={1395} y={456} fontSize={19} fontWeight={600} fill="#475569" textAnchor="middle">
            dada naik (1 napas)
          </text>
        </g>
      )}
    </g>
  );
};

const TapButton: React.FC<{ enabled: boolean; auto: boolean; flash: number }> = ({ enabled, auto, flash }) => {
  const [down, setDown] = useState(false);
  return (
    <g
      onPointerDown={(e) => {
        e.stopPropagation();
        if (!enabled) return;
        setDown(true);
        tapBreath();
      }}
      onPointerUp={() => setDown(false)}
      onPointerLeave={() => setDown(false)}
      style={{ cursor: enabled ? 'pointer' : 'not-allowed' }}
    >
      <rect x={1230} y={540 + (down ? 6 : 0)} width={330} height={150} rx={30} fill={enabled ? '#ea580c' : '#cbd5e1'} />
      <rect x={1230} y={530 + (down ? 6 : 0)} width={330} height={150} rx={30} fill={enabled ? (flash > 0 ? '#fdba74' : '#fb923c') : '#e2e8f0'} stroke={INK} strokeWidth={4} />
      <text x={1395} y={600 + (down ? 6 : 0)} fontSize={34} fontWeight={800} fill={enabled ? '#ffffff' : '#64748b'} textAnchor="middle" pointerEvents="none">
        Hitung Napas
      </text>
      <text x={1395} y={638 + (down ? 6 : 0)} fontSize={19} fontWeight={600} fill={enabled ? '#fff7ed' : '#64748b'} textAnchor="middle" pointerEvents="none">
        {auto ? 'Penghitung otomatis aktif' : enabled ? 'ketuk di sini / tombol Spasi' : 'mulai stopwatch dahulu'}
      </text>
    </g>
  );
};

/* ---------------------------------------------------------- breath wave -- */

const WAVE = { x0: 210, x1: 1530, yTop: 800, yBot: 935, win: 15 };

const BreathWave: React.FC<{ samples: Array<{ t: number; b: number }>; now: number; marks: number[]; start: number | null }> = ({ samples, now, marks, start }) => {
  const W = WAVE.x1 - WAVE.x0;
  const xOf = (t: number) => WAVE.x1 - ((now - t) / WAVE.win) * W;
  const yOf = (b: number) => WAVE.yBot - b * (WAVE.yBot - WAVE.yTop);
  const pts: P[] = [];
  for (const s of samples) if (now - s.t <= WAVE.win) pts.push([xOf(s.t), yOf(s.b)]);
  const grid = [];
  const first = Math.ceil((now - WAVE.win) / 5) * 5;
  for (let t = first; t <= now; t += 5) grid.push(xOf(t));
  return (
    <g pointerEvents="none">
      <Card x={40} y={730} w={1520} h={240} />
      <text x={70} y={772} fontSize={22} fontWeight={800} fill={INK}>
        Gelombang napas
      </text>
      <text x={1530} y={772} fontSize={18} fontWeight={600} fill="#64748b" textAnchor="end">
        15 detik terakhir · titik oranye = napas yang dihitung
      </text>
      <text x={190} y={WAVE.yTop + 8} fontSize={19} fontWeight={700} fill="#0284c7" textAnchor="end">
        dada naik ▲
      </text>
      <text x={190} y={WAVE.yBot} fontSize={19} fontWeight={700} fill="#64748b" textAnchor="end">
        dada turun ▼
      </text>
      <rect x={WAVE.x0} y={WAVE.yTop - 8} width={W} height={WAVE.yBot - WAVE.yTop + 16} rx={10} fill="#f8fafc" />
      {grid.map((x, i) => (
        <line key={i} x1={x} y1={WAVE.yTop - 8} x2={x} y2={WAVE.yBot + 8} stroke="#e2e8f0" strokeWidth={2} />
      ))}
      {start !== null && now - start <= WAVE.win && (
        <g>
          <line x1={xOf(start)} y1={WAVE.yTop - 12} x2={xOf(start)} y2={WAVE.yBot + 10} stroke="#16a34a" strokeWidth={4} strokeDasharray="10 7" />
          <HaloText x={xOf(start) + 8} y={WAVE.yTop + 12} size={17} color="#16a34a">
            mulai
          </HaloText>
        </g>
      )}
      <path d={poly(pts)} fill="none" stroke="#0ea5e9" strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
      {marks.map((m, i) =>
        now - m <= WAVE.win && m <= now ? (
          <g key={i}>
            <line x1={xOf(m)} y1={WAVE.yTop - 4} x2={xOf(m)} y2={WAVE.yBot + 6} stroke="#f97316" strokeWidth={3} strokeDasharray="6 6" />
            <circle cx={xOf(m)} cy={WAVE.yTop - 4} r={15} fill="#f97316" stroke={INK} strokeWidth={3} />
            <text x={xOf(m)} y={WAVE.yTop + 2} fontSize={16} fontWeight={800} fill="#fff" textAnchor="middle">
              {i + 1}
            </text>
          </g>
        ) : null,
      )}
      <circle cx={WAVE.x1} cy={pts.length ? pts[pts.length - 1][1] : WAVE.yBot} r={9} fill="#0ea5e9" stroke={INK} strokeWidth={3} />
    </g>
  );
};

/* ------------------------------------------------------------- the lab -- */

export const FreqLab: React.FC = () => {
  const activity = useSpiro((s) => s.activity);
  const age = useSpiro((s) => s.age);
  const sex = useSpiro((s) => s.sex);
  const tempC = useSpiro((s) => s.tempC);
  const posture = useSpiro((s) => s.posture);
  const running = useSpiro((s) => s.swRunning);
  const elapsed = useSpiro((s) => s.swElapsed);
  const count = useSpiro((s) => s.count);
  const auto = useSpiro((s) => s.autoCount);
  const speed = useSpiro((s) => s.speed);
  const result = useSpiro(freqResult);

  const [, setFrame] = useState(0);
  const samples = useRef<Array<{ t: number; b: number }>>([]);
  const flash = useRef(0);
  const lastCount = useRef(count);
  const wall = useRef(0);

  useFrame((dt) => {
    tickFreq(dt);
    wall.current += dt;
    const now = freqRuntime.simT;
    const buf = samples.current;
    if (!buf.length || now - buf[buf.length - 1].t >= 0.04) {
      buf.push({ t: now, b: breathFill(freqRuntime.phase) });
      while (buf.length && now - buf[0].t > WAVE.win + 1) buf.shift();
    }
    flash.current = Math.max(0, flash.current - dt);
    setFrame((f) => (f + 1) % 1000000);
  });

  if (count !== lastCount.current) {
    if (count > lastCount.current) flash.current = 0.18;
    lastCount.current = count;
  }

  // keyboard: Space = Hitung Napas
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.closest('button') || el.closest('input') || el.closest('textarea') || el.isContentEditable)) return;
      e.preventDefault();
      tapBreath();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const phase = freqRuntime.phase;
  const fill = breathFill(phase);
  const inhaling = phase - Math.floor(phase) < INHALE_FRAC;
  const feverish = tempC >= 37.5;
  const geom = useFigureGeom(posture);
  const chest = geom.chest;
  const labelTo: P = posture === 'berbaring' ? [chest[0] + 60, chest[1] - 110] : [Math.min(chest[0] + 120, 520), chest[1] + 40];
  const canTap = running && !auto;
  const start = running || elapsed > 0 ? freqRuntime.swStartT : null;

  const pills: Array<{ text: string; color: string; filled?: boolean }> = [
    { text: ACTIVITY_LABEL[activity], color: ACT_COLOR[activity], filled: true },
    { text: `${POSTURE_LABEL[posture]} · ${AGE_SHORT[age]} · ${sex === 'laki-laki' ? 'Laki-laki' : 'Perempuan'}`, color: '#334155' },
    { text: `Suhu ${fmtId(tempC, 1)} °C${feverish ? ' · demam' : ''}`, color: feverish ? '#dc2626' : '#334155', filled: feverish },
  ];

  return (
    <g>
      <text x={44} y={62} fontSize={32} fontWeight={800} fill={INK}>
        2A · Pengukur Frekuensi Pernapasan
      </text>
      <text x={44} y={96} fontSize={20} fontWeight={500} fill="#475569">
        Hitung berapa kali dada naik dalam 60 detik → frekuensi napas (napas/menit).
      </text>

      {/* subject */}
      <Card x={40} y={120} w={720} h={590} />
      <FigureGround posture={posture} activity={activity} t={wall.current} />
      <StudentFigure fill={fill} posture={posture} activity={activity} t={wall.current} onTap={canTap ? tapBreath : undefined} />
      <FigureEffects geom={geom} posture={posture} activity={activity} feverish={feverish} t={wall.current} />
      <Callout from={chest} to={labelTo} text={inhaling ? 'Inspirasi: dada naik ▲' : 'Ekspirasi: dada turun ▼'} color={inhaling ? '#0284c7' : '#64748b'} active={inhaling} size={19} />
      {pills.map((p, i) => (
        <Pill key={i} x={740} y={158 + i * 44} text={p.text} color={p.color} filled={p.filled} size={19} anchor="end" />
      ))}
      {feverish && (
        <g pointerEvents="none" transform="translate(690 300)">
          <rect x={-12} y={-70} width={24} height={110} rx={12} fill="#fff" stroke={INK} strokeWidth={4} />
          <rect x={-5} y={-60 + (1 - Math.min(1, (tempC - 35) / 5)) * 90} width={10} height={Math.min(1, (tempC - 35) / 5) * 90 + 10} rx={5} fill="#ef4444" />
          <circle cx={0} cy={50} r={20} fill="#ef4444" stroke={INK} strokeWidth={4} />
        </g>
      )}

      {/* stopwatch + counter */}
      <Stopwatch elapsed={elapsed} running={running} speed={speed} />
      <CounterCard count={count} elapsed={elapsed} running={running} auto={auto} result={result} />
      <TapButton enabled={canTap} auto={auto} flash={flash.current} />

      <BreathWave samples={samples.current} now={freqRuntime.simT} marks={freqRuntime.marks} start={start} />    </g>
  );
};
