import React, { useMemo } from 'react';
import tubuhJson from '../../../data/layers/tubuh.json';
import { useStage } from '../../canvas/Stage';
import { atBox, every, hitLayer, layerById, layerHref, polyline, type LayerManifest, type Pt } from '../../canvas/layers';
import { illustrationUrl } from '../../canvas/parts';
import type { OrganId } from '../../../data/organs';

/* ============================================================================
 * Respiratory figure built from Nano Banana 3 layers (set "tubuh", see
 * scripts/layers/tubuh.json): body, nasal cavity, pharynx, larynx, trachea,
 * bronchial tree, lungs + pleura, diaphragm, rib cage. Each layer is a
 * transparent image on the same canvas; breathing transforms the lung,
 * bronchus, diaphragm and rib layers. Organ clicks use the layers' alpha masks.
 * ========================================================================== */

export const TUBUH = tubuhJson as LayerManifest;

/** canvas px → world */
export const FIT = { K: 0.676, OX: 228, OY: -44 };
export const toW = (p: Pt): Pt => [FIT.OX + p[0] * FIT.K, FIT.OY + p[1] * FIT.K];

const L = {
  tubuh: layerById(TUBUH, 'tubuh'),
  hidung: layerById(TUBUH, 'hidung'),
  faring: layerById(TUBUH, 'faring'),
  laring: layerById(TUBUH, 'laring'),
  trakea: layerById(TUBUH, 'trakea'),
  bronkus: layerById(TUBUH, 'bronkus'),
  paru: layerById(TUBUH, 'paru'),
  diafragma: layerById(TUBUH, 'diafragma'),
  rusuk: layerById(TUBUH, 'rusuk'),
};
export const BODY_LAYERS = L;

/** Organ → layer used for highlight / hit-testing (alveolus is the magnifier bubble). */
const ORGAN_LAYER: Record<Exclude<OrganId, 'alveolus'>, keyof typeof L> = {
  hidung: 'hidung',
  faring: 'faring',
  laring: 'laring',
  trakea: 'trakea',
  bronkus: 'bronkus',
  pleura: 'paru',
};
const HIT_ORDER: Array<Exclude<OrganId, 'alveolus'>> = ['hidung', 'faring', 'laring', 'trakea', 'bronkus', 'pleura'];

/** Pins (world) where organ callouts attach. */
export const ORGAN_PIN: Record<OrganId, Pt> = {
  hidung: toW([L.hidung.centroid[0], L.hidung.centroid[1]]),
  faring: toW(atBox(L.faring, 0.55, 0.16)),
  laring: toW([L.laring.centroid[0], L.laring.centroid[1]]),
  trakea: toW([L.trakea.centroid[0], L.trakea.centroid[1]]),
  bronkus: toW(atBox(L.bronkus, 0.26, 0.42)),
  pleura: toW(atBox(L.paru, 0.05, 0.6)),
  alveolus: toW(atBox(L.paru, 0.82, 0.62)),
};

/** Alveolus magnifier bubble (world). */
export const BUBBLE = { x: 905, y: 548, r: 64 };

/* ---------- breathing transforms (canvas px) ----------------------------- */

export interface BreathXf {
  rib: number;
  dia: number;
}

const tf = (ox: number, oy: number, sx: number, sy: number, dx = 0, dy = 0) =>
  `translate(${ox + dx} ${oy + dy}) scale(${sx} ${sy}) translate(${-ox} ${-oy})`;

const lungOrigin: Pt = atBox(L.paru, 0.5, 0);
const lungScale = ({ rib, dia }: BreathXf) => ({ sx: 1 + 0.06 * rib, sy: 1 + 0.13 * dia + 0.02 * rib });
const lungTf = (b: BreathXf) => {
  const s = lungScale(b);
  return tf(lungOrigin[0], lungOrigin[1], s.sx, s.sy);
};
const diaOrigin: Pt = atBox(L.diafragma, 0.5, 1);
const diaSy = (dia: number) => 1 - 0.34 * dia;
const diaTf = ({ rib, dia }: BreathXf) => tf(diaOrigin[0], diaOrigin[1], 1 + 0.04 * rib, diaSy(dia));
const ribOrigin: Pt = atBox(L.rusuk, 0.5, 0);
const ribTf = ({ rib }: BreathXf) => tf(ribOrigin[0], ribOrigin[1], 1 + 0.05 * rib, 1 + 0.01 * rib, 0, -16 * rib);

/** World point of a fraction of the rib cage bbox after the rib transform. */
export function ribPointW(fx: number, fy: number, rib: number): Pt {
  const [x, y] = atBox(L.rusuk, fx, fy);
  const sx = 1 + 0.05 * rib;
  const sy = 1 + 0.01 * rib;
  return toW([ribOrigin[0] + (x - ribOrigin[0]) * sx, ribOrigin[1] + (y - ribOrigin[1]) * sy - 16 * rib]);
}
/** World point of a fraction of the diaphragm bbox after flattening. */
export function diaPointW(fx: number, fy: number, dia: number): Pt {
  const [x, y] = atBox(L.diafragma, fx, fy);
  return toW([x, diaOrigin[1] - (diaOrigin[1] - y) * diaSy(dia)]);
}
/** World point of a fraction of the lungs bbox after expansion. */
export function lungPointW(fx: number, fy: number, b: BreathXf): Pt {
  const [x, y] = atBox(L.paru, fx, fy);
  const s = lungScale(b);
  return toW([lungOrigin[0] + (x - lungOrigin[0]) * s.sx, lungOrigin[1] + (y - lungOrigin[1]) * s.sy]);
}

/* ---------- airway path for air particles (world) ------------------------ */

const AIR = (() => {
  const nose = (L.hidung.centerline ?? []).map((p) => [p[0], p[1]] as Pt).sort((a, b) => a[0] - b[0]);
  const throat = (L.faring.centerline ?? []).map((p) => [p[0], p[1]] as Pt).filter((p) => p[1] > nose[nose.length - 1][1] + 10);
  const pipe = (L.trakea.centerline ?? []).map((p) => [p[0], p[1]] as Pt);
  const start: Pt = [nose[0][0] - 170, nose[0][1] + 20];
  const common: Pt[] = [start, ...every(nose, 3), ...every(throat, 4), ...every(pipe, 3)];
  const carina = pipe[pipe.length - 1];
  const right: Pt[] = [...common, [carina[0] - 50, carina[1] + 40], atBox(L.paru, 0.27, 0.5), atBox(L.paru, 0.2, 0.75)];
  const left: Pt[] = [...common, [carina[0] + 55, carina[1] + 38], atBox(L.paru, 0.73, 0.5), atBox(L.paru, 0.8, 0.75)];
  const nostrilFrac = polyline([start, nose[0]]).len / polyline(right).len;
  return { right: polyline(right.map(toW)), left: polyline(left.map(toW)), nostrilFrac };
})();

/** World point at fraction s along the airway into the right (0) or left (1) lung. */
export const airPointW = (s: number, branch: 0 | 1): Pt => (branch === 0 ? AIR.right : AIR.left).at(s);
export const NOSTRIL_S = AIR.nostrilFrac;

/* ---------- the figure --------------------------------------------------- */

export interface LayeredBodyProps {
  rib: number;
  dia: number;
  /** rib cage opacity (0 hides) */
  ribs?: number;
  /** intercostal contraction 0…1 (red glow on the rib cage) */
  intercostal?: number;
  /** diaphragm contraction glow 0…1 */
  diaGlow?: number;
  selected?: OrganId | null;
  hovered?: OrganId | null;
  onPick?: (id: OrganId) => void;
  onHover?: (id: OrganId | null) => void;
  bubble?: boolean;
}

const glow = (c: string, k = 1) => `drop-shadow(0 0 ${10 * k}px ${c}) drop-shadow(0 0 ${3 * k}px ${c})`;

export const LayeredBody: React.FC<LayeredBodyProps> = ({ rib, dia, ribs = 0, intercostal = 0, diaGlow = 0, selected = null, hovered = null, onPick, onHover, bubble = false }) => {
  const map = useStage();
  const b = { rib, dia };
  const lt = lungTf(b);
  const organOf = (layer: keyof typeof L): OrganId | null => (Object.keys(ORGAN_LAYER) as Array<keyof typeof ORGAN_LAYER>).find((k) => ORGAN_LAYER[k] === layer) ?? null;
  const style = (layer: keyof typeof L): React.CSSProperties | undefined => {
    const o = organOf(layer);
    if (!o) return undefined;
    const active = selected === o || hovered === o;
    return {
      opacity: selected && selected !== o ? 0.4 : 1,
      filter: active ? glow(selected === o ? '#f59e0b' : '#38bdf8') : undefined,
      transition: 'opacity 200ms',
    };
  };
  const img = (k: keyof typeof L, transform?: string, extra?: React.CSSProperties) => {
    const l = L[k];
    return (
      <image
        href={layerHref(TUBUH, l)}
        x={l.bbox[0]}
        y={l.bbox[1]}
        width={l.bbox[2]}
        height={l.bbox[3]}
        transform={transform}
        style={{ ...style(k), ...extra }}
        preserveAspectRatio="none"
      />
    );
  };

  // hit-testing on the alpha masks
  const hitAt = (e: React.PointerEvent | React.MouseEvent): OrganId | null => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement;
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    const [wx, wy] = map.toWorld(e.clientX - r.left, e.clientY - r.top);
    const cx = (wx - FIT.OX) / FIT.K;
    const cy = (wy - FIT.OY) / FIT.K;
    for (const o of HIT_ORDER) if (hitLayer(TUBUH, L[ORGAN_LAYER[o]], cx, cy)) return o;
    return null;
  };

  const bubbleClip = useMemo(() => `bubble-clip-${Math.round(BUBBLE.x)}`, []);

  return (
    <g>
      <g transform={`translate(${FIT.OX} ${FIT.OY}) scale(${FIT.K})`}>
        {img('tubuh')}
        {img('paru', lt)}
        {img('bronkus', lt)}
        {img('diafragma', diaTf(b), diaGlow > 0.05 ? { filter: glow('#e11d48', diaGlow) } : undefined)}
        {img('trakea')}
        {img('laring')}
        {img('faring')}
        {img('hidung')}
        {ribs > 0 && img('rusuk', ribTf(b), { opacity: ribs, filter: intercostal > 0.05 ? glow('#e11d48', intercostal) : undefined })}
        {onPick && (
          <rect
            x={L.tubuh.bbox[0]}
            y={L.tubuh.bbox[1]}
            width={L.tubuh.bbox[2]}
            height={L.tubuh.bbox[3]}
            fill="transparent"
            style={{ cursor: hovered ? 'pointer' : 'default' }}
            onPointerMove={(e) => {
              const o = hitAt(e);
              if (o !== hovered) onHover?.(o);
            }}
            onPointerLeave={() => onHover?.(null)}
            onClick={(e) => {
              const o = hitAt(e);
              if (o) onPick(o);
            }}
          />
        )}
      </g>

      {bubble && (
        <g
          style={{ cursor: onPick ? 'pointer' : undefined, opacity: selected && selected !== 'alveolus' ? 0.45 : 1, filter: selected === 'alveolus' || hovered === 'alveolus' ? glow('#e11d48') : undefined }}
          onClick={() => onPick?.('alveolus')}
          onPointerEnter={() => onHover?.('alveolus')}
          onPointerLeave={() => onHover?.(null)}
        >
          <line x1={ORGAN_PIN.alveolus[0]} y1={ORGAN_PIN.alveolus[1]} x2={BUBBLE.x - BUBBLE.r * 0.7} y2={BUBBLE.y + BUBBLE.r * 0.7} stroke="#e11d48" strokeWidth={2.5} strokeDasharray="7 6" />
          <circle cx={ORGAN_PIN.alveolus[0]} cy={ORGAN_PIN.alveolus[1]} r={6} fill="#e11d48" stroke="#fff" strokeWidth={2} />
          <defs>
            <clipPath id={bubbleClip}>
              <circle cx={BUBBLE.x} cy={BUBBLE.y} r={BUBBLE.r} />
            </clipPath>
          </defs>
          <circle cx={BUBBLE.x} cy={BUBBLE.y} r={BUBBLE.r + 4} fill="#fff" filter="url(#soft-shadow)" />
          <image href={illustrationUrl('alveolus')} x={BUBBLE.x - BUBBLE.r * 1.55} y={BUBBLE.y - BUBBLE.r * 1.25} width={BUBBLE.r * 3.1} height={BUBBLE.r * 2.33} clipPath={`url(#${bubbleClip})`} preserveAspectRatio="xMidYMid slice" />
          <circle cx={BUBBLE.x} cy={BUBBLE.y} r={BUBBLE.r} fill="none" stroke="#e11d48" strokeWidth={4} />
        </g>
      )}
    </g>
  );
};

