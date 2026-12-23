import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { ZAT } from '../../math/iklim';

/* ============================================================================
 * What nobody can see: gas and heat as small beads. One pool per source, no
 * React re-render; `jalur` tells where bead (a, b, c) is at age u. With a lens
 * on the table only the beads inside its ring are drawn.
 * ========================================================================== */

export type Jalur = (a: number, b: number, c: number, u: number, o: THREE.Vector3) => void;
const BULAT = new THREE.SphereGeometry(1, 14, 10);
const gelembung = (warna: string, e = 0.42) => new THREE.MeshPhysicalMaterial({ color: warna, emissive: warna, emissiveIntensity: e, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.2 });
export const CO2 = gelembung(ZAT.co2.warna);
export const O2 = gelembung(ZAT.o2.warna);
export const SINAR = gelembung('#ffc21a', 0.9);
export const PANAS = gelembung('#f0482b', 0.7);
/** Smoke: a ball that fades towards its rim, so many of them melt into one plume. */
const asap = (color: string, opacity: number) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity, depthWrite: false, envMapIntensity: 0.8 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= pow(clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.2);\n#include <opaque_fragment>');
  };
  return m;
};
export const ASAP = asap('#5b5f66', 0.62);
export const ASAP_MUDA = asap('#c6cad0', 0.6);
export const AIR_HUJAN = new THREE.MeshPhysicalMaterial({ color: '#6fb1e6', emissive: '#4f97d6', emissiveIntensity: 0.25, roughness: 0.15, transparent: true, opacity: 0.85 });
export const SALJU = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#dcebf7', emissiveIntensity: 0.4, roughness: 0.9 });

/** The lens in screen units; the scene that owns a lens writes it every frame. */
export const LENSA = { on: false, x: 0, y: 0, r: 1, aspek: 1 };
const [P, Q] = [new THREE.Vector3(), new THREE.Vector3()];
const O = new THREE.Object3D();
const NOL = new THREE.Matrix4().makeScale(0, 0, 0);
const pecah = (x: number) => x - Math.floor(x);

export const Butir: React.FC<{
  n: number; m: THREE.Material; on: boolean; lama: number; r: number; jalur: Jalur;
  /** part of the beads in use, 0…1 */ isi?: number;
  /** grows and fades like smoke */ kembang?: boolean;
  /** stretched along y (rain) */ panjang?: number;
  /** ignores the lens */ bebas?: boolean;
  tunda?: number;
}> = ({ n, m, on, lama, r, jalur, isi = 1, kembang, panjang = 1, bebas, tunda = 0 }) => {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const k = useMemo(() => ({ u: new Float32Array(n).fill(-1), giliran: 0, sisa: 0, putaran: 0, benih: new Float32Array(n), t: 0 }), [n]);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    k.t = 0;
    invalidate();
  }, [on, k, invalidate]);
  useFrame(({ camera }, raw) => {
    const dt = Math.min(raw, 0.05);
    k.t += dt;
    let ada = false;
    for (let i = 0; i < n; i++) if (k.u[i] >= 0 && (k.u[i] += dt / lama) >= 1) k.u[i] = -1;
    if (on && k.t >= tunda) {
      k.sisa += dt * (n / lama);
      while (k.sisa >= 1) {
        k.sisa -= 1;
        const i = k.giliran;
        k.giliran = (i + 1) % n;
        if (!k.giliran) k.putaran++;
        if (k.u[i] < 0 && pecah((i + 0.5) * 0.7548777) < isi) {
          k.u[i] = 0;
          k.benih[i] = i + k.putaran * n * 0.37;
        }
      }
    }
    for (let i = 0; i < n; i++) {
      const u = k.u[i];
      if (u < 0) {
        mesh.current!.setMatrixAt(i, NOL);
        continue;
      }
      ada = true;
      const b = k.benih[i];
      jalur(pecah(b * 0.618034), pecah(b * 0.7548777 + 0.31), pecah(b * 0.5698403 + 0.67), u, P);
      let s = r * (kembang ? (0.35 + 1.1 * u) * Math.min(1, u * 8) * (1 - u) ** 0.55 : Math.min(1, u * 9, (1 - u) * 7) * (0.8 + 0.4 * pecah(b * 0.9)));
      if (LENSA.on && !bebas) {
        Q.copy(P).applyMatrix4(mesh.current!.matrixWorld).project(camera);
        const d = Math.hypot((Q.x - LENSA.x) * LENSA.aspek, Q.y - LENSA.y) / LENSA.r;
        s *= Math.max(0, Math.min(1, (0.98 - d) * 9));
      }
      O.position.copy(P);
      O.scale.set(s, s * panjang, s);
      O.updateMatrix();
      mesh.current!.setMatrixAt(i, O.matrix);
    }
    mesh.current!.instanceMatrix.needsUpdate = true;
    if (on || ada) invalidate();
  });
  return <instancedMesh ref={mesh} args={[BULAT, m, n]} frustumCulled={false} renderOrder={kembang ? 3 : 2} />;
};

/* ------------------------------------------------- ready-made ways */
type V3 = [number, number, number];
const TAU = Math.PI * 2;
/** Rises from a mouth of radius `w`, leans with the wind. */
export const naik = ([x, y, z]: V3, tinggi: number, w = 0.12, angin = 0.5, sebar = 0.5): Jalur => (a, b, c, u, o) => {
  const f = a * TAU;
  const q = w * Math.sqrt(b) + sebar * u * (0.3 + 0.7 * c);
  o.set(x + Math.cos(f) * q + angin * u * u + Math.sin(u * 7 + a * 9) * 0.06, y + tinggi * (1 - (1 - u) ** 1.5) * (0.75 + 0.25 * c), z + Math.sin(f) * q * 0.8);
};
/** Is blown out in one direction, then drifts up. */
export const hembus = ([x, y, z]: V3, [dx, dy, dz]: V3, jauh: number, naikLagi = 0.6, sebar = 0.3): Jalur => (a, b, c, u, o) => {
  const s = jauh * (1 - (1 - u) ** 2.4) * (0.65 + 0.35 * c);
  o.set(x + dx * s + (a - 0.5) * sebar * u * 2, y + dy * s + (b - 0.5) * sebar * u * 2 + naikLagi * u * u, z + dz * s + (c - 0.5) * sebar * u * 2);
};
/** Comes from the air around and is taken in at the crown (radius `R`). */
export const masuk = ([x, y, z]: V3, dari: number, R: number): Jalur => (a, b, c, u, o) => {
  const f = a * TAU;
  const h = (b - 0.35) * 1.5;
  const q = R * 0.55 + (dari - R * 0.55) * (1 - u) ** 1.3;
  const n = Math.hypot(1, h);
  o.set(x + (Math.cos(f + u * 0.8) * q) / n, y + (h * q) / n + Math.sin(u * 5 + c * 9) * 0.05, z + (Math.sin(f + u * 0.8) * q) / n);
};
/** Leaves the crown in all directions and rises. */
export const keluar = ([x, y, z]: V3, R: number, jauh: number): Jalur => (a, b, c, u, o) => {
  const f = a * TAU;
  const q = R * 0.8 + jauh * u;
  const h = (b - 0.2) * 1.2;
  const n = Math.hypot(1, h);
  o.set(x + (Math.cos(f) * q) / n, y + (h * q) / n + 0.9 * u * u, z + (Math.sin(f) * q) / n + c * 0.05);
};
/** Falls inside a box (rain, snow). */
export const turun = ([x, y, z]: V3, w: number, d: number, bawah: number, melayang = 0): Jalur => (a, b, c, u, o) => {
  o.set(x + (a - 0.5) * w + Math.sin(u * 9 + c * 9) * melayang, y + (bawah - y) * u, z + (b - 0.5) * d);
};
