import React from 'react';
import { frc, totalCapacity, type TestId, type Volumes } from '../../../math/spiro';
import { ArtPlaceholder, LayeredArt, findLayer, useArtManifest, type ArtLayer, type ArtManifest, type LayerXf } from './LayeredArt';
import { SPIRO_COLORS } from './Spirogram';
import { HaloText, INK } from './svgUtil';

/* ============================================================================
 * 2B subject: layered Nano Banana 3 art (/assets/layers/spiro-subject/) —
 * a person in profile with visible lungs, mouth at the mouthpiece. The lung
 * layer swells with lung volume and the volume bands (VR / VCE / VT / VCI)
 * are painted on it through an alpha mask of that layer. Without the art a
 * neutral placeholder with a vector volume gauge is shown.
 * ========================================================================== */

export const SUBJECT_ART_ID = 'spiro-subject';
/** world point where the mouth meets the mouthpiece */
export const MOUTH: [number, number] = [250, 264];
const BOX = { x: 44, y: 168, w: 352, h: 598 };

interface Band {
  k: TestId;
  lo: number;
  hi: number;
  label: string;
}

function bandsOf(vol: Volumes): Band[] {
  const R = vol.vr;
  const F = frc(vol);
  const T = F + vol.vt;
  return [
    { k: 'vr', lo: 0, hi: R, label: 'VR' },
    { k: 'vce', lo: R, hi: F, label: 'VCE' },
    { k: 'vt', lo: F, hi: T, label: 'VT' },
    { k: 'vci', lo: T, hi: totalCapacity(vol), label: 'VCI' },
  ];
}

const Defs: React.FC = () => (
  <defs>
    <pattern id="spiro-vr-hatch" width={14} height={14} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width={14} height={14} fill="#ddd6fe" />
      <line x1={0} y1={0} x2={0} y2={14} stroke="#8b5cf6" strokeWidth={5} />
    </pattern>
  </defs>
);

/** Coloured bands from the bottom of a region up to the current lung volume. */
const BandFill: React.FC<{ x: number; w: number; top: number; bot: number; lung: number; vol: Volumes; measured: Partial<Record<TestId, number>>; flashVr: boolean }> = ({
  x,
  w,
  top,
  bot,
  lung,
  vol,
  measured,
  flashVr,
}) => {
  const ktp = totalCapacity(vol);
  const yV = (ml: number) => bot - (ml / ktp) * (bot - top);
  return (
    <>
      {bandsOf(vol).map((b) => {
        if (lung <= b.lo && b.k !== 'vr') return null;
        const hi = b.k === 'vr' ? b.hi : Math.min(b.hi, lung);
        return (
          <rect
            key={b.k}
            x={x}
            y={yV(hi)}
            width={w}
            height={yV(b.lo) - yV(hi)}
            fill={b.k === 'vr' ? 'url(#spiro-vr-hatch)' : SPIRO_COLORS[b.k]}
            opacity={b.k === 'vr' ? (flashVr ? 1 : 0.85) : measured[b.k] !== undefined ? 0.7 : 0.4}
          />
        );
      })}
      <line x1={x} y1={yV(lung)} x2={x + w} y2={yV(lung)} stroke={INK} strokeWidth={3} />
    </>
  );
};

const BandLabels: React.FC<{ x: number; top: number; bot: number; vol: Volumes; measured: Partial<Record<TestId, number>> }> = ({ x, top, bot, vol, measured }) => {
  const ktp = totalCapacity(vol);
  const yV = (ml: number) => bot - (ml / ktp) * (bot - top);
  return (
    <>
      {bandsOf(vol).map((b) => (
        <HaloText key={b.k} x={x} y={yV((b.lo + b.hi) / 2) + 7} size={18} color={b.k === 'vr' || measured[b.k] !== undefined ? SPIRO_COLORS[b.k] : '#94a3b8'}>
          {b.label}
        </HaloText>
      ))}
    </>
  );
};

/** Fit so that the manifest's mouth anchor lands on MOUTH (falls back to contain-fit). */
function placeArt(m: ArtManifest) {
  const s = Math.min(BOX.w / m.w, BOX.h / m.h);
  const mouthKey = Object.keys(m.anchors).find((k) => /mouth|mulut/i.test(k));
  if (mouthKey) {
    const [mx, my] = m.anchors[mouthKey];
    return { s, ox: MOUTH[0] - mx * s, oy: MOUTH[1] - my * s };
  }
  return { s, ox: BOX.x + (BOX.w - m.w * s) / 2, oy: BOX.y + BOX.h - m.h * s };
}

export const SpiroSubject: React.FC<{ lung: number; vol: Volumes; measured: Partial<Record<TestId, number>>; flashVr: boolean }> = ({ lung, vol, measured, flashVr }) => {
  const m = useArtManifest(SUBJECT_ART_ID);
  const ktp = totalCapacity(vol);

  if (m && m !== 'missing') {
    const p = placeArt(m);
    const lungL = findLayer(m, 'lung', 'paru');
    const swell = 0.95 + 0.07 * (lung / ktp);
    const xf = (l: ArtLayer): LayerXf | undefined => (lungL && l.id === lungL.id ? { sx: swell, sy: swell, ox: 0.5, oy: 1 } : undefined);
    // the lung layer in world units (unswollen)
    const lw = lungL ? { x: p.ox + lungL.x * p.s, y: p.oy + lungL.y * p.s, w: lungL.w * p.s, h: lungL.h * p.s } : null;
    return (
      <g pointerEvents="none">
        <Defs />
        <g transform={`translate(${p.ox} ${p.oy}) scale(${p.s})`}>
          {/* identity box: LayeredArt fits m.w × m.h exactly into this box */}
          <LayeredArt manifest={m} box={{ x: 0, y: 0, w: m.w, h: m.h }} xf={xf} />
        </g>
        {lungL && lw && (
          <>
            <mask id="spiro-lung-mask" maskUnits="userSpaceOnUse" style={{ maskType: 'alpha' }}>
              <g transform={`translate(${lw.x + lw.w / 2} ${lw.y + lw.h}) scale(${swell}) translate(${-(lw.x + lw.w / 2)} ${-(lw.y + lw.h)})`}>
                <image href={lungL.href} x={lw.x} y={lw.y} width={lw.w} height={lw.h} preserveAspectRatio="none" />
              </g>
            </mask>
            <g mask="url(#spiro-lung-mask)" opacity={0.8}>
              <BandFill x={lw.x} w={lw.w} top={lw.y + lw.h * (1 - swell)} bot={lw.y + lw.h} lung={lung} vol={vol} measured={measured} flashVr={flashVr} />
            </g>
            <BandLabels x={Math.min(lw.x + lw.w + 8, 360)} top={lw.y} bot={lw.y + lw.h} vol={vol} measured={measured} />
          </>
        )}
      </g>
    );
  }

  // placeholder + vector volume gauge (a chart, not anatomy)
  const g = { x: 150, w: 110, top: 330, bot: 700 };
  return (
    <g pointerEvents="none">
      <Defs />
      <ArtPlaceholder box={BOX} title={m === null ? 'Memuat ilustrasi…' : 'Ilustrasi subjek'} note={m === 'missing' ? '(lapisan Nano Banana 3 belum tersedia)' : undefined}>
        <text x={g.x + g.w / 2} y={g.top - 18} fontSize={19} fontWeight={800} fill={INK} textAnchor="middle">
          Volume paru
        </text>
        <rect x={g.x} y={g.top} width={g.w} height={g.bot - g.top} rx={14} fill="#fff1f2" stroke={INK} strokeWidth={4} />
        <clipPath id="spiro-gauge-clip">
          <rect x={g.x} y={g.top} width={g.w} height={g.bot - g.top} rx={14} />
        </clipPath>
        <g clipPath="url(#spiro-gauge-clip)">
          <BandFill x={g.x} w={g.w} top={g.top} bot={g.bot} lung={lung} vol={vol} measured={measured} flashVr={flashVr} />
        </g>
        <rect x={g.x} y={g.top} width={g.w} height={g.bot - g.top} rx={14} fill="none" stroke={INK} strokeWidth={4} />
        <BandLabels x={g.x + g.w + 12} top={g.top} bot={g.bot} vol={vol} measured={measured} />
      </ArtPlaceholder>
      <HaloText x={BOX.x + BOX.w / 2} y={742} size={18} anchor="middle" color={SPIRO_COLORS.vr}>
        VR: alveolus tak mengempis
      </HaloText>
    </g>
  );
};
