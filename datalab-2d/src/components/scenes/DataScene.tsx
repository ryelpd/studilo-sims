import React, { useEffect, useState } from 'react';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, ketukan, useSeret, useTiga } from '../three/kertas';
import { geometri } from '../three/model';
import { Benda, BendaDi, Berdiri } from '../three/padat';
import { Bidang, Ikon, Luncur, Ruas, Teks, kotakRuas, type Pt } from '../three/dasar';
import { DiagramData, Tabel, barisTabel } from '../three/sajian';
import type { Kategori } from '../../math/data';
import { beriSuara, cekCocok, data, draf, jatuhkan, lensa, masukkan, pilah, pilihBanding, pilihSel, setDraf, setNilai, terpilah, useDs, type Diagram, type Isi } from '../../store/labStore';

/* The four activities on the table; they share the data of labStore. */

const D = 10.6;
const bingkai = (w: number): Bingkai => ({ w, h: 11, at: [0, 0, 0], iso: [0, 16, 2.6] });
/** View of the standing boards: from beside to show the depth of the blocks, but nearly level, so that their ends still meet the right number. */
const depan = (w: number): Bingkai => ({ w: w + 0.8, h: 12, at: [0, D / 2 + 0.1, 0], iso: [3.6, 1.7, 16], tepat: [0, 0.2, 16] });
const useTigaD = () => data.use((s) => s.tiga);
/** The sheets of a scene: flat on the table, or standing on boards. */
const Alas: React.FC<{ papan: Array<{ x: number; w: number }>; children: React.ReactNode }> = ({ papan, children }) => (useTigaD() ? <Berdiri d={D} z={-1.2} papan={papan}>{children}</Berdiri> : <>{children}</>);
const noop = () => undefined;

/* ------------------------------------------------- Modul 1 */
const Kartu: React.FC<{ w: number; h: number; k: Kategori; angka?: boolean; ring?: boolean }> = ({ w, h, k, angka, ring }) => (
  <>
    <mesh position={[0, 0.05, 0]} castShadow>
      <boxGeometry args={[w, 0.06, h]} />
      <meshStandardMaterial color="#fffefb" roughness={0.9} emissive="#c9dcf2" emissiveIntensity={0.12} />
    </mesh>
    <Ruas r={kotakRuas(-w / 2, -h / 2, w / 2, h / 2)} warna={ring ? '#b9c6da' : '#dcd9d4'} w={0.035} y={0.085} />
    {useTiga() ? <BendaDi id={k.ikon} at={[0, h * 0.13]} s={Math.min(w, h) * 0.6} h={0.09} /> : <Ikon id={k.ikon} at={[0, h * 0.13]} s={Math.min(w, h) * 0.64} y={0.09} />}
    <Teks at={[0, -h * 0.35]} s={h * (angka ? 0.26 : 0.19)} maxW={w * 0.92} y={0.09} warna={angka ? '#26477d' : '#45433f'}>{k.label}</Teks>
  </>
);
const KartuMentah: React.FC<{ i: number; k: Kategori; s: number; rumah: Pt; tujuan: Pt; masuk: boolean; angka: boolean; baris: (x: number, z: number) => number | null }> = ({ i, k, s, rumah, tujuan, masuk, angka, baris }) => {
  const [hilang, setHilang] = useState(masuk);
  useEffect(() => {
    if (!masuk) return setHilang(false);
    const t = setTimeout(() => setHilang(true), 380);
    return () => clearTimeout(t);
  }, [masuk]);
  const { pos, mulai } = useSeret(0.4, (x, z, geser) => (geser ? jatuhkan(i, baris(x, z)) : masukkan(i)));
  if (masuk && hilang) return null;
  const p: Pt = pos ? [pos.x, -pos.z] : masuk ? tujuan : rumah;
  return (
    <Luncur x={p[0]} y={p[1]} t={pos ? 0.4 : masuk ? 0.3 : 0.03} v={pos ? 34 : 11}>
      <group scale={masuk ? 0.6 : 1}>
        <Kartu w={s * 0.9} h={s * 0.9} k={k} angka={angka} />
      </group>
      {!masuk && <Bidang x={0} y={0} w={s} h={s} o={0} t={0.12} onPointerDown={(e) => mulai(e)} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')} />}
    </Luncur>
  );
};
const Pilah: React.FC<{ isi: Isi }> = ({ isi }) => {
  const p = pilah.use((x) => x);
  const n = p.kartu.length;
  const kat = isi.d.kat;
  const [tx, tw] = [4.55, 9.5];
  const T = barisTabel(D, kat.length);
  const [W, H] = [7.7, 8.6];
  let [c, s] = [1, 0];
  for (let q = 3; q <= 11; q++) {
    const z = Math.min(W / q, H / Math.ceil(n / q), 1.5);
    if (z > s + 0.001) [c, s] = [q, z];
  }
  const baris = (x: number, z: number) => {
    const j = Math.floor((T.atas + z) / T.h);
    return Math.abs(x - tx) < tw / 2 && j >= 0 && j < kat.length ? isi.ord[j] : null;
  };
  const siap = p.kunci === `${isi.id}:${isi.v.join()}`;
  return (
    <>
      <Kertas x={-5.05} z={0} w={8.9} d={D} pita="tengah" judul="Data Mentah" catatan={`${n} data`} />
      <Tabel isi={isi} v={siap ? terpilah(p, kat.length) : isi.v.map(() => 0)} x={tx} z={0} w={tw} d={D} />
      {siap && n > 0 && p.masuk.every(Boolean) && <Teks at={[-5.05, 0]} s={0.5} tangan warna="#8a8780">Semua sudah masuk tabel</Teks>}
      {siap && p.kartu.map((k, i) => (
        <KartuMentah
          key={`${p.kunci}${i}`}
          i={i}
          k={kat[k]}
          s={s}
          angka={isi.id === 'sepatu'}
          masuk={p.masuk[i]}
          rumah={[-5.05 + ((i % c) - (c - 1) / 2) * s, D / 2 - 1.45 - (Math.floor(i / c) + 0.5) * s]}
          tujuan={[tx, T.y(isi.ord.indexOf(k))]}
          baris={baris}
        />
      ))}
    </>
  );
};
export const TabelScene: React.FC = () => {
  const sub = useUi((s) => s.sub.tabel);
  const isi = useDs();
  const tiga = useTigaD();
  return (
    <Ruang bingkai={sub !== 'pilah' ? (tiga ? depan(15) : bingkai(15)) : tiga ? { w: 20.4, h: 14, at: [0.3, 1.9, 0], iso: [0, 11.5, 16], tepat: [0, 16, 0.2] } : bingkai(19.4)}>
      {sub !== 'pilah' ? <Alas papan={[{ x: 0, w: 13.4 }]}><Tabel isi={isi} x={0} z={0} w={13.4} d={D} onUbah={setNilai} /></Alas> : tiga ? <PilahPadat isi={isi} /> : <Pilah isi={isi} />}
    </Ruang>
  );
};

/* ------------------------------------------------- Modul 1, solid: sort the things into wooden trays */
const TX = 4.7;
const TW = 10.6;
const [Z0, Z1] = [-1.7, 4.9];
const BendaMentah: React.FC<{ i: number; k: Kategori; s: number; rumah: Pt; tujuan: Pt; sTuju: number; masuk: boolean; angka: boolean; baris: (x: number, z: number) => number | null }> = ({ i, k, s, rumah, tujuan, sTuju, masuk, angka, baris }) => {
  const { pos, mulai } = useSeret(0.8, (x, z, geser) => (geser ? jatuhkan(i, baris(x, z)) : masukkan(i)));
  const p: Pt = pos ? [pos.x, -pos.z] : masuk ? tujuan : rumah;
  const b = geometri(k.ikon).boundingBox!;
  // long things (a bicycle, a carrot) and deep ones all stay inside their own place
  const u = (q: number) => q * Math.min(1, 0.85 / (b.max.z - b.min.z));
  return (
    <Luncur x={p[0]} y={p[1]} t={pos ? 0.8 : masuk ? 0.12 : 0.045} v={pos ? 34 : 8}>
      <Benda id={k.ikon} s={u(masuk ? sTuju : s * (angka ? 0.62 : 0.8))} at={[0, 0, angka && !masuk ? -s * 0.24 : 0]} />
      {angka && !masuk && <Teks at={[0, -s * 0.1]} s={s * 0.36} y={0.02} warna="#26477d">{k.label}</Teks>}
      {!masuk && (
        <mesh position={[0, s * 0.4, 0]} onPointerDown={(e) => mulai(e)} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
          <boxGeometry args={[s * 0.96, s * 0.8, s * 0.8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </Luncur>
  );
};
const Kotak: React.FC<{ x: number; w: number; nama: string }> = ({ x, w, nama }) => {
  const d = Z1 - Z0;
  const cat = <meshStandardMaterial color="#d9b483" roughness={0.75} envMapIntensity={0.6} />;
  return (
    <Luncur x={x} y={-(Z0 + Z1) / 2}>
      <mesh position={[0, 0.05, 0]} receiveShadow castShadow><boxGeometry args={[w, 0.1, d]} /><meshStandardMaterial color="#f3e6d0" roughness={0.85} /></mesh>
      {[-1, 1].map((k) => <mesh key={k} position={[k * (w / 2 - 0.05), 0.24, 0]} castShadow receiveShadow><boxGeometry args={[0.1, 0.48, d]} />{cat}</mesh>)}
      <mesh position={[0, 0.24, -d / 2 + 0.05]} castShadow receiveShadow><boxGeometry args={[w, 0.48, 0.1]} />{cat}</mesh>
      <mesh position={[0, 0.36, d / 2]} castShadow receiveShadow><boxGeometry args={[w, 0.72, 0.12]} />{cat}</mesh>
      <group position={[0, 0.37, d / 2 + 0.07]} rotation={[Math.PI / 2, 0, 0]}>
        <Bidang x={0} y={0} w={w - 0.16} h={0.54} warna="#fffdf8" t={0.002} />
        <Teks at={[0, 0]} s={0.36} maxW={w - 0.26} y={0.01}>{nama}</Teks>
      </group>
    </Luncur>
  );
};
const PilahPadat: React.FC<{ isi: Isi }> = ({ isi }) => {
  const p = pilah.use((x) => x);
  const kat = isi.d.kat;
  const n = p.kartu.length;
  const [W, H] = [7.4, 8.3];
  let [c, s] = [1, 0];
  for (let q = 3; q <= 11; q++) {
    const z = Math.min(W / q, H / Math.ceil(n / q), 1.45);
    if (z > s + 0.001) [c, s] = [q, z];
  }
  const w = TW / kat.length;
  const bx = (j: number) => TX - TW / 2 + (j + 0.5) * w;
  // two in a row, eight rows: every tray has room for 15
  const [sx, sz] = [(w - 0.34) / 2, (Z1 - Z0 - 0.4) / 8];
  const baris = (x: number, z: number) => {
    const j = Math.floor((x - TX + TW / 2) / w);
    return z > Z0 - 3 && j >= 0 && j < kat.length ? isi.ord[j] : null;
  };
  const siap = p.kunci === `${isi.id}:${isi.v.join()}`;
  const v = siap ? terpilah(p, kat.length) : isi.v.map(() => 0);
  const ke = kat.map(() => 0);
  return (
    <>
      <Kertas x={-5.2} z={0} w={8.5} d={D} judul="Data Mentah" catatan={`${n} data`} />
      <Berdiri d={7.4} z={-3.2} papan={[{ x: TX, w: TW }]}>
        <Tabel isi={isi} v={v} x={TX} z={0} w={TW} d={7.4} />
      </Berdiri>
      {isi.ord.map((k, j) => <Kotak key={`${isi.id}${k}`} x={bx(j)} w={w - 0.12} nama={kat[k].label} />)}
      {siap && n > 0 && p.masuk.every(Boolean) && <Teks at={[-5.2, 0]} s={0.5} tangan warna="#8a8780">Semua sudah masuk kotak</Teks>}
      {siap && p.kartu.map((k, i) => {
        const m = p.masuk[i] ? ke[k]++ : 0;
        return (
          <BendaMentah
            key={`${p.kunci}${i}`}
            i={i}
            k={kat[k]}
            s={s}
            sTuju={sx * 0.94}
            angka={isi.id === 'sepatu'}
            masuk={p.masuk[i]}
            rumah={[-5.2 + ((i % c) - (c - 1) / 2) * s, D / 2 - 1.5 - (Math.floor(i / c) + 0.55) * s]}
            tujuan={[bx(isi.ord.indexOf(k)) + ((m % 2) - 0.5) * sx, -(Z1 - 0.2 - (Math.floor(m / 2) + 0.5) * sz)]}
            baris={baris}
          />
        );
      })}
    </>
  );
};

/* ------------------------------------------------- Modul 2 and 3 */
export const DiagramScene: React.FC = () => {
  const jenis = useUi((s) => s.activeModule) as Diagram;
  const sub = useUi((s) => s.sub[jenis] ?? 'susun');
  const isi = useDs();
  const s = draf.use((x) => x);
  const { arah, bantu, tiga } = data.use((x) => x);
  const v = s[jenis] ?? [];
  const umum = { jenis, isi, arah, z: 0, d: D, sel: s.sel, bantu, onPilih: (k: number) => k !== s.sel && pilihSel(k) };
  return (
    <Ruang bingkai={tiga ? depan(19.6) : bingkai(19.6)}>
      <Alas papan={sub === 'susun' ? [{ x: -6.75, w: 5.8 }, { x: 3.05, w: 13.2 }] : [{ x: -5.65, w: 8 }, { x: 4.15, w: 11 }]}>
      {sub === 'susun' ? (
        <>
          <Tabel isi={isi} x={-6.75} z={0} w={5.8} d={D} tanpaTurus sisi judul="Tabel" cocok={isi.v.map((n, i) => n === v[i])} />
          {v.length === isi.v.length && <DiagramData {...umum} v={v} x={3.05} w={13.2} onUbah={setDraf} onSelesai={cekCocok} />}
        </>
      ) : (
        <>
          <Tabel isi={isi} x={-5.65} z={0} w={8} d={D} tanpaTurus sisi judul="Tabel" onUbah={setNilai} />
          <DiagramData {...umum} x={4.15} w={11} onUbah={setNilai} angka />
        </>
      )}
      </Alas>
    </Ruang>
  );
};

/* ------------------------------------------------- Modul 4 */
const Suara: React.FC<{ isi: Isi; x: number; w: number }> = ({ isi, x, w }) => {
  const n = isi.d.kat.length;
  const [bw, bh] = [w / 2 - 0.45, Math.min(2.9, (D - 2) / Math.ceil(n / 2))];
  return (
    <>
      <Kertas x={x} z={0} w={w} d={D} pita="tengah" judul="Pilih Satu!" />
      {isi.d.kat.map((k, i) => (
        <group key={`${i}${k.ikon}`} position={[x + (i % 2 ? 0.5 : -0.5) * bw, 0, -(D / 2 - 1.4 - (Math.floor(i / 2) + 0.5) * bh)]}>
          <Tekan onTekan={() => beriSuara(i)} w={bw} h={bh}>
            <Kartu w={bw - 0.25} h={bh - 0.25} k={k} ring />
          </Tekan>
        </group>
      ))}
    </>
  );
};
/** Sinks a little while it is pressed. */
const Tekan: React.FC<{ onTekan: () => void; w: number; h: number; children: React.ReactNode }> = ({ onTekan, w, h, children }) => {
  const [t, setT] = useState(false);
  useEffect(() => {
    if (!t) return;
    const id = setTimeout(() => setT(false), 130);
    return () => clearTimeout(id);
  }, [t]);
  return (
    <group scale={t ? 0.94 : 1}>
      {children}
      <Bidang x={0} y={0} w={w} h={h} o={0} t={0.14} {...ketukan(() => { setT(true); onTekan(); })} />
    </group>
  );
};
export const AnalisisScene: React.FC = () => {
  const sub = useUi((s) => s.sub.analisis);
  const isi = useDs();
  const { arah, lihat, tiga } = data.use((x) => x);
  const l = lensa.use((x) => x);
  const survei = sub === 'survei';
  const [x, w] = survei ? [3.35, 12.4] : [0, 14.6];
  const banding = l.mode === 'selisih' ? pilihBanding : noop;
  return (
    <Ruang bingkai={tiga ? depan(survei ? 19.6 : 16) : bingkai(survei ? 19.6 : 16)}>
      <Alas papan={survei ? [{ x: -6.35, w: 6.4 }, { x, w }] : [{ x, w }]}>
      {survei && <Suara isi={isi} x={-6.35} w={6.4} />}
      {lihat === 'tabel' ? (
        <Tabel isi={isi} x={x} z={0} w={w} d={D} l={survei ? undefined : l} onPilih={!survei && l.mode === 'selisih' ? pilihBanding : undefined} />
      ) : (
        <DiagramData jenis={lihat} isi={isi} arah={arah} x={x} z={0} w={w} d={D} l={survei ? undefined : l} onPilih={banding} angka={survei || (l.mode !== 'maks' && l.mode !== 'min')} />
      )}
      </Alas>
    </Ruang>
  );
};
