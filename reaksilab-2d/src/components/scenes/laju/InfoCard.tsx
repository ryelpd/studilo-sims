import React, { useEffect, useState } from 'react';
import { BEAKER_COLOR, beakerKey, isReady, select, setupOf, useLaju, type BeakerId } from '../../../store/lajuStore';
import { useUi } from '../../../store/uiStore';
import { TARGET_ML, beakerResult, fmt, independentValue, rateAt, reactionOf, volumeAt } from '../../../science/laju';
import { WallSign } from '../../kit/LabBench';
import { rigGeom } from './geom';
import { LockIcon } from './Shelf';

/* Per-flask information without cards: a small wall sign above the flask
 * (name + value of the independent variable) and a read-out plate on the
 * bench front: what is staged (lock = control, VB = independent variable),
 * readiness, live readings during the run and, with the Lensa Molekul, the
 * particle counters of the lens (written by ParticleLens into `lensLines`). */

export const RigSign: React.FC<{ id: BeakerId }> = ({ id }) => {
  const s = useLaju((st) => st);
  const g = rigGeom(id);
  const v = independentValue(s.independent_variable, setupOf(s, id));
  return (
    <g onClick={() => select({ kind: 'beaker', id })} style={{ cursor: 'pointer' }}>
      <WallSign cx={g.sign.cx} n={id.toUpperCase()} title={`Wadah ${id.toUpperCase()}`} accent={BEAKER_COLOR[id]} w={212} lines={[{ t: `VB: ${v}`, c: '#6d28d9', b: true }]} />
    </g>
  );
};

interface Item {
  icon: 'lock' | 'vb' | 'todo';
  text: string;
}

const approxW = (t: string, size: number) => t.length * size * 0.58;

/** y of the lens counter lines inside the plate */
export function lensLines(id: BeakerId) {
  const p = rigGeom(id).pill;
  return { x: p.x + 18, y1: p.y + 80, y2: p.y + 101 };
}

export const RigPill: React.FC<{ id: BeakerId }> = ({ id }) => {
  const s = useLaju((st) => st);
  const micro = useUi((u) => u.micro);
  const g = rigGeom(id);
  const { x, y, w } = g.pill;
  const b = s[beakerKey(id)];
  const f = s.independent_variable;
  const reaction = reactionOf(f);
  const setup = setupOf(s, id);
  const r = beakerResult(reaction, setup);
  const live = s.phase === 'running' || s.phase === 'done';
  const V = live ? volumeAt(s.t, r.k, r.pmax) : 0;
  const rate = s.phase === 'running' ? rateAt(s.t, r.k, r.pmax) : 0;
  const ready = isReady(s, id);
  const vbIf = (cond: boolean, ok: boolean): Item['icon'] => (!ok ? 'todo' : cond ? 'vb' : 'lock');
  const items: Item[] =
    reaction === 'h2o2'
      ? [
          { icon: vbIf(false, b.h2o2), text: b.h2o2 ? 'H₂O₂ encer 50 mL' : 'Seret H₂O₂ ke sini' },
          { icon: 'vb', text: b.catalyst === 'tanpa' ? 'Vial: tanpa katalis' : `Vial: katalis ${b.catalyst === 'MnO2' ? 'MnO₂' : 'KI'}` },
          { icon: 'lock', text: `${Math.round(b.temperature_c)} °C` },
        ]
      : [
          { icon: vbIf(f === 'luas_permukaan', b.form !== null), text: b.form ? `Marmer ${independentValue('luas_permukaan', setup).toLowerCase()}` : 'Seret marmer ke sini' },
          { icon: vbIf(f === 'konsentrasi', b.hcl_concentration_m !== null), text: b.hcl_concentration_m !== null ? `HCl ${fmt(b.hcl_concentration_m, 1)} M · 50 mL` : 'Seret HCl ke sini' },
          { icon: f === 'suhu' ? 'vb' : 'lock', text: `${Math.round(b.temperature_c)} °C` },
        ];
  const gas = reaction === 'h2o2' ? 'O₂' : 'CO₂';
  const h = micro ? 112 : 84;
  let cx = x + 16;
  return (
    <g onClick={() => select({ kind: 'beaker', id })} style={{ cursor: 'pointer' }}>
      <rect x={x} y={y} width={w} height={h} rx={14} fill="#ffffff" fillOpacity={0.95} stroke="#cbd5e1" strokeWidth={1.5} filter="url(#soft-shadow)" />
      <rect x={x} y={y + 10} width={6} height={h - 20} rx={3} fill={BEAKER_COLOR[id]} />
      {/* staged contents */}
      {items.map((it, i) => {
        const ix = cx;
        cx += 26 + approxW(it.text, 15) + 16;
        return (
          <g key={i} transform={`translate(${ix} ${y + 24})`}>
            {it.icon === 'vb' ? (
              <g>
                <rect x={0} y={-9} width={23} height={17} rx={5} fill="#7c3aed" />
                <text x={11.5} y={0} textAnchor="middle" dominantBaseline="middle" fontSize={10} fontWeight={900} fill="#fff">
                  VB
                </text>
              </g>
            ) : it.icon === 'lock' ? (
              <LockIcon x={4} y={-10} size={14} color="#0f766e" />
            ) : (
              <circle cx={11} cy={0} r={7.5} fill="none" stroke="#cbd5e1" strokeWidth={2} strokeDasharray="3 3" />
            )}
            <text x={28} y={1} dominantBaseline="middle" fontSize={15} fontWeight={it.icon === 'todo' ? 600 : 700} fill={it.icon === 'todo' ? '#94a3b8' : '#0f172a'}>
              {it.text}
            </text>
          </g>
        );
      })}
      {/* status / live readings */}
      {live ? (
        <g>
          <text x={x + 18} y={y + 53} dominantBaseline="middle" fontSize={16} fontWeight={800} fill="#0f172a" className="font-mono-tech">
            <tspan fill="#64748b" fontWeight={700}>{`V ${gas}`}</tspan>
            <tspan dx={7}>{`${fmt(V, 1)} mL`}</tspan>
            <tspan dx={18} fill="#64748b" fontWeight={700}>
              laju
            </tspan>
            <tspan dx={7}>{`${fmt(rate, 2)} mL/s`}</tspan>
            <tspan dx={18} fill="#64748b" fontWeight={700}>
              Δt→50 mL
            </tspan>
            <tspan dx={7}>{r.t50 <= s.t ? `${fmt(r.t50, 1)} s` : '…'}</tspan>
          </text>
          {!micro && (
            <text x={x + 18} y={y + 73} dominantBaseline="middle" fontSize={14} fontWeight={600} fill="#64748b">
              {V >= TARGET_ML ? `Laju rata-rata sampai 50 mL: ${fmt(r.avgRate, 2)} mL/s` : s.phase === 'done' ? 'Belum mencapai 50 mL dalam waktu pengamatan.' : 'Gas mendorong pengisap spuit menjauhi labu.'}
            </text>
          )}
        </g>
      ) : (
        <text x={x + 18} y={y + 56} dominantBaseline="middle" fontSize={16} fontWeight={800} fill={ready ? '#15803d' : '#b45309'}>
          {ready ? '✓ Siap — padatan menunggu di vial' : 'Belum siap — lengkapi bahan dari rak'}
        </text>
      )}
      {micro && <line x1={x + 16} x2={x + w - 16} y1={y + 66} y2={y + 66} stroke="#e2e8f0" strokeWidth={1.2} />}
    </g>
  );
};

/** short message on the stage (fades out) */
export const Toast: React.FC = () => {
  const toast = useLaju((s) => s.toast);
  const [, force] = useState(0);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => force((n) => n + 1), 3000);
    return () => clearTimeout(id);
  }, [toast]);
  if (!toast || performance.now() - toast.at > 2900) return null;
  const w = Math.max(320, toast.text.length * 9.4);
  return (
    <g pointerEvents="none" transform="translate(800 604)">
      <rect x={-w / 2} y={-19} width={w} height={38} rx={19} fill="#0f172a" opacity={0.92} />
      <text textAnchor="middle" dominantBaseline="middle" y={1} fontSize={16} fontWeight={700} fill="#fff">
        {toast.text}
      </text>
    </g>
  );
};
