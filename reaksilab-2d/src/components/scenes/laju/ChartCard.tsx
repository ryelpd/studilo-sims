import React, { useState } from 'react';
import { useStage } from '../../canvas/Stage';
import { SvgFormula } from '../../chem/Formula';
import { useUi } from '../../../store/uiStore';
import { BEAKER_COLOR, setupOf, useLaju, type BeakerId, type LajuState } from '../../../store/lajuStore';
import {
  EA_H2O2,
  SYRINGE_ML,
  TARGET_ML,
  beakerResult,
  collisionIndex,
  fmt,
  independentValue,
  mbDensity,
  reactionOf,
  visualEa,
  visualEffectiveFraction,
  visualMeanEnergy,
  volumeAt,
  type Catalyst,
} from '../../../science/laju';
import { BOARD, MONITOR, SCREEN, WRITE } from './geom';
import { sheetHref } from './Rig';

/* ============================================================================
 * Wall-mounted data-logger monitor (m4-dinding/monitor): dual real-time chart
 * V(gas) vs t for A and B (one y-axis, legend, hover read-out), drawn inside
 * the screen. Whiteboard next to it (m4-dinding/papan_tulis): the reaction
 * equation and the fair-test results, or with the Lensa Molekul the
 * particle-level picture (energy distribution with Ea, Ea hill diagram for
 * the catalyst, collision frequency bars) — written in marker colours.
 * ========================================================================== */

const PLOT = { x: SCREEN.x + 62, y: SCREEN.y + 66, w: SCREEN.w - 84, h: SCREEN.h - 124 };
const SIDE = { x: WRITE.x + 14, y: WRITE.y + 38, w: WRITE.w - 28, h: WRITE.h - 44 };
const INK = '#1e3a8a';

function niceMax(t: number) {
  const steps = [30, 60, 90, 120, 180, 240, 300];
  return steps.find((s) => s >= t) ?? 300;
}

export const ChartCard: React.FC = () => {
  const s = useLaju((st) => st);
  const map = useStage();
  const [hover, setHover] = useState<number | null>(null);
  const reaction = reactionOf(s.independent_variable);
  const live = s.phase === 'running' || s.phase === 'done';
  const ra = beakerResult(reaction, setupOf(s, 'a'));
  const rb = beakerResult(reaction, setupOf(s, 'b'));
  const tMax = niceMax(Math.max(60, (live ? s.t : 0) * 1.12));
  const X = (t: number) => PLOT.x + (t / tMax) * PLOT.w;
  const Y = (v: number) => PLOT.y + PLOT.h - (v / SYRINGE_ML) * PLOT.h;
  const curve = (r: typeof ra) => {
    if (!live) return '';
    const n = 140;
    const pts: string[] = [];
    for (let i = 0; i <= n; i++) {
      const t = (s.t * i) / n;
      pts.push(`${X(t).toFixed(1)},${Y(volumeAt(t, r.k, r.pmax)).toFixed(1)}`);
    }
    return 'M' + pts.join(' L');
  };
  const onMove = (e: React.PointerEvent) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement!;
    const rc = svg.getBoundingClientRect();
    const [wx] = map.toWorld(e.clientX - rc.left, e.clientY - rc.top);
    const t = ((wx - PLOT.x) / PLOT.w) * tMax;
    setHover(t >= 0 && t <= tMax ? t : null);
  };
  const ht = hover !== null && live ? Math.min(hover, s.t) : null;
  const href = sheetHref('m4-dinding', 'monitor');

  return (
    <g>
      {href && <image href={href} x={MONITOR.x} y={MONITOR.y} width={MONITOR.w} height={MONITOR.h} preserveAspectRatio="none" filter="url(#soft-shadow)" />}
      {/* data-logger app on the screen */}
      <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} fill="#f8fafc" />
      <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={30} fill="#e2e8f0" />
      <circle cx={SCREEN.x + 16} cy={SCREEN.y + 15} r={6} fill={live && s.phase === 'running' ? '#dc2626' : '#94a3b8'} />
      <text x={SCREEN.x + 30} y={SCREEN.y + 16} dominantBaseline="middle" fontSize={16} fontWeight={800} fill="#0f172a">
        Data logger · volume gas {reaction === 'h2o2' ? 'O₂' : 'CO₂'} terhadap waktu
      </text>
      <text x={SCREEN.x + SCREEN.w - 12} y={SCREEN.y + 16} textAnchor="end" dominantBaseline="middle" fontSize={14} fontWeight={700} fill={s.phase === 'running' ? '#dc2626' : '#64748b'}>
        {s.phase === 'running' ? '● REKAM' : s.phase === 'done' ? 'selesai' : 'siaga'}
      </text>

      {/* legend */}
      {(['a', 'b'] as const).map((id, i) => (
        <g key={id} transform={`translate(${PLOT.x + i * 250} ${SCREEN.y + 46})`}>
          <line x1={0} x2={24} y1={0} y2={0} stroke={BEAKER_COLOR[id]} strokeWidth={3.5} />
          <text x={31} y={1} dominantBaseline="middle" fontSize={15} fontWeight={800} fill="#334155">
            Wadah {id.toUpperCase()} — {independentValue(s.independent_variable, setupOf(s, id))}
          </text>
        </g>
      ))}

      {/* axes & grid */}
      {[0, 20, 40, 60, 80].map((v) => (
        <g key={v}>
          <line x1={PLOT.x} x2={PLOT.x + PLOT.w} y1={Y(v)} y2={Y(v)} stroke="#e2e8f0" strokeWidth={1} />
          <text x={PLOT.x - 8} y={Y(v)} textAnchor="end" dominantBaseline="middle" fontSize={14} fill="#64748b">
            {v}
          </text>
        </g>
      ))}
      {Array.from({ length: 7 }, (_, i) => (tMax / 6) * i).map((t) => (
        <text key={t} x={X(t)} y={PLOT.y + PLOT.h + 18} textAnchor="middle" fontSize={14} fill="#64748b">
          {Math.round(t)}
        </text>
      ))}
      <line x1={PLOT.x} x2={PLOT.x} y1={PLOT.y} y2={PLOT.y + PLOT.h} stroke="#334155" strokeWidth={1.5} />
      <line x1={PLOT.x} x2={PLOT.x + PLOT.w} y1={PLOT.y + PLOT.h} y2={PLOT.y + PLOT.h} stroke="#334155" strokeWidth={1.5} />
      <text x={PLOT.x + PLOT.w} y={PLOT.y + PLOT.h + 38} textAnchor="end" fontSize={14} fontWeight={700} fill="#334155">
        waktu t (s) →
      </text>
      <text transform={`translate(${PLOT.x - 44} ${PLOT.y + PLOT.h / 2}) rotate(-90)`} textAnchor="middle" fontSize={14} fontWeight={700} fill="#334155">
        volume (mL)
      </text>
      {/* 50 mL target */}
      <line x1={PLOT.x} x2={PLOT.x + PLOT.w} y1={Y(TARGET_ML)} y2={Y(TARGET_ML)} stroke="#16a34a" strokeWidth={1.5} strokeDasharray="6 5" />
      <text x={PLOT.x + PLOT.w - 4} y={Y(TARGET_ML) - 6} textAnchor="end" fontSize={14} fontWeight={700} fill="#15803d">
        50 mL (penanda Δt)
      </text>

      {/* curves */}
      {(['a', 'b'] as const).map((id) => {
        const r = id === 'a' ? ra : rb;
        const reached = live && r.t50 <= s.t;
        return (
          <g key={id}>
            <path d={curve(r)} fill="none" stroke={BEAKER_COLOR[id]} strokeWidth={2.8} strokeLinejoin="round" />
            {live && <circle cx={X(s.t)} cy={Y(volumeAt(s.t, r.k, r.pmax))} r={4.5} fill={BEAKER_COLOR[id]} />}
            {reached && (
              <g>
                <line x1={X(r.t50)} x2={X(r.t50)} y1={Y(TARGET_ML)} y2={PLOT.y + PLOT.h} stroke={BEAKER_COLOR[id]} strokeWidth={1.4} strokeDasharray="3 4" />
                <circle cx={X(r.t50)} cy={Y(TARGET_ML)} r={5.5} fill="#fff" stroke={BEAKER_COLOR[id]} strokeWidth={2.5} />
                <text x={X(r.t50) + 6} y={Y(TARGET_ML) + (id === 'a' ? 22 : -24)} fontSize={14} fontWeight={800} fill={BEAKER_COLOR[id]}>
                  Δt {id.toUpperCase()} = {fmt(r.t50, 1)} s
                </text>
              </g>
            )}
          </g>
        );
      })}
      {!live && (
        <text x={PLOT.x + PLOT.w / 2} y={PLOT.y + PLOT.h / 2 + 22} textAnchor="middle" fontSize={15} fontWeight={600} fill="#94a3b8">
          Kurva muncul setelah “Mulai Reaksi Bersamaan”
        </text>
      )}

      {/* hover readout */}
      {ht !== null && (
        <g pointerEvents="none">
          <line x1={X(ht)} x2={X(ht)} y1={PLOT.y} y2={PLOT.y + PLOT.h} stroke="#0f172a" strokeWidth={1} opacity={0.5} />
          <g transform={`translate(${Math.min(X(ht) + 10, PLOT.x + PLOT.w - 160)} ${PLOT.y + 4})`}>
            <rect width={152} height={68} rx={10} fill="#0f172a" opacity={0.9} />
            <text x={10} y={20} fontSize={14} fontWeight={700} fill="#fff">
              t = {fmt(ht, 1)} s
            </text>
            <text x={10} y={40} fontSize={14} fontWeight={700} fill="#93c5fd">
              A: {fmt(volumeAt(ht, ra.k, ra.pmax), 1)} mL
            </text>
            <text x={10} y={59} fontSize={14} fontWeight={700} fill="#fdba74">
              B: {fmt(volumeAt(ht, rb.k, rb.pmax), 1)} mL
            </text>
          </g>
        </g>
      )}
      <rect x={PLOT.x} y={PLOT.y} width={PLOT.w} height={PLOT.h} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
    </g>
  );
};

/** whiteboard on the wall: equation + results, or the particle diagrams */
export const Whiteboard: React.FC = () => {
  const s = useLaju((st) => st);
  const micro = useUi((u) => u.micro);
  const reaction = reactionOf(s.independent_variable);
  const href = sheetHref('m4-dinding', 'papan_tulis');
  return (
    <g>
      {href && <image href={href} x={BOARD.x} y={BOARD.y} width={BOARD.w} height={BOARD.h} preserveAspectRatio="none" filter="url(#soft-shadow)" />}
      <text x={WRITE.x + 14} y={WRITE.y + 22} fontSize={16} fontWeight={700} fill={INK}>
        {reaction === 'h2o2' ? (
          <>
            <SvgFormula f="H2O2" coef={2} state="aq" size={16} />
            <tspan> → </tspan>
            <SvgFormula f="H2O" coef={2} state="l" size={16} />
            <tspan> + </tspan>
            <SvgFormula f="O2" state="g" size={16} />
            <tspan fill="#64748b"> (katalis: MnO₂ / KI)</tspan>
          </>
        ) : (
          <>
            <SvgFormula f="CaCO3" state="s" size={16} />
            <tspan> + </tspan>
            <SvgFormula f="HCl" coef={2} state="aq" size={16} />
            <tspan> → </tspan>
            <SvgFormula f="CaCl2" state="aq" size={16} />
            <tspan> + </tspan>
            <SvgFormula f="H2O" state="l" size={16} />
            <tspan> + </tspan>
            <SvgFormula f="CO2" state="g" size={16} />
          </>
        )}
      </text>
      <line x1={WRITE.x + 12} x2={WRITE.x + WRITE.w - 12} y1={WRITE.y + 33} y2={WRITE.y + 33} stroke={INK} strokeWidth={1.2} opacity={0.25} />
      {micro ? <MicroSide s={s} /> : <ResultSide s={s} />}
    </g>
  );
};

/* ------------------------------------------------------- side panels --- */

const ResultSide: React.FC<{ s: LajuState }> = ({ s }) => {
  const reaction = reactionOf(s.independent_variable);
  const live = s.phase === 'running' || s.phase === 'done';
  const rows = (['a', 'b'] as const).map((id) => {
    const r = beakerResult(reaction, setupOf(s, id));
    const reached = live && r.t50 <= s.t;
    return { id, r, reached };
  });
  const colX = [SIDE.x, SIDE.x + 168, SIDE.x + 262, SIDE.x + 352];
  const done = s.phase === 'done';
  const [a, b] = rows;
  const faster = a.r.k > b.r.k * 1.02 ? 'a' : b.r.k > a.r.k * 1.02 ? 'b' : null;
  return (
    <g>
      <text x={SIDE.x} y={SIDE.y + 16} fontSize={18} fontWeight={800} fill={INK}>
        Hasil uji adil
      </text>
      {['Wadah', 'Δt → 50 mL', 'Laju rerata', 'k (s⁻¹)'].map((h, i) => (
        <text key={h} x={colX[i]} y={SIDE.y + 42} fontSize={14} fontWeight={700} fill="#64748b">
          {h}
        </text>
      ))}
      {rows.map(({ id, r, reached }, i) => (
        <g key={id} transform={`translate(0 ${SIDE.y + 68 + i * 26})`}>
          <circle cx={colX[0] + 8} cy={-5} r={7} fill={BEAKER_COLOR[id]} />
          <text x={colX[0] + 22} y={0} fontSize={15} fontWeight={800} fill="#0f172a">
            {id.toUpperCase()} · {independentValue(s.independent_variable, setupOf(s, id))}
          </text>
          <text x={colX[1]} y={0} fontSize={15} fontWeight={700} fill="#0f172a" className="font-mono-tech">
            {reached ? `${fmt(r.t50, 1)} s` : live ? 'belum' : '—'}
          </text>
          <text x={colX[2]} y={0} fontSize={15} fontWeight={700} fill="#0f172a" className="font-mono-tech">
            {reached ? `${fmt(r.avgRate, 2)} mL/s` : '—'}
          </text>
          <text x={colX[3]} y={0} fontSize={15} fontWeight={700} fill="#0f172a" className="font-mono-tech">
            {live ? fmt(r.k, 3) : '—'}
          </text>
        </g>
      ))}
      <foreignObject x={SIDE.x} y={SIDE.y + 112} width={SIDE.w} height={SIDE.h - 112}>
        <div style={{ fontSize: 14, lineHeight: 1.3, color: INK, fontWeight: 600 }}>
          {s.phase === 'staging' && 'Seret bahan dari rak ke Wadah A dan B. Ubah hanya satu variabel bebas (VB); variabel kontrol (ikon gembok) terkunci sama untuk keduanya.'}
          {(s.phase === 'running' || s.phase === 'dropping') && 'Amati: kurva curam di awal lalu melandai karena pereaksi makin habis. Wadah yang lebih cepat mencapai 50 mL memiliki laju reaksi lebih besar.'}
          {done &&
            (faster
              ? `Wadah ${faster.toUpperCase()} (${independentValue(s.independent_variable, setupOf(s, faster))}) bereaksi lebih cepat: Δt-nya lebih singkat dan kurvanya lebih curam. Volume gas akhirnya sama karena jumlah pereaksi pembatas sama. Hasil tercatat di Tabel Laporan.`
              : 'Kedua wadah bereaksi sama cepat karena semua variabelnya sama. Hasil tercatat di Tabel Laporan.')}
        </div>
      </foreignObject>
    </g>
  );
};

const MicroSide: React.FC<{ s: LajuState }> = ({ s }) => {
  const f = s.independent_variable;
  if (f === 'katalis') return <EaHill s={s} />;
  if (f === 'suhu') return <EnergyDist s={s} />;
  return <CollisionBars s={s} />;
};

const CollisionBars: React.FC<{ s: LajuState }> = ({ s }) => {
  const reaction = reactionOf(s.independent_variable);
  const vals = (['a', 'b'] as const).map((id) => {
    const st = setupOf(s, id);
    const z = collisionIndex(reaction, st);
    return { id, z, eff: z * visualEffectiveFraction(reaction, st) };
  });
  const zMax = Math.max(...vals.map((v) => v.z), 1);
  const effMax = Math.max(...vals.map((v) => v.eff), 1e-9);
  const W = 258;
  return (
    <g>
      <text x={SIDE.x} y={SIDE.y + 16} fontSize={18} fontWeight={800} fill={INK}>
        Teori tumbukan
      </text>
      <text x={SIDE.x} y={SIDE.y + 38} fontSize={14} fontWeight={600} fill="#475569">
        {s.independent_variable === 'konsentrasi' ? 'Lebih pekat → H⁺ lebih rapat → lebih sering menumbuk.' : 'Serbuk → lebih banyak partikel permukaan tertumbuk.'}
      </text>
      {[
        { label: 'Frekuensi tumbukan (relatif)', key: 'z' as const, max: zMax },
        { label: 'Tumbukan efektif per detik (relatif)', key: 'eff' as const, max: effMax },
      ].map((row, ri) => (
        <g key={row.key} transform={`translate(${SIDE.x} ${SIDE.y + 66 + ri * 70})`}>
          <text fontSize={14} fontWeight={700} fill="#334155">
            {row.label}
          </text>
          {vals.map((v, i) => (
            <g key={v.id} transform={`translate(0 ${8 + i * 24})`}>
              <text x={0} y={15} fontSize={14} fontWeight={800} fill={BEAKER_COLOR[v.id]}>
                {v.id.toUpperCase()}
              </text>
              <rect x={22} y={3} width={W} height={16} rx={8} fill="#f1f5f9" />
              <rect x={22} y={3} width={Math.max(6, (v[row.key] / row.max) * W)} height={16} rx={8} fill={BEAKER_COLOR[v.id]} opacity={0.85} />
              <text x={W + 32} y={16} fontSize={14} fontWeight={700} fill="#334155" className="font-mono-tech">
                {fmt(v[row.key] / (row.key === 'z' ? 1 : vals[0][row.key] || 1), 2)}×
              </text>
            </g>
          ))}
        </g>
      ))}
    </g>
  );
};

const EnergyDist: React.FC<{ s: LajuState }> = ({ s }) => {
  const reaction = reactionOf(s.independent_variable);
  const B = { x: SIDE.x + 26, y: SIDE.y + 50, w: SIDE.w - 36, h: SIDE.h - 72 };
  const eMax = 3.2;
  const ea = visualEa(reaction, setupOf(s, 'a'));
  const X = (e: number) => B.x + (e / eMax) * B.w;
  const yMax = 1.9;
  const Y = (d: number) => B.y + B.h - (d / yMax) * B.h;
  return (
    <g>
      <text x={SIDE.x} y={SIDE.y + 16} fontSize={18} fontWeight={800} fill={INK}>
        Sebaran energi partikel & Ea
      </text>
      <text x={SIDE.x} y={SIDE.y + 38} fontSize={14} fontWeight={600} fill="#475569">
        Suhu ↑ → lebih banyak partikel berenergi ≥ Ea (arsir).
      </text>
      {(['a', 'b'] as const).map((id) => {
        const m = visualMeanEnergy(setupOf(s, id).tempC);
        const pts: string[] = [];
        const area: string[] = [`${X(ea)},${Y(0)}`];
        for (let i = 0; i <= 120; i++) {
          const e = (eMax * i) / 120;
          const p = `${X(e).toFixed(1)},${Y(mbDensity(e, m)).toFixed(1)}`;
          pts.push(p);
          if (e >= ea) area.push(p);
        }
        area.push(`${X(eMax)},${Y(0)}`);
        return (
          <g key={id}>
            <polygon points={area.join(' ')} fill={BEAKER_COLOR[id]} opacity={0.18} />
            <polyline points={pts.join(' ')} fill="none" stroke={BEAKER_COLOR[id]} strokeWidth={2.5} />
          </g>
        );
      })}
      <line x1={B.x} x2={B.x + B.w} y1={B.y + B.h} y2={B.y + B.h} stroke="#334155" strokeWidth={1.5} />
      <line x1={B.x} x2={B.x} y1={B.y} y2={B.y + B.h} stroke="#334155" strokeWidth={1.5} />
      <line x1={X(ea)} x2={X(ea)} y1={B.y} y2={B.y + B.h} stroke="#dc2626" strokeWidth={2} strokeDasharray="6 4" />
      <text x={X(ea) + 6} y={B.y + 12} fontSize={14} fontWeight={800} fill="#dc2626">
        Ea
      </text>
      <text x={B.x + B.w} y={B.y + B.h + 18} textAnchor="end" fontSize={14} fontWeight={700} fill="#334155">
        energi kinetik →
      </text>
      <text transform={`translate(${B.x - 10} ${B.y + B.h / 2}) rotate(-90)`} textAnchor="middle" fontSize={14} fontWeight={700} fill="#334155">
        partikel
      </text>
      {(['a', 'b'] as const).map((id, i) => {
        const st = setupOf(s, id);
        return (
          <text key={id} x={SIDE.x + 200} y={B.y + 22 + i * 20} fontSize={14} fontWeight={800} fill={BEAKER_COLOR[id]}>
            {id.toUpperCase()} · {Math.round(st.tempC)} °C: {fmt(visualEffectiveFraction(reaction, st) * 100, 0)}% ≥ Ea
          </text>
        );
      })}
    </g>
  );
};

const EaHill: React.FC<{ s: LajuState }> = ({ s }) => {
  const B = { x: SIDE.x + 26, y: SIDE.y + 30, w: SIDE.w - 30, h: SIDE.h - 72 };
  // energies in kJ (per mol H2O2): reactants 0, products −98, peaks = Ea
  const eTop = 80;
  const eBot = -104;
  const Y = (e: number) => B.y + ((eTop - e) / (eTop - eBot)) * B.h;
  const X = (u: number) => B.x + u * B.w;
  const base = (u: number) => (u < 0.2 ? 0 : u > 0.75 ? -98 : -98 * smooth((u - 0.2) / 0.55));
  const path = (ea: number) => {
    const amp = ea - base(0.45);
    const pts: string[] = [];
    for (let i = 0; i <= 90; i++) {
      const u = i / 90;
      const e = base(u) + amp * Math.exp(-(((u - 0.45) / 0.12) ** 2));
      pts.push(`${X(u).toFixed(1)},${Y(e).toFixed(1)}`);
    }
    return 'M' + pts.join(' L');
  };
  const cats: Array<{ id: BeakerId; c: Catalyst }> = (['a', 'b'] as const).map((id) => ({ id, c: setupOf(s, id).catalyst }));
  const uniq = Array.from(new Set(cats.map((x) => x.c)));
  if (!uniq.includes('tanpa')) uniq.unshift('tanpa');
  const colorOf = (c: Catalyst) => {
    const hit = cats.find((x) => x.c === c);
    return hit ? BEAKER_COLOR[hit.id] : '#94a3b8';
  };
  return (
    <g>
      <text x={SIDE.x} y={SIDE.y + 16} fontSize={18} fontWeight={800} fill={INK}>
        Diagram bukit energi aktivasi
      </text>
      <line x1={B.x} x2={B.x} y1={B.y} y2={B.y + B.h} stroke="#334155" strokeWidth={1.5} />
      <text transform={`translate(${B.x - 10} ${B.y + B.h / 2}) rotate(-90)`} textAnchor="middle" fontSize={14} fontWeight={700} fill="#334155">
        energi
      </text>
      <line x1={X(0)} x2={X(0.22)} y1={Y(0)} y2={Y(0)} stroke="#334155" strokeWidth={3} />
      <line x1={X(0.74)} x2={X(1)} y1={Y(-98)} y2={Y(-98)} stroke="#334155" strokeWidth={3} />
      <text x={X(0.01)} y={Y(0) + 18} fontSize={14} fontWeight={700} fill="#334155">
        2H₂O₂
      </text>
      <text x={X(0.76)} y={Y(-98) - 8} fontSize={14} fontWeight={700} fill="#334155">
        2H₂O + O₂
      </text>
      {uniq.map((c) => {
        const ea = EA_H2O2[c] / 1000;
        return (
          <g key={c}>
            <path d={path(ea)} fill="none" stroke={colorOf(c)} strokeWidth={c === 'tanpa' ? 2.6 : 2.6} strokeDasharray={c === 'tanpa' ? undefined : '7 5'} />
            <line x1={X(0.45)} x2={X(0.45)} y1={Y(0)} y2={Y(ea)} stroke={colorOf(c)} strokeWidth={1.4} opacity={0.8} />
            <text x={X(0.45) + (c === 'MnO2' ? -14 : 10)} y={Y(ea) + (c === 'KI' ? 15 : -3)} textAnchor={c === 'MnO2' ? 'end' : 'start'} fontSize={14} fontWeight={800} fill={colorOf(c)}>
              Ea {c === 'tanpa' ? 'tanpa katalis' : c === 'MnO2' ? 'MnO₂' : 'KI'} = {Math.round(ea)} kJ
            </text>
          </g>
        );
      })}
      <text x={SIDE.x} y={B.y + B.h + 21} fontSize={14} fontWeight={700} fill={INK}>
        Katalis = jalur lain dengan Ea lebih rendah.
      </text>
      <text x={SIDE.x} y={B.y + B.h + 39} fontSize={14} fontWeight={600} fill="#475569">
        ΔH sama (−98 kJ/mol H₂O₂); katalis tidak habis.
      </text>
    </g>
  );
};

function smooth(u: number) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}
