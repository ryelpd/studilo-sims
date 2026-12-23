import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Papan, Tanda, ketukan } from '../three/kertas';
import { Diam } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Sentuh, Tokoh, useJam, useLuncur, type Jam } from '../three/adegan';
import { Angin, Cahaya, Cincin, Jendela, Kupu, Lalat, Tanaman, Tetes } from '../three/hidup';
import { CERAT, MEJA_Y, balokMain, bolaMain, daunKering, debu, debuMeja, ember, gembor, isiRak, kamar, karpet, kemoceng, keranjang, lubangRak, lukisan, mejaTamu, mobilMain, pengki, rak, sapu, sapuLidi, sofa } from '../three/ruangan';
import { genting } from '../three/bangunan';
import { boneka, semak } from '../three/perabot';
import { LAHAN_Y, SAMPAH_GEO, lahan, pagar, pohon, tong, tutupTong } from '../three/taman';
import { AVATAR_G, kedip, melambai, santai } from '../three/tokoh';
import { kotak, part, pindah, bola, type Geo, type V3 } from '../three/model';
import { Benda, useBawa, type Bawa } from '../three/bawa';
import { bereskan, bolehPakai, gantiJendela, kalimatRawat, pilihAlat, rawatStore } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { sayText } from '../../math/speech';
import * as sfx from '../../math/sfx';
import { AREA, KOTORAN, sisa, type AreaId, type Jenis, type Kotoran } from '../../math/rumah';

/* Module 2: the tools are real. Broom, duster and watering can follow the finger; litter and toys are picked up. */

const BINGKAI: Record<AreaId, Bingkai> = {
  ruang: { w: 13.4, h: 8.7, at: [0, 0.95, 0.75], iso: [0, 7, 12] },
  halaman: { w: 13.8, h: 8.9, at: [0, 1.0, 0.6], iso: [0, 6.6, 12] },
};
const LANTAI: Record<AreaId, number> = { ruang: 0.2, halaman: LAHAN_Y };
const [W, D, H] = [12.6, 6.3, 3.0];
const DI: Record<AreaId, { tong: V3; rak: V3; kumpul: V3; anak: [number, number]; istirahat: Record<'sapu' | 'gembor' | 'rak', { p: V3; r: V3 }> }> = {
  ruang: { tong: [5.35, 0, 0.15], rak: [4.05, 0, -2.7], kumpul: [-5.35, 0, 1.75], anak: [4.35, 2.45], istirahat: { sapu: { p: [-5.72, 0.02, 0.3], r: [-0.05, 0.4, 0.13] }, gembor: { p: [-5.35, 0, -0.95], r: [0, -0.5, 0] }, rak: { p: [4.4, 2.28, -2.6], r: [0, 0.3, Math.PI / 2 - 0.12] } } },
  halaman: { tong: [5.4, 0, 0.55], rak: [-5.2, 0, -0.15], kumpul: [-5.35, 0, 2.2], anak: [4.5, 2.35], istirahat: { sapu: { p: [-3.75, 0.02, -2.15], r: [-0.13, 0.1, 0.06] }, gembor: { p: [0.75, 0, -1.95], r: [0, -0.4, 0] }, rak: { p: [0, -5, 0], r: [0, 0, 0] } } },
};
const RAK_S = 1.28;
const MAINAN: Partial<Record<Jenis, { b: () => Geo; s: number; r?: number; lubang?: number }>> = {
  bola: { b: bolaMain, s: 1, lubang: 0 }, boneka: { b: boneka, s: 1.9, lubang: 2 }, mobil: { b: mobilMain, s: 1.05, r: 0.5, lubang: 3 }, balok: { b: () => balokMain(true), s: 1, lubang: 5 }, ember: { b: ember, s: 1.1 },
};
const tujuan = (a: AreaId, k: Kotoran): V3 => {
  const n = KOTORAN[a].filter((x) => x.alat === k.alat).indexOf(k);
  const t = DI[a][k.alat === 'tong' ? 'tong' : k.alat === 'rak' ? 'rak' : 'kumpul'];
  if (k.alat === 'tong') return [t[0] + (n % 2 ? 0.14 : -0.14), 0.42 + n * 0.12, t[2] + (n > 1 ? 0.1 : -0.08)];
  if (k.alat === 'sapu') return [t[0] + ((n * 0.37) % 1 - 0.45) * 0.5, 0.08 + (n % 3) * 0.07, t[2] + ((n * 0.61) % 1 - 0.45) * 0.4];
  if (a === 'ruang') { const l = lubangRak(MAINAN[k.jenis]?.lubang ?? 1); return [t[0] + l[0] * RAK_S, l[1] * RAK_S, t[2] + l[2] * RAK_S]; }
  return [t[0] + [-0.3, 0.32, 0.02][n % 3], [0.34, 0.36, 0.6][n % 3], t[2] + [0.06, 0.1, -0.2][n % 3]];
};

/* ------------------------------------------------- the tool in the hand */
interface Kerja { p: THREE.Vector3; ke: THREE.Vector3 | null; tugas: string | null; pakai: number; maju: Record<string, number>; hadap: number; bunyi: number; ujung: THREE.Vector3; siram: boolean }
const LAMA: Record<string, number> = { sapu: 0.24, gembor: 1.25, rak: 0.75 };
const V = new THREE.Vector3();
const Alat: React.FC<{ a: AreaId; id: 'sapu' | 'gembor' | 'rak'; kerja: React.RefObject<Kerja>; jam: Jam }> = ({ a, id, kerja, jam }) => {
  const alat = rawatStore.use((s) => s.alat);
  const g = useRef<THREE.Group>(null);
  const isi = useRef<THREE.Group>(null);
  const d = DI[a].istirahat[id];
  const y0 = LANTAI[a];
  const st = useRef({ p: new THREE.Vector3(...d.p), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(...d.r)), laju: 0, miring: 0 });
  const aktif = alat === id;
  useEffect(() => {
    if (!aktif) return;
    const k = kerja.current;
    k.p.copy(st.current.p);
    k.hadap = 1;
  }, [aktif, kerja]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    const o = st.current;
    const k = kerja.current;
    const lama = V.copy(o.p).x;
    const lamaZ = o.p.z;
    if (!aktif) {
      o.p.lerp(V.set(...d.p), 1 - Math.exp(-dt * 6));
      o.q.slerp(QU.setFromEuler(EU.set(...d.r)), 1 - Math.exp(-dt * 7));
      isi.current!.rotation.set(0, 0, 0);
      g.current!.position.copy(o.p);
      g.current!.quaternion.copy(o.q);
      return;
    }
    // where the working end should be; without work it floats in front, ready
    const siap = !k.ke;
    const tj = siap ? V.set(d.p[0] * 0.82, 0.55, id === 'rak' ? -0.7 : Math.max(-0.9, d.p[2] * 0.6)) : V.copy(k.ke!);
    if (id === 'gembor' && !siap) {
      // stand so that the spout, not the can, is over the plant
      const h = tj.x < -3.6 ? -1 : 1;
      k.hadap += (h - k.hadap) * (1 - Math.exp(-dt * 9));
      tj.x -= k.hadap * CERAT[0] * 0.98;
      tj.y = 1.05;
      tj.z += 0.12;
    } else if (id === 'gembor') k.hadap += (1 - k.hadap) * (1 - Math.exp(-dt * 6));
    o.p.lerp(tj, 1 - Math.exp(-dt * 13));
    k.p.copy(o.p);
    o.laju += (Math.hypot(o.p.x - lama, o.p.z - lamaZ) / dt - o.laju) * 0.25;
    const sibuk = k.pakai > 0 ? 1 : 0;
    k.pakai = Math.max(0, k.pakai - dt);
    const t = jam.current;
    if (id === 'gembor') {
      const dekat = !siap && o.p.distanceTo(tj) < 0.35;
      o.miring += ((dekat ? 0.62 : 0) - o.miring) * (1 - Math.exp(-dt * 8));
      k.siram = dekat && o.miring > 0.4;
      isi.current!.rotation.z = -o.miring + 0.03 * Math.sin(t * 5) * o.miring;
      o.q.setFromEuler(EU.set(0, (1 - k.hadap) * (Math.PI / 2), 0));
      isi.current!.updateWorldMatrix(true, false);
      k.ujung.set(CERAT[0] + 0.04, CERAT[1] + 0.05, 0).applyMatrix4(isi.current!.matrixWorld);
    } else {
      const ayun = Math.max(sibuk, Math.min(1, o.laju / 3));
      isi.current!.rotation.z = id === 'sapu' ? 0.3 * ayun * Math.sin(t * 15) - 0.12 : 0.5 + 0.35 * ayun * Math.sin(t * 17);
      isi.current!.rotation.x = id === 'sapu' ? -0.16 : 0.35;
      o.q.slerp(QU.identity(), 1 - Math.exp(-dt * 10));
      k.ujung.copy(o.p);
    }
    g.current!.position.copy(o.p);
    if (siap) g.current!.position.y += 0.07 * Math.sin(t * 3);
    g.current!.quaternion.copy(o.q);
  });
  const M = id === 'sapu' ? (a === 'ruang' ? sapu : sapuLidi) : id === 'gembor' ? gembor : kemoceng;
  return (
    <group position={[0, y0, 0]}>
      <group ref={g} position={d.p}>
        <group ref={isi}><Diam n={`alat-${id}-${a}`} b={M} /></group>
        {!aktif && <Sentuh w={id === 'gembor' ? 1.5 : 0.8} h={id === 'gembor' ? 1.2 : 2.3} d={0.9} position={[0, id === 'gembor' ? 0.5 : id === 'rak' ? 0.7 : 1.1, 0]} {...ketukan(() => pilihAlat(id))} />}
      </group>
    </group>
  );
};
const [QU, EU] = [new THREE.Quaternion(), new THREE.Euler()];

/* ------------------------------------------------- things that get swept, wiped or watered */
const rendah = (a: THREE.Vector3, b: THREE.Vector3): V3 => [(a.x + b.x) / 2, 0.75, (a.z + b.z) / 2];
const Tersapu: React.FC<{ a: AreaId; k: Kotoran; beres: boolean; i: number; b: Bawa; onKetuk: () => void }> = ({ a, k, beres, i, b, onKetuk }) => {
  const meja = k.jenis === 'mejadebu';
  const p: V3 = [k.p[0], meja ? MEJA_Y * 1.0 + 0.002 : 0.012, k.p[1]];
  return (
    <>
      <Benda id={k.id} ke={beres && !meja ? tujuan(a, k) : p} b={b} kaku lewat={rendah} s={beres ? (meja ? 0.001 : k.jenis === 'daun' ? 0.75 : 0.5) : 1.1}>
        <Diam n={meja ? 'debumeja' : k.jenis === 'daun' ? `daun-${i % 3}` : 'debu'} b={meja ? debuMeja : k.jenis === 'daun' ? () => daunKering(i % 3) : debu} rotation={[0, i * 1.1, 0]} />
      </Benda>
      {!beres && <Sentuh w={1.15} h={0.5} d={1.0} position={[p[0], p[1] + 0.2, p[2]]} {...ketukan(onKetuk)} />}
    </>
  );
};
const TongHidup: React.FC<{ at: V3; buka: () => boolean }> = ({ at, buka }) => {
  const g = useRef<THREE.Group>(null);
  const v = useRef({ a: 0, l: 0 });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.03);
    const s = v.current;
    s.l += ((buka() ? 1.95 : 0) - s.a) * 190 * dt - s.l * 17 * dt;
    s.a = Math.max(0, s.a + s.l * dt);
    g.current!.rotation.x = -s.a;
  });
  return <group position={at} scale={0.92}><Diam n="tong" b={tong} /><group ref={g} position={[0, 1.47, -0.8]}><Diam n="tong-tutup" b={tutupTong} /></group></group>;
};

/* ------------------------------------------------- the two places */
const muka = (): Geo => {
  const w = 9.4;
  const [jx, jy, jw, jh] = [2.35, 1.7, 1.9, 1.3];
  const d = (a: number, b: number, c: number, e: number) => part(kotak(b - a, e - c, 0.2, 0.01), '#fff1d2', { p: [(a + b) / 2, (c + e) / 2, 0] });
  return [
    d(-w / 2, jx - jw / 2, 0, 2.75), d(jx + jw / 2, w / 2, 0, 2.75), d(jx - jw / 2, jx + jw / 2, 0, jy - jh / 2), d(jx - jw / 2, jx + jw / 2, jy + jh / 2, 2.75), part(kotak(w + 0.1, 0.34, 0.28, 0.03), '#cfc4b1', { p: [0, 0.17, 0] }),
    part(kotak(1.3, 2.1, 0.12, 0.03), '#ffffff', { p: [-1.7, 1.05, 0.1] }), part(kotak(1.1, 1.98, 0.14, 0.03), '#2f7f9f', { p: [-1.7, 0.99, 0.12] }), part(kotak(0.76, 0.7, 0.05, 0.02), '#58a3bf', { p: [-1.7, 1.45, 0.18] }), part(kotak(0.76, 0.7, 0.05, 0.02), '#58a3bf', { p: [-1.7, 0.56, 0.18] }), part(bola(14, 10), '#e8c15a', { p: [-1.28, 1.0, 0.24], s: 0.06 }),
    part(kotak(1.9, 0.16, 0.9, 0.03), '#d8cfbf', { p: [-1.7, 0.08, 0.5] }), part(kotak(1.2, 0.04, 0.5, 0.02), '#c98a52', { p: [-1.7, 0.18, 0.55] }),
    ...pindah(genting(w + 0.9, 1.1, 2.0, '#d9553b'), { p: [0, 2.72, -0.35] }), ...pindah([part(kotak(0.6, 0.6, 0.06, 0.03), '#4a90e2'), part(kotak(0.12, 0.34, 0.03, 0.01), '#ffffff', { p: [0, 0, 0.04] })], { p: [-0.55, 1.75, 0.13], s: 0.7 }),
  ];
};
const JD: Record<AreaId, V3> = { ruang: [-2.75, 1.95, -D / 2 + 0.02], halaman: [2.35, 1.7, -3.05] };
const Tempatnya: React.FC<{ a: AreaId; jam: Jam }> = ({ a, jam }) => {
  const buka = useLuncur(rawatStore.use((s) => s.jendela) ? 1 : 0, 3);
  return (
    <>
      {a === 'ruang' ? (
        <>
          <Diam n="rw-kamar" b={() => kamar(W, D, H, { dinding: '#fff0d3', lantai: '#dfb079', lis: '#ffffff' }, JD.ruang[0], JD.ruang[1], 2.0, 1.4)} />
          <Diam n="rw-karpet" b={() => karpet(2.35, 1.15)} position={[0.15, 0, -0.55]} />
          <Diam n="rw-sofa" b={() => sofa(2.7, '#4fa3a0')} position={[-2.75, 0, -2.42]} />
          <Diam n="rw-meja" b={() => mejaTamu(2.5, 1.05)} position={[0.15, 0, -0.72]} />
          <Diam n="rw-lukis" b={() => lukisan(1.35, 0.95)} position={[1.35, 1.95, -D / 2 + 0.1]} />
          <group position={DI.ruang.rak} scale={RAK_S}><Diam n="rak" b={rak} /><Diam n="rak-isi" b={isiRak} /></group>
          <Cahaya dari={[JD.ruang[0], JD.ruang[1], JD.ruang[2] + 0.1]} w={1.8} h={1.25} ke={[-1.75, 0.03, 0.4]} k={buka} />
          <Angin dari={[JD.ruang[0], JD.ruang[1], JD.ruang[2] + 0.2]} k={buka} jam={jam} />
        </>
      ) : (
        <>
          <Diam n="rw-lahan" b={() => pindah(lahan(13.4, 6.7)(), { p: [0, -LAHAN_Y, -0.15] })} />
          <Diam n="rw-muka" b={muka} position={[0, 0, -3.05]} />
          <Diam n="rw-pagar" b={() => [...pindah(pagar(1.6)(), { p: [-5.75, 0, -2.9] }), ...pindah(pagar(1.6)(), { p: [5.75, 0, -2.9] })]} />
          <Diam n="rw-setapak" b={() => Array.from({ length: 5 }, (_, i) => part(kotak(1.25 - (i % 2) * 0.12, 0.05, 0.62, 0.05), i % 2 ? '#d8cfbf' : '#cbc1b0', { p: [-1.7 + (i % 2) * 0.1, 0.012, -1.75 + i * 0.82], r: [0, (i % 3) * 0.08 - 0.08, 0] }))} />
          <Diam n="rw-pohon" b={() => pohon(1.35)} position={[-5.6, 0, -2.05]} />
          <Diam n="rw-semak" b={() => [...semak(-4.2, -2.55, 2.4), ...semak(-0.35, -2.55, 2.0)]} />
          <group position={DI.halaman.rak} scale={1.15}><Diam n="keranjang" b={keranjang} /></group>
        </>
      )}
      <Jendela at={JD[a]} w={a === 'ruang' ? 2.0 : 1.9} h={a === 'ruang' ? 1.4 : 1.3} buka={buka} warna={a === 'ruang' ? '#7cc0a8' : '#f2a65a'} jam={jam} luar={a === 'halaman'} />
      <Sentuh w={2.4} h={1.6} d={0.4} position={[JD[a][0], JD[a][1], JD[a][2] + 0.3]} {...ketukan(gantiJendela)} />
    </>
  );
};

const Isi: React.FC<{ a: AreaId }> = ({ a }) => {
  const jam = useJam();
  const s = rawatStore.use((v) => v);
  const beres = s.beres[a];
  const habis = !sisa(a, beres).length;
  const { camera, gl, controls } = useThree();
  const y0 = LANTAI[a];
  const kerja = useRef<Kerja>({ p: new THREE.Vector3(), ke: null, tugas: null, pakai: 0, maju: {}, hadap: 1, bunyi: 0, ujung: new THREE.Vector3(), siram: false });
  const semua = KOTORAN[a];
  const lewat = useRef<{ t: number }>({ t: 9 });
  const tempat = useMemo(() => [{ id: 'tong', p: [DI[a].tong[0], 1.35, DI[a].tong[2]] as V3 }, { id: 'rak', p: [DI[a].rak[0], a === 'ruang' ? 1.0 : 0.9, DI[a].rak[2] + (a === 'ruang' ? 0.5 : 0)] as V3 }], [a]);
  const ambil = (id: string) => {
    const k = semua.find((x) => x.id === id)!;
    if (bolehPakai(k.alat)) { lewat.current.t = 0; bereskan(id); }
  };
  const bawa = useBawa(tempat, [0, 0.6, 0.6], ambil, (id, ke) => {
    const k = semua.find((x) => x.id === id)!;
    if (ke === k.alat) { lewat.current.t = 0; bereskan(id); }
    else if (ke) { sfx.balik(); sayText(AREA[a].alat[k.alat].bantu); }
  });
  /** Sends the tool to one thing. */
  const kerjakan = (k: Kotoran) => {
    if (!bolehPakai(k.alat)) return;
    kerja.current.ke = new THREE.Vector3(k.p[0], k.jenis === 'mejadebu' ? MEJA_Y + 0.02 : 0, k.p[1]);
    kerja.current.tugas = k.id;
  };
  const lalu = useRef({ x: 0, z: 0, ada: false });
  useEffect(() => { const k = kerja.current; k.ke = null; k.tugas = null; k.siram = false; }, [s.alat, a]);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    lewat.current.t += dt;
    const k = kerja.current;
    const { alat, beres: b } = rawatStore.get();
    k.bunyi -= dt;
    if (!alat || alat === 'tong' || !k.ke) { k.siram = false; lalu.current.ada = false; return; }
    const jauh = alat === 'gembor' ? 0.75 : 0.85;
    // a quick swipe counts by the distance swept, so one pass over a leaf is enough
    const L = lalu.current;
    const geserSapu = alat === 'sapu' && L.ada ? Math.hypot(k.ujung.x - L.x, k.ujung.z - L.z) : 0;
    const [ax, az] = L.ada ? [L.x, L.z] : [k.ujung.x, k.ujung.z];
    lalu.current = { x: k.ujung.x, z: k.ujung.z, ada: alat === 'sapu' };
    for (const q of sisa(a, b[a], alat)) {
      if (alat === 'rak' && q.jenis !== 'mejadebu') continue;
      const [x, z] = alat === 'gembor' ? [k.ke.x, k.ke.z] : [k.ujung.x, k.ujung.z];
      // nearest point of the path swept in this frame
      const u = geserSapu > 0 ? THREE.MathUtils.clamp(((q.p[0] - ax) * (x - ax) + (q.p[1] - az) * (z - az)) / (geserSapu * geserSapu), 0, 1) : 1;
      const [px, pz] = geserSapu > 0 ? [ax + (x - ax) * u, az + (z - az) * u] : [x, z];
      if (Math.hypot(q.p[0] - px, q.p[1] - pz) > jauh || (alat === 'gembor' && !k.siram)) continue;
      k.pakai = 0.3;
      k.maju[q.id] = (k.maju[q.id] ?? 0) + dt / LAMA[alat] + geserSapu / 0.8;
      if (k.maju[q.id] >= 1) {
        k.maju[q.id] = 0;
        bereskan(q.id);
        if (k.tugas === q.id) k.tugas = null;
        break;
      }
    }
    if (k.siram && k.bunyi < 0) { sfx.siram(); k.bunyi = 0.26; }
    if (alat === 'rak' && k.pakai > 0 && k.bunyi < 0) { sfx.sapu(); k.bunyi = 0.3; }
  });
  /** Pressing or dragging on the floor leads the tool there. */
  const tuntun = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
    const alat = rawatStore.get().alat;
    if (alat !== 'sapu' && alat !== 'gembor') return;
    const no = e.nativeEvent.pointerId;
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const ray = new THREE.Raycaster();
    const bidang = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y0);
    const ke = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      const q = ray.ray.intersectPlane(bidang, new THREE.Vector3());
      if (!q || rawatStore.get().alat !== alat) return;
      kerja.current.ke = new THREE.Vector3(THREE.MathUtils.clamp(q.x, -5.9, 5.9), 0, THREE.MathUtils.clamp(q.z, -2.8, 2.9));
    };
    ke(e.nativeEvent);
    const geser = (ev: PointerEvent) => ev.pointerId === no && ke(ev);
    const lepas = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', geser);
      window.removeEventListener('pointerup', lepas);
      window.removeEventListener('pointercancel', lepas);
      if (ctl) ctl.enabled = true;
    };
    window.addEventListener('pointermove', geser);
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', lepas);
  };
  const sampah = semua.filter((k) => k.alat === 'tong');
  const akhir = semua.find((k) => k.id === s.akhir);
  const kilauDi: V3 = akhir ? (akhir.alat === 'gembor' || akhir.jenis === 'mejadebu' ? [akhir.p[0], 1.0, akhir.p[1]] : (() => { const t = tujuan(a, akhir); return [t[0], Math.max(0.6, t[1] + 0.4), t[2] + 0.3] as V3; })()) : [0, 1, 0];
  const lantai = LANTAI[a];
  return (
    <>
      <Hidupkan />
      <group position={[0, lantai, 0]}>
        <Tempatnya a={a} jam={jam} />
        <Sentuh w={12.6} h={0.02} d={6.2} position={[0, -0.01, 0]} onPointerDown={tuntun} />
        <group position={DI[a].kumpul}><Diam n="pengki" b={pengki} rotation={[0, 2.5, 0]} scale={1.15} /></group>
        <TongHidup at={DI[a].tong} buka={() => lewat.current.t < 0.75 && akhir?.alat === 'tong' || sampah.some((k) => k.id === bawa.bawa.current?.id) || s.alat === 'tong'} />
        {semua.map((k, i) => {
          const b = beres.includes(k.id);
          if (k.alat === 'gembor') return (
            <group key={k.id}>
              <Tanaman at={[k.p[0], 0, k.p[1]]} k={() => (rawatStore.get().beres[a].includes(k.id) ? 1 : 0.45 * (kerja.current.maju[k.id] ?? 0))} s={a === 'ruang' ? 1.25 : 1.15} pot={a === 'ruang' ? ['#e8734f', '#4a90e2'][i % 2] : null} warna={['#ef5a4f', '#ffc93c', '#ef7fb0'][i % 3]} jam={jam} f={i} />
              <Sentuh w={1.15} h={1.7} d={1.1} position={[k.p[0], 0.85, k.p[1]]} {...ketukan(() => kerjakan(k))} />
            </group>
          );
          if (k.alat === 'sapu' || k.jenis === 'mejadebu') return <Tersapu key={k.id} a={a} k={k} beres={b} i={i} b={bawa} onKetuk={() => kerjakan(k)} />;
          const m = MAINAN[k.jenis];
          // with broom or watering can in the hand the finger leads the tool and picks nothing up
          const lewati = s.alat === 'sapu' || s.alat === 'gembor';
          return (
            <React.Fragment key={k.id}>
            {lewati && !b && <Sentuh w={0.75} h={0.7} d={0.7} position={[k.p[0], 0.35, k.p[1]]} {...ketukan(() => ambil(k.id))} />}
            <Benda id={k.id} ke={b ? tujuan(a, k) : [k.p[0], 0.01, k.p[1]]} b={bawa} kaku={b || lewati} jari={0.52} tinggi={0.32} s={(m?.s ?? 1.2) * (b && k.alat === 'tong' ? 0.72 : 1)}>
              <Diam n={m ? `mn-${k.jenis}${k.jenis === 'balok' ? '-rapi' : ''}` : `sp-${k.jenis}`} b={m?.b ?? SAMPAH_GEO[k.jenis as 'botol']} rotation={[0, b ? 0 : m?.r ?? i, 0]} />
            </Benda>
            </React.Fragment>
          );
        })}
        <Lalat di={sampah.slice(0, 3).map((k) => [k.p[0], 0.05, k.p[1]] as V3)} ada={(i) => !beres.includes(sampah[i].id)} s={0.8} />
        <Tokoh gaya={AVATAR_G[a === 'ruang' ? 'budi' : 'lala']} s={0.66} gerak={() => {
          const t = jam.current;
          const l = habis ? Math.abs(Math.sin(t * 4.4)) : 0;
          const o = habis ? { ...melambai(t), tangan: [[0.52, 2.2, 0.15], [-0.52, 2.2, 0.15]] as [V3, V3], siku: [[1, -0.2, 0.1], [-1, -0.2, 0.1]] as [V3, V3] } : s.alat ? { ...santai(t), raut: 'senang' as const } : santai(t);
          return { ...o, p: [0, (o.p?.[1] ?? 1.085) + 0.32 * l, 0], kaki: [[0.16, 0.14 + 0.32 * l, 0.02], [-0.16, 0.14 + 0.32 * l, -0.02]], mata: kedip(t), x: DI[a].anak[0], z: DI[a].anak[1], yaw: -0.42, toleh: habis ? 0 : -0.25 + 0.1 * Math.sin(t * 0.7) };
        }} />
        <Kupu ada={habis} at={[0.3, 1.9, 0.6]} lebar={3.6} />
        <Kilau at={kilauDi} no={s.no} r={0.9} />
        {habis && [[-3.2, 1.2, 0.8], [0.2, 1.7, 0.4], [3.0, 1.2, 0.9]].map((p, i) => <KilauAwal key={i} at={p as V3} tunda={i * 260} />)}
        {s.alat === 'tong' && <Cincin at={[DI[a].tong[0], 0.03, DI[a].tong[2]]} r={[0.95, 0.85]} jam={jam} />}
        {s.alat === 'rak' && <Cincin at={a === 'ruang' ? [DI.ruang.rak[0], 1.05, DI.ruang.rak[2] + 0.5] : [DI.halaman.rak[0], 0.03, DI.halaman.rak[2]]} r={a === 'ruang' ? [1.75, 1.15] : [1.15, 1.0]} tegak={a === 'ruang'} jam={jam} />}
        <Tanda at={[DI[a].kumpul[0] - 0.1, 0.75, DI[a].kumpul[2] - 0.5]} kecil>{a === 'ruang' ? 'Pengki' : 'Kumpulan daun'}</Tanda>
      </group>
      <Tetes dari={() => kerja.current.ujung} ke={() => lantai + 0.45} k={() => (kerja.current.siram ? 1 : 0)} arah={() => kerja.current.hadap} />
      {(['sapu', 'gembor', ...(a === 'ruang' ? ['rak'] : [])] as Array<'sapu' | 'gembor' | 'rak'>).map((id) => <Alat key={id} a={a} id={id} kerja={kerja} jam={jam} />)}
      <Papan z={4.65} w={11.6} judul={kalimatRawat(s, a).judul} />
    </>
  );
};
/** A burst of sparkles a little after it appears. */
const KilauAwal: React.FC<{ at: V3; tunda: number }> = ({ at, tunda }) => {
  const [no, set] = React.useState(0);
  useEffect(() => { const t = setTimeout(() => set(1), 350 + tunda); return () => clearTimeout(t); }, [tunda]);
  return <Kilau at={at} no={no} r={1.5} s={0.17} />;
};
export const RawatScene: React.FC = () => {
  const a = useUi((s) => s.sub.rawat) as AreaId;
  return <Ruang bingkai={BINGKAI[a]}><Isi key={a} a={a} /></Ruang>;
};
