import React, { useMemo } from 'react';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { useTexture } from '@react-three/drei';
import { useKayu } from './Ruang';
import { useKanvas } from './kertas';
import { Dinding, KACA } from './air';
import { PERMUKAAN, type BesarId, type PermukaanId } from '../../math/luas';
import { LITER, ML, SUMBER, TAKAR, TARGET, UKUR, type SumberId, type TakarId, type TargetId, type Titik } from '../../math/volume';

/* The things that lie and stand on the table. Origins are at the centre of their base. */

export function useFoto(nama: string) {
  const t = useTexture(`${import.meta.env.BASE_URL}textures/${nama}.webp`);
  return useMemo(() => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [t]);
}
const bulat = new Map<string, RoundedBoxGeometry>();
export const kotakBulat = (w: number, h: number, d: number, r: number) => {
  const k = `${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${r}`;
  let g = bulat.get(k);
  if (!g) bulat.set(k, (g = new RoundedBoxGeometry(w, h, d, 3, r)));
  return g;
};
type V3 = [number, number, number];
export const Balok: React.FC<{ at: V3; s: V3; c: string; r?: number; k?: number; m?: number; putar?: V3 }> = ({ at, s, c, r = 0.04, k = 0.7, m = 0, putar }) => (
  <mesh position={at} rotation={putar} geometry={kotakBulat(...s, Math.min(r, Math.min(...s) / 2 - 0.001))} castShadow receiveShadow>
    <meshStandardMaterial color={c} roughness={k} metalness={m} />
  </mesh>
);
export const Batang: React.FC<{ at: V3; r: number; h: number; c: string; r2?: number; putar?: V3; k?: number }> = ({ at, r, h, c, r2, putar, k = 0.7 }) => (
  <mesh position={at} rotation={putar} castShadow receiveShadow>
    <cylinderGeometry args={[r2 ?? r, r, h, 24]} />
    <meshStandardMaterial color={c} roughness={k} />
  </mesh>
);
/** Round bar along a curve (handles, spouts). */
export const Lengkung: React.FC<{ p: V3[]; r: number; c?: string; material?: THREE.Material; k?: number; m?: number }> = ({ p, r, c = '#fff', material, k = 0.4, m = 0 }) => {
  const key = JSON.stringify(p);
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3((JSON.parse(key) as V3[]).map((q) => new THREE.Vector3(...q))), 40, r, 12), [key, r]);
  return (
    <mesh geometry={g} material={material} castShadow={!material}>
      {!material && <meshStandardMaterial color={c} roughness={k} metalness={m} />}
    </mesh>
  );
};

/* ------------------------------------------------- Modul 1: surfaces, top at TINGGI */
export const TINGGI: Record<PermukaanId, number> = { buku: 0.42, kain: 0.07, papan: 0.17, meja: 1.05 };
const Atasan: React.FC<{ w: number; d: number; y: number; map: THREE.Texture; k?: number }> = ({ w, d, y, map, k = 0.75 }) => (
  <mesh position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
    <planeGeometry args={[w, d]} />
    <meshStandardMaterial map={map} roughness={k} envMapIntensity={0.6} />
  </mesh>
);
const Buku: React.FC<{ w: number; d: number }> = ({ w, d }) => (
  <>
    <Balok at={[0, 0.03, 0]} s={[w, 0.06, d]} c="#2f5b7c" r={0.02} />
    <Balok at={[0.02, 0.2, 0]} s={[w - 0.14, 0.28, d - 0.16]} c="#f6f1e4" r={0.01} k={0.95} />
    <Balok at={[0, 0.385, 0]} s={[w, 0.06, d]} c="#2f5b7c" r={0.02} />
    <Balok at={[-w / 2 + 0.03, 0.21, 0]} s={[0.08, 0.4, d]} c="#2f5b7c" r={0.03} />
    <Atasan w={w - 0.01} d={d - 0.01} y={0.418} map={useFoto('sampul')} />
  </>
);
const Kain: React.FC<{ w: number; d: number }> = ({ w, d }) => (
  <>
    <Balok at={[0, 0.03, 0]} s={[w, 0.06, d]} c="#f3ede2" r={0.028} k={1} />
    <Atasan w={w - 0.03} d={d - 0.03} y={0.064} map={useFoto('saputangan')} k={1} />
  </>
);
const Papan: React.FC<{ w: number; d: number }> = ({ w, d }) => (
  <>
    <Balok at={[0, 0.08, 0]} s={[w, 0.17, d]} c="#2f5d4c" r={0.02} k={0.9} />
    {[-1, 1].map((s) => (
      <React.Fragment key={s}>
        <Balok at={[0, 0.12, s * (d / 2 + 0.16)]} s={[w + 0.62, 0.24, 0.3]} c="#c08a55" />
        <Balok at={[s * (w / 2 + 0.16), 0.12, 0]} s={[0.3, 0.24, d + 0.04]} c="#c08a55" />
      </React.Fragment>
    ))}
  </>
);
const MejaMini: React.FC<{ w: number; d: number }> = ({ w, d }) => {
  const kayu = useKayu(1.6, 0.8);
  return (
    <>
      <Balok at={[0, 0.94, 0]} s={[w, 0.22, d]} c="#d9a869" r={0.05} />
      <mesh position={[0, 1.049, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w - 0.05, d - 0.05]} />
        <meshStandardMaterial map={kayu} color="#ffe9c9" roughness={0.6} />
      </mesh>
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Balok key={`${x}${z}`} at={[x * (w / 2 - 0.3), 0.43, z * (d / 2 - 0.3)]} s={[0.3, 0.84, 0.3]} c="#c79457" />))}
    </>
  );
};
export const Permukaan: React.FC<{ id: PermukaanId; o: number }> = ({ id, o }) => {
  const p = PERMUKAAN[id];
  const s = { w: p.k * o, d: p.b * o };
  return id === 'buku' ? <Buku {...s} /> : id === 'kain' ? <Kain {...s} /> : id === 'papan' ? <Papan {...s} /> : <MejaMini {...s} />;
};

/* ------------------------------------------------- stationery on the table */
export const Pensil: React.FC<{ at: V3; putar: number }> = ({ at, putar }) => (
  <group position={at} rotation={[0, putar, 0]}>
    <group rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.13, 0.13, 3.1, 6]} />
        <meshStandardMaterial color="#e8b23f" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.76, 0]} castShadow>
        <coneGeometry args={[0.13, 0.42, 6]} />
        <meshStandardMaterial color="#efd6ad" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.91, 0]}>
        <coneGeometry args={[0.045, 0.14, 8]} />
        <meshStandardMaterial color="#3a3a3a" />
      </mesh>
      <Batang at={[0, -1.62, 0]} r={0.135} h={0.2} c="#b9bec4" k={0.3} />
      <Batang at={[0, -1.82, 0]} r={0.125} h={0.22} c="#e58c8c" />
    </group>
  </group>
);
/** Wooden ruler of n cm, 1 cm = u, whose upper edge carries the scale; origin at its 0 mark. */
export const Penggaris: React.FC<{ n: number; u: number; at: V3 }> = ({ n, u, at }) => {
  const W = n * u + 0.6;
  const tex = useKanvas(
    2048,
    Math.round((2048 * 0.86) / W),
    (g) => {
      const q = 2048 / W;
      g.fillStyle = '#f0cf95';
      g.fillRect(0, 0, 2048, g.canvas.height);
      g.fillStyle = '#4a3726';
      g.textAlign = 'center';
      g.font = `700 ${0.3 * q}px "Google Sans", Arial, sans-serif`;
      for (let i = 0; i <= n * 2; i++) {
        const x = (0.3 + (i * u) / 2) * q;
        g.fillRect(x - 2, 0, i % 2 ? 3 : 5, (i % 2 ? 0.14 : 0.26) * q);
        if (i % 2 === 0) g.fillText(String(i / 2), x, 0.6 * q);
      }
    },
    [n, u],
  );
  return (
    <group position={[at[0] + (n * u) / 2, at[1], at[2] + 0.43]}>
      <Balok at={[0, 0.05, 0]} s={[W, 0.1, 0.86]} c="#dcb375" r={0.03} />
      <Atasan w={W - 0.02} d={0.84} y={0.102} map={tex} />
    </group>
  );
};

/* ------------------------------------------------- Modul 2: big places, 1 m = o */
const Orang: React.FC<{ at: V3; t: number; baju: string; bawah: string; kulit?: string; rambut?: string }> = ({ at, t, baju, bawah, kulit = '#e2ae85', rambut = '#3b2a22' }) => (
  <group position={at} scale={t}>
    <Batang at={[0, 0.2, 0]} r={0.12} r2={0.13} h={0.4} c={bawah} />
    <Batang at={[0, 0.55, 0]} r={0.16} r2={0.1} h={0.36} c={baju} />
    <mesh position={[0, 0.86, 0]} castShadow>
      <sphereGeometry args={[0.14, 24, 18]} />
      <meshStandardMaterial color={kulit} roughness={0.7} />
    </mesh>
    <mesh position={[0, 0.89, -0.015]} castShadow>
      <sphereGeometry args={[0.148, 24, 14, 0, Math.PI * 2, 0, 1.45]} />
      <meshStandardMaterial color={rambut} roughness={0.9} />
    </mesh>
  </group>
);
const Kelas: React.FC<{ w: number; d: number; o: number }> = ({ w, d, o }) => {
  const kayu = useKayu(2.4, 1.6);
  return (
    <>
      <Balok at={[0, 0.06, 0]} s={[w, 0.12, d]} c="#d8c3a2" r={0.01} />
      <Atasan w={w} d={d} y={0.122} map={kayu} />
      <Balok at={[0, 1.1, -d / 2 - 0.09]} s={[w + 0.36, 2.2, 0.18]} c="#f2ead9" r={0.02} k={0.95} />
      <Balok at={[-w / 2 - 0.09, 1.1, 0]} s={[0.18, 2.2, d]} c="#e9dfca" r={0.02} k={0.95} />
      <Balok at={[0.3, 1.3, -d / 2 + 0.03]} s={[3.6, 1.1, 0.07]} c="#c08a55" />
      <Balok at={[0.3, 1.3, -d / 2 + 0.05]} s={[3.4, 0.92, 0.07]} c="#2f5d4c" k={0.95} />
      <Balok at={[-w / 2 + 0.02, 0.98, d / 2 - 0.9]} s={[0.07, 1.72, 0.85]} c="#b9804b" />
      <Orang at={[w / 2 + 0.75, 0.04, d / 2 - 0.7]} t={1.3 * o} baju="#ffffff" bawah="#b8433c" />
    </>
  );
};
const Kebun: React.FC<{ w: number; d: number; o: number }> = ({ w, d, o }) => (
  <>
    <Balok at={[0, 0.06, 0]} s={[w, 0.12, d]} c="#9a6b45" r={0.02} k={1} />
    {Array.from({ length: Math.round(w / 0.5) + 1 }, (_, i) => -w / 2 + (i * w) / Math.round(w / 0.5)).flatMap((x) =>
      [-1, 1].map((s) => <Balok key={`${x}${s}`} at={[x, s < 0 ? 0.42 : 0.2, s * (d / 2 + 0.12)]} s={[0.14, s < 0 ? 0.84 : 0.4, 0.06]} c="#fbf7ee" r={0.02} />),
    )}
    <Balok at={[0, 0.5, -d / 2 - 0.12]} s={[w + 0.1, 0.09, 0.04]} c="#fbf7ee" r={0.01} />
    <Balok at={[0, 0.22, d / 2 + 0.12]} s={[w + 0.1, 0.07, 0.04]} c="#fbf7ee" r={0.01} />
    {Array.from({ length: 6 }, (_, i) => (
      <group key={i} position={[-w / 2 + 0.6 + (i * (w - 1.2)) / 5, 0, -d / 2 - 0.75]}>
        <Batang at={[0, 0.25, 0]} r={0.05} h={0.5} c="#7b5a3a" />
        {[[0, 0.75, 0, 0.36], [0.2, 0.62, 0.08, 0.24], [-0.2, 0.6, 0.05, 0.25]].map(([x, y, z, r]) => (
          <mesh key={x} position={[x, y, z]} castShadow>
            <icosahedronGeometry args={[r, 2]} />
            <meshStandardMaterial color={i % 2 ? '#6fa15a' : '#83b369'} roughness={0.95} />
          </mesh>
        ))}
      </group>
    ))}
    <Orang at={[w / 2 + 0.8, 0.04, d / 2 - 0.4]} t={1.3 * o} baju="#e7a93f" bawah="#4d6f94" />
  </>
);
const Lapangan: React.FC<{ w: number; d: number; o: number }> = ({ w, d, o }) => {
  const tex = useKanvas(
    1300,
    600,
    (g) => {
      g.fillStyle = '#4f9a77';
      g.fillRect(0, 0, 1300, 600);
      g.strokeStyle = '#fff';
      g.lineWidth = 9;
      g.strokeRect(5, 5, 1290, 590);
      const L = (a: number, b: number, c: number, e: number) => {
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(c, e);
        g.stroke();
      };
      for (const y of [48, 552]) L(0, y, 1300, y);
      for (const x of [76, 452, 848, 1224]) L(x, 0, x, 600);
      L(0, 300, 452, 300);
      L(848, 300, 1300, 300);
    },
    [],
  );
  return (
    <>
      <Balok at={[0, 0.06, 0]} s={[w, 0.12, d]} c="#4f9a77" r={0.01} />
      <Atasan w={w} d={d} y={0.122} map={tex} />
      {[-1, 1].map((s) => (
        <Batang key={s} at={[0, 0.75, s * (d / 2 + 0.08)]} r={0.05} h={1.5 * o + 0.2} c="#e9ecef" />
      ))}
      <mesh position={[0, 1.05, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[d + 0.16, 0.62, 30, 4]} />
        <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.55} />
      </mesh>
      <Balok at={[0, 1.37, 0]} s={[0.05, 0.07, d + 0.16]} c="#ffffff" r={0.02} />
      <Orang at={[-w / 2 + 1.6, 0.04, d / 2 + 0.55]} t={1.3 * o} baju="#d95f50" bawah="#33404f" />
      <Orang at={[w / 2 - 1.6, 0.04, d / 2 + 0.55]} t={1.35 * o} baju="#4f86c0" bawah="#33404f" kulit="#c98f66" />
    </>
  );
};
export const Tempat: React.FC<{ id: BesarId; w: number; d: number; o: number }> = ({ id, ...s }) => (id === 'kelas' ? <Kelas {...s} /> : id === 'kebun' ? <Kebun {...s} /> : <Lapangan {...s} />);

/* ------------------------------------------------- Modul 3: vessels and measures */
const jariDi = (p: Titik[], y: number) => {
  for (let i = 1; i < p.length; i++) if (y <= p[i][1] && p[i][1] > p[i - 1][1]) return p[i - 1][0] + ((p[i][0] - p[i - 1][0]) * (y - p[i - 1][1])) / (p[i][1] - p[i - 1][1]);
  return p[p.length - 1][0];
};
export const Target: React.FC<{ id: TargetId }> = ({ id }) => {
  const w = TARGET[id];
  const r = (f: number) => jariDi(w.p, w.H * f);
  if (id === 'teko')
    return (
      <>
        <Dinding w={w} bibir="#e2775c" />
        <Lengkung r={0.13} c="#e2775c" p={[[-r(0.82), w.H * 0.82, 0], [-r(0.82) - 1.1, w.H * 0.86, 0], [-r(0.5) - 1.15, w.H * 0.45, 0], [-r(0.25) - 0.02, w.H * 0.24, 0]]} />
        <mesh position={[r(0.5) + 0.42, w.H * 0.62, 0]} rotation={[0, 0, -0.75]} material={KACA}>
          <cylinderGeometry args={[0.2, 0.42, 1.7, 24, 1, true]} />
        </mesh>
      </>
    );
  if (id === 'ember')
    return (
      <>
        <Dinding w={w} bibir="#4f86c0" t={0.07} />
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (w.R + 0.12), w.H - 0.3, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.14, 20]} />
            <meshStandardMaterial color="#4f86c0" roughness={0.5} />
          </mesh>
        ))}
        <Lengkung r={0.06} c="#b9bec4" k={0.3} m={0.6} p={[[-w.R - 0.18, w.H - 0.3, 0], [-w.R * 0.8, w.H - 0.15, w.R * 0.75], [0, w.H - 0.1, w.R + 0.4], [w.R * 0.8, w.H - 0.15, w.R * 0.75], [w.R + 0.18, w.H - 0.3, 0]]} />
      </>
    );
  return (
    <>
      <Dinding w={w} />
      {[0.88, 0.93].map((f) => (
        <mesh key={f} position={[0, w.H * f, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r(f) + 0.07, 0.035, 10, 40]} />
          <meshStandardMaterial color="#4f86c0" roughness={0.4} />
        </mesh>
      ))}
    </>
  );
};
const BAJA = new THREE.MeshStandardMaterial({ color: '#c9ced3', roughness: 0.28, metalness: 0.75, side: THREE.DoubleSide });
const KERAMIK = new THREE.MeshStandardMaterial({ color: '#f3b95f', roughness: 0.35, side: THREE.DoubleSide });
export const Takar: React.FC<{ id: TakarId }> = ({ id }) => {
  const w = TAKAR[id];
  if (id === 'sendok')
    return (
      <>
        <Dinding w={w} material={BAJA} bibir="#d5dadf" t={0.035} />
        <Lengkung r={0.09} material={BAJA} p={[[w.R, w.H - 0.02, 0], [w.R + 0.7, w.H + 0.16, 0], [w.R + 1.5, w.H + 0.2, 0]]} />
      </>
    );
  if (id === 'cangkir')
    return (
      <>
        <Dinding w={w} material={KERAMIK} bibir="#f7cd87" t={0.06} />
        <Lengkung r={0.08} material={KERAMIK} p={[[w.R, w.H * 0.8, 0], [w.R + 0.45, w.H * 0.78, 0], [w.R + 0.4, w.H * 0.35, 0], [w.R * 0.88, w.H * 0.28, 0]]} />
      </>
    );
  return <Dinding w={w} />;
};

/* ------------------------------------------------- Modul 4: measuring glass, containers */
/** Height of the water line for ml in the measuring glass. */
export const garisMl = (ml: number) => (ml * ML) / (Math.PI * UKUR.R ** 2);
export const GelasUkur: React.FC = () => {
  const H = UKUR.H;
  const lebar = 2.5; // radians covered by the printed scale
  const R = UKUR.R + 0.065;
  const tex = useKanvas(
    900,
    Math.round((900 * H) / (R * lebar)),
    (g) => {
      const q = g.canvas.height / H;
      g.clearRect(0, 0, 900, g.canvas.height);
      g.fillStyle = '#26364f';
      g.textBaseline = 'middle';
      for (let ml = 50; ml <= LITER; ml += 50) {
        const y = g.canvas.height - garisMl(ml) * q;
        const besar = ml % 100 === 0;
        g.fillRect(250, y - (besar ? 4 : 2.5), besar ? 190 : 110, besar ? 8 : 5);
        if (!besar) continue;
        g.font = `700 ${ml % 500 ? 66 : 82}px "Google Sans", Arial, sans-serif`;
        g.fillText(ml.toLocaleString('id-ID'), 462, y);
      }
      g.font = '700 74px "Google Sans", Arial, sans-serif';
      g.fillText('mL', 250, g.canvas.height - garisMl(1000) * q - 74);
    },
    [],
  );
  return (
    <>
      <Dinding w={UKUR} t={0.06} />
      <mesh position={[0, H / 2, 0]} renderOrder={5}>
        <cylinderGeometry args={[R, R, H, 48, 1, true, -lebar / 2, lebar]} />
        <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[UKUR.R + 0.36, UKUR.R + 0.46, 0.12, 48]} />
        <meshPhysicalMaterial color="#d3e4ec" roughness={0.12} transparent opacity={0.7} depthWrite={false} />
      </mesh>
    </>
  );
};
export const Sumber: React.FC<{ id: SumberId }> = ({ id }) => {
  const w = SUMBER[id];
  const foto = useFoto(id === 'susu' ? 'panel_susu' : id === 'minum' ? 'panel_air' : 'panel_sirup');
  if (id === 'susu') {
    // square carton with the volume of the round profile, gable top and a small spout
    const s = w.p[1][0] * Math.sqrt(Math.PI);
    const h = w.p[2][1];
    return (
      <>
        <Balok at={[0, h / 2, 0]} s={[s, h, s]} c="#f7f9fb" r={0.03} k={0.6} />
        {[0, Math.PI / 2, -Math.PI / 2, Math.PI].map((a) => (
          <group key={a} rotation={[0, a, 0]}>
            <mesh position={[0, h / 2, s / 2 + 0.006]}>
              <planeGeometry args={[s * 0.97, h * 0.97]} />
              <meshStandardMaterial map={foto} roughness={0.6} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, h + (w.H - h) / 2 - 0.03, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <cylinderGeometry args={[s * 0.24, s * 0.7, w.H - h - 0.06, 4]} />
          <meshStandardMaterial color="#5b9bd0" roughness={0.6} />
        </mesh>
        <Batang at={[0, w.H - 0.09, 0]} r={w.R + 0.05} h={0.2} c="#fdfdfd" />
      </>
    );
  }
  const y0 = w.p[2][1];
  const y1 = w.p[3][1];
  const r = w.p[3][0] + 0.065;
  const tinggi = (y1 - y0) * 0.56;
  const lebar = Math.min(2.6, (tinggi * (id === 'minum' ? 1.76 : 1.55)) / r);
  return (
    <>
      <Dinding w={w} t={0.05} />
      <mesh position={[0, y0 + (y1 - y0) * 0.46, 0]} renderOrder={4}>
        <cylinderGeometry args={[r, r, tinggi, 40, 1, true, -lebar / 2, lebar]} />
        <meshStandardMaterial map={foto} roughness={0.6} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
};
