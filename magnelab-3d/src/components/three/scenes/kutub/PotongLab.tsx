import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { BENCH_TOP } from '../../kit/Props';
import { poleLetter } from '../../kit/BarMagnet';
import { PbrMaterial } from '../../textures';
import { polesField, traceLine, type Pole, type Vec3 } from '../../../../science/field';
import { cutMagnet } from '../../../../science/kutub';
import { useUi } from '../../../../store/uiStore';
import { useKutub } from '../../../../store/kutubStore';
import { MergedLines } from './parts';

/* ============================================================================
 * 1A · Potong magnet: a long bar magnet is cut into 2 → 4 → 8 pieces. Blades
 * come down at the new cuts, the pieces slide apart, and every piece shows its
 * own U and S (the paint stays — a piece from the red half still has an S
 * end). X-ray shows the magnet elementer still all pointing the same way.
 * ========================================================================== */

const L = 2.6;
const W = 0.4;
const H = 0.26;
const Y = BENCH_TOP + H / 2;
const GAP = 0.34;

const DOM_N = 26;

function targets(n: number) {
  return cutMagnet(L, n).map((p, i) => p.x + (i - (n - 1) / 2) * (n > 1 ? GAP : 0));
}

const Piece: React.FC<{ len: number; red: boolean; xray: boolean; letters: boolean }> = ({ len, red, xray, letters }) => {
  const rep = useMemo<[number, number]>(() => [len / 0.6, W / 0.6], [len]);
  const ls = Math.min(W * 0.6, len * 0.42);
  return (
    <group>
      <RoundedBox args={[len - 0.006, H, W]} radius={0.025} smoothness={3} castShadow={!xray} receiveShadow>
        <PbrMaterial
          tex={red ? 'magnet_red' : 'magnet_blue'}
          repeat={rep}
          metalness={0.55}
          roughness={0.32}
          clearcoat={1}
          clearcoatRoughness={0.12}
          normalScale={0.35}
          envMapIntensity={1.1}
          transparent={xray}
          opacity={xray ? 0.22 : 1}
          depthWrite={!xray}
        />
      </RoundedBox>
      {letters &&
        [1, -1].map((s) => (
          <mesh key={s} position={[s * (len / 2 - ls * 0.62), H / 2 + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[ls, ls]} />
            <meshBasicMaterial map={poleLetter(s > 0 ? 'U' : 'S')} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        ))}
    </group>
  );
};

export const PotongLab: React.FC = () => {
  const n = useKutub((s) => s.pieces);
  const overlay = useUi((s) => s.fieldLines);
  const xray = useUi((s) => s.xray);
  const groups = useRef<Array<THREE.Group | null>>([]);
  const xs = useRef<number[]>(targets(n));
  const prevN = useRef(n);
  const blades = useRef<THREE.Group>(null);
  const anim = useRef({ t: 1, cuts: [] as number[] });
  const [cuts, setCuts] = useState<number[]>([]);
  const [settled, setSettled] = useState(true);
  const domains = useRef<THREE.InstancedMesh>(null);
  const domainsB = useRef<THREE.InstancedMesh>(null);

  // n changed: split every current piece in place, then animate apart
  useEffect(() => {
    const old = prevN.current;
    prevN.current = n;
    if (n > old) {
      const len = L / n;
      const next: number[] = [];
      for (let j = 0; j < n; j++) {
        const parent = Math.floor((j * old) / n);
        const per = n / old;
        const k = j % per;
        next.push((xs.current[parent] ?? 0) - L / old / 2 + len * (k + 0.5));
      }
      // new cut positions (between children of the same parent)
      const c: number[] = [];
      for (let j = 0; j < n - 1; j++) if (Math.floor((j * old) / n) === Math.floor(((j + 1) * old) / n)) c.push((next[j] + next[j + 1]) / 2);
      xs.current = next;
      anim.current = { t: 0, cuts: c };
      setCuts(c);
    } else {
      xs.current = targets(n).map((x) => x * 0.6);
      anim.current = { t: 1, cuts: [] };
      setCuts([]);
    }
    setSettled(false);
  }, [n]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.04);
    const a = anim.current;
    a.t = Math.min(1.6, a.t + dt / 0.9);
    // blades: down (0–0.35), up (0.35–0.7)
    if (blades.current) {
      const y = a.t < 0.35 ? 1 - a.t / 0.35 : a.t < 0.7 ? (a.t - 0.35) / 0.35 : 1;
      blades.current.position.y = Y - 0.17 + y * 1.1;
      blades.current.visible = a.t < 0.72;
    }
    const tg = targets(n);
    let moving = false;
    const k = 1 - Math.exp(-dt * 5);
    for (let i = 0; i < n; i++) {
      if (a.t > 0.45) {
        const d = tg[i] - xs.current[i];
        xs.current[i] += d * k;
        if (Math.abs(d) > 0.02) moving = true;
      } else moving = true;
      groups.current[i]?.position.set(xs.current[i], Y, 0);
    }
    if (!moving && !settled) setSettled(true);
    // aligned magnet elementer follow their piece
    if (xray && domains.current && domainsB.current) {
      const m = new THREE.Matrix4();
      const len = L / n;
      const per = Math.max(2, Math.round(DOM_N / n));
      let c = 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < per; j++)
          for (const [yy, zz] of [
            [-0.05, -0.1],
            [-0.05, 0.1],
            [0.05, 0],
            [-0.05, 0],
            [0.05, -0.1],
            [0.05, 0.1],
          ]) {
            m.makeTranslation(xs.current[i] - len / 2 + (len * (j + 0.5)) / per, Y + yy, zz);
            domains.current.setMatrixAt(c, m);
            domainsB.current.setMatrixAt(c, m);
            c++;
          }
      domains.current.count = c;
      domainsB.current.count = c;
      domains.current.instanceMatrix.needsUpdate = true;
      domainsB.current.instanceMatrix.needsUpdate = true;
    }
  });

  const pieces = useMemo(() => cutMagnet(L, n), [n]);
  const lines = useMemo(() => {
    if (!overlay || !settled) return [];
    const tg = targets(n);
    const poles: Pole[] = [];
    tg.forEach((x) => {
      const h = (L / n) * 0.45;
      poles.push({ p: [x + h, Y, 0], q: 0.7 }, { p: [x - h, Y, 0], q: -0.7 });
    });
    const f = polesField(poles);
    const out: THREE.Vector3[][] = [];
    const per = n === 1 ? 10 : n === 2 ? 7 : n === 4 ? 5 : 4;
    poles
      .filter((p) => p.q > 0)
      .forEach((pole) => {
        for (let k = 0; k < per; k++) {
          // seeds on the outward face of the U end only
          const a = -0.42 * Math.PI + (0.84 * Math.PI * (k + 0.5)) / per;
          const s: Vec3 = [pole.p[0] + Math.cos(a) * 0.06, Y, pole.p[2] + Math.sin(a) * 0.06];
          out.push(traceLine(f, s, { step: 0.03, maxSteps: 520, planeY: Y, stop: (p) => Math.abs(p.z) > 2.6 || Math.abs(p.x) > 5 || poles.some((q) => q.q < 0 && Math.hypot(p.x - q.p[0], p.z - q.p[2]) < 0.05) }));
        }
      });
    return out;
  }, [overlay, settled, n]);

  const domGeo = useMemo(() => {
    const s = (L / DOM_N) * 0.36;
    const h = new THREE.BoxGeometry(s, s * 0.5, s * 0.5);
    return { u: h.clone().translate(s / 2, 0, 0), s: h.clone().translate(-s / 2, 0, 0) };
  }, []);
  const maxDom = 180;

  return (
    <group>
      <SceneCamera target={[0, BENCH_TOP + 0.2, 0.25]} dir={[0.05, 0.7, 1]} fit={[n >= 8 ? 6.6 : n >= 4 ? 5.6 : 4.9, 2.0]} minDistance={2} maxDistance={18} />
      {pieces.map((p, i) => (
        <group key={`${n}-${i}`} ref={(el) => (groups.current[i] = el)} position={[xs.current[i] ?? p.x, Y, 0]}>
          <Piece len={p.length} red={p.x > 0} xray={xray} letters />
        </group>
      ))}
      <group ref={blades}>
        {cuts.map((x, i) => (
          <mesh key={i} position={[x, 0.25, 0]} castShadow>
            <boxGeometry args={[0.012, 0.5, W + 0.24]} />
            <PbrMaterial tex="steel" metalness={1} roughness={0.18} envMapIntensity={1.3} />
          </mesh>
        ))}
      </group>
      {xray && (
        <group>
          <instancedMesh ref={domains} args={[domGeo.u, undefined, maxDom]} frustumCulled={false} renderOrder={6}>
            <meshStandardMaterial color="#e0303f" emissive="#7f1d1d" emissiveIntensity={0.35} roughness={0.35} />
          </instancedMesh>
          <instancedMesh ref={domainsB} args={[domGeo.s, undefined, maxDom]} frustumCulled={false} renderOrder={6}>
            <meshStandardMaterial color="#2f5be0" emissive="#1e3a8a" emissiveIntensity={0.35} roughness={0.35} />
          </instancedMesh>
        </group>
      )}
      {overlay && <MergedLines lines={lines} radius={0.008} />}
      <Label3D
        position={[0, BENCH_TOP + 0.02, W / 2 + 0.55]}
        title={n === 1 ? 'Satu magnet batang' : `${n} potongan magnet`}
        sub={n === 1 ? 'tekan “Potong Magnet” di bawah' : 'setiap potongan tetap punya kutub U dan S'}
        side="center"
        color={n === 1 ? '#334155' : '#047857'}
      />
    </group>
  );
};
