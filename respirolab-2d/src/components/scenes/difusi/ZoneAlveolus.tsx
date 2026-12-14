import React from 'react';
import { Callout, CurveArrow, IllustrationCard, Pill, textWidth } from '../../canvas/parts';
import { DifusiResult, capillaryPO2, fmt, saturation, visualOxy } from '../../../math/difusi';
import { ALV, AlvLayout, fluidPath, fontOf } from './layout';
import { C, vesselColor } from './colors';
import { ArtImage } from './art';

/* ============================================================================
 * Zona 1 — Alveolus & kapiler paru (respirasi eksternal).
 * Structure = layered Nano Banana 3 art (healthy cluster in the base, the
 * emphysema sac cross-fades in as the surface shrinks). Model-driven overlays:
 * blood tint along the capillary, active exchange band, fluid/mucus layer,
 * diffusion arrows and labels. Particles + red cells live on the canvas.
 * ========================================================================== */

/** a point inside the air space near (x, y) — for callout anchors */
function airPoint(L: AlvLayout, x: number, y: number): [number, number] {
  for (let r = 0; r < 120 * L.u; r += 8 * L.u) {
    for (const [dx, dy] of [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
      [r, r],
      [-r, r],
      [r, -r],
      [-r, -r],
    ]) {
      if (L.air(x + dx, y + dy, 6 * L.u)) return [x + dx, y + dy];
    }
  }
  return [x, y];
}

export const ZoneAlveolus: React.FC<{ L: AlvLayout; r: DifusiResult; labels: boolean }> = ({ L, r, labels }) => {
  const R = L.R;
  const u = L.u;
  const F = (n: number) => n * fontOf(u);
  const tag = Math.round(R.y);
  const gradId = `alv-cap-${tag}`;
  const maskId = `alv-air-${tag}`;
  const vA = visualOxy(r.spo2 / 100);
  const Lc = Math.max(1, L.c1 - L.c0);
  const span = L.cx1 - L.cx0;
  const off = (x: number) => Math.min(1, Math.max(0, (x - L.cx0) / span));
  const stops = [
    { o: 0, c: vesselColor(0) },
    { o: off(L.c0), c: vesselColor(0) },
    ...[0, 0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1].map((f) => ({ o: off(L.c0 + f * Lc), c: vesselColor(Math.min(vA, visualOxy(saturation(capillaryPO2(r, f))))) })),
    { o: 1, c: vesselColor(vA) },
  ];
  const damagedOpacity = Math.min(1, Math.max(0, (80 - r.params.luas) / 40));
  const laju = Math.min(1, Math.max(0.08, r.laju / 100));
  const midC = (L.c0 + L.c1) / 2;
  const spread = Math.max(0.2 * Lc, 48 * u);
  const xo = midC - spread;
  const xc = midC + spread;
  const lumH = L.capBot - L.capTop;
  const topAt = (x: number) => (L.floor(x) ?? L.capTop - 30 * u) - 50 * u;
  const header = 'ZONA 1 · Alveolus & Kapiler Paru';
  const hw = textWidth(header, F(19)) + F(19) * 1.3;
  const labelY = L.capBot + 30 * u;
  const thick = r.params.tebal > 0.7;
  const showFluid = L.fluidW > 0.5;
  const leftPt = airPoint(L, L.sac.x + L.sac.w * 0.1, L.sac.y + L.sac.h * 0.62);
  const rightPt = airPoint(L, L.sac.x + L.sac.w * 0.9, L.sac.y + L.sac.h * 0.5);
  const sacR = L.sac.x + L.sac.w;
  const fluidPt = ((): [number, number] => {
    for (let f = 0.22; f < 0.5; f += 0.02) {
      const x = L.sac.x + L.sac.w * f;
      const b = L.bottom(x);
      if (b !== null && b > L.capTop - 60 * u) return [x, b - L.fluidW / 2];
    }
    return [L.sac.x + L.sac.w * 0.3, L.capTop - 20 * u];
  })();

  return (
    <g>
      <rect x={R.x + 6} y={R.y + 6} width={R.w - 12} height={R.h - 12} rx={28} fill="#ffffff" stroke="#e2e8f0" strokeWidth={2} filter="url(#card-shadow)" />
      <defs>
        <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1={L.cx0} y1={0} x2={L.cx1} y2={0}>
          {stops.map((s, i) => (
            <stop key={i} offset={s.o} stopColor={s.c} />
          ))}
        </linearGradient>
        <mask id={maskId} maskUnits="userSpaceOnUse" x={L.fit.rect.x} y={L.fit.rect.y} width={L.fit.rect.w} height={L.fit.rect.h}>
          <ArtImage art={L.art} fit={L.fit} layer={L.airLayer} />
        </mask>
      </defs>

      {/* structure: layered art */}
      <ArtImage art={L.art} fit={L.fit} />
      <ArtImage art={L.art} fit={L.fit} layer={ALV.damaged} opacity={damagedOpacity} />

      {/* blood colour along the capillary follows the model */}
      <rect x={L.cx0} y={L.capTop} width={span} height={lumH} fill={`url(#${gradId})`} opacity={0.2} pointerEvents="none" />

      {/* exchange surface: lost part dashed, active part highlighted */}
      <g pointerEvents="none">
        <line x1={L.m0} y1={L.capTop - 2 * u} x2={L.m1} y2={L.capTop - 2 * u} stroke="#94a3b8" strokeWidth={3 * u} strokeDasharray={`${6 * u} ${6 * u}`} opacity={0.7} />
        <line x1={L.c0} y1={L.capTop - 2 * u} x2={L.c1} y2={L.capTop - 2 * u} stroke="#22c55e" strokeWidth={5 * u} strokeLinecap="round" opacity={0.75} />
      </g>

      {/* fluid / mucus layer, only inside the air space */}
      {showFluid && (
        <g mask={`url(#${maskId})`} pointerEvents="none">
          <path d={fluidPath(L)} fill={C.fluid} opacity={0.55} />
          <path d={fluidPath(L)} fill="none" stroke={C.fluidLine} strokeWidth={1.6 * u} strokeDasharray={`${6 * u} ${5 * u}`} opacity={0.7} />
        </g>
      )}

      <Pill x={R.x + 24} y={R.y + 30} text={header} color="#0369a1" filled size={F(19)} anchor="start" />
      <text x={R.x + 34 + hw} y={R.y + 30 + F(18) * 0.36} fontSize={F(18)} fontWeight={600} fill="#64748b" pointerEvents="none">
        Respirasi Eksternal
      </text>

      {/* context card: where alveoli are */}
      <IllustrationCard id="alveolus" x={R.x + R.w - 215} y={R.y + 50} w={190} h={118} r={16} />
      <Pill x={R.x + R.w - 24} y={R.y + 30} text="Lokasi: ujung bronkiolus" color="#475569" size={F(18)} anchor="end" />

      <Pill x={L.bx - L.inletW / 2 - 30 * u} y={L.sac.y + 40 * u} text="Bronkiolus" color={C.wallLine} size={F(18)} anchor="end" />

      {labels && (
        <g>
          <CurveArrow d={`M${L.bx + L.inletW / 2 + 26 * u} ${L.sac.y + 10 * u} L${L.bx + L.inletW / 2 + 26 * u} ${L.sac.y + 66 * u}`} color={C.o2} width={4 * u} />
          <CurveArrow d={`M${L.bx + L.inletW / 2 + 44 * u} ${L.sac.y + 66 * u} L${L.bx + L.inletW / 2 + 44 * u} ${L.sac.y + 10 * u}`} color={C.co2} width={4 * u} />
          <Pill x={L.bx + L.inletW / 2 + 62 * u} y={L.sac.y + 40 * u} text="O₂ masuk · CO₂ diembuskan" color="#334155" size={F(18)} anchor="start" />

          <Callout from={leftPt} to={[L.sac.x - 30 * u, leftPt[1]]} text="O₂ tinggi · CO₂ rendah" color={C.o2} size={F(18)} />
          <Callout from={rightPt} to={[sacR + 30 * u, rightPt[1]]} text={`PO₂ ≈ ${fmt(r.params.po2)} mmHg`} color={C.o2} size={F(18)} />

          {/* net diffusion: O₂ down into blood, CO₂ up into the alveolus */}
          <CurveArrow d={`M${xo} ${topAt(xo)} L${xo} ${L.capTop + lumH * 0.6}`} color={C.o2} width={(3 + 7 * laju) * u} opacity={0.85} />
          <Pill x={xo} y={topAt(xo) - 16 * u} text="O₂" color={C.o2} filled size={F(18)} />
          <CurveArrow d={`M${xc} ${L.capTop + lumH * 0.6} L${xc} ${topAt(xc)}`} color={C.co2} width={(4 + 4 * Math.sqrt(0.5 / r.params.tebal)) * u} opacity={0.85} />
          <Pill x={xc} y={topAt(xc) - 16 * u} text="CO₂" color="#334155" filled size={F(18)} />

          {showFluid && L.fluidW > 6 * u && (
            <Callout from={fluidPt} to={[L.sac.x - 30 * u, L.capTop - 26 * u]} text="Lapisan cairan/lendir" color={C.fluidLine} active size={F(18)} />
          )}

          <Callout
            from={[Math.min(L.c1, L.m1) - 12 * u, L.capTop - 2 * u]}
            to={[sacR + 30 * u, L.capTop - 34 * u]}
            text={`Membran ${fmt(r.params.tebal, 1)} µm`}
            color={thick ? '#b45309' : C.wallLine}
            active={thick}
            size={F(18)}
          />

          <Pill x={R.x + 20} y={labelY} text="Dari arteri pulmonalis → · O₂ rendah" color={C.venous} size={F(18)} anchor="start" />
          <Pill x={R.x + R.w / 2} y={labelY} text="Hb + O₂ → HbO₂" color="#b91c1c" filled size={F(19)} />
          <Pill x={R.x + R.w - 20} y={labelY} text={`→ Ke vena pulmonalis · SpO₂ ${fmt(r.spo2, 0)} %`} color={vesselColor(vA)} size={F(18)} anchor="end" />
        </g>
      )}
    </g>
  );
};
