import React, { useMemo } from 'react';
import { useSirkel } from '../../store/SirkelContext';
import {
  computeRollMetrics,
  computeSectorRearrangement,
  formatNumID,
  formatPiMeasure,
} from '../../math/circleEngine';

/**
 * Modul 2 (2D Vector SVG):
 * 2A — Eksperimen Menggelindingkan Lingkaran (Unrolling Circumference & Nilai pi)
 * 2B — Pembuktian Luas Lingkaran via Susun Ulang n-Juring (Parallelogram -> Rectangle)
 */
export const PiProof2D: React.FC = () => {
  const {
    proofSub,
    rollDiameterCm,
    rollProgress,
    piMode,
    sectorRadiusCm,
    sectorCount,
    arrangeProgress,
  } = useSirkel();

  const roll = useMemo(
    () => computeRollMetrics(rollDiameterCm, rollProgress, piMode),
    [rollDiameterCm, rollProgress, piMode],
  );

  const sectorData = useMemo(
    () => computeSectorRearrangement(sectorRadiusCm, sectorCount, arrangeProgress, piMode),
    [sectorRadiusCm, sectorCount, arrangeProgress, piMode],
  );

  if (proofSub === 'keliling') {
    const MAX_CM = 90;
    const pxPerCm = 8.4; // 90 cm -> 756 px clean track
    const xStart = -360;
    const baseY = 95;
    const rPx = roll.radiusCm * pxPerCm;
    const travelPx = roll.unrolledLengthTrueCm * pxPerCm;
    const wheelX = xStart + travelPx;
    const wheelY = baseY - rPx;
    const angleDeg = (roll.wheelAngleRad * 180) / Math.PI;
    const remainingArcRad = Math.max(0.001, (1 - rollProgress) * Math.PI * 2);

    // Remaining wrapped orange ribbon arc on tire (starts at bottom contact pi/2 in SVG and wraps CCW)
    const startAng = Math.PI * 0.5;
    const endAng = startAng - remainingArcRad;
    const arcX1 = wheelX + rPx * Math.cos(startAng);
    const arcY1 = wheelY + rPx * Math.sin(startAng);
    const arcX2 = wheelX + rPx * Math.cos(endAng);
    const arcY2 = wheelY + rPx * Math.sin(endAng);
    const largeArc = remainingArcRad > Math.PI ? 1 : 0;

    return (
      <g>
        {/* Ruler Track Bar */}
        <rect x={xStart - 20} y={baseY} width={MAX_CM * pxPerCm + 40} height={44} rx={8} fill="#e2e8f0" stroke="#64748b" strokeWidth={1.6} />

        {/* Ruler ticks every 1 cm, labeled every 10 cm */}
        {Array.from({ length: MAX_CM + 1 }).map((_, cm) => {
          if (cm % 2 !== 0 && cm % 5 !== 0) return null;
          const tx = xStart + cm * pxPerCm;
          const isMajor = cm % 10 === 0;
          const isMid = cm % 5 === 0;
          return (
            <g key={cm}>
              <line x1={tx} y1={baseY} x2={tx} y2={baseY + (isMajor ? 18 : isMid ? 12 : 7)} stroke="#1e293b" strokeWidth={isMajor ? 1.8 : 1} />
              {isMajor && (
                <text x={tx} y={baseY + 34} textAnchor="middle" fontSize="11" fontWeight={700} fill="#0f172a">
                  {cm}
                </text>
              )}
            </g>
          );
        })}

        {/* Unrolled Orange Circumference Tape */}
        {travelPx > 1 && (
          <line
            x1={xStart}
            y1={baseY - 3}
            x2={xStart + travelPx}
            y2={baseY - 3}
            stroke="#f97316"
            strokeWidth={7}
            strokeLinecap="round"
          />
        )}

        {/* Milestone Markers: 1d, 2d, 3d, pi*d */}
        {[1, 2, 3, Math.PI].map((m, idx) => {
          const isPi = idx === 3;
          const cmVal = m * roll.diameterCm;
          if (cmVal > MAX_CM + 2) return null;
          const mx = xStart + cmVal * pxPerCm;
          const reached = roll.unrolledLengthTrueCm >= cmVal - 0.1;
          return (
            <g key={idx}>
              <line
                x1={mx}
                y1={baseY - (isPi ? 72 : 44)}
                x2={mx}
                y2={baseY}
                stroke={isPi ? '#ea580c' : reached ? '#0284c7' : '#94a3b8'}
                strokeWidth={isPi ? 2.4 : 1.6}
                strokeDasharray={isPi ? undefined : '4 3'}
              />
              <circle cx={mx} cy={baseY - (isPi ? 72 : 44)} r={isPi ? 5.5 : 4} fill={isPi ? '#ea580c' : reached ? '#0284c7' : '#94a3b8'} />
              <text
                x={mx}
                y={baseY - (isPi ? 84 : 54)}
                textAnchor="middle"
                fontSize={isPi ? '12.5' : '11'}
                fontWeight={700}
                fill={isPi ? '#c2410c' : '#0369a1'}
              >
                {isPi ? `π·d ≈ ${formatPiMeasure(roll.diameterCm, piMode, 'cm', 2)}` : `${m}d`}
              </text>
            </g>
          );
        })}

        {/* Rolling Circle Wheel */}
        <g transform={`translate(${wheelX}, ${wheelY})`}>
          <circle cx={0} cy={0} r={rPx} fill="rgba(255,255,255,0.88)" stroke="#334155" strokeWidth={3} />
          <g transform={`rotate(${angleDeg})`}>
            {[0, 60, 120].map((deg) => (
              <line
                key={deg}
                x1={-rPx * Math.cos((deg * Math.PI) / 180)}
                y1={-rPx * Math.sin((deg * Math.PI) / 180)}
                x2={rPx * Math.cos((deg * Math.PI) / 180)}
                y2={rPx * Math.sin((deg * Math.PI) / 180)}
                stroke="#94a3b8"
                strokeWidth={2}
              />
            ))}
            {/* Diameter Reference Line */}
            <line x1={-rPx} y1={0} x2={rPx} y2={0} stroke="#0284c7" strokeWidth={3} />
            <text x={0} y={-10} textAnchor="middle" fontSize="11.5" fontWeight={700} fill="#0369a1">
              d = {roll.diameterCm} cm
            </text>
            <circle cx={0} cy={rPx} r={6} fill="#dc2626" stroke="#ffffff" strokeWidth={2} />
          </g>
          <circle cx={0} cy={0} r={6} fill="#f59e0b" stroke="#0f172a" strokeWidth={2} />
        </g>

        {/* Remaining Wrapped Orange Band on Tire */}
        {rollProgress < 0.995 && (
          <path
            d={`M ${arcX1} ${arcY1} A ${rPx} ${rPx} 0 ${largeArc} 0 ${arcX2} ${arcY2}`}
            fill="none"
            stroke="#f97316"
            strokeWidth={6}
            strokeLinecap="round"
          />
        )}

        {/* Live Header Readout */}
        <text x={0} y={-175} textAnchor="middle" fontSize="15" fontWeight={700} fill="#0f172a">
          K / d = {formatNumID(roll.circumferenceTrueCm, 2)} / {roll.diameterCm} = {formatNumID(roll.ratioKd, 5)} ≈ π
        </text>
      </g>
    );
  }

  // ==================== 2B. PEMBUKTIAN LUAS (SUSUN ULANG n-JURING) ====================
  const pxScale = 16;
  const rPx = sectorData.radiusCm * pxScale;
  const halfA = sectorData.halfAngleRad;
  const ax = rPx * Math.cos(halfA);
  const ay = rPx * Math.sin(halfA);
  const singleWedgePath = `M 0 0 L ${ax} ${-ay} A ${rPx} ${rPx} 0 0 1 ${ax} ${ay} Z`;

  const rectW = sectorData.arrangedLengthCm * pxScale;
  const rectH = sectorData.arrangedWidthCm * pxScale;

  return (
    <g>
      {sectorData.pieces.map((p) => {
        const deg = -(p.rotationRad * 180) / Math.PI;
        const fill = p.group === 'top' ? 'rgba(14, 165, 233, 0.82)' : 'rgba(249, 115, 22, 0.84)';
        const stroke = p.group === 'top' ? '#0369a1' : '#c2410c';
        return (
          <g key={p.index} transform={`translate(${p.apexX * pxScale}, ${-p.apexY * pxScale}) rotate(${deg})`}>
            <path d={singleWedgePath} fill={fill} stroke={stroke} strokeWidth={sectorCount > 32 ? 0.75 : 1.3} />
          </g>
        );
      })}

      {/* Live Dimension Lines when arranged */}
      {arrangeProgress > 0.55 && (
        <g>
          {/* Top Dimension Line: p = pi*r */}
          <line x1={-rectW * 0.5} y1={-rectH * 0.5 - 24} x2={rectW * 0.5} y2={-rectH * 0.5 - 24} stroke="#0284c7" strokeWidth={2.2} />
          <line x1={-rectW * 0.5} y1={-rectH * 0.5 - 32} x2={-rectW * 0.5} y2={-rectH * 0.5 - 16} stroke="#0284c7" strokeWidth={2.2} />
          <line x1={rectW * 0.5} y1={-rectH * 0.5 - 32} x2={rectW * 0.5} y2={-rectH * 0.5 - 16} stroke="#0284c7" strokeWidth={2.2} />
          <text x={0} y={-rectH * 0.5 - 38} textAnchor="middle" fontSize="13.5" fontWeight={700} fill="#0369a1">
            Panjang = ½ × K = π·r = {formatPiMeasure(sectorData.radiusCm, piMode, 'cm', 2)}
          </text>

          {/* Right Dimension Line: l = r */}
          <line x1={rectW * 0.5 + 26} y1={-rectH * 0.5} x2={rectW * 0.5 + 26} y2={rectH * 0.5} stroke="#0f766e" strokeWidth={2.2} />
          <line x1={rectW * 0.5 + 18} y1={-rectH * 0.5} x2={rectW * 0.5 + 34} y2={-rectH * 0.5} stroke="#0f766e" strokeWidth={2.2} />
          <line x1={rectW * 0.5 + 18} y1={rectH * 0.5} x2={rectW * 0.5 + 34} y2={rectH * 0.5} stroke="#0f766e" strokeWidth={2.2} />
          <text x={rectW * 0.5 + 42} y={5} textAnchor="start" fontSize="13" fontWeight={700} fill="#0f766e">
            Lebar = r = {formatNumID(sectorData.radiusCm, 1)} cm
          </text>

          {/* Proof Conclusion */}
          <text x={0} y={rectH * 0.5 + 42} textAnchor="middle" fontSize="15" fontWeight={700} fill="#c2410c">
            L = p × l = (π·r) × r = π·r² = {formatPiMeasure(sectorData.radiusCm * sectorData.radiusCm, piMode, 'cm²', 2)}
          </text>
        </g>
      )}
    </g>
  );
};
