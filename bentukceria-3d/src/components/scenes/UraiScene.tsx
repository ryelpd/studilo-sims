import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Gunting } from '../three/benda';
import { KepingB, TEBAL } from '../three/keping';
import { Cetak, Miring, Sentuh, tulis } from '../three/adegan';
import { kotak, part, type Geo } from '../three/model';
import { gunting, kalimatGunting, sebutBentuk, terpotong, uraiStore, type Urai } from '../../store/labStore';
import * as sfx from '../../math/sfx';
import { BAHAN, JENIS, SEMUA_JENIS, diJalur, hitung, panjangJalur, potongan, pusat, putarTitik, selesaiUrai, tingkat, tunggal, type Pt } from '../../math/bentuk';
import { PapanMagnet, TidakDifoto, rad } from './panggung';
import { CY, PAPAN, S } from './cetakan';

/* Module 4: a shape on the magnet board, dashed lines, and scissors that cut along them. */

const BINGKAI: Bingkai = { w: 13.4, h: 10.2, at: [0, 2.4, 0.8], iso: [0, 4.4, 13] };
const Z0 = PAPAN.z + 0.045;
/** Dashes along a path as one mesh. */
function putus(g: Pt[]): THREE.BufferGeometry {
  const L = panjangJalur(g);
  const n = Math.max(3, Math.round(L / 0.42));
  return mergeGeometries(Array.from({ length: n }, (_, i) => {
    const { p, a } = diJalur(g, (i + 0.5) / n);
    const q = new THREE.CapsuleGeometry(0.042, (L / n) * 0.44, 4, 8);
    return q.rotateZ(Math.PI / 2 + a).translate(p[0], p[1], 0);
  }))!;
}
const jalur = (g: Pt[]) => new THREE.TubeGeometry(g.slice(1).reduce((c, q, i) => { c.add(new THREE.LineCurve3(new THREE.Vector3(...g[i], 0), new THREE.Vector3(...q, 0))); return c; }, new THREE.CurvePath<THREE.Vector3>()), 160, 0.05, 6, false);
const Garis: React.FC<{ g: Pt[]; aktif: boolean; onKetuk: () => void }> = ({ g, aktif, onKetuk }) => {
  const [a, b] = useMemo(() => { const p = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(g.map((q) => new THREE.Vector3(q[0], q[1], 0)), false, 'catmullrom', 0), Math.max(24, g.length * 2), 0.36, 6, false); return [putus(g), p]; }, [g]);
  useEffect(() => () => { a.dispose(); b.dispose(); }, [a, b]);
  return <><mesh geometry={a} material={sinar(aktif ? '#ffffff' : '#dfe8f5', aktif ? 1.35 : 1, aktif ? 1 : 0.75)} /><mesh geometry={b} {...ketukan(onKetuk)}><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh></>;
};
/** A piece that springs to its new place after the cut. */
const Lepas: React.FC<{ g: Pt; children: React.ReactNode }> = ({ g, children }) => {
  const o = useRef<THREE.Group>(null);
  const st = useRef({ a: [0, 0] as Pt, ke: [0, 0] as Pt, t: 9 });
  useFrame(({ invalidate }, dt) => {
    const s = st.current;
    if (s.ke[0] !== g[0] || s.ke[1] !== g[1]) [s.a, s.ke, s.t] = [[o.current!.position.x, o.current!.position.y], g, -0.08];
    if (s.t > 1.4) return;
    s.t += Math.min(dt, 0.05);
    const k = s.t > 1.4 ? 1 : mantul(Math.max(0, s.t));
    o.current!.position.set(s.a[0] + (s.ke[0] - s.a[0]) * k, s.a[1] + (s.ke[1] - s.a[1]) * k, 0);
    invalidate();
  });
  return <group ref={o}>{children}</group>;
};
const [RAY, BID, V] = [new THREE.Raycaster(), new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Vector3()];
/** The scissors: cut by themselves, or follow the finger along the line. */
const GuntingJalan: React.FC<{ s: Urai; g: Pt[]; geser: Pt; z: number; selesai: boolean }> = ({ s, g, geser, z, selesai }) => {
  const o = useRef<THREE.Group>(null);
  const [ba, bb] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const bekas = useRef<THREE.Mesh>(null);
  const st = useRef({ u: 0, a: 0, buka: 0.3, jam: 0, kres: 0, tarik: false, kunci: '' });
  const { camera, gl, controls, invalidate } = useThree();
  const tube = useMemo(() => jalur(g), [g]);
  useEffect(() => () => tube.dispose(), [tube]);
  const L = panjangJalur(g);
  const kini = useRef({ s, selesai });
  kini.current = { s, selesai };
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const q = st.current;
    const kunci = `${s.bahan}${s.cara}${s.sudah.length}`;
    if (q.kunci !== kunci) [q.kunci, q.u, q.tarik] = [kunci, 0, false];
    q.jam += dt;
    const lama = q.u;
    if (s.jalan && !q.tarik) q.u = Math.min(1, q.u + dt / (0.55 + L * 0.2));
    const maju = (q.u - lama) * L;
    if (s.jalan || q.tarik) {
      q.kres += maju;
      if (q.kres > 0.75) { q.kres = 0; sfx.kres(); }
    }
    const { p, a } = diJalur(g, q.u);
    const jalan = s.jalan || q.tarik;
    // off the board when everything is cut, otherwise with the crossing of the blades on the line
    const pr = rad(s.putar);
    const [rx, ry] = putarTitik([5.1, -1.75], s.putar);
    const arah = selesai ? 2.2 + pr : a;
    const ayun = !jalan && !selesai ? -0.18 + Math.sin(q.jam * 3) * 0.1 : 0;
    const tx = selesai ? rx : p[0] + geser[0] + Math.cos(a) * (ayun - 0.42);
    const ty = selesai ? ry : p[1] + geser[1] + Math.sin(a) * (ayun - 0.42);
    const e = 1 - Math.exp(-dt * (jalan ? 26 : 9));
    const G = o.current!;
    G.position.x += (tx - G.position.x) * e;
    G.position.y += (ty - G.position.y) * e;
    G.position.z = selesai ? 0.14 : z + 0.12;
    const d = Math.atan2(Math.sin(arah - q.a), Math.cos(arah - q.a));
    q.a += d * (1 - Math.exp(-dt * 13));
    G.rotation.z = q.a;
    const buka = jalan ? 0.06 + 0.24 * Math.abs(Math.cos(q.u * L * 3.2)) : selesai ? 0.12 : 0.26 + 0.05 * Math.sin(q.jam * 3);
    q.buka += (buka - q.buka) * (1 - Math.exp(-dt * 22));
    ba.current!.rotation.z = q.buka;
    bb.current!.rotation.z = -q.buka;
    bekas.current!.visible = !selesai && q.u > 0.01;
    tube.setDrawRange(0, Math.floor(q.u * 160) * 36);
    if (q.u >= 0.985 && !selesai && !s.sudah.includes(s.cara) && (jalan || lama < 0.985)) { q.tarik = false; terpotong(); }
    invalidate();
  });
  const pegang = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
    e.stopPropagation();
    if (kini.current.s.jalan || kini.current.selesai) return;
    const no = e.nativeEvent.pointerId;
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    let [mx, my, geserJari] = [e.nativeEvent.clientX, e.nativeEvent.clientY, false];
    const ke = (ev: PointerEvent): Pt => {
      const r = gl.domElement.getBoundingClientRect();
      RAY.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      BID.constant = -(Z0 + (z + 0.12) * S);
      RAY.ray.intersectPlane(BID, V);
      const [x, y] = putarTitik([V.x / S, (V.y - CY) / S], kini.current.s.putar);
      return [x - geser[0], y - geser[1]];
    };
    const awal = ke(e.nativeEvent);
    const p0 = diJalur(g, st.current.u).p;
    const beda: Pt = [p0[0] - awal[0], p0[1] - awal[1]];
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      if (!geserJari && Math.hypot(ev.clientX - mx, ev.clientY - my) < 7) return;
      geserJari = true;
      st.current.tarik = true;
      const f = ke(ev);
      const t: Pt = [f[0] + beda[0], f[1] + beda[1]];
      // the nearest point a little further along the line: never back, never a leap to the other end
      let [best, d] = [st.current.u, Infinity];
      for (let u = st.current.u; u <= Math.min(1, st.current.u + 1.6 / L); u += 0.01) { const { p } = diJalur(g, u); const l = Math.hypot(p[0] - t[0], p[1] - t[1]); if (l < d) [best, d] = [u, l]; }
      st.current.u = best > 0.97 ? 1 : best;
      invalidate();
    };
    const lepas = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', lepas);
      window.removeEventListener('pointercancel', lepas);
      if (ctl) ctl.enabled = true;
      st.current.tarik = false;
      if (!geserJari && ev.type === 'pointerup') gunting();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', lepas);
    window.addEventListener('pointercancel', lepas);
  };
  return (
    <>
      <mesh ref={bekas} geometry={tube} material={sinar('#ff9d1c', 1.35)} position={[geser[0], geser[1], z + 0.012]} />
      <group ref={o} position={[g[0][0] - 1, g[0][1], z]} scale={0.95}>
        <TidakDifoto><Gunting a={ba} b={bb} /></TidakDifoto>
        <mesh position={[0.1, 0, 0.1]} onPointerDown={pegang} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}><boxGeometry args={[3.0, 1.5, 0.2]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
      </group>
    </>
  );
};
const plakat = (): Geo => [part(kotak(3.0, 1.12, 0.14, 0.05), '#e3b97c'), part(kotak(3.1, 0.18, 0.7, 0.06), '#c08a4c', { p: [0, -0.6, 0] })];
const Isi: React.FC = () => {
  const s = uraiStore.use((v) => v);
  const { cara, utuh } = BAHAN[s.bahan];
  const isi = potongan(s.bahan, s.sudah);
  const lv = useMemo(() => tingkat(utuh.map((q) => q.p)), [utuh]);
  const selesai = selesaiUrai(s.bahan, s.sudah);
  const satu = tunggal(s.bahan);
  const atas = (Math.max(...lv) + 1) * TEBAL + 0.02;
  const c = cara[s.cara];
  const di = (i: number | undefined): Pt => (i === undefined ? [0, 0] : isi[i].geser);
  const banyak = Object.fromEntries(hitung(isi.map((q) => q.j)).map((q) => [q.j, q.n]));
  return (
    <>
      <Hidupkan />
      <PapanMagnet w={PAPAN.w} h={PAPAN.h} z={PAPAN.z} />
      <group position={[0, CY, Z0]} scale={S}>
        <Miring z={-rad(s.putar)}>
          {isi.map((q, i) => {
            const [x, y] = pusat(q.p);
            return (
              <Lepas key={`${s.bahan}${satu && s.sudah.length}${satu ? s.sudah[0] : ''}${i}`} g={q.geser}>
                <group position={[0, 0, satu ? 0 : lv[i] * TEBAL]}><KepingB p={q.p} warna={q.warna} /></group>
                {selesai && <Tanda at={q.p.length === 3 ? [q.p.reduce((a, v) => a + v[0], 0) / 3, q.p.reduce((a, v) => a + v[1], 0) / 3, 0.5] : [x, y, 0.5]} kecil>{satu ? q.nama : JENIS[q.j].nama}</Tanda>}
              </Lepas>
            );
          })}
          {!selesai && cara.map((k, i) => !s.sudah.includes(i) && <group key={`${s.bahan}${i}`} position={[di(k.di)[0], di(k.di)[1], atas]}><Garis g={k.garis} aktif={i === s.cara} onKetuk={() => gunting(i)} /></group>)}
          <GuntingJalan s={s} g={c.garis} geser={di(c.di)} z={atas} selesai={selesai} />
        </Miring>
      </group>
      <Kilau at={[0, CY, 0.4]} no={selesai ? s.no : 0} r={2.8} s={0.16} />
      <TidakDifoto>{SEMUA_JENIS.map((j, i) => (
        <group key={j} position={[(i - 1) * 3.55, 0.72, 2.35]} rotation={[-0.12, 0, 0]}>
          <Diam n="u4-plakat" b={plakat} />
          <Cetak w={2.84} h={0.96} p={260} position={[0, 0, 0.073]} deps={[j, banyak[j] ?? 0]} gambar={(g, W, H) => {
            g.fillStyle = '#ffffff';
            g.fillRect(0, 0, W, H);
            const n = banyak[j] ?? 0;
            g.fillStyle = n ? '#26477d' : '#b7c2d2';
            const [x, y, r] = [H * 0.52, H * 0.5, H * 0.3];
            g.beginPath();
            if (j === 'segitiga') { g.moveTo(x - r, y + r * 0.8); g.lineTo(x + r, y + r * 0.8); g.lineTo(x, y - r * 0.9); } else if (j === 'segiempat') g.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7); else g.arc(x, y, r * 0.92, 0, 7);
            g.fill();
            tulis(g, `${n} ${JENIS[j].nama}`, H * 0.98, H * 0.55, H * 0.5, W - H * 1.1, n ? '#26477d' : '#9aa6b8', 'left');
          }} />
          <Sentuh w={3} h={1.4} d={0.3} {...ketukan(() => sebutBentuk(j))} />
        </group>
      ))}</TidakDifoto>
      <Kertas x={0} z={2.4} w={11.6} d={2.1} />
      <Papan z={4.95} w={11.6} {...kalimatGunting(s)} />
    </>
  );
};
export const UraiScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
