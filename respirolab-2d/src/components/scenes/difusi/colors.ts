/* Colour helpers shared by the SVG zones and the particle canvas. */

export const C = {
  venous: '#2563eb',
  arterial: '#dc2626',
  rbcDeoxy: '#8e2c5c',
  rbcOxy: '#ef3b3b',
  rbcPale: '#fbc4c4',
  wall: '#f9a8b8',
  wallLine: '#be185d',
  air: '#f0f9ff',
  fluid: '#facc15',
  fluidLine: '#a16207',
  plasma: '#fff8e7',
  tissueBg: '#fff1f2',
  cell: '#fde3c8',
  cellLine: '#c2410c',
  nucleus: '#ddd6fe',
  nucleusLine: '#6d28d9',
  mito: '#fb923c',
  mitoLine: '#9a3412',
  interstitial: '#f0fdfa',
  o2: '#0284c7',
  co2: '#475569',
  ink: '#0f172a',
} as const;

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, t: number): string {
  const k = Math.min(1, Math.max(0, t));
  const A = hex(a);
  const B = hex(b);
  const r = A.map((v, i) => Math.round(v + (B[i] - v) * k));
  return `#${r.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Vessel colour for an oxygenation level 0 (venous) … 1 (arterial). */
export const vesselColor = (v: number) => mix(C.venous, C.arterial, v);

/** Red-blood-cell fill for oxygenation v and haemoglobin (g/dL): low Hb → paler. */
export function rbcColor(v: number, hb: number): string {
  const base = mix(C.rbcDeoxy, C.rbcOxy, v);
  const pale = Math.max(0, Math.min(1, (14 - hb) / 8)) * 0.65;
  return mix(base, C.rbcPale, pale);
}
