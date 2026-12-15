import React, { useMemo, useState } from 'react';
import { curve, eqDoseOf, flaskColor, fmt, maxDoseOf, phAt, PRESETS, zoneOf, type LabParams, type PresetId } from '../../../science/netral';
import type { TitrationPoint } from '../../../store/netralStore';
import { setNetral } from '../../../store/netralStore';
import { useWorldPointer } from './common';

/* ============================================================================
 * Real-time S-shaped titration curve (pH vs base added), computed from moles.
 * Zones: Asam → Lonjakan tajam di titik netral (pH 7,0, garam + air) →
 * Kelebihan basa. Thin line, one y-axis, hover readout. Drawn inside the
 * screen rectangle (x, y, w, h) of the data-logger monitor on the bench.
 * ========================================================================== */

export const TitrationChart: React.FC<{ x: number; y: number; w: number; h: number; preset: PresetId; lab: LabParams; added: number; log: TitrationPoint[] }> = ({
  x,
  y,
  w,
  h,
  preset,
  lab,
  added,
  log,
}) => {
  const P = PRESETS[preset];
  const eq = eqDoseOf(preset, lab);
  const max = maxDoseOf(preset, lab);
  const px0 = x + 50;
  const px1 = x + w - 16;
  const py0 = y + 50;
  const py1 = y + h - 46;
  const X = (d: number) => px0 + (d / max) * (px1 - px0);
  const Y = (ph: number) => py1 - (ph / 14) * (py1 - py0);
  const pts = useMemo(() => curve(preset, Math.min(added, max), lab, 260), [preset, added, lab, max]);
  const path = pts.map(([d, ph], i) => `${i ? 'L' : 'M'}${X(d).toFixed(1)} ${Y(ph).toFixed(1)}`).join(' ');
  const phNow = phAt(preset, added, lab);
  const col = flaskColor(preset, phNow);
  const zone = zoneOf(added, eq);
  const reached = added >= eq;
  const toWorld = useWorldPointer();
  const [hover, setHover] = useState<number | null>(null);

  const bands: Array<{ from: number; to: number; fill: string; label: string; z: string }> = [
    { from: 0, to: Math.min(max, eq * 0.96), fill: '#fef3c7', label: 'Asam', z: 'asam' },
    { from: Math.min(max, eq * 0.96), to: Math.min(max, eq * 1.04), fill: '#dcfce7', label: 'Lonjakan tajam', z: 'lonjakan' },
    { from: Math.min(max, eq * 1.04), to: max, fill: '#dbeafe', label: 'Kelebihan basa', z: 'basa' },
  ];
  const xTicks = preset === 'lab' ? [0, 10, 20, 30, 40, 50] : [0, 1, 2, 3, 4].map((k) => (k * max) / 4);
  const hv = hover !== null ? Math.min(hover, added) : null;
  return (
    <g>
      {/* screen: app header bar of the data-logger software */}
      <rect x={x} y={y} width={w} height={h} fill="#f8fbff" />
      <rect x={x} y={y} width={w} height={30} fill="#0f172a" />
      <circle cx={x + 16} cy={y + 15} r={5} fill="#22c55e" />
      <text x={x + 28} y={y + 21} fontSize={15} fontWeight={800} fill="#ffffff">
        Kurva Titrasi pH (bentuk-S)
      </text>
      <text x={x + w - 10} y={y + 21} textAnchor="end" fontSize={14} fontWeight={600} fill="#cbd5e1">
        {preset === 'lab' ? 'HCl ← NaOH' : `+ ${P.reagent.replace(' (basa lemah)', '')}`}
      </text>
      <g onClick={() => setNetral({ selected: 'kurva' })} style={{ cursor: 'pointer' }}>
        {bands.map((b) =>
          b.to > b.from ? (
            <g key={b.z}>
              <rect x={X(b.from)} y={py0} width={X(b.to) - X(b.from)} height={py1 - py0} fill={b.fill} opacity={zone === b.z ? 0.95 : 0.55} />
            </g>
          ) : null,
        )}
        {/* zone captions */}
        <text x={(X(0) + X(eq * 0.96)) / 2} y={py0 + 22} textAnchor="middle" fontSize={16} fontWeight={800} fill="#b45309">
          ASAM
        </text>
        <text x={(X(Math.min(max, eq * 1.04)) + X(max)) / 2} y={py1 - 12} textAnchor="middle" fontSize={16} fontWeight={800} fill="#1d4ed8">
          KELEBIHAN BASA
        </text>
        {/* grid */}
        {[0, 2, 4, 6, 8, 10, 12, 14].map((v) => (
          <g key={v}>
            <line x1={px0} x2={px1} y1={Y(v)} y2={Y(v)} stroke="#cbd5e1" strokeWidth={1} opacity={0.6} />
            <text x={px0 - 8} y={Y(v) + 5} textAnchor="end" fontSize={14} fontWeight={600} fill="#475569">
              {v}
            </text>
          </g>
        ))}
        {xTicks.map((v) => (
          <text key={v} x={X(v)} y={py1 + 18} textAnchor="middle" fontSize={14} fontWeight={600} fill="#475569">
            {fmt(v, preset === 'lab' ? 0 : v % 1 ? 1 : 0)}
          </text>
        ))}
        <line x1={px0} x2={px1} y1={py1} y2={py1} stroke="#0f172a" strokeWidth={2} />
        <line x1={px0} x2={px0} y1={py0} y2={py1} stroke="#0f172a" strokeWidth={2} />
        <text x={(px0 + px1) / 2} y={py1 + 38} textAnchor="middle" fontSize={15} fontWeight={700} fill="#334155">
          {P.axis}
        </text>
        <text transform={`translate(${x + 18} ${(py0 + py1) / 2}) rotate(-90)`} textAnchor="middle" fontSize={15} fontWeight={700} fill="#334155">
          pH
        </text>
        {/* neutral point guides */}
        <line x1={px0} x2={px1} y1={Y(7)} y2={Y(7)} stroke="#16a34a" strokeWidth={2} strokeDasharray="8 6" />
        <line x1={X(eq)} x2={X(eq)} y1={py0} y2={py1} stroke="#16a34a" strokeWidth={2} strokeDasharray="8 6" />
        <g transform={`translate(${Math.min(X(eq) + 8, px1 - 252)} ${Y(7) + 10})`}>
          <rect width={248} height={44} rx={10} fill="#ffffff" stroke="#16a34a" strokeWidth={2} opacity={reached ? 1 : 0.9} />
          <text x={10} y={19} fontSize={14} fontWeight={800} fill="#15803d">
            Titik netral: pH 7,0 · {fmt(eq, preset === 'lab' ? 1 : 2)} {P.unit}
          </text>
          <text x={10} y={37} fontSize={14} fontWeight={600} fill="#166534">
            lonjakan tajam · garam + air
          </text>
        </g>
        {/* logged points */}
        {log
          .filter((p) => (p.preset ?? 'lab') === preset)
          .map((p, i) => (
            <circle key={i} cx={X(p.base_added_ml)} cy={Y(p.ph)} r={p.state ? 6 : 4} fill={p.state ? '#16a34a' : '#ffffff'} stroke="#0f172a" strokeWidth={1.6} />
          ))}
        {/* the traced curve */}
        <path d={path} fill="none" stroke="#0f172a" strokeWidth={3} strokeLinejoin="round" />
        {/* current point */}
        <circle cx={X(added)} cy={Y(phNow)} r={8} fill={col.hex} stroke="#0f172a" strokeWidth={2.5} />
        <g transform={`translate(${X(added) > px1 - 130 || (added <= eq && X(added) + 150 > X(eq)) ? X(added) - 128 : X(added) + 12} ${Math.max(py0 + 4, Y(phNow) - 36)})`}>
          <rect width={116} height={28} rx={8} fill="#0f172a" />
          <text x={58} y={20} textAnchor="middle" fontSize={16} fontWeight={800} fill="#ffffff">
            pH {fmt(phNow, 2)}
          </text>
        </g>
        {/* hover */}
        <rect
          x={px0}
          y={py0}
          width={px1 - px0}
          height={py1 - py0}
          fill="transparent"
          onPointerMove={(e) => {
            const p = toWorld(e);
            setHover(Math.max(0, Math.min(max, ((p.x - px0) / (px1 - px0)) * max)));
          }}
          onPointerLeave={() => setHover(null)}
        />
        {hv !== null && hover !== null && (
          <g pointerEvents="none">
            <line x1={X(hv)} x2={X(hv)} y1={py0} y2={py1} stroke="#7c3aed" strokeWidth={1.5} />
            <circle cx={X(hv)} cy={Y(phAt(preset, hv, lab))} r={6} fill="#7c3aed" />
            <g transform={`translate(${X(hv) > (px0 + px1) / 2 ? X(hv) - 226 : X(hv) + 10} ${py0 + 34})`}>
              <rect width={216} height={hover > added ? 52 : 30} rx={8} fill="#ffffff" stroke="#7c3aed" strokeWidth={2} />
              <text x={10} y={21} fontSize={15} fontWeight={700} fill="#4c1d95">
                {fmt(hv, 2)} {P.unit} → pH {fmt(phAt(preset, hv, lab), 2)}
              </text>
              {hover > added && (
                <text x={10} y={43} fontSize={14} fontWeight={600} fill="#64748b">
                  (belum ditambahkan)
                </text>
              )}
            </g>
          </g>
        )}
      </g>
    </g>
  );
};
