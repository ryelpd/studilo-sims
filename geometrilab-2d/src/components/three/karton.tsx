import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, type ThreeElements } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { belah, ciri, jarak, luasTanda, pusat, skala, kotak, type Ciri, type JenisSudut, type Poli, type Pt } from '../../math/geom';
import { Tanda } from './kertas';

/* Cardboard shapes on the table. Plane geometry has y pointing up on the page, so (x, y) lies at (x, ·, −y). */

export const muat = (p: Poli, w: number, h: number): Poli => {
  const b = kotak(p);
  return skala(p, Math.min(w / b.w, h / b.h));
};
const kunci = (p: Poli) => p.map((q) => `${q[0].toFixed(3)},${q[1].toFixed(3)}`).join(' ');

type MeshProps = Omit<ThreeElements['mesh'], 'args'>;
/** A piece of coloured card with a pale cut edge. */
export const Karton: React.FC<{ p: Poli; warna: string; y?: number; h?: number; o?: number } & MeshProps> = ({ p, warna, y = 0.045, h = 0.1, o = 1, ...rest }) => {
  const k = kunci(p);
  const g = useMemo(() => new THREE.ExtrudeGeometry(new THREE.Shape(p.map((q) => new THREE.Vector2(...q))), { depth: h - 0.02, bevelThickness: 0.01, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, 0.01).rotateX(-Math.PI / 2), [k, h]); // eslint-disable-line
  useEffect(() => () => g.dispose(), [g]);
  return (
    <mesh geometry={g} position={[0, y, 0]} castShadow={o === 1} receiveShadow {...rest}>
      <meshStandardMaterial attach="material-0" color={warna} roughness={0.86} envMapIntensity={0.6} transparent={o < 1} opacity={o} />
      <meshStandardMaterial attach="material-1" color="#f6f2ea" roughness={0.95} transparent={o < 1} opacity={o} />
    </mesh>
  );
};

/** Flat ink strokes through the points, with round joins, as one mesh. */
export const Goresan: React.FC<{ p: Poli; tutup?: boolean; warna: string; w?: number; y: number; putus?: number }> = ({ p, tutup, warna, w = 0.07, y, putus }) => {
  const k = kunci(p);
  const g = useMemo(() => {
    const v: number[] = [];
    const seg = (a: Pt, b: Pt) => {
      const d = jarak(a, b) || 1;
      const [nx, ny] = [(-(b[1] - a[1]) / d) * (w / 2), ((b[0] - a[0]) / d) * (w / 2)];
      const q = [[a[0] + nx, a[1] + ny], [a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]];
      for (const i of [0, 1, 2, 0, 2, 3]) v.push(q[i][0], 0, -q[i][1]);
      for (const c of [a, b])
        for (let i = 0; i < 10; i++)
          for (const t of [null, i, i + 1]) v.push(c[0] + (t === null ? 0 : Math.cos((t * Math.PI) / 5) * (w / 2)), 0, -(c[1] + (t === null ? 0 : Math.sin((t * Math.PI) / 5) * (w / 2))));
    };
    for (let i = 0; i < p.length - (tutup ? 0 : 1); i++) {
      const [a, b] = [p[i], p[(i + 1) % p.length]];
      if (!putus) {
        seg(a, b);
        continue;
      }
      const n = Math.max(1, Math.round(jarak(a, b) / putus));
      const at = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      for (let j = 0; j < n; j++) seg(at((j + 0.2) / n), at((j + 0.75) / n));
    }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    return b;
  }, [k, tutup, w, putus]); // eslint-disable-line
  useEffect(() => () => g.dispose(), [g]);
  return (
    <mesh geometry={g} position={[0, y, 0]}>
      <meshBasicMaterial color={warna} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
};
/** Card with a firm ink outline. */
export const Bangunan: React.FC<{ p: Poli; warna: string; y?: number; h?: number; o?: number; tepi?: string; w?: number } & MeshProps> = ({ tepi = '#3b3a37', w = 0.06, y = 0.045, h = 0.1, ...k }) => (
  <>
    <Karton y={y} h={h} {...k} />
    <Goresan p={k.p} tutup warna={tepi} w={w} y={y + h + 0.012} />
  </>
);
const datar = (p: Poli) => new THREE.ShapeGeometry(new THREE.Shape(p.map((q) => new THREE.Vector2(...q)))).rotateX(-Math.PI / 2);
export const Bidang: React.FC<{ p: Poli; warna: string; y: number; o?: number } & MeshProps> = ({ p, warna, y, o = 1, ...rest }) => {
  const k = kunci(p);
  const g = useMemo(() => datar(p), [k]); // eslint-disable-line
  useEffect(() => () => g.dispose(), [g]);
  return (
    <mesh geometry={g} position={[0, y, 0]} {...rest}>
      <meshBasicMaterial color={warna} transparent={o < 1} opacity={o} depthWrite={o === 1} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  );
};

/* ------------------------------------------------- property layers */
export const WARNA_SUDUT: Record<JenisSudut, string> = { siku: '#cf3f2f', lancip: '#3f9160', tumpul: '#dd8424', refleks: '#8a8781' };
export const WARNA_SEJAJAR = ['#2e5797', '#c0392b', '#3f9160', '#8a62b8'];
export interface Lapis {
  sisi: boolean;
  sejajar: boolean;
  sudut: boolean;
  simetri: boolean;
}
export const angkaId = (n: number, d = 1) => n.toLocaleString('id-ID', { maximumFractionDigits: d });

/** Marks on a polygon in world size; `satuan` is the world size of one grid square. */
export const LapisCiri: React.FC<{ p: Poli; lapis: Lapis; y: number; satuan: number; tandaDi?: number }> = ({ p: p0, lapis, y, satuan, tandaDi = 0.5 }) => {
  const k = kunci(p0);
  const { p, c } = useMemo((): { p: Poli; c: Ciri } => {
    const q = luasTanda(p0) < 0 ? [...p0].reverse() : p0;
    return { p: q, c: ciri(q) };
  }, [k]); // eslint-disable-line
  const n = p.length;
  return (
    <>
      {lapis.sudut &&
        p.map((v, i) => {
          const arah = (q: Pt) => Math.atan2(q[1] - v[1], q[0] - v[0]);
          const a0 = arah(p[(i + 1) % n]);
          const s = (c.sudut[i] * Math.PI) / 180;
          const r = Math.min(0.78, c.sisi[i] * 0.36, c.sisi[(i + n - 1) % n] * 0.36);
          const di = (t: number, q = r): Pt => [v[0] + Math.cos(a0 + t) * q, v[1] + Math.sin(a0 + t) * q];
          const siku = c.jenis[i] === 'siku';
          const isi: Poli = siku ? [v, di(0, r * 0.75), di(s / 2, r * 0.75 * Math.SQRT2), di(s, r * 0.75)] : [v, ...Array.from({ length: 15 }, (_, j) => di((s * j) / 14))];
          return (
            <React.Fragment key={`a${i}`}>
              <Bidang p={isi} warna={WARNA_SUDUT[c.jenis[i]]} y={y + 0.006} o={0.5} />
              <Goresan p={isi.slice(1)} warna={WARNA_SUDUT[c.jenis[i]]} w={0.06} y={y + 0.01} />
              <Tanda kecil at={[di(s / 2, r + 0.38)[0], y + 0.05, -di(s / 2, r + 0.38)[1]]}>{`${angkaId(c.sudut[i], 0)}°`}</Tanda>
            </React.Fragment>
          );
        })}
      {p.map((a, i) => {
        const b = p[(i + 1) % n];
        const L = c.sisi[i];
        const u: Pt = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        const luar: Pt = [u[1], -u[0]];
        const di = (t: number, k2: number): Pt => [a[0] + u[0] * t + luar[0] * k2, a[1] + u[1] * t + luar[1] * k2];
        const gs = c.sejajar[i];
        const maju = u[0] > 1e-6 || (Math.abs(u[0]) <= 1e-6 && u[1] > 0) ? 1 : -1;
        const m = di(L / 2, 0.42);
        return (
          <React.Fragment key={`s${i}`}>
            {lapis.sejajar && gs > 0 && (
              <>
                <Goresan p={[a, b]} warna={WARNA_SEJAJAR[(gs - 1) % 4]} w={0.13} y={y + 0.012} />
                {Array.from({ length: Math.min(gs, 4) }, (_, j) => {
                  const t = L * 0.3 + (j - (gs - 1) / 2) * 0.2;
                  return <Goresan key={j} p={[di(t - 0.15 * maju, 0.2), di(t + 0.08 * maju, 0), di(t - 0.15 * maju, -0.2)]} warna={WARNA_SEJAJAR[(gs - 1) % 4]} w={0.08} y={y + 0.016} />;
                })}
              </>
            )}
            {lapis.sisi && (
              <>
                {Array.from({ length: c.sama[i] }, (_, j) => {
                  const t = L * tandaDi + (j - (c.sama[i] - 1) / 2) * 0.17;
                  return <Goresan key={j} p={[di(t, -0.2), di(t, 0.2)]} warna="#222120" w={0.07} y={y + 0.02} />;
                })}
                <Tanda kecil at={[m[0], y, -m[1]]}>{angkaId(L / satuan)}</Tanda>
              </>
            )}
          </React.Fragment>
        );
      })}
      {lapis.simetri && c.simetri.map((s, i) => <Goresan key={`x${i}`} p={s} warna="#8a62b8" w={0.06} y={y + 0.024} putus={0.42} />)}
    </>
  );
};

/** Paper folded along the line s: the left half turns over the right half. */
export const Lipatan: React.FC<{ p: Poli; s: [Pt, Pt]; warna: string; lipat: boolean; h?: number; y?: number }> = ({ p, s: [a, b], warna, lipat, h = 0.05, y = 0.045 }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const [rata, setRata] = useState(true);
  const invalidate = useThree((s) => s.invalidate);
  const k = kunci([...p, a, b]);
  const { diam, gerak, sumbu } = useMemo(() => {
    const bagian = belah([p], a, b);
    const kiri = (q: Poli) => {
      const c = pusat(q);
      return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
    };
    const pindah = (q: Poli): Poli => q.map(([x, z]) => [x - a[0], z - a[1]]);
    return { diam: bagian.filter((q) => !kiri(q)), gerak: bagian.filter(kiri).map(pindah), sumbu: new THREE.Vector3(b[0] - a[0], 0, -(b[1] - a[1])).normalize() };
  }, [k]); // eslint-disable-line
  const muda = useMemo(() => `#${new THREE.Color(warna).lerp(new THREE.Color('#ffffff'), 0.5).getHexString()}`, [warna]);
  useEffect(() => {
    t.current = 0;
    setRata(true);
  }, [k]);
  useEffect(() => {
    if (lipat) setRata(false);
  }, [lipat]);
  useEffect(() => invalidate(), [lipat, k, invalidate]);
  useFrame((_, dt) => {
    if (!g.current) return;
    const ke = lipat ? 1 : 0;
    const beda = ke - t.current;
    if (beda) t.current += Math.sign(beda) * Math.min(Math.abs(beda), Math.min(dt, 0.05) / 1.1);
    const e = t.current * t.current * (3 - 2 * t.current);
    g.current.quaternion.setFromAxisAngle(sumbu, e * (Math.PI - 0.012));
    if (beda) invalidate();
    else if (!lipat && !rata) setRata(true);
  });
  if (rata && !lipat) return <Bangunan p={p} warna={warna} h={h} y={y} />;
  return (
    <>
      {diam.map((q, i) => <Bangunan key={i} p={q} warna={warna} h={h} y={y} />)}
      <group ref={g} position={[a[0], y + h + 0.012, -a[1]]}>
        {gerak.map((q, i) => (
          <React.Fragment key={i}>
            <Bangunan p={q} warna={muda} h={h} y={-h - 0.012} />
            <Goresan p={q} tutup warna="#3b3a37" w={0.06} y={-h - 0.03} />
          </React.Fragment>
        ))}
      </group>
    </>
  );
};

/** Generated picture of an everyday object lying on the paper. */
export const Stiker: React.FC<{ id: string; x: number; z: number; w: number; h: number }> = ({ id, x, z, w, h }) => {
  const t = useTexture(`${import.meta.env.BASE_URL}assets/layers/stiker/${id}.webp`);
  const im = t.image as { width: number; height: number };
  const s = Math.min(w / im.width, h / im.height);
  useMemo(() => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
  }, [t]);
  return (
    <mesh position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[im.width * s, im.height * s]} />
      <meshStandardMaterial map={t} transparent alphaTest={0.02} roughness={0.9} envMapIntensity={0.6} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
};

/** Children glide to their place whenever it changes. */
export const Luncur: React.FC<{ x: number; z: number; y?: number; dari?: [number, number]; children: React.ReactNode }> = ({ x, z, y = 0, dari, children }) => {
  const g = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [x, y, z, invalidate]);
  const awal = useRef<[number, number, number]>([dari?.[0] ?? x, y, dari?.[1] ?? z]);
  useFrame((_, dt) => {
    const p = g.current?.position;
    if (!p) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 9);
    const d = Math.abs(x - p.x) + Math.abs(y - p.y) + Math.abs(z - p.z);
    if (d < 0.002) return void p.set(x, y, z);
    p.set(p.x + (x - p.x) * k, p.y + (y - p.y) * k, p.z + (z - p.z) * k);
    invalidate();
  });
  return <group ref={g} position={awal.current}>{children}</group>;
};
