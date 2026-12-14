import React from 'react';
import { Callout, CurveArrow, Pill, textWidth } from '../../canvas/parts';
import { DifusiResult, fmt, visualOxy } from '../../../math/difusi';
import { JarLayout, fontOf } from './layout';
import { C, vesselColor } from './colors';
import { ArtImage } from './art';

/* ============================================================================
 * Zona 2 — Kapiler & sel jaringan tubuh (respirasi internal).
 * Structure = layered Nano Banana 3 art; overlays follow the model.
 * ========================================================================== */

export const ZoneJaringan: React.FC<{ J: JarLayout; r: DifusiResult; labels: boolean }> = ({ J, r, labels }) => {
  const R = J.R;
  const u = J.u;
  const F = (n: number) => n * fontOf(u);
  const gradId = `jar-cap-${Math.round(R.y)}`;
  const vA = visualOxy(r.spo2 / 100);
  const header = 'ZONA 2 · Kapiler & Sel Jaringan';
  const hw = textWidth(header, F(19)) + F(19) * 1.3;
  const gapY = (J.capBot + J.cellTop) / 2;
  const energy = Math.min(1, Math.max(0, r.delivery / 100));
  const eColor = energy >= 0.9 ? '#16a34a' : energy >= 0.65 ? '#d97706' : '#dc2626';
  const deliver = Math.min(1, Math.max(0.08, r.delivery / 100));
  const xo = R.x + R.w * 0.4;
  const xc = R.x + R.w * 0.6;
  const lumH = J.capBot - J.capTop;
  const last = J.cells[J.cells.length - 1];
  const mid = J.cells[Math.floor(J.cells.length / 2)];
  const bottomY = J.cellBot - 30 * u;
  const mito = last.mitos[last.mitos.length - 1];

  return (
    <g>
      <rect x={R.x + 6} y={R.y + 6} width={R.w - 12} height={R.h - 12} rx={28} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
      <defs>
        <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1={J.cx0} y1={0} x2={J.cx1} y2={0}>
          <stop offset={0} stopColor={vesselColor(vA)} />
          <stop offset={0.08} stopColor={vesselColor(vA)} />
          <stop offset={0.9} stopColor={vesselColor(0)} />
          <stop offset={1} stopColor={vesselColor(0)} />
        </linearGradient>
      </defs>

      <ArtImage art={J.art} fit={J.fit} />
      <rect x={J.cx0} y={J.capTop} width={J.cx1 - J.cx0} height={lumH} fill={`url(#${gradId})`} opacity={0.2} pointerEvents="none" />

      {/* energy (ATP) gauge per cell — follows O₂ delivered */}
      {J.cells.map((c, i) => {
        const bw = 58 * u;
        const bh = 20 * u;
        const x = c.x + 40 * u;
        const y = c.y + 16 * u;
        return (
          <g key={i} pointerEvents="none">
            <path
              d={`M${x - 12 * u} ${y - 1 * u} l${-8 * u} ${12 * u} h${7 * u} l${-4 * u} ${11 * u} l${12 * u} ${-14 * u} h${-7 * u} l${5 * u} ${-9 * u} z`}
              fill="#facc15"
              stroke="#a16207"
              strokeWidth={1.3 * u}
              strokeLinejoin="round"
            />
            <rect x={x} y={y} width={bw} height={bh} rx={5 * u} fill="#ffffff" stroke="#334155" strokeWidth={2 * u} />
            <rect x={x + bw} y={y + bh * 0.3} width={4 * u} height={bh * 0.4} rx={1.5 * u} fill="#334155" />
            <rect x={x + 3 * u} y={y + 3 * u} width={(bw - 6 * u) * energy} height={bh - 6 * u} rx={3 * u} fill={eColor} style={{ transition: 'width 300ms ease' }} />
          </g>
        );
      })}

      <Pill x={R.x + 24} y={R.y + 30} text={header} color="#c2410c" filled size={F(19)} anchor="start" />
      <text x={R.x + 34 + hw} y={R.y + 30 + F(18) * 0.36} fontSize={F(18)} fontWeight={600} fill="#64748b" pointerEvents="none">
        Respirasi Internal
      </text>
      <Pill x={R.x + R.w - 24} y={R.y + 30} text={`⚡ Energi sel ${fmt(Math.min(100, r.delivery))} %`} color={eColor} size={F(18)} anchor="end" />

      {labels && (
        <g>
          <CurveArrow d={`M${xo} ${J.capTop + lumH * 0.35} L${xo} ${J.cellTop + 46 * u}`} color={C.o2} width={(3 + 7 * deliver) * u} opacity={0.85} />
          <Pill x={xo - 22 * u} y={gapY} text="O₂" color={C.o2} filled size={F(18)} anchor="end" />
          <CurveArrow d={`M${xc} ${J.cellTop + 46 * u} L${xc} ${J.capTop + lumH * 0.35}`} color={C.co2} width={(3 + 6 * deliver) * u} opacity={0.85} />
          <Pill x={xc + 22 * u} y={gapY} text="CO₂" color="#334155" filled size={F(18)} anchor="start" />
          <Pill x={(xo + xc) / 2} y={gapY} text="HbO₂ → Hb + O₂" color="#b91c1c" filled size={F(19)} />

          <Pill x={R.x + 20} y={gapY} text="Dari jantung → · O₂ tinggi" color={vesselColor(vA)} size={F(18)} anchor="start" />
          <Pill x={R.x + R.w - 20} y={gapY} text="→ Menuju paru-paru · CO₂ tinggi" color={C.venous} size={F(18)} anchor="end" />

          <Pill x={J.cells[0].x + 14 * u} y={bottomY} text="Sel: O₂ rendah · CO₂ tinggi" color={C.cellLine} size={F(18)} anchor="start" />
          <Pill x={mid.x + mid.w / 2} y={bottomY} text="Glukosa + O₂ → CO₂ + H₂O + energi" color="#9a3412" filled size={F(18)} />
          <Callout from={[mito.x, mito.y]} to={[mito.x - 34 * u, bottomY]} text="Mitokondria" color={C.mitoLine} size={F(18)} />
        </g>
      )}
    </g>
  );
};
