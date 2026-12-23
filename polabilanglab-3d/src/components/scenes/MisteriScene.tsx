import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan } from '../three/kertas';
import { Hidupkan, Kilau, mantul } from '../three/efek';
import { Diam, sinar } from '../three/alat';
import { Benda, useBawa } from '../three/bawa';
import { Cetak, HURUF, tulis, useLuncur } from '../three/adegan';
import { G, HALUS, bola, cincin, gradasi, kotak, part, silinder, type Geo, type V3 } from '../three/model';
import { cekNilai, kalimatMisteri, misteriStore, pasMisteri, setNilai } from '../../store/labStore';
import { isiSlot, selisihBatang, urutan, type Slot } from '../../math/pola';
import { Rel, TidakDifoto, Ubin, WARNA } from './peraga';

/* Module 3: bars of unit blocks. The whole lies behind, its two parts in front of it; the purple bar is the unknown number. */

const BINGKAI: Bingkai = { w: 13.9, h: 9.6, at: [0, 1.8, 0.9], iso: [0, 5.4, 13] };
const [X0, L, BH, BD] = [-5.75, 11.3, 0.86, 0.66];
/** Height and depth of the two steps: the whole, and its parts. */
const [ATAS, BAWAH]: Array<[number, number]> = [[2.25, -1.85], [0.85, -0.85]];
const RELZ = 2.6;
const tangga = (): Geo => [
  ...([ATAS, BAWAH]).flatMap(([y, z]) => [part(kotak(12.5, y, 1, 0.06), (v) => gradasi('#b98146', '#d3a163', v.y / y + 0.5), { p: [0.1, y / 2, z] }), part(new THREE.BoxGeometry(12.1, 0.012, 0.8), '#f6efe1', { p: [0.1, y + 0.002, z] })]),
  part(kotak(0.2, 3.5, 2.1, 0.07), '#c48a4c', { p: [X0 - 0.13, 1.75, -1.35] }),
];
const TERANG: Record<string, [string, string]> = { biru: ['#3b7bd0', '#6ea3e6'], hijau: ['#2f9a5f', '#62c08c'], oranye: ['#e58127', '#f5ad62'], ungu: ['#7d4cc0', '#a984de'] };
const satuan = () => [part(kotak(0.94, 1, 1, 0.09), '#ffffff')];
const [M4, NOL, P, S] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
type Angka = React.RefObject<number>;

/** Row of `n` unit blocks; tens change between a dark and a light shade. The label sits in the middle of the row. */
const Deret: React.FC<{ n: Angka; mulai: Angka; u: Angka; y: number; z: number; warna: keyof typeof TERANG; label: string; pegang?: (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => void }> = ({ n, mulai, u, y, z, warna, label, pegang }) => {
  const m = useRef<THREE.InstancedMesh>(null);
  const [tag, kenop, area] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null), useRef<THREE.Mesh>(null)];
  const lalu = useRef('');
  useEffect(() => {
    const [a, b] = TERANG[warna].map((c) => new THREE.Color(c));
    for (let i = 0; i < 100; i++) m.current!.setColorAt(i, Math.floor(i / 10) % 2 ? b : a);
    m.current!.instanceColor!.needsUpdate = true;
    lalu.current = '';
  }, [warna]);
  useFrame(() => {
    const [k, a, q] = [n.current, X0 + mulai.current * u.current, u.current];
    const kunci = `${k}|${a}|${q}`;
    if (kunci === lalu.current) return;
    lalu.current = kunci;
    for (let i = 0; i < 100; i++) {
      const w = Math.max(0, Math.min(1, k - i));
      m.current!.setMatrixAt(i, M4.compose(P.set(a + (i + w / 2) * q, y + BH / 2, z), NOL, S.set(w * q, w ? BH : 0, w ? BD : 0)));
    }
    m.current!.instanceMatrix.needsUpdate = true;
    const akhir = a + k * q;
    tag.current!.position.set((a + akhir) / 2, y + BH / 2, z + BD / 2 + 0.03);
    kenop.current?.position.set(akhir + 0.06, y + BH / 2, z);
    if (area.current) { area.current.position.set((a + akhir) / 2 + 0.3, y + BH / 2, z + 0.3); area.current.scale.set(Math.max(1.4, akhir - a + 1.1), BH + 0.5, 0.4); }
  });
  return (
    <>
      <instancedMesh ref={m} args={[G('satuan', satuan), HALUS, 100]} castShadow receiveShadow frustumCulled={false} raycast={() => null} />
      <group ref={tag}><Cetak w={1.02} h={0.62} p={230} bening deps={[label, warna]} gambar={(g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(3, 3, W - 6, H - 6, H * 0.3); g.fill(); tulis(g, label, W / 2, H * 0.55, H * 0.78, W * 0.84, TERANG[warna][0], 'center', HURUF.biasa); }} /></group>
      {pegang && (
        <>
          <group ref={kenop}><Diam n="kenop" b={() => [part(silinder(0.13, 0.13, BH + 0.34, 20), '#5c35a0'), part(bola(20, 14), '#ffce4d', { p: [0, BH / 2 + 0.3, 0], s: 0.25 }), part(cincin(0.25, 0.025, 24), '#e0a82c', { p: [0, BH / 2 + 0.3, 0], r: [Math.PI / 2, 0, 0] })]} /></group>
          <mesh ref={area} onPointerDown={pegang} onClick={(e) => e.stopPropagation()} onPointerOver={() => (document.body.style.cursor = 'ew-resize')} onPointerOut={() => (document.body.style.cursor = '')}><boxGeometry /><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} /></mesh>
        </>
      )}
    </>
  );
};

/** Pulls the end of a bar: tells how many units long it is now. */
function useTarik(dasar: () => { x: number; u: number }, z: number, ubah: (n: number) => void, mulai: () => void, selesai: () => void) {
  const { camera, gl, controls } = useThree();
  return (e: { stopPropagation: () => void; nativeEvent: PointerEvent }) => {
    e.stopPropagation();
    const no = e.nativeEvent.pointerId;
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const { x, u } = dasar();
    const [ray, pl, v] = [new THREE.Raycaster(), new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), new THREE.Vector3()];
    const kini = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2), camera);
      return ray.ray.intersectPlane(pl, v)?.x ?? x;
    };
    const [awal, n0] = [kini(e.nativeEvent), misteriStore.get().nilai];
    mulai();
    const move = (ev: PointerEvent) => { if (ev.pointerId === no) ubah(Math.min((6.4 - x) / u, n0 + (kini(ev) - awal) / u)); };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== no) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (ctl) ctl.enabled = true;
      selesai();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
}

/* the mystery box */
const [KW, KH, KD] = [1.42, 1.22, 0.9];
const badan = (): Geo => [
  ...[-1, 1].flatMap((s) => [part(kotak(KW, KH, 0.09, 0.03), '#8456c4', { p: [0, KH / 2, s * (KD / 2 - 0.045)] }), part(kotak(0.09, KH, KD, 0.03), '#7446b4', { p: [s * (KW / 2 - 0.045), KH / 2, 0] })]),
  part(kotak(KW, 0.09, KD, 0.03), '#6a3fa8', { p: [0, 0.045, 0] }),
];
const tutup = (): Geo => [part(kotak(KW + 0.12, 0.17, KD + 0.12, 0.05), '#9b6fd8', { p: [0, 0.06, KD / 2] }), part(kotak(0.22, 0.19, KD + 0.14, 0.05), '#ffce4d', { p: [0, 0.062, KD / 2] })];
const KotakMisteri: React.FC<{ buka: boolean; teks: string }> = ({ buka, teks }) => {
  const [lid, isi] = [useRef<THREE.Group>(null), useRef<THREE.Group>(null)];
  const t = useRef(buka ? 9 : 0);
  useFrame(({ invalidate }, dt) => {
    const d = Math.min(dt, 0.04);
    if (buka && t.current < 9) t.current = t.current > 1.6 ? 9 : t.current + d;
    if (!buka && t.current > 0) t.current = Math.max(0, Math.min(t.current, 0.5) - d * 1.6);
    const u = t.current;
    lid.current!.rotation.x = -1.95 * (buka ? mantul(u) : u / 0.5);
    const e = buka ? mantul(u - 0.18) : Math.max(0, (u - 0.18) / 0.32);
    isi.current!.position.y = 0.1 + e * 0.78;
    isi.current!.visible = u > 0.05;
    if (u > 0 && u < 9) invalidate();
  });
  return (
    <group position={[0, -0.73, 0]}>
      <Diam n="km-badan" b={badan} />
      <Cetak w={0.92} h={0.92} p={220} bening position={[0, KH / 2 - 0.02, KD / 2 + 0.012]} deps={[]} gambar={(g, W, H) => { g.clearRect(0, 0, W, H); tulis(g, '?', W / 2, H * 0.56, H * 1.05, W, '#ffffff'); }} />
      <group ref={lid} position={[0, KH + 0.02, -KD / 2]}><Diam n="km-tutup" b={tutup} /></group>
      <group ref={isi} visible={false}><Ubin teks={teks} rupa="ungu" w={1.18} h={1.3} /></group>
    </group>
  );
};

const WARNA_SLOT: Record<Slot, keyof typeof TERANG> = { a: 'hijau', b: 'oranye', c: 'biru' };
const Peraga: React.FC = () => {
  const s = misteriStore.use((v) => v);
  const v = isiSlot(s.soal);
  const { x } = s.soal;
  const pas = pasMisteri(s);
  const kini: Record<Slot, number> = { ...v, [x]: s.nilai };
  // one unit is as wide as the longest row allows; it keeps its width while a finger is pulling
  const [seret, setSeret] = React.useState<number | null>(null);
  const lebar = L / Math.max(v.c, kini.a + kini.b, kini.c);
  const u = useLuncur(seret ?? lebar, 5);
  const [a, b, c, nol] = [useLuncur(kini.a, 9), useLuncur(kini.b, 9), useLuncur(kini.c, 9), useRef(0)];
  const n: Record<Slot, Angka> = { a, b, c };
  const [y, z] = x === 'c' ? ATAS : BAWAH;
  void y;
  const tarik = useTarik(() => ({ x: X0 + (x === 'b' ? v.a * u.current : 0), u: u.current }), z + BD / 2, (q) => setNilai(q, true), () => setSeret(u.current), () => { setSeret(null); cekNilai(); });
  const garis = useRef<THREE.Group>(null);
  const beda = useRef<THREE.Group>(null);
  const d = selisihBatang(s.soal, s.nilai);
  useFrame(() => {
    // the end that the purple bar has to reach
    const ujung = X0 + (x === 'c' ? a.current + b.current : c.current) * u.current;
    const sini = X0 + (x === 'c' ? c.current : a.current + b.current) * u.current;
    garis.current!.position.x = ujung + 0.02;
    beda.current!.visible = s.lensa && Math.abs(ujung - sini) > 0.04;
    beda.current!.position.x = (ujung + sini) / 2;
    beda.current!.children[0].scale.x = Math.abs(ujung - sini);
  });
  const label = (q: Slot) => String(kini[q]);
  const [p1, op, p2, p3] = urutan(s.soal.bentuk);
  const px = (q: Slot): V3 => [[-3.7, 0, 3.7][[p1, p2, p3].indexOf(q)], 0.3 + 0.73, RELZ];
  const bw = useBawa([], [0, 1, RELZ], () => undefined, () => undefined);
  const dekatZ = BAWAH[1] + BD / 2 + 0.1;
  return (
    <>
      <Diam n="tangga" b={tangga} />
      {(['c', 'a', 'b'] as const).map((q) => <Deret key={q} n={n[q]} mulai={q === 'b' ? a : nol} u={u} y={(q === 'c' ? ATAS : BAWAH)[0]} z={(q === 'c' ? ATAS : BAWAH)[1]} warna={q === x ? 'ungu' : WARNA_SLOT[q]} label={label(q)} pegang={q === x ? tarik : undefined} />)}
      <group ref={garis}>{Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[0, 0.98 + i * 0.29, dekatZ - (i > 3 ? 0.98 : 0)]} material={sinar(pas ? WARNA.tambah : '#f0a63a', 1.1)}><boxGeometry args={[0.055, 0.17, 0.03]} /></mesh>)}</group>
      <group ref={beda} position={[0, (x === 'c' ? ATAS : BAWAH)[0] + BH / 2, (x === 'c' ? ATAS : BAWAH)[1] + BD / 2 + 0.06]}>
        <mesh material={sinar(d > 0 ? '#ffd873' : '#f59ab9', 1, 0.62)}><boxGeometry args={[1, BH * 0.94, 0.04]} /></mesh>
        <Cetak w={1.7} h={0.5} p={200} bening position={[0, 0.72, 0.12]} deps={[d]} gambar={(g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = d > 0 ? WARNA.beda : WARNA.kurang; g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, H * 0.3); g.fill(); tulis(g, d > 0 ? `kurang ${d}` : `lebih ${-d}`, W / 2, H * 0.55, H * 0.66, W * 0.88, d > 0 ? '#3a2a00' : '#ffffff', 'center', HURUF.biasa); }} />
      </group>
      <Kilau at={[0, 2.2, 0]} no={s.no} r={2.6} s={0.18} />
      <TidakDifoto>
        <Rel w={10.4} h={0.32} d={1.15} at={[0, 0, RELZ]} />
        {(['a', 'b', 'c'] as const).map((q) => (
          <Benda key={q} id={q} b={bw} ke={px(q)} kaku tinggi={0}>
            {q === x ? <KotakMisteri buka={pas} teks={String(v[q])} /> : <group position={[0, -0.73, 0]}><Ubin teks={String(v[q])} rupa="kayu" /></group>}
          </Benda>
        ))}
        {[[-1.85, op], [1.85, '=']].map(([q, t]) => <group key={q} position={[q as number, 0.3, RELZ]}><Ubin teks={t as string} rupa="tanda" w={0.98} h={1.1} /></group>)}
      </TidakDifoto>
    </>
  );
};
export const MisteriScene: React.FC = () => {
  const s = misteriStore.use((v) => v);
  const kalimat = useMemo(() => kalimatMisteri(s), [s]);
  return (
    <Ruang bingkai={BINGKAI}>
      <Hidupkan />
      <Peraga />
      <Kertas x={0} z={2.2} w={13} d={4.4} />
      <TidakDifoto><Papan z={5.4} w={12} {...kalimat} /></TidakDifoto>
    </Ruang>
  );
};
