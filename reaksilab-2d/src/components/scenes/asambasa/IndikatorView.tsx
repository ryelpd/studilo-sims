import React, { useRef, useState } from 'react';
import { SheetItem } from '../../canvas/art';
import { useFrame, useWorldDrag } from '../../canvas/Stage';
import { vesselGeom } from '../../kit/Vessel';
import { useUi } from '../../../store/uiStore';
import { grindExtract, recordTest, recordUniversalMatch, setAsamBasa, useAsamBasa, type IndicatorTool } from '../../../store/asambasaStore';
import { NATURAL, SAMPLES, SAMPLE_BY_ID, fmt, indicators, kategori, litmusVerdict, meterReading, type NaturalId, type SampleId } from '../../../science/asambasa';
import { UNIVERSAL_STOPS, mixHex, universal } from '../../../science/ph';
import { BENCH, LabBackdrop, StandItem, Tape, WallSign } from '../../kit/LabBench';
import { Glass, ColorTag, DipTool, SampleSprite, itemBox, type DipTarget } from './common';

/* ============================================================================
 * Sub-lab 2B — Stasiun Uji 4 Indikator.
 *  1 lakmus merah & biru (drag → dip), 2 strip universal + Kartu Pembanding
 *  Warna (slide next to the strip), 3 indikator alami (grind in the lumpang,
 *  drop the extract into a test tube), 4 pH meter digital (1 decimal).
 * ========================================================================== */

/* ---- the bench (world 1600 × 1000; shared LabBench backdrop) ---- */
const SHELF_Y = BENCH.shelf;
const SHELF_EDGE = BENCH.shelfEdge;
const SAMPLE_X = (i: number) => 170 + i * 140;
const BEAKER = { cx: 800, bottom: 760, w: 240 };
const CAV_FX = (149 + 570 / 2) / 900;
const LEVEL = 0.62;
const TOOLS: IndicatorTool[] = ['lakmus_merah', 'lakmus_biru', 'universal', 'kubis', 'kunyit', 'sepatu', 'meter'];

const Sign = WallSign;
const Backdrop = LabBackdrop;
const Stand = StandItem;

export const IndikatorView: React.FC = () => {
  const sampleId = useAsamBasa((s) => s.testSample);
  const row = useAsamBasa((s) => s.results[s.testSample]) ?? {};
  const focus = useAsamBasa((s) => s.focus);
  const colorLabels = useUi((s) => s.colorLabels);
  const s = SAMPLE_BY_ID[sampleId];
  const bh = (BEAKER.w * 1200) / 900;
  const by = BEAKER.bottom - bh * 0.834;
  const bx = BEAKER.cx - BEAKER.w * CAV_FX;
  const g = vesselGeom('gelas-kimia', bx, by, BEAKER.w)!;
  const target: DipTarget = { x: BEAKER.cx, x0: g.cav.x, x1: g.cav.x + g.cav.w, top: g.cav.y - 8, surface: g.surface(LEVEL), bottom: g.cav.y + g.cav.h };
  const done = TOOLS.filter((t) => row[t]).length;

  return (
    <g>
      <Backdrop />
      {/* sample bottles on the wall shelf */}
      {SAMPLES.map((sm, i) => (
        <ShelfBottle key={sm.id} id={sm.id} cx={SAMPLE_X(i)} on={sm.id === sampleId} />
      ))}

      {/* tissues: a little realism on the free corner of the bench */}
      <Stand set="lab-alat" id="tisu" cx={110} bottom={850} size={120} />

      <AlamiStation />

      {/* beaker with the sample */}
      <Sign cx={BEAKER.cx} n="●" title={`Gelas sampel: ${s.short}`} accent="#2563eb" w={290} lines={[{ t: `${done} / 7 uji selesai · seret alat ke sini`, c: '#64748b' }]} />
      <ellipse cx={BEAKER.cx} cy={BEAKER.bottom - 2} rx={88} ry={9} fill="#0f172a" opacity={0.1} pointerEvents="none" />
      <Glass kind="gelas-kimia" x={bx} y={by} w={BEAKER.w} level={LEVEL} color={s.look.hex} opacity={s.look.opacity + 0.1} cloudy={s.look.cloudy ?? 0} onClick={() => setAsamBasa({ focus: 'sampel' })} />
      <Tape cx={BEAKER.cx + 4} y={g.cav.y + 22} text={s.short} w={Math.max(80, s.short.length * 10 + 26)} />
      {focus === 'sampel' && colorLabels && <ColorTag x={BEAKER.cx} y={BEAKER.bottom + 26} hex={s.look.hex} name="warna asli sampel" category="" anchor="middle" size={14} />}

      <LakmusStation key={`l-${sampleId}`} target={target} />
      <MeterStation key={`m-${sampleId}`} target={target} />
      <UniversalStation key={`u-${sampleId}`} target={target} />
    </g>
  );
};

/** A sample bottle on the shelf with a hanging paper tag (name + progress dots). */
const ShelfBottle: React.FC<{ id: SampleId; cx: number; on: boolean }> = ({ id, cx, on }) => {
  const sm = SAMPLE_BY_ID[id];
  const row = useAsamBasa((s) => s.results[id]);
  const n = row ? TOOLS.filter((t) => row[t]).length : 0;
  const size = 104;
  const b = itemBox('m2-sampel', id, size);
  const lift = on ? 10 : 0;
  const tw = 118;
  return (
    <g className="m2-hit" onClick={() => setAsamBasa({ testSample: id, focus: 'sampel' })}>
      <title>{`${sm.name} — klik untuk diuji`}</title>
      <rect x={cx - 62} y={SHELF_Y - size - 14} width={124} height={size + 96} fill="transparent" />
      {on && <ellipse cx={cx} cy={SHELF_Y - b.h / 2 - lift} rx={b.w * 0.62} ry={b.h * 0.6} fill="#fde68a" opacity={0.55} />}
      <ellipse cx={cx} cy={SHELF_Y - 2} rx={b.w * 0.38} ry={5} fill="#0f172a" opacity={on ? 0.06 : 0.12} />
      <SampleSprite id={id} cx={cx} cy={SHELF_Y - b.h / 2 - lift} size={size} />
      {/* label stuck on the shelf's front edge */}
      <rect x={cx - tw / 2} y={SHELF_EDGE - 25} width={tw} height={22} rx={5} fill={on ? '#2563eb' : '#ffffff'} stroke={on ? '#1d4ed8' : '#cbd5e1'} strokeWidth={1.2} />
      <text x={cx - (n ? 8 : 0)} y={SHELF_EDGE - 9} textAnchor="middle" fontSize={14} fontWeight={800} fill={on ? '#ffffff' : '#0f172a'}>
        {sm.short}
      </text>
      {n > 0 && (
        <g>
          <circle cx={cx + tw / 2 - 12} cy={SHELF_EDGE - 14} r={8} fill={n === 7 ? '#16a34a' : on ? '#ffffff' : '#dbeafe'} />
          <text x={cx + tw / 2 - 12} y={SHELF_EDGE - 10} textAnchor="middle" fontSize={10} fontWeight={900} fill={n === 7 ? '#ffffff' : '#1d4ed8'}>
            {n === 7 ? '✓' : n}
          </text>
        </g>
      )}
    </g>
  );
};

/* ------------------------------------------------------------ 1 lakmus ---- */

const LRACK = { cx: 1180, bottom: 690, w: 440 };
const LRACK_H = (LRACK.w * 418) / 640;
const LBAR_Y = LRACK.bottom - LRACK_H + LRACK_H * 0.12;
const LSTRIP_H = 150;
const LSTRIP_X = [1110, 1250];

const LakmusStation: React.FC<{ target: DipTarget }> = ({ target }) => {
  const id = useAsamBasa((s) => s.testSample);
  const row = useAsamBasa((s) => s.results[s.testSample]) ?? {};
  const colorLabels = useUi((s) => s.colorLabels);
  const sm = SAMPLE_BY_ID[id];
  const ind = indicators(sm.ph);
  const both = !!row.lakmus_merah && !!row.lakmus_biru;
  const v = both ? wrapVerdict(litmusVerdict(sm.ph)) : null;
  const plankY = LRACK.bottom - LRACK_H * 0.11;
  return (
    <g>
      <Sign cx={LRACK.cx} n="1" title="Kertas Lakmus" accent="#e11d48" w={330} lines={v ? [{ t: v[0], c: '#0f172a', b: true }, { t: v[1] }] : [{ t: 'Seret kedua kertas ke gelas sampel.', c: '#64748b' }]} />
      <g onClick={() => setAsamBasa({ focus: 'lakmus' })} className="m2-hit">
        <Stand set="lab-alat" id="rak_strip" cx={LRACK.cx} bottom={LRACK.bottom} size={LRACK.w} />
      </g>
      {(['lakmus_merah', 'lakmus_biru'] as const).map((k, i) => {
        const sw = k === 'lakmus_merah' ? ind.lakmusMerah : ind.lakmusBiru;
        const hx = LSTRIP_X[i];
        return (
          <g key={k}>
            <text x={hx} y={plankY} textAnchor="middle" fontSize={15} fontWeight={800} fill="#5b3a1a" pointerEvents="none">
              {row[k] ? `→ ${sw.name}` : k === 'lakmus_merah' ? 'lakmus merah' : 'lakmus biru'}
            </text>
            <DipTool
              kind={k}
              home={{ x: hx, y: LBAR_Y + 6 + LSTRIP_H / 2 }}
              h={LSTRIP_H}
              target={target}
              dipped={!!row[k]}
              wetColor={sw.hex}
              liquid={sm.look.hex}
              onSelect={() => setAsamBasa({ focus: 'lakmus' })}
              onDipped={() => recordTest(k)}
            />
            <Stand set="lab-alat" id="klip" cx={hx} bottom={LBAR_Y + 26} size={44} />
            {row[k] && colorLabels && <ColorTag x={hx} y={LRACK.bottom + 26} hex={sw.hex} name={sw.name.replace(' (tetap)', '')} category="" anchor="middle" size={12} />}
          </g>
        );
      })}
    </g>
  );
};

const wrapVerdict = (v: string) => {
  const [a, b] = v.split(' — ');
  return [a, b ?? ''];
};

/* -------------------------------------------------------------- 4 meter ---- */

const RINSE = { cx: 1492, bottom: 700, w: 150 };
const METER_H = 230;

const MeterStation: React.FC<{ target: DipTarget }> = ({ target }) => {
  const id = useAsamBasa((s) => s.testSample);
  const row = useAsamBasa((s) => s.results[s.testSample]) ?? {};
  const colorLabels = useUi((s) => s.colorLabels);
  const sm = SAMPLE_BY_ID[id];
  const reading = fmt(meterReading(sm.ph));
  const u = universal(sm.ph);
  const rh = (RINSE.w * 1200) / 900;
  const ry = RINSE.bottom - rh * 0.834;
  const rx = RINSE.cx - RINSE.w * CAV_FX;
  const rg = vesselGeom('gelas-kimia', rx, ry, RINSE.w)!;
  const home = { x: RINSE.cx, y: rg.cav.y + rg.cav.h - 14 - METER_H / 2 };
  return (
    <g>
      <Sign
        cx={RINSE.cx - 10}
        n="4"
        title="pH Meter"
        accent="#0f766e"
        w={220}
        lines={row.meter ? [{ t: `pH ${reading} · ${kategori(sm.ph)}`, c: '#0f172a', b: true }] : [{ t: 'Seret ke gelas sampel.', c: '#64748b' }]}
      />
      <ellipse cx={RINSE.cx} cy={RINSE.bottom - 2} rx={56} ry={7} fill="#0f172a" opacity={0.1} pointerEvents="none" />
      <Glass kind="gelas-kimia" x={rx} y={ry} w={RINSE.w} level={0.42} color="#dbeafe" opacity={0.45} />
      <DipTool
        kind="meter"
        home={home}
        h={METER_H}
        target={target}
        dipped={!!row.meter}
        reading={reading}
        liquid={sm.look.hex}
        onSelect={() => setAsamBasa({ focus: 'meter' })}
        onDipped={() => recordTest('meter')}
      />
      {/* water film + glass in front of the resting probe */}
      <g pointerEvents="none" opacity={0.55}>
        <Glass kind="gelas-kimia" x={rx} y={ry} w={RINSE.w} level={0.42} color="#bfdbfe" opacity={0.35} />
      </g>
      <Tape cx={RINSE.cx} y={rg.cav.y + rg.cav.h * 0.56} text="air suling" w={88} />
      {row.meter && colorLabels && <ColorTag x={RINSE.cx} y={RINSE.bottom + 26} hex={u.hex} name={`skala: ${u.name}`} ph={sm.ph} anchor="middle" size={12} />}
    </g>
  );
};

/* ---------------------------------------------------------- 2 universal ---- */

const SW = 36;
const STRIP_H = 190;
const CARD_Y0 = 790; // top of the swatch row (front band of the bench)
const STRIP = { x: 930, y: CARD_Y0 + SW / 2 - STRIP_H * 0.335, h: STRIP_H };
/** world x where the compared swatch must sit (just right of the strip) */
const WINDOW_X = STRIP.x + 40;
const CARD_Y = STRIP.y - STRIP.h / 2 + STRIP.h * 0.835 - SW / 2;
const STAND_SIZE = 214;
const STAND_W = (STAND_SIZE * 341) / 532;
const STAND_BOTTOM = STRIP.y - STRIP.h / 2 + STAND_SIZE * 0.92 - 4;
/** read-out pill (on the bench front, left of the card's resting place) */
const RO = { x: 470, y: 884, w: 560 };

const UniversalStation: React.FC<{ target: DipTarget }> = ({ target }) => {
  const id = useAsamBasa((s) => s.testSample);
  const row = useAsamBasa((s) => s.results[s.testSample]) ?? {};
  const colorLabels = useUi((s) => s.colorLabels);
  const sm = SAMPLE_BY_ID[id];
  const u = universal(sm.ph);
  // card position = x of swatch 0's centre
  const [cardX, setCardX] = useState(WINDOW_X + 2 * SW);
  const grab = useRef(0);
  const started = useRef(false);
  const k = Math.round((WINDOW_X - cardX) / SW);
  const aligned = k >= 0 && k <= 14 && Math.abs(WINDOW_X - (cardX + k * SW)) < 10;
  const { handlers, active } = useWorldDrag(
    (p) => {
      if (!started.current) {
        started.current = true;
        grab.current = cardX - p.x;
        setAsamBasa({ focus: 'universal' });
      }
      setCardX(Math.min(WINDOW_X + 2 * SW, Math.max(WINDOW_X - 14 * SW - SW, p.x + grab.current)));
    },
    () => {
      started.current = false;
      // snap to the nearest swatch when close
      const kk = Math.round((WINDOW_X - cardX) / SW);
      if (kk >= 0 && kk <= 14 && Math.abs(WINDOW_X - (cardX + kk * SW)) < 16) {
        setCardX(WINDOW_X - kk * SW);
        if (row.universal) recordUniversalMatch(kk);
      }
    },
  );
  const cardL = cardX - SW / 2 - 14;
  const cardW = 15 * SW + 28;
  const diff = aligned && row.universal ? colorDist(u.hex, UNIVERSAL_STOPS[k][1]) : null;
  return (
    <g>
      {/* clip stand holding the strip */}
      <Stand set="lab-alat" id="penjepit" cx={STRIP.x + STAND_W * 0.28} bottom={STAND_BOTTOM} size={STAND_SIZE} flip />
      {/* the swatch card */}
      <g className="m2-hit" style={{ cursor: active ? 'grabbing' : 'grab', touchAction: 'none' }} {...handlers}>
        <rect x={cardL} y={CARD_Y - 40} width={cardW} height={SW + 84} rx={12} fill="#ffffff" stroke="#334155" strokeWidth={2.5} filter="url(#soft-shadow)" />
        <rect x={cardL + 6} y={CARD_Y - 34} width={cardW - 12} height={SW + 72} rx={8} fill="none" stroke="#e2e8f0" strokeWidth={1.5} />
        <text x={cardL + cardW - 16} y={CARD_Y - 14} textAnchor="end" fontSize={15} fontWeight={800} fill="#0f172a">
          Kartu Pembanding Warna ⇆
        </text>
        {UNIVERSAL_STOPS.map(([p, hex, name], i) => (
          <g key={p}>
            <rect x={cardX + i * SW - SW / 2 + 1} y={CARD_Y} width={SW - 2} height={SW} rx={4} fill={hex} />
            <text x={cardX + i * SW} y={CARD_Y + SW + 20} textAnchor="middle" fontSize={15} fontWeight={800} fill="#0f172a">
              {p}
            </text>
            {colorLabels && (
              <text x={cardX + i * SW} y={CARD_Y + SW + 34} textAnchor="middle" fontSize={8} fontWeight={700} fill="#475569">
                {name.split(' ')[0]}
              </text>
            )}
          </g>
        ))}
      </g>
      {/* comparison window */}
      <rect x={WINDOW_X - SW / 2 - 4} y={CARD_Y - 6} width={SW + 8} height={SW + 12} rx={6} fill="none" stroke={aligned ? '#16a34a' : '#0f172a'} strokeWidth={3} strokeDasharray={aligned ? undefined : '5 4'} pointerEvents="none" />
      <DipTool
        kind="universal"
        home={{ x: STRIP.x, y: STRIP.y }}
        h={STRIP.h}
        target={target}
        dipped={!!row.universal}
        wetColor={u.hex}
        liquid={sm.look.hex}
        onSelect={() => setAsamBasa({ focus: 'universal' })}
        onDipped={() => recordTest('universal')}
        after={(pos) =>
          row.universal && colorLabels && Math.hypot(pos.x - STRIP.x, pos.y - STRIP.y) < 2 ? <ColorTag x={STRIP.x - 26} y={STRIP.y - 40} hex={u.hex} name={`strip: ${u.name}`} ph={sm.ph} anchor="end" size={13} /> : null
        }
      />
      {/* read-out pill on the bench front */}
      <g pointerEvents="none">
        <rect x={RO.x} y={RO.y} width={RO.w} height={row.universalPh !== undefined ? 84 : 60} rx={14} fill="#ffffff" fillOpacity={0.95} stroke="#fcd34d" strokeWidth={2} filter="url(#soft-shadow)" />
        <circle cx={RO.x + 24} cy={RO.y + 22} r={13} fill="#f59e0b" />
        <text x={RO.x + 24} y={RO.y + 27} textAnchor="middle" fontSize={15} fontWeight={900} fill="#ffffff">
          2
        </text>
        <text x={RO.x + 46} y={RO.y + 28} fontSize={17} fontWeight={800} fill="#0f172a">
          {!row.universal ? 'Indikator universal: celup strip ke gelas sampel' : aligned ? `Kotak di samping strip: pH ${k}` : 'Geser kartu warna ke samping strip ⇆'}
        </text>
        {row.universal && aligned && diff !== null ? (
          <text x={RO.x + 46} y={RO.y + 50} fontSize={15} fontWeight={700} fill={diff < 40 ? '#15803d' : diff < 90 ? '#b45309' : '#b91c1c'}>
            {diff < 40 ? 'Warnanya sangat mirip ✓' : diff < 90 ? 'Hampir mirip — coba kotak sebelahnya' : 'Kurang mirip — geser lagi'}
          </text>
        ) : (
          <text x={RO.x + 46} y={RO.y + 50} fontSize={15} fontWeight={600} fill="#64748b">
            {!row.universal ? 'lalu geser kartu sampai warnanya paling mirip' : 'cocokkan warna bantalan strip dengan kotak kartu'}
          </text>
        )}
        {row.universalPh !== undefined && (
          <text x={RO.x + 46} y={RO.y + 72} fontSize={15} fontWeight={800} fill="#475569">
            Tercatat: pH ≈ {row.universalPh}
          </text>
        )}
      </g>
    </g>
  );
};

function colorDist(a: string, b: string) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const A = p(a);
  const B = p(b);
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}

/* ------------------------------------------------------- 3 natural -------- */

const TRAY = { cx: 132, bottom: 668, w: 236 };
const SRC_X = [76, 134, 192];
const SRC_Y = 618;
const MORTAR = { cx: 300, cy: 752 - 92, size: 190 };
const VIAL_X = [452, 517, 582];
const VIAL_BOTTOM = 756;
const VIAL_SIZE = 88;
const VIAL_CY = VIAL_BOTTOM - VIAL_SIZE / 2;
const TRACK = { x: 395, bottom: 666, w: 300 };
const TRACK_H = (TRACK.w * 223) / 386;
const TRACK_TOP = TRACK.bottom - TRACK_H;
const HOLES = [0.206, 0.402, 0.597];
const TUBE_W = 140;
const TUBE_H = (TUBE_W * 1600) / 900;
const TUBE_Y = TRACK_TOP + TRACK_H * 0.76 - TUBE_H * 0.9175;
const tubeX = (i: number) => TRACK.x + TRACK.w * HOLES[i] - TUBE_W * 0.4994;
const NAT_IDS: NaturalId[] = ['kubis', 'kunyit', 'sepatu'];

const AlamiStation: React.FC = () => {
  const id = useAsamBasa((s) => s.testSample);
  const row = useAsamBasa((s) => s.results[s.testSample]) ?? {};
  const extracts = useAsamBasa((s) => s.extracts);
  const colorLabels = useUi((s) => s.colorLabels);
  const sm = SAMPLE_BY_ID[id];
  const [grind, setGrind] = useState<{ id: NaturalId; t: number } | null>(null);
  const [drop, setDrop] = useState<{ id: NaturalId; t: number } | null>(null);
  const [lastGround, setLastGround] = useState<NaturalId | null>(null);
  useFrame(
    (dt) => {
      if (grind) {
        const t = grind.t + dt;
        if (t > 1.8) {
          grindExtract(grind.id);
          setLastGround(grind.id);
          setGrind(null);
        } else setGrind({ ...grind, t });
      }
      if (drop) {
        const t = drop.t + dt;
        if (t > 1.3) {
          recordTest(drop.id);
          setDrop(null);
        } else {
          if (drop.t < 0.9 && t >= 0.9) {
            /* colour switch happens via state below */
          }
          setDrop({ ...drop, t });
        }
      }
    },
    !!grind || !!drop,
  );
  const mortarBox = itemBox('alat', 'lumpang', MORTAR.size);
  const mx = MORTAR.cx - mortarBox.w / 2;
  const my = MORTAR.cy - mortarBox.h / 2;
  const pool = { cx: mx + mortarBox.w * 0.47, cy: my + mortarBox.h * 0.43, rx: mortarBox.w * 0.3, ry: mortarBox.h * 0.07 };
  const shake = grind ? Math.sin(grind.t * 38) * 4 : 0;
  const poolId = grind?.id ?? lastGround;
  const poolK = grind ? Math.min(1, grind.t / 1.6) : lastGround ? 1 : 0;
  return (
    <g>
      <Sign
        cx={318}
        n="3"
        title="Indikator Alami"
        accent="#7c3aed"
        w={400}
        lines={
          NAT_IDS.some((n) => row[n])
            ? NAT_IDS.filter((n) => row[n]).map((n) => ({ t: `${NATURAL[n].name} → ${NATURAL[n].colour(sm.ph).name}${colorLabels ? ` (${kategori(sm.ph)})` : ''}`, c: '#0f172a', b: true }))
            : [{ t: 'bahan → lumpang → botol tetes → tabung', c: '#64748b' }]
        }
      />
      {/* tray with the plant material */}
      <Stand set="lab-alat" id="nampan" cx={TRAY.cx} bottom={TRAY.bottom} size={TRAY.w} />
      {NAT_IDS.map((n, i) => (
        <Source key={n} id={n} cx={SRC_X[i]} cy={SRC_Y} busy={!!grind} onDrop={() => setGrind({ id: n, t: 0 })} />
      ))}
      {/* mortar */}
      <g transform={`rotate(${shake * 0.6} ${MORTAR.cx} ${MORTAR.cy + 60}) translate(${shake} 0)`} pointerEvents="none">
        <SheetItem set="alat" id="lumpang" cx={MORTAR.cx} cy={MORTAR.cy} size={MORTAR.size} />
        {poolId && poolK > 0 && <ellipse cx={pool.cx} cy={pool.cy} rx={pool.rx * (0.4 + 0.6 * poolK)} ry={pool.ry * (0.4 + 0.6 * poolK)} fill={NATURAL[poolId].extract} opacity={0.85} />}
        {grind && <SheetItem set="m2-benda" id={NATURAL[grind.id].cut} cx={pool.cx} cy={pool.cy - 6} size={110 * (1 - Math.min(0.75, grind.t / 1.8))} opacity={1 - Math.min(0.9, grind.t / 2)} />}
        {grind &&
          Array.from({ length: 6 }, (_, k) => {
            const a = grind.t * 9 + k;
            return <circle key={k} cx={pool.cx + Math.cos(a) * 46} cy={pool.cy - 20 - Math.abs(Math.sin(a * 1.3)) * 30} r={3} fill={NATURAL[grind.id].extract} />;
          })}
      </g>
      {grind && (
        <text x={MORTAR.cx} y={MORTAR.cy - 104} textAnchor="middle" fontSize={16} fontWeight={800} fill="#6d28d9" pointerEvents="none">
          Menumbuk… + sedikit air
        </text>
      )}
      {/* test tubes standing in the rack (rack drawn in front so they sit in its holes) */}
      {NAT_IDS.map((n, i) => {
        const done = !!row[n];
        const sw = NATURAL[n].colour(sm.ph);
        const dropping = drop?.id === n ? drop.t : null;
        const k = dropping !== null ? Math.min(1, Math.max(0, (dropping - 0.75) / 0.5)) : done ? 1 : 0;
        const col = mixHex(sm.look.hex, sw.hex, k);
        return <Glass key={n} kind="tabung" x={tubeX(i)} y={TUBE_Y} w={TUBE_W} level={0.32} color={col} opacity={sm.look.opacity + 0.2 + 0.5 * k} onClick={() => setAsamBasa({ focus: 'alami' })} />;
      })}
      <g onClick={() => setAsamBasa({ focus: 'alami' })} className="m2-hit">
        <Stand set="alat" id="rak" cx={TRACK.x + TRACK.w / 2} bottom={TRACK.bottom} size={TRACK.w} />
      </g>
      {NAT_IDS.map((n, i) => (
        <text key={n} x={TRACK.x + TRACK.w * HOLES[i]} y={TRACK.bottom - TRACK_H * 0.1} textAnchor="middle" fontSize={12} fontWeight={800} fill="#334155" pointerEvents="none">
          {n === 'sepatu' ? 'sepatu' : n}
        </text>
      ))}
      {/* extract dropper bottles in front */}
      {NAT_IDS.map((n, i) => (
        <Vial key={n} id={n} cx={VIAL_X[i]} cy={VIAL_CY} ready={extracts[n]} busy={!!drop} onDrop={() => setDrop({ id: n, t: 0 })} dropping={drop?.id === n ? drop.t : null} />
      ))}
    </g>
  );
};

/** A natural indicator source (draggable to the mortar). */
const Source: React.FC<{ id: NaturalId; cx: number; cy: number; busy: boolean; onDrop: () => void }> = ({ id, cx, cy, busy, onDrop }) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const over = (p: { x: number; y: number }) => Math.hypot(p.x - MORTAR.cx, p.y - MORTAR.cy) < 120;
  const { handlers } = useWorldDrag(
    (p) => {
      if (busy) return;
      if (!grab.current) grab.current = { dx: cx - p.x, dy: cy - p.y };
      setPos({ x: p.x + grab.current.dx, y: p.y + grab.current.dy });
    },
    () => {
      const p = pos;
      grab.current = null;
      setPos(null);
      setAsamBasa({ focus: 'alami' });
      if (p && over(p)) onDrop();
    },
  );
  const at = pos ?? { x: cx, y: cy };
  return (
    <g>
      {pos && over(pos) && <circle cx={MORTAR.cx} cy={MORTAR.cy} r={118} fill="#7c3aed" fillOpacity={0.06} stroke="#7c3aed" strokeWidth={3} strokeDasharray="10 8" pointerEvents="none" />}

      <g className="m2-hit" style={{ cursor: pos ? 'grabbing' : 'grab', touchAction: 'none' }} {...handlers} filter={pos ? 'url(#soft-shadow)' : undefined}>
        <title>{`${NATURAL[id].name} — seret ke lumpang`}</title>
        <circle cx={at.x} cy={at.y} r={34} fill="transparent" />
        <SheetItem set="m2-benda" id={NATURAL[id].whole} cx={at.x} cy={at.y} size={66} />
      </g>
    </g>
  );
};

/** Extract dropper vial: empty until ground; drag onto the test tubes. */
const Vial: React.FC<{ id: NaturalId; cx: number; cy: number; ready: boolean; busy: boolean; dropping: number | null; onDrop: () => void }> = ({ id, cx, cy, ready, busy, dropping, onDrop }) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const grab = useRef<{ dx: number; dy: number } | null>(null);
  const zone = (p: { x: number; y: number }) => p.x > tubeX(0) + 30 && p.x < tubeX(2) + TUBE_W - 30 && p.y > TUBE_Y - 120 && p.y < TRACK.bottom;
  const { handlers } = useWorldDrag(
    (p) => {
      if (!ready || busy) return;
      if (!grab.current) grab.current = { dx: cx - p.x, dy: cy - p.y };
      setPos({ x: p.x + grab.current.dx, y: p.y + grab.current.dy });
    },
    () => {
      const p = pos;
      grab.current = null;
      setPos(null);
      setAsamBasa({ focus: 'alami' });
      if (p && zone(p)) onDrop();
    },
  );
  const i = NAT_IDS.indexOf(id);
  const tubeCx = tubeX(i) + TUBE_W / 2;
  let at = pos ?? { x: cx, y: cy };
  if (dropping !== null) {
    const t = dropping;
    const k = Math.min(1, t / 0.35);
    const back = t > 1.0 ? Math.min(1, (t - 1.0) / 0.3) : 0;
    const above = { x: tubeCx, y: TUBE_Y - 50 };
    at = { x: cx + (above.x - cx) * (k - back), y: cy + (above.y - cy) * (k - back) };
  }
  const box = itemBox('m2-benda', 'botol_tetes', VIAL_SIZE);
  const col = NATURAL[id].extract;
  return (
    <g>
      {pos && zone(pos) && <rect x={tubeX(0) + 40} y={TUBE_Y} width={tubeX(2) - tubeX(0) + TUBE_W - 80} height={TRACK.bottom - TUBE_Y} rx={18} fill="#7c3aed" fillOpacity={0.05} stroke="#7c3aed" strokeWidth={3} strokeDasharray="10 8" pointerEvents="none" />}
      <g className={ready ? 'm2-hit' : undefined} style={{ cursor: ready ? (pos ? 'grabbing' : 'grab') : 'default', touchAction: 'none' }} opacity={ready ? 1 : 0.45} {...handlers}>
        <title>{ready ? `Ekstrak ${NATURAL[id].name} — seret ke tabung` : `Ekstrak ${NATURAL[id].name} belum dibuat — tumbuk dulu`}</title>
        <rect x={at.x - 28} y={at.y - 46} width={56} height={92} fill="transparent" />
        <SheetItem set="m2-benda" id="botol_tetes" cx={at.x} cy={at.y} size={VIAL_SIZE} />
        {ready && <rect x={at.x - box.w * 0.36} y={at.y + box.h * 0.06} width={box.w * 0.72} height={box.h * 0.38} rx={6} fill={col} opacity={0.75} style={{ mixBlendMode: 'multiply' }} />}
      </g>
      {dropping !== null &&
        dropping > 0.35 &&
        dropping < 1.0 &&
        [0, 1, 2].map((k) => {
          const dt = dropping - 0.4 - k * 0.16;
          if (dt < 0 || dt > 0.3) return null;
          return <ellipse key={k} cx={tubeCx} cy={TUBE_Y - 4 + dt * 260} rx={3.5} ry={5} fill={col} />;
        })}
      {dropping === null && (
        <text x={cx} y={cy + 66} textAnchor="middle" fontSize={13} fontWeight={800} fill={ready ? '#334155' : '#94a3b8'} pointerEvents="none">
          {id === 'sepatu' ? 'sepatu' : id}
        </text>
      )}
    </g>
  );
};
