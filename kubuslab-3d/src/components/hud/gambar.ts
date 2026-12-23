import { N, type Kubus, type P3, type TampakId, TAMPAK, tampak } from '../../math/kubus';

/* Small vector drawings worked out from the cubes: a solid seen from its corner, and the three views. */

const gelap = (h: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(k < 0 ? parseInt(h.slice(i, i + 2), 16) * (1 + k) : parseInt(h.slice(i, i + 2), 16) + (255 - parseInt(h.slice(i, i + 2), 16)) * k).toString(16).padStart(2, '0')).join('')}`;
const url = (s: string) => `data:image/svg+xml,${encodeURIComponent(s)}`;
/** Seen from the front right and above. */
export function gambarBangun(ps: P3[], warna: string | ((p: P3) => string)): string {
  const [C, S] = [Math.cos(Math.PI / 6), 0.5];
  const xy = (x: number, y: number, z: number): [number, number] => [(x - z) * C, (x + z) * S - y];
  const sudut = ps.flatMap(([x, y, z]) => [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1], [0, 1, 0], [1, 1, 1], [1, 1, 0], [0, 1, 1]].map(([a, b, c]) => xy(x + a, y + b, z + c)));
  if (!sudut.length) return url('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>');
  const [x0, y0] = [Math.min(...sudut.map((q) => q[0])), Math.min(...sudut.map((q) => q[1]))];
  const [w, h] = [Math.max(...sudut.map((q) => q[0])) - x0, Math.max(...sudut.map((q) => q[1])) - y0];
  const isi = [...ps].sort((p, q) => p[0] + p[1] + p[2] - (q[0] + q[1] + q[2])).map((p) => {
    const c = typeof warna === 'string' ? warna : warna(p);
    const muka = (k: number[][], w2: string) => `<path d="M${k.map(([a, b, d]) => xy(p[0] + a, p[1] + b, p[2] + d).map((v) => v.toFixed(2)).join(' ')).join('L')}Z" fill="${w2}"/>`;
    return muka([[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]], gelap(c, 0.32)) + muka([[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], c) + muka([[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]], gelap(c, -0.22));
  }).join('');
  return url(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * 60)}" height="${Math.round(h * 60)}" viewBox="${(x0 - 0.1).toFixed(2)} ${(y0 - 0.1).toFixed(2)} ${(w + 0.2).toFixed(2)} ${(h + 0.2).toFixed(2)}"><g stroke="#fff" stroke-width=".07" stroke-linejoin="round">${isi}</g></svg>`);
}

/** One view on a canvas: squares of side `l` from (x, y). A step in depth gets a thicker line. */
export function lukisTampak(g: CanvasRenderingContext2D, ks: Kubus[], t: TampakId, x: number, y: number, l: number, sorot?: { k: number; b: number } | null) {
  const v = tampak(ks, t);
  const s = t === 'depan' ? 2 : t === 'atas' ? 1 : 0;
  const dalam = (b: number, k: number) => v[b]?.[k]?.p[s] ?? -1;
  for (let b = 0; b < N; b++) for (let k = 0; k < N; k++) { g.fillStyle = v[b][k] ? TAMPAK[t].warna : (b + k) % 2 ? '#eef1f5' : '#f8f9fb'; g.fillRect(x + k * l, y + b * l, l, l); }
  g.lineCap = 'square';
  for (let b = 0; b <= N; b++)
    for (let k = 0; k <= N; k++) {
      for (const [a, c, dx, dy, ada] of [[dalam(b, k), dalam(b, k - 1), 0, 1, b < N], [dalam(b, k), dalam(b - 1, k), 1, 0, k < N]] as const) {
        if (!ada) continue;
        const isi = a >= 0 || c >= 0;
        g.strokeStyle = !isi ? '#c5ccd6' : a !== c ? '#222d3d' : 'rgba(255,255,255,0.85)';
        g.lineWidth = l * (!isi ? 0.03 : a !== c ? 0.085 : 0.045);
        g.beginPath();
        g.moveTo(x + k * l, y + b * l);
        g.lineTo(x + (k + dx) * l, y + (b + dy) * l);
        g.stroke();
      }
    }
  if (sorot) { g.strokeStyle = '#26477d'; g.lineWidth = l * 0.16; g.strokeRect(x + sorot.k * l, y + sorot.b * l, l, l); }
}
