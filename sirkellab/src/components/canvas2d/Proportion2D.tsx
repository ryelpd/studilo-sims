import React, { useMemo, useRef } from 'react';
import { useSirkel } from '../../store/SirkelContext';
import {
  SPECIAL_ANGLES,
  clamp,
  computeProportionMetrics,
  formatNumID,
  formatPiMeasure,
  normalizeDeg,
  snapAngleIfClose,
} from '../../math/circleEngine';
import { useCanvas2DTransform } from './Canvas2DViewport';

/**
 * Modul 3 (2D Vector SVG): Proporsi Sudut Pusat, Busur & Juring.
 * Siswa menyeret tuas theta_1 (dan theta_2 di Mode Bandingkan 2 Juring) dengan snap sudut istimewa.
 */
export const Proportion2D: React.FC = () => {
  const {
    propRadiusCm,
    theta1Deg,
    setTheta1Deg,
    theta2Deg,
    setTheta2Deg,
    compareTwoSectors,
    piMode,
  } = useSirkel();

  const { screenToWorld } = useCanvas2DTransform();
  const dragRef = useRef<'t1' | 't2' | null>(null);

  const m = useMemo(
    () =>
      computeProportionMetrics({
        radiusCm: propRadiusCm,
        theta1Deg,
        theta2Deg,
        compareTwoSectors,
        piMode,
      }),
    [propRadiusCm, theta1Deg, theta2Deg, compareTwoSectors, piMode],
  );

  const rPx = 95 + (m.radiusCm - 3) * 6.5; // scales comfortably in 2D viewport
  const start2Deg = m.theta1Deg > 180 ? 0 : 180;

  const arcSectorPath = (startDeg: number, sweepDeg: number, rad: number) => {
    const s = (startDeg * Math.PI) / 180;
    const e = ((startDeg + sweepDeg) * Math.PI) / 180;
    const x1 = Math.cos(s) * rad;
    const y1 = -Math.sin(s) * rad;
    const x2 = Math.cos(e) * rad;
    const y2 = -Math.sin(e) * rad;
    const large = sweepDeg > 180 ? 1 : 0;
    return {
      sector: `M 0 0 L ${x1} ${y1} A ${rad} ${rad} 0 ${large} 0 ${x2} ${y2} Z`,
      arc: `M ${x1} ${y1} A ${rad} ${rad} 0 ${large} 0 ${x2} ${y2}`,
      endX: x2,
      endY: y2,
    };
  };

  const s1 = arcSectorPath(0, m.theta1Deg, rPx);
  const s2 = arcSectorPath(start2Deg, m.theta2Deg, rPx * 0.92);

  const beginDrag = (which: 't1' | 't2') => (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = which;
  };

  const onDrag = (e: React.PointerEvent<SVGGElement>) => {
    const which = dragRef.current;
    if (!which) return;
    e.stopPropagation();
    const w = screenToWorld(e.clientX, e.clientY);
    const deg = normalizeDeg((Math.atan2(w.y, w.x) * 180) / Math.PI);
    const snapped = clamp(snapAngleIfClose(deg, 3.5), 5, 355);
    if (which === 't1') setTheta1Deg(snapped);
    else {
      const rel = normalizeDeg(snapped - start2Deg);
      setTheta2Deg(clamp(rel < 5 ? 5 : rel > 355 ? 355 : rel, 5, 355));
    }
  };

  const stopDrag = () => {
    dragRef.current = null;
  };

  const mid1Rad = ((m.theta1Deg * 0.5) * Math.PI) / 180;
  const mid2Rad = ((start2Deg + m.theta2Deg * 0.5) * Math.PI) / 180;

  return (
    <g>
      {/* Protractor Outer Ring & Special Angle Ticks */}
      <circle cx={0} cy={0} r={rPx + 18} fill="none" stroke="#e2e8f0" strokeWidth={1.5} />
      {SPECIAL_ANGLES.map((ang) => {
        const rad = (ang * Math.PI) / 180;
        return (
          <g key={ang} pointerEvents="none">
            <line
              x1={Math.cos(rad) * (rPx + 4)}
              y1={-Math.sin(rad) * (rPx + 4)}
              x2={Math.cos(rad) * (rPx + 16)}
              y2={-Math.sin(rad) * (rPx + 16)}
              stroke="#94a3b8"
              strokeWidth={1.4}
            />
            <text
              x={Math.cos(rad) * (rPx + 30)}
              y={-Math.sin(rad) * (rPx + 30) + 4}
              textAnchor="middle"
              fontSize="10"
              fontWeight={600}
              fill="#64748b"
            >
              {ang}°
            </text>
          </g>
        );
      })}

      {/* Base Circle */}
      <circle cx={0} cy={0} r={rPx} fill="rgba(255,255,255,0.72)" stroke="#334155" strokeWidth={2.2} />

      {/* Sector 1 */}
      <path d={s1.sector} fill="rgba(14, 165, 233, 0.28)" stroke="#0284c7" strokeWidth={1.5} />
      <path d={s1.arc} fill="none" stroke="#0284c7" strokeWidth={6} strokeLinecap="round" />
      <line x1={0} y1={0} x2={rPx} y2={0} stroke="#64748b" strokeWidth={2} />
      <line x1={0} y1={0} x2={s1.endX} y2={s1.endY} stroke="#0284c7" strokeWidth={2.8} />

      {/* Sector 2 (Compare Mode) */}
      {compareTwoSectors && (
        <>
          <path d={s2.sector} fill="rgba(249, 115, 22, 0.34)" stroke="#ea580c" strokeWidth={1.5} />
          <path d={s2.arc} fill="none" stroke="#ea580c" strokeWidth={5.5} strokeLinecap="round" />
          <line
            x1={0}
            y1={0}
            x2={Math.cos((start2Deg * Math.PI) / 180) * rPx * 0.92}
            y2={-Math.sin((start2Deg * Math.PI) / 180) * rPx * 0.92}
            stroke="#c2410c"
            strokeWidth={1.8}
          />
          <line x1={0} y1={0} x2={s2.endX} y2={s2.endY} stroke="#ea580c" strokeWidth={2.6} />

          <text
            x={Math.cos(mid2Rad) * rPx * 0.56}
            y={-Math.sin(mid2Rad) * rPx * 0.56}
            textAnchor="middle"
            fontSize="12"
            fontWeight={700}
            fill="#c2410c"
          >
            θ₂ = {m.theta2Deg}° ({formatNumID(m.ratio2Pct, 1)}%)
          </text>

          <g className="cursor-pointer" onPointerDown={beginDrag('t2')} onPointerMove={onDrag} onPointerUp={stopDrag}>
            <circle cx={s2.endX} cy={s2.endY} r={16} fill="transparent" />
            <circle cx={s2.endX} cy={s2.endY} r={8} fill="#ea580c" stroke="#ffffff" strokeWidth={2.5} />
          </g>
        </>
      )}

      {/* Labels for Sector 1 */}
      <text
        x={Math.cos(mid1Rad) * rPx * 0.56}
        y={-Math.sin(mid1Rad) * rPx * 0.56}
        textAnchor="middle"
        fontSize="13"
        fontWeight={700}
        fill="#0369a1"
      >
        θ₁ = {m.theta1Deg}° ({formatNumID(m.ratio1Pct, 1)}%)
      </text>
      <text
        x={Math.cos(mid1Rad) * (rPx + 42)}
        y={-Math.sin(mid1Rad) * (rPx + 42)}
        textAnchor="middle"
        fontSize="12"
        fontWeight={700}
        fill="#0369a1"
      >
        Busur: {formatPiMeasure((m.theta1Deg / 360) * 2 * m.radiusCm, piMode, 'cm', 2)}
      </text>

      {/* Drag Knob 1 */}
      <g className="cursor-pointer" onPointerDown={beginDrag('t1')} onPointerMove={onDrag} onPointerUp={stopDrag}>
        <circle cx={s1.endX} cy={s1.endY} r={18} fill="transparent" />
        <circle cx={s1.endX} cy={s1.endY} r={8.5} fill="#0284c7" stroke="#ffffff" strokeWidth={2.5} />
      </g>

      {/* Center Pin */}
      <circle cx={0} cy={0} r={6} fill="#0f172a" stroke="#f59e0b" strokeWidth={2} />
    </g>
  );
};
