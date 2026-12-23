import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Papan, Tanda, ketukan } from '../three/kertas';
import { Diam, sinar } from '../three/alat';
import { Hidupkan, Kilau } from '../three/efek';
import { Benda, useBawa, type Tempat } from '../three/bawa';
import { Barang } from '../three/benda';
import { KepingB, Datar } from '../three/keping';
import { Cetak, Miring, Sentuh, tulis } from '../three/adegan';
import { gradasi, kotak, part, type Geo, type V3 } from '../three/model';
import { kalimatBentuk, kembalikan, lensaStore, periksa, sebutBentuk } from '../../store/labStore';
import { BENDA, JENIS, SEMUA_BENDA, SEMUA_JENIS, dasar, garisBenda, type BendaId, type JenisId, type Pt } from '../../math/bentuk';
import { Batang, Butir3, Muncul, PapanMagnet, rad } from './panggung';

/* Module 1: two cupboards with twelve things, a white board in the middle, and the lens that draws the shape over a thing. */

const BINGKAI: Bingkai = { w: 13.7, h: 10.2, at: [0, 2.05, 1.0], iso: [0, 5.6, 13] };
const ZB = -0.7;
const CY = 2.77;
const [LW, LH, LX, LZ] = [3.4, 5.1, 4.92, -0.55];
const KECIL = 0.58;
const lemari = (): Geo => [
  part(kotak(LW, LH, 0.08, 0.03), '#f3e4c8', { p: [0, LH / 2, -0.5] }),
  ...[-LW / 2, 0, LW / 2].map((x) => part(kotak(x ? 0.14 : 0.08, LH, 1.05, 0.04), (v) => gradasi('#c08a4c', '#d9a865', v.y / LH + 0.5), { p: [x, LH / 2, 0] })),
  ...[0.07, 1.73, 3.38, LH - 0.03].map((y) => part(kotak(LW + (y > 4.5 ? 0.24 : 0), 0.13, 1.1, 0.04), '#e3b97c', { p: [0, y, 0] })),
];
const rel = (): Geo => [part(kotak(2.5, 0.62, 0.62, 0.08), (v) => (v.y > 0.26 ? '#efc684' : '#d9a865')), part(kotak(2.2, 0.03, 0.26, 0.012), '#8a5a2c', { p: [0, 0.305, -0.06] })];
const alas = (b: BendaId) => -Math.min(...garisBenda(b).map((q) => q[1]));
const rumah = (b: BendaId): V3 => { const i = SEMUA_BENDA.indexOf(b); const [k, n] = [i < 6 ? -1 : 1, i % 6]; return [k * LX + (n % 2 ? 0.84 : -0.84), [3.45, 1.8, 0.14][Math.floor(n / 2)] + alas(b) * KECIL + 0.01, LZ + 0.12]; };
const warnaGaris = '#1d6fe0';
/** The outline over the thing; `n` sides are counted already. */
const Lensa: React.FC<{ b: BendaId; n: number; s: number }> = ({ b, n, s }) => {
  const g = garisBenda(b);
  const bulat = BENDA[b].j === 'lingkaran';
  const R = g[0][1];
  const jam = useRef(0);
  const bola = useRef<THREE.Group>(null);
  const cincin = useMemo(() => (bulat ? new THREE.TorusGeometry(R, 0.05 / s ** 0.5, 10, 120) : null), [bulat, R, s]);
  useFrame((_, dt) => {
    jam.current += Math.min(dt, 0.05);
    if (!bola.current) return;
    const a = Math.PI / 2 - jam.current * 2.1;
    bola.current.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
  });
  const r = 0.05 / s ** 0.5;
  return (
    <group position={[0, 0, 0.27]}>
      <Datar p={g} warna="#7fb2ff" o={0.34} z={-0.02} />
      {cincin && <mesh geometry={cincin} material={sinar('#ff9d1c', 1.35)} />}
      {bulat && <group ref={bola}><Butir3 p={[0, 0]} r={r * 2.4} m={sinar('#fff0b0', 1.6)} /></group>}
      {!bulat && g.map((q, i) => {
        const w = g[(i + 1) % g.length];
        const kena = i < n;
        const [mx, my] = [(q[0] + w[0]) / 2, (q[1] + w[1]) / 2];
        const l = Math.hypot(w[0] - q[0], w[1] - q[1]);
        const luar: Pt = [mx + ((w[1] - q[1]) / l) * (0.42 / s), my - ((w[0] - q[0]) / l) * (0.42 / s)];
        const arah = Math.sign(g.reduce((c, v, k) => { const z = g[(k + 1) % g.length]; return c + v[0] * z[1] - z[0] * v[1]; }, 0));
        const di: V3 = arah > 0 ? [luar[0], luar[1], 0.1] : [2 * mx - luar[0], 2 * my - luar[1], 0.1];
        return (
          <React.Fragment key={i}>
            <Batang a={q} b={w} r={kena ? r * 1.25 : r * 0.8} m={sinar(kena ? '#ff9d1c' : warnaGaris, kena ? 1.35 : 1.05)} />
            {n >= g.length && <Butir3 p={q} r={r * 2.1} m={sinar('#e0483e', 1.15)} />}
            {kena && <Tanda at={di} kuat>{String(i + 1)}</Tanda>}
          </React.Fragment>
        );
      })}
    </group>
  );
};
const CONTOH: Record<JenisId, [Pt[], 'merah' | 'kuning' | 'biru']> = { segitiga: [dasar('tiga', 1.5, 1.3), 'merah'], segiempat: [dasar('persegi', 1.25, 1.25), 'kuning'], lingkaran: [dasar('lingkaran', 1.35, 1.35), 'biru'] };
/** Three wooden shapes; the one that a thing has jumps up under the lens. */
const TigaBangun: React.FC<{ nyala: JenisId[] }> = ({ nyala }) => <>{SEMUA_JENIS.map((j, i) => {
  const [p, w] = CONTOH[j];
  const on = nyala.includes(j);
  return (
    <group key={j} position={[(i - 1) * 3.0, 0, 2.45]} scale={0.86}>
      <Diam n="b1-rel" b={rel} position={[0, 0.32, 0]} />
      <Cetak w={2.2} h={0.42} p={260} position={[0, 0.31, 0.315]} deps={[j, on]} gambar={(g, W, H) => { g.fillStyle = on ? '#ffe08a' : '#fffaf0'; g.beginPath(); g.roundRect(2, 2, W - 4, H - 4, H * 0.25); g.fill(); tulis(g, JENIS[j].nama, W / 2, H * 0.57, H * 0.84, W * 0.92, '#26477d'); }} bening />
      <group position={[0, 0.63 - Math.min(...p.map((q) => q[1])) * (on ? 1.2 : 1) - 0.03, -0.14]}><Miring s={on ? 1.2 : 1} x={-0.1}><KepingB p={p} warna={w} /></Miring></group>
      <Sentuh w={2.6} h={2.1} d={0.7} position={[0, 1.05, 0]} {...ketukan(() => sebutBentuk(j))} />
    </group>
  );
})}</>;
const Isi: React.FC = () => {
  const s = lensaStore.use((v) => v);
  const slot = useMemo<Tempat[]>(() => (s.dua ? [{ id: '0', p: [-1.46, CY, ZB + 0.3] }, { id: '1', p: [1.46, CY, ZB + 0.3] }] : [{ id: '0', p: [0, CY, ZB + 0.3] }]), [s.dua]);
  const besar = s.dua ? 1.06 : 1.72;
  const b = useBawa(slot, [0, CY, 0.4], (id) => periksa(id as BendaId), (id, ke) => (s.isi.includes(id as BendaId) ? (ke === null ? kembalikan(id as BendaId) : undefined) : ke !== null ? periksa(id as BendaId, +ke) : undefined), 170, undefined, ZB + 0.3);
  return (
    <>
      <Hidupkan />
      {[-1, 1].map((k) => <Diam key={k} n="b1-lemari" b={lemari} position={[k * LX, 0, LZ]} />)}
      <PapanMagnet w={5.95} h={4.9} z={ZB - 0.06} titik />
      {slot.filter((_, i) => !s.isi[i]).map((t) => <group key={t.id} position={[t.p[0], t.p[1], ZB]}><Datar p={dasar('persegi', s.dua ? 2.5 : 3.8, s.dua ? 2.9 : 3.8)} warna={b.dekat === t.id ? '#ffe08a' : '#e6eef8'} /></group>)}
      {SEMUA_BENDA.map((x) => {
        const i = s.isi.indexOf(x);
        const di = i >= 0 ? slot[i]?.p ?? slot[0].p : rumah(x);
        return (
          <Benda key={x} id={x} b={b} ke={di} s={i >= 0 ? besar : KECIL} tinggi={0} jari={1.12}>
            <Miring z={i >= 0 ? -rad(s.putar) : 0}>
              <Barang id={x} />
              {i >= 0 && s.lensa && <Muncul><Lensa b={x} n={s.sisi} s={besar} /></Muncul>}
            </Miring>
          </Benda>
        );
      })}
      <TigaBangun nyala={s.lensa ? s.isi.map((x) => BENDA[x].j) : []} />
      <Kilau at={[0, CY, 0.5]} no={s.no} r={2.4} s={0.14} />
      <Kertas x={0} z={2.5} w={10.2} d={2.1} />
      <Papan z={5.0} w={11.6} {...kalimatBentuk(s)} />
    </>
  );
};
export const BentukScene: React.FC = () => <Ruang bingkai={BINGKAI}><Isi /></Ruang>;
