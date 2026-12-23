/* ============================================================================
 * The block robot. Its pose is a pure function of the time since the beat
 * (u, in seconds): the sound falls on u = 0, the wind-up comes before it and
 * the pose is back at rest at |u| = JENDELA, so neighbouring beats never clash.
 * Lengths are in robot units; x is to the right of the viewer, z towards him.
 * ========================================================================== */

export type Aksi = 'tepuk' | 'hentak' | 'lompat' | 'angkat' | 'drum' | 'lonceng';
export const AKSI: Record<Aksi, { nama: string; bunyi: string; warna: string }> = {
  tepuk: { nama: 'Tepuk', bunyi: 'prok!', warna: '#e2574c' },
  hentak: { nama: 'Hentak', bunyi: 'duk!', warna: '#8a63b8' },
  lompat: { nama: 'Lompat', bunyi: 'boing!', warna: '#3f9f5c' },
  angkat: { nama: 'Angkat', bunyi: 'hore!', warna: '#f0a72c' },
  drum: { nama: 'Drum', bunyi: 'dum!', warna: '#2f74c8' },
  lonceng: { nama: 'Lonceng', bunyi: 'ting!', warna: '#2a9d9a' },
};
export const SEMUA_AKSI = Object.keys(AKSI) as Aksi[];
export type Tempo = 'lambat' | 'sedang';
export const BPM: Record<Tempo, number> = { lambat: 60, sedang: 85 };
export const JENDELA = 0.35;

type V = [number, number, number];
/** hands (relative to the body), feet lift, body height above rest, squash, lean, head nod and tilt, mouth */
export interface Pose { ki: V; ka: V; kakiKi: number; kakiKa: number; y: number; gepeng: number; miring: number; angguk: number; teleng: number; mulut: number;
  /** turn of the hands: pitch (0 hangs down, -π/2 points forwards, -π points up) and roll (palm down) */
  putarKi: [number, number]; putarKa: [number, number] }
export const DIAM: Pose = { ki: [-1.2, 1.12, 0.16], ka: [1.2, 1.12, 0.16], putarKi: [-0.15, 0], putarKa: [-0.15, 0], kakiKi: 0, kakiKa: 0, y: 0, gepeng: 0, miring: 0, angguk: 0, teleng: 0, mulut: 0 };
/** where the wrists are when the instruments are struck: the flat hand lies on the drum or the bar */
export const KULIT: V = [-1.3, 1.03, 0.78];
export const BILAH: V = [1.3, 1.05, 0.72];
export const DADA: V = [0, 1.56, 0.8];

const halus = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** 0 → 1 between a and b, smooth. */
const naik = (u: number, a: number, b: number) => halus((u - a) / (b - a));
const campur = (a: V, b: V, k: number): V => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const LOMPAT = 0.27;
const TINGGI = 0.95;

export function pose(aksi: Aksi | null, u: number): Pose {
  const p: Pose = { ...DIAM };
  const tangan2 = (pitch: number, k: number, roll = 0): [number, number] => [DIAM.putarKi[0] + (pitch - DIAM.putarKi[0]) * k, roll * k];
  if (!aksi || Math.abs(u) >= JENDELA) return p;
  // 1 at the beat, 0 at the ends of the window
  const ada = u < 0 ? naik(u, -JENDELA, -0.1) : 1 - naik(u, 0.12, JENDELA);
  // sharp blow: raised at -0.12, down exactly at 0
  const pukul = u < 0 ? naik(u, -JENDELA, -0.12) * (1 - Math.max(0, (u + 0.12) / 0.12) ** 2) : 0;
  const kejut = u < 0 ? 0 : naik(u, 0, 0.04) * Math.exp(-u * 12) * (1 - naik(u, 0.2, JENDELA));
  if (aksi === 'tepuk') {
    const buka = 0.8 * pukul + 0.115 + 0.3 * naik(u, 0.03, 0.2);
    p.ki = campur(DIAM.ki, [-buka, DADA[1] + 0.12 * pukul, DADA[2]], ada);
    p.ka = campur(DIAM.ka, [buka, DADA[1] + 0.12 * pukul, DADA[2]], ada);
    p.putarKi = p.putarKa = tangan2(-1.95, ada);
    p.angguk = 0.12 * kejut;
    p.mulut = 0.5 * kejut;
  } else if (aksi === 'hentak') {
    p.kakiKa = 0.62 * pukul;
    p.miring = 0.13 * pukul;
    p.gepeng = 0.1 * kejut;
    p.ki = campur(DIAM.ki, [-1.15, 1.35, 0.55], ada * 0.8);
    p.ka = campur(DIAM.ka, [1.15, 1.35, 0.55], ada * 0.8);
    p.putarKi = p.putarKa = tangan2(-1.5, ada * 0.8);
    p.angguk = 0.16 * kejut;
  } else if (aksi === 'lompat') {
    const jongkok = u < 0 ? naik(u, -JENDELA, -0.1) * (1 - naik(u, -0.06, 0)) : 0;
    const t = u / LOMPAT;
    p.y = t > 0 && t < 1 ? 4 * TINGGI * t * (1 - t) : 0;
    p.gepeng = 0.2 * jongkok - (t > 0 && t < 1 ? 0.07 * (1 - t) : 0) + (t >= 1 ? 0.15 * Math.sin(Math.PI * Math.min(1, (u - LOMPAT) / (JENDELA - LOMPAT))) : 0);
    const k = t > 0 ? naik(u, 0, 0.105) * (1 - naik(u, 0.17, JENDELA)) : 0;
    p.ki = campur(campur(DIAM.ki, [-1.05, 1.05, -0.35], jongkok), [-1.45, 2.35, 0.25], k);
    p.ka = campur(campur(DIAM.ka, [1.05, 1.05, -0.35], jongkok), [1.45, 2.35, 0.25], k);
    p.putarKi = p.putarKa = tangan2(-2.75, k);
    p.mulut = k;
  } else if (aksi === 'angkat') {
    const k = naik(u, -0.24, 0) * (1 - naik(u, 0.16, JENDELA));
    p.ki = campur(DIAM.ki, [-1.2, 3.42, 0.15], k);
    p.ka = campur(DIAM.ka, [1.2, 3.42, 0.15], k);
    p.putarKi = p.putarKa = tangan2(-3.05, k);
    p.gepeng = -0.05 * k;
    p.angguk = -0.16 * k;
    p.mulut = k;
  } else {
    const kiri = aksi === 'drum';
    const q = kiri ? KULIT : BILAH;
    const tangan = campur(kiri ? DIAM.ki : DIAM.ka, [q[0], q[1] + 1.0 * pukul + 0.28 * naik(u, 0.02, 0.18), q[2] - 0.25 * pukul], ada);
    const t = tangan2(-1.5 - 0.5 * pukul, ada, kiri ? -Math.PI / 2 : Math.PI / 2);
    if (kiri) [p.ki, p.putarKi] = [tangan, t];
    else [p.ka, p.putarKa] = [tangan, t];
    p.teleng = (kiri ? 1 : -1) * 0.14 * ada;
    p.miring = (kiri ? 1 : -1) * 0.05 * ada;
    p.angguk = 0.12 * kejut;
  }
  return p;
}

/** Pose at `t` seconds after the start of a looping row of beats. */
export function poseIrama(ketuk: Array<Aksi | null>, t: number, T: number): { pose: Pose; ke: number; u: number } {
  const ke = Math.round(t / T);
  const u = t - ke * T;
  const n = ketuk.length;
  return { pose: pose(ke < 0 ? null : ketuk[((ke % n) + n) % n], u), ke, u };
}
