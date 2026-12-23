import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { N, SEMUA_WARNA, WARNA, tersembunyi, type Kubus, type P3 } from '../../math/kubus';
import { tembusStore } from '../../store/labStore';
import { Cetak, HURUF, tulis } from './adegan';
import { G, batang, kotak, part, type Geo } from './model';
import { mata, useKayu } from './Ruang';

/* The board and its cubes: they drop in, fall when nothing holds them, glide apart, and turn to glass. */

export const U = 0.92;
/** top of the wooden board */
export const Y0 = 0.34;
const MUAT = 460;
/** middle of a cube on the board, in the scene */
export const pusat = (p: P3, out = new THREE.Vector3()) => out.set((p[0] - N / 2 + 0.5) * U, Y0 + (p[1] + 0.5) * U, (p[2] - N / 2 + 0.5) * U);
export const geoKubus = (): Geo => [part(kotak(0.985, 0.985, 0.985, 0.045), (v) => ([v.x, v.y, v.z].filter((q) => Math.abs(q) > 0.452).length > 1 ? '#a9a9a9' : '#ffffff'))];
/** Every face has the colour of the drawing it belongs to: front, top, sides. */
const geoMuka = (): Geo => [part(kotak(0.985, 0.985, 0.985, 0.045), (v) => { const a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)]; if (a.filter((q) => q > 0.452).length > 1) return '#5c6470'; return a[1] > 0.452 ? '#f2b52d' : a[2] > 0.452 ? '#3f7fd0' : '#e8694f'; }, { flat: true })];
const geoRangka = (): Geo => [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => { const [p, q, h] = [a * 0.488, b * 0.488, 0.488]; return [...batang([-h, p, q], [h, p, q], 0.012, '#ffffff'), ...batang([p, -h, q], [p, h, q], 0.012, '#ffffff'), ...batang([p, q, -h], [p, q, h], 0.012, '#ffffff')]; }));
export const PADAT = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.56, clearcoat: 0.22, clearcoatRoughness: 0.45, envMapIntensity: 0.85 });
const BENING = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 0.6 });
const RANGKA = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
const TAK_TAMPAK = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
const DADU = new THREE.BoxGeometry(1, 1, 1);

interface Hidup { p: THREE.Vector3; ke: THREE.Vector3; g: THREE.Vector3; gKe: THREE.Vector3; vy: number; s: number; tunda: number; mati: boolean; c: THREE.Color; cKe: THREE.Color; id: number; hantu: boolean }
const [M, S, Q, V] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
const kenaP3 = (v: THREE.Vector3): P3 => [Math.round(v.x), Math.round(v.y), Math.round(v.z)];

export const Kubuskubus: React.FC<{
  ks: Kubus[];
  warna: (k: Kubus) => string;
  /** how far this cube is moved away from its place */
  geser?: (k: Kubus) => P3;
  xray?: boolean;
  /** these cubes are glass, whatever the X-ray says */
  hantu?: ((k: Kubus) => boolean) | null;
  muka?: boolean;
  onKena?: (k: Kubus, n: P3) => void;
  onLewat?: (k: Kubus | null, n: P3) => void;
}> = ({ ks, warna, geser, xray, hantu, muka, onKena, onLewat }) => {
  const [padat, bening, rangka, sentuh] = [useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null), useRef<THREE.InstancedMesh>(null)];
  const invalidate = useThree((v) => v.invalidate);
  const hidup = useRef(new Map<number, Hidup>());
  const sembunyi = useRef<{ s: Set<number>; ks: Kubus[] | null; d: THREE.Vector3 }>({ s: new Set(), ks: null, d: new THREE.Vector3() });
  useLayoutEffect(() => {
    const m = hidup.current;
    const ada = new Set(ks.map((k) => k.id));
    let baru = 0;
    for (const h of m.values()) if (!ada.has(h.id)) h.mati = true;
    const banyak = ks.filter((k) => !m.has(k.id)).length;
    ks.forEach((k, i) => {
      const g = geser?.(k) ?? [0, 0, 0];
      const c = warna(k);
      let h = m.get(k.id);
      if (!h) {
        h = { id: k.id, p: pusat(k.p), ke: new THREE.Vector3(), g: new THREE.Vector3(...g), gKe: new THREE.Vector3(), vy: 0, s: 0, tunda: banyak > 1 ? baru++ * Math.min(0.022, 0.6 / banyak) : 0, mati: false, c: new THREE.Color(c), cKe: new THREE.Color(), hantu: false };
        // one new cube is pushed on, a whole shape rains down
        h.p.y += banyak > 1 ? 0.9 : 0.35;
        m.set(k.id, h);
      }
      pusat(k.p, h.ke);
      h.gKe.set(...g);
      h.cKe.set(c);
      h.hantu = !!hantu?.(k);
      sentuh.current!.setMatrixAt(i, M.compose(V.copy(h.ke).add(h.gKe), Q, S.setScalar(U)));
    });
    sentuh.current!.count = ks.length;
    sentuh.current!.instanceMatrix.needsUpdate = true;
    sentuh.current!.computeBoundingSphere();
    invalidate();
  });
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04);
    let gerak = false;
    const e = (k: number) => 1 - Math.exp(-dt * k);
    if (xray && (sembunyi.current.ks !== ks || sembunyi.current.d.distanceTo(mata) > 0.03)) {
      sembunyi.current = { ks, d: mata.clone(), s: tersembunyi(ks, [mata.x, mata.y, mata.z]) };
      const n = sembunyi.current.s.size;
      if (tembusStore.get().n !== n) queueMicrotask(() => tembusStore.set({ n }));
    }
    let [a, b] = [0, 0];
    for (const h of hidup.current.values()) {
      if (h.tunda > 0) { h.tunda -= dt; gerak = true; continue; }
      if (h.mati) { h.s -= dt * 7; if (h.s <= 0) { hidup.current.delete(h.id); continue; } gerak = true; } else if (h.s < 1) { h.s = Math.min(1, h.s + dt * 6); gerak = true; }
      if (h.p.y > h.ke.y + 0.0005) {
        // free fall, and a little bounce
        h.vy -= dt * 34;
        h.p.y += h.vy * dt;
        if (h.p.y <= h.ke.y) { h.p.y = h.ke.y; h.vy = h.vy < -2.4 ? -h.vy * 0.2 : 0; if (h.vy) h.p.y += 0.001; }
        gerak = true;
      } else { h.p.y = h.ke.y; h.vy = 0; }
      h.p.x = h.ke.x; h.p.z = h.ke.z;
      if (h.g.distanceToSquared(h.gKe) > 1e-7) { h.g.lerp(h.gKe, e(13)); gerak = true; } else h.g.copy(h.gKe);
      if (Math.abs(h.c.r - h.cKe.r) + Math.abs(h.c.g - h.cKe.g) + Math.abs(h.c.b - h.cKe.b) > 0.004) { h.c.lerp(h.cKe, e(10)); gerak = true; } else h.c.copy(h.cKe);
      M.compose(V.copy(h.p).add(h.g), Q, S.setScalar(U * (h.mati ? h.s : 1 - (1 - h.s) ** 3)));
      if (hantu ? h.hantu : xray && !sembunyi.current.s.has(h.id)) {
        bening.current!.setMatrixAt(b, M);
        bening.current!.setColorAt(b, h.c);
        rangka.current!.setMatrixAt(b, M);
        rangka.current!.setColorAt(b++, h.c);
      } else { padat.current!.setMatrixAt(a, M); padat.current!.setColorAt(a++, h.c); }
    }
    for (const [r, n] of [[padat, a], [bening, b], [rangka, b]] as const) {
      const o = r.current!;
      o.count = n;
      o.visible = n > 0;
      o.instanceMatrix.needsUpdate = true;
      if (o.instanceColor) o.instanceColor.needsUpdate = true;
    }
    if (gerak) invalidate();
  });
  const lewat = useRef('');
  const pandu = (e: { instanceId?: number; face?: THREE.Face | null }) => { const k = ks[e.instanceId ?? -1]; return k && e.face ? { k, n: kenaP3(e.face.normal) } : null; };
  return (
    <group>
      <instancedMesh ref={padat} args={[muka ? G('kb-muka', geoMuka) : G('kb-kubus', geoKubus), PADAT, MUAT]} castShadow receiveShadow frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={bening} args={[muka ? G('kb-muka', geoMuka) : G('kb-kubus', geoKubus), BENING, MUAT]} frustumCulled={false} raycast={() => null} renderOrder={2} />
      <instancedMesh ref={rangka} args={[G('kb-rangka', geoRangka), RANGKA, MUAT]} frustumCulled={false} raycast={() => null} />
      <instancedMesh
        ref={sentuh}
        args={[DADU, TAK_TAMPAK, MUAT]}
        frustumCulled={false}
        onClick={(e) => { if (e.delta > 7) return; const q = pandu(e); if (q && onKena) { e.stopPropagation(); onKena(q.k, q.n); } }}
        onPointerMove={(e) => { if (e.pointerType !== 'mouse' || !onLewat) return; const q = pandu(e); if (!q) return; e.stopPropagation(); const s = `${q.k.id}${q.n}`; if (s === lewat.current) return; lewat.current = s; onLewat(q.k, q.n); }}
        onPointerOut={() => { lewat.current = ''; onLewat?.(null, [0, 0, 0]); }}
      />
    </group>
  );
};

/** Shows where the next cube will go, or which one will be taken away. */
export const Bayangan: React.FC<{ p: P3 | null; warna: string; isi?: boolean }> = ({ p, warna, isi = true }) => {
  const m = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, depthWrite: false }), []);
  const r = useMemo(() => new THREE.MeshBasicMaterial(), []);
  m.color.set(warna);
  r.color.set(warna);
  if (!p) return null;
  return (
    <group position={pusat(p)} scale={U * (isi ? 0.98 : 1.03)}>
      {isi && <mesh geometry={DADU} material={m} raycast={() => null} />}
      <mesh geometry={G('kb-rangka', geoRangka)} material={r} raycast={() => null} />
    </group>
  );
};

const LEBAR = N * U;
const TEPI = 0.86;
export const PAPAN_W = LEBAR + TEPI * 2;
/** Wooden board with 6 × 6 squares and the names of its sides, each readable from where it is. */
export const PapanSusun: React.FC<{ onKetuk: (p: P3) => void; onLewat?: (p: P3 | null) => void; sorot?: string | null }> = ({ onKetuk, onLewat, sorot }) => {
  const kayu = useKayu(1, 1);
  const lewat = useRef('');
  const petak = (v: THREE.Vector3): P3 | null => { const [x, z] = [Math.floor(v.x / U + N / 2), Math.floor(v.z / U + N / 2)]; return x >= 0 && z >= 0 && x < N && z < N ? [x, 0, z] : null; };
  return (
    <group>
      <mesh position={[0, Y0 / 2, 0]} castShadow receiveShadow geometry={useMemo(() => kotak(PAPAN_W, Y0, PAPAN_W, 0.1), [])}><meshStandardMaterial map={kayu} color="#e9c79a" roughness={0.7} /></mesh>
      <Cetak w={PAPAN_W - 0.16} h={PAPAN_W - 0.16} p={190} position={[0, Y0 + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} deps={[sorot]}
        onClick={(e) => { if (e.delta > 7) return; const p = petak(e.point); if (p) { e.stopPropagation(); onKetuk(p); } }}
        onPointerMove={(e) => { if (e.pointerType !== 'mouse' || !onLewat) return; const p = petak(e.point); const s = String(p); if (s === lewat.current) return; lewat.current = s; onLewat(p); }}
        onPointerOut={() => { lewat.current = ''; onLewat?.(null); }}
        gambar={(g, W, H, P) => {
          g.fillStyle = '#ffffff';
          g.fillRect(0, 0, W, H);
          const [a, l] = [(W - LEBAR * P) / 2, LEBAR * P];
          for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { g.fillStyle = (i + j) % 2 ? '#eef1f5' : '#f8f9fb'; g.fillRect(a + (i * l) / N, a + (j * l) / N, l / N, l / N); }
          g.strokeStyle = '#9aa7b8';
          g.lineWidth = 0.022 * P;
          for (let i = 0; i <= N; i++) { const q = a + (i * l) / N; g.beginPath(); g.moveTo(q, a); g.lineTo(q, a + l); g.moveTo(a, q); g.lineTo(a + l, q); g.stroke(); }
          for (const [t, id, r] of [['DEPAN', 'depan', 0], ['KANAN', 'kanan', -Math.PI / 2], ['BELAKANG', 'belakang', Math.PI], ['KIRI', 'kiri', Math.PI / 2]] as const) {
            g.save();
            g.translate(W / 2, H / 2);
            g.rotate(r);
            if (sorot === id) { g.fillStyle = '#26477d'; g.beginPath(); g.roundRect(-1.35 * P, W / 2 - a * 0.86, 2.7 * P, a * 0.74, 0.12 * P); g.fill(); }
            tulis(g, t, 0, W / 2 - a * 0.47, 0.4 * P, 3 * P, sorot === id ? '#ffffff' : '#26477d', 'center', HURUF.biasa);
            g.restore();
          }
        }} />
    </group>
  );
};
export const hexWarna = Object.fromEntries(SEMUA_WARNA.map((w) => [w, WARNA[w].hex])) as Record<string, string>;
/** Ghost under the mouse; touch screens never see it. */
export function useLewat() {
  const [l, setL] = useState<{ p: P3; hapus: boolean } | null>(null);
  const invalidate = useThree((v) => v.invalidate);
  useEffect(() => invalidate(), [l, invalidate]);
  return [l, setL] as const;
}
