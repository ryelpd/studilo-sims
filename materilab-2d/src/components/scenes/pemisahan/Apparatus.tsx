import React, { useMemo } from 'react';
import { ArtBase, ArtLayer, ArtMask, artMap, getManifest, type ArtMap } from '../../canvas/art';
import type { MixtureCase } from '../../../data/pemisahan';
import { chromatogram, evaporationAt, filtrationAt, magnetAt, smooth, sumMl, type DistillState } from '../../../math/pemisahan';
import { MaskedLiquid, MissingArt, Tag, clamp01, grainPath, lerp, rnd, useArtFit } from './common';

/* ============================================================================
 * The five separation set-ups. Apparatus and samples are layered Nano Banana 3
 * art; only liquids inside the art's masks, vapour, drops, grains, ink bands
 * and labels are drawn procedurally.
 * ========================================================================== */

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ApparatusProps {
  c: MixtureCase;
  /** run progress 0…1 */
  p: number;
  /** run clock, seconds */
  t: number;
  box: Box;
  burner: boolean;
  done: boolean;
}

const WATER_CLEAR = 'rgba(186, 226, 246, 0.5)';
const ETHANOL_CLEAR = 'rgba(214, 236, 250, 0.55)';

/** Tint filter: maps the luminance of a layer onto a colour (for residue variants). */
const TintFilter: React.FC<{ id: string; color: [number, number, number]; strength?: number }> = ({ id, color, strength = 0.85 }) => {
  const cols = color.map((v) => v / 255);
  const k = strength;
  // out = (1-k)·in + k·colour·luminance(in)
  const row = (c: number, i: number) =>
    [0.3, 0.59, 0.11].map((w, j) => ((1 - k) * (i === j ? 1 : 0) + k * c * w * 1.1).toFixed(3)).join(' ') + ' 0 0';
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feColorMatrix type="matrix" values={`${row(cols[0], 0)} ${row(cols[1], 1)} ${row(cols[2], 2)} 0 0 0 1 0`} />
    </filter>
  );
};

/** Flickering flame layer. */
const Flame: React.FC<{ a: ArtMap; id: string; t: number; on: boolean }> = ({ a, id, t, on }) => {
  if (!on) return null;
  const b = a.box(a.layer(id));
  const k = 1 + Math.sin(t * 17) * 0.05 + Math.sin(t * 29) * 0.03;
  const cx = b.x + b.width / 2;
  const by = b.y + b.height;
  return (
    <g transform={`translate(${cx} ${by}) scale(${1 + Math.sin(t * 13) * 0.03} ${k}) translate(${-cx} ${-by})`}>
      <ArtLayer a={a} id={id} />
    </g>
  );
};

/** Grains of a dry solid mixture (iron + sand) heaped inside a mask. */
function heapGrains(n: number, cx: number, baseY: number, halfW: number, height: number, size: number, ironShare: number, seed = 1) {
  const out: Array<{ x: number; y: number; r: number; iron: boolean; k: number }> = [];
  for (let k = 0; k < n; k++) {
    const u = rnd(seed + k * 1.7) * 2 - 1;
    const v = rnd(seed + k * 3.3);
    const top = height * (1 - u * u);
    out.push({ x: cx + u * halfW, y: baseY - v * top, r: size * (0.75 + rnd(k * 5.1) * 0.6), iron: rnd(k * 9.7 + seed) < ironShare, k });
  }
  return out;
}

/* ------------------------------------------------------------------ Filtrasi */

export const FiltrasiRig: React.FC<ApparatusProps> = ({ c, p, t, box }) => {
  const a = useArtFit('pisah-filtrasi', box.x, box.y, box.w, box.h);
  const beaker = useMemo(() => getManifest('alat-gelas'), []);
  if (!a) return <MissingArt {...box} set="pisah-filtrasi" />;
  const f = filtrationAt(c, p);
  const tip = a.p(a.m.anchors.tip ?? [496, 736]);
  const cone = a.box(a.layer('kertas_rongga'));
  const flask = a.box(a.layer('labu_rongga'));
  const flaskLevel = 0.03 + f.flask * 0.3;
  const surfaceY = flask.y + flask.height * (1 - flaskLevel);
  const dry = !c.liquid;
  const pouring = p > 0 && p < 0.26;
  const draining = !dry && p > 0.12 && p < 0.97 && f.cone > 0.01;
  const residueColor: [number, number, number] | null = c.mixture_id === 'besi_pasir' ? [120, 116, 108] : null;

  // tilted beaker pouring from the upper right
  let pour: React.ReactNode = null;
  if (beaker && pouring) {
    const bw = a.s * 330;
    const ba = artMap(beaker, 0, 0, bw);
    const fade = smooth(0, 0.04, p) * (1 - smooth(0.22, 0.26, p));
    const ang = -lerp(20, 62, smooth(0, 0.1, p));
    const lip = [cone.x + cone.width * 0.78, cone.y - 20 * a.s];
    const rim = ba.box(ba.layer('kaca'));
    const ox = rim.x + rim.width * 0.08;
    const oy = rim.y + rim.height * 0.04;
    const rong = ba.box(ba.layer('rongga'));
    const left = 1 - smooth(0.02, 0.24, p);
    pour = (
      <g opacity={fade}>
        {/* stream */}
        {c.liquid ? (
          <path
            d={`M${lip[0]} ${lip[1]} Q${lip[0] - 10} ${lip[1] + 40} ${cone.x + cone.width * 0.55} ${cone.y + cone.height * 0.55}`}
            stroke={c.liquid}
            strokeWidth={10}
            fill="none"
            strokeLinecap="round"
          />
        ) : (
          Array.from({ length: 14 }, (_, k) => {
            const s = ((t * 1.4 + k / 14) % 1);
            const x = lerp(lip[0], cone.x + cone.width * 0.52, s) + Math.sin(k * 7) * 6;
            const y = lerp(lip[1], cone.y + cone.height * 0.6, s);
            return <path key={k} d={grainPath(x, y, 4.5, k)} fill={rnd(k * 3.1) < 0.45 ? '#475569' : '#c8a46a'} />;
          })
        )}
        <g transform={`translate(${lip[0]} ${lip[1]}) rotate(${ang}) translate(${-ox} ${-oy})`}>
          <defs>
            <ArtMask a={ba} id="rongga" maskId="pf-beaker" />
          </defs>
          <g mask="url(#pf-beaker)">
            {c.liquid ? (
              <g transform={`rotate(${-ang} ${rong.x + rong.width / 2} ${rong.y + rong.height * 0.5})`}>
                <rect x={rong.x - rong.width} y={rong.y + rong.height * lerp(1.1, 0.35, left)} width={rong.width * 3} height={rong.height * 2} fill={c.liquid} />
              </g>
            ) : (
              <rect x={rong.x} y={rong.y + rong.height * 0.75} width={rong.width} height={rong.height} fill="#a8a29e" opacity={left} />
            )}
          </g>
          <ArtLayer a={ba} id="kaca" />
        </g>
      </g>
    );
  }

  const drips = draining
    ? Array.from({ length: 3 }, (_, i) => {
        const s = (t * 1.3 + i / 3) % 1;
        const y = lerp(tip[1], surfaceY, s * s);
        return <ellipse key={i} cx={tip[0]} cy={y} rx={4.5} ry={6.5} fill={f.filtrateColor ?? WATER_CLEAR} stroke="#7dd3fc" strokeWidth={1} />;
      })
    : null;

  const grains =
    dry && f.residue > 0
      ? heapGrains(70, cone.x + cone.width / 2, cone.y + cone.height * 0.93, cone.width * 0.17, cone.height * 0.3, 6 * (a.s / 0.6), 0.45)
          .slice(0, Math.round(70 * f.residue))
          .map((g) => <path key={g.k} d={grainPath(g.x, g.y, g.r, g.k)} fill={g.iron ? '#475569' : '#d6b47a'} stroke="#78716c" strokeWidth={0.6} />)
      : null;

  return (
    <g>
      <defs>{residueColor && <TintFilter id="pf-tint" color={residueColor} />}</defs>
      <ArtBase a={a} />
      {!dry && f.residue > 0 && <ArtLayer a={a} id="residu" opacity={f.residue} filter={residueColor ? 'url(#pf-tint)' : undefined} />}
      <MaskedLiquid a={a} layer="kertas_rongga" maskId="pf-cone" level={f.cone * 0.85} color={c.liquid ?? 'transparent'} surface={!!c.liquid}>
        {grains}
      </MaskedLiquid>
      <MaskedLiquid a={a} layer="labu_rongga" maskId="pf-flask" level={f.flask > 0.001 ? flaskLevel : 0} color={f.filtrateColor ?? WATER_CLEAR}>
        {drips}
      </MaskedLiquid>
      <ArtLayer a={a} id="labu_kaca" />
      {pour}
      {/* labels */}
      <Tag x={cone.x - 30} y={cone.y + 30} text="Kertas saring" color="#0f172a" anchor="end" filled={false} />
      {f.residue > 0.5 && <Tag x={cone.x - 30} y={cone.y + cone.height * 0.75} text={dry ? 'Besi + pasir tertahan' : 'Residu'} color="#92400e" anchor="end" />}
      {f.flask > 0.15 && (
        <Tag
          x={flask.x + flask.width + 26}
          y={surfaceY + 30}
          text={f.filtrateClear ? 'Filtrat jernih' : c.mixture_id === 'air_laut_asin' ? 'Filtrat masih asin' : c.mixture_id === 'tinta_spidol' ? 'Filtrat tetap berwarna' : 'Filtrat = campuran semula'}
          color={f.filtrateClear ? '#0369a1' : '#b91c1c'}
          anchor="start"
        />
      )}
      {dry && p > 0.5 && <Tag x={flask.x + flask.width + 26} y={flask.y + flask.height * 0.7} text="Tidak ada filtrat" color="#b91c1c" anchor="start" />}
    </g>
  );
};

/* ----------------------------------------------------------------- Evaporasi */

export const EvaporasiRig: React.FC<ApparatusProps> = ({ c, p, t, box, burner }) => {
  const a = useArtFit('pisah-evaporasi', box.x, box.y, box.w, box.h);
  if (!a) return <MissingArt {...box} set="pisah-evaporasi" />;
  const e = evaporationAt(c, p);
  const dish = a.box(a.layer('rongga'));
  const cx = dish.x + dish.width / 2;
  const cy = dish.y + dish.height * 0.52;
  const lv = e.level;
  const tint: Record<string, [number, number, number] | null> = {
    kristal: null,
    endapan: [150, 105, 60],
    kerak: [60, 40, 80],
    padatan: [150, 140, 120],
    'tidak ada': null,
  };
  const tc = tint[e.residueKind];
  const vapour = burner && e.vapour > 0 && lv > 0.02;
  const alcohol = c.mixture_id === 'air_alkohol';
  return (
    <g>
      <defs>
        <ArtMask a={a} id="rongga" maskId="pe-dish" />
        {tc && <TintFilter id="pe-tint" color={tc} strength={0.9} />}
      </defs>
      <ArtLayer a={a} id="kosong" />
      <Flame a={a} id="api" t={t} on={burner} />
      {(e.residue > 0 || e.residueKind === 'padatan') && e.residueKind !== 'tidak ada' && (
        <ArtLayer a={a} id="kristal" opacity={e.residueKind === 'padatan' ? 1 : e.residue} filter={tc ? 'url(#pe-tint)' : undefined} />
      )}
      {e.color && lv > 0.005 && (
        <g mask="url(#pe-dish)">
          <ellipse
            cx={cx}
            cy={cy + (1 - lv) * dish.height * 0.18}
            rx={dish.width * 0.5 * (0.5 + 0.48 * lv)}
            ry={dish.height * 0.5 * (0.45 + 0.5 * lv)}
            fill={e.color}
            opacity={0.75 + 0.25 * (1 - lv)}
          />
          <ellipse
            cx={cx}
            cy={cy + (1 - lv) * dish.height * 0.18}
            rx={dish.width * 0.5 * (0.5 + 0.48 * lv)}
            ry={dish.height * 0.5 * (0.45 + 0.5 * lv)}
            fill="none"
            stroke="#fff"
            strokeWidth={3}
            opacity={0.6}
          />
          {burner &&
            Array.from({ length: 8 }, (_, k) => {
              const s = (t * 0.9 + rnd(k) ) % 1;
              return <circle key={k} cx={cx + (rnd(k * 3) - 0.5) * dish.width * 0.6 * lv} cy={cy + dish.height * 0.2 - s * dish.height * 0.25} r={3 + rnd(k) * 3} fill="#fff" opacity={0.5 * (1 - s)} />;
            })}
        </g>
      )}
      {vapour &&
        Array.from({ length: 9 }, (_, k) => {
          const s = (t * 0.35 + k / 9) % 1;
          const x = cx + (rnd(k * 7.7) - 0.5) * dish.width * 0.55 + Math.sin(t * 1.5 + k) * 18 * s;
          const y = dish.y + dish.height * 0.3 - s * 260 * (a.s / 0.6);
          return <circle key={k} cx={x} cy={y} r={14 + s * 26} fill={alcohol && k % 2 ? '#e0e7ff' : '#e2e8f0'} opacity={0.55 * (1 - s) * Math.min(1, e.vapour * 2)} />;
        })}
      {/* labels */}
      <Tag x={dish.x - 20} y={dish.y + dish.height * 0.4} text="Cawan penguap" color="#0f172a" anchor="end" filled={false} />
      {vapour && <Tag x={cx + dish.width * 0.42} y={dish.y - 130 * (a.s / 0.6)} text={alcohol ? 'Uap etanol + air' : 'Uap air'} color="#475569" anchor="start" />}
      {p > 0.6 && e.residue > 0.4 && (
        <Tag
          x={dish.x + dish.width + 16}
          y={dish.y + dish.height * 0.85}
          text={e.residueKind === 'kristal' ? 'Kristal garam' : e.residueKind === 'endapan' ? 'Pasir & lumpur kering' : e.residueKind === 'kerak' ? 'Kerak tinta (warna bercampur)' : ''}
          color={e.residueKind === 'kristal' ? '#0f766e' : '#92400e'}
          anchor="start"
        />
      )}
      {e.residueKind === 'tidak ada' && p > 0.9 && <Tag x={dish.x + dish.width + 16} y={dish.y + dish.height * 0.85} text="Cawan kosong" color="#b91c1c" anchor="start" />}
      {e.residueKind === 'padatan' && p > 0.4 && <Tag x={dish.x + dish.width + 16} y={dish.y + dish.height * 0.85} text="Tetap padat, tidak ada uap" color="#b91c1c" anchor="start" />}
      {burner && <Tag x={a.x(510)} y={a.y(760)} text="Pembakar menyala" color="#ea580c" anchor="start" />}
    </g>
  );
};

/* ----------------------------------------------------------------- Destilasi */

/** inner path of vapour / condensate in pisah-destilasi canvas px */
const D_PATH: Array<[number, number]> = [
  [437, 430],
  [437, 300],
  [470, 290],
  [565, 320],
  [655, 335],
  [1180, 510],
  [1288, 546],
  [1298, 612],
];

function pathAt(pts: Array<[number, number]>, s: number): [number, number] {
  const seg: number[] = [0];
  for (let i = 1; i < pts.length; i++) seg.push(seg[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = seg[seg.length - 1];
  const d = clamp01(s) * L;
  let i = 1;
  while (i < seg.length - 1 && seg[i] < d) i++;
  const u = (d - seg[i - 1]) / (seg[i] - seg[i - 1] || 1);
  return [lerp(pts[i - 1][0], pts[i][0], u), lerp(pts[i - 1][1], pts[i][1], u)];
}

export const DestilasiRig: React.FC<ApparatusProps & { ds: DistillState }> = ({ c, t, box, burner, ds }) => {
  const a = useArtFit('pisah-destilasi', box.x, box.y, box.w, box.h);
  if (!a) return <MissingArt {...box} set="pisah-destilasi" />;
  const flaskMl = sumMl(ds.flask);
  const recvMl = sumMl(ds.receiver);
  const flaskLevel = flaskMl > 0.1 ? 0.05 + 0.32 * (flaskMl / 100) : 0;
  const recvLevel = recvMl > 0.1 ? 0.03 + 0.36 * (recvMl / 100) : 0;
  const boiling = !!ds.boiling && burner;
  const eth = ds.boiling === 'C₂H₅OH';
  const pts = D_PATH.map((q) => a.p(q));
  const kond = a.box(a.layer('kondensor'));
  const flask = a.box(a.layer('labu_rongga'));
  const recv = a.box(a.layer('penampung_rongga'));
  const bulb = a.p([437, 322]);
  // thermometer column
  const T = ds.T;
  const colTop = a.y(200 - (Math.min(110, T) / 110) * 135);
  const flaskSurface = flask.y + flask.height * (1 - flaskLevel);
  const liquidColor = c.liquid ?? 'transparent';
  const dry = !c.liquid;
  const recvColor = ds.receiver['C₂H₅OH'] ? ETHANOL_CLEAR : WATER_CLEAR;
  return (
    <g>
      <defs>
        <ArtMask a={a} id="labu_rongga" maskId="pd-flask" />
      </defs>
      <ArtLayer a={a} id="padam" />
      <Flame a={a} id="api" t={t} on={burner} />
      {/* boiling flask contents */}
      <g mask="url(#pd-flask)">
        {flaskLevel > 0 && <rect x={flask.x} y={flaskSurface} width={flask.width} height={flask.height} fill={liquidColor} />}
        {flaskLevel > 0 && <rect x={flask.x} y={flaskSurface - 1.5} width={flask.width} height={4} fill="#fff" opacity={0.55} />}
        {dry &&
          heapGrains(60, flask.x + flask.width / 2, flask.y + flask.height * 0.985, flask.width * 0.36, flask.height * 0.08, 5 * (a.s / 0.6), 0.45).map((g) => (
            <path key={g.k} d={grainPath(g.x, g.y, g.r, g.k)} fill={g.iron ? '#475569' : '#d6b47a'} />
          ))}
        {c.components.some((k) => k.state === 'solid_dissolved') &&
          flaskMl < 70 &&
          heapGrains(46, flask.x + flask.width / 2, flask.y + flask.height * 0.99, flask.width * 0.34, flask.height * 0.05, 4 * (a.s / 0.6), 0, 5).map((g) => (
            <rect key={`s${g.k}`} x={g.x - g.r / 2} y={g.y - g.r / 2} width={g.r} height={g.r} fill="#ffffff" stroke="#94a3b8" strokeWidth={0.8} opacity={smooth(70, 15, flaskMl)} />
          ))}
        {boiling &&
          Array.from({ length: 12 }, (_, k) => {
            const s = (t * 1.2 + rnd(k)) % 1;
            const x = flask.x + flask.width * (0.25 + rnd(k * 4.3) * 0.5);
            const y = lerp(flask.y + flask.height * 0.97, flaskSurface + 4, s);
            return <circle key={k} cx={x} cy={y} r={2.5 + s * 3.5} fill="none" stroke="#fff" strokeWidth={2} opacity={0.9} />;
          })}
        {boiling &&
          Array.from({ length: 7 }, (_, k) => {
            const s = (t * 0.6 + k / 7) % 1;
            const [x, y] = [bulb[0] + Math.sin(t * 2 + k) * 14 * (1 - s), lerp(flaskSurface - 6, a.y(300), s)];
            return <circle key={`v${k}`} cx={x} cy={y} r={10 + s * 4} fill={eth ? '#e0e7ff' : '#f1f5f9'} opacity={0.75 * (1 - s * 0.6)} />;
          })}
      </g>
      {/* vapour over the side-arm, condensing in the condenser */}
      {boiling &&
        Array.from({ length: 16 }, (_, k) => {
          const s = 0.12 + ((t * 0.12 + k / 16) % 1) * 0.86;
          const [x, y] = pathAt(pts, s);
          const condensed = s > 0.36;
          return condensed ? (
            <ellipse key={k} cx={x} cy={y} rx={5} ry={4} fill="#38bdf8" stroke="#0369a1" strokeWidth={0.8} opacity={0.95} />
          ) : (
            <circle key={k} cx={x} cy={y} r={7} fill="#e2e8f0" opacity={0.85} />
          );
        })}
      {/* drips into the receiver */}
      {boiling &&
        Array.from({ length: 2 }, (_, i) => {
          const s = (t * 1.5 + i / 2) % 1;
          const top = pts[pts.length - 1];
          const bot = recv.y + recv.height * (1 - recvLevel);
          return <ellipse key={i} cx={top[0]} cy={lerp(top[1], bot, s * s)} rx={4.5} ry={6.5} fill="#38bdf8" stroke="#0369a1" strokeWidth={0.8} />;
        })}
      <MaskedLiquid a={a} layer="penampung_rongga" maskId="pd-recv" level={recvLevel} color={recvColor} />
      <ArtLayer a={a} id="labu_kaca" />
      <ArtLayer a={a} id="penampung_kaca" />
      {/* thermometer column (drawn inside the art's capillary) */}
      <rect x={a.x(433.5)} y={a.y(62)} width={a.s * 7} height={a.y(200) - a.y(62)} rx={a.s * 3} fill="#eef6fb" />
      <rect x={a.x(434.5)} y={colTop} width={a.s * 5} height={a.y(204) - colTop} rx={a.s * 2.5} fill="#dc2626" />
      {/* readouts */}
      <g>
        <line x1={a.x(456)} y1={a.y(120)} x2={a.x(520)} y2={a.y(95)} stroke="#dc2626" strokeWidth={2.5} />
        <rect x={a.x(520)} y={a.y(60)} width={150} height={58} rx={16} fill="#fff" stroke="#dc2626" strokeWidth={3} filter="url(#soft-shadow)" />
        <text x={a.x(520) + 75} y={a.y(60) + 40} fontSize={30} fontWeight={800} fill="#b91c1c" textAnchor="middle">
          {Math.round(T)} °C
        </text>
      </g>
      <Tag x={kond.x + kond.width * 0.62} y={kond.y + kond.height * 0.32} text="Kondensor (air pendingin)" color="#0369a1" anchor="start" filled={false} />
      <Tag x={flask.x - 16} y={flask.y + flask.height * 0.78} text="Labu didih" color="#0f172a" anchor="end" filled={false} />
      {recvMl > 3 && (
        <Tag
          x={recv.x + recv.width / 2}
          y={recv.y + recv.height + 34}
          text={`Distilat ${Math.round(recvMl)} mL${ds.receiver['C₂H₅OH'] ? ' (etanol)' : ' (air murni)'}`}
          color="#0369a1"
        />
      )}
      {boiling && <Tag x={a.x(720)} y={a.y(300)} text={eth ? 'Uap etanol (78 °C)' : 'Uap air (100 °C)'} color="#6d28d9" anchor="start" />}
      {dry && T > 30 && <Tag x={flask.x + flask.width + 16} y={flask.y + flask.height * 0.95} text="Tidak mendidih, tidak ada uap" color="#b91c1c" anchor="start" />}
      {ds.done && c.components.some((k) => k.state === 'solid_dissolved') && (
        <Tag x={flask.x + flask.width / 2} y={flask.y + flask.height + 40} text="Garam tertinggal di labu" color="#0f766e" />
      )}
    </g>
  );
};

/* -------------------------------------------------------------- Kromatografi */

export const KromatografiRig: React.FC<ApparatusProps> = ({ c, p, box, done }) => {
  const a = useArtFit('pisah-kromatografi', box.x, box.y, box.w, box.h);
  if (!a) return <MissingArt {...box} set="pisah-kromatografi" />;
  const { front, bands } = chromatogram(c, p);
  const paper = a.box(a.layer('kertas'));
  const originY = a.y(800);
  const waterY = a.y(845);
  const topY = a.y(335);
  const run = originY - topY;
  const frontY = waterY - (waterY - topY) * front;
  const cx = paper.x + paper.width / 2;
  const spotFade = bands.length ? 1 - smooth(0.05, 0.5, p) : 1;
  const spot: Record<string, { color: string; r: number; grains?: boolean } | null> = {
    tinta_spidol: { color: '#1e1b2e', r: 12 },
    air_keruh: { color: '#8a5a2b', r: 11, grains: true },
    air_laut_asin: { color: 'rgba(148,163,184,0.35)', r: 11 },
    air_alkohol: null,
    besi_pasir: { color: '#57534e', r: 11, grains: true },
  };
  const sp = spot[c.mixture_id];
  return (
    <g>
      <defs>
        <ArtMask a={a} id="kertas" maskId="pk-paper" />
      </defs>
      <ArtBase a={a} />
      <ArtLayer a={a} id="kertas" />
      <g mask="url(#pk-paper)">
        {/* wet part of the paper */}
        <rect x={paper.x} y={frontY} width={paper.width} height={paper.y + paper.height - frontY} fill="#93c5fd" opacity={0.28} />
        <rect x={paper.x} y={frontY - 2} width={paper.width} height={3} fill="#60a5fa" opacity={0.5} />
        {/* the sample spot */}
        {sp && !sp.grains && <ellipse cx={cx} cy={originY} rx={sp.r * 1.3} ry={sp.r} fill={sp.color} opacity={Math.max(0.15, spotFade)} />}
        {sp?.grains &&
          Array.from({ length: 14 }, (_, k) => (
            <path key={k} d={grainPath(cx + (rnd(k) - 0.5) * 30, originY + (rnd(k * 2) - 0.5) * 16, 4, k)} fill={rnd(k * 5) < 0.5 ? sp.color : '#c8a46a'} />
          ))}
        {/* pigment bands */}
        {bands.map((b, i) => (
          <ellipse
            key={i}
            cx={cx}
            cy={originY - b.pos * run}
            rx={paper.width * 0.36}
            ry={Math.max(8, b.spread * run)}
            fill={b.color}
            opacity={0.25 + 0.6 * smooth(0, 0.2, p)}
          />
        ))}
      </g>
      <ArtLayer a={a} id="pensil" />
      <ArtLayer a={a} id="kaca" />
      {/* markers */}
      <g pointerEvents="none">
        <line x1={paper.x - 40} x2={paper.x} y1={originY} y2={originY} stroke="#334155" strokeWidth={2} strokeDasharray="6 5" />
        <Tag x={paper.x - 46} y={originY} text="Garis awal (totol sampel)" color="#334155" anchor="end" filled={false} />
        {p > 0.05 && (
          <>
            <line x1={paper.x + paper.width} x2={paper.x + paper.width + 40} y1={frontY} y2={frontY} stroke="#2563eb" strokeWidth={2} strokeDasharray="6 5" />
            <Tag x={paper.x + paper.width + 46} y={frontY} text="Batas pelarut" color="#2563eb" anchor="start" filled={false} />
          </>
        )}
        {done &&
          bands.map((b, i) => (
            <g key={i}>
              <line x1={paper.x + paper.width} x2={paper.x + paper.width + 40} y1={originY - b.pos * run} y2={originY - b.pos * run + 40 + i * 6} stroke={b.color} strokeWidth={2.5} />
              <Tag
                x={paper.x + paper.width + 46}
                y={originY - b.pos * run + 44 + i * 6}
                text={`${b.name.replace('Zat warna ', '')} · Rf ${b.rf.toFixed(2).replace('.', ',')}`}
                color={b.color}
                anchor="start"
              />
            </g>
          ))}
        {done && bands.length === 0 && (
          <Tag x={paper.x + paper.width + 46} y={a.y(600)} text={c.mixture_id === 'air_alkohol' ? 'Tidak ada pita warna' : 'Sampel tidak merambat / tak terlihat'} color="#b91c1c" anchor="start" />
        )}
      </g>
    </g>
  );
};

/* ------------------------------------------------------------------ Magnetik */

export const MagnetikRig: React.FC<ApparatusProps> = ({ c, p, t, box }) => {
  const a = useArtFit('pisah-magnet', box.x, box.y, box.w, box.h);
  const kit = useMemo(() => getManifest('alat-kit'), []);
  if (!a) return <MissingArt {...box} set="pisah-magnet" />;
  const m = magnetAt(c, p);
  const dish = a.box(a.layer('rongga'));
  const iron = c.mixture_id === 'besi_pasir';
  // magnet placement: centred over the heap, lowered by m.lower
  const magW = a.s * 420;
  const mcx = dish.x + dish.width / 2;
  const mTop = lerp(a.y(70), a.y(330), m.lower);
  let magnet: React.ReactNode = null;
  let magBottom = mTop;
  let magL = mcx - magW / 2;
  let magR = mcx + magW / 2;
  if (kit) {
    const ml = kit.layers.find((l) => l.id === 'magnet')!;
    const k = magW / ml.bbox[2];
    const km = artMap(kit, mcx - magW / 2 - ml.bbox[0] * k, mTop - ml.bbox[1] * k, kit.width * k);
    const mb = km.box(ml);
    magBottom = mb.y + mb.height * 0.85;
    magL = mb.x;
    magR = mb.x + mb.width;
    magnet = (
      <g>
        {m.lower > 0.4 &&
          [0, 1, 2].map((i) => (
            <path
              key={i}
              d={`M${magL + 10} ${magBottom - 10} C ${magL - 40 - i * 30} ${magBottom + 60 + i * 40}, ${magR + 40 + i * 30} ${magBottom + 60 + i * 40}, ${magR - 10} ${magBottom - 10}`}
              fill="none"
              stroke="#94a3b8"
              strokeWidth={2}
              strokeDasharray="7 7"
              strokeDashoffset={-t * 20}
              opacity={0.6}
            />
          ))}
        <ArtLayer a={km} id="magnet" />
      </g>
    );
  }
  const liquid = c.liquid;
  const grains = iron
    ? heapGrains(64, a.x(600), a.y(600), a.s * 260, a.s * 90, 5.5 * (a.s / 0.75), 1, 11).map((g, k) => {
        const gp = smooth((k / 64) * 0.45, (k / 64) * 0.45 + 0.4, m.lifted);
        const left = k % 2 === 0;
        const tx = (left ? magL + 30 : magR - 30) + (rnd(k * 2.2) - 0.5) * 70;
        const ty = magBottom + 6 + rnd(k * 4.4) * 26;
        const x = lerp(g.x, tx, gp);
        const y = lerp(g.y, ty, gp) - Math.sin(gp * Math.PI) * 60;
        return <path key={k} d={grainPath(x, y, g.r, k)} fill="#3f4652" stroke="#1f2937" strokeWidth={0.6} opacity={gp > 0.02 ? 1 : 0} />;
      })
    : null;
  return (
    <g>
      {iron ? (
        <>
          <ArtBase a={a} />
          <ArtLayer a={a} id="pasir" opacity={smooth(0.05, 0.95, m.lifted)} />
        </>
      ) : (
        <ArtLayer a={a} id="kosong" />
      )}
      {liquid && <MaskedLiquid a={a} layer="rongga" maskId="pm-dish" level={0.75} color={liquid} />}
      {grains}
      {magnet}
      <Tag x={magR + 24} y={mTop + 20} text="Magnet batang" color="#dc2626" anchor="start" filled={false} />
      {iron && m.lifted > 0.6 && <Tag x={magL - 24} y={magBottom + 30} text="Serbuk besi menempel" color="#334155" anchor="end" />}
      {iron && m.lifted > 0.6 && <Tag x={dish.x + dish.width / 2} y={dish.y + dish.height + 40} text="Pasir tertinggal di cawan" color="#92400e" />}
      {!iron && p > 0.4 && <Tag x={dish.x + dish.width / 2} y={dish.y + dish.height + 40} text="Tidak ada yang tertarik magnet" color="#b91c1c" />}
    </g>
  );
};
