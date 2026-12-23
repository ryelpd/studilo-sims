import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { DI_SERAMBI, UMUR, jalanJantung, katupAV, katupSL, tekanBilik, tekanSerambi, type BagianId, type RuangId } from '../../math/darah';
import * as J from './jantung';
import { BIRU, Butir, Lentuk, MERAH, SEL, acak, selDarah } from './alatlab';
import { G, LUNAK, pipa, part, type V3 } from './model';
import { Sentuh } from './adegan';
import { ketukan } from './kertas';

/* The beating heart: rooms, vessels, four valves that open and shut, and the blood that they push. */

/** The beats that have passed; the whole part counts, the rest is the moment of this beat. */
export type Detak = React.RefObject<number>;
const saat = (n: number) => n - Math.floor(n);
let ototJadi: THREE.BufferGeometry | null = null;
const otot = () => (ototJadi ??= J.otot());
const pipaJadi = new Map<string, THREE.BufferGeometry>();
const vena = (k: 'aorta' | 'arteriParu' | 'venaKava' | 'venaParu') => { let g = pipaJadi.get(k); if (!g) pipaJadi.set(k, (g = J.pipaJantung(k)())); return g; };
const ISI: Array<[Bagian2, () => THREE.BufferGeometry]> = [
  ['otot', otot],
  ...(['aorta', 'arteriParu', 'venaKava', 'venaParu'] as const).map((k): [Bagian2, () => THREE.BufferGeometry] => [k, () => vena(k)]),
];
type Bagian2 = Exclude<BagianId, RuangId> | 'otot';
/** Lights single rooms of the one muscle: `kuat` = glow and `redup` = dimming per room, fifth place of `redup` = the flesh. */
interface Sorotan { glow: { value: THREE.Vector4 }; gelap: { value: THREE.Vector4 }; daging: { value: number } }
function bahanOtot(u: Sorotan) {
  const m = LUNAK.clone();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGlow: u.glow, uGelap: u.gelap, uDaging: u.daging });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRuang;\nvarying vec4 vRuang;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRuang = aRuang;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vRuang;\nuniform vec4 uGlow;\nuniform vec4 uGelap;\nuniform float uDaging;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat milik = clamp(vRuang.x + vRuang.y + vRuang.z + vRuang.w, 0.0, 1.0);\ndiffuseColor.rgb *= 1.0 - mix(uDaging, dot(vRuang, uGelap) / max(milik, 0.001), milik);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.45, 0.12) * dot(vRuang, uGlow);');
  };
  return m;
}
const URUT = J.NAMA;
const [TERANG, REDUP, HITAM, PIJAR, W] = [new THREE.Color('#ffffff'), new THREE.Color('#bdb7b4'), new THREE.Color('#000000'), new THREE.Color('#ff9a3c'), new THREE.Color()];

/* ------------------------------------------------- valves */
const [NS, NK] = [9, 10];
const [A, B, C, D] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const Y = new THREE.Vector3(0, 1, 0);
const pindahkan = (v: THREE.Vector3, a: number, b: number) => { const [x, y, z] = [v.x, v.y, v.z]; v.addScaledVector(J.desak(x, y, z, true, D), a); return v.addScaledVector(J.desak(x, y, z, false, D), b); };
export interface Lipatan { /** hinge */ a: THREE.Vector3; /** towards the middle */ e: [number, number]; /** with the flow */ d: [number, number]; dasar: number; lengkung: number; panjang: number; lebar: (s: number) => number; tebal: number; z: number }
export function geoDaun() {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NS + 1) * NK * 3), 3));
  const idx: number[] = [];
  for (let i = 0; i < NS; i++) for (let j = 0; j < NK; j++) { const [o, p] = [i * NK + j, i * NK + ((j + 1) % NK)]; idx.push(o, p, o + NK, p, p + NK, o + NK); }
  b.setIndex(idx);
  return b;
}
/** Bends a flap; `out` becomes the middle of its free edge. */
export function lipatDaun(g: THREE.BufferGeometry, { a, e: [ex, ey], d: [dx, dy], dasar, lengkung, panjang, lebar, tebal, z }: Lipatan, out: THREE.Vector3) {
  const p = g.attributes.position as THREE.BufferAttribute;
  out.copy(a);
  for (let i = 0; i <= NS; i++) {
    const s = i / NS;
    const q = dasar + lengkung * (s - 0.5);
    const [tx, ty] = [ex * Math.cos(q) + dx * Math.sin(q), ey * Math.cos(q) + dy * Math.sin(q)];
    if (i) out.set(out.x + (tx * panjang) / NS, out.y + (ty * panjang) / NS, out.z);
    for (let j = 0; j < NK; j++) { const w = (j / NK) * Math.PI * 2; const [c, t] = [Math.cos(w) * lebar(s), Math.sin(w) * tebal * (1 - 0.4 * s)]; p.setXYZ(i * NK + j, out.x - ty * t, out.y + tx * t, z + c); }
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
}
/** One leaflet: a thin flap on a hinge, calculated anew in every frame. */
const Daun: React.FC<{ k: J.Cincin; sisi: 1 | -1; detak: Detak; m: THREE.Material }> = ({ k, sisi, detak, m }) => {
  const g = useMemo(geoDaun, []);
  useEffect(() => () => g.dispose(), [g]);
  const tali = useRef<THREE.Group>(null);
  useFrame(() => {
    const u = saat(detak.current);
    const buka = k.bulan ? katupSL(u) : katupAV(u);
    const [a, b] = [tekanSerambi(u), tekanBilik(u)];
    const [dx, dy] = k.d;
    // from the hinge towards the middle of the ring
    const [ex, ey] = [dy * sisi, -dx * sisi];
    A.set(k.p[0] - ex * k.r, k.p[1] - ey * k.r, k.p[2]);
    pindahkan(A, a, b);
    const [tutup, lepas] = k.bulan ? [0.42, 1.42] : [0.2, 1.32];
    lipatDaun(g, { a: A, e: [ex, ey], d: k.d, dasar: tutup + (lepas - tutup) * buka, lengkung: k.bulan ? 0.9 * (1 - buka) - 0.1 : -0.75 * (1 - buka) + 0.3 * buka, panjang: k.l, lebar: (s) => k.r * (0.62 - 0.3 * s * s), tebal: 0.042, z: -0.25 }, B);
    // threads hold the edge of the flap
    if (tali.current && k.tali) tali.current.children.forEach((o, i) => {
      const t = k.tali![sisi > 0 ? 1 : 0];
      C.set(...t);
      pindahkan(C, a, b);
      const z = -0.25 + (i - 1) * 0.1;
      o.position.set(B.x, B.y, z);
      C.sub(o.position);
      o.scale.set(1, C.length(), 1);
      o.quaternion.setFromUnitVectors(Y, C.normalize());
    });
  });
  return (
    <>
      <mesh geometry={g} material={m} castShadow receiveShadow frustumCulled={false} raycast={() => null} />
      {k.tali && <group ref={tali}>{[0, 1, 2].map((i) => <mesh key={i} geometry={G('jt-tali', J.geoTali)} material={LUNAK} raycast={() => null} />)}</group>}
    </>
  );
};

/* ------------------------------------------------- blood */
const [WM, WB, P] = [new THREE.Color(MERAH), new THREE.Color(BIRU), new THREE.Vector3()];
const BANYAK = 114;
/** Red blood cells on their way through one side; `hidup` dims those that are not asked for. */
const Darah: React.FC<{ sisi: 'kanan' | 'kiri'; detak: Detak; n?: number; besar?: number; samar?: () => boolean }> = ({ sisi, detak, n = BANYAK, besar = 0.092, samar }) => {
  const redup = useRef(0);
  useFrame((_, dt) => { redup.current += ((samar?.() ? 1 : 0) - redup.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 7)); });
  return (
    <Butir n={n} g={selDarah()} m={SEL} warna di={(i, o, c) => {
      const w = (((detak.current - 0.5 + (i % UMUR) + (acak(i) - 0.5) * 0.12) % UMUR) + UMUR) % UMUR;
      const s = Math.max(0, Math.min(1, jalanJantung(w) + (acak(i + 40) - 0.5) * 0.09 * Math.min(1, w * 4)));
      J.diRute(J.RUTE[sisi][Math.floor(i / UMUR) % 2], s, P);
      const a = acak(i + 7) * 6.283;
      const r = J.lebarDi(s) * Math.sqrt(acak(i + 21));
      P.x += Math.cos(a) * r;
      P.y += Math.sin(a) * r * (s > 0.8 ? 0.5 : 1);
      P.z += 0.02 + (acak(i + 3) - 0.35) * 0.18;
      const u = saat(detak.current);
      if (s > DI_SERAMBI - 0.12 && s < 0.78) pindahkan(P, tekanSerambi(u), tekanBilik(u));
      o.position.copy(P);
      o.rotation.set(0.7 * Math.sin(i * 2.1 + s * 16), 0.9 * Math.sin(i * 1.3 + s * 19), 0);
      o.scale.setScalar(besar * Math.min(1, s * 16, (1 - s) * 16) * (1 - 0.45 * redup.current));
      c.copy(sisi === 'kanan' ? WB : WM).lerp(REDUP, 0.55 * redup.current);
    }} />
  );
};
/** Arrows that show where the blood goes. */
const panah = (sisi: 'kanan' | 'kiri', r: 0 | 1, a: number, b: number) => () => {
  const t = Array.from({ length: 9 }, (_, i) => { const p = J.diRute(J.RUTE[sisi][r], a + ((b - a) * i) / 8, new THREE.Vector3()); return [p.x, p.y, Math.max(p.z, -0.02) + 0.3] as V3; });
  const [p, q] = [new THREE.Vector3(...t[7]), new THREE.Vector3(...t[8])];
  const d = q.clone().sub(p).normalize();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d));
  const w = '#ffffff';
  return [...pipa(t.slice(0, 8), () => 0.066, () => w, 30, 12), part(new THREE.ConeGeometry(0.19, 0.34, 26), w, { p: q.clone().addScaledVector(d, 0.02).toArray() as V3, r: [e.x, e.y, e.z] })];
};
const Panahnya: React.FC<{ b: BagianId }> = ({ b }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const m = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#ffd23f', emissive: '#ffb300', emissiveIntensity: 0.35, roughness: 0.35, clearcoat: 0.6 }), []);
  useFrame((_, dt) => { t.current += Math.min(dt, 0.05); m.emissiveIntensity = 0.32 + 0.22 * Math.sin(t.current * 5); g.current!.scale.setScalar(1); g.current!.position.z = 0.05 * Math.sin(t.current * 5); });
  return <group ref={g}>{J.PANAH[b].map((q) => { const n = `jt-panah-${q.join('-')}`; return <mesh key={n} geometry={G(n, panah(...q))} material={m} castShadow raycast={() => null} />; })}</group>;
};

export const Jantung: React.FC<{ detak: Detak; sorot?: BagianId | null; onBagian?: (b: BagianId) => void; /** cells per side; 0 = no blood */ sel?: number; besarSel?: number; warna?: () => THREE.Color; bayang?: boolean }> = ({ detak, sorot, onBagian, sel, besarSel, warna, bayang = true }) => {
  const cahaya = useMemo<Sorotan>(() => ({ glow: { value: new THREE.Vector4(0, 0, 0, 0) }, gelap: { value: new THREE.Vector4(0, 0, 0, 0) }, daging: { value: 0 } }), []);
  const m = useMemo(() => { const o = {} as Record<Bagian2, THREE.MeshPhysicalMaterial>; for (const k of [...ISI.map(([k]) => k), 'katup' as const]) o[k] = LUNAK.clone(); o.otot = bahanOtot(cahaya); o.katup.vertexColors = false; o.katup.side = THREE.DoubleSide; o.katup.roughness = 0.5; return o; }, [cahaya]);
  const t = useRef(0);
  const kini = useRef<number[]>([0, 0]);
  const sisi = sorot ? (/Kiri|aorta|venaParu/.test(sorot) ? 'kiri' : sorot === 'katup' ? null : 'kanan') : null;
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    t.current += dt;
    const u = saat(detak.current);
    kini.current[0] = tekanSerambi(u);
    kini.current[1] = tekanBilik(u);
    const l = 1 - Math.exp(-dt * 7);
    URUT.forEach((k, i) => {
      const [g, h] = [cahaya.glow.value, cahaya.gelap.value];
      g.setComponent(i, g.getComponent(i) + ((k === sorot ? 0.2 + 0.1 * Math.sin(t.current * 4.4) : 0) - g.getComponent(i)) * l);
      h.setComponent(i, h.getComponent(i) + ((sorot && k !== sorot ? 0.3 : 0) - h.getComponent(i)) * l);
    });
    cahaya.daging.value += ((sorot ? 0.26 : 0) - cahaya.daging.value) * l;
    for (const k of Object.keys(m) as Bagian2[]) {
      const kuat = k === sorot ? 0.22 + 0.14 * Math.sin(t.current * 4.4) : 0;
      const dasar = k === 'katup' ? W.set(sorot && k !== sorot ? '#cfc6bb' : '#fff6e6') : sorot && k !== sorot && k !== 'otot' ? REDUP : warna ? warna() : TERANG;
      m[k].color.lerp(dasar, l);
      m[k].emissive.lerp(k === 'katup' && !kuat ? W.set('#3a3028') : W.copy(HITAM).lerp(PIJAR, Math.max(0, kuat)), l);
    }
  }, -1);
  return (
    <group>
      {ISI.map(([k, g]) => <Lentuk key={k} g={g()} m={m[k]} kuat={() => kini.current} bayang={bayang} />)}
      {Object.entries(J.KATUP).flatMap(([n, k]) => ([1, -1] as const).map((s) => <Daun key={n + s} k={k} sisi={s} detak={detak} m={m.katup} />))}
      {sel !== 0 && (['kanan', 'kiri'] as const).map((s) => <Darah key={s} sisi={s} detak={detak} n={sel} besar={besarSel} samar={() => !!sisi && sisi !== s} />)}
      {sorot && <Panahnya key={sorot} b={sorot} />}
      {onBagian && J.RABA.map(([b, x, y, w, h], i) => <Sentuh key={i} w={w} h={h} d={0.2} position={[x, y, b === 'katup' ? 0.75 : 0.6]} {...ketukan(() => onBagian(b))} />)}
    </group>
  );
};
