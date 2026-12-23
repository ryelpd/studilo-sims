import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as A from './anakModel';
import { gradasi, type Geo, type V3 } from './model';

/* ============================================================================
 * People. A pose says where the hips are, how the body leans and where hands
 * and feet should be; elbows and knees follow (two-bone IK). The same pose can
 * be baked into one still mesh (things on a shelf) or drawn anew in every frame
 * (the one that is playing).
 * ========================================================================== */

export type Raut = 'biasa' | 'kuat' | 'senang' | 'sedih' | 'marah';
export interface Pose {
  /** hips; standing = 1.09 above the ground */
  p?: V3;
  yaw?: number;
  /** lies on the back, head towards −z of the scene it is in */
  rebah?: boolean;
  condong?: number;
  putar?: number;
  miring?: number;
  /** ankles [left (+x), right (−x)]; the sole is 0.14 lower */
  kaki?: [V3, V3];
  /** pitch of the feet: + heel up */
  jinjit?: [number, number];
  tangan?: [V3, V3];
  /** where the elbows point */
  siku?: [V3, V3];
  toleh?: number;
  tunduk?: number;
  teleng?: number;
  raut?: Raut;
  /** eyes: 1 open … 0 closed */
  mata?: number;
  /** sits: a skirt becomes trouser legs of the same colour */
  duduk?: boolean;
}
export interface Gaya {
  baju: string;
  garis: string;
  celana: string;
  /** hem of the shorts */
  tepi?: string;
  sepatu?: string;
  /** trousers and sleeves to the ankles and wrists */
  panjang?: boolean;
  /** bare feet */
  nyeker?: boolean;
  rambut?: 'pendek' | 'kuncir' | 'sanggul' | 'panjang' | 'bob' | 'keriting' | 'tipis' | 'hijab';
  /** hair ties, headband or head scarf */
  ikat?: string;
  bando?: boolean;
  kulit?: string;
  /** darkest and lightest strand */
  uban?: [string, string];
  /** grown-ups: smaller head on the same body, drawn larger as a whole */
  dewasa?: boolean;
  kacamata?: string;
  peci?: boolean;
  topi?: string;
  kumis?: boolean;
  kerah?: boolean;
  dasi?: string;
  celemek?: string;
  /** hem of the skirt under the hips */
  rok?: number;
}
const [PAHA, BETIS, LENGAN, TANGAN] = [0.5, 0.48, 0.42, 0.38];

/* ------------------------------------------------- pieces */
const gelap = (h: string, k = 0.8) => `#${lin(h).multiplyScalar(k).getHexString()}`;
const lin = (h: string) => new THREE.Color(h);
type Bagian = 'celana' | 'badan' | 'kepala' | 'mata' | 'pejam' | 'alis' | 'biasa' | 'kuat' | 'senang' | 'kecewa' | 'rok' | 'paha' | 'betis' | 'kaki' | 'lengan' | 'bawah' | 'tangan0' | 'tangan1';
const BUAT: Record<Exclude<Bagian, 'rok'>, () => Geo> = {
  celana: A.celana,
  badan: () => [...A.baju(), ...A.leher()],
  kepala: A.kepala,
  mata: A.mata,
  pejam: A.pejam,
  alis: A.alis,
  biasa: A.MULUT.biasa,
  kuat: A.MULUT.kuat,
  senang: A.MULUT.senang,
  kecewa: A.MULUT.kecewa,
  paha: () => [...A.kakiCelana(), ...A.paha()],
  betis: () => [...A.betis(), ...A.kausKaki()],
  kaki: A.sepatu,
  lengan: () => [...A.lengan(), ...A.lenganKulit()],
  bawah: A.bawahLengan,
  tangan0: A.kepal(-1),
  tangan1: A.kepal(1),
};
const mentah = new Map<string, THREE.BufferGeometry>();
const KULIT = '#d79f73';
const RAMBUT = ['#231711', '#523a2b'];
/** Everything that is sewn, combed or worn on top of the basic pieces. */
function tambahan(b: Bagian, g: Gaya): Geo {
  const ikat = g.ikat ?? '#f2659a';
  if (b === 'rok') return A.rok(g.rok!, g.celana, gelap(g.tepi ?? g.celana, g.tepi ? 1 : 0.82));
  if (b === 'badan') return [...(g.rambut === 'hijab' ? A.bahuHijab(ikat, gelap(ikat, 0.86), g.dewasa ? 0.42 : 0.52) : []), ...(g.kerah && g.rambut !== 'hijab' ? A.kerah(gelap(g.baju, 0.95), g.garis === g.baju ? '#fdfdfb' : g.garis) : []), ...(g.dasi ? A.dasi(g.dasi, gelap(g.dasi)) : []), ...(g.celemek ? A.celemek(g.celemek) : [])];
  if (b !== 'kepala') return [];
  const r = g.rambut ?? 'pendek';
  return [
    ...(r === 'hijab' ? A.hijab(ikat, gelap(ikat, 0.86)) : r === 'keriting' ? [...A.cangkang(), ...A.keriting()] : [...A.cangkang(), ...(r === 'tipis' || g.topi ? [] : A.poni())]),
    ...(r === 'pendek' && !g.topi ? A.jambul() : []), ...(r === 'kuncir' ? A.kuncir(ikat) : []), ...(r === 'sanggul' ? A.sanggul(ikat) : []), ...(r === 'panjang' ? A.tirai(-0.78) : []), ...(r === 'bob' ? A.tirai(-0.4) : []),
    ...(g.bando ? A.bando(ikat) : []), ...(g.peci ? A.peci() : []), ...(g.topi ? A.topi(g.topi) : []), ...(g.kacamata ? A.kacamata(g.kacamata) : []), ...(g.kumis ? A.kumis(g.uban?.[0] ?? '#2f2019') : []),
  ];
}
/** Colours of skin and hair, with all their shades. */
function warnaTubuh(g: Gaya): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  if (g.kulit) {
    const k = lin(g.kulit);
    const d = lin(KULIT);
    const ubah = (h: string) => { const c = lin(h); return `#${new THREE.Color((c.r * k.r) / d.r, (c.g * k.g) / d.g, (c.b * k.b) / d.b).getHexString()}`; };
    for (let i = 0; i <= 12; i++) for (const h of [gradasi('#e58a6c', KULIT, i / 12), gradasi(KULIT, '#c98d62', i / 12)]) out.push([h, ubah(h)]);
  }
  if (g.uban) {
    for (let i = 0; i <= 12; i++) out.push([gradasi(RAMBUT[0], RAMBUT[1], i / 12), gradasi(g.uban[0], g.uban[1], i / 12)]);
    out.push(['#2f2019', g.uban[0]], ['#3b2a20', g.uban[1]], ['#38261c', g.uban[0]]);
  }
  return out;
}
/** A piece in the colours of an outfit; made once. */
function potong(b: Bagian, g: Gaya): THREE.BufferGeometry {
  const k = `${b}|${JSON.stringify(g)}`;
  let out = mentah.get(k);
  if (out) return out;
  if (b === 'rok' && g.rok === undefined) return new THREE.BufferGeometry();
  let dasar = mentah.get(b);
  if (!dasar && b !== 'rok') mentah.set(b, (dasar = mergeVertices(mergeGeometries(BUAT[b]())!, 1e-4)));
  const sepatu = g.sepatu ?? '#3f8fd8';
  const tukar: Array<[string, string]> = [['#dc443a', g.baju], ['#c23a31', g.baju], ['#fbf3e2', g.garis], ['#2f4f86', g.celana], ['#f1d678', g.tepi ?? g.celana]];
  if (b === 'kaki') tukar.push(...(g.nyeker ? ['#fbfaf6', '#2b6aa8', '#eef3f7', '#3f8fd8', '#ffffff'].map((c): [string, string] => [c, KULIT]) : [['#3f8fd8', sepatu], ['#2b6aa8', `#${lin(sepatu).multiplyScalar(0.6).getHexString()}`]] as Array<[string, string]>));
  if (b === 'betis' && g.nyeker) tukar.push(['#fbfaf6', g.panjang ? g.celana : KULIT], ['#dc443a', g.panjang ? g.celana : KULIT]);
  if (g.rok !== undefined && g.rok < -0.6 && (b === 'paha' || b === 'betis')) tukar.unshift([KULIT, g.celana]);
  if (g.panjang && (b === 'paha' || b === 'betis')) tukar.unshift([KULIT, g.celana]);
  if (g.panjang && (b === 'lengan' || b === 'bawah')) tukar.unshift([KULIT, g.baju]);
  if (b === 'betis' && !g.nyeker) tukar.unshift(['#dc443a', g.panjang ? g.celana : '#fbfaf6'], ...(g.panjang ? [['#fbfaf6', g.celana] as [string, string]] : []));
  const lebih = tambahan(b, g);
  if (!dasar) out = mergeVertices(mergeGeometries(lebih)!, 1e-4);
  else if (lebih.length) out = mergeGeometries([dasar.clone(), mergeVertices(mergeGeometries(lebih)!, 1e-4)])!;
  else out = dasar.clone();
  if (b === 'badan') tukar.length = 0, tukar.push(['#dc443a', g.baju], ['#c23a31', gelap(g.baju, 0.86)], ['#fbf3e2', g.garis]);
  if (b === 'rok') tukar.length = 0;
  // skin last: a sleeve that was skin has its cloth already
  tukar.push(...warnaTubuh(g));
  const c = out.attributes.color;
  const peta = tukar.map(([a, z]) => [lin(a), lin(z)] as const);
  for (let i = 0; i < c.count; i++) {
    const m = peta.find(([a]) => Math.abs(a.r - c.getX(i)) + Math.abs(a.g - c.getY(i)) + Math.abs(a.b - c.getZ(i)) < 2e-3);
    if (m) c.setXYZ(i, m[1].r, m[1].g, m[1].b);
  }
  // long sleeves and trouser legs are wider than the skin they cover
  if (g.panjang && (b === 'betis' || b === 'bawah' || b === 'paha' || b === 'lengan')) {
    const [p, n] = [out.attributes.position, out.attributes.normal];
    const t = b === 'betis' ? 0.05 : b === 'paha' ? 0.036 : b === 'bawah' ? 0.034 : 0.03;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * t, p.getY(i), p.getZ(i) + n.getZ(i) * t);
  }
  mentah.set(k, out);
  return out;
}

/* ------------------------------------------------- skeleton */
const [S1, S2, S3, BX, BY, BZ, P] = Array.from({ length: 7 }, () => new THREE.Vector3());
const [Q, Q2] = [new THREE.Quaternion(), new THREE.Quaternion()];
const E = new THREE.Euler();
const SATU = new THREE.Vector3(1, 1, 1);
/** Middle joint of a limb a → b that bends towards `kutub`; b is pulled in when it is out of reach. */
function sendi(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number, kutub: THREE.Vector3, out: THREE.Vector3) {
  const d = S1.copy(b).sub(a);
  let l = d.length() || 1e-4;
  d.divideScalar(l);
  const maks = (l1 + l2) * 0.998;
  if (l > maks) b.copy(a).addScaledVector(d, (l = maks));
  l = Math.max(l, Math.abs(l1 - l2) + 0.05);
  const x = (l * l + l1 * l1 - l2 * l2) / (2 * l);
  kutub.addScaledVector(d, -kutub.dot(d)).normalize();
  out.copy(a).addScaledVector(d, x).addScaledVector(kutub, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
}
function arah(m: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, depan: V3, di = a) {
  BY.copy(a).sub(b).normalize();
  BZ.set(...depan);
  BZ.addScaledVector(BY, -BZ.dot(BY)).normalize();
  BX.crossVectors(BY, BZ);
  return m.makeBasis(BX, BY, BZ).setPosition(di);
}
const NAMA = ['celana', 'badan', 'kepala', 'mata0', 'mata1', 'pejam0', 'pejam1', 'alis0', 'alis1', 'biasa', 'kuat', 'senang', 'kecewa', 'rok', 'paha0', 'paha1', 'betis0', 'betis1', 'kaki0', 'kaki1', 'lengan0', 'lengan1', 'bawah0', 'bawah1', 'tangan0', 'tangan1'] as const;
type Nama = (typeof NAMA)[number];
const bagianDari = (n: Nama): Bagian => (n.startsWith('tangan') ? n : n.replace(/\d$/, '')) as Bagian;
export interface Rangka {
  m: Record<Nama, THREE.Matrix4>;
  tampak: Partial<Record<Nama, boolean>>;
  /** hands and head in the scene of the pose */
  tangan: [THREE.Vector3, THREE.Vector3];
  kepala: THREE.Matrix4;
  /** size of the head, and whether there is a skirt */
  ks: number;
  rok: boolean;
}
export const rangkaBaru = (g?: Gaya): Rangka => ({ ks: g?.dewasa ? 0.84 : 1, rok: g?.rok !== undefined, m: Object.fromEntries(NAMA.map((n) => [n, new THREE.Matrix4()])) as Rangka['m'], tampak: {}, tangan: [new THREE.Vector3(), new THREE.Vector3()], kepala: new THREE.Matrix4() });
const [bahu, siku, lutut, mata, pangkal] = Array.from({ length: 5 }, () => [new THREE.Vector3(), new THREE.Vector3()]);
const [M1, AKAR] = [new THREE.Matrix4(), new THREE.Matrix4()];

export function susun(o: Pose, r: Rangka): Rangka {
  const [px, py, pz] = o.p ?? [0, 1.09, 0];
  P.set(0, py, 0);
  Q.setFromEuler(E.set(o.condong ?? 0, o.putar ?? 0, o.miring ?? 0, 'YXZ'));
  Q2.setFromEuler(E.set((o.condong ?? 0) * 0.35, (o.putar ?? 0) * 0.4, (o.miring ?? 0) * 0.4, 'YXZ'));
  r.m.celana.compose(P, Q2, SATU);
  const tubuh = r.m.badan.compose(P, Q, SATU);
  const kep = r.kepala.copy(tubuh).multiply(M1.makeRotationFromEuler(E.set((o.tunduk ?? 0) - (o.condong ?? 0) * 0.6, o.toleh ?? 0, o.teleng ?? 0, 'YXZ')).setPosition(0, 0.98, 0)).multiply(M1.makeTranslation(0, 0.355 * r.ks, 0.03)).scale(S1.setScalar(r.ks));
  r.m.kepala.copy(kep);
  const buka = o.mata ?? 1;
  const raut = o.raut ?? 'biasa';
  for (const i of [0, 1] as const) {
    const s = i ? -1 : 1;
    r.m[`mata${i}`].copy(kep).multiply(M1.compose(S1.set(...A.muka(s * 0.14, 0.018, -0.006)), Q.setFromEuler(E.set(-0.03, s * 0.4, 0, 'XYZ')), S2.set(s, Math.max(0.12, buka * (raut === 'senang' ? 0.86 : 1)), 1)));
    r.m[`pejam${i}`].copy(kep).multiply(M1.compose(S1.set(...A.muka(s * 0.14, 0.008, 0.002)), Q, S2.set(s * 1.15, 1.15, 1)));
    r.tampak[`mata${i}`] = buka > 0.12;
    r.tampak[`pejam${i}`] = buka <= 0.12;
    r.m[`alis${i}`].copy(kep).multiply(M1.compose(S1.set(...A.muka(s * 0.145, raut === 'marah' ? 0.108 : 0.13, raut === 'sedih' || raut === 'marah' ? 0.004 : -0.006)), Q.setFromEuler(E.set(-0.3, s * 0.42, s * (raut === 'sedih' ? -0.42 : raut === 'marah' ? 0.4 : -0.06), 'XYZ')), S2.set(s, 1, 1)));
    // arms
    bahu[i].set(s * 0.298, 0.69, 0).applyMatrix4(tubuh);
    const t = o.tangan?.[i];
    r.tangan[i].set(...(t ?? ([s * 0.42, py - 0.06, 0.08] as V3)));
    sendi(bahu[i], r.tangan[i], LENGAN, TANGAN, S3.set(...(o.siku?.[i] ?? ([s * 0.55, -0.4, -0.9] as V3))), siku[i]);
    arah(r.m[`lengan${i}`], bahu[i], siku[i], [0, 0, 1]);
    arah(r.m[`bawah${i}`], siku[i], r.tangan[i], [0, 0.55, 0.85]);
    arah(r.m[`tangan${i}`], siku[i], r.tangan[i], [0, 0.55, 0.85], r.tangan[i]);
    // legs
    pangkal[i].set(s * 0.135, py, 0);
    mata[i].set(...(o.kaki?.[i] ?? ([s * 0.15, 0.14, 0] as V3)));
    sendi(pangkal[i], mata[i], PAHA, BETIS, S3.set(s * 0.12, 0, 1), lutut[i]);
    arah(r.m[`paha${i}`], pangkal[i], lutut[i], lutut[i].z - pangkal[i].z > 0.4 ? [0, 1, 0.1] : [0, 0, 1]);
    arah(r.m[`betis${i}`], lutut[i], mata[i], [0, 0.05, 1]);
    r.m[`kaki${i}`].makeRotationFromEuler(E.set(o.jinjit?.[i] ?? 0, s * 0.09, 0, 'XYZ')).setPosition(mata[i]);
  }
  const mulut = raut === 'sedih' ? 'kecewa' : raut === 'marah' ? 'kuat' : raut;
  for (const k of ['biasa', 'kuat', 'senang', 'kecewa'] as const) {
    r.m[k].copy(kep);
    r.tampak[k] = k === mulut;
  }
  // the skirt follows the stride
  r.tampak.rok = r.rok && !o.duduk && !o.rebah;
  r.m.rok.copy(r.m.celana).multiply(M1.makeScale(1, 1, 1 + 0.7 * Math.min(0.6, Math.abs(mata[0].z - mata[1].z))));
  AKAR.makeRotationY(o.yaw ?? 0).setPosition(px, 0, pz);
  if (o.rebah) AKAR.makeRotationX(-Math.PI / 2).setPosition(px, py, pz).multiply(M1.makeTranslation(0, -1.09, 0));
  for (const n of NAMA) r.m[n].premultiply(AKAR);
  r.kepala.premultiply(AKAR);
  r.tangan.forEach((t) => t.applyMatrix4(AKAR));
  return r;
}

export const ORANG_M = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.7, sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd0b8'), envMapIntensity: 0.75 });
/** All pieces of a person in one pose, for a still mesh. */
export function patung(o: Pose, g: Gaya): { geo: Geo; r: Rangka } {
  const r = susun(o, rangkaBaru(g));
  const tanpa = o.rebah ? /^(paha|betis|kaki|bawah|tangan)/ : null; // under the blanket
  return { r, geo: NAMA.filter((n) => r.tampak[n] !== false && !tanpa?.test(n)).map((n) => (r.m[n].determinant() < 0 ? balik(potong(bagianDari(n), g).clone()) : potong(bagianDari(n), g).clone()).applyMatrix4(r.m[n])) };
}
/** Mirrored pieces need their triangles the other way round. */
function balik(g: THREE.BufferGeometry) {
  const i = g.index!;
  for (let k = 0; k < i.count; k += 3) {
    const a = i.getX(k);
    i.setX(k, i.getX(k + 1));
    i.setX(k + 1, a);
  }
  return g;
}
/** A living person: `pose` is asked again in every frame. */
export const Orang: React.FC<{ gaya: Gaya; pose: () => Pose; r: Rangka }> = ({ gaya, pose, r }) => {
  const g = useRef<THREE.Group>(null);
  const geo = useMemo(() => NAMA.map((n) => potong(bagianDari(n), gaya)), [gaya]);
  [r.ks, r.rok] = [gaya.dewasa ? 0.84 : 1, gaya.rok !== undefined];
  useFrame(() => {
    const o = pose();
    susun(o, r);
    g.current!.children.forEach((c, i) => {
      const n = NAMA[i];
      c.matrix.copy(r.m[n]);
      c.matrixWorldNeedsUpdate = true;
      c.visible = r.tampak[n] !== false && !(o.rebah && /^(paha|betis|kaki|bawah|tangan)/.test(n));
    });
  }, -1);
  return <group ref={g}>{NAMA.map((n, i) => <mesh key={n} geometry={geo[i]} material={ORANG_M} matrixAutoUpdate={false} castShadow={!/^(mata|pejam|alis|biasa|kuat|senang|kecewa)/.test(n)} receiveShadow />)}</group>;
};
/** Walking on the spot: hips, feet and swinging hands. */
export function jalan(t: number, w = 5.4): Pose {
  const a = t * w;
  const kaki = [0, 1].map((i): V3 => {
    const f = a + i * Math.PI;
    return [(i ? -1 : 1) * 0.13, 0.14 + Math.max(0, Math.cos(f)) * 0.17, Math.sin(f) * 0.31];
  }) as [V3, V3];
  return {
    p: [0, 1.045 + 0.022 * Math.cos(a * 2), 0],
    condong: 0.05,
    putar: 0.09 * Math.sin(a),
    kaki,
    jinjit: [0, 1].map((i) => { const f = a + i * Math.PI; return Math.max(0, -Math.sin(f)) * 0.5 - Math.max(0, Math.sin(f)) * 0.16; }) as [number, number],
    tangan: [0, 1].map((i): V3 => [(i ? -1 : 1) * 0.42, 1.12 + 0.06 * Math.abs(Math.sin(a)), 0.1 - Math.sin(a + i * Math.PI) * 0.3]) as [V3, V3],
  };
}
