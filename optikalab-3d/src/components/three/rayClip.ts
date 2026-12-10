export type P3 = [number, number, number];

/** Liang–Barsky: clip the segment a→b (in x/y) to the box; null when fully outside. */
export function clipSegment(
  a: P3,
  b: P3,
  box: { xMin: number; xMax: number; yMin: number; yMax: number }
): [P3, P3] | null {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  let t0 = 0;
  let t1 = 1;
  const edges: [number, number][] = [
    [-dx, a[0] - box.xMin],
    [dx, box.xMax - a[0]],
    [-dy, a[1] - box.yMin],
    [dy, box.yMax - a[1]],
  ];
  for (const [p, q] of edges) {
    if (Math.abs(p) < 1e-12) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return null;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return null;
      if (r < t1) t1 = r;
    }
  }
  const at = (t: number): P3 => [a[0] + dx * t, a[1] + dy * t, a[2] + (b[2] - a[2]) * t];
  return [at(t0), at(t1)];
}

/** Split a polyline into visible segments inside the box (rays that shoot far off the table are cut). */
export function clipPolyline(
  points: P3[],
  box: { xMin: number; xMax: number; yMin: number; yMax: number }
): [P3, P3][] {
  const out: [P3, P3][] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const seg = clipSegment(points[i], points[i + 1], box);
    if (seg) out.push(seg);
  }
  return out;
}

/**
 * Stop a ray at a screen: from vertex `fromIdx` on, the polyline is cut where it reaches the
 * plane x = screenX travelling in direction `dir` (+1 to the right, −1 to the left).
 */
export function cutAtScreen(points: P3[], fromIdx: number, screenX: number, dir: 1 | -1): P3[] {
  const out: P3[] = points.slice(0, fromIdx + 1);
  for (let i = fromIdx; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const da = (screenX - a[0]) * dir;
    const db = (screenX - b[0]) * dir;
    if (da >= 0 && db < 0) {
      const t = (screenX - a[0]) / (b[0] - a[0]);
      out.push([screenX, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
      return out;
    }
    out.push(b);
  }
  return out;
}
