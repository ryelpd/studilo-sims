import React from 'react';
import { RODA_MOBIL, RODA_MOTOR, type ParkirParams } from '../../../math/scenarios';
import type { MasalahDerived } from '../../../store/modelStore';
import { ArtState, drawableSplit, fracStr, gridFit, parenStr, numStr, sameValue, weightedSum } from './artModel';
import {
  ArtHeader,
  BAD,
  Card,
  CardHeader,
  CarTop,
  CheckMark,
  EQ_COLOR,
  GLYPH,
  GOOD,
  INK,
  MUTED,
  MotorTop,
  MysteryVehicle,
  StatementFooter,
  ValueTag,
  Wheel,
} from './artKit';

/* Area Parkir: top-down lot (split hidden until solved) + two count signs. */

const CAR_COLORS = ['#2563eb', '#dc2626', '#0f766e', '#f59e0b', '#7c3aed', '#e2e8f0', '#0891b2', '#16a34a'];
const MOTOR_COLORS = ['#ea580c', '#1d4ed8', '#be123c', '#15803d', '#a16207'];

const LOT = { x: 0, y: 66, w: 620, h: 546 };

const Lot: React.FC<{ total: number; split: [number, number] | null; failed: string | null }> = ({ total, split, failed }) => {
  const fit = gridFit(total, 12, 3, 6);
  const innerX = LOT.x + 26;
  const innerW = LOT.w - 52;
  const bayH = fit.rows === 3 ? 118 : 132;
  const lane = fit.rows === 3 ? 44 : 70;
  const blockH = fit.rows * bayH + Math.max(0, fit.rows - 1) * lane;
  const top = LOT.y + 40 + (LOT.h - 110 - blockH) / 2;
  const bw = fit.perRow > 0 ? Math.min(92, innerW / fit.perRow) : 0;
  const rowW = bw * fit.perRow;
  const left = innerX + (innerW - rowW) / 2;
  const slots: React.ReactNode[] = [];
  let idx = 0;
  for (let r = 0; r < fit.rows; r++) {
    const y0 = top + r * (bayH + lane);
    const inRow = Math.min(fit.perRow, fit.shown - r * fit.perRow);
    const facingDown = r % 2 === 0;
    // bay lines
    slots.push(
      <path
        key={`l${r}`}
        d={`M${left} ${facingDown ? y0 : y0 + bayH}H${left + rowW}${Array.from({ length: fit.perRow + 1 }, (_, k) => `M${left + k * bw} ${y0}V${y0 + bayH}`).join('')}`}
        stroke="#f8fafc"
        strokeWidth={3}
        strokeLinecap="round"
        opacity={0.9}
      />,
    );
    for (let k = 0; k < inRow; k++, idx++) {
      const bx = left + k * bw;
      const pad = Math.max(5, bw * 0.12);
      const vw = bw - pad * 2;
      const vh = bayH - 22;
      const vy = y0 + 11;
      let node: React.ReactNode;
      if (!split) node = <MysteryVehicle x={bx + pad} y={vy} w={vw} h={vh} />;
      else if (idx < split[0]) node = <CarTop x={bx + pad} y={vy} w={vw} h={vh} color={CAR_COLORS[idx % CAR_COLORS.length]} />;
      else {
        const mw = Math.min(vw, 44);
        node = <MotorTop x={bx + (bw - mw) / 2} y={vy + vh * 0.1} w={mw} h={vh * 0.8} color={MOTOR_COLORS[idx % MOTOR_COLORS.length]} />;
      }
      slots.push(
        <g key={`v${idx}`} transform={facingDown || !split ? undefined : `rotate(180 ${bx + bw / 2} ${vy + vh / 2})`}>
          {node}
        </g>,
      );
    }
    if (r < fit.rows - 1) {
      const ly = y0 + bayH + lane / 2;
      slots.push(<line key={`c${r}`} x1={left} x2={left + rowW} y1={ly} y2={ly} stroke="#fde047" strokeWidth={3} strokeDasharray="16 14" opacity={0.75} />);
    }
  }
  return (
    <g>
      <rect x={LOT.x} y={LOT.y} width={LOT.w} height={LOT.h} rx={30} fill="#d1d5db" filter="url(#ma-shadow)" />
      <rect x={LOT.x + 10} y={LOT.y + 10} width={LOT.w - 20} height={LOT.h - 20} rx={22} fill="url(#ma-asphalt)" />
      {/* a few trees in the corners */}
      {[
        [LOT.x + 30, LOT.y + 30],
        [LOT.x + LOT.w - 30, LOT.y + 30],
      ].map(([tx, ty], k) => (
        <g key={k}>
          <circle cx={tx} cy={ty} r={24} fill="#15803d" />
          <circle cx={tx - 6} cy={ty - 6} r={14} fill="#22c55e" />
        </g>
      ))}
      <text x={LOT.x + LOT.w / 2} y={LOT.y + 46} fontSize={16} fontWeight={800} fill="#e5e7eb" textAnchor="middle" letterSpacing={2}>
        PARKIR SEKOLAH
      </text>
      {slots}
      {fit.rows === 0 && (
        <text x={LOT.x + LOT.w / 2} y={LOT.y + LOT.h / 2} fontSize={22} fontWeight={700} fill="#e5e7eb" textAnchor="middle">
          {total > 0 ? 'Banyak kendaraan harus bilangan cacah' : 'Area parkir kosong'}
        </text>
      )}
      {fit.hidden > 0 && (
        <text x={LOT.x + LOT.w / 2} y={LOT.y + LOT.h - 74} fontSize={17} fontWeight={700} fill="#e5e7eb" textAnchor="middle">
          + {numStr(fit.hidden)} kendaraan lagi di luar gambar
        </text>
      )}
      {/* entrance */}
      <g>
        <rect x={LOT.x + LOT.w / 2 - 70} y={LOT.y + LOT.h - 22} width={140} height={22} fill="#f8fafc" />
        <path d={`M${LOT.x + LOT.w / 2 - 14} ${LOT.y + LOT.h - 34}l14 -18l14 18z`} fill="#f8fafc" opacity={0.9} />
        <text x={LOT.x + LOT.w / 2} y={LOT.y + LOT.h - 6} fontSize={13} fontWeight={800} fill={MUTED} textAnchor="middle" letterSpacing={2}>
          MASUK
        </text>
      </g>
      {failed && (
        <g>
          <rect x={LOT.x + 40} y={LOT.y + LOT.h / 2 - 44} width={LOT.w - 80} height={88} rx={20} fill="#fef2f2" stroke={BAD} strokeWidth={3} filter="url(#ma-shadow)" />
          <text x={LOT.x + LOT.w / 2} y={LOT.y + LOT.h / 2 - 8} fontSize={22} fontWeight={900} fill={BAD} textAnchor="middle">
            Tidak bisa diparkir!
          </text>
          <text x={LOT.x + LOT.w / 2} y={LOT.y + LOT.h / 2 + 22} fontSize={17} fontWeight={700} fill="#7f1d1d" textAnchor="middle">
            {failed}
          </text>
        </g>
      )}
    </g>
  );
};

export const ParkirArt: React.FC<{ d: MasalahDerived; art: ArtState; p: ParkirParams }> = ({ d, art, p }) => {
  const [qMobil, qMotor] = d.model.unknowns;
  const vals = art.values;
  const split = drawableSplit(vals, p.kendaraan);
  const failed = vals && !split ? `${fracStr(vals[0])} mobil dan ${fracStr(vals[1])} motor?` : null;
  const X = 646;
  const W = 354;
  const rodaSum = vals ? weightedSum([RODA_MOBIL, RODA_MOTOR], vals) : null;
  const kendSum = vals ? weightedSum([1, 1], vals) : null;
  return (
    <g>
      <ArtHeader title="Area Parkir" glyph={GLYPH.car} art={art} />
      <Lot total={p.kendaraan} split={split} failed={failed} />
      {/* sign 1: vehicles */}
      <Card x={X} y={66} w={W} h={176}>
        <CardHeader x={X} y={66} w={W} color={EQ_COLOR[0]} n={1} title="Total kendaraan" />
        <CarTop x={X + 26} y={124} w={30} h={50} color="#94a3b8" />
        <MotorTop x={X + 64} y={128} w={24} h={42} color="#94a3b8" />
        <text x={X + 104} y={164} fontSize={40} fontWeight={900} fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {numStr(p.kendaraan)}
        </text>
        <text x={X + 108 + numStr(p.kendaraan).length * 24} y={164} fontSize={17} fontWeight={700} fill={MUTED}>
          kendaraan
        </text>
        {kendSum && <CheckMark x={X + W - 30} y={150} ok={sameValue(kendSum, p.kendaraan)} />}
        <StatementFooter art={art} i={0} x={X + 14} y={184} w={W - 28} size={20} />
      </Card>
      {/* sign 2: wheels */}
      <Card x={X} y={256} w={W} h={196}>
        <CardHeader x={X} y={256} w={W} color={EQ_COLOR[1]} n={2} title="Total roda" />
        <Wheel x={X + 44} y={334} r={22} />
        <text x={X + 82} y={350} fontSize={40} fontWeight={900} fill={INK} style={{ fontVariantNumeric: 'tabular-nums' }}>
          {numStr(p.roda)}
        </text>
        <text x={X + 86 + numStr(p.roda).length * 24} y={350} fontSize={17} fontWeight={700} fill={MUTED}>
          roda
        </text>
        {rodaSum && <CheckMark x={X + W - 30} y={336} ok={sameValue(rodaSum, p.roda)} />}
        <text x={X + 22} y={384} fontSize={14} fontWeight={700} fill={rodaSum ? GOOD : MUTED}>
          {vals ? `${parenStr(vals[0])}×${RODA_MOBIL} + ${parenStr(vals[1])}×${RODA_MOTOR} = ${fracStr(rodaSum!)} roda` : `mobil: ${RODA_MOBIL} roda · motor: ${RODA_MOTOR} roda`}
        </text>
        <StatementFooter art={art} i={1} x={X + 14} y={396} w={W - 28} size={20} />
      </Card>
      {/* what we are looking for */}
      <Card x={X} y={466} w={W} h={146}>
        <text x={X + 20} y={494} fontSize={14} fontWeight={800} fill={MUTED} letterSpacing={1.2}>
          YANG DICARI
        </text>
        <CarTop x={X + 22} y={506} w={28} h={44} color="#2563eb" />
        <text x={X + 62} y={534} fontSize={19} fontWeight={800} fill={INK}>
          Mobil
        </text>
        <ValueTag x={X + 150} y={528} q={qMobil} value={vals?.[0] ?? null} v={art.varOf[qMobil.id]} w={186} size={20} waiting={art.step === 1} />
        <MotorTop x={X + 24} y={558} w={24} h={44} color="#ea580c" />
        <text x={X + 62} y={588} fontSize={19} fontWeight={800} fill={INK}>
          Motor
        </text>
        <ValueTag x={X + 150} y={582} q={qMotor} value={vals?.[1] ?? null} v={art.varOf[qMotor.id]} w={186} size={20} waiting={art.step === 1} />
      </Card>
    </g>
  );
};
