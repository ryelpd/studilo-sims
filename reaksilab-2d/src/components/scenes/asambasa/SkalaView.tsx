import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { SheetItem } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { vesselGeom } from '../../kit/Vessel';
import { BENCH, BenchShadow, LabBackdrop, StandItem, Tape } from '../../kit/LabBench';
import { useUi } from '../../../store/uiStore';
import { MAX_DILUTION, selectSample, setAsamBasa, useAsamBasa } from '../../../store/asambasaStore';
import { LAMP, SAMPLES, SAMPLE_BY_ID, big, dilutedPh, fmt, ionCounts, kategori, properties, sampleKind, sci, sup, timesVsWater, type SampleId } from '../../../science/asambasa';
import { UNIVERSAL_STOPS, ghs, hFromPh, mixHex, ohFromPh, universal } from '../../../science/ph';
import { Board, Glass, ColorTag, IonKey, IonLens, Lines, SampleSprite, approach, bandGeom, boardGeom, itemBox } from './common';

/* ============================================================================
 * Sub-lab 2A — Skala pH 0–14, Lensa Ion & Keselamatan (lab-bench layout).
 *  10 sample bottles on the wall shelf → the chosen one is poured into the
 *  beaker that slides along a laminated pH 0–14 mat on the bench front;
 *  Tambah Air dilutes 10× per step (row of beakers on the worktop + wash
 *  bottle); safety poster with GHS pictograms + goggles & gloves on the
 *  bench; "Sifat" whiteboard; conductivity tester on the bench with its
 *  whiteboard, which becomes the Lensa Ion / ×10 ladder board in micro mode.
 * ========================================================================== */

const SHELF_Y = BENCH.shelf;
const SHELF_EDGE = BENCH.shelfEdge;
const SAMPLE_X = (i: number) => 170 + i * 140;
const BOTTLE = 104;

/* laminated pH mat along the bench front */
const MAT = { x: 84, y: 770, w: 1432, h: 84 };
const BAND = bandGeom(120, 796, 1360, 28);
const BEAKER_W = 130;
const BEAKER_BOTTOM = 810;
const BEAKER_Y = BEAKER_BOTTOM - ((BEAKER_W * 1200) / 900) * 0.834;
const CAV_FX = (149 + 570 / 2) / 900; // cavity centre as a fraction of the art width
const LEVEL_STOCK = 0.2;
const LEVEL_FULL = 0.8;

/* wall boards */
const POSTER = boardGeom('poster_k3', 20, 304, 271);
const LAMPB = boardGeom('papan_tulis', 1182, 304, 271);

/* worktop */
const DIL_X = (i: number) => 520 + i * 140;
const DIL_W = 100;
const DIL_BOTTOM = 690;
const DIL_Y = DIL_BOTTOM - ((DIL_W * 1200) / 900) * 0.834;
const WASH = { cx: 1212, bottom: 690, size: 112 };
const TESTER = { cx: 1470, bottom: 690, size: 210 };

/** sample's liquid colour once universal indicator is added */
const uniHex = (ph: number) => universal(ph).hex;

type Anim = { kind: 'pour'; id: SampleId; t: number; fromX: number; fromY: number } | { kind: 'dilute'; step: number; t: number } | null;

export const SkalaView: React.FC = () => {
  const sampleId = useAsamBasa((s) => s.sample);
  const dilution = useAsamBasa((s) => s.dilution);
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const sample = sampleId ? SAMPLE_BY_ID[sampleId] : null;
  const ph = sample ? dilutedPh(sample, 10 ** dilution) : 7;

  /* ---------- animation: beaker slide, pour, dilution ---------- */
  const [anim, setAnim] = useState<Anim>(null);
  const bx = useRef(BAND.at(7));
  const [, tick] = useState(0);
  const prev = useRef<{ id: SampleId | null; d: number }>({ id: sampleId, d: dilution });
  useEffect(() => {
    const p = prev.current;
    if (sampleId && sampleId !== p.id) {
      const i = SAMPLES.findIndex((s) => s.id === sampleId);
      setAnim({ kind: 'pour', id: sampleId, t: 0, fromX: SAMPLE_X(i), fromY: SHELF_Y - itemBox('m2-sampel', sampleId, BOTTLE).h / 2 });
    } else if (sampleId && dilution > p.d) setAnim({ kind: 'dilute', step: dilution, t: 0 });
    else if (dilution < p.d || !sampleId) setAnim(null);
    prev.current = { id: sampleId, d: dilution };
  }, [sampleId, dilution]);

  const POUR_T = 2.2;
  const DIL_T = dilution > 1 ? 2.3 : 1.8;
  useFrame(
    (dt) => {
      if (anim) {
        const t = anim.t + dt;
        if (t >= (anim.kind === 'pour' ? POUR_T : DIL_T)) setAnim(null);
        else setAnim({ ...anim, t });
      }
      // beaker slides along the mat to the current pH (after the pour / water)
      const target = !sample ? BAND.at(7) : anim?.kind === 'dilute' && anim.t < DIL_T - 0.6 ? BAND.at(dilutedPh(sample, 10 ** (dilution - 1))) : BAND.at(ph);
      const nx = approach(bx.current, target, dt, anim?.kind === 'pour' ? 7 : 4);
      if (Math.abs(nx - bx.current) > 0.05) {
        bx.current = nx;
        tick((n) => (n + 1) % 1e6);
      }
    },
    true,
  );

  // beaker contents for the current frame
  let level = sample ? (dilution > 0 ? LEVEL_FULL : LEVEL_STOCK) : 0;
  let color = sample ? uniHex(ph) : '#e0f2fe';
  let opacity = 0.72;
  let pourSprite: React.ReactNode = null;
  let stream: React.ReactNode = null;
  const beakerX = bx.current - BEAKER_W * CAV_FX;
  const g = vesselGeom('gelas-kimia', beakerX, BEAKER_Y, BEAKER_W);
  const cavCx = bx.current;
  if (anim?.kind === 'pour' && sample && g) {
    const t = anim.t;
    const look = sample.look;
    const fly = Math.min(1, t / 0.6);
    const e = fly < 0.5 ? 2 * fly * fly : 1 - (-2 * fly + 2) ** 2 / 2;
    const sx = anim.fromX + (cavCx + 92 - anim.fromX) * e;
    const sy = anim.fromY + (BEAKER_Y - 34 - anim.fromY) * e;
    const tilt = t < 0.6 ? 0 : t < 0.85 ? -62 * ((t - 0.6) / 0.25) : t < 1.35 ? -62 : -62 * Math.max(0, 1 - (t - 1.35) / 0.25);
    const fade = t > 1.45 ? Math.max(0, 1 - (t - 1.45) / 0.2) : 1;
    const pourK = Math.min(1, Math.max(0, (t - 0.8) / 0.55));
    level = LEVEL_STOCK * pourK;
    color = look.hex;
    opacity = look.opacity + 0.15;
    if (t > 1.45) {
      // universal indicator drops → colour change
      const k = Math.min(1, Math.max(0, (t - 1.65) / 0.45));
      color = mixHex(look.hex, uniHex(ph), k);
      opacity = look.opacity + 0.15 + (0.72 - look.opacity - 0.15) * k;
    }
    pourSprite = fade > 0 && (
      <g opacity={fade} transform={`rotate(${tilt} ${sx} ${sy})`}>
        <SampleSprite id={sample.id} cx={sx} cy={sy} size={110} filter="url(#soft-shadow)" />
      </g>
    );
    if (t > 0.8 && t < 1.38) stream = <path d={`M ${cavCx + 30} ${sy - 16} Q ${cavCx + 8} ${sy + 10} ${cavCx + 4} ${g.surface(level)}`} fill="none" stroke={look.hex} strokeOpacity={Math.min(1, look.opacity + 0.35)} strokeWidth={7} strokeLinecap="round" />;
    if (t > 1.45) {
      const dropT = t - 1.45;
      pourSprite = (
        <>
          {pourSprite}
          <SheetItem set="m2-sampel" id="tetes_universal" cx={cavCx} cy={BEAKER_Y - 30} size={92} opacity={Math.min(1, dropT / 0.15) * (t > 2.0 ? Math.max(0, 1 - (t - 2.0) / 0.2) : 1)} />
          {[0, 1, 2].map((k) => {
            const dt2 = dropT - 0.12 - k * 0.14;
            if (dt2 < 0 || dt2 > 0.35) return null;
            const y = BEAKER_Y + 12 + dt2 * 420;
            return y < g.surface(level) ? <ellipse key={k} cx={cavCx} cy={y} rx={4} ry={6} fill="#16a34a" /> : null;
          })}
        </>
      );
    }
  } else if (anim?.kind === 'dilute' && sample && g) {
    const t = anim.t;
    const before = dilutedPh(sample, 10 ** (anim.step - 1));
    const t0 = anim.step > 1 ? 0.5 : 0; // first: 10 mL of the previous solution move to a new beaker
    const lv0 = anim.step > 1 ? LEVEL_FULL + (LEVEL_STOCK - LEVEL_FULL) * Math.min(1, t / 0.45) : LEVEL_STOCK;
    const pk = Math.min(1, Math.max(0, (t - t0 - 0.3) / 0.9));
    level = t < t0 ? lv0 : LEVEL_STOCK + (LEVEL_FULL - LEVEL_STOCK) * pk;
    color = mixHex(uniHex(before), uniHex(ph), pk);
    const bottleIn = Math.min(1, Math.max(0, (t - t0) / 0.3));
    const bottleOut = t > t0 + 1.3 ? Math.max(0, 1 - (t - t0 - 1.3) / 0.25) : 1;
    const wx = cavCx + 92;
    const wy = BEAKER_Y - 60;
    pourSprite = (
      <g opacity={bottleIn * bottleOut} transform={`rotate(${-38 * bottleIn} ${wx} ${wy})`}>
        <SampleSprite id="aquades" cx={wx} cy={wy} size={120} filter="url(#soft-shadow)" />
      </g>
    );
    if (pk > 0 && pk < 1) stream = <path d={`M ${cavCx + 22} ${wy - 52} Q ${cavCx + 6} ${wy - 20} ${cavCx + 2} ${g.surface(level)}`} fill="none" stroke="#7dd3fc" strokeOpacity={0.85} strokeWidth={4} strokeLinecap="round" />;
  }

  const volText = !sample ? '' : anim?.kind === 'pour' ? '10 mL' : dilution > 0 ? (anim?.kind === 'dilute' && level < LEVEL_FULL - 0.02 ? `${Math.round(10 + ((level - LEVEL_STOCK) / (LEVEL_FULL - LEVEL_STOCK)) * 90)} mL` : '100 mL') : '10 mL';

  return (
    <g>
      <LabBackdrop />
      {/* sample bottles on the wall shelf */}
      {SAMPLES.map((s, i) => (
        <ShelfBottle key={s.id} id={s.id} cx={SAMPLE_X(i)} on={s.id === sampleId} away={anim?.kind === 'pour' && anim.id === s.id && anim.t < 1.6} />
      ))}

      {/* wall: safety poster (left) and the conductivity / ion board (right); the properties
          table and the dilution log live in the inspector, so the wall stays uncluttered */}
      <SafetyPoster />
      {micro ? <IonBoard ph={ph} /> : <LampBoard />}

      {/* worktop, back row */}
      <PpeCorner />
      <DilutionRow />
      {!(anim?.kind === 'dilute') && (
        <g pointerEvents="none">
          <BenchShadow cx={WASH.cx} y={WASH.bottom} w={70} />
          <SampleSprite id="aquades" cx={WASH.cx} cy={WASH.bottom - itemBox('m2-sampel', 'aquades', WASH.size).h / 2} size={WASH.size} />
        </g>
      )}
      {!micro && <Tester />}

      {/* front: laminated pH mat + the beaker riding on it */}
      <PhMat />
      {sample &&
        Array.from({ length: dilution }, (_, i) => {
          const a = BAND.at(dilutedPh(sample, 10 ** i));
          const b = BAND.at(dilutedPh(sample, 10 ** (i + 1)));
          return (
            <g key={i} pointerEvents="none">
              <circle cx={a} cy={BAND.y + BAND.h / 2} r={6} fill="#ffffff" stroke="#0f172a" strokeWidth={2.5} />
              <path d={`M ${a} ${BAND.y + BAND.h / 2} Q ${(a + b) / 2} ${BAND.y - 14} ${b} ${BAND.y + BAND.h / 2}`} fill="none" stroke="#0f172a" strokeWidth={2.5} strokeDasharray="6 5" />
              <text x={(a + b) / 2} y={BAND.y + 4} textAnchor="middle" fontSize={15} fontWeight={800} fill="#0f172a" style={{ paintOrder: 'stroke' }} stroke="#ffffff" strokeWidth={4}>
                10×
              </text>
            </g>
          );
        })}
      <BenchShadow cx={cavCx} y={BEAKER_BOTTOM} w={104} />
      {pourSprite}
      {stream}
      <Glass kind="gelas-kimia" x={beakerX} y={BEAKER_Y} w={BEAKER_W} level={level} color={color} opacity={opacity} onClick={() => setAsamBasa({ focus: 'sampel' })} />
      {sample && g && <Tape cx={cavCx + 2} y={g.cav.y + 4} text={sample.short} w={Math.max(70, sample.short.length * 9 + 22)} />}
      {/* reading line on the mat under the beaker */}
      <g pointerEvents="none">
        <line x1={cavCx} x2={cavCx} y1={BAND.y - 3} y2={BAND.y + BAND.h + 3} stroke="#0f172a" strokeWidth={3} />
      </g>

      <ReadoutPill x={cavCx} ph={ph} volText={volText} showTag={colorLabels && !anim} micro={micro} />
    </g>
  );
};

/* ----------------------------------------------------------- shelf ------- */

/** A sample bottle on the shelf; label on the shelf edge with a colour chip of its pH. */
const ShelfBottle: React.FC<{ id: SampleId; cx: number; on: boolean; away: boolean }> = ({ id, cx, on, away }) => {
  const sm = SAMPLE_BY_ID[id];
  const colorLabels = useUi((s) => s.colorLabels);
  const b = itemBox('m2-sampel', id, BOTTLE);
  const u = universal(sm.ph);
  const lift = on ? 10 : 0;
  const tw = 134;
  const chip = 46;
  return (
    <g className="m2-hit" onClick={() => selectSample(id)}>
      <title>{`${sm.name} — pH ${fmt(sm.ph)} · klik untuk menuang ke gelas kimia`}</title>
      <rect x={cx - 66} y={SHELF_Y - BOTTLE - 14} width={132} height={BOTTLE + 56} fill="transparent" />
      {on && !away && <ellipse cx={cx} cy={SHELF_Y - b.h / 2 - lift} rx={b.w * 0.62} ry={b.h * 0.6} fill="#fde68a" opacity={0.55} />}
      <ellipse cx={cx} cy={SHELF_Y - 2} rx={b.w * 0.38} ry={5} fill="#0f172a" opacity={away ? 0.05 : 0.12} />
      <SampleSprite id={id} cx={cx} cy={SHELF_Y - b.h / 2 - lift} size={BOTTLE} opacity={away ? 0.15 : 1} />
      {colorLabels && (
        <text x={cx} y={SHELF_Y - b.h - 14} textAnchor="middle" fontSize={14} fontWeight={800} fill="#475569" pointerEvents="none">
          {kategori(sm.ph)}
        </text>
      )}
      {/* label on the shelf's front edge: name + pH colour chip */}
      <rect x={cx - tw / 2} y={SHELF_EDGE - 25} width={tw} height={22} rx={5} fill={on ? '#2563eb' : '#ffffff'} stroke={on ? '#1d4ed8' : '#cbd5e1'} strokeWidth={1.2} />
      <text x={cx - chip / 2 - 2} y={SHELF_EDGE - 9} textAnchor="middle" fontSize={14} fontWeight={800} fill={on ? '#ffffff' : '#0f172a'}>
        {sm.short}
      </text>
      <rect x={cx + tw / 2 - chip - 2} y={SHELF_EDGE - 23} width={chip} height={18} rx={4} fill={u.hex} />
      <text x={cx + tw / 2 - chip / 2 - 2} y={SHELF_EDGE - 9} textAnchor="middle" fontSize={14} fontWeight={900} fill="#ffffff" style={{ paintOrder: 'stroke' }} stroke="#0f172a" strokeOpacity={0.5} strokeWidth={3}>
        {fmt(sm.ph, sm.ph % 1 ? 1 : 0)}
      </text>
    </g>
  );
};

/* ------------------------------------------------------------ pH mat ----- */

const PhMat: React.FC = () => {
  const colorLabels = useUi((s) => s.colorLabels);
  const uid = useId().replace(/:/g, '');
  return (
    <g pointerEvents="none">
      <defs>
        <linearGradient id={`mat-${uid}`} x1={0} x2={1} y1={0} y2={0}>
          {UNIVERSAL_STOPS.map(([p, hex]) => (
            <stop key={p} offset={p / 14} stopColor={hex} />
          ))}
        </linearGradient>
      </defs>
      {/* laminated card lying on the worktop */}
      <rect x={MAT.x + 3} y={MAT.y + 5} width={MAT.w} height={MAT.h} rx={10} fill="#0f172a" opacity={0.1} />
      <rect x={MAT.x} y={MAT.y} width={MAT.w} height={MAT.h} rx={10} fill="#ffffff" stroke="#b6c2cf" strokeWidth={1.5} />
      <rect x={MAT.x + 4} y={MAT.y + 3} width={MAT.w - 8} height={6} rx={3} fill="#ffffff" opacity={0.9} />
      <rect x={BAND.x} y={BAND.y} width={BAND.w} height={BAND.h} rx={5} fill={`url(#mat-${uid})`} />
      {Array.from({ length: 15 }, (_, p) => (
        <g key={p}>
          <line x1={BAND.at(p)} x2={BAND.at(p)} y1={BAND.y + BAND.h} y2={BAND.y + BAND.h + 6} stroke="#475569" strokeWidth={2} />
          <text x={BAND.at(p)} y={BAND.y + BAND.h + 23} textAnchor="middle" fontSize={17} fontWeight={800} fill={p === 7 ? '#15803d' : '#334155'}>
            {p === 7 ? '7 netral' : p}
          </text>
        </g>
      ))}
      <text x={BAND.x} y={BAND.y - 8} fontSize={15} fontWeight={800} fill="#b91c1c">
        ← makin ASAM
      </text>
      <text x={BAND.x + BAND.w} y={BAND.y - 8} textAnchor="end" fontSize={15} fontWeight={800} fill="#4338ca">
        makin BASA →
      </text>
      {colorLabels &&
        [1, 4, 7, 10, 13].map((p) => (
          <text key={p} x={BAND.at(p)} y={BAND.y + BAND.h / 2 + 1} textAnchor="middle" dominantBaseline="middle" fontSize={14} fontWeight={800} fill="#ffffff" style={{ paintOrder: 'stroke' }} stroke="#0f172a" strokeWidth={3} strokeOpacity={0.55}>
            {UNIVERSAL_STOPS[p][2]}
          </text>
        ))}
    </g>
  );
};

/** Read-out pill on the cabinet strip, following the beaker. */
const ReadoutPill: React.FC<{ x: number; ph: number; volText: string; showTag: boolean; micro: boolean }> = ({ x, ph, volText, showTag, micro }) => {
  const sampleId = useAsamBasa((s) => s.sample);
  const dilution = useAsamBasa((s) => s.dilution);
  const s = sampleId ? SAMPLE_BY_ID[sampleId] : null;
  const w = 400;
  const x0 = Math.min(1580 - w, Math.max(20, x - w / 2));
  const y = 880;
  if (!s)
    return (
      <g pointerEvents="none">
        <rect x={x0} y={y} width={w} height={58} rx={14} fill="#ffffff" fillOpacity={0.95} stroke="#cbd5e1" strokeWidth={2} filter="url(#soft-shadow)" />
        <text x={x0 + w / 2} y={y + 25} textAnchor="middle" fontSize={17} fontWeight={800} fill="#0f172a">
          Pilih larutan di rak dinding ↑
        </text>
        <text x={x0 + w / 2} y={y + 46} textAnchor="middle" fontSize={15} fontWeight={600} fill="#64748b">
          larutan dituang ke gelas, lalu ditetesi indikator universal
        </text>
      </g>
    );
  const g = ghs(ph);
  const acid = ph <= 7;
  const ratioExp = Math.round((14 - 2 * ph) * 10) / 10;
  const lines: React.ReactNode[] = [];
  if (micro)
    lines.push(
      <text key="m" fontSize={15} fontWeight={700} fill="#4c1d95">
        {`H⁺ : OH⁻ = 10${sup(ratioExp === Math.round(ratioExp) ? Math.round(ratioExp) : ratioExp.toFixed(1))} : 1 · ${big(timesVsWater(ph))}× lebih banyak ${acid ? 'H⁺' : 'OH⁻'} dari air murni`}
      </text>,
    );
  const h = 50 + lines.length * 22 + (showTag ? 30 : 0);
  const tx = x0 + (g !== 'none' ? 64 : 18);
  return (
    <g pointerEvents="none">
      <rect x={x0} y={y} width={w} height={h} rx={14} fill="#ffffff" fillOpacity={0.95} stroke="#93c5fd" strokeWidth={2} filter="url(#soft-shadow)" />
      {g !== 'none' && <SheetItem set="m2-benda" id={g === 'korosif' ? 'ghs_korosif' : 'ghs_iritan'} cx={x0 + 34} cy={y + 27} size={44} />}
      <text x={tx} y={y + 34} fontSize={26} fontWeight={900} fill="#0f172a">
        pH {fmt(ph, ph % 1 === 0 && dilution === 0 ? 0 : 1)}
      </text>
      <text x={tx + 104} y={y + 32} fontSize={16} fontWeight={700} fill="#475569">
        {`${s.short} · ${volText}${dilution ? ` · ${big(10 ** dilution)}× encer` : ''}`}
      </text>
      {lines.map((l, i) => (
        <g key={i} transform={`translate(${x0 + 18} ${y + 62 + i * 22})`}>
          {l}
        </g>
      ))}
      {showTag && <ColorTag x={x0 + 18} y={y + 50 + lines.length * 22 + 14} hex={uniHex(ph)} name={universal(ph).name} ph={ph} size={14} />}
    </g>
  );
};

/* -------------------------------------------------- safety & properties ---- */

const SafetyPoster: React.FC = () => {
  const sampleId = useAsamBasa((s) => s.sample);
  const dilution = useAsamBasa((s) => s.dilution);
  const { inner: r } = POSTER;
  const s = sampleId ? SAMPLE_BY_ID[sampleId] : null;
  const g = s ? ghs(dilutedPh(s, 10 ** dilution)) : 'none';
  const lx = r.x + r.w * 0.27;
  return (
    <g onClick={() => setAsamBasa({ focus: 'sampel' })} className="m2-hit">
      <Board id="poster_k3" g={POSTER} />
      <text x={r.x + r.w / 2} y={r.y + 24} textAnchor="middle" fontSize={18} fontWeight={900} fill="#0f172a" pointerEvents="none">
        KESELAMATAN KERJA
      </text>
      {!s ? (
        <g pointerEvents="none">
          <SheetItem set="m2-benda" id="larangan_cicip" cx={lx} cy={r.y + 108} size={96} />
          <Lines lines={['Larutan di lab', 'TIDAK BOLEH', 'dicicipi atau', 'dipegang', 'langsung.']} x={r.x + r.w * 0.52} y={r.y + 62} size={17} weight={800} fill="#b91c1c" />
        </g>
      ) : (
        <g pointerEvents="none">
          {g !== 'none' ? (
            <>
              <SheetItem set="m2-benda" id={g === 'korosif' ? 'ghs_korosif' : 'ghs_iritan'} cx={lx} cy={r.y + 94} size={100} />
              <text x={lx} y={r.y + 168} textAnchor="middle" fontSize={19} fontWeight={900} fill="#b91c1c">
                {g === 'korosif' ? 'KOROSIF' : 'IRITAN'}
              </text>
            </>
          ) : (
            <>
              <rect x={lx - 34} y={r.y + 60} width={68} height={68} transform={`rotate(45 ${lx} ${r.y + 94})`} fill="#f8fafc" stroke="#cbd5e1" strokeWidth={3} strokeDasharray="8 6" />
              <Lines lines={['tanpa', 'piktogram']} x={lx} y={r.y + 90} size={14} anchor="middle" fill="#94a3b8" />
            </>
          )}
          <SheetItem set="m2-benda" id="larangan_cicip" cx={r.x + r.w * 0.6} cy={r.y + 70} size={50} />
          <Lines lines={['Jangan', 'dicicipi!']} x={r.x + r.w * 0.6 + 32} y={r.y + 64} size={16} weight={800} fill="#b91c1c" />
          {g !== 'none' ? (
            <>
              <SheetItem set="m2-benda" id="kacamata" cx={r.x + r.w * 0.6 + 4} cy={r.y + 124} size={54} />
              <SheetItem set="m2-benda" id="sarung_tangan" cx={r.x + r.w * 0.6 + 60} cy={r.y + 124} size={42} />
              <text x={r.x + r.w * 0.6 + 32} y={r.y + 160} textAnchor="middle" fontSize={15} fontWeight={800} fill="#475569">
                wajib APD
              </text>
            </>
          ) : (
            <Lines lines={['Relatif aman,', 'tetap hindari mata.']} x={r.x + r.w * 0.6 - 24} y={r.y + 126} size={15} weight={700} fill="#475569" />
          )}
          <text x={r.x + r.w / 2} y={r.y + r.h - 8} textAnchor="middle" fontSize={14} fontWeight={700} fill="#64748b">
            {s.short} · {sampleKind(s)}
          </text>
        </g>
      )}
    </g>
  );
};

const PpeCorner: React.FC = () => (
  <g pointerEvents="none">
    <BenchShadow cx={112} y={676} w={110} />
    <StandItem set="m2-benda" id="kacamata" cx={112} bottom={678} size={112} />
    <BenchShadow cx={236} y={682} w={80} />
    <StandItem set="m2-benda" id="sarung_tangan" cx={236} bottom={684} size={92} />
    <BenchShadow cx={364} y={690} w={100} />
    <StandItem set="lab-alat" id="kotak_sarung" cx={364} bottom={692} size={112} />
  </g>
);

/* ------------------------------------------------------- dilution series ---- */

const DilutionRow: React.FC = () => {
  const sampleId = useAsamBasa((s) => s.sample);
  const dilution = useAsamBasa((s) => s.dilution);
  const colorLabels = useUi((s) => s.colorLabels);
  const s = sampleId ? SAMPLE_BY_ID[sampleId] : null;
  return (
    <g pointerEvents="none">
      {Array.from({ length: MAX_DILUTION + 1 }, (_, i) => {
        const cx = DIL_X(i);
        const x = cx - DIL_W * CAV_FX;
        const vg = vesselGeom('gelas-kimia', x, DIL_Y, DIL_W);
        const done = !!s && i <= dilution;
        const p = s ? dilutedPh(s, 10 ** i) : 7;
        const lv = i === 0 ? LEVEL_STOCK : LEVEL_FULL;
        const ty = vg ? vg.cav.y + vg.cav.h * 0.18 : DIL_Y + 40;
        const tw = 64;
        return (
          <g key={i}>
            {i > 0 && vg && (
              <g opacity={done ? 1 : 0.45}>
                <path d={`M ${cx - 140 + 46} ${ty + 6} Q ${cx - 70} ${ty - 14} ${cx - 46} ${ty + 6}`} fill="none" stroke={done ? '#0284c7' : '#94a3b8'} strokeWidth={3} />
                <path d={`M ${cx - 55} ${ty} L ${cx - 45} ${ty + 7} L ${cx - 56} ${ty + 11}`} fill="none" stroke={done ? '#0284c7' : '#94a3b8'} strokeWidth={3} strokeLinejoin="round" />
              </g>
            )}
            <BenchShadow cx={cx} y={DIL_BOTTOM} w={78} />
            <Glass kind="gelas-kimia" x={x} y={DIL_Y} w={DIL_W} level={done ? lv : 0} color={uniHex(p)} opacity={0.72} />
            {/* paper tape: dilution + pH */}
            <g transform={`rotate(-2 ${cx} ${ty + 22})`}>
              <rect x={cx - tw / 2} y={ty + 2} width={tw} height={done ? 42 : 24} rx={3} fill="#fffdf5" stroke="#d6cfb8" strokeWidth={1.2} opacity={s ? 1 : 0.7} />
              <text x={cx} y={ty + 19} textAnchor="middle" fontSize={15} fontWeight={800} fill={s ? '#1e293b' : '#94a3b8'}>
                {i === 0 ? 'stok' : `${big(10 ** i)}×`}
              </text>
              {done && (
                <text x={cx} y={ty + 38} textAnchor="middle" fontSize={15} fontWeight={900} fill="#0369a1">
                  pH {fmt(p)}
                </text>
              )}
            </g>
            {done && colorLabels && <ColorTag x={cx} y={DIL_BOTTOM + 18} hex={uniHex(p)} name={universal(p).name} anchor="middle" size={12} />}
          </g>
        );
      })}
    </g>
  );
};

/* ------------------------------------------------- conductivity tester ---- */

const testerGeom = () => {
  const { cx, bottom, size } = TESTER;
  const k = size / 230;
  const sw = 392 * (size / 420);
  const sx = cx - sw / 2;
  const sy = bottom - size;
  return { k, cx, cy: bottom - size / 2, elec: { x: sx + sw * 0.38, bottom: sy + size * 0.94 }, bulb: { x: sx + sw * 0.378, y: sy + size * 0.17 } };
};

const lampGlow = (id: SampleId | null, dilution: number) => (id ? Math.max(0.03, LAMP[SAMPLE_BY_ID[id].conductivity] * (1 - dilution * 0.18)) : 0);

const Tester: React.FC = () => {
  const sampleId = useAsamBasa((s) => s.sample);
  const dilution = useAsamBasa((s) => s.dilution);
  const s = sampleId ? SAMPLE_BY_ID[sampleId] : null;
  // dilution lowers the ion concentration → dimmer lamp
  const glow = lampGlow(sampleId, dilution);
  const t = testerGeom();
  return (
    <g onClick={() => setAsamBasa({ focus: 'lampu' })} className="m2-hit">
      <BenchShadow cx={TESTER.cx} y={TESTER.bottom} w={190} />
      <Glass kind="gelas-kimia" x={t.elec.x - 62 * t.k} y={t.elec.bottom - 120 * t.k} w={124 * t.k} level={s ? 0.72 : 0} color={s ? s.look.hex : '#e0f2fe'} opacity={s ? s.look.opacity + 0.2 : 0.3} />
      {glow > 0.05 && <circle cx={t.bulb.x} cy={t.bulb.y} r={(30 + 40 * glow) * t.k} fill="#fde047" opacity={0.25 + 0.5 * glow} filter="url(#m2-glow)" />}
      <SheetItem set="m2-sampel" id="lampu_uji" cx={t.cx} cy={t.cy} size={TESTER.size} />
      {glow > 0.05 && <circle cx={t.bulb.x} cy={t.bulb.y} r={20 * t.k} fill="#fef08a" opacity={0.35 + 0.6 * glow} />}
    </g>
  );
};

const LampBoard: React.FC = () => {
  const sampleId = useAsamBasa((s) => s.sample);
  const dilution = useAsamBasa((s) => s.dilution);
  const s = sampleId ? SAMPLE_BY_ID[sampleId] : null;
  const glow = lampGlow(sampleId, dilution);
  const ph = s ? dilutedPh(s, 10 ** dilution) : 7;
  const { inner: r } = LAMPB;
  const x = r.x + 16;
  const state = glow > 0.7 ? 'menyala terang' : glow > 0.4 ? 'menyala sedang' : glow > 0.12 ? 'menyala redup' : 'tidak menyala';
  return (
    <g onClick={() => setAsamBasa({ focus: 'lampu' })} className="m2-hit">
      <Board id="papan_tulis" g={LAMPB} />
      <g pointerEvents="none">
        <text x={x} y={r.y + 28} fontSize={19} fontWeight={800} fill="#854d0e">
          Uji Daya Hantar Listrik
        </text>
        <line x1={x} x2={r.x + r.w - 14} y1={r.y + 38} y2={r.y + 38} stroke="#fcd34d" strokeWidth={2} />
        {s ? (
          <>
            <text x={x} y={r.y + 64} fontSize={17} fontWeight={900} fill="#0f172a">
              Lampu: {state}
            </text>
            <text x={x} y={r.y + 88} fontSize={16} fontWeight={700} fill="#334155">
              → {properties(s, ph).hantar}
            </text>
            <Lines lines={['Asam & basa terurai menjadi', 'ion (H⁺ atau OH⁻) yang', 'menghantarkan listrik.']} x={x} y={r.y + 120} size={15} weight={600} fill="#475569" />
          </>
        ) : (
          <Lines lines={['Elektroda dicelupkan ke', 'larutan. Makin banyak ion,', 'makin terang lampunya.']} x={x} y={r.y + 66} size={16} weight={700} fill="#475569" />
        )}
        <text x={x} y={r.y + r.h - 8} fontSize={14} fontWeight={700} fill="#7c3aed">
          Lensa Molekul → lihat ion
        </text>
      </g>
    </g>
  );
};

/* ------------------------------------------------------------ ion board ---- */

const IonBoard: React.FC<{ ph: number }> = ({ ph }) => {
  const { inner: r } = LAMPB;
  const c = ionCounts(ph, 160);
  const acid = ph <= 7;
  const q = Math.min(13, Math.max(1, Math.round(ph)));
  const rows = [q - 1, q, q + 1];
  const tint = useMemo(() => mixHex('#f8fafc', universal(ph).hex, 0.18), [ph]);
  const x = r.x + 14;
  const lens = { cx: r.x + 76, cy: r.y + 98, r: 54 };
  const lx = r.x + 168;
  const lw = r.x + r.w - 10 - lx;
  return (
    <g onClick={() => setAsamBasa({ focus: 'ion' })} className="m2-hit">
      <Board id="papan_tulis" g={LAMPB} />
      <text x={x} y={r.y + 26} fontSize={19} fontWeight={800} fill="#5b21b6" pointerEvents="none">
        Lensa Ion H⁺ vs OH⁻
      </text>
      <IonLens cx={lens.cx} cy={lens.cy} r={lens.r} h={c.h} oh={c.oh} tint={tint} />
      <IonKey x={x + 8} y={r.y + r.h - 32} kind="h" text={`H⁺ ${c.h}${c.traceH ? ' (≈0)' : ''}`} />
      <IonKey x={x + 8} y={r.y + r.h - 10} kind="oh" text={`OH⁻ ${c.oh}${c.traceOh ? ' (≈0)' : ''}`} />
      {/* ×10 ladder */}
      <g pointerEvents="none">
        <text x={lx} y={r.y + 52} fontSize={15} fontWeight={800} fill="#7c3aed">
          Tangga ×10 ({acid ? 'H⁺' : 'OH⁻'})
        </text>
        {rows.map((k, i) => {
          const n = acid ? 10 ** (2 - i) : 10 ** i;
          const ry = r.y + 60 + i * 52;
          const on = Math.round(ph) === k;
          return (
            <g key={k}>
              <rect x={lx} y={ry} width={lw} height={48} rx={9} fill={on ? '#f5f3ff' : '#ffffff'} stroke={on ? '#7c3aed' : '#e2e8f0'} strokeWidth={on ? 2.5 : 1.5} />
              <text x={lx + 8} y={ry + 20} fontSize={15} fontWeight={900} fill="#0f172a">
                pH {k}
              </text>
              <text x={lx + 8} y={ry + 40} fontSize={14} fontWeight={700} fill="#64748b">
                {acid ? sci(hFromPh(k)) : sci(ohFromPh(k))}
              </text>
              {Array.from({ length: n }, (_, d) => (
                <circle key={d} cx={lx + 76 + (d % 10) * 6.4} cy={ry + 6 + Math.floor(d / 10) * 3.9 + (n < 100 ? 18 : 0)} r={n === 100 ? 1.8 : 2.6} fill={acid ? '#ef4444' : '#2563eb'} />
              ))}
              <text x={lx + lw - 6} y={ry + 30} textAnchor="end" fontSize={14} fontWeight={900} fill="#475569">
                {n}
              </text>
            </g>
          );
        })}
        {[0, 1].map((i) => (
          <g key={i}>
            <rect x={lx + lw / 2 - 26} y={r.y + 60 + i * 52 + 41} width={52} height={18} rx={9} fill="#ffffff" stroke="#7c3aed" strokeWidth={1.5} />
            <text x={lx + lw / 2} y={r.y + 60 + i * 52 + 55} textAnchor="middle" fontSize={14} fontWeight={900} fill="#7c3aed">
              {acid ? '÷10 ↓' : '×10 ↓'}
            </text>
          </g>
        ))}
      </g>
    </g>
  );
};
