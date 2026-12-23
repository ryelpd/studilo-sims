import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useTexture } from '@react-three/drei';
import { Angka, Jatuh, ketukan } from './kertas';
import { slot, slotDi, type Slot, type UbinId } from '../../math/luas';

/* Flat units that cover a surface: origami squares, postcards, triangles, 1 m² tiles. */

const T = 0.045;
const ORIGAMI = ['#f0a095', '#f4cf74', '#9fcfae', '#94bfe4'];
const kecil = 0.965;
const kotak = new THREE.BoxGeometry(kecil, T, kecil);
const kartu = new THREE.BoxGeometry(2 - 0.045, T, kecil);
/** Upper-left half of a square, a little smaller than the half itself. */
const segitiga = (() => {
  const s = new THREE.Shape();
  const a = -0.5 + 0.018;
  const b = 0.5 - 0.05;
  s.moveTo(a, -a);
  s.lineTo(b, -a);
  s.lineTo(a, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -T / 2, 0);
  return g;
})();

/** One unit, 1 = the side of an origami square, centred at the origin. */
export const Satuan: React.FC<{ u: UbinId; s?: Slot; warna?: number }> = ({ u, s, warna = 0 }) => {
  const foto = useTexture(`${import.meta.env.BASE_URL}textures/kartupos.webp`);
  const gambar = useMemo(() => {
    const t = foto.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    // the picture inside its own white border, cropped to the card
    t.repeat.set(0.91, 0.62);
    t.offset.set(0.045, 0.16);
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [foto]);
  if (u === 'kartu')
    return (
      <group rotation={[0, s && s.h > s.w ? Math.PI / 2 : 0, 0]}>
        <mesh geometry={kartu} castShadow receiveShadow>
          <meshStandardMaterial color="#fdfbf6" roughness={0.85} />
        </mesh>
        <mesh position={[0, T / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[1.8, 0.8]} />
          <meshStandardMaterial map={gambar} roughness={0.7} polygonOffset polygonOffsetFactor={-1} />
        </mesh>
      </group>
    );
  if (u === 'segitiga')
    return (
      <mesh geometry={segitiga} rotation={[0, s?.t ? Math.PI : 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={s?.t ? '#f3dfb8' : '#e58a6b'} roughness={0.75} />
      </mesh>
    );
  return (
    <mesh geometry={kotak} castShadow={u !== 'm2'} receiveShadow>
      {u === 'm2' ? <meshStandardMaterial color="#6fb1ea" roughness={0.5} transparent opacity={0.78} /> : <meshStandardMaterial color={ORIGAMI[warna % 4]} roughness={0.85} />}
    </mesh>
  );
};

const pusat = (s: Slot): [number, number] => (s.t === undefined ? [s.x, s.y] : [s.x + (s.t ? 0.2 : -0.2), s.y + (s.t ? 0.2 : -0.2)]);

/** The laid tiles on a k × b surface whose centre is the origin; `o` = size of one square. */
export const Hamparan: React.FC<{ k: number; b: number; u: UbinId; o: number; isi: number[]; onKetuk?: (i: number) => void; angka?: boolean }> = ({ k, b, u, o, isi, onKetuk, angka = true }) => {
  const slots = useMemo(() => slot(k, b, u), [k, b, u]);
  const garis = useMemo(() => {
    const p: number[] = [];
    for (const s of slots) {
      const [l, r, t, d] = [s.x - s.w / 2 - k / 2, s.x + s.w / 2 - k / 2, s.y - s.h / 2 - b / 2, s.y + s.h / 2 - b / 2];
      p.push(l, 0, t, r, 0, t, l, 0, t, l, 0, d);
      if (s.t === 0) p.push(r, 0, t, l, 0, d);
    }
    p.push(k / 2, 0, -b / 2, k / 2, 0, b / 2, -k / 2, 0, b / 2, k / 2, 0, b / 2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return g;
  }, [slots, k, b]);
  return (
    <group scale={[o, 1, o]}>
      <lineSegments geometry={garis} position={[0, 0.012, 0]}>
        <lineBasicMaterial color="#ffffff" transparent opacity={0.75} />
      </lineSegments>
      {onKetuk && (
        <mesh
          position={[0, 0.06, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          {...ketukan(({ point }) => {
            const i = slotDi(k, b, u, KE.x(point.x, k, o), KE.x(point.z - KE.z0, b, o));
            if (i >= 0) onKetuk(i);
          })}
        >
          <planeGeometry args={[k, b]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
      {isi.map((i, n) => {
        const s = slots[i];
        if (!s) return null;
        const [ax, ay] = pusat(s);
        return (
          <group key={i} position={[s.x - k / 2, 0.03, s.y - b / 2]}>
            <Jatuh>
              <Satuan u={u} s={s} warna={Math.floor(s.x) + Math.floor(s.y)} />
              {angka && <Angka n={n + 1} x={ax - s.x} y={0.05} z={ay - s.y} s={u === 'segitiga' ? 0.34 : 0.42} />}
            </Jatuh>
          </group>
        );
      })}
    </group>
  );
};
/** World → squares, for a surface centred at x = 0 and z = z0 (set by the scene that is open). */
const KE = { z0: 0, x: (v: number, n: number, o: number) => v / o + n / 2 };
export const setZ0 = (z: number) => (KE.z0 = z);
export const keSlot = (k: number, b: number, u: UbinId, o: number, x: number, z: number) => slotDi(k, b, u, KE.x(x, k, o), KE.x(z - KE.z0, b, o));
