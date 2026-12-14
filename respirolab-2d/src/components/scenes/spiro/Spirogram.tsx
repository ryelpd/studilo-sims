import React, { useMemo } from 'react';
import { fmtId, frc, testCurve, testDuration, testMarkTime, totalCapacity, vitalCapacity, type TestId, type Volumes } from '../../../math/spiro';
import type { TraceSeg } from '../../../store/spiroStore';
import { Card, HaloText, INK, VBracket, poly, type P } from './svgUtil';

/* ============================================================================
 * Real-time spirogram: lung volume (mL) vs time (s), with VT / VCI / VCE / VR
 * brackets and KV / KTP once known. Lives in <g id="respiro-spirogram"> so it
 * can be exported as PNG.
 * ========================================================================== */

export const SPIRO_COLORS = {
  vt: '#10b981',
  vci: '#0ea5e9',
  vce: '#f59e0b',
  vr: '#8b5cf6',
  kv: '#e11d48',
  ktp: '#0f172a',
} as const;

export const SPIROGRAM_BOX = { x: 880, y: 110, w: 690, h: 640 };
const PX0 = 990;
const PX1 = 1368;
const PY0 = 236;
const PY1 = 660;
const VMAX = 6000;

const yOf = (ml: number) => PY1 - (ml / VMAX) * (PY1 - PY0);

export const Spirogram: React.FC<{
  trace: TraceSeg[];
  test: TestId | null;
  testT: number;
  vol: Volumes;
  measured: Partial<Record<TestId, number>>;
  profileLabel: string;
}> = ({ trace, test, testT, vol, measured, profileLabel }) => {
  const end = trace.length ? trace[trace.length - 1].t0 + testDuration(trace[trace.length - 1].test) : 0;
  const tmax = Math.max(50, Math.ceil(end / 10) * 10);
  const xOf = (t: number) => PX0 + (t / tmax) * (PX1 - PX0);

  const doneSegs = test ? trace.slice(0, -1) : trace;
  const donePath = useMemo(() => {
    let d = '';
    for (const seg of doneSegs) {
      const pts: P[] = testCurve(seg.test, vol).map(([t, v]) => [xOf(seg.t0 + t), yOf(v)]);
      d += poly(pts);
    }
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneSegs.length, trace, vol, tmax]);

  let livePath = '';
  let livePt: P | null = null;
  if (test && trace.length) {
    const seg = trace[trace.length - 1];
    const pts: P[] = testCurve(seg.test, vol, testT).map(([t, v]) => [xOf(seg.t0 + t), yOf(v)]);
    livePath = poly(pts);
    livePt = pts[pts.length - 1] ?? null;
  }

  const R = vol.vr;
  const F = frc(vol);
  const T = F + vol.vt;
  const M = T + vol.vci;
  const has = (k: TestId) => measured[k] !== undefined;
  const bands: Array<{ k: TestId; lo: number; hi: number }> = [
    { k: 'vr', lo: 0, hi: R },
    { k: 'vce', lo: R, hi: F },
    { k: 'vt', lo: F, hi: T },
    { k: 'vci', lo: T, hi: M },
  ];
  const range: Record<TestId, [number, number]> = { vr: [0, R], vce: [R, F], vt: [F, T], vci: [T, M] };
  const name: Record<TestId, string> = { vt: 'VT', vci: 'VCI', vce: 'VCE', vr: 'VR' };

  // latest segment of each test whose mark has been drawn
  const marks: Array<{ k: TestId; x: number }> = [];
  (['vt', 'vci', 'vce', 'vr'] as TestId[]).forEach((k) => {
    for (let i = trace.length - 1; i >= 0; i--) {
      const seg = trace[i];
      if (seg.test !== k) continue;
      const live = test && i === trace.length - 1;
      if (live && testT < testMarkTime(k)) continue;
      marks.push({ k, x: xOf(seg.t0 + testMarkTime(k)) });
      break;
    }
  });

  const kvKnown = has('vt') && has('vci') && has('vce');
  const ktpKnown = kvKnown && has('vr');
  const yTicks = [0, 1000, 2000, 3000, 4000, 5000, 6000];
  const xTicks: number[] = [];
  for (let t = 0; t <= tmax; t += 10) xTicks.push(t);

  return (
    <g id="respiro-spirogram" pointerEvents="none">
      <Card x={SPIROGRAM_BOX.x} y={SPIROGRAM_BOX.y} w={SPIROGRAM_BOX.w} h={SPIROGRAM_BOX.h} />
      <text x={906} y={152} fontSize={26} fontWeight={800} fill={INK}>
        Spirogram
      </text>
      <text x={1546} y={152} fontSize={19} fontWeight={700} fill="#475569" textAnchor="end">
        {profileLabel}
      </text>
      <text x={906} y={186} fontSize={19} fontWeight={700} fill={kvKnown ? SPIRO_COLORS.kv : '#94a3b8'}>
        {kvKnown ? `KV = ${fmtId(vitalCapacity(vol))} mL` : 'KV = …'}
      </text>
      <text x={1110} y={186} fontSize={19} fontWeight={700} fill={ktpKnown ? SPIRO_COLORS.ktp : '#94a3b8'}>
        {ktpKnown ? `KTP = ${fmtId(totalCapacity(vol))} mL` : 'KTP = …'}
      </text>

      {/* plot frame + bands */}
      <rect x={PX0} y={PY0} width={PX1 - PX0} height={PY1 - PY0} fill="#f8fafc" />
      {bands.map((b) =>
        has(b.k) ? <rect key={b.k} x={PX0} y={yOf(b.hi)} width={PX1 - PX0} height={yOf(b.lo) - yOf(b.hi)} fill={SPIRO_COLORS[b.k]} opacity={0.1} /> : null,
      )}
      {yTicks.map((v) => (
        <g key={v}>
          <line x1={PX0} y1={yOf(v)} x2={PX1} y2={yOf(v)} stroke="#e2e8f0" strokeWidth={2} />
          <text x={PX0 - 10} y={yOf(v) + 6} fontSize={17} fontWeight={600} fill="#475569" textAnchor="end">
            {fmtId(v)}
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <g key={t}>
          <line x1={xOf(t)} y1={PY1} x2={xOf(t)} y2={PY1 + 8} stroke={INK} strokeWidth={2.5} />
          <text x={xOf(t)} y={PY1 + 30} fontSize={17} fontWeight={600} fill="#475569" textAnchor="middle">
            {t}
          </text>
        </g>
      ))}
      <line x1={PX0} y1={PY0 - 6} x2={PX0} y2={PY1} stroke={INK} strokeWidth={3} />
      <line x1={PX0} y1={PY1} x2={PX1 + 6} y2={PY1} stroke={INK} strokeWidth={3} />
      <text x={(PX0 + PX1) / 2} y={PY1 + 62} fontSize={18} fontWeight={700} fill={INK} textAnchor="middle">
        Waktu (detik)
      </text>
      <text x={918} y={(PY0 + PY1) / 2} fontSize={18} fontWeight={700} fill={INK} textAnchor="middle" transform={`rotate(-90 918 ${(PY0 + PY1) / 2})`}>
        Volume udara di paru (mL)
      </text>

      {/* level guides */}
      {[
        { v: R, show: has('vr') || has('vce') },
        { v: F, show: trace.length > 0 },
        { v: T, show: has('vt') || has('vci') },
        { v: M, show: has('vci') },
      ].map((l, i) =>
        l.show ? <line key={i} x1={PX0} y1={yOf(l.v)} x2={PX1} y2={yOf(l.v)} stroke="#94a3b8" strokeWidth={2} strokeDasharray="8 7" /> : null,
      )}

      {/* curve */}
      <path d={donePath} fill="none" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" />
      {livePath && <path d={livePath} fill="none" stroke="#e11d48" strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />}
      {livePt && <circle cx={livePt[0]} cy={livePt[1]} r={9} fill="#e11d48" stroke="#fff" strokeWidth={3} />}
      {trace.length === 0 && (
        <text x={(PX0 + PX1) / 2} y={(PY0 + PY1) / 2} fontSize={20} fontWeight={600} fill="#94a3b8" textAnchor="middle">
          Kurva muncul saat uji napas dimulai
        </text>
      )}

      {/* in-plot brackets */}
      {marks.map(({ k, x }) => {
        const [lo, hi] = range[k];
        const val = measured[k] ?? (k === 'vr' ? vol.vr : undefined);
        return (
          <VBracket
            key={k}
            x={x}
            y1={yOf(lo)}
            y2={yOf(hi)}
            color={SPIRO_COLORS[k]}
            label={val !== undefined ? `${name[k]} ${fmtId(val)}` : name[k]}
            side={x > PX1 - 90 ? 'left' : 'right'}
          />
        );
      })}

      {/* right column: volumes & capacities */}
      {bands.map((b) => (has(b.k) ? <VBracket key={b.k} x={1384} y1={yOf(b.lo)} y2={yOf(b.hi)} color={SPIRO_COLORS[b.k]} label={name[b.k]} size={17} /> : null))}
      {kvKnown && <VBracket x={1462} y1={yOf(R)} y2={yOf(M)} color={SPIRO_COLORS.kv} label="KV" size={17} />}
      {ktpKnown && <VBracket x={1512} y1={yOf(0)} y2={yOf(M)} color={SPIRO_COLORS.ktp} label="KTP" size={17} />}
      {has('vr') && (
        <HaloText x={PX0 + 10} y={yOf(R / 2) + 7} size={17} color={SPIRO_COLORS.vr}>
          VR tetap di paru
        </HaloText>
      )}
    </g>
  );
};
