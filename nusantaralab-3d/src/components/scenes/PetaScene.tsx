import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ATURAN, HAYATI, HAYATI_ID, LAMA_UJI, PILAH_ID, SDA, SDA_PETA, WILAYAH, WILAYAH_ID, laciSda, sisa, titik, type HayatiId, type Laci, type SdaId } from '../../math/nusantara';
import { atlas, pilah, pilihHayati, pilihSda, sda, taruhSda, ujiSda, ujiSelesai } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { Diam } from '../three/alat';
import * as A from '../three/alam';
import { Piring, Timbul } from '../three/alas';
import { Detak, dekat, useLaju } from '../three/gerak';
import { Kertas, Tanda, ketukan, useKanvas, useSeret } from '../three/kertas';
import { DOF, LOGAM, kotak, part } from '../three/model';
import { DARAT, Peta3D } from '../three/Peta3D';
import { Ruang, useKayu } from '../three/Ruang';
import * as S from '../three/satwa';
import { KEPING, pompaKaki, pompaLengan, suryaPanel } from '../three/sda';
import { Ayun, Hidup, Pilihan3D } from './bersama';

/* The map of Indonesia (Modul 2 and 3A) and the sorting table (Modul 3B). */

const BINGKAI = { w: 25, h: 10.9, at: [0, 0.4, 0.3] as [number, number, number], iso: [0, 14.5, 10.4] as [number, number, number], tepat: [0, 16, 0.2] as [number, number, number] };
/** The camera moves in on the region that is being looked at. */
export const DEKAT: Record<string, { at: [number, number, number]; w: number }> = { barat: { at: [-6.3, 0.4, -0.2], w: 13.6 }, tengah: { at: [2.7, 0.4, 0.7], w: 11.6 }, timur: { at: [7.9, 0.4, 0.2], w: 10.6 } };
const MODEL: Record<HayatiId, { b: () => THREE.BufferGeometry[]; s: number; ry?: number; dua?: boolean; pusat?: number }> = {
  harimau: { b: S.harimau, s: 0.62 }, orangutan: { b: A.orangutan, s: 0.78 }, badak: { b: S.badak, s: 0.6 }, rafflesia: { b: S.rafflesia, s: 0.72 }, jati: { b: S.jati, s: 0.56, dua: true }, anggrek: { b: S.anggrekHitam, s: 0.78, dua: true, pusat: -0.25 },
  komodo: { b: S.komodo, s: 0.62 }, anoa: { b: S.anoa, s: 0.66 }, babirusa: { b: S.babirusa, s: 0.66 }, maleo: { b: S.maleo, s: 0.8 }, cendana: { b: S.cendana, s: 0.66 }, cengkih: { b: S.cengkih, s: 0.56 },
  cenderawasih: { b: S.cenderawasih, s: 0.88, dua: true }, kangurupohon: { b: S.kanguruPohon, s: 0.8, dua: true }, kasuari: { b: S.kasuari, s: 0.66 }, sagu: { b: S.sagu, s: 0.62, dua: true }, matoa: { b: S.matoa, s: 0.58 },
};
const Alas: React.FC<{ warna: string; on: boolean; r?: number }> = ({ warna, on, r = 0.56 }) => (
  <mesh position={[0, 0.02, 0]} receiveShadow castShadow><cylinderGeometry args={[r, r + 0.03, 0.05, 40]} /><meshStandardMaterial color={on ? '#fff3c4' : '#ffffff'} emissive={warna} emissiveIntensity={on ? 0.35 : 0} roughness={0.8} /></mesh>
);
export const AtlasScene: React.FC = () => {
  const { saring, pilih } = atlas.use((s) => s);
  const garis = useUi((s) => s.garis);
  return (
    <Ruang bingkai={saring === 'semua' ? BINGKAI : { ...BINGKAI, h: 8.6, ...DEKAT[saring] }}>
      <Kertas w={25} d={11.3} z={0.45} bawah judul="Flora dan Fauna Indonesia" catatan="Ketuk hewan atau tumbuhan untuk membaca profilnya" />
      <Peta3D zona sorot={saring} garis={garis} />
      {HAYATI_ID.filter((i) => saring === 'semua' || HAYATI[i].wilayah === saring).map((id, i) => {
        const h = HAYATI[id];
        const m = MODEL[id];
        const [x, z] = titik(...h.at);
        const on = pilih === id;
        return (
          <group key={id} position={[x, DARAT, z]}>
            <Timbul tunda={0.03 * i}>
              <Alas warna={WILAYAH[h.wilayah].warna} on={on} />
              <group position={[0, 0.045, 0]}><Pilihan3D on={on} besar={1.9}><group scale={m.s} position={[m.pusat ?? 0, 0, 0]} rotation-y={m.ry ?? 0}><Diam n={id} b={m.b} m={m.dua ? A.DUASISI : DOF} /></group></Pilihan3D></group>
            </Timbul>
            <mesh position={[0, 0.5, 0]} visible={false} {...ketukan(() => pilihHayati(id))}><cylinderGeometry args={[0.68, 0.68, 1.1, 16]} /></mesh>
            {(on || (saring !== 'semua' && !pilih)) && <Tanda at={[0, 0.05, 0.85]} kecil={!on} kuat={on}>{h.nama}</Tanda>}
          </group>
        );
      })}
      {saring === 'semua' && !pilih && WILAYAH_ID.map((w) => { const [x, z] = titik({ barat: 106.6, tengah: 123.2, timur: 137.6 }[w], { barat: 5.7, tengah: 6.4, timur: 0.7 }[w]); return <Tanda key={w} at={[x, 0.5, z]} warna={WILAYAH[w].tinta}>{WILAYAH[w].nama}</Tanda>; })}
    </Ruang>
  );
};

/* ------------------------------------------------- resources on the map */
const Pompa: React.FC = () => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(dt, 0.05) * 2.2;
    g.current!.rotation.z = 0.2 * Math.sin(t.current);
  });
  return <group scale={0.72} position={[0.02, 0, -0.1]}><Diam n="pompa" b={pompaKaki} m={DOF} /><group position={[0.05, 0.88, 0]}><group ref={g}><Diam n="lengan" b={pompaLengan} m={DOF} /></group></group></group>;
};
const Barang: React.FC<{ id: SdaId }> = ({ id }) => {
  const k = KEPING[id];
  return <group scale={k.s}><Diam n={`keping-${id}`} b={k.b} m={k.logam ? LOGAM : id === 'padi' || id === 'kopi' || id === 'tanah' || id === 'udara' ? A.DUASISI : DOF} /></group>;
};
export const SdaScene: React.FC = () => {
  const { pilih } = sda.use((s) => s);
  return (
    <Ruang bingkai={BINGKAI}>
      <Hidup />
      <Kertas w={25} d={11.3} z={0.45} bawah judul="Kekayaan Alam Indonesia" catatan="Ketuk satu sumber daya alam. Tempatnya hanya satu contoh" />
      <Peta3D />
      {SDA_PETA.map((id, i) => {
        const [x, z] = titik(...SDA[id].di!.at);
        const on = pilih === id;
        return (
          <group key={id} position={[x, id === 'ikan' ? 0.1 : DARAT, z]}>
            <Timbul tunda={0.05 * i}>
              {id !== 'ikan' && <Alas warna="#dfbf73" on={on} />}
              <group position={[0, 0.045, 0]}>
                <Pilihan3D on={on} besar={1.75} putar={id !== 'matahari'}>
                  {id === 'minyak' ? <Pompa /> : id === 'matahari' ? <><group scale={0.75}><Diam n="surya-panel" b={suryaPanel} /></group><Ayun at={[0.1, 0.72, -0.2]} s={0.8} a={0.15}><Barang id="matahari" /></Ayun></> : id === 'ikan' ? <><Ayun at={[-0.35, 0, 0]} a={0.12} v={3} naik={0.08} s={0.8}><Barang id="ikan" /></Ayun><Ayun at={[0.42, 0, 0.42]} a={0.12} v={3.4} naik={0.08} fase={2} s={0.62}><Barang id="ikan" /></Ayun></> : <group scale={0.9}><Barang id={id} /></group>}
                </Pilihan3D>
              </group>
            </Timbul>
            <mesh position={[0, 0.5, 0]} visible={false} {...ketukan(() => pilihSda(id))}><cylinderGeometry args={[0.72, 0.72, 1.1, 16]} /></mesh>
            <Tanda at={[0, 0.05, on ? 1.05 : 0.82]} kecil={!on} kuat={on}>{SDA[id].nama}</Tanda>
          </group>
        );
      })}
    </Ruang>
  );
};

/* ------------------------------------------------- the sorting table */
const RAK: Record<Laci, number> = { ya: -6.75, tidak: 6.75 };
const RW = 5.9;
const LaciKayu: React.FC<{ l: Laci; nama: string; ajak: boolean }> = ({ l, nama, ajak }) => {
  const kayu = useKayu(0.9, 0.5);
  const w = l === 'ya' ? '#3f8f56' : '#b4632b';
  const label = useKanvas(620, 84, (g) => {
    g.fillStyle = w;
    g.beginPath();
    g.roundRect(0, 0, 620, 84, 18);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '700 44px "Google Sans", Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(nama, 310, 45);
  }, [nama]);
  return (
    <group position={[RAK[l], 0.04, -2.3]} {...ketukan(() => { const k = pilah.get().kini; if (k) taruhSda(k, l); })}>
      <mesh position={[0, 0.09, 0]} receiveShadow castShadow><boxGeometry args={[RW, 0.14, 3.8]} /><meshStandardMaterial map={kayu} color="#f0d8b4" roughness={0.75} /></mesh>
      <mesh position={[0, 0.165, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[RW - 0.3, 3.5]} /><meshStandardMaterial color={l === 'ya' ? '#e4f1e2' : '#f7e9dc'} roughness={0.95} emissive={w} emissiveIntensity={ajak ? 0.18 : 0} /></mesh>
      <Diam n="laci-sda" m={DOF} b={() => [part(kotak(RW + 0.1, 0.5, 0.16, 0.04), '#c99b62', { p: [0, 0.27, -1.9] }), ...[-1, 1].map((k) => part(kotak(0.16, 0.5, 3.9, 0.04), '#c99b62', { p: [(k * RW) / 2, 0.27, 0] })), part(kotak(RW + 0.1, 0.56, 0.18, 0.04), '#b98a55', { p: [0, 0.29, 1.94] })]} />
      <mesh position={[0, 0.3, 2.04]}><planeGeometry args={[3.7, 0.5]} /><meshBasicMaterial map={label} transparent toneMapped={false} /></mesh>
    </group>
  );
};
const Benda: React.FC<{ id: SdaId; at: [number, number, number]; pilih: boolean; beres: boolean; teruji: boolean; tunda: number }> = ({ id, at, pilih, beres, teruji, tunda }) => {
  const g = useRef<THREE.Group>(null);
  const p = useRef({ x: at[0], y: at[1], z: at[2], s: beres ? 0.8 : 1 });
  const seret = useSeret(0.6, (x, z, geser) => {
    if (!geser) return ujiSda(id);
    if (z < 0.6 && Math.abs(x) > 3.4) taruhSda(id, x < 0 ? 'ya' : 'tidak');
    else if (z < 0.6) ujiSda(id);
  });
  useLaju((dt) => {
    const q = p.current;
    const [kx, ky, kz] = seret.pos && !beres ? [seret.pos.x, 0.75, seret.pos.z] : [at[0], at[1] + (pilih && !beres ? 0.16 : 0), at[2]];
    const s = beres ? 0.8 : pilih ? 1.12 : 1;
    const xl = q.x;
    const cepat = seret.pos ? 30 : 8;
    q.x = dekat(q.x, kx, dt, cepat);
    q.z = dekat(q.z, kz, dt, cepat);
    q.y = dekat(q.y, ky, dt, 11);
    q.s = dekat(q.s, s, dt, 9);
    g.current!.position.set(q.x, q.y, q.z);
    g.current!.scale.setScalar(q.s);
    g.current!.rotation.z = Math.max(-0.35, Math.min(0.35, -((q.x - xl) / Math.max(dt, 1e-3)) * 0.02));
    return q.x !== kx || q.z !== kz || q.y !== ky || q.s !== s;
  }, [...at, pilih, beres, seret.pos?.x, seret.pos?.z]);
  return (
    <group ref={g} position={at}>
      <Timbul tunda={tunda}><Barang id={id} /></Timbul>
      <mesh position={[0, 0.45, 0.1]} visible={false} onPointerDown={(e) => seret.mulai(e as never)} onPointerOver={() => void (document.body.style.cursor = 'pointer')} onPointerOut={() => void (document.body.style.cursor = '')}><boxGeometry args={[1.9, 1.3, 1.5]} /></mesh>
      {!beres && !seret.pos && <Tanda at={[0, 0, 0.72]} kecil kuat={pilih}>{`${SDA[id].nama}${teruji ? ' ✓' : ''}`}</Tanda>}
    </group>
  );
};
const TITIK: Array<[number, number]> = [[0, 0.15], [-1.05, -0.45], [1.05, -0.45], [-0.62, 1.05], [0.62, 1.05]];
export const PilahScene: React.FC = () => {
  const { aturan, kini, jalan, teruji, letak } = pilah.use((s) => s);
  const [tahap, setTahap] = useState(0);
  const w = useRef(LAMA_UJI);
  const keping = useRef<Array<THREE.Group | null>>([]);
  useEffect(() => {
    w.current = jalan ? 0 : LAMA_UJI;
    setTahap(jalan ? 0 : 2);
  }, [jalan, kini, aturan]);
  const detak = (dt: number) => {
    if (!kini) return false;
    if (jalan) w.current += dt;
    const n = sisa(aturan, kini, w.current);
    keping.current.forEach((g, i) => {
      if (!g) return;
      const k = Math.max(0, Math.min(1, n - i));
      g.scale.setScalar(Math.max(0.001, k));
      g.visible = k > 0.01;
    });
    const t = w.current < 2 ? 0 : 1;
    if (jalan && t !== tahap) setTahap(t);
    if (jalan && w.current >= LAMA_UJI) ujiSelesai();
    return jalan;
  };
  const ya = kini && laciSda(aturan, kini) === 'ya';
  const kata = !kini ? '' : jalan ? (aturan === 'asal' ? 'Ditunggu beberapa lama…' : tahap ? 'Ditunggu…' : 'Dipakai…') : aturan === 'asal' ? (ya ? 'Tumbuh dan bertambah' : 'Tetap sama') : kini === 'matahari' ? 'Tidak berkurang' : ya ? 'Ada lagi' : 'Tidak kembali';
  const l = letak[aturan];
  const belum = PILAH_ID.filter((i) => !l.includes(i));
  const siap = !!kini && !jalan && !l.includes(kini);
  return (
    <Ruang bingkai={{ w: 21.6, h: 11, at: [0, 0.9, 0.7], iso: [0, 12.4, 13.5], tepat: [0, 16, 3.2] }}>
      <Detak f={detak} d={[kini, jalan, tahap, aturan]} />
      <Kertas w={20.6} d={10.9} z={0.9} bawah judul={ATURAN[aturan].tanya} catatan="Ketuk benda untuk mengujinya, lalu seret ke lacinya" />
      <LaciKayu l="ya" nama={ATURAN[aturan].laci.ya.nama} ajak={siap} />
      <LaciKayu l="tidak" nama={ATURAN[aturan].laci.tidak.nama} ajak={siap} />
      <group position={[0, 0.04, -2.1]}>
        <Piring r={2.35} />
        <group position={[0, 0.31, 0]}>
          {kini && TITIK.map(([x, z], i) => <group key={`${kini}${i}`} position={[x, 0, z]}><group ref={(g) => void (keping.current[i] = g)} scale={0.001}><Barang id={kini} /></group></group>)}
          {!kini && <Tanda at={[0, 0.4, 0]} kecil>Piring uji</Tanda>}
          {kini && <Tanda at={[0, 1.95, 0]} kuat={!jalan}>{kata}</Tanda>}
        </group>
      </group>
      {PILAH_ID.map((id, i) => {
        const beres = l.includes(id);
        const la = laciSda(aturan, id);
        const n = beres ? l.filter((q) => laciSda(aturan, q) === la).indexOf(id) : belum.indexOf(id);
        const per = Math.max(1, Math.ceil(belum.length / 2));
        const kolom = belum.length > 6 ? per : belum.length;
        const baris = Math.floor(n / kolom);
        const isiBaris = Math.min(kolom, belum.length - baris * kolom);
        const at: [number, number, number] = beres ? [RAK[la] + ((n % 5) - 2) * 1.08, 0.21, -3.3 + Math.floor(n / 5) * 1.25] : [((n % kolom) - (isiBaris - 1) / 2) * 3.05, 0.04, belum.length > 6 ? 1.75 + baris * 1.95 : 2.7];
        return <Benda key={`${aturan}${id}`} id={id} at={at} pilih={kini === id} beres={beres} teruji={teruji[aturan].includes(id)} tunda={i * 0.04} />;
      })}
    </Ruang>
  );
};
