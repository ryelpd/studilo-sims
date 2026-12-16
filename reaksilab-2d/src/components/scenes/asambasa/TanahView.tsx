import React, { useMemo, useRef, useState } from 'react';
import { SheetItem, getManifest } from '../../canvas/art';
import { useFrame } from '../../canvas/Stage';
import { vesselGeom } from '../../kit/Vessel';
import { BENCH, BenchShadow, LabBackdrop, StandItem, Tape } from '../../kit/LabBench';
import { useUi } from '../../../store/uiStore';
import { recordSoil, setAsamBasa, useAsamBasa } from '../../../store/asambasaStore';
import { LEVEL_TEXT, SOILS, SOIL_BY_ID, ecologyStatus, fish, fmt, impacts, ionCounts, kategori, level, litmusVerdict, meterReading, microbes, nutrients, universalReading, worms, type SoilId, type SoilSample } from '../../../science/asambasa';
import { litmus, universal } from '../../../science/ph';
import { Board, Glass, ColorTag, DipTool, Lines, boardGeom, itemBox, wrap, type DipTarget } from './common';

/* ============================================================================
 * Sub-lab 2C — pH Tanah, Organisme & Lingkungan (lab-bench layout).
 *  A wall-mounted screen shows the generated field vignette (m2-tanah base /
 *  plate "masam", m2-sungai) with generated organisms (m2-organisme) whose
 *  number and condition follow the pH model. Sample jars stand on the bench;
 *  the extract beaker is tested with lakmus (drying rack), universal strip
 *  (clip stand) and the pH meter (rinse beaker) as in 2B. The impact gauges
 *  are drawn on the whiteboard and unlock after a measurement.
 * ========================================================================== */

const TV = boardGeom('tv', 24, 296, 262);
const IMG = TV.inner;
/** organism / lens scale relative to the old 960-wide vignette */
const K = IMG.w / 960;
const IMPACT = boardGeom('papan_tulis', 800, 304, 272, 772);

const CAV_FX = (149 + 570 / 2) / 900;
const BEAKER = { cx: 425, bottom: 795, w: 200 };
const BEAKER_Y = BEAKER.bottom - ((BEAKER.w * 1200) / 900) * 0.834;
const LEVEL = 0.6;

const RACK = { cx: 160, bottom: 722, w: 280 };
const RACK_H = (RACK.w * 418) / 640;
const RBAR_Y = RACK.bottom - RACK_H + RACK_H * 0.12;
const RSTRIP_H = 100;
const RSTRIP_X = [112, 208];

const USTRIP = { x: 588, h: 150 };
const STAND_SIZE = 190;
const STAND_W = (STAND_SIZE * 341) / 532;
const STAND_BOTTOM = 752;
const USTRIP_Y = STAND_BOTTOM - STAND_SIZE * 0.92 + 4 + USTRIP.h / 2;

const RINSE = { cx: 728, bottom: 700, w: 120 };
const METER_H = 176;

const JAR_X = [935, 1095, 1255];
const JAR_BOTTOM = 812;
const JAR_SIZE = 168;
const JAR_ART: Record<SoilId, string> = { tanah_masam: 'toples_masam', tanah_netral: 'toples_subur', sungai_basa: 'botol_sungai' };

const vignette = (s: SoilSample) => (s.kind === 'sungai' ? { set: 'm2-sungai', file: 'base.webp' } : { set: 'm2-tanah', file: s.id === 'tanah_masam' ? 'masam.webp' : 'base.webp' });
const href = (s: SoilSample) => {
  const v = vignette(s);
  return getManifest(v.set) ? `${import.meta.env.BASE_URL}assets/layers/${v.set}/${v.file}` : '';
};
/** canvas px (1400 × 788) of the vignette → world (screen of the TV) */
const px = (x: number, y: number) => ({ x: IMG.x + (x / 1400) * IMG.w, y: IMG.y + (y / 788) * IMG.h });

export const TanahView: React.FC = () => {
  const soilId = useAsamBasa((s) => s.soil);
  const tests = useAsamBasa((s) => s.soilTests[s.soil]) ?? {};
  const micro = useUi((s) => s.micro);
  const colorLabels = useUi((s) => s.colorLabels);
  const soil = SOIL_BY_ID[soilId];
  const measured = tests.meter !== undefined || tests.universal !== undefined || tests.lakmus !== undefined;
  const bx = BEAKER.cx - BEAKER.w * CAV_FX;
  const g = vesselGeom('gelas-kimia', bx, BEAKER_Y, BEAKER.w)!;
  const target: DipTarget = { x: BEAKER.cx, x0: g.cav.x, x1: g.cav.x + g.cav.w, top: g.cav.y - 8, surface: g.surface(LEVEL), bottom: g.cav.y + g.cav.h };
  const [litmusDone, setLitmusDone] = useState<{ soil: SoilId; m: boolean; b: boolean }>({ soil: soilId, m: false, b: false });
  const lit = litmusDone.soil === soilId ? litmusDone : { soil: soilId, m: false, b: false };
  const dipLitmus = (k: 'm' | 'b') => {
    const next = { ...lit, [k]: true };
    setLitmusDone(next);
    if (next.m && next.b) recordSoil('lakmus', litmusVerdict(soil.ph).split(' — ')[0]);
  };
  const u = universal(soil.ph);

  /* rinse beaker for the meter */
  const rh = (RINSE.w * 1200) / 900;
  const ry = RINSE.bottom - rh * 0.834;
  const rx = RINSE.cx - RINSE.w * CAV_FX;
  const rg = vesselGeom('gelas-kimia', rx, ry, RINSE.w)!;
  const meterHome = { x: RINSE.cx, y: rg.cav.y + rg.cav.h - 12 - METER_H / 2 };
  const plankY = RACK.bottom - RACK_H * 0.11;

  return (
    <g>
      <LabBackdrop />
      <ShelfDecor />

      {/* wall screen: live field view */}
      <g onClick={() => setAsamBasa({ focus: 'dampak' })} className="m2-hit">
        <Board id="tv" g={TV} />
        <defs>
          <clipPath id="m2c-vig">
            <rect x={IMG.x} y={IMG.y} width={IMG.w} height={IMG.h} rx={4} />
          </clipPath>
        </defs>
        <g clipPath="url(#m2c-vig)">
          <image href={href(soil)} x={IMG.x} y={IMG.y} width={IMG.w} height={IMG.h} preserveAspectRatio="none" />
          {soil.kind === 'tanah' ? <SoilLife soil={soil} /> : <RiverLife soil={soil} />}
          {micro && <MicroLens soil={soil} />}
        </g>
        <g pointerEvents="none">
          <rect x={IMG.x + 12} y={IMG.y + 12} width={Math.min(520, soil.name.length * 11.5 + 44)} height={36} rx={10} fill="#ffffff" fillOpacity={0.92} />
          <text x={IMG.x + 26} y={IMG.y + 31} dominantBaseline="middle" fontSize={19} fontWeight={900} fill="#0f172a">
            {soil.name}
          </text>
          {(() => {
            const lines = wrap(`Penyebab: ${soil.cause}`, Math.floor((IMG.w - 36) / 7.6));
            const h = 12 + lines.length * 19;
            return (
              <g>
                <rect x={IMG.x + 10} y={IMG.y + IMG.h - h - 10} width={IMG.w - 20} height={h} rx={8} fill="#0f172a" fillOpacity={0.72} />
                {lines.map((l, i) => (
                  <text key={i} x={IMG.x + 22} y={IMG.y + IMG.h - h - 10 + 20 + i * 19} fontSize={15} fontWeight={700} fill="#ffffff">
                    {l}
                  </text>
                ))}
              </g>
            );
          })()}
        </g>
      </g>

      <ImpactBoard soil={soil} measured={measured} />

      {/* ---------- worktop, back row ---------- */}
      {/* lakmus drying rack */}
      <BenchShadow cx={RACK.cx} y={RACK.bottom} w={RACK.w * 0.9} />
      <StandItem set="lab-alat" id="rak_strip" cx={RACK.cx} bottom={RACK.bottom} size={RACK.w} />
      {(['m', 'b'] as const).map((k, i) => {
        const done = (k === 'm' ? lit.m : lit.b) || !!tests.lakmus;
        const sw = litmus(k === 'm' ? 'merah' : 'biru', soil.ph);
        return (
          <text key={k} x={RSTRIP_X[i]} y={plankY} textAnchor="middle" fontSize={14} fontWeight={800} fill="#5b3a1a" pointerEvents="none">
            {done ? `→ ${sw.name.replace(' (tetap)', '')}` : k === 'm' ? 'L. merah' : 'L. biru'}
          </text>
        );
      })}
      <DipTool key={`lm-${soilId}`} kind="lakmus_merah" home={{ x: RSTRIP_X[0], y: RBAR_Y + 6 + RSTRIP_H / 2 }} h={RSTRIP_H} target={target} dipped={lit.m || !!tests.lakmus} wetColor={litmus('merah', soil.ph).hex} liquid={soil.look.hex} onDipped={() => dipLitmus('m')} />
      <DipTool key={`lb-${soilId}`} kind="lakmus_biru" home={{ x: RSTRIP_X[1], y: RBAR_Y + 6 + RSTRIP_H / 2 }} h={RSTRIP_H} target={target} dipped={lit.b || !!tests.lakmus} wetColor={litmus('biru', soil.ph).hex} liquid={soil.look.hex} onDipped={() => dipLitmus('b')} />
      {RSTRIP_X.map((x) => (
        <StandItem key={x} set="lab-alat" id="klip" cx={x} bottom={RBAR_Y + 22} size={36} />
      ))}

      {/* pH meter resting in a rinse beaker */}
      <BenchShadow cx={RINSE.cx} y={RINSE.bottom} w={92} />
      <Glass kind="gelas-kimia" x={rx} y={ry} w={RINSE.w} level={0.42} color="#dbeafe" opacity={0.45} />
      <DipTool key={`m-${soilId}`} kind="meter" home={meterHome} h={METER_H} target={target} dipped={tests.meter !== undefined} reading={fmt(meterReading(soil.ph))} liquid={soil.look.hex} onDipped={() => recordSoil('meter', meterReading(soil.ph))} />
      <g pointerEvents="none" opacity={0.55}>
        <Glass kind="gelas-kimia" x={rx} y={ry} w={RINSE.w} level={0.42} color="#bfdbfe" opacity={0.35} />
      </g>
      <Tape cx={RINSE.cx} y={rg.cav.y + rg.cav.h * 0.56} text="air suling" w={84} />

      {/* back-right corner */}
      <BenchShadow cx={1470} y={690} w={110} />
      <StandItem set="lab-alat" id="tisu" cx={1470} bottom={692} size={112} />

      {/* ---------- front row ---------- */}
      {/* universal strip on a clip stand */}
      <BenchShadow cx={USTRIP.x + STAND_W * 0.28} y={STAND_BOTTOM} w={70} />
      <StandItem set="lab-alat" id="penjepit" cx={USTRIP.x + STAND_W * 0.28} bottom={STAND_BOTTOM} size={STAND_SIZE} flip />
      <DipTool key={`u-${soilId}`} kind="universal" home={{ x: USTRIP.x, y: USTRIP_Y }} h={USTRIP.h} target={target} dipped={tests.universal !== undefined} wetColor={u.hex} liquid={soil.look.hex} onDipped={() => recordSoil('universal', universalReading(soil.ph))} />
      <text x={USTRIP.x + 14} y={STAND_BOTTOM + 22} textAnchor="middle" fontSize={14} fontWeight={800} fill="#334155" pointerEvents="none">
        universal
      </text>

      {/* the extract beaker */}
      <BenchShadow cx={BEAKER.cx} y={BEAKER.bottom} w={150} />
      <Glass
        kind="gelas-kimia"
        x={bx}
        y={BEAKER_Y}
        w={BEAKER.w}
        level={LEVEL}
        color={soil.look.hex}
        opacity={soil.look.opacity}
        cloudy={0.25}
        precipitate={{ amount: soil.kind === 'tanah' ? 1 : 0.35, color: soil.look.sediment }}
        onClick={() => setAsamBasa({ focus: 'dampak' })}
      />
      <Tape cx={BEAKER.cx + 4} y={g.cav.y + 16} text={soil.kind === 'tanah' ? 'ekstrak tanah' : 'air sungai'} w={122} />

      {/* sample jars */}
      {SOILS.map((s, i) => (
        <Jar key={s.id} soil={s} cx={JAR_X[i]} on={s.id === soilId} />
      ))}

      <ResultPills soil={soil} lit={lit} measured={measured} colorLabels={colorLabels} />
    </g>
  );
};

/* --------------------------------------------------------- props ---------- */

const ShelfDecor: React.FC = () => {
  const items: Array<{ set: string; id: string; cx: number; size: number; label: string }> = [
    { set: 'm2-sampel', id: 'aquades', cx: 880, size: 104, label: 'air suling' },
    { set: 'm2-sampel', id: 'tetes_universal', cx: 1010, size: 92, label: 'ind. universal' },
    { set: 'lab-alat', id: 'kotak_sarung', cx: 1470, size: 104, label: 'sarung tangan' },
  ];
  return (
    <g pointerEvents="none">
      {items.map((it) => {
        const b = itemBox(it.set, it.id, it.size);
        return (
          <g key={it.id}>
            <ellipse cx={it.cx} cy={BENCH.shelf - 2} rx={b.w * 0.38} ry={5} fill="#0f172a" opacity={0.12} />
            <SheetItem set={it.set} id={it.id} cx={it.cx} cy={BENCH.shelf - b.h / 2} size={it.size} />
            <rect x={it.cx - 60} y={BENCH.shelfEdge - 25} width={120} height={22} rx={5} fill="#ffffff" stroke="#cbd5e1" strokeWidth={1.2} />
            <text x={it.cx} y={BENCH.shelfEdge - 9} textAnchor="middle" fontSize={14} fontWeight={800} fill="#0f172a">
              {it.label}
            </text>
          </g>
        );
      })}
    </g>
  );
};

/** An environmental sample jar on the bench: click to analyse it. */
const Jar: React.FC<{ soil: SoilSample; cx: number; on: boolean }> = ({ soil, cx, on }) => {
  const tests = useAsamBasa((s) => s.soilTests[soil.id]);
  const n = tests ? [tests.meter, tests.universal, tests.lakmus].filter((v) => v !== undefined).length : 0;
  const id = JAR_ART[soil.id];
  const b = itemBox('m2-meja', id, JAR_SIZE);
  const lift = on ? 8 : 0;
  const top = JAR_BOTTOM - b.h - lift;
  const words = soil.short.split(' ');
  return (
    <g className="m2-hit" onClick={() => setAsamBasa({ soil: soil.id, focus: 'dampak' })}>
      <title>{`${soil.name} — klik untuk diuji`}</title>
      <rect x={cx - b.w / 2 - 10} y={top - 10} width={b.w + 20} height={b.h + 20} fill="transparent" />
      {on && <ellipse cx={cx} cy={top + b.h / 2} rx={b.w * 0.66} ry={b.h * 0.58} fill="#fde68a" opacity={0.5} />}
      <BenchShadow cx={cx} y={JAR_BOTTOM} w={b.w * 0.9} />
      <SheetItem set="m2-meja" id={id} cx={cx} cy={top + b.h / 2} size={JAR_SIZE} />
      {/* text on the jar's paper label */}
      <Lines lines={[words[0], words.slice(1).join(' ')]} x={cx} y={top + b.h * 0.615} size={15} weight={800} anchor="middle" fill="#1e293b" lh={1.1} />
      {/* selection tag on the bench in front */}
      <rect x={cx - 52} y={JAR_BOTTOM + 8} width={104} height={24} rx={12} fill={on ? '#2563eb' : '#ffffff'} stroke={on ? '#1d4ed8' : '#cbd5e1'} strokeWidth={1.2} pointerEvents="none" />
      <text x={cx} y={JAR_BOTTOM + 25} textAnchor="middle" fontSize={14} fontWeight={800} fill={on ? '#ffffff' : '#334155'} pointerEvents="none">
        {on ? 'sedang diuji' : n ? `${n}/3 uji` : 'klik untuk uji'}
      </text>
    </g>
  );
};

/* ------------------------------------------------------- read-outs -------- */

const ResultPills: React.FC<{ soil: SoilSample; lit: { m: boolean; b: boolean }; measured: boolean; colorLabels: boolean }> = ({ soil, lit, measured, colorLabels }) => {
  const tests = useAsamBasa((s) => s.soilTests[s.soil]) ?? {};
  const u = universal(soil.ph);
  const y = 880;
  const L = { x: 24, w: 760 };
  const R = { x: 800, w: 776 };
  const status = measured ? wrap(ecologyStatus(soil), 64) : ['Ukur pH ekstrak dulu untuk melihat dampaknya bagi organisme.'];
  const uni = tests.universal !== undefined ? `${u.name} → pH ≈ ${soil.ph % 1 === 0.5 ? `${Math.floor(soil.ph)}–${Math.ceil(soil.ph)}` : tests.universal}` : '— belum dicelup';
  return (
    <g pointerEvents="none">
      <rect x={L.x} y={y} width={L.w} height={88} rx={14} fill="#ffffff" fillOpacity={0.95} stroke="#5eead4" strokeWidth={2} filter="url(#soft-shadow)" />
      <text x={L.x + 18} y={y + 26} fontSize={17} fontWeight={800} fill="#0f172a">
        Hasil Uji Ekstrak · {soil.short}
      </text>
      <text x={L.x + L.w - 16} y={y + 26} textAnchor="end" fontSize={14} fontWeight={600} fill="#64748b">
        {soil.kind === 'tanah' ? '1 bagian tanah + 2,5 bagian air murni, diaduk' : 'air sungai dari dekat saluran limbah'}
      </text>
      <text x={L.x + 18} y={y + 52} fontSize={16} fontWeight={700} fill="#475569">
        pH meter:{' '}
        <tspan fontWeight={900} fill="#0f172a">
          {tests.meter !== undefined ? `pH ${fmt(tests.meter)} · ${kategori(soil.ph)}` : '— belum diukur'}
        </tspan>
      </text>
      <text x={L.x + 18} y={y + 76} fontSize={16} fontWeight={700} fill="#475569">
        Lakmus:{' '}
        <tspan fontWeight={900} fill="#0f172a">
          {tests.lakmus ?? (lit.m || lit.b ? 'celupkan juga kertas satunya' : '— belum dicelup')}
        </tspan>
      </text>
      {tests.universal !== undefined && <rect x={L.x + 372} y={y + 38} width={18} height={18} rx={4} fill={u.hex} />}
      <text x={L.x + (tests.universal !== undefined ? 398 : 372)} y={y + 52} fontSize={16} fontWeight={700} fill="#475569">
        Universal:{' '}
        <tspan fontWeight={900} fill="#0f172a">
          {uni}
        </tspan>
      </text>
      {colorLabels && tests.universal !== undefined && <ColorTag x={L.x + 372} y={y + 71} hex={u.hex} name={u.name} ph={soil.ph} size={14} />}

      <rect x={R.x} y={y} width={R.w} height={88} rx={14} fill="#ffffff" fillOpacity={0.95} stroke={measured ? '#86efac' : '#cbd5e1'} strokeWidth={2} filter="url(#soft-shadow)" />
      <text x={R.x + 18} y={y + 26} fontSize={17} fontWeight={800} fill="#0f172a">
        Status ekosistem
      </text>
      <Lines lines={status.slice(0, 2)} x={R.x + 18} y={y + 52} size={16} weight={700} fill={measured ? '#166534' : '#64748b'} lh={1.4} />
    </g>
  );
};

/* ------------------------------------------------------- organisms -------- */

const rnd = (k: number) => {
  const v = Math.sin(k * 91.17 + 12.3) * 43758.5453;
  return v - Math.floor(v);
};

/** Earthworms crawling in the topsoil (count & vigour from the pH model). */
const SoilLife: React.FC<{ soil: SoilSample }> = ({ soil }) => {
  const [t, setT] = useState(0);
  useFrame((dt) => setT((v) => v + dt));
  const w = worms(soil.ph);
  const healthy = Math.round(6 * w);
  const sick = w < 0.6 ? 3 - Math.min(2, healthy) : 0;
  const list = useMemo(
    () =>
      Array.from({ length: healthy + sick }, (_, i) => ({
        healthy: i < healthy,
        x: 140 + rnd(i + 3) * 1100,
        y: 470 + rnd(i + 11) * 230,
        dir: rnd(i + 7) > 0.5 ? 1 : -1,
        sp: 10 + rnd(i) * 14,
      })),
    [healthy, sick],
  );
  return (
    <g pointerEvents="none">
      {list.map((wm, i) => {
        const travel = wm.healthy ? ((t * wm.sp) % 160) - 80 : 0;
        const p = px(wm.x + travel * wm.dir, wm.y);
        const wig = wm.healthy ? Math.sin(t * 4 + i) * 4 : 0;
        return (
          <g key={i} transform={`translate(${p.x} ${p.y}) scale(${wm.dir} 1) rotate(${wig})`}>
            <SheetItem set="m2-organisme" id={wm.healthy ? 'cacing_sehat' : 'cacing_lemas'} cx={0} cy={0} size={(wm.healthy ? 70 : 62) * K} />
          </g>
        );
      })}
    </g>
  );
};

/** Fish in the river: healthy ones swim, the rest float belly-up at the surface. */
const RiverLife: React.FC<{ soil: SoilSample }> = ({ soil }) => {
  const [t, setT] = useState(0);
  useFrame((dt) => setT((v) => v + dt));
  const f = fish(soil.ph);
  const total = 5;
  const alive = Math.round(total * f);
  return (
    <g pointerEvents="none">
      {Array.from({ length: total }, (_, i) => {
        if (i < alive) {
          const x = 420 + ((t * (30 + i * 6) + i * 180) % 700);
          const p = px(x, 520 + i * 26);
          return <SheetItem key={i} set="m2-organisme" id="ikan_sehat" cx={p.x} cy={p.y} size={70 * K} />;
        }
        const p = px(400 + i * 150, 455 + Math.sin(t * 1.5 + i) * 3);
        return (
          <g key={i} transform={`translate(${p.x} ${p.y}) scale(1 -1) rotate(${(i % 2 ? 8 : -6) + Math.sin(t + i) * 3})`}>
            <SheetItem set="m2-organisme" id="ikan_mati" cx={0} cy={0} size={64 * K} />
          </g>
        );
      })}
    </g>
  );
};

/** Lensa: microbes + a pinch of H⁺ / OH⁻ in the soil water. */
const MicroLens: React.FC<{ soil: SoilSample }> = ({ soil }) => {
  const m = microbes(soil.ph);
  const c = ionCounts(soil.ph, 36);
  const p = soil.kind === 'tanah' ? px(1130, 500) : px(980, 520);
  const r = 104 * K;
  const phase = useRef(Math.random() * 10);
  const [t, setT] = useState(0);
  useFrame((dt) => setT((v) => v + dt));
  const alive = m >= 0.3;
  return (
    <g pointerEvents="none">
      <circle cx={p.x} cy={p.y} r={r + 10} fill="#334155" />
      <circle cx={p.x} cy={p.y} r={r + 4} fill="#94a3b8" />
      <clipPath id="m2c-lens">
        <circle cx={p.x} cy={p.y} r={r} />
      </clipPath>
      <g clipPath="url(#m2c-lens)">
        <circle cx={p.x} cy={p.y} r={r} fill={soil.kind === 'tanah' ? '#f3e8d8' : '#e3f0ee'} />
        {Array.from({ length: c.h + c.oh }, (_, i) => {
          const a = rnd(i + 40) * Math.PI * 2 + t * 0.4 * (i % 2 ? 1 : -1);
          const d = 20 + rnd(i + 70) * (r - 30);
          return <circle key={i} cx={p.x + Math.cos(a) * d} cy={p.y + Math.sin(a) * d} r={4.5} fill={i < c.h ? '#ef4444' : '#2563eb'} stroke="#fff" strokeWidth={1} />;
        })}
        <SheetItem set="m2-organisme" id={alive ? 'bakteri' : 'bakteri_mati'} cx={p.x + Math.sin(t + phase.current) * 4} cy={p.y + 6} size={(alive ? 70 + 50 * m : 92) * K} />
      </g>
      <rect x={p.x - 92} y={p.y + r + 14} width={184} height={28} rx={14} fill="#0f172a" fillOpacity={0.8} />
      <text x={p.x} y={p.y + r + 29} textAnchor="middle" dominantBaseline="middle" fontSize={14} fontWeight={800} fill="#ffffff">
        mikroba {alive ? 'aktif' : 'tidak aktif'} · H⁺ {c.h} : OH⁻ {c.oh}
      </text>
    </g>
  );
};

/* ---------------------------------------------------------- impacts ------- */

/** Impact gauges drawn on the wall whiteboard; unlock after a measurement. */
const ImpactBoard: React.FC<{ soil: SoilSample; measured: boolean }> = ({ soil, measured }) => {
  const list = impacts(soil);
  const r = IMPACT.inner;
  const gw = r.w / list.length;
  const nut = nutrients(soil.ph);
  return (
    <g onClick={() => setAsamBasa({ focus: 'dampak' })} className="m2-hit">
      <Board id="papan_tulis" g={IMPACT} />
      <g pointerEvents="none">
        <text x={r.x + 16} y={r.y + 28} fontSize={19} fontWeight={800} fill="#166534">
          Dampak bagi Organisme & Lingkungan
        </text>
        <text x={r.x + r.w - 14} y={r.y + 28} textAnchor="end" fontSize={15} fontWeight={700} fill="#64748b">
          {measured ? `pH ${fmt(soil.ph)} · ${kategori(soil.ph)}` : 'ukur pH ekstrak dulu'}
        </text>
        <line x1={r.x + 16} x2={r.x + r.w - 14} y1={r.y + 38} y2={r.y + 38} stroke="#86efac" strokeWidth={2} />
        {list.map((it, i) => {
          const cx = r.x + gw * i + gw / 2 - (it.id === 'hara' ? 18 : 0);
          const cy = r.y + 112;
          const lv = level(it.value);
          return (
            <g key={it.id}>
              <Gauge cx={cx} cy={cy} r={54} value={measured ? it.value : null} />
              <Lines lines={wrap(it.label, 20)} x={cx} y={cy + 26} size={15} weight={800} anchor="middle" fill="#0f172a" lh={1.15} />
              {measured ? (
                <g>
                  <rect x={cx - 74} y={cy + 56} width={148} height={28} rx={14} fill={LEVEL_TEXT[lv].color} fillOpacity={0.12} stroke={LEVEL_TEXT[lv].color} strokeWidth={2} />
                  <text x={cx} y={cy + 71} textAnchor="middle" dominantBaseline="middle" fontSize={15} fontWeight={900} fill={LEVEL_TEXT[lv].color}>
                    {LEVEL_TEXT[lv].label} · {Math.round(it.value * 100)}%
                  </text>
                </g>
              ) : (
                <text x={cx} y={cy + 76} textAnchor="middle" fontSize={16} fontWeight={700} fill="#94a3b8">
                  ?
                </text>
              )}
              {it.id === 'hara' && measured && (
                <g>
                  {(['n', 'p', 'k'] as const).map((k, j) => {
                    const bx = cx + 68 + j * 17;
                    const bh = 54;
                    return (
                      <g key={k}>
                        <rect x={bx} y={cy - 8 - bh} width={11} height={bh} rx={3} fill="#e2e8f0" />
                        <rect x={bx} y={cy - 8 - bh * nut[k]} width={11} height={bh * nut[k]} rx={3} fill={LEVEL_TEXT[level(nut[k])].color} />
                        <text x={bx + 5.5} y={cy + 8} textAnchor="middle" fontSize={14} fontWeight={800} fill="#475569">
                          {k.toUpperCase()}
                        </text>
                      </g>
                    );
                  })}
                </g>
              )}
            </g>
          );
        })}
      </g>
    </g>
  );
};

/** Semicircular gauge 0–1 with red / amber / green zones and a needle. */
const Gauge: React.FC<{ cx: number; cy: number; r: number; value: number | null }> = ({ cx, cy, r, value }) => {
  const arc = (a0: number, a1: number) => {
    const p = (a: number) => [cx + Math.cos(Math.PI * (1 - a)) * r, cy - Math.sin(Math.PI * (1 - a)) * r];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M ${x0} ${y0} A ${r} ${r} 0 0 1 ${x1} ${y1}`;
  };
  const v = value ?? 0;
  const ang = Math.PI * (1 - v);
  return (
    <g>
      <path d={arc(0, 0.3)} stroke="#fca5a5" strokeWidth={14} fill="none" />
      <path d={arc(0.3, 0.6)} stroke="#fcd34d" strokeWidth={14} fill="none" />
      <path d={arc(0.6, 1)} stroke="#86efac" strokeWidth={14} fill="none" />
      {value !== null && (
        <g>
          <line x1={cx} y1={cy} x2={cx + Math.cos(ang) * (r - 14)} y2={cy - Math.sin(ang) * (r - 14)} stroke="#0f172a" strokeWidth={5} strokeLinecap="round" />
          <circle cx={cx} cy={cy} r={8} fill="#0f172a" />
        </g>
      )}
      {value === null && <circle cx={cx} cy={cy} r={8} fill="#cbd5e1" />}
    </g>
  );
};
