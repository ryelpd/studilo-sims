import React, { useState } from 'react';
import { SheetItem } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { BENCH, LabBackdrop, StandItem } from '../../kit/LabBench';
import { PRESETS, eqDoseOf, flaskColor, fmt, neutralised, phAt, presetStatus, zoneOf, ZONE_LABEL, type PresetId } from '../../../science/netral';
import { setNetral, useNetral } from '../../../store/netralStore';
import { useUi } from '../../../store/uiStore';
import { Apparatus, FLASK, FLOOR } from './Apparatus';
import { TitrationChart } from './TitrationChart';
import { IonLens, lensKinds } from './IonLens';
import { BenchPill, KIND_LABEL, Particle, PropRect, ShelfStock, SvgEqLines, WrapText, innerOf, propRect, type Rect } from './common';

/* ============================================================================
 * Sub-Lab 3A — Titrasi Netralisasi Bertahap & Kurva pH, on the shared lab bench.
 *  wall shelf: stock bottles (the reagent in use is highlighted / taken down)
 *  left: stand + burette over the erlenmeyer on a white tile, benchtop pH meter
 *        (presets: the reagent lies on the bench, a framed context poster hangs
 *        on the wall)
 *  wall whiteboard: reaction equation + "Apa yang terjadi di labu?"
 *  bench monitor (data logger): the S-curve
 *  cabinet strip: pH read-out + context / Lensa Molekul legend.
 * ========================================================================== */

/** whiteboard on the wall (natural aspect of `papan_tulis`) */
const WB: Rect = { x: 664, y: 296, w: 388, h: 282 };
/** data-logger monitor standing on the back of the bench */
const MON = propRect('monitor', 1326, 742, 530);
const SCREEN = innerOf('monitor', MON);
/** framed context poster (presets) */
const POSTER: Rect = { x: 16, y: 300, w: 434, h: 276 };
const LENS = { cx: 578, cy: 450, R: 92 };
const PILL_A: Rect = { x: 20, y: 884, w: 560, h: 104 };
const PILL_B: Rect = { x: 600, y: 884, w: 990, h: 104 };

const TONE = { buruk: '#dc2626', sedang: '#d97706', baik: '#16a34a', berlebih: '#2563eb' } as const;

/** stock on the wall shelf; the burette hangs in front of x ≈ 280–540, so that stretch stays free */
const STOCK: Array<{ set: string; id: string; cx: number; size: number; label: string; preset?: PresetId; naoh?: boolean; tw?: number }> = [
  { set: 'm3-rak', id: 'botol_reagen', cx: 624, size: 108, label: 'NaOH 0,1 M', naoh: true },
  { set: 'm3-rak', id: 'botol_reagen', cx: 748, size: 108, label: 'HCl 0,1 M' },
  { set: 'm3-rak', id: 'botol_tetes', cx: 872, size: 92, label: 'Bromtimol biru', tw: 124 },
  { set: 'm3-rak', id: 'botol_semprot', cx: 996, size: 108, label: 'Air suling' },
  { set: 'm3-alat', id: 'dolomit', cx: 1120, size: 104, label: 'Dolomit', preset: 'dolomit' },
  { set: 'm3-alat', id: 'antasida', cx: 1244, size: 104, label: 'Antasida', preset: 'antasida' },
  { set: 'm3-alat', id: 'pasta_gigi', cx: 1368, size: 108, label: 'Pasta gigi', preset: 'pasta' },
  { set: 'm3-rak', id: 'toples', cx: 1492, size: 96, label: 'Garam NaCl' },
];

/** Before/after vignette, cross-faded by the context status; earthworms return to healthy soil. */
const Vignette: React.FC<{ x: number; y: number; size: number; before: string; after: string; w: number; worms: boolean }> = ({ x, y, size, before, after, w, worms }) => {
  const [t, setT] = useState(0);
  useFrame((dt) => setT((v) => v + dt), worms && w > 0.6);
  return (
    <g>
      <SheetItem set="m3-vignette" id={before} cx={x + size / 2} cy={y + size / 2} size={size} />
      <SheetItem set="m3-vignette" id={after} cx={x + size / 2} cy={y + size / 2} size={size} opacity={w} />
      {worms && w > 0.6 && (
        <g opacity={(w - 0.6) / 0.4}>
          <SheetItem set="m3-alat" id="cacing" cx={x + size * (0.3 + 0.05 * Math.sin(t * 0.9))} cy={y + size * 0.84} size={size * 0.24} />
          <g transform={`translate(${x + size * (0.7 - 0.05 * Math.sin(t * 0.7 + 1))} ${y + size * 0.9}) scale(-1 1)`}>
            <SheetItem set="m3-alat" id="cacing" cx={0} cy={0} size={size * 0.2} />
          </g>
        </g>
      )}
    </g>
  );
};

/** Framed wall poster: big cross-faded vignette + before / after thumbnails. */
const Poster: React.FC<{ before: string; after: string; w: number; worms: boolean }> = ({ before, after, w, worms }) => {
  const paper = innerOf('bingkai', POSTER);
  const big = paper.h - 12;
  const tx = paper.x + big + 20;
  return (
    <g pointerEvents="none">
      <PropRect id="bingkai" r={POSTER} />
      <Vignette x={paper.x + 6} y={paper.y + 6} size={big} before={before} after={after} w={w} worms={worms} />
      {(['before', 'after'] as const).map((k, i) => {
        const on = k === 'after' ? w > 0.5 : w <= 0.5;
        const s = 66;
        const cy = paper.y + 8 + s / 2 + i * (s + 26);
        const cx = tx + s / 2;
        const tone = TONE[k === 'before' ? 'buruk' : 'baik'];
        return (
          <g key={k} opacity={on ? 1 : 0.45}>
            <SheetItem set="m3-vignette" id={k === 'before' ? before : after} cx={cx} cy={cy} size={s} />
            <rect x={cx - s / 2 - 3} y={cy - s / 2 - 3} width={s + 6} height={s + 6} rx={12} fill="none" stroke={on ? tone : 'transparent'} strokeWidth={3} />
            <text x={cx + s / 2 + 8} y={cy - 2} fontSize={15} fontWeight={800} fill={on ? '#0f172a' : '#64748b'}>
              {k === 'before' ? 'Sebelum' : 'Sesudah'}
            </text>
            <text x={cx + s / 2 + 8} y={cy + 16} fontSize={14} fontWeight={600} fill="#64748b">
              dinetralkan
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const TitrasiView: React.FC = () => {
  const preset = useNetral((s) => s.preset);
  const lab = useNetral((s) => s.lab);
  const added = useNetral((s) => s.added);
  const log = useNetral((s) => s.titration_log);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const P = PRESETS[preset];
  const isLab = preset === 'lab';
  const ph = phAt(preset, added, lab);
  const eq = eqDoseOf(preset, lab);
  const zone = zoneOf(added, eq);
  const status = presetStatus(preset, ph);
  const col = flaskColor(preset, ph);
  const f = neutralised(preset, added, lab);
  const hasVig = !!(P.before && P.after);

  // whiteboard text flow
  const board = innerOf('papan_tulis', WB);
  const bx = board.x + 16;
  const bw = board.w - 30;
  const eqLines = 1 + Math.ceil(P.products.length / 2);
  const eqY = board.y + 46;
  const capY = eqY + (eqLines - 1) * 24 + 24;
  const divY = capY + 11;
  const stY = divY + 24;

  return (
    <g>
      <LabBackdrop />

      {/* stock on the wall shelf */}
      {STOCK.map((s, i) => {
        const inUse = s.preset ? s.preset === preset : s.naoh ? isLab : false;
        return <ShelfStock key={i} set={s.set} id={s.id} cx={s.cx} size={s.size} label={s.label} tw={s.tw} on={inUse} taken={!!s.preset && inUse} />;
      })}

      {/* framed context poster (presets only — the stand is put away) */}
      {hasVig && <Poster before={P.before!} after={P.after!} w={status.w} worms={preset === 'dolomit'} />}

      {/* whiteboard: equation + what happens in the flask */}
      <g>
        <PropRect id="papan_tulis" r={WB} />
        <text x={bx} y={board.y + 21} fontSize={15} fontWeight={800} fill="#64748b">
          PERSAMAAN REAKSI
        </text>
        <SvgEqLines reactants={P.reactants} products={P.products} x={bx} y={eqY} size={19} lh={24 / 19} fill="#1e3a8a" />
        <text x={bx} y={capY} fontSize={14} fontWeight={700} fill="#64748b">
          {isLab ? 'asam + basa → garam + air' : preset === 'antasida' ? 'basa (antasida) + asam lambung → garam + air' : 'karbonat + asam → garam + air + gas CO₂'}
        </text>
        <line x1={bx} x2={bx + bw} y1={divY} y2={divY} stroke="#cbd5e1" strokeWidth={1.5} strokeDasharray="6 5" />
        <rect x={bx} y={stY - 16} width={8} height={20} rx={4} fill={TONE[status.level]} />
        <text x={bx + 16} y={stY} fontSize={17} fontWeight={800} fill="#0f172a">
          Apa yang terjadi di labu?
        </text>
        <WrapText x={bx} y={stY + 22} text={status.text} width={bw} size={15} lh={1.25} weight={700} fill={TONE[status.level]} />
      </g>

      {/* tissues + gloves: a little realism on free corners of the bench / shelf */}
      <StandItem set="lab-alat" id="kotak_sarung" cx={66} bottom={BENCH.shelf} size={96} />
      <StandItem set="lab-alat" id="tisu" cx={1528} bottom={852} size={104} />

      {/* data-logger monitor with the S-curve */}
      <g>
        <ellipse cx={MON.x + MON.w / 2} cy={MON.y + MON.h - 2} rx={MON.w * 0.2} ry={7} fill="#0f172a" opacity={0.1} pointerEvents="none" />
        <PropRect id="monitor" r={MON} />
        <TitrationChart x={SCREEN.x} y={SCREEN.y} w={SCREEN.w} h={SCREEN.h} preset={preset} lab={lab} added={added} log={log} />
      </g>

      {/* Lensa Molekul: magnifier looking into the flask */}
      {micro && (
        <g>
          <line x1={LENS.cx - LENS.R * 0.72} y1={LENS.cy + LENS.R * 0.72} x2={FLASK.x + FLASK.w * 0.62} y2={FLOOR - 74} stroke="#6d28d9" strokeWidth={2.5} strokeDasharray="7 6" pointerEvents="none" />
          <circle cx={FLASK.x + FLASK.w * 0.62} cy={FLOOR - 74} r={6} fill="#6d28d9" pointerEvents="none" />
          <IonLens preset={preset} f={f} cx={LENS.cx} cy={LENS.cy} R={LENS.R} r={10} />
          <g pointerEvents="none">
            <rect x={LENS.cx - 78} y={LENS.cy + LENS.R + 8} width={156} height={24} rx={8} fill="#6d28d9" />
            <text x={LENS.cx} y={LENS.cy + LENS.R + 25} textAnchor="middle" fontSize={14} fontWeight={800} fill="#ffffff">
              LENSA MOLEKUL
            </text>
          </g>
        </g>
      )}

      <Apparatus />

      {/* read-out pill: pH of the solution */}
      <BenchPill r={PILL_A} accent="#0f766e" onClick={() => setNetral({ selected: 'phmeter' })}>
        <text x={PILL_A.x + 18} y={PILL_A.y + 26} fontSize={14} fontWeight={800} fill="#64748b">
          pH LARUTAN
        </text>
        <text x={PILL_A.x + 18} y={PILL_A.y + 66} fontSize={38} fontWeight={800} fill="#0f172a" className="font-mono-tech">
          {fmt(ph, 2)}
        </text>
        <rect x={PILL_A.x + 132} y={PILL_A.y + 16} width={46} height={46} rx={10} fill={col.hex} stroke="#0f172a" strokeWidth={2} />
        <text x={PILL_A.x + 196} y={PILL_A.y + 30} fontSize={14} fontWeight={700} fill="#64748b">
          {isLab ? 'NaOH ditambahkan' : 'Dosis basa'}
        </text>
        <text x={PILL_A.x + 196} y={PILL_A.y + 58} fontSize={23} fontWeight={800} fill="#1d4ed8">
          {fmt(added, 2)} {P.unit}
        </text>
        <rect x={PILL_A.x + 404} y={PILL_A.y + 12} width={142} height={54} rx={12} fill={zone === 'asam' ? '#fef3c7' : zone === 'lonjakan' ? '#dcfce7' : '#dbeafe'} />
        <WrapText x={PILL_A.x + 475} y={PILL_A.y + 34} text={ZONE_LABEL[zone].replace(' (H⁺ berlebih)', '')} width={134} size={15} lh={1.15} anchor="middle" weight={800} fill="#0f172a" />
        <text x={PILL_A.x + 18} y={PILL_A.y + 92} fontSize={14} fontWeight={600} fill="#475569">
          {isLab ? `Labu: HCl ${fmt(lab.acidM, 2)} M · ${fmt(lab.acidMl, 1)} mL + Bromtimol Biru` : `Labu: ${P.sample} + Bromtimol Biru`}
          {colorLabels ? ` · warna: ${col.name}` : ''}
        </text>
      </BenchPill>

      {/* context / lens legend */}
      <BenchPill r={PILL_B} accent={micro ? '#6d28d9' : '#334155'}>
        <text x={PILL_B.x + 18} y={PILL_B.y + 26} fontSize={16} fontWeight={800} fill="#0f172a">
          {isLab ? 'Asam kuat + basa kuat' : P.label}
        </text>
        <WrapText x={PILL_B.x + 18} y={PILL_B.y + 50} text={P.context} width={micro ? 478 : 950} size={micro ? 14 : 15} lh={1.28} weight={600} fill="#475569" />
        {micro && (
          <g>
            <line x1={PILL_B.x + 508} x2={PILL_B.x + 508} y1={PILL_B.y + 12} y2={PILL_B.y + PILL_B.h - 12} stroke="#e2e8f0" strokeWidth={2} />
            <text x={PILL_B.x + 524} y={PILL_B.y + 24} fontSize={14} fontWeight={800} fill="#6d28d9">
              LENSA MOLEKUL · {P.baseIon === 'OH-' ? 'H⁺ + OH⁻ → H₂O' : 'CO₃²⁻ + 2H⁺ → H₂O + CO₂'}
            </text>
            {lensKinds(preset).map((k, i) => (
              <g key={k.k} transform={`translate(${PILL_B.x + 534 + (i % 3) * 152} ${PILL_B.y + 46 + Math.floor(i / 3) * 22})`}>
                <Particle kind={k.k} x={0} y={-4} r={7} />
                <text x={14} y={1} fontSize={14} fontWeight={800} fill="#0f172a">
                  {KIND_LABEL[k.k]}
                </text>
                <text x={14 + KIND_LABEL[k.k].length * 8.6 + 6} y={1} fontSize={14} fontWeight={600} fill="#64748b">
                  {k.note}
                </text>
              </g>
            ))}
          </g>
        )}
      </BenchPill>
    </g>
  );
};
