import { DENAH_D, DENAH_W, KUAS, SEMUA_KUAS, jembatanDi, type Garis, type KuasId, type Titik } from '../../math/rumah';

/* The strokes of the child's map, painted on any canvas: grass below, then rivers, then roads and bridges. */

const URUT: KuasId[] = [...SEMUA_KUAS].reverse();
const acak = (i: number) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
/** `P` px per unit, `x0`/`y0` the top left corner of the paper. */
export function lukisDenah(g: CanvasRenderingContext2D, garis: Garis[], P: number, x0 = 0, y0 = 0) {
  const px = ([x, z]: Titik): [number, number] => [x0 + (x + DENAH_W / 2) * P, y0 + (z + DENAH_D / 2) * P];
  const jalur = (t: Titik[]) => {
    const q = t.map(px);
    g.beginPath();
    g.moveTo(...q[0]);
    for (let i = 1; i < q.length - 1; i++) g.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
    g.lineTo(...q[q.length - 1]);
  };
  const gores = (t: Titik[], w: number, c: string, putus: number[] = [], geser = 0) => {
    jalur(t);
    g.lineWidth = w * P;
    g.strokeStyle = c;
    g.setLineDash(putus.map((v) => v * P));
    g.lineDashOffset = geser * P;
    g.stroke();
    g.setLineDash([]);
  };
  g.save();
  g.beginPath();
  g.rect(x0, y0, DENAH_W * P, DENAH_D * P);
  g.clip();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (const k of URUT) {
    const isi = garis.filter((s) => s.kuas === k);
    const { lebar, warna } = KUAS[k];
    // edges of all strokes first, so that crossings flow into one another
    const tepi = { jalan: '#6d737b', sungai: '#3f97cc', rumput: '#74b04e' }[k];
    isi.forEach((s) => gores(s.t, lebar + 0.09, tepi));
    isi.forEach((s) => gores(s.t, lebar, warna));
    if (k === 'jalan') { g.lineCap = 'butt'; isi.forEach((s) => gores(s.t, 0.055, '#ffffff', [0.26, 0.2])); g.lineCap = 'round'; }
    if (k === 'sungai') isi.forEach((s) => { gores(s.t, 0.045, 'rgba(255,255,255,.75)', [0.3, 0.5]); gores(s.t.map(([x, z]): Titik => [x + 0.05, z + 0.17]), 0.035, 'rgba(255,255,255,.55)', [0.2, 0.62], 0.3); });
    if (k === 'rumput') isi.forEach((s, n) => s.t.forEach((t, i) => [0, 1, 2].forEach((q) => {
      const a = n * 97 + i * 7 + q;
      const [x, y] = px([t[0] + (acak(a) - 0.5) * lebar * 0.75, t[1] + (acak(a + 0.5) - 0.5) * lebar * 0.75]);
      g.beginPath();
      for (const v of [-0.045, 0, 0.045]) { g.moveTo(x, y); g.lineTo(x + v * P, y - 0.1 * P); }
      g.lineWidth = 0.022 * P;
      g.strokeStyle = '#4f8f35';
      g.stroke();
    })));
  }
  for (const { p, sudut } of jembatanDi(garis)) {
    g.save();
    g.translate(...px(p));
    g.rotate(sudut);
    g.fillStyle = '#c98f58';
    g.fillRect(-0.55 * P, -0.38 * P, 1.1 * P, 0.76 * P);
    g.fillStyle = '#a9713d';
    for (let i = 0; i < 7; i++) g.fillRect((-0.55 + i * 0.172) * P, -0.38 * P, 0.022 * P, 0.76 * P);
    g.fillStyle = '#8a5a34';
    for (const v of [-0.43, 0.35]) g.fillRect(-0.6 * P, v * P, 1.2 * P, 0.08 * P);
    g.restore();
  }
  g.restore();
}
