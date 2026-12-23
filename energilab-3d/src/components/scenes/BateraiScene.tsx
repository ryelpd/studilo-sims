import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { arus } from '../../math/energi';
import { listrik, setListrik } from '../../store/labStore';
import { useUi } from '../../store/uiStore';
import { Diam, Lampu, Putar } from '../three/alat';
import { Saklar } from '../three/bahan';
import { Teks } from '../three/dasar';
import { Kertas, Tanda, ketukan } from '../three/kertas';
import { LOGAM, bola, cincin, kotak, lekuk, part, pipa, putar, silinder, type V3 } from '../three/model';
import { Pancar, useMenuju, type Daya } from '../three/partikel';
import { Ruang } from '../three/Ruang';

/* ============================================================================
 * Modul 3, battery circuit. The wires and the moving charges share ONE list of
 * points (`rute`), so a bead can never leave its wire. Inside the battery box,
 * the lamp base and the switch the route simply runs on through the solid part.
 * ========================================================================== */

const [AX, AZ, BZ] = [5, -2.5, 2.3];
const LZ = -0.1; // middle of the lamp or motor
const H = 0.13; // a wire that lies on the paper
const [MERAH, HITAM, HIJAU] = ['#d9403a', '#3a3f46', '#3f9a5c'];
const R90 = Math.PI / 2;

/** Half the length of the box that holds n batteries. */
const setengah = (n: number) => n * 0.95 + 0.32;
/** The loop in the direction of the current: + → lamp → switch → green clip → −. */
const rute = (n: number) => {
  const h = setengah(n);
  return {
    merah: [[h, 0.22, AZ], [h + 0.45, H, AZ], [AX - 1, H, AZ], [AX - 0.27, H, AZ + 0.3], [AX, H, AZ + 1], [AX, 0.2, LZ - 0.75]] as V3[],
    hitam1: [[AX, 0.2, LZ + 0.75], [AX, H, BZ - 1], [AX - 0.27, H, BZ - 0.3], [AX - 1, H, BZ], [1.45, H, BZ], [0.95, 0.24, BZ]] as V3[],
    hitam2: [[-0.95, 0.24, BZ], [-1.45, H, BZ], [-AX + 1, H, BZ], [-AX + 0.27, H, BZ - 0.3], [-AX, H, BZ - 1], [-AX, 0.3, 0.7]] as V3[],
    klip: [[-AX, 0.34, 0.7], [-AX, 0.66, 0.3], [-AX, 0.66, -0.35], [-AX, 0.34, -0.75]] as V3[],
    hitam3: [[-AX, 0.3, -0.75], [-AX, H, AZ + 1], [-AX + 0.27, H, AZ + 0.3], [-AX + 1, H, AZ], [-h - 0.45, H, AZ], [-h, 0.22, AZ]] as V3[],
  };
};
const kabel = (pts: V3[], w: string) => lekuk(pts, 0.08, w, 60);
/** Sleeve where a wire enters a part. */
const selongsong = (p: V3, sumbu: 'x' | 'z', w: string) => part(silinder(0.14, 0.14, 0.3, 20), w, { p, r: sumbu === 'x' ? [0, 0, R90] : [R90, 0, 0] });

/* ------------------------------------------------- moving charges */
const MUTIARA = new THREE.SphereGeometry(1, 20, 14);
const BIRU = new THREE.MeshPhysicalMaterial({ color: '#3b82f6', emissive: '#2f7bff', emissiveIntensity: 0.85, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 });
const JARAK = 0.78;
const O = new THREE.Object3D();
/** Evenly spaced beads threaded on the wires. They all start together, as real charges do. */
const Arus: React.FC<{ baterai: number; kuat: number }> = ({ baterai, kuat }) => {
  const tampil = useUi((s) => s.partikel);
  const invalidate = useThree((s) => s.invalidate);
  const m = useRef<THREE.InstancedMesh>(null);
  const maju = useRef(0);
  const k = useMenuju(kuat > 0 ? 1 : 0, 7);
  const laju = useMenuju(kuat, 5);
  const { titik, n } = useMemo(() => {
    const r = rute(baterai);
    const p = [r.merah, r.hitam1, r.hitam2, r.klip, r.hitam3].flatMap((s) => new THREE.CatmullRomCurve3(s.map((q) => new THREE.Vector3(...q))).getSpacedPoints(80));
    // back to the start under the batteries, low enough to stay inside the floor of the box
    const h = setengah(baterai);
    p.push(new THREE.Vector3(-h + 0.22, 0.17, AZ), new THREE.Vector3(h - 0.22, 0.17, AZ), p[0].clone());
    const jauh = [0];
    for (let i = 1; i < p.length; i++) jauh.push(jauh[i - 1] + p[i].distanceTo(p[i - 1]));
    const total = jauh[jauh.length - 1];
    const n = Math.round(total / JARAK);
    // same step everywhere, so that every bead has the same speed
    const N = 900;
    let j = 1;
    const titik = Array.from({ length: N }, (_, i) => {
      const d = (i / N) * total;
      while (jauh[j] < d) j++;
      return p[j - 1].clone().lerp(p[j], (d - jauh[j - 1]) / (jauh[j] - jauh[j - 1] || 1));
    });
    return { titik, n };
  }, [baterai]);
  useFrame((_, dt) => {
    if (!m.current) return;
    maju.current = (maju.current + Math.min(dt, 0.05) * laju.current * 3.1) % JARAK;
    for (let i = 0; i < n; i++) {
      const u = (((i + maju.current / JARAK) / n) % 1) * titik.length;
      const a = Math.floor(u);
      O.position.lerpVectors(titik[a % titik.length], titik[(a + 1) % titik.length], u - a);
      O.scale.setScalar(0.155 * k.current);
      O.updateMatrix();
      m.current.setMatrixAt(i, O.matrix);
    }
    m.current.instanceMatrix.needsUpdate = true;
    if (k.current > 0) invalidate();
  });
  return <instancedMesh key={n} ref={m} args={[MUTIARA, BIRU, n]} frustumCulled={false} visible={tampil} />;
};

/* ------------------------------------------------- battery box */
const sel = (x: number) => [
  part(new THREE.LatheGeometry([[0, -0.86], [0.36, -0.86], [0.4, -0.84], [0.42, -0.8], [0.42, 0.22]].map(([r, y]) => new THREE.Vector2(r, y)), 44), '#2b2f35', { p: [x, 0.76, 0], r: [0, 0, -R90] }),
  part(silinder(0.421, 0.421, 0.07, 44), '#f6f2e8', { p: [x + 0.255, 0.76, 0], r: [0, 0, -R90] }),
  part(new THREE.LatheGeometry([[0.42, 0.29], [0.42, 0.8], [0.4, 0.84], [0.35, 0.86], [0.3, 0.86]].map(([r, y]) => new THREE.Vector2(r, y)), 44), '#e58a26', { p: [x, 0.76, 0], r: [0, 0, -R90] }),
  // signs that lie on the round side
  ...([[x + 0.55, true], [x - 0.5, false]] as Array<[number, boolean]>).flatMap(([q, plus]) => [part(kotak(0.27, 0.03, 0.075, 0.01), '#ffffff', { p: [q, 1.176, 0] }), ...(plus ? [part(kotak(0.075, 0.03, 0.27, 0.01), '#ffffff', { p: [q, 1.172, 0] })] : [])]),
];
const Kotak: React.FC<{ n: number }> = ({ n }) => {
  const h = setengah(n);
  const x = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 1.9 + 0.08);
  return (
    <>
      <Diam key={`k${n}`} n={`kotak-baterai${n}`} b={() => [part(kotak(h * 2, 0.3, 1.24, 0.09), '#4a5058', { p: [0, 0.17, 0] }), ...[-1, 1].flatMap((k) => [part(kotak(h * 2 - 0.1, 0.3, 0.1, 0.045), '#4a5058', { p: [0, 0.42, k * 0.55] }), part(kotak(0.14, 0.92, 1.24, 0.06), '#4a5058', { p: [k * (h - 0.07), 0.5, 0] })]), ...x.flatMap(sel)]} />
      <Diam key={`l${n}`} n={`kontak-baterai${n}`} m={LOGAM} b={() => [
        ...x.flatMap((q) => [part(silinder(0.31, 0.31, 0.03, 32), '#d5dade', { p: [q + 0.85, 0.76, 0], r: [0, 0, R90] }), part(silinder(0.13, 0.15, 0.17, 24), '#d5dade', { p: [q + 0.93, 0.76, 0], r: [0, 0, -R90] }), part(silinder(0.33, 0.33, 0.02, 32), '#d5dade', { p: [q - 0.862, 0.76, 0], r: [0, 0, R90] })]),
        part(kotak(0.03, 0.46, 0.5, 0.012), '#e3c26a', { p: [h - 0.15, 0.74, 0] }),
        // spring that presses on the minus end
        ...pipa(Array.from({ length: 41 }, (_, i): V3 => [-h + 0.15 + (i / 40) * 0.32, 0.76 + Math.cos((i / 40) * Math.PI * 7) * (0.27 - 0.1 * (i / 40)), Math.sin((i / 40) * Math.PI * 7) * (0.27 - 0.1 * (i / 40))]), () => 0.022, () => '#d5dade', 120, 8),
      ]} />
    </>
  );
};

/* ------------------------------------------------- lamp */
const pudar = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const l = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, a] of [[0, 1], [0.18, 0.72], [0.4, 0.32], [0.7, 0.08], [1, 0]]) l.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const ALAS = () => [part(kotak(1.7, 0.3, 1.5, 0.1), '#cfa269', { p: [0, 0.19, 0] })];
const Bohlam: React.FC<{ k: Daya }> = ({ k }) => {
  const kaca = useRef<THREE.MeshPhysicalMaterial>(null);
  const halo = useRef<THREE.Sprite>(null);
  const lantai = useRef<THREE.MeshBasicMaterial>(null);
  const pijar = useMemo(() => new THREE.MeshBasicMaterial(), []);
  const arah = useMemo(() => new THREE.Vector3(), []);
  const warna = useMemo(() => [new THREE.Color('#7d7a76'), new THREE.Color('#ffb02e').multiplyScalar(1.45), new THREE.Color('#fff0c4').multiplyScalar(2.6)], []);
  useFrame(({ camera }) => {
    const q = k.current;
    // the glow stands behind the lamp as seen from the camera, so the filament stays sharp
    halo.current!.parent!.worldToLocal(arah.copy(camera.position));
    arah.y -= 2.1;
    arah.normalize().multiplyScalar(-1.1);
    halo.current!.position.set(arah.x, 2.1 + arah.y, arah.z);
    if (q < 0.5) pijar.color.lerpColors(warna[0], warna[1], q * 2);
    else pijar.color.lerpColors(warna[1], warna[2], q * 2 - 1);
    kaca.current!.emissiveIntensity = q * 0.55;
    kaca.current!.opacity = 0.2 + 0.1 * q;
    halo.current!.material.opacity = Math.min(1, q * 0.95);
    halo.current!.scale.setScalar(1.5 + q * 2.5);
    halo.current!.visible = q > 0.01;
    lantai.current!.opacity = q * 0.55;
  });
  return (
    <group>
      <Diam n="alas-lampu" b={() => [...ALAS(), ...([[0.5, 0.52, 0.12, 0.39], [0.37, 0.41, 0.36, 0.63], [0.41, 0.41, 0.1, 0.86]] as const).map(([a, b, t, y]) => part(silinder(a, b, t, 44), '#3a3f46', { p: [0, y, 0] })), part(putar([[0.13, 1.18], [0.12, 1.4], [0.07, 1.56], [0, 1.6]], 20), '#e9eef0')]} />
      <Diam n="ulir-lampu" m={LOGAM} b={() => [part(silinder(0.29, 0.29, 0.32, 36), '#dcb75c', { p: [0, 1.04, 0] }), ...[0.98, 1.07, 1.16].map((y) => part(cincin(0.29, 0.035, 40), '#dcb75c', { p: [0, y, 0], r: [R90 + 0.05, 0, 0] })), ...[-1, 1].flatMap((s) => pipa([[s * 0.05, 1.5, 0], [s * 0.1, 1.72, 0], [s * 0.29, 2.08, 0]], () => 0.014, () => '#aab1b6', 14, 6))]} />
      <Diam n="pijar" m={pijar} bayang={false} b={() => pipa(Array.from({ length: 97 }, (_, i): V3 => { const u = i / 96; return [-0.29 + 0.58 * u, 2.08 + 0.09 * Math.sin(u * Math.PI) + 0.045 * Math.sin(u * Math.PI * 22), 0.045 * Math.cos(u * Math.PI * 22)]; }), () => 0.017, () => '#ffffff', 260, 6)} />
      <sprite ref={halo} position={[0, 2.1, 0]} renderOrder={2} visible={false}><spriteMaterial map={pudar} color={HALO} transparent opacity={0} depthWrite={false} /></sprite>
      <mesh position={[0, 2.1, 0]} geometry={KACA_LAMPU} renderOrder={3}><meshPhysicalMaterial ref={kaca} color="#fdf7e6" emissive="#ffcf62" emissiveIntensity={0} roughness={0.04} clearcoat={1} envMapIntensity={1.6} transparent opacity={0.2} depthWrite={false} /></mesh>
      <mesh position={[0, 0.02, 0]} rotation-x={-R90} renderOrder={1}><planeGeometry args={[8.4, 8.4]} /><meshBasicMaterial ref={lantai} map={pudar} color="#ffd766" transparent opacity={0} depthWrite={false} /></mesh>
      <Lampu k={k} at={[0, 2.1, 0.5]} kuat={9} />
    </group>
  );
};
const HALO = new THREE.Color('#ffd35c').multiplyScalar(1.12);
const KACA_LAMPU = putar([[0.26, -0.92], [0.28, -0.76], [0.4, -0.48], [0.62, -0.12], [0.69, 0.2], [0.6, 0.53], [0.35, 0.76], [0, 0.84]], 52);

/* ------------------------------------------------- motor with propeller */
const Motor: React.FC<{ k: Daya }> = ({ k }) => {
  return (
    <group>
      <Diam n="alas-motor" b={() => [...ALAS(), part(kotak(0.5, 0.86, 0.5, 0.08), '#cfa269', { p: [0, 0.74, -0.1] }), part(silinder(0.415, 0.415, 0.24, 40), '#efe9da', { p: [0, 1.52, -0.66], r: [R90, 0, 0] }), part(cincin(0.42, 0.045, 44), '#3a3f46', { p: [0, 1.52, -0.1] })]} />
      <Diam n="badan-motor" m={LOGAM} b={() => [part(new THREE.LatheGeometry([[0, 0.42], [0.2, 0.42], [0.2, 0.36], [0.36, 0.36], [0.41, 0.31], [0.41, -0.56]].map(([r, y]) => new THREE.Vector2(r, y)), 44), '#cdd3d8', { p: [0, 1.52, 0], r: [R90, 0, 0] }), part(silinder(0.045, 0.045, 0.5, 14), '#aab1b6', { p: [0, 1.52, 0.6], r: [R90, 0, 0] })]} />
      <Putar k={k} laju={24} at={[0, 1.52, 0.78]}>
        <Diam n="baling-motor" b={() => [part(bola(24, 14), '#d9403a', { s: [0.17, 0.17, 0.22] }), ...[0, 1, 2].map((i) => part(part(bola(26, 12), '#f2b02c', { p: [0.56, 0, 0], r: [0.42, 0, 0], s: [0.48, 0.19, 0.035] }), '#f2b02c', { r: [0, 0, (i * Math.PI * 2) / 3] }))]} />
      </Putar>
    </group>
  );
};
const Beban: React.FC<{ beban: string; kuat: number }> = ({ beban, kuat }) => {
  const k = useMenuju(kuat, beban === 'lampu' ? 8 : 2.4);
  return beban === 'lampu' ? <Bohlam k={k} /> : <Motor k={k} />;
};

/* ------------------------------------------------- green clip that closes the gap */
const Klip: React.FC<{ sambung: boolean }> = ({ sambung }) => {
  const g = useRef<THREE.Group>(null);
  const k = useMenuju(sambung ? 0 : 1, 9);
  useFrame(() => {
    g.current!.rotation.y = k.current * 0.95;
    g.current!.rotation.x = -k.current * 0.12;
  });
  return (
    <group position={[-AX, 0, 0]} {...ketukan(() => setListrik({ sambung: !sambung }))}>
      <mesh position={[-0.4, 0.4, 0]} visible={false}><boxGeometry args={[2.6, 1.2, 2.4]} /></mesh>
      <Diam n="tiang-klip" b={() => [-0.75, 0.7].map((z) => part(silinder(0.27, 0.3, 0.14, 28), '#cfa269', { p: [0, 0.09, z] }))} />
      <Diam n="sekrup-klip" m={LOGAM} b={() => [-0.75, 0.7].flatMap((z) => [part(silinder(0.1, 0.1, 0.34, 20), '#dcb75c', { p: [0, 0.27, z] }), part(silinder(0.17, 0.17, 0.06, 24), '#dcb75c', { p: [0, 0.18, z] })])} />
      <group ref={g} position={[0, 0, 0.7]}>
        <Diam n="klip" b={() => [...kabel(rute(1).klip.map(([, y, z]): V3 => [0, y, z - 0.7]), HIJAU), ...[0, -1.45].map((z, i) => part(kotak(0.24, 0.22, 0.44, 0.08), '#2f7a48', { p: [0, 0.4, z + (i ? 0.08 : -0.08)], r: [i ? -0.45 : 0.45, 0, 0] }))]} />
      </group>
    </group>
  );
};

export const BateraiScene: React.FC = () => {
  const s = listrik.use((x) => x);
  const a = arus(s);
  const { baterai, sambung, saklar, beban } = s;
  const h = setengah(baterai);
  const lampu = beban === 'lampu';
  return (
    <Ruang bingkai={{ w: 15.4, h: 8.4, at: [0, 0.6, 0.4], iso: [0, 9.4, 14], tepat: [0, 16, 0.2] }}>
      <Kertas w={14.6} d={9.6} z={0.6} bawah judul="Rangkaian Baterai" catatan={lampu ? 'Kimia → Listrik → Cahaya' : 'Kimia → Listrik → Gerak'} />
      <Teks at={[h + 0.42, -AZ - 0.62]} s={0.8} warna={MERAH}>+</Teks>
      <Teks at={[-h - 0.42, -AZ - 0.62]} s={0.8} warna={HITAM}>−</Teks>
      <group position={[0, 0.04, AZ]} {...ketukan(() => setListrik({ baterai: baterai === 1 ? 2 : 1 }))}>
        <mesh position={[0, 0.75, 0]} visible={false}><boxGeometry args={[h * 2 + 0.5, 1.7, 2]} /></mesh>
        <Kotak n={baterai} />
      </group>
      <group position={[AX, 0.04, LZ]} {...ketukan(() => setListrik({ beban: lampu ? 'baling' : 'lampu' }))}><Beban key={beban} beban={beban} kuat={a} /></group>
      <Diam key={`w${baterai}`} n={`kabel${baterai}`} b={() => {
        const r = rute(baterai);
        return [
          ...kabel(r.merah, MERAH), ...[r.hitam1, r.hitam2, r.hitam3].flatMap((p) => kabel(p, HITAM)),
          selongsong([h + 0.1, 0.22, AZ], 'x', '#b5322d'), selongsong([AX, 0.2, LZ - 0.84], 'z', '#b5322d'),
          selongsong([AX, 0.2, LZ + 0.84], 'z', '#24282d'), selongsong([1.03, 0.24, BZ], 'x', '#24282d'), selongsong([-1.03, 0.24, BZ], 'x', '#24282d'), selongsong([-h - 0.1, 0.22, AZ], 'x', '#24282d'),
        ];
      }} />
      <Klip sambung={sambung} />
      {!sambung && <Tanda at={[-AX, 1.35, 0]} kecil>kabel lepas, ketuk!</Tanda>}
      <Saklar at={[0, 0.04, BZ]} on={saklar} onTap={() => setListrik({ saklar: !saklar })} />
      <Tanda at={[0, 1.25, BZ]} kecil kuat={saklar}>{saklar ? 'ON' : 'OFF'}</Tanda>
      <Tanda at={[0, 2, AZ]} kecil>{baterai === 1 ? '1 baterai' : '2 baterai'}</Tanda>
      <Arus baterai={baterai} kuat={a} />
      {lampu
        ? <Pancar key="cahaya" at={[AX, 2.14, LZ]} jenis="cahaya" on={a > 0} jauh={1.5 + a * 0.9} mulai={0.42} n={a > 0.6 ? 34 : 18} lama={1.5} r={0.085} />
        : <Pancar key="gerak" at={[AX, 1.56, LZ + 0.95]} jenis="gerak" on={a > 0} tunda={0.3} arah={[0, 0, 1]} sebar={0.5} jauh={1.2 + a * 1.4} mulai={0.2} n={a > 0.6 ? 26 : 14} lama={1.3} r={0.085} />}
    </Ruang>
  );
};
