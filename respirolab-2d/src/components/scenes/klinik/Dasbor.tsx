import React, { useMemo } from 'react';
import { AirLevel, KV_NORMAL_ML, PaparanResult, SmokingLevel, computePaparan, fmtId, riskLevel } from '../../../math/paparan';
import { Box, Card, FONT, INK, MUTED, MeterBar } from './common';

/* ============================================================================
 * Modul 4B — Dasbor Evaluasi Dampak: Kapasitas Vital chart over 10 years,
 * disease-risk bars and a summary of the four PRD effects.
 * ========================================================================== */

const RED = '#dc2626';
const GREEN = '#16a34a';
const RISK_COLOR = { good: '#16a34a', warn: '#d97706', bad: '#dc2626' } as const;

interface DasborProps {
  box: Box;
  smoking: SmokingLevel;
  air: AirLevel;
  years: number;
  stopYear: number | null;
  r: PaparanResult;
}

export const Dasbor: React.FC<DasborProps> = ({ box, smoking, air, years, stopYear, r }) => {
  // continuous exposure at the same moment (ghost markers when recovering)
  const cont = useMemo(() => computePaparan({ smoking, air, years }), [smoking, air, years]);
  const series = useMemo(() => {
    const n = 120;
    const pts = (stop: number | null) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const y = (10 * i) / n;
        return [y, computePaparan({ smoking, air, years: y, stopYear: stop }).vital_capacity_ml] as [number, number];
      });
    return { cont: pts(null), stop: stopYear !== null ? pts(stopYear) : null };
  }, [smoking, air, stopYear]);

  /* ---- chart geometry */
  const px0 = box.x + 108;
  const px1 = box.x + 690;
  const py0 = box.y + 96;
  const py1 = box.y + box.h - 66;
  const yMin = 2000;
  const yMax = 3700;
  const X = (y: number) => px0 + (y / 10) * (px1 - px0);
  const Y = (ml: number) => py1 - ((ml - yMin) / (yMax - yMin)) * (py1 - py0);
  const path = (pts: Array<[number, number]>) => pts.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(b).toFixed(1)}`).join(' ');
  const recovering = stopYear !== null;
  const noExposure = smoking === 'bebas' && air === 'bersih';
  const nowX = X(Math.min(10, years));
  const nowY = Y(r.vital_capacity_ml);

  /* ---- risk & summary columns */
  const rx = box.x + 760;
  const rw = 360;
  const sx = box.x + 1180;
  const sw = box.w - 1180 - 26;
  const risks: Array<{ k: keyof PaparanResult['risks']; label: string }> = [
    { k: 'bronkitis', label: 'Bronkitis kronis' },
    { k: 'emfisema', label: 'Emfisema' },
    { k: 'kanker', label: 'Kanker paru' },
  ];
  const rows: Array<{ label: string; value: string; color: string }> = [
    { label: 'Aktivitas silia', value: `${fmtId(r.cilia_activity_pct)}%`, color: r.cilia_activity_pct > 85 ? GREEN : r.cilia_activity_pct > 50 ? '#d97706' : RED },
    { label: 'Endapan tar', value: `${fmtId(r.tar_deposition_pct)}%`, color: r.tar_deposition_pct < 10 ? GREEN : r.tar_deposition_pct < 40 ? '#d97706' : RED },
    { label: 'Ikatan CO–Hb (COHb)', value: `${fmtId(r.co_hemoglobin_binding_pct, 1)}%`, color: r.co_hemoglobin_binding_pct < 2 ? GREEN : r.co_hemoglobin_binding_pct < 6 ? '#d97706' : RED },
    { label: 'Kapasitas vital turun', value: `${fmtId(r.vital_capacity_drop_pct)}%`, color: r.vital_capacity_drop_pct < 3 ? GREEN : r.vital_capacity_drop_pct < 12 ? '#d97706' : RED },
  ];

  return (
    <Card box={box} title="Dasbor Evaluasi Dampak">
      {/* ------------------------------------------------ KV chart */}
      <text x={box.x + 22} y={box.y + 70} fontSize={FONT} fontWeight={800} fill={INK}>
        Kapasitas Vital Paru (mL)
      </text>
      <g pointerEvents="none">
        {[2000, 2500, 3000, 3500].map((v) => (
          <g key={v}>
            <line x1={px0} x2={px1} y1={Y(v)} y2={Y(v)} stroke="#e2e8f0" strokeWidth={1.5} />
            <text x={px0 - 10} y={Y(v) + 6} fontSize={16} fill={MUTED} textAnchor="end">
              {fmtId(v)}
            </text>
          </g>
        ))}
        {Array.from({ length: 11 }, (_, i) => (
          <text key={i} x={X(i)} y={py1 + 26} fontSize={16} fill={MUTED} textAnchor="middle" fontWeight={i === 1 || i === 5 || i === 10 ? 800 : 400}>
            {i}
          </text>
        ))}
        <text x={px1} y={py1 + 52} fontSize={16} fontWeight={700} fill={MUTED} textAnchor="end">
          Tahun paparan →
        </text>
        <line x1={px0} x2={px1} y1={py1} y2={py1} stroke="#94a3b8" strokeWidth={2} />
        {/* healthy reference */}
        <line x1={px0} x2={px1} y1={Y(KV_NORMAL_ML)} y2={Y(KV_NORMAL_ML)} stroke={GREEN} strokeWidth={2.5} strokeDasharray="8 6" />
        {!noExposure && <path d={path(series.cont)} fill="none" stroke={RED} strokeWidth={3.5} strokeLinejoin="round" opacity={recovering ? 0.45 : 1} strokeDasharray={recovering ? '9 6' : undefined} />}
        {series.stop && stopYear !== null && (
          <>
            <path d={path(series.stop.filter(([y]) => y >= stopYear))} fill="none" stroke={GREEN} strokeWidth={4} strokeLinejoin="round" />
            <line x1={X(stopYear)} x2={X(stopYear)} y1={py0 - 4} y2={py1} stroke={GREEN} strokeWidth={2} strokeDasharray="4 4" />
            <text x={X(stopYear) + (stopYear > 7 ? -8 : 8)} y={py0 + 12} fontSize={15} fontWeight={800} fill={GREEN} textAnchor={stopYear > 7 ? 'end' : 'start'}>
              berhenti
            </text>
          </>
        )}
        {/* current time marker */}
        <line x1={nowX} x2={nowX} y1={py0 - 8} y2={py1} stroke={INK} strokeWidth={2} />
        <circle cx={nowX} cy={nowY} r={8} fill="#ffffff" stroke={INK} strokeWidth={3.5} />
        <text x={nowX + (years > 6.5 ? -14 : 14)} y={nowY + 28} fontSize={FONT} fontWeight={800} fill={INK} textAnchor={years > 6.5 ? 'end' : 'start'}>
          {fmtId(Math.round(r.vital_capacity_ml / 10) * 10)} mL
        </text>
        {/* legend */}
        <g transform={`translate(${box.x + 300} ${box.y + 64})`}>
          <line x1={0} x2={26} y1={0} y2={0} stroke={GREEN} strokeWidth={2.5} strokeDasharray="8 6" />
          <text x={32} y={5} fontSize={15} fill={MUTED} fontWeight={700}>
            paru sehat
          </text>
          {!noExposure && (
            <>
              <line x1={128} x2={154} y1={0} y2={0} stroke={RED} strokeWidth={3.5} />
              <text x={160} y={5} fontSize={15} fill={MUTED} fontWeight={700}>
                terus terpapar
              </text>
            </>
          )}
          {recovering && (
            <>
              <line x1={278} x2={304} y1={0} y2={0} stroke={GREEN} strokeWidth={4} />
              <text x={310} y={5} fontSize={15} fill={MUTED} fontWeight={700}>
                pulih
              </text>
            </>
          )}
        </g>
      </g>

      {/* ------------------------------------------------ risks */}
      <line x1={rx - 30} x2={rx - 30} y1={box.y + 54} y2={box.y + box.h - 24} stroke="#e2e8f0" strokeWidth={2} />
      <text x={rx} y={box.y + 70} fontSize={FONT} fontWeight={800} fill={INK}>
        Risiko Penyakit
      </text>
      <text x={rx + rw} y={box.y + 70} fontSize={15} fontWeight={700} fill={MUTED} textAnchor="end">
        indeks 0–100
      </text>
      {risks.map((it, i) => {
        const v = r.risks[it.k];
        const lv = riskLevel(v);
        return (
          <MeterBar
            key={it.k}
            x={rx}
            y={box.y + 122 + i * 78}
            w={rw}
            label={it.label}
            value={v}
            color={RISK_COLOR[lv.tone]}
            valueText={`${lv.label} · ${fmtId(v)}`}
            ghost={recovering && cont.risks[it.k] - v > 0.5 ? cont.risks[it.k] : undefined}
          />
        );
      })}
      <text x={rx} y={box.y + box.h - 30} fontSize={15} fontWeight={700} fill={MUTED}>
        {recovering ? '┆ = nilai jika terus terpapar' : 'Indeks ilustratif, bukan diagnosis'}
      </text>

      {/* ------------------------------------------------ summary */}
      <line x1={sx - 30} x2={sx - 30} y1={box.y + 54} y2={box.y + box.h - 24} stroke="#e2e8f0" strokeWidth={2} />
      <text x={sx} y={box.y + 70} fontSize={FONT} fontWeight={800} fill={INK}>
        Ringkasan Efek
      </text>
      {rows.map((row, i) => {
        const y = box.y + 116 + i * 56;
        return (
          <g key={row.label}>
            <rect x={sx - 6} y={y - 26} width={sw + 12} height={44} rx={12} fill="#f8fafc" stroke="#e2e8f0" strokeWidth={1.5} />
            <circle cx={sx + 10} cy={y - 4} r={7} fill={row.color} />
            <text x={sx + 26} y={y + 2} fontSize={17} fontWeight={700} fill={INK}>
              {row.label}
            </text>
            <text x={sx + sw - 6} y={y + 3} fontSize={20} fontWeight={800} fill={row.color} textAnchor="end">
              {row.value}
            </text>
          </g>
        );
      })}
      <text x={sx} y={box.y + box.h - 30} fontSize={15} fontWeight={700} fill={MUTED}>
        {r.exposed ? 'Masih terpapar asap/polusi' : stopYear !== null && years > stopYear ? 'Paparan dihentikan — tubuh memulihkan diri' : 'Tanpa paparan asap rokok/polusi'}
      </text>
    </Card>
  );
};
