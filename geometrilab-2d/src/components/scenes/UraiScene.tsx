import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useUi } from '../../store/uiStore';
import { Ruang, type Bingkai } from '../three/Ruang';
import { Kertas, Tanda, ketukan, useSeret } from '../three/kertas';
import { Bangunan, Goresan, Luncur } from '../three/karton';
import { URAI, pinPotong, type UraiId } from '../../math/bangun';
import { bisaPotong, jarak, kotak, nama, pusat, skala, type Poli, type Pt } from '../../math/geom';
import { WARNA_NAMA, pilihPin, potong, potongan, urai, type Potong } from '../../store/labStore';

/* Modul 4: scissors from pin to pin; the pieces slide apart with their names. */

const Z = 0.4;
/** Scissors that open and close while they run along the cut. */
const Gunting: React.FC<{ a: Pt; b: Pt }> = ({ a, b }) => {
  const g = useRef<THREE.Group>(null);
  const kiri = useRef<THREE.Group>(null);
  const kanan = useRef<THREE.Group>(null);
  const t = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, dt) => {
    if (!g.current || !kiri.current || !kanan.current) return;
    t.current = Math.min(1, t.current + Math.min(dt, 0.05) / 0.7);
    const k = t.current;
    g.current.position.set(a[0] + (b[0] - a[0]) * k, 0.32, -(a[1] + (b[1] - a[1]) * k));
    const buka = 0.12 + 0.26 * Math.abs(Math.cos(k * Math.PI * 3));
    kiri.current.rotation.y = buka;
    kanan.current.rotation.y = -buka;
    if (k < 1) invalidate();
  });
  const bilah = (s: number) => (
    <>
      <mesh position={[0.7, 0.03 * s, 0]} castShadow>
        <boxGeometry args={[1.5, 0.05, 0.16]} />
        <meshStandardMaterial color="#d4d8dd" metalness={0.75} roughness={0.25} />
      </mesh>
      <mesh position={[-0.55, 0.03 * s, 0]} castShadow>
        <boxGeometry args={[1, 0.09, 0.18]} />
        <meshStandardMaterial color="#cf5a44" roughness={0.45} />
      </mesh>
      <mesh position={[-1.3, 0.03 * s, 0.12 * s]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.32, 0.09, 12, 28]} />
        <meshStandardMaterial color="#cf5a44" roughness={0.45} />
      </mesh>
    </>
  );
  return (
    <group ref={g} position={[a[0], 0.32, -a[1]]} rotation={[0, Math.atan2(b[1] - a[1], b[0] - a[0]), 0]}>
      <group ref={kiri}>{bilah(1)}</group>
      <group ref={kanan}>{bilah(-1)}</group>
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 0.06, 16]} />
        <meshStandardMaterial color="#8c9198" metalness={0.8} roughness={0.3} />
      </mesh>
    </group>
  );
};

const Pin: React.FC<{ i: number; pins: Pt[]; asli: Pt[]; on: boolean; tarik: (q: [Pt, Pt] | null) => void }> = ({ i, pins, asli, on, tarik }) => {
  const a = pins[i];
  const dekat = (x: number, z: number) => {
    const q: Pt = [x, -(z - Z)];
    const j = pins.reduce((m, r, k) => (jarak(r, q) < jarak(pins[m], q) ? k : m), 0);
    return jarak(pins[j], q) < 0.9 && j !== i ? j : null;
  };
  const { mulai } = useSeret(0.3, (x, z, geser) => {
    tarik(null);
    if (!geser) return pilihPin(i, asli);
    const j = dekat(x, z);
    if (j !== null) potong(asli[i], asli[j]);
  });
  return (
    <group position={[a[0], 0.14, -a[1]]}>
      <mesh position={[0, 0.1, 0]} castShadow>
        <sphereGeometry args={[on ? 0.27 : 0.21, 20, 14]} />
        <meshStandardMaterial color={on ? '#f0c55a' : '#26477d'} roughness={0.35} />
      </mesh>
      <mesh
        position={[0, 0.1, 0]}
        onPointerDown={(e) =>
          mulai(e, (x, z) => {
            const j = dekat(x, z);
            tarik([a, j === null ? [x, -(z - Z)] : pins[j]]);
          })
        }
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <cylinderGeometry args={[0.52, 0.52, 0.4, 16]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
};

const Meja: React.FC<{ id: UraiId }> = ({ id }) => {
  const s = urai.use((x) => x);
  const grid = useUi((u) => u.grid);
  const u = URAI[id];
  const [garis, setGaris] = React.useState<[Pt, Pt] | null>(null);
  const { U, tengah } = useMemo(() => {
    const b = kotak(u.p);
    return { U: Math.min(8.8 / b.w, 5.7 / b.h), tengah: [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2] as Pt };
  }, [u]);
  const ke = (q: Pt): Pt => [(q[0] - tengah[0]) * U, (q[1] - tengah[1]) * U];
  const asli = useMemo(() => pinPotong(u.p), [u]);
  const pins = asli.map(ke);
  const bagian = useMemo(() => potongan(id, s.cuts), [id, s.cuts]);
  const c0 = pusat(u.p.map(ke));
  const potongLagi = !s.pisah && !s.gunting;
  const bantu = s.bantu && potongLagi ? u.bantu.filter((q) => !s.cuts.some((k) => k.every((v) => q.some((w) => jarak(v, w) < 1e-6)))) : [];
  const garisTengah = ([a, b]: Potong): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return (
    <>
      <Kertas w={14.6} d={10.4} judul={u.nama} titik={grid ? U : undefined} titikX={pins[0][0] % U} titikZ={Z - (pins[0][1] % U)} />
      <group position={[0, 0, Z]}>
        {bagian.map((p0, i) => {
          const p: Poli = p0.map(ke);
          const c = pusat(p);
          const n = nama(p0);
          const [dx, dy] = s.pisah && bagian.length > 1 ? [(c[0] - c0[0]) * 0.34, (c[1] - c0[1]) * 0.34] : [0, 0];
          return (
            <Luncur key={`${s.cuts.length}-${i}`} x={c[0] + dx} z={-(c[1] + dy)} dari={[c[0], -c[1]]}>
              <Bangunan p={skala(p.map(([x, y]): Pt => [x - c[0], y - c[1]]), 1)} warna={bagian.length > 1 ? WARNA_NAMA(n) : u.warna} h={0.12} />
              {s.pisah && bagian.length > 1 && <Tanda kecil={bagian.length > 4} at={[0, 0.2, 0]}>{n}</Tanda>}
            </Luncur>
          );
        })}
        {bantu.map((q, i) => {
          const [a, b] = q.map(ke) as [Pt, Pt];
          const m = garisTengah([a, b]);
          const L = jarak(a, b);
          return (
            <React.Fragment key={i}>
              <Goresan p={[a, b]} warna="#6b6862" w={0.045} y={0.18} putus={0.32} />
              <mesh position={[m[0], 0.2, -m[1]]} rotation={[-Math.PI / 2, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]} {...ketukan(() => potong(q[0], q[1]))}>
                <planeGeometry args={[Math.max(0.6, L - 1.3), 0.6]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            </React.Fragment>
          );
        })}
        {garis && <Goresan p={garis} warna="#cf5a44" w={0.09} y={0.2} />}
        {potongLagi && pins.map((_, i) => <Pin key={i} i={i} pins={pins} asli={asli} on={s.pin === i} tarik={setGaris} />)}
        {potongLagi && s.pin !== null && asli.map((q, i) => (i !== s.pin && bisaPotong(u.p, asli[s.pin!], q) ? <Goresan key={`t${i}`} p={[pins[s.pin!], pins[i]]} warna="#f0c55a" w={0.04} y={0.185} /> : null))}
        {s.gunting && <Goresan p={s.gunting.map(ke)} warna="#cf5a44" w={0.05} y={0.19} putus={0.3} />}
        {s.gunting && <Gunting a={ke(s.gunting[0])} b={ke(s.gunting[1])} />}
      </group>
    </>
  );
};
const BINGKAI: Bingkai = { w: 15.6, h: 11, at: [0, 0, 0], iso: [0, 16, 2.6] };
export const UraiScene: React.FC = () => {
  const sub = useUi((s) => s.sub.urai) as 'tunggal' | 'gabungan';
  const id = urai.use((s) => s.id[sub]);
  return (
    <Ruang bingkai={BINGKAI}>
      <Meja key={id} id={id} />
    </Ruang>
  );
};
