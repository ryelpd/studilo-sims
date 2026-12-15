import React, { useId, useMemo, useRef, useState } from 'react';
import { ArtLayer, ArtMask, artMap, getManifest, type ArtMap } from '../canvas/art';
import { useFrame } from '../canvas/Stage';

/* ============================================================================
 * Glassware with contents. The glass is Nano Banana art (set with layers
 * `rongga` = inner cavity mask, `kaca` = glass + highlights, optional extras
 * such as `keran` on the burette or `tutup` on the calorimeter); everything
 * inside is clipped to the cavity so it takes the real shape of the art:
 *  - liquid column (level 0–1 of the cavity height) with a meniscus line,
 *  - optional precipitate settling at the bottom,
 *  - optional gas bubbles rising from the bottom (or from `bubbleFrom`),
 *  - `children` rendered inside the cavity (particles, solids, molecules).
 * Place with world top-left (x, y) and width `w`; `vesselGeom` gives the
 * cavity rectangle and liquid surface for placing things around it.
 * ========================================================================== */

export type VesselKind = 'gelas-kimia' | 'erlenmeyer' | 'tabung' | 'buret' | 'kalorimeter';

export interface VesselGeom {
  a: ArtMap;
  /** cavity rect in world units */
  cav: { x: number; y: number; w: number; h: number };
  /** world y of the liquid surface for a level 0–1 */
  surface: (level: number) => number;
  /** overall height (world) of the art canvas */
  height: number;
}

export function vesselGeom(kind: VesselKind, x: number, y: number, w: number): VesselGeom | null {
  const m = getManifest(kind);
  if (!m) return null;
  const a = artMap(m, x, y, w);
  const b = a.box(a.layer('rongga'));
  const cav = { x: b.x, y: b.y, w: b.width, h: b.height };
  return { a, cav, surface: (lv) => cav.y + cav.h * (1 - Math.min(1, Math.max(0, lv))), height: m.height * a.s };
}

export interface VesselProps {
  kind: VesselKind;
  x: number;
  y: number;
  w: number;
  /** liquid level 0–1 of the cavity height (0 = empty) */
  level?: number;
  /** liquid colour */
  color?: string;
  /** liquid opacity (0.2 water-like … 0.95 opaque) */
  opacity?: number;
  /** precipitate: amount 0–1 (fraction of a full bottom layer) and colour */
  precipitate?: { amount: number; color: string };
  /** gas bubbles per second (0 = none) */
  bubbles?: number;
  bubbleColor?: string;
  /** cloudiness 0–1 (suspension / fresh precipitate) */
  cloudy?: number;
  /** condensation droplets on the outside (endothermic, cold) 0–1 */
  frost?: number;
  /** render extra art layers on top of the glass (e.g. ['tutup']) */
  extras?: string[];
  onClick?: () => void;
  children?: React.ReactNode;
  /** content drawn behind the glass but NOT clipped (e.g. a stand) */
  behind?: React.ReactNode;
}

const rnd = (k: number) => {
  const v = Math.sin(k * 12.9898 + 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export const Vessel: React.FC<VesselProps> = ({ kind, x, y, w, level = 0, color = '#cfe8ff', opacity = 0.55, precipitate, bubbles = 0, bubbleColor = '#ffffff', cloudy = 0, frost = 0, extras, onClick, children, behind }) => {
  const g = useMemo(() => vesselGeom(kind, x, y, w), [kind, x, y, w]);
  const uid = useId().replace(/:/g, '');
  const maskId = `cav-${uid}`;
  // bubbles: simple pooled particles, dt-based
  const pool = useRef<Array<{ x: number; y: number; r: number; v: number; ph: number }>>([]);
  const acc = useRef(0);
  const [, force] = useState(0);
  useFrame(
    (dt) => {
      if (!g) return;
      const surf = g.surface(level);
      const p = pool.current;
      acc.current += dt * bubbles;
      while (acc.current >= 1 && p.length < 160) {
        acc.current -= 1;
        const k = Math.random();
        p.push({ x: g.cav.x + g.cav.w * (0.18 + 0.64 * k), y: g.cav.y + g.cav.h - 6, r: 2 + Math.random() * 4.5 * (w / 200), v: 60 + Math.random() * 80, ph: Math.random() * 6 });
      }
      for (const b of p) {
        b.y -= b.v * dt;
        b.v += 40 * dt;
        b.ph += dt * 6;
      }
      pool.current = p.filter((b) => b.y > surf + b.r);
      force((n) => (n + 1) % 1e6);
    },
    bubbles > 0 || pool.current.length > 0,
  );
  if (!g) return null;
  const { a, cav } = g;
  const surf = g.surface(level);
  const precH = precipitate ? Math.max(0, Math.min(1, precipitate.amount)) * cav.h * 0.16 : 0;
  return (
    <g onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined}>
      <defs>
        <ArtMask a={a} id="rongga" maskId={maskId} />
      </defs>
      {behind}
      <g mask={`url(#${maskId})`}>
        {level > 0 && (
          <>
            <rect x={cav.x - 4} y={surf} width={cav.w + 8} height={cav.y + cav.h - surf + 4} fill={color} opacity={opacity} />
            {cloudy > 0 && <rect x={cav.x - 4} y={surf} width={cav.w + 8} height={cav.y + cav.h - surf + 4} fill="#f8fafc" opacity={cloudy * 0.55} />}
            <rect x={cav.x - 4} y={surf - 1.5} width={cav.w + 8} height={3.5} fill={color} opacity={Math.min(1, opacity + 0.25)} />
            <rect x={cav.x - 4} y={surf + 2} width={cav.w + 8} height={2} fill="#ffffff" opacity={0.35} />
          </>
        )}
        {precH > 0 && (
          <g>
            <rect x={cav.x - 4} y={cav.y + cav.h - precH} width={cav.w + 8} height={precH + 4} fill={precipitate!.color} />
            {Array.from({ length: 40 }, (_, i) => (
              <circle key={i} cx={cav.x + rnd(i) * cav.w} cy={cav.y + cav.h - rnd(i + 50) * precH} r={1.2 + rnd(i + 90) * 1.8} fill="#000" opacity={0.12} />
            ))}
          </g>
        )}
        {pool.current.map((b, i) => (
          <circle key={i} cx={b.x + Math.sin(b.ph) * 1.6} cy={b.y} r={b.r} fill={bubbleColor} fillOpacity={0.35} stroke="#ffffff" strokeOpacity={0.9} strokeWidth={1} />
        ))}
        {children}
      </g>
      <ArtLayer a={a} id="kaca" />
      {extras?.map((id) => <ArtLayer key={id} a={a} id={id} />)}
      {frost > 0 &&
        Array.from({ length: Math.round(46 * frost) }, (_, i) => (
          <ellipse key={i} cx={cav.x + rnd(i + 7) * cav.w} cy={cav.y + cav.h * (0.15 + 0.85 * rnd(i + 31))} rx={2 + rnd(i) * 2.5} ry={2.6 + rnd(i + 3) * 3} fill="#e0f2fe" stroke="#94a3b8" strokeWidth={0.6} opacity={0.85} />
        ))}
    </g>
  );
};
