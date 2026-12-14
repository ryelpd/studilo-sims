import React from 'react';
import { Particle } from '../../canvas/parts';
import { PARTICLES } from '../../../theme';
import { PaparanResult, fmtId } from '../../../math/paparan';
import { Box, Card, FONT, INK, MUTED, MeterBar, clamp01, hash, lerp, mixColor, rampColor } from './common';
import { ArtPending, LayerAlphaMask, LayerImage, LayerSprite, fitByLayer, useLayerSet } from './layers';

/* ============================================================================
 * Modul 4B — the three linked panels: Trakea (silia), Jaringan Paru (tar),
 * Pembuluh Darah (CO). All driven by the model result at the current time.
 * ========================================================================== */

export interface PaparanAnim {
  t: number;
  /** accumulated cilia beat phase (rad) */
  ciliaPhase: number;
  /** accumulated mucus transport distance (world units) */
  mucusShift: number;
  /** accumulated blood flow distance */
  bloodShift: number;
}

export interface PanelProps {
  box: Box;
  r: PaparanResult;
  anim: PaparanAnim;
  /** current irritant exposure 0..1 (0 when exposure stopped) */
  smokeNow: number;
  /** current CO uptake 0..1 */
  coNow: number;
  /** smoking contributes (tar particles) vs pollution only (dust) */
  smoker: boolean;
}

const tone = (good: boolean, warn: boolean) => (good ? '#15803d' : warn ? '#d97706' : '#dc2626');

/* ---------------------------------------------------------------- trakea */

/** x-ranges (fraction of the epitel layer width) of the two goblet cells in klinik-epitel art */
const GOBLET_FRAC: Array<[number, number]> = [
  [0.272, 0.36],
  [0.64, 0.725],
];

export const TrakeaPanel: React.FC<PanelProps> = ({ box, r, anim, smokeNow, smoker }) => {
  const a = r.cilia_activity_pct / 100;
  const px0 = box.x + 20;
  const pW = box.w - 40;
  const cellTop = box.y + 300;
  const cellBot = box.y + 372;
  const ciliaLen = 38;
  // Nano Banana layer art: epithelium strip whose top edge is the apical (ciliated) surface
  const art = useLayerSet('klinik-epitel');
  const fit = art ? fitByLayer(art, 'epitel', { x: px0, y: cellTop - 4, w: pW, h: 120 }, 'width') : null;
  const surf = fit?.bbox('epitel') ?? null;
  const baseY = surf ? surf.y + 3 : cellTop;
  // overlays follow the art's real extent
  const x0 = surf ? surf.x : px0;
  const W = surf ? surf.w : pW;
  const mucusBot = baseY - ciliaLen + 6;
  const thick = 22 + 56 * (r.mucus_pct / 100);
  const mucusTop = mucusBot - thick;
  const tarK = r.tar_deposition_pct / 100;
  const mucusFill = mixColor(mixColor('#dbeafe', '#fde68a', clamp01(r.mucus_pct / 60)), '#a16207', tarK * 0.45);

  const nCells = 11; // cilia groups along the apical surface
  const cw = W / nCells;
  const present = 0.12 + 0.88 * a;
  const amp = 0.6 * (0.15 + 0.85 * a);

  const cilia: React.ReactNode[] = [];
  for (let c = 0; c < nCells; c++) {
    for (let j = 0; j < 4; j++) {
      const idx = c * 4 + j;
      const x = x0 + c * cw + 7 + j * ((cw - 14) / 3);
      if (GOBLET_FRAC.some(([g0, g1]) => (x - x0) / W > g0 && (x - x0) / W < g1)) continue; // goblet cells have no cilia
      if (hash(idx, 17) > present) {
        cilia.push(<line key={idx} x1={x} y1={baseY} x2={x + 3} y2={baseY - 7} stroke="#94a3b8" strokeWidth={3} strokeLinecap="round" />);
        continue;
      }
      const ang = amp * Math.sin(anim.ciliaPhase - x * 0.045);
      const tipX = x + Math.sin(ang) * ciliaLen;
      const tipY = baseY - Math.cos(ang) * ciliaLen;
      const cX = x + Math.sin(ang * 0.4) * ciliaLen * 0.55;
      const cY = baseY - ciliaLen * 0.6;
      cilia.push(<path key={idx} d={`M${x} ${baseY} Q${cX} ${cY} ${tipX} ${tipY}`} fill="none" stroke={a > 0.5 ? '#be185d' : mixColor('#be185d', '#94a3b8', 1 - a * 2)} strokeWidth={3} strokeLinecap="round" />);
    }
  }

  // particles caught in the mucus
  const nIn = 5 + Math.round(22 * clamp01(r.mucus_pct / 80));
  const inMucus: React.ReactNode[] = [];
  for (let i = 0; i < nIn; i++) {
    const sp = 0.7 + 0.6 * hash(i, 2);
    const x = x0 + ((((hash(i, 1) * W + anim.mucusShift * sp) % W) + W) % W);
    const y = lerp(mucusTop + 9, mucusBot - 9, hash(i, 3));
    const kind = hash(i, 4) < tarK ? 'tar' : 'dust';
    inMucus.push(<Particle key={i} kind={kind} x={x} y={y} r={kind === 'tar' ? 6 : 9} />);
  }

  // inhaled particles falling onto the mucus
  const nFall = Math.round(8 * smokeNow);
  const falling: React.ReactNode[] = [];
  for (let j = 0; j < nFall; j++) {
    const ph = (anim.t * 0.32 + hash(j, 8)) % 1;
    const x = x0 + 20 + hash(j, 5) * (W - 40);
    const y = lerp(box.y + 104, mucusTop + 4, ph);
    const kind = smoker && hash(j, 6) < 0.6 ? 'tar' : 'dust';
    falling.push(<Particle key={j} kind={kind} x={x} y={y} r={kind === 'tar' ? 6 : 9} opacity={0.4 + 0.6 * ph} />);
  }

  const state = a > 0.85 ? 'Silia bergerak serempak, lendir tersapu' : a > 0.5 ? 'Gerak silia melambat, lendir mulai menumpuk' : a > 0.2 ? 'Banyak silia lumpuh & rontok' : 'Silia hampir habis, lendir menumpuk';

  return (
    <Card box={box} title="1 · Trakea (Silia)" readout={`Silia ${fmtId(r.cilia_activity_pct)}%`} readoutColor={tone(a > 0.85, a > 0.5)}>
      {/* escalator direction */}
      <g opacity={0.25 + 0.75 * a} pointerEvents="none">
        <path d={`M${px0 + 120} ${box.y + 82} h${180 + 60 * a}`} stroke="#0284c7" strokeWidth={4} strokeLinecap="round" />
        <path d={`M${px0 + 290 + 60 * a} ${box.y + 72} l12 10 l-12 10`} fill="none" stroke="#0284c7" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <text x={px0 + 110} y={box.y + 89} fontSize={16} fontWeight={700} fill="#0369a1" textAnchor="end">
          lendir disapu
        </text>
        <text x={px0 + 330 + 60 * a} y={box.y + 89} fontSize={16} fontWeight={700} fill="#0369a1">
          ke faring
        </text>
      </g>
      {falling}
      {/* mucus */}
      <rect x={x0} y={mucusTop} width={W} height={thick} rx={10} fill={mucusFill} fillOpacity={0.85} stroke={mixColor('#93c5fd', '#a16207', clamp01(r.mucus_pct / 50))} strokeWidth={2} />
      {inMucus}
      {/* epithelium: Nano Banana layer art */}
      {art && fit ? <LayerImage set={art} fit={fit} id="epitel" /> : <ArtPending box={{ x: px0, y: cellTop, w: pW, h: cellBot - cellTop }} name="klinik-epitel" />}
      {cilia}
      <text x={px0} y={mucusTop - 10} fontSize={16} fontWeight={700} fill={MUTED}>
        lendir + debu/tar
      </text>
      <text x={px0 + pW} y={box.y + 432} fontSize={16} fontWeight={700} fill={MUTED} textAnchor="end">
        sel epitel bersilia · sel goblet (kuning)
      </text>
      <text x={box.x + box.w / 2} y={box.y + box.h - 16} fontSize={FONT} fontWeight={800} fill={INK} textAnchor="middle">
        {state}
      </text>
    </Card>
  );
};

/* ------------------------------------------------------------------ paru */


export const ParuPanel: React.FC<PanelProps> = ({ box, r, anim }) => {
  const k = r.tar_deposition_pct / 100;
  const clip = `paru-${Math.round(box.x)}`;
  const breathe = 1 + 0.012 * Math.sin(anim.t * 1.6);
  const specks: Array<{ i: number; fx: number; fy: number; r: number; fill: string; op: number }> = [];
  for (let i = 0; i < 120; i++) {
    if (hash(i, 31) > k * 1.15) continue;
    specks.push({ i, fx: hash(i, 36), fy: hash(i, 33), r: 2.5 + 5 * hash(i, 34) * (0.5 + k), fill: k > 0.6 ? '#0c0a09' : PARTICLES.tar.color, op: 0.55 + 0.4 * hash(i, 35) });
  }
  // Nano Banana layer art: 'paru' (both lungs) + optional 'trakea' drawn on top
  const art = useLayerSet('klinik-paru');
  const fit = art ? fitByLayer(art, ['paru', 'trakea'], { x: box.x + 30, y: box.y + 52, w: box.w - 60, h: 328 }, 'contain') : null;
  const lb = fit?.bbox('paru') ?? null;
  const tint = rampColor(['#ffffff', '#e6c4ad', '#ad7f66', '#5e4337', '#2a211e'], k);
  const maskId = `${clip}-mask`;
  const state = k < 0.1 ? 'Merah muda cerah — paru bersih' : k < 0.4 ? 'Mulai kecokelatan oleh tar & jelaga' : k < 0.7 ? 'Kecokelatan gelap' : 'Kehitaman — tar menumpuk';
  const barX = box.x + 40;
  const barW = box.w - 80;
  const barY = box.y + box.h - 74;
  return (
    <Card box={box} title="2 · Jaringan Paru" readout={`Tar ${fmtId(r.tar_deposition_pct)}%`} readoutColor={tone(k < 0.1, k < 0.4)}>
      {art && fit && lb ? (
        <g pointerEvents="none" transform={`translate(${lb.x + lb.w / 2} ${lb.y + lb.h / 2}) scale(${breathe}) translate(${-(lb.x + lb.w / 2)} ${-(lb.y + lb.h / 2)})`}>
          <defs>
            <LayerAlphaMask maskId={maskId} set={art} fit={fit} ids={['paru']} />
          </defs>
          <LayerImage set={art} fit={fit} id="paru" />
          {/* tar tint: multiply over the lung art, masked by its alpha */}
          <rect x={lb.x} y={lb.y} width={lb.w} height={lb.h} fill={tint} mask={`url(#${maskId})`} style={{ mixBlendMode: 'multiply' }} />
          <rect x={lb.x} y={lb.y} width={lb.w} height={lb.h} fill="#1c1917" opacity={0.25 * k * k} mask={`url(#${maskId})`} />
          <g mask={`url(#${maskId})`}>
            {specks.map((sp) => (
              <circle key={sp.i} cx={lb.x + sp.fx * lb.w} cy={lb.y + sp.fy * lb.h} r={sp.r * (lb.w / 330)} fill={sp.fill} opacity={sp.op} />
            ))}
          </g>
          <LayerImage set={art} fit={fit} id="trakea" />
        </g>
      ) : (
        <ArtPending box={{ x: box.x + 30, y: box.y + 52, w: box.w - 60, h: 328 }} name="klinik-paru" />
      )}
      {/* colour scale */}
      <defs>
        <linearGradient id={`${clip}-grad`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#f9a8b8" />
          <stop offset="0.35" stopColor="#d29a86" />
          <stop offset="0.65" stopColor="#8a5a44" />
          <stop offset="1" stopColor="#211c1a" />
        </linearGradient>
      </defs>
      <rect x={barX} y={barY} width={barW} height={14} rx={7} fill={`url(#${clip}-grad)`} />
      <path d={`M${barX + barW * k} ${barY - 4} l-8 -12 h16 z`} fill={INK} />
      <text x={barX} y={barY + 34} fontSize={15} fontWeight={700} fill={MUTED}>
        merah muda
      </text>
      <text x={barX + barW / 2} y={barY + 34} fontSize={15} fontWeight={700} fill={MUTED} textAnchor="middle">
        kecokelatan
      </text>
      <text x={barX + barW} y={barY + 34} fontSize={15} fontWeight={700} fill={MUTED} textAnchor="end">
        kehitaman
      </text>
      <text x={box.x + box.w / 2} y={box.y + box.h - 16} fontSize={FONT} fontWeight={800} fill={INK} textAnchor="middle">
        {state}
      </text>
    </Card>
  );
};

/* ----------------------------------------------------------------- darah */

const SEATS: Array<[number, number]> = [
  [-13, -8],
  [13, -8],
  [-13, 8],
  [13, 8],
];
const N_RBC = 8;

export const DarahPanel: React.FC<PanelProps> = ({ box, r, anim, coNow }) => {
  const cohb = r.co_hemoglobin_binding_pct;
  const totalSeats = N_RBC * SEATS.length;
  const nCO = cohb >= 1 ? Math.max(1, Math.round((totalSeats * cohb) / 100)) : 0;
  // seats ranked by a fixed hash so more CO only ever adds seats
  const order = Array.from({ length: totalSeats }, (_, i) => i).sort((p, q) => hash(p, 41) - hash(q, 41));
  const coSeat = new Set(order.slice(0, nCO));

  const vx0 = box.x + 14;
  const vW = box.w - 28;
  const vy = box.y + 168;
  const vh = 56;
  const spacing = vW / (N_RBC - 1);
  const loop = spacing * N_RBC;
  const vclip = `vessel-clip-${Math.round(box.x)}`;

  // Nano Banana layer art: 'pembuluh' (cut-open vessel), 'eritrosit' (one RBC sprite), 'jaringan' (tissue cells)
  const art = useLayerSet('klinik-darah');
  const vfit = art ? fitByLayer(art, 'pembuluh', { x: vx0, y: vy - vh - 12, w: vW, h: vh * 2 + 24 }, 'contain') : null;
  const vb = vfit?.bbox('pembuluh') ?? null;
  // lumen = inner part of the vessel art (walls ≈ 22 % of its height on each side)
  // lumen of the klinik-darah vessel art: ≈ 21–78 % of its height, 3–96 % of its width
  const lumen = vb ? { x: vb.x + vb.w * 0.03, y: vb.y + vb.h * 0.21, w: vb.w * 0.93, h: vb.h * 0.57 } : { x: vx0 + 3, y: vy - vh + 3, w: vW - 6, h: vh * 2 - 6 };
  const rbcSprite = !!art?.layers.eritrosit;
  const rbcW = rbcSprite ? Math.min(66, lumen.h * 1.3) : 62;
  const rbcH = rbcW * 0.68;

  const cells = Array.from({ length: N_RBC }, (_, i) => {
    const x = vx0 - spacing / 2 + ((((i * spacing + anim.bloodShift) % loop) + loop) % loop);
    const y = lumen.y + lumen.h / 2 + (i % 2 ? 1 : -1) * Math.min(14, lumen.h * 0.12);
    return (
      <g key={i}>
        {art && rbcSprite && <LayerSprite set={art} id="eritrosit" cx={x} cy={y} w={rbcW} />}
        {SEATS.map(([dx, dy], j) => (
          <Particle key={j} kind={coSeat.has(i * 4 + j) ? 'co' : 'o2'} x={x + (dx / 31) * rbcW * 0.5} y={y + (dy / 21) * rbcH * 0.5} r={Math.min(6.5, rbcW / 9)} />
        ))}
      </g>
    );
  });

  const nFree = Math.round(6 * coNow);
  const free = Array.from({ length: nFree }, (_, j) => {
    const ph = (anim.t * 0.45 + hash(j, 44)) % 1;
    const x = vx0 + 40 + hash(j, 45) * (vW - 80) + ph * 30;
    const y = lerp(box.y + 84, vy - 10, ph);
    return <Particle key={j} kind="co" x={x} y={y} r={8} opacity={1 - 0.6 * ph} />;
  });

  // O₂ to tissue
  const lanes = 6;
  const active = Math.round(lanes * clamp01((r.o2_delivery_pct - 60) / 40));
  const tisY = vy + vh + 52;
  const tw0 = vW / lanes;
  const tfit = art?.layers.jaringan ? fitByLayer(art, 'jaringan', { x: vx0, y: tisY, w: vW, h: 70 }, 'contain') : null;
  const tb = tfit?.bbox('jaringan') ?? { x: vx0, y: tisY, w: vW, h: 58 };
  const tmask = `tissue-mask-${Math.round(box.x)}`;
  const tissue = Array.from({ length: lanes }, (_, i) => {
    const tw = tfit ? tb.w / lanes : tw0;
    const cx = tfit ? tb.x + tw * (i + 0.5) : vx0 + tw * (i + 0.5);
    const ph = (anim.t * 0.5 + i * 0.37) % 1;
    const on = i < active;
    return (
      <g key={i}>
        {tfit && art && !on && (
          <rect x={cx - tw / 2} y={tb.y} width={tw} height={tb.h} fill="#475569" opacity={0.45} mask={`url(#${tmask})`} />
        )}
        {on && <Particle kind="o2" x={cx - 10} y={lerp(vy + vh - 4, tb.y + tb.h * 0.5, ph)} r={6.5} opacity={1 - 0.5 * ph} />}
      </g>
    );
  });

  return (
    <Card box={box} title="3 · Pembuluh Darah (CO)" readout={`COHb ${fmtId(cohb, 1)}%`} readoutColor={tone(cohb < 2, cohb < 6)}>
      <text x={vx0} y={box.y + 80} fontSize={16} fontWeight={700} fill={nFree > 0 ? PARTICLES.co.color : MUTED}>
        {nFree > 0 ? 'CO dari asap masuk ke darah' : 'Tidak ada CO dari asap'}
      </text>
      {free}
      {art && vfit ? (
        <LayerImage set={art} fit={vfit} id="pembuluh" />
      ) : (
        <ArtPending box={{ x: vx0, y: vy - vh, w: vW, h: vh * 2 }} name="klinik-darah" />
      )}
      <defs>
        <clipPath id={vclip}>
          <rect x={lumen.x} y={lumen.y} width={lumen.w} height={lumen.h} rx={lumen.h / 2} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${vclip})`}>{cells}</g>
      {art && tfit && (
        <>
          <defs>
            <LayerAlphaMask maskId={tmask} set={art} fit={tfit} ids={['jaringan']} />
          </defs>
          <LayerImage set={art} fit={tfit} id="jaringan" />
        </>
      )}
      {tissue}
      <text x={vx0} y={tisY - 12} fontSize={15} fontWeight={700} fill={MUTED}>
        O₂ ke sel jaringan
      </text>
      <text x={box.x + box.w / 2} y={tisY + 92} fontSize={16} fontWeight={700} fill={MUTED} textAnchor="middle">
        {nCO > 0 ? `${nCO} dari ${totalSeats} tempat O₂ pada Hb diduduki CO` : `Semua ${totalSeats} tempat Hb membawa O₂`}
      </text>
      <MeterBar
        x={box.x + 30}
        y={box.y + box.h - 52}
        w={box.w - 60}
        label="Suplai O₂ ke jaringan"
        value={r.o2_delivery_pct}
        color={tone(r.o2_delivery_pct > 95, r.o2_delivery_pct > 85)}
        valueText={`${fmtId(r.o2_delivery_pct)}%`}
      />
    </Card>
  );
};
