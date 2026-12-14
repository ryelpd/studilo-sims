import { PILLAR_IDS, clamp01, type PillarLevels } from '../../../science/pencegahan';

/* Radar geometry for the 6 pillars (axis 0 at the top, clockwise). */

export const axisAngle = (i: number, n = PILLAR_IDS.length) => -Math.PI / 2 + (i * 2 * Math.PI) / n;

export function radarPoint(cx: number, cy: number, R: number, i: number, v: number): [number, number] {
  const a = axisAngle(i);
  return [cx + Math.cos(a) * R * v, cy + Math.sin(a) * R * v];
}

export function radarPolygon(cx: number, cy: number, R: number, values: PillarLevels, min = 0): string {
  return PILLAR_IDS.map((p, i) => radarPoint(cx, cy, R, i, Math.max(min, clamp01(values[p]))).map((n) => n.toFixed(1)).join(',')).join(' ');
}

export const RADAR_RINGS = [0.25, 0.5, 0.75, 1];

export const COLOR_PILLAR = '#2563eb';
export const COLOR_EXPOSURE = '#f97316';

/** Standalone radar SVG markup (for the PNG/print plan card). */
export function radarSvgMarkup(levels: PillarLevels, exposure: PillarLevels, size: number, iconHref: (i: number) => string): string {
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.34;
  const ring = (f: number) => PILLAR_IDS.map((_, i) => radarPoint(cx, cy, R, i, f).join(',')).join(' ');
  const parts: string[] = [];
  for (const f of RADAR_RINGS) parts.push(`<polygon points="${ring(f)}" fill="${f === 1 ? '#f8fafc' : 'none'}" stroke="#cbd5e1" stroke-width="1.5"/>`);
  PILLAR_IDS.forEach((_, i) => {
    const [x, y] = radarPoint(cx, cy, R, i, 1);
    parts.push(`<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#cbd5e1" stroke-width="1.5"/>`);
  });
  parts.push(`<polygon points="${radarPolygon(cx, cy, R, exposure)}" fill="${COLOR_EXPOSURE}" fill-opacity="0.22" stroke="${COLOR_EXPOSURE}" stroke-width="3" stroke-dasharray="8 6"/>`);
  parts.push(`<polygon points="${radarPolygon(cx, cy, R, levels, 0.02)}" fill="${COLOR_PILLAR}" fill-opacity="0.22" stroke="${COLOR_PILLAR}" stroke-width="3.5"/>`);
  PILLAR_IDS.forEach((p, i) => {
    const [x, y] = radarPoint(cx, cy, R, i, clamp01(levels[p]));
    parts.push(`<circle cx="${x}" cy="${y}" r="5" fill="${COLOR_PILLAR}"/>`);
    const [ix, iy] = radarPoint(cx, cy, R, i, 1.32);
    const s = size * 0.13;
    parts.push(`<image href="${iconHref(i)}" x="${ix - s / 2}" y="${iy - s / 2}" width="${s}" height="${s}" preserveAspectRatio="xMidYMid meet"/>`);
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${parts.join('')}</svg>`;
}
