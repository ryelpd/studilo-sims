import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { GAYA, type Jenis } from '../../math/gaya';
import { useUi } from '../../store/uiStore';
import { Tanda } from './kertas';
import type { V3 } from './model';

/* ============================================================================
 * Force arrows (PRD §2): one colour per kind of force, length = strength. A
 * scene hands over a function that tells where the arrow starts and how long
 * it is now; the arrow asks it in every frame. White rim, like a cut-out.
 * ========================================================================== */

const BATANG = new THREE.CylinderGeometry(1, 1, 1, 20).translate(0, 0.5, 0);
const UJUNG = new THREE.ConeGeometry(1, 1, 28).translate(0, 0.5, 0);
const TEPI = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide });
const bahan = new Map<Jenis, THREE.MeshStandardMaterial>();
const cat = (j: Jenis) => {
  let m = bahan.get(j);
  if (!m) bahan.set(j, (m = new THREE.MeshStandardMaterial({ color: GAYA[j].warna, emissive: GAYA[j].warna, emissiveIntensity: 0.38, roughness: 0.45 })));
  return m;
};
const Y = new THREE.Vector3(0, 1, 0);
const D = new THREE.Vector3();
export type Arah = { p: V3; v: V3 } | null;

export const PanahGaya: React.FC<{ jenis: Jenis; f: () => Arah; teks?: string; tebal?: number; /** no name tag */ polos?: boolean; /** where the tag stands, seen from the tip */ geser?: V3 }> = ({ jenis, f, teks, tebal = 1, polos, geser = [0, 0.42, 0] }) => {
  const nyala = useUi((s) => s.panah);
  const invalidate = useThree((s) => s.invalidate);
  const g = useRef<THREE.Group>(null);
  const [b1, b2, u1, u2] = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const label = useRef<THREE.Group>(null);
  const tampak = useRef(false);
  const l = useRef(0);
  useFrame((_, raw) => {
    const a = nyala ? f() : null;
    const ke = a ? Math.hypot(...a.v) : 0;
    const beda = ke - l.current;
    l.current = Math.abs(beda) < 0.004 ? ke : l.current + beda * (1 - Math.exp(-Math.min(raw, 0.04) * 16));
    if (l.current !== ke) invalidate();
    const L = l.current;
    g.current!.visible = L > 0.09;
    tampak.current = L > 0.14;
    if (a && ke > 1e-3) {
      g.current!.position.set(...a.p);
      g.current!.quaternion.setFromUnitVectors(Y, D.set(...a.v).normalize());
      label.current!.position.set(a.p[0] + (a.v[0] / ke) * L + geser[0], a.p[1] + (a.v[1] / ke) * L + geser[1], a.p[2] + (a.v[2] / ke) * L + geser[2]);
    }
    const kepala = Math.min(0.52 * tebal, L * 0.55);
    const r = 0.095 * tebal;
    const R = kepala * 0.48;
    const tepi = 0.035;
    b1.current!.scale.set(r, L - kepala, r);
    b2.current!.scale.set(r + tepi, L - kepala + tepi, r + tepi);
    b2.current!.position.y = -tepi;
    u1.current!.position.y = L - kepala;
    u1.current!.scale.set(R, kepala, R);
    u2.current!.position.y = L - kepala - tepi;
    u2.current!.scale.set(R + tepi * 1.7, kepala + tepi * 3, R + tepi * 1.7);
  });
  return (
    <>
      <group ref={g} visible={false}>
        <mesh ref={b2} geometry={BATANG} material={TEPI} />
        <mesh ref={u2} geometry={UJUNG} material={TEPI} />
        <mesh ref={b1} geometry={BATANG} material={cat(jenis)} />
        <mesh ref={u1} geometry={UJUNG} material={cat(jenis)} />
      </group>
      <group ref={label}>{!polos && <Tanda at={[0, 0, 0]} warna={GAYA[jenis].tinta} tampak={tampak}>{teks ?? GAYA[jenis].nama}</Tanda>}</group>
    </>
  );
};
