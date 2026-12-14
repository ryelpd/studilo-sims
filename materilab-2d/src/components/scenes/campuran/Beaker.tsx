import React from 'react';
import { ArtLayer, ArtMask } from '../../canvas/art';
import { MAT_IDS, PROPS, type Cfg, type MatId, type Profile, type TyndallResult } from '../../../math/campuran';
import { MATS } from '../../../data/campuran';
import { BEAKER, GELAS, M_KIT, colHeight, placePoint } from './layout';
import { cloudFill, css, layerFill, mainFill, sedimentFill, turbidity } from './look';

/* ============================================================================
 * The 400 mL beaker (Nano Banana art: cavity mask `rongga` + glass `kaca`)
 * with vector contents clipped to the cavity: liquid phases, clouds of
 * suspended particles, sediment, an oil layer, the Tyndall beam and the
 * stirring rod (art).
 * ========================================================================== */

const rand = (k: number) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** column fraction → world y */
export const yOfFrac = (pf: Profile, f: number) => BEAKER.bottom - f * colHeight(pf.columnMl);

const SPECK: Partial<Record<MatId, { r: number; v: number; n: number; sq?: boolean }>> = {
  pasir: { r: 3.6, v: 0.9, n: 22 },
  kopi: { r: 2.8, v: 0.22, n: 26 },
  tepung: { r: 2.0, v: 0.05, n: 24 },
  garam: { r: 3.0, v: 0.7, n: 14, sq: true },
  gula: { r: 2.8, v: 0.6, n: 14, sq: true },
  minyak: { r: 7, v: 0.35, n: 28 },
  sirup: { r: 6, v: 0.3, n: 12 },
  susu: { r: 6, v: 0.3, n: 12 },
};

const SED_DOT: Record<MatId, string> = {
  garam: '#cbd5e1',
  gula: '#e2e8f0',
  sirup: '#991b1b',
  kopi: '#2b1608',
  pasir: '#9a7440',
  minyak: '#a16207',
  susu: '#e2e8f0',
  tepung: '#cfc4a6',
};

export interface BeakerProps {
  cfg: Cfg;
  pf: Profile;
  t: number;
  stirring: boolean;
  /** stirring phase (rad) */
  stirPhase: number;
  laser: { h: number; result: TyndallResult } | null;
}

export const BeakerDefs: React.FC = () => (
  <>
    <ArtMask a={GELAS} id="rongga" maskId="cmp-rongga" />
    {MAT_IDS.map((id) => (
      <pattern key={id} id={`cmp-sed-${id}`} width={16} height={12} patternUnits="userSpaceOnUse">
        <rect width={16} height={12} fill={css(sedimentFill(id))} />
        <circle cx={3} cy={3} r={id === 'pasir' ? 1.8 : 1.3} fill={SED_DOT[id]} />
        <circle cx={11} cy={8} r={id === 'pasir' ? 1.6 : 1.1} fill={SED_DOT[id]} />
        <circle cx={13} cy={2} r={0.9} fill={SED_DOT[id]} opacity={0.7} />
        <circle cx={6} cy={10} r={0.9} fill={SED_DOT[id]} opacity={0.7} />
      </pattern>
    ))}
    <linearGradient id="cmp-turbid" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stopColor="#94a3b8" stopOpacity={0.45} />
      <stop offset="0.22" stopColor="#94a3b8" stopOpacity={0.08} />
      <stop offset="0.6" stopColor="#ffffff" stopOpacity={0.1} />
      <stop offset="1" stopColor="#94a3b8" stopOpacity={0.5} />
    </linearGradient>
    <filter id="cmp-beam-blur" x="-10%" y="-200%" width="120%" height="500%">
      <feGaussianBlur stdDeviation={4} />
    </filter>
    <filter id="cmp-scatter-blur" x="-30%" y="-100%" width="160%" height="300%">
      <feGaussianBlur stdDeviation={9} />
    </filter>
  </>
);

export const Beaker: React.FC<BeakerProps> = ({ cfg, pf, t, stirring, stirPhase, laser }) => {
  const L = BEAKER.left;
  const R = BEAKER.right;
  const W = R - L;
  const y = (f: number) => yOfFrac(pf, f);
  const surface = y(1);
  const main = mainFill(cfg.medium, pf);

  // sediment parts, fastest-settling at the bottom
  const parts = [...pf.sediment.parts].sort((a, b) => PROPS[a.id][cfg.medium].tau - PROPS[b.id][cfg.medium].tau);
  let acc = 0;
  const sedBands = parts.map((p) => {
    const f0 = acc / pf.columnMl;
    acc += p.ml;
    return { id: p.id, y0: y(f0), y1: y(acc / pf.columnMl) };
  });
  const sedTop = y(pf.sediment.y1);
  const mound = Math.min(12, (BEAKER.bottom - sedTop) * 0.35);

  return (
    <g>
      {/* contents, clipped to the cavity of the beaker art */}
      <g mask="url(#cmp-rongga)">
        {/* main phase */}
        <rect x={L - 10} y={y(pf.main.y1)} width={W + 20} height={y(pf.main.y0) - y(pf.main.y1) + 1} fill={css(main)} />
        {/* soft inner shading so opaque (milky) liquids read against the white page */}
        {turbidity(pf) > 0.05 && (
          <rect x={L - 10} y={y(pf.main.y1)} width={W + 20} height={y(pf.main.y0) - y(pf.main.y1) + 1} fill="url(#cmp-turbid)" opacity={turbidity(pf)} />
        )}
        {/* separate liquid layers */}
        {pf.bottomLayer.ids.length > 0 && (
          <rect x={L - 10} y={y(pf.bottomLayer.y1)} width={W + 20} height={y(pf.bottomLayer.y0) - y(pf.bottomLayer.y1) + 1} fill={css(layerFill(pf.bottomLayer.ids))} />
        )}
        {pf.topLayer.ids.length > 0 && (
          <g>
            <rect x={L - 10} y={y(1)} width={W + 20} height={y(pf.topLayer.y0) - y(1) + 1} fill={css(layerFill(pf.topLayer.ids))} />
            <line x1={L - 10} x2={R + 10} y1={y(pf.topLayer.y0)} y2={y(pf.topLayer.y0)} stroke="#a16207" strokeWidth={2} opacity={0.6} />
          </g>
        )}
        {/* clouds of suspended coarse particles */}
        {pf.clouds.map((c) => {
          const f = cloudFill(c);
          const top = y(c.y1);
          const bot = y(c.y0);
          const gid = `cmp-cloud-${c.id}`;
          const sp = SPECK[c.id];
          const n = sp ? Math.round(sp.n * Math.min(1, 0.35 + f.a)) : 0;
          return (
            <g key={c.id}>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={css({ c: f.c, a: 1 })} stopOpacity={c.arah === 'endap' ? 0 : f.a} />
                  <stop offset={c.arah === 'endap' ? 0.18 : 0.82} stopColor={css({ c: f.c, a: 1 })} stopOpacity={f.a} />
                  <stop offset="1" stopColor={css({ c: f.c, a: 1 })} stopOpacity={c.arah === 'endap' ? f.a : 0} />
                </linearGradient>
              </defs>
              <rect x={L - 10} y={top} width={W + 20} height={Math.max(1, bot - top)} fill={`url(#${gid})`} opacity={c.cairan ? 0.45 : 1} />
              {sp &&
                Array.from({ length: n }, (_, k) => {
                  const ph = rand(k * 3.7 + c.id.length * 11);
                  const dir = c.arah === 'endap' ? 1 : -1;
                  const fr = (((ph + t * sp.v * 0.12 * dir) % 1) + 1) % 1;
                  const sx = stirring ? Math.sin(t * 5 + k) * W * 0.3 : Math.sin(t * 0.6 + k * 2) * 4;
                  const px = L + 14 + rand(k * 9.1 + 2) * (W - 28) + sx * (0.4 + rand(k) * 0.6);
                  const py = top + fr * (bot - top);
                  const r = sp.r * (0.7 + rand(k * 5.3) * 0.6);
                  const col = c.cairan ? css(layerFill([c.id])) : css({ c: MATS[c.id].sediment, a: 1 });
                  const stroke = c.id === 'kopi' ? '#2b1608' : c.id === 'minyak' ? '#a16207' : c.id === 'sirup' ? '#991b1b' : '#94a3b8';
                  return sp.sq ? (
                    <rect key={k} x={px - r} y={py - r} width={r * 2} height={r * 2} fill={col} stroke={stroke} strokeWidth={0.8} transform={`rotate(${ph * 90} ${px} ${py})`} />
                  ) : (
                    <circle key={k} cx={px} cy={py} r={r} fill={col} stroke={stroke} strokeWidth={c.cairan ? 1.2 : 0.6} opacity={c.cairan ? 0.95 : 0.9} />
                  );
                })}
            </g>
          );
        })}
        {/* sediment */}
        {sedBands.map((b, i) => {
          const topMost = i === sedBands.length - 1;
          const m = topMost ? mound : 0;
          const d = `M${L - 10} ${b.y0 + 2} L${L - 10} ${b.y1 + m * 0.6} Q${(L + R) / 2} ${b.y1 - m * 1.4} ${R + 10} ${b.y1 + m * 0.6} L${R + 10} ${b.y0 + 2} Z`;
          return <path key={b.id} d={d} fill={`url(#cmp-sed-${b.id})`} stroke={SED_DOT[b.id]} strokeWidth={topMost ? 1.5 : 0.8} />;
        })}
        {/* liquid surface */}
        <ellipse cx={(L + R) / 2} cy={surface} rx={W / 2 + 6} ry={9} fill="#ffffff" opacity={0.28} />
        <line x1={L - 10} x2={R + 10} y1={surface} y2={surface} stroke={cfg.medium === 'minyak' || pf.topLayer.ids.length ? '#a16207' : '#38bdf8'} strokeWidth={2.5} opacity={0.75} />
        {/* stirring swirl */}
        {stirring &&
          [0, 1, 2].map((k) => {
            const yy = surface + (y(pf.main.y0) - surface) * (0.25 + k * 0.25);
            const off = Math.sin(stirPhase + k * 1.3) * W * 0.18;
            return (
              <path
                key={k}
                d={`M${L + W * 0.2 + off} ${yy} Q${(L + R) / 2 + off} ${yy + 16} ${R - W * 0.2 + off} ${yy}`}
                fill="none"
                stroke="#ffffff"
                strokeWidth={3}
                strokeLinecap="round"
                opacity={0.55}
              />
            );
          })}
        {/* Tyndall beam inside the liquid */}
        {laser && <BeamInside pf={pf} h={laser.h} r={laser.result} t={t} />}
      </g>

      {/* stirring rod (art), drawn inside the glass */}
      <StirRod pf={pf} stirring={stirring} phase={stirPhase} />

      {/* glass outline + highlights over the contents */}
      <ArtLayer a={GELAS} id="kaca" />
    </g>
  );
};

const BeamInside: React.FC<{ pf: Profile; h: number; r: TyndallResult; t: number }> = ({ pf, h, r, t }) => {
  const by = yOfFrac(pf, h);
  const L = BEAKER.left;
  const R = BEAKER.right;
  const W = R - L;
  const end = Math.max(0.0005, r.transmit);
  const grad = 'cmp-beam-grad';
  const glow = r.verdict === 'koloid' ? 0.35 + r.glow * 0.65 : r.verdict === 'suspensi' ? 0.25 + r.block * 0.4 : 0.035;
  const flicker = 0.92 + Math.sin(t * 23) * 0.04;
  return (
    <g pointerEvents="none">
      <defs>
        <linearGradient id={grad} x1={L} x2={R} y1={0} y2={0} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff2d2d" stopOpacity={glow * flicker} />
          <stop offset="1" stopColor="#ff2d2d" stopOpacity={glow * flicker * end} />
        </linearGradient>
      </defs>
      {r.verdict === 'koloid' && (
        <>
          <rect x={L} y={by - 9} width={W} height={18} fill={`url(#${grad})`} filter="url(#cmp-beam-blur)" />
          <rect x={L} y={by - 2.2} width={W} height={4.4} fill={`url(#${grad})`} />
        </>
      )}
      {r.verdict === 'suspensi' && (
        <>
          {/* diffuse, uneven scattering that dies out quickly */}
          <ellipse cx={L + W * 0.16} cy={by} rx={W * 0.22} ry={26 + r.block * 20} fill="#ff4d4d" opacity={0.18 + r.block * 0.25} filter="url(#cmp-scatter-blur)" />
          {Array.from({ length: 16 }, (_, k) => {
            const u = rand(k * 4.1) ** 1.6;
            const a = Math.exp(-u * 4) * (0.5 + 0.5 * Math.sin(t * 9 + k * 2.3));
            return <circle key={k} cx={L + 8 + u * W * 0.8} cy={by + (rand(k * 7.7) - 0.5) * 40} r={2 + rand(k) * 2.4} fill="#ff6b6b" opacity={a * 0.9} />;
          })}
          <rect x={L} y={by - 2} width={W} height={4} fill={`url(#${grad})`} opacity={0.6} />
        </>
      )}
      {r.verdict === 'larutan' && <rect x={L} y={by - 1} width={W} height={2} fill={`url(#${grad})`} />}
    </g>
  );
};

/** pengaduk: rests against the right wall, sweeps left–right while stirring */
const StirRod: React.FC<{ pf: Profile; stirring: boolean; phase: number }> = ({ stirring, phase }) => {
  const k = 0.9;
  const W = BEAKER.right - BEAKER.left;
  const bx = stirring ? BEAKER.cx + Math.sin(phase) * W * 0.3 : BEAKER.right - 46;
  const byy = BEAKER.bottom - 10;
  const ang = stirring ? Math.cos(phase) * 8 + 3 : 9;
  // rod bbox in kit canvas: [743,113,44,460] → bottom-centre (765, 570)
  const a = placePoint(M_KIT, 765, 570, bx, byy, k);
  return (
    <g transform={`rotate(${ang} ${bx} ${byy})`} pointerEvents="none">
      <ArtLayer a={a} id="pengaduk" />
    </g>
  );
};
