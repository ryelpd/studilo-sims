import React, { useMemo, useRef } from 'react';
import { useSirkel } from '../../store/SirkelContext';
import { clamp, computeAnatomyMetrics, formatNumID, formatPiMeasure, normalizeDeg } from '../../math/circleEngine';
import { useCanvas2DTransform } from './Canvas2DViewport';

type DragKey = 'O' | 'A' | 'B' | 'R' | null;

/**
 * Modul 1 (2D Vector SVG): Anatomi & 8 Unsur Lingkaran Interaktif.
 * Mendukung drag langsung O, A, B, dan R, deteksi otomatis Diameter, sudut siku 90° Apotema,
 * serta Mode Perbandingan Cepat (Juring vs Tembereng, Busur vs Tali Busur).
 */
export const Anatomy2D: React.FC = () => {
  const {
    anatomyRadiusCm,
    setAnatomyRadiusCm,
    centerOffset,
    setCenterOffset,
    angleADeg,
    setAngleADeg,
    angleBDeg,
    setAngleBDeg,
    radiusArmDeg,
    setRadiusArmDeg,
    visibleElements,
    compareOverlay,
    piMode,
  } = useSirkel();

  const { pxPerUnit, screenToWorld } = useCanvas2DTransform();
  const dragRef = useRef<DragKey>(null);

  const m = useMemo(
    () =>
      computeAnatomyMetrics({
        centerX: centerOffset.x,
        centerY: centerOffset.y,
        radiusCm: anatomyRadiusCm,
        angleADeg,
        angleBDeg,
        radiusArmDeg,
        piMode,
      }),
    [centerOffset.x, centerOffset.y, anatomyRadiusCm, angleADeg, angleBDeg, radiusArmDeg, piMode],
  );

  // Convert math cm (+Y up) to SVG (+Y down)
  const sx = (xCm: number) => xCm * pxPerUnit;
  const sy = (yCm: number) => -yCm * pxPerUnit;

  const rPx = m.radiusCm * pxPerUnit;
  const cx = sx(m.center.x);
  const cy = sy(m.center.y);
  const ax = sx(m.pointA.x);
  const ay = sy(m.pointA.y);
  const bx = sx(m.pointB.x);
  const by = sy(m.pointB.y);
  const rx = sx(m.pointRadiusEnd.x);
  const ry = sy(m.pointRadiusEnd.y);
  const mx = sx(m.chordMidpoint.x);
  const my = sy(m.chordMidpoint.y);

  // Minor arc start -> end in CCW math coords (SVG Y is inverted so sweep-flag = 0 for CCW)
  const sRad = (m.minorStartDeg * Math.PI) / 180;
  const eRad = ((m.minorStartDeg + m.minorSweepDeg) * Math.PI) / 180;
  const arcStartX = cx + rPx * Math.cos(sRad);
  const arcStartY = cy - rPx * Math.sin(sRad);
  const arcEndX = cx + rPx * Math.cos(eRad);
  const arcEndY = cy - rPx * Math.sin(eRad);
  const largeMinor = m.minorSweepDeg > 180 ? 1 : 0;
  const largeMajor = m.majorSweepDeg > 180 ? 1 : 0;

  const sectorPath = `M ${cx} ${cy} L ${arcStartX} ${arcStartY} A ${rPx} ${rPx} 0 ${largeMinor} 0 ${arcEndX} ${arcEndY} Z`;
  const segmentPath = `M ${arcStartX} ${arcStartY} A ${rPx} ${rPx} 0 ${largeMinor} 0 ${arcEndX} ${arcEndY} Z`;
  const minorArcPath = `M ${arcStartX} ${arcStartY} A ${rPx} ${rPx} 0 ${largeMinor} 0 ${arcEndX} ${arcEndY}`;
  const majorArcPath = `M ${arcEndX} ${arcEndY} A ${rPx} ${rPx} 0 ${largeMajor} 0 ${arcStartX} ${arcStartY}`;

  // Diameter line ends
  const dRad = ((radiusArmDeg + 90) * Math.PI) / 180;
  const d1x = cx + rPx * Math.cos(dRad);
  const d1y = cy - rPx * Math.sin(dRad);
  const d2x = cx - rPx * Math.cos(dRad);
  const d2y = cy + rPx * Math.sin(dRad);

  // Right angle symbol points at chord midpoint
  const sq = 13;
  const apVecScreen = { x: m.apothemUnitVec.x, y: -m.apothemUnitVec.y };
  const chVecScreen = { x: m.chordUnitVec.x, y: -m.chordUnitVec.y };
  const sq1x = mx - apVecScreen.x * sq;
  const sq1y = my - apVecScreen.y * sq;
  const sq2x = sq1x + chVecScreen.x * sq;
  const sq2y = sq1y + chVecScreen.y * sq;
  const sq3x = mx + chVecScreen.x * sq;
  const sq3y = my + chVecScreen.y * sq;

  const showJuring =
    compareOverlay === 'juring_tembereng' ? true : compareOverlay === 'busur_talibusur' ? false : visibleElements.juring;
  const showTembereng =
    compareOverlay === 'juring_tembereng' ? true : compareOverlay === 'busur_talibusur' ? false : visibleElements.tembereng;
  const showBusur =
    compareOverlay === 'busur_talibusur' ? true : compareOverlay === 'juring_tembereng' ? false : visibleElements.busur;
  const showTaliBusur =
    compareOverlay === 'busur_talibusur' ? true : compareOverlay === 'juring_tembereng' ? false : visibleElements.tali_busur;
  const showDiameter = compareOverlay === 'none' && visibleElements.diameter;
  const showRadius = compareOverlay === 'none' && visibleElements.jari_jari;
  const showApothem = compareOverlay === 'none' && visibleElements.apotema;

  const startDrag = (key: DragKey) => (e: React.PointerEvent<SVGGElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = key;
  };

  const onDrag = (e: React.PointerEvent<SVGGElement>) => {
    const active = dragRef.current;
    if (!active) return;
    e.stopPropagation();
    const w = screenToWorld(e.clientX, e.clientY);
    if (active === 'O') {
      setCenterOffset({
        x: Number(clamp(w.x, -10, 10).toFixed(1)),
        y: Number(clamp(w.y, -8, 8).toFixed(1)),
      });
    } else if (active === 'R') {
      const dx = w.x - centerOffset.x;
      const dy = w.y - centerOffset.y;
      setAnatomyRadiusCm(Number(clamp(Math.hypot(dx, dy), 4, 15).toFixed(1)));
      setRadiusArmDeg(Math.round(normalizeDeg((Math.atan2(dy, dx) * 180) / Math.PI)));
    } else if (active === 'A') {
      setAngleADeg(Math.round(normalizeDeg((Math.atan2(w.y - centerOffset.y, w.x - centerOffset.x) * 180) / Math.PI)));
    } else if (active === 'B') {
      setAngleBDeg(Math.round(normalizeDeg((Math.atan2(w.y - centerOffset.y, w.x - centerOffset.x) * 180) / Math.PI)));
    }
  };

  const stopDrag = () => {
    dragRef.current = null;
  };

  const midMinorRad = ((m.minorStartDeg + m.minorSweepDeg * 0.5) * Math.PI) / 180;

  return (
    <g>
      {/* Circle perimeter */}
      <circle cx={cx} cy={cy} r={rPx} fill="rgba(255,255,255,0.62)" stroke="#334155" strokeWidth={2.4} />

      {/* 6. Juring */}
      {showJuring && <path d={sectorPath} fill="rgba(14, 165, 233, 0.25)" stroke="#0284c7" strokeWidth={1.2} />}

      {/* 7. Tembereng */}
      {showTembereng && <path d={segmentPath} fill="rgba(249, 115, 22, 0.36)" stroke="#ea580c" strokeWidth={1.2} />}

      {/* 4. Busur Minor & Mayor */}
      {showBusur && (
        <>
          <path d={majorArcPath} fill="none" stroke="#8b5cf6" strokeWidth={4} strokeDasharray="7 5" opacity={0.75} />
          <path d={minorArcPath} fill="none" stroke="#10b981" strokeWidth={6} strokeLinecap="round" />
          <text
            x={cx + Math.cos(midMinorRad) * (rPx + 22)}
            y={cy - Math.sin(midMinorRad) * (rPx + 22)}
            textAnchor="middle"
            fontSize="12"
            fontWeight={700}
            fill="#047857"
          >
            Busur Minor ({formatNumID(m.minorArcCm, 1)} cm)
          </text>
        </>
      )}

      {/* 3. Diameter */}
      {showDiameter && (
        <>
          <line x1={d1x} y1={d1y} x2={d2x} y2={d2y} stroke="#ec4899" strokeWidth={2.8} strokeDasharray="8 4" />
          <text
            x={(cx + d2x) * 0.52}
            y={(cy + d2y) * 0.52 - 8}
            fontSize="12"
            fontWeight={700}
            fill="#be185d"
          >
            d = {formatNumID(m.diameterCm, 1)} cm
          </text>
        </>
      )}

      {/* 2. Jari-jari */}
      {showRadius && (
        <>
          <line x1={cx} y1={cy} x2={rx} y2={ry} stroke="#0284c7" strokeWidth={3} />
          <text x={(cx + rx) * 0.5 + 8} y={(cy + ry) * 0.5 - 8} fontSize="12" fontWeight={700} fill="#0369a1">
            r = {formatNumID(m.radiusCm, 1)} cm
          </text>
          <g className="cursor-pointer" onPointerDown={startDrag('R')} onPointerMove={onDrag} onPointerUp={stopDrag}>
            <circle cx={rx} cy={ry} r={14} fill="transparent" />
            <circle cx={rx} cy={ry} r={7} fill="#0284c7" stroke="#ffffff" strokeWidth={2.5} />
          </g>
        </>
      )}

      {/* 5. Tali Busur (morphs to Diameter when passing through O) */}
      {showTaliBusur && (
        <>
          <line
            x1={ax}
            y1={ay}
            x2={bx}
            y2={by}
            stroke={m.isChordDiameter ? '#d97706' : '#f59e0b'}
            strokeWidth={m.isChordDiameter ? 4.2 : 3.2}
          />
          <text x={mx} y={my - 10} textAnchor="middle" fontSize="12" fontWeight={700} fill="#b45309">
            {m.isChordDiameter
              ? `Diameter! (d = 2r = ${formatNumID(m.diameterCm, 1)} cm)`
              : `Tali Busur = ${formatNumID(m.chordCm, 1)} cm`}
          </text>
        </>
      )}

      {/* 8. Apotema + dynamic 90° right-angle symbol */}
      {showApothem && !m.isChordDiameter && m.apothemCm > 0.25 && (
        <>
          <line x1={cx} y1={cy} x2={mx} y2={my} stroke="#0d9488" strokeWidth={2.6} />
          <polyline
            points={`${sq1x},${sq1y} ${sq2x},${sq2y} ${sq3x},${sq3y}`}
            fill="none"
            stroke="#0f766e"
            strokeWidth={1.8}
          />
          <text x={(cx + mx) * 0.5 + 10} y={(cy + my) * 0.5 + 4} fontSize="11.5" fontWeight={700} fill="#0f766e">
            Apotema {formatNumID(m.apothemCm, 1)} cm
          </text>
        </>
      )}

      {/* Labels inside Juring & Tembereng */}
      {showJuring && (
        <text
          x={cx + Math.cos(midMinorRad) * rPx * 0.55}
          y={cy - Math.sin(midMinorRad) * rPx * 0.55}
          textAnchor="middle"
          fontSize="11.5"
          fontWeight={700}
          fill="#0369a1"
        >
          Juring {formatPiMeasure((m.minorSweepDeg / 360) * m.radiusCm * m.radiusCm, piMode, 'cm²', 1)}
        </text>
      )}
      {showTembereng && m.segmentAreaCm2 > 0.5 && (
        <text
          x={cx + Math.cos(midMinorRad) * rPx * 0.85}
          y={cy - Math.sin(midMinorRad) * rPx * 0.85}
          textAnchor="middle"
          fontSize="11"
          fontWeight={700}
          fill="#c2410c"
        >
          Tembereng
        </text>
      )}

      {/* Draggable Points A, B, and Center O */}
      {(showBusur || showTaliBusur || showJuring || showTembereng) && (
        <>
          <g className="cursor-pointer" onPointerDown={startDrag('A')} onPointerMove={onDrag} onPointerUp={stopDrag}>
            <circle cx={ax} cy={ay} r={16} fill="transparent" />
            <circle cx={ax} cy={ay} r={7.5} fill="#ef4444" stroke="#ffffff" strokeWidth={2.5} />
            <text x={ax + 12} y={ay - 10} fontSize="13" fontWeight={700} fill="#dc2626">
              A
            </text>
          </g>
          <g className="cursor-pointer" onPointerDown={startDrag('B')} onPointerMove={onDrag} onPointerUp={stopDrag}>
            <circle cx={bx} cy={by} r={16} fill="transparent" />
            <circle cx={bx} cy={by} r={7.5} fill="#ef4444" stroke="#ffffff" strokeWidth={2.5} />
            <text x={bx - 16} y={by - 10} fontSize="13" fontWeight={700} fill="#dc2626">
              B
            </text>
          </g>
        </>
      )}

      {visibleElements.pusat && (
        <g className="cursor-move" onPointerDown={startDrag('O')} onPointerMove={onDrag} onPointerUp={stopDrag}>
          <circle cx={cx} cy={cy} r={16} fill="transparent" />
          <circle cx={cx} cy={cy} r={8} fill="#0f172a" stroke="#f59e0b" strokeWidth={2.5} />
          <text x={cx - 16} y={cy + 18} fontSize="13" fontWeight={700} fill="#0f172a">
            O
          </text>
        </g>
      )}
    </g>
  );
};
