import React, { useMemo } from 'react';
import * as THREE from 'three';
import type { GangguanId } from '../../math/napas';
import * as A from './anatomi';
import { LUNAK, type Geo } from './model';
import { Hidup, type AmbilGerak } from './patung';

/* The closed body of a patient. Where the lens stands, skin and clothes are left out, so that the organs are seen. */

interface Rupa { kulit: string; baju: string; rambut: 'pendek' | 'panjang' | 'hijab'; warna?: string; uban?: boolean; kacamata?: boolean; kumis?: boolean }
export const RUPA: Record<GangguanId, Rupa> = {
  flu: { kulit: '#dca27a', baju: '#4a90d9', rambut: 'pendek' },
  asma: { kulit: '#e6b189', baju: '#f2b134', rambut: 'panjang' },
  bronkitis: { kulit: '#c98f66', baju: '#4f9a6b', rambut: 'pendek', kumis: true },
  pneumonia: { kulit: '#e0b08c', baju: '#9a7fc4', rambut: 'hijab', warna: '#d9c8ec', kacamata: true },
  tbc: { kulit: '#d39a70', baju: '#c9578a', rambut: 'hijab', warna: '#5aa9a5' },
  emfisema: { kulit: '#c98f66', baju: '#8a6a4a', rambut: 'pendek', uban: true, kumis: true },
};
export type Lensa = { value: THREE.Vector4 };
/** Leaves out what the eye would see through the round glass at (x, y, z) with radius w. */
function tembus(m: THREE.MeshPhysicalMaterial, l: Lensa) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uLensa = l;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunia;').replace('#include <project_vertex>', '#include <project_vertex>\nvDunia = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunia;\nuniform vec4 uLensa;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nvec3 arah = vDunia - cameraPosition;\nvec3 kaca = cameraPosition + arah * ((uLensa.z - cameraPosition.z) / arah.z);\nif (distance(kaca.xy, uLensa.xy) < uLensa.w) discard;');
  };
  return m;
}
export const Pasien: React.FC<{ id: GangguanId; gerak: AmbilGerak; lensa: Lensa }> = ({ id, gerak, lensa }) => {
  const r = RUPA[id];
  const m = useMemo(() => ({ kulit: tembus(LUNAK.clone(), lensa), baju: tembus(LUNAK.clone(), lensa), kain: tembus(LUNAK.clone(), lensa), rambut: tembus(LUNAK.clone(), lensa) }), [lensa]);
  m.kulit.color.set(r.kulit);
  m.baju.color.set(r.baju);
  m.kain.color.set(r.warna ?? '#ffffff');
  // no shadow: the organs behind the glass stay bright
  const H = (n: string, b: () => Geo, k: keyof typeof m) => <Hidup key={n} n={n} b={b} m={m[k]} gerak={gerak} bayang={false} />;
  return (
    <>
      {H('ps-kulit', A.tutupKulit, 'kulit')}
      {H('ps-baju', A.tutupBaju, 'baju')}
      {r.rambut === 'hijab' ? H('ps-hijab', A.hijab, 'kain') : r.rambut === 'panjang' ? H('ps-panjang', A.rambutPanjang, 'rambut') : r.uban ? H('ps-uban', A.rambutRelief('#8d8984', '#d3cfc8'), 'rambut') : H('ps-pendek', A.rambutRelief(), 'rambut')}
      <group position={[0, 0, 0.07]}>
        {H('an-wajah', A.wajah, 'rambut')}
        {r.kacamata && H('ps-kacamata', A.kacamataSamping, 'rambut')}
        {r.kumis && H(r.uban ? 'ps-kumis-uban' : 'ps-kumis', A.kumisSamping(r.uban ? '#b5b0a8' : '#2f221b'), 'rambut')}
      </group>
    </>
  );
};
