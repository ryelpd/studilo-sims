import React, { useMemo, useRef } from 'react';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Jatuh, Kertas, Tanda, ketukan, useSeret } from '../three/kertas';
import { Bangunan, Goresan, LapisCiri, Lipatan } from '../three/karton';
import { bangun } from '../../math/bangun';
import { nama, skala, type Poli, type Pt } from '../../math/geom';
import { ciri, garisLipat, geo, ketukPapan, pilihTitik, sebutGeo, tarik, tarikTitik } from '../../store/labStore';
import { notify } from '../../store/uiStore';
import { usePutar } from './GaleriScene';

/* Modul 2: property layers, folding, and the geoboard. */

const Inspektor: React.FC = () => {
  const s = ciri.use((x) => x);
  const grid = useUi((u) => u.grid);
  const b = bangun(s.id);
  const { p, U, jari } = useMemo(() => {
    const k = Math.min(9 / Math.max(...b.p.map((q) => Math.abs(q[0]) * 2)), 6 / Math.max(...b.p.map((q) => Math.abs(q[1]) * 2)), 2);
    const q = skala(b.p, k);
    return { p: q, U: k, jari: Math.max(...q.map((v) => Math.hypot(...v))) };
  }, [b]);
  const lipatan = useMemo(() => garisLipat(p), [p]);
  const garis = lipatan.garis[s.sumbu % lipatan.garis.length];
  const mulai = usePutar(0, 0.3, s.rot, (rot) => ciri.set({ rot }));
  return (
    <>
      <Kertas w={14} d={10.4} judul={b.nama} catatan="1 petak = 1 satuan" titik={grid ? U : undefined} titikX={p[0][0] % U} titikZ={0.3 - (p[0][1] % U)} />
      <group position={[0, 0, 0.3]} rotation={[0, (s.rot * Math.PI) / 180, 0]}>
        <Jatuh key={s.id} dari={0.8}>
          <Lipatan p={p} s={garis} warna={b.warna} lipat={s.lipat} />
          {!s.lipat && <LapisCiri p={p} lapis={s.lapis} y={0.11} satuan={U} />}
          {s.lapis.simetri && !lipatan.simetris && <Goresan p={garis} warna="#6b6862" w={0.07} y={0.21} putus={0.42} />}
          {s.lapis.simetri && lipatan.simetris && <Goresan p={garis} warna="#8a62b8" w={0.12} y={s.lipat ? 0.21 : 0.16} putus={0.42} />}
        </Jatuh>
        <mesh position={[0, 0.3, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerDown={mulai} onPointerOver={() => (document.body.style.cursor = 'grab')} onPointerOut={() => (document.body.style.cursor = '')}>
          <circleGeometry args={[jari, 32]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
};

/* ------------------------------------------------- geoboard */
const U = 1.12;
const Z = 0.35;
const TINGGI = 0.16;
const Paku: React.FC<{ i: number; a: Pt; on: boolean }> = ({ i, a, on }) => {
  const salah = useRef(false);
  const { mulai } = useSeret(TINGGI, (_x, _z, geser) => {
    if (!geser) return pilihTitik(i);
    if (salah.current) notify('Sisi-sisinya jangan sampai berpotongan.');
    geo.set({ pilih: null });
    sebutGeo();
  });
  return (
    <group position={[a[0] * U, 0.05, -a[1] * U]}>
      <mesh position={[0, 0.16, 0]} castShadow>
        <cylinderGeometry args={[0.17, 0.2, 0.32, 24]} />
        <meshStandardMaterial color={on ? '#f0c55a' : '#26477d'} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.32, 0]} scale={[1, 0.45, 1]} castShadow>
        <sphereGeometry args={[on ? 0.31 : 0.26, 24, 16]} />
        <meshStandardMaterial color={on ? '#f0c55a' : '#26477d'} roughness={0.35} />
      </mesh>
      <mesh
        position={[0, 0.3, 0]}
        onPointerDown={(e) => mulai(e, (x, z) => { salah.current = !tarikTitik(i, x / U, -(z - Z) / U); })}
        onPointerOver={() => (document.body.style.cursor = 'grab')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <cylinderGeometry args={[0.56, 0.56, 0.5, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};
/** Handle in the middle of a side: moves both of its corners. */
const Gagang: React.FC<{ i: number; p: Poli }> = ({ i, p }) => {
  const [a, b] = [p[i], p[(i + 1) % p.length]];
  const awal = useRef<{ p: Poli; x: number; y: number } | null>(null);
  const { mulai } = useSeret(TINGGI, (_x, _z, geser) => {
    awal.current = null;
    if (geser) sebutGeo();
  });
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.9) return null;
  const arah = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return (
    <group position={[((a[0] + b[0]) / 2) * U, 0.18, (-(a[1] + b[1]) / 2) * U]} rotation={[0, arah, 0]}>
      <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.12, 0.5, 6, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.5} />
      </mesh>
      <mesh
        position={[0, 0.06, 0]}
        onPointerDown={(e) =>
          mulai(e, (x, z) => {
            const [px, py] = [x / U, -(z - Z) / U];
            awal.current ??= { p, x: px, y: py };
            const { p: p0, x: x0, y: y0 } = awal.current;
            const [dx, dy] = [Math.round(px - x0), Math.round(py - y0)];
            tarik(p0.map((q, j): Pt => (j === i || j === (i + 1) % p0.length ? [q[0] + dx, q[1] + dy] : q)));
          })
        }
        onPointerOver={() => (document.body.style.cursor = 'grab')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <boxGeometry args={[1.1, 0.4, 0.75]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};
const Geoboard: React.FC = () => {
  const { p, pilih } = geo.use((x) => x);
  const lapis = ciri.use((x) => x.lapis);
  const grid = useUi((u) => u.grid);
  const q = skala(p, U);
  return (
    <>
      <Kertas w={15.4} d={10.2} judul={nama(p)} titik={grid ? U : undefined} titikZ={Z} />
      <mesh position={[0, 0.05, Z]} rotation={[-Math.PI / 2, 0, 0]} {...(pilih === null ? {} : ketukan((e) => ketukPapan(e.point.x / U, -(e.point.z - Z) / U)))}>
        <planeGeometry args={[15.4, 9]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <group position={[0, 0, Z]}>
        <Bangunan p={q} warna="#9cc4ec" h={0.06} o={0.75} tepi="#cf5a44" w={0.13} />
        <LapisCiri p={q} lapis={lapis} y={0.12} satuan={U} tandaDi={0.74} />
        {p.map((_, i) => <Gagang key={`g${i}`} i={i} p={p} />)}
        {p.map((a, i) => <Paku key={i} i={i} a={a} on={pilih === i} />)}
      </group>
      {pilih !== null && <Tanda kecil at={[p[pilih][0] * U, 0.6, -p[pilih][1] * U + Z - 0.75]}>Ketuk titik tujuan</Tanda>}
    </>
  );
};

const BINGKAI: Record<string, Bingkai> = {
  inspektor: { w: 15, h: 11, at: [0, 0, 0], iso: [0, 16, 2.6] },
  geoboard: { w: 16.4, h: 10.8, at: [0, 0, 0], iso: [0, 16, 2.6] },
};
export const CiriScene: React.FC = () => {
  const sub = useUi((s) => s.sub.ciri);
  return <Ruang bingkai={BINGKAI[sub]}>{sub === 'inspektor' ? <Inspektor /> : <Geoboard />}</Ruang>;
};
