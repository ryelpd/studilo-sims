import React, { useEffect, useMemo, useState } from 'react';
import { useSirkel } from '../../store/SirkelContext';
import {
  computeBicycleScenario,
  computeGardenPathScenario,
  computePizzaCompareScenario,
  computeWiperClockScenario,
  formatIDR,
  formatNumID,
} from '../../math/circleEngine';

/**
 * Modul 4 (2D Vector SVG): Sandbox Masalah Nyata Lingkaran (4 Skenario Interaktif).
 */
export const RealWorld2D: React.FC = () => {
  const {
    realWorldScenario,
    rwPlaying,
    piMode,
    bikeRadiusCm,
    bikeTurns,
    bikeTargetDistanceM,
    bikeSolveMode,
    gardenInnerRadiusM,
    gardenPathWidthM,
    gardenCostPerM2,
    pizzaDiamACm,
    pizzaDiamBCm,
    pizzaSlicesA,
    pizzaSlicesB,
    pizzaPriceA,
    pizzaPriceB,
    wiperSubMode,
    wiperOuterCm,
    wiperInnerCm,
    wiperSweepDeg,
  } = useSirkel();

  const [animTime, setAnimTime] = useState(0);

  useEffect(() => {
    if (!rwPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setAnimTime((t) => t + dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rwPlaying]);

  const bike = useMemo(
    () =>
      computeBicycleScenario({
        radiusCm: bikeRadiusCm,
        turns: bikeTurns,
        targetDistanceM: bikeTargetDistanceM,
        solveMode: bikeSolveMode,
        piMode,
      }),
    [bikeRadiusCm, bikeTurns, bikeTargetDistanceM, bikeSolveMode, piMode],
  );

  const garden = useMemo(
    () =>
      computeGardenPathScenario({
        innerRadiusM: gardenInnerRadiusM,
        pathWidthM: gardenPathWidthM,
        costPerM2: gardenCostPerM2,
        piMode,
      }),
    [gardenInnerRadiusM, gardenPathWidthM, gardenCostPerM2, piMode],
  );

  const pizza = useMemo(
    () =>
      computePizzaCompareScenario({
        diamACm: pizzaDiamACm,
        diamBCm: pizzaDiamBCm,
        slicesA: pizzaSlicesA,
        slicesB: pizzaSlicesB,
        priceA: pizzaPriceA,
        priceB: pizzaPriceB,
        piMode,
      }),
    [pizzaDiamACm, pizzaDiamBCm, pizzaSlicesA, pizzaSlicesB, pizzaPriceA, pizzaPriceB, piMode],
  );

  const wiper = useMemo(
    () =>
      computeWiperClockScenario({
        subMode: wiperSubMode,
        outerLengthCm: wiperOuterCm,
        unwipedArmCm: wiperInnerCm,
        sweepAngleDeg: wiperSweepDeg,
        piMode,
      }),
    [wiperSubMode, wiperOuterCm, wiperInnerCm, wiperSweepDeg, piMode],
  );

  // ==================== 1. RODA SEPEDA ====================
  if (realWorldScenario === 'roda_sepeda') {
    const cycle = (animTime * 0.24) % 1;
    const easeT =
      cycle < 0.72
        ? Math.sin((cycle / 0.72) * Math.PI * 0.5)
        : 1 - 0.5 * (1 - Math.cos(((cycle - 0.72) / 0.28) * Math.PI));
    const xStart = -300;
    const trackLen = 600;
    const wheelX = xStart + easeT * trackLen;
    const wheelR = 42 + (bike.radiusCm / 56) * 56;
    const roadY = 85;
    const rotDeg = ((wheelX - xStart) / wheelR) * (180 / Math.PI);

    return (
      <g>
        {/* Asphalt Track */}
        <rect x={xStart - 40} y={roadY} width={trackLen + 80} height={36} rx={6} fill="#475569" />
        <line x1={xStart - 25} y1={roadY + 18} x2={xStart + trackLen + 25} y2={roadY + 18} stroke="#facc15" strokeWidth={3} strokeDasharray="16 14" />
        {[0, 0.25, 0.5, 0.75, 1].map((f, i) => (
          <g key={i}>
            <line x1={xStart + f * trackLen} y1={roadY} x2={xStart + f * trackLen} y2={roadY + 12} stroke="#ffffff" strokeWidth={2} />
            <text x={xStart + f * trackLen} y={roadY + 56} textAnchor="middle" fontSize="11.5" fontWeight={700} fill="#334155">
              {formatNumID(f * bike.effectiveDistanceM, 1)} m
            </text>
          </g>
        ))}

        {/* Spoked Wheel */}
        <g transform={`translate(${wheelX}, ${roadY - wheelR}) rotate(${rotDeg})`}>
          <circle cx={0} cy={0} r={wheelR} fill="none" stroke="#1e293b" strokeWidth={9} />
          <circle cx={0} cy={0} r={wheelR - 6} fill="none" stroke="#cbd5e1" strokeWidth={3.5} />
          {Array.from({ length: 10 }).map((_, idx) => {
            const a = (idx * Math.PI * 2) / 10;
            return (
              <line
                key={idx}
                x1={0}
                y1={0}
                x2={Math.cos(a) * (wheelR - 7)}
                y2={Math.sin(a) * (wheelR - 7)}
                stroke="#94a3b8"
                strokeWidth={1.6}
              />
            );
          })}
          <circle cx={0} cy={0} r={8} fill="#d97706" stroke="#0f172a" strokeWidth={2} />
          <circle cx={0} cy={wheelR - 7} r={5} fill="#ef4444" />
        </g>

        <text x={0} y={-155} textAnchor="middle" fontSize="14.5" fontWeight={700} fill="#0369a1">
          r = {bike.radiusCm} cm | K = {formatNumID(bike.circumferenceM, 2)} m | S = {formatNumID(bike.effectiveTurns, 1)} × {formatNumID(bike.circumferenceM, 2)} = {formatNumID(bike.effectiveDistanceM, 2)} m
        </text>
      </g>
    );
  }

  // ==================== 2. TAMAN & JALAN SETAPAK (ANNULUS) ====================
  if (realWorldScenario === 'taman_jalan') {
    const scaleG = 190 / Math.max(garden.outerRadiusM, 12);
    const r1Px = Math.max(24, garden.innerRadiusM * scaleG);
    const r2Px = Math.min(220, garden.outerRadiusM * scaleG);

    return (
      <g>
        {/* Outer Paving Annulus */}
        <circle cx={0} cy={0} r={r2Px} fill="#e2d9cb" stroke="#92400e" strokeWidth={3} strokeDasharray="8 5" />
        {/* Inner Pond/Garden */}
        <circle cx={0} cy={0} r={r1Px} fill="#bae6fd" stroke="#0284c7" strokeWidth={2.5} />
        <circle cx={0} cy={0} r={5} fill="#0f172a" />

        {/* Dimension arrows */}
        <line x1={0} y1={0} x2={r1Px} y2={0} stroke="#0369a1" strokeWidth={2.5} />
        <text x={r1Px * 0.5} y={-10} textAnchor="middle" fontSize="12" fontWeight={700} fill="#0369a1">
          r₁ = {formatNumID(garden.innerRadiusM, 1)} m
        </text>

        <line x1={r1Px} y1={0} x2={r2Px} y2={0} stroke="#ea580c" strokeWidth={3} />
        <text x={(r1Px + r2Px) * 0.5} y={18} textAnchor="middle" fontSize="12" fontWeight={700} fill="#c2410c">
          w = {formatNumID(garden.pathWidthM, 1)} m
        </text>

        <text x={0} y={-r2Px - 24} textAnchor="middle" fontSize="14" fontWeight={700} fill="#0f766e">
          Luas Jalan Setapak = {formatNumID(garden.pathAreaM2, 2)} m² | Biaya {formatIDR(garden.totalCostIDR)}
        </text>
        <text x={0} y={r2Px + 28} textAnchor="middle" fontSize="12.5" fontWeight={600} fill="#475569">
          Pagar Keliling Luar (2πr₂) = {formatNumID(garden.outerFenceM, 2)} m
        </text>
      </g>
    );
  }

  // ==================== 3. KOMPARASI PIZZA ====================
  if (realWorldScenario === 'pizza') {
    const scaleP = 4.6;
    const renderPizza2D = (cx: number, rPx: number, slices: number, color: string, title: string, sub: string) => {
      const sliceRad = (Math.PI * 2) / slices;
      const sx1 = Math.cos(-sliceRad * 0.5) * rPx;
      const sy1 = Math.sin(-sliceRad * 0.5) * rPx;
      const sx2 = Math.cos(sliceRad * 0.5) * rPx;
      const sy2 = Math.sin(sliceRad * 0.5) * rPx;
      const slicePath = `M 0 0 L ${sx1} ${sy1} A ${rPx} ${rPx} 0 0 1 ${sx2} ${sy2} Z`;

      return (
        <g transform={`translate(${cx}, 10)`}>
          <circle cx={0} cy={0} r={rPx} fill="#fef08a" stroke="#d97706" strokeWidth={9} />
          <circle cx={0} cy={0} r={rPx * 0.9} fill="#fde047" stroke="#dc2626" strokeWidth={2} />
          {Array.from({ length: slices }).map((_, s) => {
            const a = (s * Math.PI * 2) / slices;
            return <line key={s} x1={0} y1={0} x2={Math.cos(a) * rPx} y2={Math.sin(a) * rPx} stroke="#92400e" strokeWidth={1.6} />;
          })}
          <path d={slicePath} transform="translate(8, 0)" fill={color} opacity={0.42} stroke={color} strokeWidth={2.5} />
          <text x={0} y={-rPx - 24} textAnchor="middle" fontSize="13.5" fontWeight={700} fill={color}>
            {title}
          </text>
          <text x={0} y={rPx + 28} textAnchor="middle" fontSize="12" fontWeight={600} fill="#334155">
            {sub}
          </text>
        </g>
      );
    };

    return (
      <g>
        {renderPizza2D(
          -190,
          pizza.radiusACm * scaleP,
          pizzaSlicesA,
          '#0284c7',
          `Pizza A (d=${pizza.diamACm} cm) = ${formatNumID(pizza.totalAreaACm2, 0)} cm²`,
          `${pizzaSlicesA} ptg • ${formatNumID(pizza.sliceAreaACm2, 1)} cm²/ptg`,
        )}
        {renderPizza2D(
          165,
          pizza.radiusBCm * scaleP,
          pizzaSlicesB,
          '#ea580c',
          `Pizza B (d=${pizza.diamBCm} cm) = ${formatNumID(pizza.totalAreaBCm2, 0)} cm²`,
          `Rasio Luas = ${formatNumID(pizza.areaRatioBtoA, 2)}× (${formatNumID(pizza.sliceAreaBCm2, 1)} cm²/ptg)`,
        )}
      </g>
    );
  }

  // ==================== 4. SAPUAN WIPER / JAM DINDING ====================
  const sW = 4.2;
  const Rw = wiper.outerRadiusCm * sW;
  const rInW = wiper.innerRadiusCm * sW;
  const halfRad = ((wiper.sweepAngleDeg * 0.5) * Math.PI) / 180;
  const startA = -Math.PI * 0.5 - halfRad;
  const endA = -Math.PI * 0.5 + halfRad;
  const largeW = wiper.sweepAngleDeg > 180 ? 1 : 0;

  const zonePath =
    rInW > 2
      ? `M ${Math.cos(startA) * rInW} ${Math.sin(startA) * rInW} L ${Math.cos(startA) * Rw} ${Math.sin(startA) * Rw} A ${Rw} ${Rw} 0 ${largeW} 1 ${Math.cos(endA) * Rw} ${Math.sin(endA) * Rw} L ${Math.cos(endA) * rInW} ${Math.sin(endA) * rInW} A ${rInW} ${rInW} 0 ${largeW} 0 ${Math.cos(startA) * rInW} ${Math.sin(startA) * rInW} Z`
      : `M 0 0 L ${Math.cos(startA) * Rw} ${Math.sin(startA) * Rw} A ${Rw} ${Rw} 0 ${largeW} 1 ${Math.cos(endA) * Rw} ${Math.sin(endA) * Rw} Z`;

  const tipArcPath = `M ${Math.cos(startA) * Rw} ${Math.sin(startA) * Rw} A ${Rw} ${Rw} 0 ${largeW} 1 ${Math.cos(endA) * Rw} ${Math.sin(endA) * Rw}`;
  const isClock = wiperSubMode === 'clock';
  const curArmDeg = isClock
    ? (((animTime * 0.35) % 1) * 2 - 1) * (wiper.sweepAngleDeg * 0.5)
    : Math.sin(animTime * 2.1) * (wiper.sweepAngleDeg * 0.5);
  const pivotY = isClock ? 10 : 120;

  return (
    <g transform={`translate(0, ${pivotY})`}>
      {isClock && (
        <g>
          <circle cx={0} cy={0} r={Rw + 18} fill="#ffffff" stroke="#d97706" strokeWidth={8} />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i * Math.PI * 2) / 12;
            return (
              <line
                key={i}
                x1={Math.cos(a) * Rw * 0.88}
                y1={Math.sin(a) * Rw * 0.88}
                x2={Math.cos(a) * Rw * 0.98}
                y2={Math.sin(a) * Rw * 0.98}
                stroke="#334155"
                strokeWidth={3}
              />
            );
          })}
        </g>
      )}
      <path d={zonePath} fill="rgba(14, 165, 233, 0.25)" stroke="#0284c7" strokeWidth={1.6} />
      <path d={tipArcPath} fill="none" stroke="#ea580c" strokeWidth={4.5} strokeLinecap="round" />

      <g transform={`rotate(${curArmDeg})`}>
        {rInW > 2 && <line x1={0} y1={0} x2={0} y2={-rInW} stroke="#64748b" strokeWidth={4} strokeDasharray="4 4" />}
        <line x1={0} y1={-rInW} x2={0} y2={-Rw} stroke={isClock ? '#dc2626' : '#0f172a'} strokeWidth={5.5} strokeLinecap="round" />
      </g>
      <circle cx={0} cy={0} r={8} fill="#f59e0b" stroke="#0f172a" strokeWidth={2} />

      <text x={0} y={-Rw - 24} textAnchor="middle" fontSize="14" fontWeight={700} fill="#0369a1">
        Sudut {wiper.sweepAngleDeg}° • Busur Ujung = {formatNumID(wiper.tipArcCm, 2)} cm • Luas = {formatNumID(wiper.sweptAreaCm2, 1)} cm²
      </text>
    </g>
  );
};
