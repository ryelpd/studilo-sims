import React, { useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Jatuh, Kertas, PapanCtx, Tanda, ketukan, useSeret, useTiga } from './kertas';
import { geometri } from './model';
import { Benda, BendaDi, Kayu, Muncul, Stik, geoBalok, warnaBalok } from './padat';
import { Bidang, Ikon, Kunci, Luncur, Ruas, Teks, arsir, kotakRuas, putus, type Pt, type Ruasan } from './dasar';
import { type Kategori, MAKS, ekstrem, jepit, jumlah, skala, turus, warnaKat } from '../../math/data';
import { jalanTotal, lensa, type Arah, type Isi } from '../../store/labStore';

/* The three ways to show the data on a taped sheet: table, pictogram, bar chart. On a standing board (`Berdiri`)
   the same sheet carries solid things: wooden tally sticks, objects on shelves, bars of unit blocks. */

type LensaState = ReturnType<typeof lensa.get>;
/** Which categories step back while a lens is on. */
export function redupKah(l: LensaState | undefined, v: number[], ord: number[]): (k: number) => boolean {
  if (!l?.mode) return () => false;
  if (l.mode === 'total') return (k) => ord.indexOf(k) >= l.langkah;
  if (l.mode === 'selisih') return (k) => l.a !== null && k !== l.a && k !== l.b;
  const { di } = ekstrem(v, l.mode);
  return (k) => !di.includes(k);
}
const teksTotal = (v: number[], ord: number[], l: LensaState) => {
  const s = jalanTotal(v, ord, l.langkah);
  return s.length ? `${s.join(' + ')}${s.length > 1 ? ` = ${jumlah(s)}` : ''}` : '';
};
const teksSelisih = (v: number[], a: number, b: number) => `${Math.max(v[a], v[b])} − ${Math.min(v[a], v[b])} = ${Math.abs(v[a] - v[b])}`;

/** One letter size for all names, so that the longest still fits in w. */
const muatNama = (nama: string[], s: number, w: number) => Math.min(s, w / (Math.max(...nama.map((t) => t.length)) * 0.56));

/* ------------------------------------------------------------ table */
export interface TabelProps {
  isi: Isi;
  x: number;
  z: number;
  w: number;
  d: number;
  judul?: string;
  /** numbers shown instead of the data (while sorting raw cards) */
  v?: number[];
  tanpaTurus?: boolean;
  onUbah?: (k: number, n: number) => void;
  onPilih?: (k: number) => void;
  /** rows whose diagram already matches */
  cocok?: boolean[];
  l?: LensaState;
  /** tape in the middle: for a sheet beside another one */
  sisi?: boolean;
}
export const barisTabel = (d: number, n: number) => {
  const h = Math.min(1.42, (d - 2.75) / n);
  const atas = d / 2 - 2.2;
  return { h, atas, y: (j: number) => atas - (j + 0.5) * h };
};
export const Tabel: React.FC<TabelProps> = ({ isi: { d: ds, v: v0, ord }, x, z, w, d, judul, v = v0, tanpaTurus, onUbah, onPilih, cocok, l, sisi }) => {
  const tiga = useTiga();
  const n = ds.kat.length;
  const { h, atas, y } = barisTabel(d, n);
  const [L, R] = [-w / 2 + 0.55, w / 2 - 0.55];
  const kecil = w < 6;
  const xTurus = L + (R - L) * 0.44;
  const xAngka = onUbah ? R - 1.75 : cocok ? R - 0.95 : R - 0.65;
  const s = Math.min(0.46, h * 0.42) * (kecil ? 0.9 : 1);
  const redup = redupKah(l, v, ord);
  const lebarNama = (!tanpaTurus ? xTurus - 0.15 : onUbah ? xAngka - 1.65 : xAngka - 0.6) - (L + h * 0.95);
  const baris2 = (t: string) => (w < 8.5 ? t.split(' ') : [t]);
  const sNama = muatNama(ds.kat.flatMap((k) => baris2(k.label)), s, lebarNama);
  const garis: Ruasan = Array.from({ length: n }, (_, j) => [[L, atas - (j + 1) * h], [R, atas - (j + 1) * h]]);
  const hasil = l?.mode === 'total' ? teksTotal(v, ord, l) : l?.mode === 'selisih' && l.a !== null && l.b !== null ? teksSelisih(v, l.a, l.b) : '';
  return (
    <>
      <Kertas x={x} z={z} w={w} d={d} judul={judul ?? ds.judul} pita={sisi ? 'tengah' : 'sudut'} />
      <group position={[x, 0, z]}>
        <Teks at={[L + 0.05, atas + 0.36]} rata="kiri" s={0.34} warna="#6b6862">{ds.kolom}</Teks>
        {!tanpaTurus && <Teks at={[xTurus, atas + 0.36]} rata="kiri" s={0.34} warna="#6b6862">Turus</Teks>}
        <Teks at={[onUbah || cocok ? xAngka : R - 0.02, atas + 0.36]} rata={onUbah || cocok ? 'tengah' : 'kanan'} s={0.34} warna="#6b6862" maxW={kecil ? 1.5 : undefined}>{ds.satuan === 'kg' ? 'Berat (kg)' : 'Banyaknya'}</Teks>
        <Ruas r={[[[L, atas], [R, atas]]]} warna="#26477d" w={0.06} />
        <Ruas r={garis} warna="#dcd9d4" w={0.03} y={0.047} />
        {ord.map((k, j) => {
          const r = redup(k);
          const t = turus(v[k]);
          const st = h * 0.52;
          const ruasTurus = t.garis.map(([a, b]): [Pt, Pt] => [[xTurus + 0.05 + a[0] * st, (a[1] - 0.5) * st], [xTurus + 0.05 + b[0] * st, (b[1] - 0.5) * st]]);
          return (
            <Luncur key={k} x={0} y={y(j)}>
              {l?.mode && !r && <Bidang x={0} y={0} w={R - L} h={h - 0.08} warna="#dfe9f7" />}
              {tiga ? <BendaDi id={ds.kat[k].ikon} at={[L + h * 0.42, 0]} s={h * 0.72} redup={r} /> : <Ikon id={ds.kat[k].ikon} at={[L + h * 0.42, 0]} s={h * 0.76} redup={r} />}
              {baris2(ds.kat[k].label).map((t, i, a) => <Teks key={i} at={[L + h * 0.95, ((a.length - 1) / 2 - i) * sNama * 1.05]} rata="kiri" s={sNama} maxW={lebarNama} warna={r ? '#b9b6b0' : '#31302d'}>{t}</Teks>)}
              {!tanpaTurus && (tiga ? <Stik r={ruasTurus} tebal={Math.min(0.052, st * 0.062)} redup={r} /> : <Ruas r={ruasTurus} warna={r ? '#cbc8c3' : '#26477d'} w={0.065} />)}
              <Teks at={[xAngka, 0]} s={s * 1.35} warna={r ? '#b9b6b0' : '#26477d'}>{v[k]}</Teks>
              {cocok && <Ruas r={cocok[k] ? [[[R - 0.42, 0], [R - 0.29, -0.14]], [[R - 0.29, -0.14], [R - 0.04, 0.17]]] : []} warna="#2f8a5b" w={0.09} />}
              {onUbah && <Kunci at={[xAngka - 1.02, 0]} tanda="−" mati={v[k] <= 0} onTekan={() => onUbah(k, v[k] - 1)} ketukan={ketukan} />}
              {onUbah && <Kunci at={[xAngka + 1.02, 0]} tanda="+" mati={v[k] >= MAKS} onTekan={() => onUbah(k, v[k] + 1)} ketukan={ketukan} />}
              {onPilih && <Bidang x={0} y={0} w={R - L} h={h} o={0} t={0.2} {...ketukan(() => onPilih(k))} />}
            </Luncur>
          );
        })}
        {hasil && <Tanda kuat at={[0, 0.2, d / 2 - 0.5]}>{hasil}</Tanda>}
      </group>
    </>
  );
};

/* ------------------------------------------------------------ diagrams */
interface Tata {
  arah: Arah;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  u: number;
  b: number;
  /** middle of band j at value t */
  di: (j: number, t: number, s?: number) => Pt;
}
function tata(w: number, d: number, n: number, maks: number, arah: Arah): Tata {
  const [x0, x1, y0, y1] = [-w / 2 + (arah === 'tegak' ? 1.65 : 3.35), w / 2 - 0.8, -d / 2 + 1.6, d / 2 - 1.65];
  const [u, b] = arah === 'tegak' ? [(y1 - y0) / maks, (x1 - x0) / n] : [(x1 - x0) / maks, (y1 - y0) / n];
  return { arah, x0, x1, y0, y1, u, b, di: (j, t, s = 0) => (arah === 'tegak' ? [x0 + (j + 0.5) * b + s, y0 + t * u] : [x0 + t * u, y1 - (j + 0.5) * b - s]) };
}
/** Rectangle on band j between two values. */
const petak = (T: Tata, j: number, t0: number, t1: number, lebar: number): [number, number, number, number] => {
  const [a, b] = [T.di(j, t0, -lebar / 2), T.di(j, t1, lebar / 2)];
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
};

const Batang: React.FC<{ T: Tata; j: number; n: number; warna: string; redup: boolean; onTarik?: { mulai: () => void; geser: (x: number, z: number) => void; lepas: () => void }; onKetuk: () => void }> = ({ T, j, n, warna, redup, onTarik, onKetuk }) => {
  const g = useRef<THREE.Group>(null);
  const badan = useRef<THREE.Mesh>(null);
  const tepi = useRef<THREE.Mesh>(null);
  const ujung = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const lebar = Math.min(T.b * 0.6, 1.5);
  const [x, y] = T.di(j, 0);
  const ke = { x, z: -y, a: T.arah === 'tegak' ? 0 : -Math.PI / 2, l: Math.max(n * T.u, 0.001) };
  const kini = useRef({ ...ke, l: 0.001 });
  useEffect(() => invalidate());
  useFrame((_, dt) => {
    if (!g.current || !badan.current || !tepi.current) return;
    const c = kini.current;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 11);
    let gerak = false;
    for (const q of ['x', 'z', 'a', 'l'] as const) {
      const beda = ke[q] - c[q];
      if (Math.abs(beda) < 0.002) c[q] = ke[q];
      else {
        c[q] += beda * k;
        gerak = true;
      }
    }
    g.current.position.set(c.x, 0, c.z);
    g.current.rotation.y = c.a;
    badan.current.scale.set(lebar, 0.18, c.l);
    badan.current.position.z = -c.l / 2;
    tepi.current.scale.set(lebar + 0.11, 0.16, c.l + 0.055);
    tepi.current.position.z = -c.l / 2 - 0.0275;
    if (ujung.current) ujung.current.position.z = -c.l;
    if (gerak) invalidate();
  });
  const { mulai } = useSeret(0.3, (_x, _z, geser) => (geser ? onTarik?.lepas() : (onTarik?.lepas(), onKetuk())));
  const garis: Ruasan = Array.from({ length: Math.max(0, n - 1) }, (_, i) => [[-lebar / 2, (i + 1) * T.u], [lebar / 2, (i + 1) * T.u]]);
  return (
    <group ref={g}>
      <mesh ref={tepi} position={[0, 0.13, 0]} visible={n > 0}>
        <boxGeometry />
        <meshBasicMaterial color={redup ? '#c9c6c0' : '#3b3a37'} />
      </mesh>
      <mesh ref={badan} position={[0, 0.135, 0]} castShadow={n > 0} visible={n > 0} {...ketukan(onKetuk)}>
        <boxGeometry />
        <meshStandardMaterial color={redup ? '#e4e2de' : warna} roughness={0.75} envMapIntensity={0.5} />
      </mesh>
      <Ruas r={garis} warna="#ffffff" w={0.035} y={0.232} tumpul />
      {onTarik && (
        <group ref={ujung}>
          <mesh position={[0, 0.27, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <capsuleGeometry args={[0.13, 0.52, 6, 14]} />
            <meshStandardMaterial color="#ffffff" roughness={0.45} />
          </mesh>
          <mesh
            position={[0, 0.36, 0]}
            onPointerDown={(e) => {
              onTarik.mulai();
              mulai(e, onTarik.geser);
            }}
            onPointerOver={() => (document.body.style.cursor = T.arah === 'tegak' ? 'ns-resize' : 'ew-resize')}
            onPointerOut={() => (document.body.style.cursor = '')}
          >
            <boxGeometry args={[Math.max(lebar, 1), 0.4, 0.95]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </group>
      )}
    </group>
  );
};

/** An object standing on its shelf, centred in its box. */
const BendaRak: React.FC<{ id: Kategori['ikon']; s: number; w: number; muka: number; redup?: boolean }> = ({ id, s, w, muka, redup }) => {
  const b = geometri(id).boundingBox!;
  const k = Math.min(s / b.max.y, w / (b.max.x - b.min.x), (muka * 1.05) / (b.max.z - b.min.z), s * 1.6);
  return <Benda id={id} s={k} hadap redup={redup} at={[0, muka / 2 + 0.04, s / 2]} />;
};
/** Sheet of light from the axis to the end of a bar: shows which number it reaches. */
const LembarBaca: React.FC<{ a: Pt; b: Pt; muka: number }> = ({ a, b, muka }) => {
  const [dx, dy] = [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])];
  return (
    <mesh position={[(a[0] + b[0]) / 2, muka / 2 + 0.05, -(a[1] + b[1]) / 2]}>
      <boxGeometry args={[Math.max(dx, 0.03), muka + 0.1, Math.max(dy, 0.03)]} />
      <meshBasicMaterial color="#e2523c" transparent opacity={0.42} depthWrite={false} />
    </mesh>
  );
};

/** Depth of the solid bars, towards the reader. */
const TEBAL = 0.95;
type Tarik = { mulai: () => void; geser: (x: number, z: number) => void; lepas: () => void };
/** A bar built from unit blocks: one block is one datum. The top block is the handle. */
const BatangBalok: React.FC<{ T: Tata; j: number; n: number; warna: string; redup: boolean; onTarik?: Tarik; onKetuk: () => void }> = ({ T, j, n, warna, redup, onTarik, onKetuk }) => {
  const lebar = Math.min(T.b * 0.6, 1.5);
  const tegak = T.arah === 'tegak';
  const t = Math.min(TEBAL, lebar);
  const g = tegak ? geoBalok(lebar, t, T.u - 0.03) : geoBalok(T.u - 0.03, t, lebar);
  const m = warnaBalok(redup ? '#dcd9d4' : warna);
  const { mulai } = useSeret(t, (_x, _z, geser) => (geser ? onTarik?.lepas() : (onTarik?.lepas(), onKetuk())));
  const [ux, uy] = T.di(j, n);
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const [x, y] = T.di(j, i + 0.5);
        return (
          <Luncur key={i} x={x} y={y} t={0.05 + t / 2}>
            <Muncul>
              <mesh geometry={g} material={m} castShadow receiveShadow {...ketukan(onKetuk)} />
            </Muncul>
          </Luncur>
        );
      })}
      {onTarik && (
        <Luncur x={ux + (tegak ? 0 : 0.09)} y={uy + (tegak ? 0.09 : 0)} t={t * 0.55} v={16}>
          <mesh rotation={[0, tegak ? 0 : Math.PI / 2, Math.PI / 2]} castShadow>
            <capsuleGeometry args={[0.12, 0.5, 6, 14]} />
            <meshStandardMaterial color="#ffffff" roughness={0.4} />
          </mesh>
          <mesh
            onPointerDown={(e) => {
              onTarik.mulai();
              mulai(e, onTarik.geser);
            }}
            onPointerOver={() => (document.body.style.cursor = tegak ? 'ns-resize' : 'ew-resize')}
            onPointerOut={() => (document.body.style.cursor = '')}
          >
            <boxGeometry args={tegak ? [Math.max(lebar, 1), t + 0.35, 0.95] : [0.95, t + 0.35, Math.max(lebar, 1)]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        </Luncur>
      )}
    </>
  );
};

export interface DiagramProps {
  jenis: 'gambar' | 'batang';
  isi: Isi;
  v?: number[];
  arah: Arah;
  x: number;
  z: number;
  w: number;
  d: number;
  onUbah?: (k: number, n: number) => void;
  /** an edit is finished (the finger is lifted) */
  onSelesai?: () => void;
  onPilih?: (k: number) => void;
  /** selected category: gets the reading line */
  sel?: number | null;
  bantu?: boolean;
  /** print the value at the end of every bar or row */
  angka?: boolean;
  l?: LensaState;
}
export const DiagramData: React.FC<DiagramProps> = ({ jenis, isi: { d: ds, v: v0, ord }, v = v0, arah, x, z, w, d, onUbah, onSelesai, onPilih, sel = null, bantu, angka, l }) => {
  const [tahan, setTahan] = useState<number | null>(null);
  const papan = useContext(PapanCtx);
  const tiga = papan !== null;
  const n = ds.kat.length;
  // the axis must fit both the diagram and the table it is built from
  const gambar = jenis === 'gambar';
  const besar = v.map((q, i) => Math.max(q, v0[i]));
  const maks = tahan ?? (gambar ? ([10, 12].find((m) => Math.max(...besar) <= m) ?? MAKS) : skala(besar));
  const T = tata(w, d, n, maks, arah);
  const Batangan = tiga ? BatangBalok : Batang;
  const redup = redupKah(l, v, ord);
  const lebar = Math.min(T.b * 0.6, 1.5);
  const pecah = (t: string) => (arah === 'tegak' ? t.split(' ') : [t]);
  const wNama = arah === 'tegak' ? T.b - 0.14 : 2.68;
  const sNama = muatNama(ds.kat.flatMap((k) => pecah(k.label)), 0.4, wNama);
  const nilaiDi = (px: number, pz: number) => (arah === 'tegak' ? (-(pz - z) - T.y0) / T.u : (px - x - T.x0) / T.u);
  const lajur = (px: number, pz: number) => ord[Math.max(0, Math.min(n - 1, Math.floor(arah === 'tegak' ? (px - x - T.x0) / T.b : (T.y1 + (pz - z)) / T.b)))];
  // how far the solid data stand out from the paper: marks are drawn on their front
  const muka = !tiga ? 0 : gambar ? Math.min(T.u, T.b) * 0.8 : Math.min(TEBAL, lebar) + 0.05;
  const garis: Ruasan = [];
  for (let t = 1; t <= maks; t++) garis.push(arah === 'tegak' ? [[T.x0, T.y0 + t * T.u], [T.x1, T.y0 + t * T.u]] : [[T.x0 + t * T.u, T.y0], [T.x0 + t * T.u, T.y1]]);
  if (gambar) for (let j = 1; j <= n; j++) garis.push(arah === 'tegak' ? [[T.x0 + j * T.b, T.y0], [T.x0 + j * T.b, T.y1]] : [[T.x0, T.y1 - j * T.b], [T.x1, T.y1 - j * T.b]]);
  const sumbu: Ruasan = [[[T.x0, T.y0], [T.x1 + 0.15, T.y0]], [[T.x0, T.y0], [T.x0, T.y1 + 0.15]]];
  const si = Math.min(T.u, T.b) * 0.92;
  const dua = l?.mode === 'selisih' && l.a !== null && l.b !== null ? { a: l.a, b: l.b } : null;
  const [tinggi, rendah] = dua ? (v[dua.a] >= v[dua.b] ? [dua.a, dua.b] : [dua.b, dua.a]) : [0, 0];
  const [jt, jr] = [ord.indexOf(tinggi), ord.indexOf(rendah)];
  const kotak = dua ? petak(T, jt, v[rendah], v[tinggi], gambar ? Math.min(T.b, T.u) * 1.02 : lebar) : null;
  const pilih = (k: number) => onPilih?.(k);
  return (
    <>
      <Kertas x={x} z={z} w={w} d={d} judul={ds.judul} />
      <group position={[x, 0, z]}>
        {gambar && (
          <>
            <Ikon id={ds.kat[ord[0]].ikon} at={[w / 2 - 3, d / 2 - 0.72]} s={0.62} />
            <Teks at={[w / 2 - 2.6, d / 2 - 0.72]} rata="kiri" s={0.36} warna="#5b5854">{`= 1 ${ds.satuan}`}</Teks>
          </>
        )}
        <Ruas key={`${arah}${maks}`} r={garis} warna="#dfe3e9" w={0.03} y={0.045} tumpul />
        <Ruas r={sumbu} warna="#45433f" w={0.065} y={0.048} />
        {!gambar && Array.from({ length: maks + 1 }, (_, t) => <Teks key={`${arah}${t}`} at={arah === 'tegak' ? [T.x0 - 0.22, T.y0 + t * T.u] : [T.x0 + t * T.u, T.y0 - 0.34]} rata={arah === 'tegak' ? 'kanan' : 'tengah'} s={0.33} warna="#5b5854" tebal={600}>{t}</Teks>)}
        {!gambar && <Teks key={`s${arah}`} at={arah === 'tegak' ? [T.x0 - 1.12, (T.y0 + T.y1) / 2] : [(T.x0 + T.x1) / 2, T.y0 - 0.95]} tegak={arah === 'tegak'} s={0.36} warna="#6b6862">{ds.sumbu}</Teks>}
        {arah === 'tegak' ? <Teks at={[(T.x0 + T.x1) / 2, T.y0 - 1.22]} s={0.36} warna="#6b6862">{ds.kolom}</Teks> : <Teks at={[T.x0 - 0.25, T.y1 + 0.3]} rata="kanan" s={0.34} warna="#6b6862">{ds.kolom}</Teks>}
        {tiga && arah === 'tegak' && <Kayu x={(T.x0 + T.x1) / 2} y={(T.y0 - d / 2) / 2} w={T.x1 - T.x0 + 0.5} h={d / 2 + T.y0} b={muka + 0.22} />}
        {tiga && arah === 'datar' && <Kayu x={T.x0 - 0.06} y={(T.y0 + T.y1) / 2} w={0.12} h={T.y1 - T.y0 + 0.1} b={0.3} />}
        {tiga && gambar && Array.from({ length: arah === 'tegak' ? maks : n }, (_, i) => (arah === 'tegak' ? <Kayu key={`${maks}${i}`} x={(T.x0 + T.x1) / 2} y={T.y0 + i * T.u + 0.02} w={T.x1 - T.x0} h={0.05} b={muka} /> : <Kayu key={i} x={(T.x0 + T.x1) / 2} y={T.di(i, 0)[1] - si / 2 - 0.03} w={T.x1 - T.x0} h={0.07} b={muka} />))}
        {tiga && !gambar && arah === 'datar' && ord.map((k, j) => <Kayu key={k} x={(T.x0 + T.x1) / 2} y={T.di(j, 0)[1] - lebar / 2 - 0.05} w={T.x1 - T.x0} h={0.07} b={muka * 0.8} />)}
        {/* tap anywhere in the plot: choose the grid line or the box */}
        <Bidang
          x={(T.x0 + T.x1) / 2}
          y={(T.y0 + T.y1) / 2}
          w={T.x1 - T.x0}
          h={T.y1 - T.y0}
          o={0}
          t={gambar && tiga ? muka / 2 : 0.049}
          {...ketukan(({ point: p }: { point: THREE.Vector3 }) => {
            const point = papan?.current ? papan.current.worldToLocal(p.clone()) : p;
            const k = lajur(point.x, point.z);
            if (!onUbah) return pilih(k);
            const t = nilaiDi(point.x, point.z);
            if (gambar) {
              const c = Math.ceil(t);
              onUbah(k, c === v[k] ? c - 1 : jepit(c, maks));
            } else onUbah(k, jepit(t, maks));
            pilih(k);
            onSelesai?.();
          })}
        />
        {ord.map((k, j) => {
          const [lx, ly] = arah === 'tegak' ? [T.di(j, 0)[0], T.y0 - 0.36] : [T.x0 - (tiga ? 0.36 : 0.25), T.di(j, 0)[1]];
          const r = redup(k);
          return (
            <React.Fragment key={k}>
              <Luncur x={lx} y={ly} t={tiga && arah === 'tegak' ? muka + 0.19 : 0}>
                {tiga && arah === 'tegak' && <Bidang x={0} y={-0.24} w={T.b - 0.1} h={0.98} warna="#fffdf8" />}
                {pecah(ds.kat[k].label).map((t, i) => <Teks key={i} at={[0, -i * sNama * 1.02]} s={sNama} rata={arah === 'tegak' ? 'tengah' : 'kanan'} maxW={wNama} warna={r ? '#b9b6b0' : '#31302d'}>{t}</Teks>)}
                {onPilih && <Bidang x={arah === 'tegak' ? 0 : -1.3} y={0} w={arah === 'tegak' ? T.b : 2.8} h={arah === 'tegak' ? 0.9 : T.b} o={0} t={0.06} {...ketukan(() => pilih(k))} />}
              </Luncur>
              {gambar ? (
                Array.from({ length: v[k] }, (_, i) => {
                  const p = T.di(j, i + 0.5);
                  return (
                    <Luncur key={i} x={p[0]} y={p[1]}>
                      {tiga ? <Muncul><BendaRak id={ds.kat[k].ikon} s={si} w={(arah === 'tegak' ? T.b : T.u) * 0.92} muka={muka} redup={r} /></Muncul> : <Jatuh dari={0.5}>
                        <Ikon id={ds.kat[k].ikon} s={si} redup={r} />
                      </Jatuh>}
                    </Luncur>
                  );
                })
              ) : (
                <Batangan
                  T={T}
                  j={j}
                  n={v[k]}
                  warna={warnaKat(ds, k)}
                  redup={r}
                  onKetuk={() => pilih(k)}
                  onTarik={
                    onUbah && {
                      mulai: () => {
                        setTahan(maks);
                        if (sel !== k) pilih(k);
                      },
                      geser: (px, pz) => onUbah(k, jepit(nilaiDi(px, pz), maks)),
                      lepas: () => {
                        setTahan(null);
                        onSelesai?.();
                      },
                    }
                  }
                />
              )}
              {angka && v[k] < maks + 1 && (
                <Luncur x={T.di(j, v[k])[0] + (arah === 'datar' ? (onUbah && !gambar ? 0.56 : 0.42) : 0)} y={T.di(j, v[k])[1] + (arah === 'tegak' ? (onUbah && !gambar ? 0.52 : 0.36) : 0)}>
                  <Teks at={[0, 0]} s={0.46} y={(gambar && arah === 'tegak' ? muka : muka / 2) + 0.06} warna={r ? '#b9b6b0' : '#26477d'}>{v[k]}</Teks>
                </Luncur>
              )}
            </React.Fragment>
          );
        })}
        {!gambar && bantu && sel !== null && ord.includes(sel) && (() => {
          const e = T.di(ord.indexOf(sel), v[sel]);
          const a: Pt = arah === 'tegak' ? [T.x0, e[1]] : [e[0], T.y0];
          const lab: Pt = arah === 'tegak' ? [T.x0 - 0.42, e[1]] : [e[0], T.y0 - 0.36];
          return (
            <>
              {tiga && <LembarBaca a={a} b={e} muka={muka} />}
              <Ruas r={putus(a, e)} warna="#c9432f" w={0.075} y={0.25} />
              <Tanda kuat at={[lab[0], 0.35, -lab[1]]}>{v[sel]}</Tanda>
            </>
          );
        })()}
        {(l?.mode === 'maks' || l?.mode === 'min') && ekstrem(v, l.mode).di.map((k) => {
          const p = T.di(ord.indexOf(k), v[k]);
          return <Tanda key={k} kuat at={arah === 'tegak' ? [p[0], 0.4 + muka, -Math.min(p[1] + 0.95, T.y1 + 0.35)] : [Math.min(p[0] + 1.3, T.x1 - 0.4), 0.4 + muka, -p[1]]}>{`${v[k]} ${ds.satuan}`}</Tanda>;
        })}
        {dua && kotak && (
          <>
            {v[tinggi] > v[rendah] && (
              <>
                <Ruas r={arsir(...kotak)} warna={gambar ? '#c9432f' : '#ffffff'} w={gambar ? 0.03 : 0.07} y={0.24 + (tiga ? muka : 0)} />
                <Ruas r={kotakRuas(...kotak)} warna="#c9432f" w={0.085} y={0.245 + (tiga ? muka : 0)} />
              </>
            )}
            <Ruas r={putus(T.di(jr, v[rendah]), T.di(jt, v[rendah], jt > jr ? lebar / 2 : -lebar / 2))} warna="#c9432f" w={0.075} y={0.25 + (tiga ? muka : 0)} />
            <Tanda kuat at={[(kotak[0] + kotak[2]) / 2 + (arah === 'tegak' ? (jt === n - 1 ? -1 : 1) * (T.b / 2 + 0.6) : 0), 0.4 + muka, -((kotak[1] + kotak[3]) / 2 + (arah === 'datar' ? (jt === 0 ? -1 : 1) * T.b * 0.62 : 0))]}>{teksSelisih(v, dua.a, dua.b)}</Tanda>
          </>
        )}
        {l?.mode === 'total' && l.langkah > 0 && <Tanda kuat at={[(T.x0 + T.x1) / 2, 0.4, -(T.y1 + 0.35)]}>{teksTotal(v, ord, l)}</Tanda>}
      </group>
    </>
  );
};
