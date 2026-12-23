import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Orang, rangkaBaru, type Pose } from '../three/orang';
import { DOF, G, HALUS, KACA, part, putar, silinder, type V3 } from '../three/model';
import { kedip, lompatTali, putaranTali, taliLompat } from '../three/kegiatan';
import { ENGKOL, LAHAN_Y, RODA, bunga, engkol, hati, lahan, lintasan, matras, pedal, pohon, roda, sepeda, talidiam } from '../three/taman';
import { gerakStore, kalimatGerak, pilihGerak, tambahGerak } from '../../store/labStore';
import { GERAK, bugar, type GerakId } from '../../math/sehat';
import * as sfx from '../../math/sfx';

/* Module 3A: a park with a mat, a bicycle track and a skipping rope; the body gets fitter while the child moves. */

const LAYAR: Bingkai = { w: 14.4, h: 9.8, at: [0, 0.95, 0], iso: [0, 7.6, 13] };
const [A, B] = [5.55, 2.05];
const UK = 1.02;
/** Where the bicycle waits for its rider. */
const PARKIR = 2.85;
const RUMAH: Record<'diam' | 'senam' | 'tali', V3> = { diam: [0, LAHAN_Y, 0.35], senam: [-2.1, LAHAN_Y + 0.1, -0.05], tali: [2.1, LAHAN_Y + 0.02, -0.05] };
const GAYA = { baju: '#f28b30', garis: '#fbf3e2', celana: '#33508a', tepi: '#4a6cab', sepatu: '#2f9468' };
const lr = THREE.MathUtils.lerp;
const v3 = (a: V3, b: V3, k: number): V3 => [lr(a[0], b[0], k), lr(a[1], b[1], k), lr(a[2], b[2], k)];
const D: Required<Pick<Pose, 'p' | 'kaki' | 'tangan' | 'siku' | 'jinjit'>> = { p: [0, 1.08, 0], kaki: [[0.16, 0.14, 0], [-0.16, 0.14, 0]], tangan: [[0.42, 1.12, 0.12], [-0.42, 1.12, 0.12]], siku: [[1, -0.5, -0.2], [-1, -0.5, -0.2]], jinjit: [0, 0] };
/** One pose on its way to another. */
function antara(a: Pose, b: Pose, k: number): Pose {
  if (k >= 1) return b;
  const [x, y] = [{ ...D, ...a }, { ...D, ...b }];
  const n = (q: 'condong' | 'miring' | 'putar' | 'toleh' | 'tunduk' | 'teleng') => lr(a[q] ?? 0, b[q] ?? 0, k);
  return { p: v3(x.p, y.p, k), kaki: [v3(x.kaki[0], y.kaki[0], k), v3(x.kaki[1], y.kaki[1], k)], tangan: [v3(x.tangan[0], y.tangan[0], k), v3(x.tangan[1], y.tangan[1], k)], siku: [v3(x.siku[0], y.siku[0], k), v3(x.siku[1], y.siku[1], k)], jinjit: [lr(x.jinjit[0], y.jinjit[0], k), lr(x.jinjit[1], y.jinjit[1], k)], condong: n('condong'), miring: n('miring'), putar: n('putar'), toleh: n('toleh'), tunduk: n('tunduk'), teleng: n('teleng'), raut: b.raut, mata: b.mata };
}
const sapa = (t: number): Pose => { const k = t % 5 < 2.4 ? Math.sin(Math.min(1, (t % 5) / 0.4, (2.4 - (t % 5)) / 0.4) * (Math.PI / 2)) : 0; return { p: [0, 1.08 + 0.006 * Math.sin(t * 2), 0], tangan: [[0.42, 1.12, 0.12], v3([-0.42, 1.12, 0.12], [-0.62 + 0.09 * Math.sin(t * 9), 2.15, 0.2], k)], siku: [[1, -0.5, -0.2], [-1, -0.5 + k * 0.4, -0.1]], raut: 'senang', mata: kedip(t) }; };
/** Four exercises of four counts each. */
const GERAKAN: Array<(a: number) => Pose> = [
  (a) => { const k = 0.5 - 0.5 * Math.cos(a); return { p: [0, 1.08 + 0.03 * k, 0], jinjit: [0.3 * k, 0.3 * k], tangan: [v3([0.5, 1.2, 0.1], [0.24, 2.62, 0.02], k), v3([-0.5, 1.2, 0.1], [-0.24, 2.62, 0.02], k)], siku: [[1, 0, 0], [-1, 0, 0]], tunduk: -0.16 * k }; },
  (a) => { const s = Math.sin(a / 2); const [l, r] = [Math.max(0, s), Math.max(0, -s)]; return { p: [0, 1.07, 0], miring: 0.42 * s, kaki: [[0.27, 0.14, 0], [-0.27, 0.14, 0]], tangan: [v3([0.32, 1.22, 0.12], [-0.1, 2.5, 0.05], r), v3([-0.32, 1.22, 0.12], [0.1, 2.5, 0.05], l)], siku: [[1, 0.1, -0.1], [-1, 0.1, -0.1]] }; },
  (a) => { const k = 0.5 - 0.5 * Math.cos(a); return { p: [0, 1.08 - 0.36 * k, -0.1 * k], condong: 0.34 * k, kaki: [[0.24, 0.14, 0], [-0.24, 0.14, 0]], tangan: [v3([0.42, 1.12, 0.1], [0.2, 1.42, 0.78], k), v3([-0.42, 1.12, 0.1], [-0.2, 1.42, 0.78], k)], siku: [[1, -0.3, 0], [-1, -0.3, 0]] }; },
  (a) => { const k = 0.5 - 0.5 * Math.cos(a); const l = Math.abs(Math.sin(a)) * 0.13; return { p: [0, 1.07 - 0.02 * k + l, 0], kaki: [[0.13 + 0.24 * k, 0.14 + l, 0], [-0.13 - 0.24 * k, 0.14 + l, 0]], jinjit: [l * 2, l * 2], tangan: [v3([0.45, 1.12, 0.05], [0.28, 2.6, 0.02], k), v3([-0.45, 1.12, 0.05], [-0.28, 2.6, 0.02], k)], siku: [[1, 0.2, 0], [-1, 0.2, 0]] }; },
];
const HITUNG = 0.72;
function senam(t: number): Pose {
  const u = t / HITUNG;
  const i = Math.floor(u / 4) % 4;
  const f = (u % 4) * Math.PI * 2 * 0.5;
  const p = GERAKAN[i](i === 1 ? f * 2 : f * 1);
  const k = Math.min(1, (u % 4) / 0.45);
  const q = k < 1 && u > 4 ? antara(GERAKAN[(i + 3) % 4](Math.PI * 4), p, k) : p;
  return { ...q, raut: 'senang', mata: kedip(t) };
}
const kayuh = (a: number, t: number): Pose => { const f = (s: number): V3 => { const q = a + (s > 0 ? 0 : Math.PI); return [s * 0.17, ENGKOL.y - Math.sin(q) * ENGKOL.r + 0.12, ENGKOL.z + Math.cos(q) * ENGKOL.r - 0.07]; }; return { p: [0, 1.2, -0.27], condong: 0.3, kaki: [f(1), f(-1)], tangan: [[0.36, 1.5, 0.27], [-0.36, 1.5, 0.27]], siku: [[1, -0.7, -0.1], [-1, -0.7, -0.1]], tunduk: -0.04, raut: 'senang', mata: kedip(t) }; };
const loncat = (u: number): Pose => ({ p: [0, 1.06, 0], kaki: [[0.16, 0.2, 0.1], [-0.16, 0.26, -0.12]], jinjit: [0.4, 0.6], tangan: [[0.62, 1.75 + 0.3 * Math.sin(u * Math.PI), 0.1], [-0.62, 1.75 + 0.3 * Math.sin(u * Math.PI), 0.1]], raut: 'senang' });

const [V, E] = [new THREE.Vector3(), new THREE.Euler()];
const Q = new THREE.Quaternion();
const putarKe = (a: number, b: number, k: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
const Main: React.FC = () => {
  const kini = gerakStore.use((s) => s.kini);
  const r = useMemo(rangkaBaru, []);
  const [anak, sp, rd, rb, ek, tl, td] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Mesh>(null), useRef<THREE.Group>(null)];
  const pd = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const o = useRef({ t: 0, m: null as GerakId | null, lama: null as GerakId | null, l: 9, a: new THREE.Vector3(...RUMAH.diam), ya: 0, y: 0, phi: PARKIR, v: 0, ek: 0, tm: 0, simpan: {} as Pose, pose: {} as Pose, isi: 0, putaran: 0 });
  const tempatSepeda = (out: THREE.Vector3) => out.set(A * Math.cos(o.current.phi), LAHAN_Y + 0.015, B * Math.sin(o.current.phi));
  const arahSepeda = () => { const { phi } = o.current; return Math.atan2(A * Math.sin(phi), -B * Math.cos(phi)); };
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const s = o.current;
    s.t += dt;
    if (kini !== s.m) {
      s.lama = s.m;
      s.m = kini;
      s.a.copy(anak.current!.position);
      s.ya = s.y;
      s.l = 0;
      s.tm = 0;
      s.simpan = s.pose;
    }
    const LAMA = 0.62;
    const tiba = s.l >= LAMA;
    s.l += dt;
    if (tiba) s.tm += dt;
    // the bicycle rolls while somebody rides it, and rolls out afterwards
    const naik = s.m === 'sepeda' && tiba;
    const lj = Math.hypot(A * Math.sin(s.phi), B * Math.cos(s.phi));
    // without a rider it rolls on to its parking place, so it never blocks the mat or the rope
    const sisa = (((s.phi - PARKIR) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const pulang = s.m !== 'sepeda' && sisa > 0.02 && sisa < Math.PI * 2 - 0.02;
    s.v += ((naik ? 2.5 : pulang ? Math.min(3.2, 0.25 + sisa * 2.4) : 0) - s.v) * (1 - Math.exp(-dt * (naik ? 1.6 : 6)));
    if (!naik && !pulang) s.v = 0;
    s.phi -= (s.v * dt) / lj;
    const dr = (s.v * dt) / (RODA.r * UK);
    rd.current!.rotation.x += dr;
    rb.current!.rotation.x += dr;
    s.ek += dr * 0.55;
    ek.current!.rotation.x = s.ek;
    pd.forEach((p, i) => { const q = s.ek + (i ? Math.PI : 0); p.current!.position.set((i ? -1 : 1) * 0.19, ENGKOL.y - Math.sin(q) * ENGKOL.r, ENGKOL.z + Math.cos(q) * ENGKOL.r); });
    const b = sp.current!;
    tempatSepeda(b.position);
    const ys = arahSepeda();
    b.rotation.set(0, ys, 0);
    b.rotateZ(-0.05 * Math.min(1, s.v / 2.5) + (s.v === 0 && s.m !== 'sepeda' ? 0.14 : 0));
    // where the child is
    const g = anak.current!;
    if (s.m === 'sepeda') V.copy(b.position);
    else V.set(...RUMAH[s.m ?? 'diam']);
    const yt = s.m === 'sepeda' ? ys : 0;
    if (!tiba && s.lama !== s.m) {
      const u = Math.min(1, s.l / LAMA);
      const e = u * u * (3 - 2 * u);
      g.position.copy(s.a).lerp(V, e);
      g.position.y += Math.sin(u * Math.PI) * 0.75;
      s.y = putarKe(s.ya, yt, e);
    } else {
      g.position.copy(V);
      s.y = yt;
    }
    if (s.m === 'sepeda' && tiba) g.quaternion.copy(b.quaternion);
    else g.quaternion.setFromEuler(E.set(0, s.y, 0));
    const u = Math.min(1, s.l / LAMA);
    const mau = s.m === 'senam' ? senam(s.tm) : s.m === 'tali' ? lompatTali(s.tm + 0.31) : s.m === 'sepeda' ? kayuh(s.ek, s.t) : sapa(s.tm);
    s.pose = tiba || s.lama === s.m ? mau : u < 0.6 ? antara(s.simpan, loncat(u), Math.min(1, u / 0.35)) : antara(loncat(u), mau, (u - 0.6) / 0.4);
    // progress goes to the notebook four times a second
    if (tiba && s.m) {
      s.isi += dt;
      if (s.isi > 0.25) { tambahGerak(s.m, s.isi); s.isi = 0; }
      const n = Math.floor(s.m === 'tali' ? putaranTali(s.tm + 0.31) / (Math.PI * 2) + 0.2 : s.m === 'senam' ? s.tm / HITUNG : 0);
      if (n !== s.putaran) { s.putaran = n; if (s.m === 'tali') sfx.kecipak(); }
    }
  }, -2);
  useFrame(() => {
    const s = o.current;
    const pakai = s.m === 'tali' && s.l >= 0.62;
    tl.current!.visible = pakai;
    td.current!.visible = !pakai;
    if (!pakai) return;
    V.copy(r.tangan[0]).add(r.tangan[1]).multiplyScalar(0.5);
    tl.current!.position.copy(V);
    tl.current!.quaternion.copy(Q.setFromEuler(E.set(putaranTali(s.tm + 0.31), 0, 0)));
  });
  return (
    <>
      <group ref={anak} position={RUMAH.diam} scale={UK}><Orang gaya={GAYA} pose={() => o.current.pose} r={r} /><mesh ref={tl} geometry={G('gr-tali', taliLompat)} material={HALUS} castShadow visible={false} /></group>
      <group ref={sp} scale={UK} {...ketukan(() => pilihGerak('sepeda'))}>
        <Diam n="gr-sepeda" b={sepeda} />
        <group ref={rd} position={[0, RODA.r, RODA.z]}><Diam n="gr-roda" b={roda} /></group>
        <group ref={rb} position={[0, RODA.r, -RODA.z]}><Diam n="gr-roda" b={roda} /></group>
        <group ref={ek} position={[0, ENGKOL.y, ENGKOL.z]}><Diam n="gr-engkol" b={engkol} /></group>
        {pd.map((p, i) => <group key={i} ref={p}><Diam n="gr-pedal" b={pedal} /></group>)}
        <mesh position={[0, 0.7, 0]}><sphereGeometry args={[1.15, 10, 8]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
        {kini !== 'sepeda' && <Tanda at={[0, 2.0, 0]} kecil>{GERAK.sepeda.nama}</Tanda>}
      </group>
      <group ref={td} position={RUMAH.tali}><Diam n="gr-gulung" b={talidiam} /></group>
    </>
  );
};
/** A tube that fills up, with a heart on top that beats faster while the child moves. */
const Ukur: React.FC = () => {
  const [isi, jt] = [useRef<THREE.Mesh>(null), useRef<THREE.Group>(null)];
  const o = useRef({ n: bugar(gerakStore.get().isi), a: 0, k: 0 });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const { isi: x, kini } = gerakStore.get();
    const s = o.current;
    s.n += (bugar(x) - s.n) * (1 - Math.exp(-dt * 4));
    isi.current!.scale.y = Math.max(0.001, s.n);
    s.k += ((kini ? 1 : 0) - s.k) * (1 - Math.exp(-dt * 2));
    s.a += dt * (1.1 + 1.1 * s.k);
    const f = s.a % 1;
    const d = Math.exp(-((f - 0.12) ** 2) / 0.004) + 0.6 * Math.exp(-((f - 0.36) ** 2) / 0.005);
    jt.current!.scale.setScalar(0.95 + d * (0.1 + 0.09 * s.k));
  });
  return (
    <group position={[5.55, LAHAN_Y, -2.15]}>
      <Diam n="gr-alas" b={() => [part(putar([[0, 0], [0.62, 0], [0.66, 0.05], [0.56, 0.2], [0.4, 0.26], [0, 0.26]], 44), '#c08a53'), part(silinder(0.4, 0.4, 0.14, 36), '#c08a53', { p: [0, 2.72, 0] })]} m={DOF} />
      <mesh ref={isi} position={[0, 0.25, 0]} geometry={G('gr-isi', () => [part(silinder(0.27, 0.27, 2.4, 36), (v) => (v.y < -0.4 ? '#ff9a5c' : v.y < 0.4 ? '#f4694f' : '#e8453c'), { p: [0, 1.2, 0], flat: true })])} material={HALUS} />
      <mesh position={[0, 1.45, 0]} material={KACA}><cylinderGeometry args={[0.34, 0.34, 2.42, 40, 1, true]} /></mesh>
      {[1, 2].map((i) => <mesh key={i} position={[0, 0.25 + 0.8 * i, 0]} geometry={G('gr-garis', () => [part(new THREE.TorusGeometry(0.35, 0.022, 8, 44), '#ffffff', { r: [Math.PI / 2, 0, 0] })])} material={HALUS} />)}
      <group ref={jt} position={[0, 3.35, 0]}><Diam n="gr-hati" b={hati} /></group>
    </group>
  );
};
const Taman = () => [...pohonDi(-5.9, -2.5, 1.0), ...pohonDi(-4.0, -2.95, 0.78, 1), ...pohonDi(3.7, -2.95, 0.82), ...[[-6.3, 2.5, '#ffd23f'], [-5.9, 2.75, '#ef6a8c'], [6.2, 2.6, '#ffffff'], [6.5, 2.2, '#ef6a8c'], [5.8, 2.85, '#ffd23f'], [-0.8, -2.9, '#ffffff'], [0.4, -2.95, '#ffd23f'], [1.6, -2.85, '#ef6a8c']].flatMap(([x, z, w]) => bunga(w as string, 0.85).map((g) => g.translate(x as number, LAHAN_Y, z as number)))];
const pohonDi = (x: number, z: number, s: number, w = 0) => pohon(s, w).map((g) => g.translate(x, LAHAN_Y - 0.02, z));
const Isi: React.FC = () => {
  const s = gerakStore.use((x) => x);
  useEffect(() => () => void (document.body.style.cursor = ''), []);
  const n = Math.round(bugar(s.isi) * 100);
  const titik: V3 = s.kini === 'senam' ? RUMAH.senam : s.kini === 'tali' ? RUMAH.tali : RUMAH.diam;
  return (
    <>
      <Diam n="gr-lahan" b={lahan(14.2, 6.9)} m={DOF} />
      <Diam n="gr-lintasan" b={lintasan(A, B, 1.0)} m={DOF} bayang={false} />
      <Diam n="gr-taman" b={Taman} m={DOF} />
      <group position={[RUMAH.senam[0], LAHAN_Y, RUMAH.senam[2]]} {...ketukan(() => pilihGerak('senam'))}><Diam n="gr-matras" b={matras} m={DOF} /><mesh position={[0, 0.9, 0]}><boxGeometry args={[2.0, 1.8, 1.5]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh></group>
      <group position={[RUMAH.tali[0], LAHAN_Y, RUMAH.tali[2]]} {...ketukan(() => pilihGerak('tali'))}><Diam n="gr-petak" b={() => [part(silinder(0.98, 0.98, 0.03, 56), '#ecd9ae', { p: [0, 0.015, 0] })]} m={DOF} /><mesh position={[0, 0.9, 0]}><cylinderGeometry args={[1.0, 1.0, 1.8, 14]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh></group>
      {s.kini !== 'senam' && <Tanda at={[RUMAH.senam[0], LAHAN_Y + 0.1, 0.95]} kecil>{GERAK.senam.nama}</Tanda>}
      {s.kini !== 'tali' && <Tanda at={[RUMAH.tali[0], LAHAN_Y + 0.1, 0.95]} kecil>{GERAK.tali.nama}</Tanda>}
      <Main />
      <Ukur />
      <Tanda at={[5.55, LAHAN_Y + 0.1, -1.35]} kecil>{`Kebugaran ${n}%`}</Tanda>
      <Kilau at={[titik[0], 2, titik[2] + 0.4]} no={s.no} r={2.2} s={0.22} />
      <Papan z={5.0} w={12.6} {...kalimatGerak(s)} />
      <Hidupkan />
    </>
  );
};
export const GerakScene: React.FC = () => <Ruang bingkai={LAYAR}><Isi /></Ruang>;

