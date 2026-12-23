import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Angka, Jatuh, Kertas, Tanda, ketukan, useSeret } from '../three/kertas';
import { Hamparan, setZ0 } from '../three/ubin';
import { Pensil, Penggaris, Tempat, useFoto } from '../three/benda';
import * as A from '../../math/luas';
import { gambar, ketukBesar, petak, warnai } from '../../store/labStore';

/* Modul 2: 1 cm² paper for flat shapes, irregular shapes, and 1 m² tiles for big places. */

const U = 0.8;
const Z0 = 0.35;
const X0 = (-A.KOLOM * U) / 2;
const Y0 = (-A.BARIS * U) / 2 + Z0;
const cx = (x: number) => X0 + (x + 0.5) * U;
const cz = (y: number) => Y0 + (y + 0.5) * U;
const batas = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v)));
const petakDi = (x: number, z: number): [number, number] => [batas((x - X0) / U, A.KOLOM), batas((z - Y0) / U, A.BARIS)];

const datar = new THREE.PlaneGeometry(U * 0.94, U * 0.94).rotateX(-Math.PI / 2);
const Kotak: React.FC<{ x: number; y: number; c: string; o?: number; h?: number }> = ({ x, y, c, o = 1, h = 0.052 }) => (
  <mesh geometry={datar} position={[cx(x), h, cz(y)]} receiveShadow>
    <meshStandardMaterial color={c} roughness={0.85} transparent={o < 1} opacity={o} polygonOffset polygonOffsetFactor={-1} />
  </mesh>
);

const Milimeter: React.FC = () => {
  const g = useMemo(() => {
    const p: number[] = [];
    for (let i = 0; i <= A.KOLOM; i++) p.push(X0 + i * U, 0, Y0, X0 + i * U, 0, Y0 + A.BARIS * U);
    for (let j = 0; j <= A.BARIS; j++) p.push(X0, 0, Y0 + j * U, -X0, 0, Y0 + j * U);
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return b;
  }, []);
  return (
    <lineSegments geometry={g} position={[0, 0.047, 0]}>
      <lineBasicMaterial color="#8fb0cf" />
    </lineSegments>
  );
};
const Alas: React.FC<{ judul: string; catatan?: string }> = ({ judul, catatan }) => (
  <>
    <Kertas w={14.6} d={10.8} judul={judul} catatan={catatan} />
    <Milimeter />
    <Penggaris n={A.KOLOM} u={U} at={[X0, 0.02, 5.02]} />
    <Pensil at={[9.6, 0.13, 1.2]} putar={1.15} />
  </>
);
/** Invisible sheet that receives taps and drags. */
const Tangkap: React.FC<ThreeElements['mesh']> = (p) => (
  <mesh position={[0, 0.06, Z0]} rotation={[-Math.PI / 2, 0, 0]} {...p}>
    <planeGeometry args={[A.KOLOM * U, A.BARIS * U]} />
    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
  </mesh>
);

const Datar: React.FC = () => {
  const { cells, sorot } = petak.use((x) => x);
  const mulaiDi = useRef<[number, number]>([0, 0]);
  const [bayang, setBayang] = useState<[number, number] | null>(null);
  const { mulai } = useSeret(0.05, (x, z, geser) => {
    setBayang(null);
    const [a, b] = mulaiDi.current;
    const [c, d] = geser ? petakDi(x, z) : [a, b];
    gambar(a, b, c, d);
  });
  const luas = sorot === 'luas';
  const urut = useMemo(() => [...cells].map(A.xy).sort((a, b) => a[1] - b[1] || a[0] - b[0]), [cells]);
  const kot = cells.length ? A.kotak(cells) : null;
  const utuh = kot && kot.w * kot.h === cells.length;
  const [sx, sy] = mulaiDi.current;
  return (
    <>
      <Alas judul={A.namaBangun(cells)} catatan="1 petak = 1 cm²" />
      {urut.map(([x, y], i) => (
        <React.Fragment key={A.sel(x, y)}>
          <Kotak x={x} y={y} c={luas ? '#5b9bdb' : '#dcebf8'} />
          {luas && <Angka n={i + 1} x={cx(x)} y={0.058} z={cz(y)} s={U * 0.62} />}
        </React.Fragment>
      ))}
      {A.tepi(cells).map((t) => (
        <mesh key={`${t.x},${t.y},${t.arah}`} position={[X0 + (t.x + (t.arah === 'h' ? 0.5 : 0)) * U, luas ? 0.06 : 0.09, Y0 + (t.y + (t.arah === 'v' ? 0.5 : 0)) * U]} castShadow={!luas}>
          <boxGeometry args={t.arah === 'h' ? [U + (luas ? 0.04 : 0.12), luas ? 0.02 : 0.1, luas ? 0.04 : 0.12] : [luas ? 0.04 : 0.12, luas ? 0.02 : 0.1, U + (luas ? 0.04 : 0.12)]} />
          <meshStandardMaterial color={luas ? '#26477d' : '#d9483b'} roughness={0.5} />
        </mesh>
      ))}
      {bayang && A.persegi(Math.min(sx, bayang[0]), Math.min(sy, bayang[1]), Math.abs(bayang[0] - sx) + 1, Math.abs(bayang[1] - sy) + 1).map((c) => <Kotak key={c} x={A.xy(c)[0]} y={A.xy(c)[1]} c="#f1c859" o={0.7} h={0.07} />)}
      {kot && utuh && (
        <>
          <Tanda at={[X0 + (kot.x + kot.w / 2) * U, 0.1, Y0 + kot.y * U - 0.42]} kecil>{kot.w} cm</Tanda>
          <Tanda at={[X0 + (kot.x + kot.w) * U + 0.6, 0.1, Y0 + (kot.y + kot.h / 2) * U]} kecil>{kot.h} cm</Tanda>
        </>
      )}
      <Tangkap
        onPointerDown={(e) => {
          mulaiDi.current = petakDi(e.point.x, e.point.z);
          mulai(e, (x, z) => setBayang((q) => {
            const b = petakDi(x, z);
            return q && q[0] === b[0] && q[1] === b[1] ? q : b;
          }));
        }}
      />
    </>
  );
};

const WARNA = { penuh: '#5cb377', setengah: '#f2c744' };
const Alami: React.FC = () => {
  const { alam, warna, sorot } = petak.use((x) => x);
  const a = A.ALAM[alam];
  const foto = useFoto(alam);
  const garis = useMemo(() => {
    const c = new THREE.CatmullRomCurve3(a.tepi.map(([x, y]) => new THREE.Vector3(X0 + x * U, 0.1, Y0 + y * U)), true, 'catmullrom', 0.2);
    return new THREE.TubeGeometry(c, 400, 0.055, 8, true);
  }, [a]);
  const luas = sorot === 'luas';
  return (
    <>
      <Alas judul={A.ALAM_NAMA[alam]} catatan="1 petak = 1 cm²" />
      <Jatuh key={alam} dari={0.5}>
        <mesh position={[X0 + (a.x + a.w / 2) * U, 0.056, Y0 + (a.y + a.h / 2) * U]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[a.w * U, a.h * U]} />
          <meshStandardMaterial map={foto} transparent roughness={0.8} opacity={luas ? 0.95 : 0.6} polygonOffset polygonOffsetFactor={-1} />
        </mesh>
      </Jatuh>
      {luas &&
        warna.map((c) => {
          const [x, y] = A.xy(c);
          const isi = A.isiPetak(a.cells.find((q) => q[0] === x && q[1] === y)![2]);
          return (
            <React.Fragment key={c}>
              <Kotak x={x} y={y} c={isi === 'penuh' ? WARNA.penuh : WARNA.setengah} o={0.8} h={0.066} />
              <Angka n={isi === 'penuh' ? 1 : '½'} x={cx(x)} y={0.075} z={cz(y)} s={U * 0.56} />
            </React.Fragment>
          );
        })}
      {!luas && (
        <mesh geometry={garis} castShadow>
          <meshStandardMaterial color="#d9483b" roughness={0.5} />
        </mesh>
      )}
      <Tangkap {...ketukan(({ point }) => luas && warnai(A.sel(...petakDi(point.x, point.z))))} />
    </>
  );
};

const OM = 0.85;
const Besar: React.FC = () => {
  const { besar, isiBesar } = petak.use((x) => x);
  const b = A.BESAR[besar];
  const z = -0.35;
  useLayoutEffect(() => void setZ0(z), []);
  return (
    <>
      <Kertas w={15} d={10.6} judul={b.nama} catatan="1 ubin = 1 m²" bawah />
      <group position={[0, 0.04, z]}>
        <Jatuh key={besar} dari={0.6}>
          <Tempat id={besar} w={b.k * OM} d={b.b * OM} o={OM} />
        </Jatuh>
        <group position={[0, 0.125, 0]}>
          <Hamparan k={b.k} b={b.b} u="m2" o={OM} isi={isiBesar} onKetuk={ketukBesar} />
        </group>
      </group>
      <Tanda at={[0, 0.1, z + (b.b * OM) / 2 + 0.85]} kecil>{b.k} m</Tanda>
      <Tanda at={[(-b.k * OM) / 2 - 0.75, 0.1, z + 0.4]} kecil>{b.b} m</Tanda>
    </>
  );
};

const BINGKAI: Record<string, Bingkai> = {
  datar: { w: 18.4, h: 9.6, at: [0.6, 0, 0.35], iso: [1.1, 12, 9] },
  alam: { w: 18.4, h: 9.6, at: [0.6, 0, 0.35], iso: [1.1, 12, 9] },
  besar: { w: 17, h: 9, at: [0, 0.3, 0.1], iso: [3, 9.5, 11] },
};
export const PetakScene: React.FC = () => {
  const sub = useUi((s) => s.sub.petak);
  return <Ruang bingkai={BINGKAI[sub]}>{sub === 'datar' ? <Datar /> : sub === 'alam' ? <Alami /> : <Besar />}</Ruang>;
};
