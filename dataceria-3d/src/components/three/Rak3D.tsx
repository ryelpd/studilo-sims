import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { MATERIAL, geometri, type ModelId } from './model';
import { DIR, PITCH, meja } from './Panggung3D';
import { banyakSel, sel, TERBANG } from '../kit/data';
import { ISI } from '../kit/token';
import { NAMA, type KatId } from '../../math/data';
import type { Arah } from '../../store/labStore';

/* ============================================================================
 * The diagram as a real wooden rack. Its boxes use the same numbers as the
 * drawn diagram, and with an orthographic camera the rack seen exactly from
 * the front (turn 0) IS the picture diagram.
 * ========================================================================== */

/** Depth of the boards, in boxes. */
const DALAM = 0.8;
const PUSAT = { x: ISI.x + ISI.w / 2, y: 540 };
/** Rack-local position (units of 100) of an artboard point on its front. */
const lokal = (x: number, y: number): [number, number] => [(x - PUSAT.x) / 100, (PUSAT.y - y) / 100];
const condong = (yaw: number) => Math.min(0.3, Math.abs(yaw) * 0.36);
/** Artboard point where a front point of the rack is seen at turn `yaw`. */
export function terlihat(x: number, y: number, yaw: number) {
  const [X, Y] = lokal(x, y);
  const p = condong(yaw);
  return { x: PUSAT.x + X * Math.cos(yaw) * 100, y: PUSAT.y - (Y * Math.cos(p) + X * Math.sin(yaw) * Math.sin(p)) * 100 };
}

/** Group whose x / y are the screen's: something held up in front of the camera at (x, y). */
export const Depan: React.FC<{ x: number; y: number; children: React.ReactNode }> = ({ x, y, children }) => {
  const [a, b, c] = meja(x, y);
  return (
    <group position={[a + DIR.x * 9, b + DIR.y * 9, c + DIR.z * 9]} rotation={[-PITCH, 0, 0]}>
      {children}
    </group>
  );
};

const Papan: React.FC<{ s: [number, number, number]; p: [number, number, number]; m: THREE.Material }> = ({ s, p, m }) => (
  <mesh position={p} material={m} castShadow receiveShadow>
    <boxGeometry args={s} />
  </mesh>
);
const KAYU = new THREE.MeshStandardMaterial({ color: '#e3c08c', roughness: 0.62 });
const PUTIH = new THREE.MeshStandardMaterial({ color: '#fdf9f1', roughness: 0.85 });
const NYALA = new THREE.MeshStandardMaterial({ color: '#ffe08a', roughness: 0.8, emissive: '#ffd766', emissiveIntensity: 0.22 });

/** An object that pops into its box. */
const Isi: React.FC<{ id: ModelId; p: [number, number, number]; s: number; tunda: number; bayang?: boolean }> = ({ id, p, s, tunda, bayang = true }) => {
  const ref = useRef<THREE.Mesh>(null);
  const t = useRef(tunda ? -tunda : 1);
  const { invalidate } = useThree();
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, dt) => {
    if (!ref.current || t.current >= 1) return;
    t.current = Math.min(1, t.current + Math.min(dt, 0.05) * (t.current < 0 ? 1 : 4));
    const k = Math.max(0.001, t.current);
    ref.current.scale.setScalar(s * k * (1 + 0.25 * Math.sin(k * Math.PI)));
    invalidate();
  });
  return <mesh ref={ref} geometry={geometri(id)} material={MATERIAL} position={p} scale={tunda ? 0.001 : s} castShadow={bayang} receiveShadow={bayang} />;
};

/** A word on the rack (canvas texture, so it turns with the wood). */
const Kata: React.FC<{ text: string; p: [number, number, number]; h: number; rata: 'tengah' | 'kanan' }> = ({ text, p, h, rata }) => {
  const [tex, setTex] = useState<{ t: THREE.Texture; a: number } | null>(null);
  const { invalidate } = useThree();
  useEffect(() => {
    let live = true;
    const font = '700 64px "Google Sans", Arial, sans-serif';
    void (document.fonts?.load(font) ?? Promise.resolve()).catch(() => undefined).then(() => {
      if (!live) return;
      const c = document.createElement('canvas');
      const g = c.getContext('2d')!;
      g.font = font;
      c.width = Math.ceil(g.measureText(text).width) + 12;
      c.height = 84;
      g.font = font;
      g.textBaseline = 'middle';
      g.fillStyle = '#222120';
      g.fillText(text, 6, 44);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTex({ t, a: c.width / c.height });
      invalidate();
    });
    return () => {
      live = false;
    };
  }, [text, invalidate]);
  if (!tex) return null;
  const w = h * tex.a;
  return (
    <mesh position={[p[0] - (rata === 'kanan' ? w / 2 : 0), p[1], p[2]]}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={tex.t} transparent toneMapped={false} side={THREE.DoubleSide} />
    </mesh>
  );
};

/** Crown or star above / beside a row, slightly tipped so that its volume shows. */
export const Hiasan: React.FC<{ id: 'mahkota' | 'bintang'; x: number; y: number; z?: number; s: number }> = ({ id, x, y, z = 0, s }) => (
  <group position={[x, y - s * 0.42, z]} rotation={[id === 'mahkota' ? 0.42 : 0, id === 'mahkota' ? 0.2 : -0.35, 0]}>
    <Isi id={id} p={[0, 0, 0]} s={s} tunda={0.05} bayang={false} />
  </group>
);

export const Rak3D: React.FC<{ cats: KatId[]; counts: number[]; baru: number | null; arah: Arah; putar: number; lit: number[]; hitung: number; hias: Array<{ c: number; id: 'mahkota' | 'bintang' }> }> = ({ cats, counts, baru, arah, putar, lit, hitung, hias }) => {
  const g = useRef<THREE.Group>(null);
  const { invalidate } = useThree();
  const cur = useRef(putar);
  useEffect(() => invalidate(), [putar, lit, hitung, invalidate]);
  useFrame((_, raw) => {
    if (!g.current) return;
    const d = putar - cur.current;
    cur.current = Math.abs(d) < 0.002 ? putar : cur.current + d * Math.min(1, Math.min(raw, 0.05) * 9);
    g.current.rotation.set(condong(cur.current), cur.current, 0);
    if (cur.current !== putar) invalidate();
  });
  const n = cats.length;
  const R = banyakSel(counts);
  const tegak = arah === 'tegak';
  const before = (c: number) => counts.slice(0, c).reduce((a, b) => a + b, 0);
  const papan = useMemo(() => {
    const out: Array<{ s: [number, number, number]; p: [number, number, number] }> = [];
    const t = 0.035;
    for (let c = 0; c < n; c++) {
      const a = sel(n, R, arah, c, 0);
      const z = sel(n, R, arah, c, R - 1);
      const u = a.size / 100;
      const [ax, ay] = lokal(a.x, a.y);
      const [zx, zy] = lokal(z.x, z.y);
      const d = u * DALAM;
      const L = u * R + t;
      // boards carry the objects; thin battens at the back draw the boxes, so nothing hides behind a side wall
      for (let i = 0; i <= R; i++) out.push(tegak ? { s: [u + t, t, d], p: [ax, ay + (i - 0.5) * u, -d / 2] } : { s: [t, u, t], p: [ax + (i - 0.5) * u, ay, -d + t / 2] });
      for (const k of [-0.5, 0.5]) out.push(tegak ? { s: [t, L, t], p: [ax + k * u, (ay + zy) / 2, -d + t / 2] } : { s: [L, t, d], p: [(ax + zx) / 2, ay + k * u, -d / 2] });
    }
    return out;
  }, [n, R, arah, tegak]);

  return (
    <Depan x={PUSAT.x} y={PUSAT.y}>
      <group ref={g} rotation={[condong(putar), putar, 0]}>
        {papan.map((b, i) => (
          <Papan key={i} {...b} m={KAYU} />
        ))}
        {cats.map((k, c) => {
          const a = sel(n, R, arah, c, 0);
          const u = a.size / 100;
          const d = u * DALAM;
          const [lx, ly] = lokal(tegak ? a.x : ISI.x + 142, tegak ? a.y + a.size / 2 + 34 : a.y);
          return (
            <React.Fragment key={k}>
              {Array.from({ length: R }, (_, i) => {
                const q = sel(n, R, arah, c, i);
                const [x, y] = lokal(q.x, q.y);
                const on = i < counts[c] && lit.includes(c) && (!hitung || before(c) + i < hitung);
                return (
                  <React.Fragment key={i}>
                    <Papan s={[u, u, 0.02]} p={[x, y, -d]} m={on ? NYALA : PUTIH} />
                    {i < counts[c] && <Isi id={k} p={[x, y - u / 2 + 0.02, -d / 2]} s={u * 0.8} tunda={baru === c && i === counts[c] - 1 ? TERBANG : 0} />}
                  </React.Fragment>
                );
              })}
              <Kata text={NAMA[k]} p={[lx, ly, 0]} h={0.35} rata={tegak ? 'tengah' : 'kanan'} />
            </React.Fragment>
          );
        })}
        {hias.map(({ c, id }) => {
          const q = sel(n, R, arah, c, counts[c]);
          const [x, y] = lokal(q.x, q.y);
          return <Hiasan key={`${id}${c}`} id={id} x={x} y={y} z={(-q.size / 200) * DALAM} s={(q.size / 100) * 0.72} />;
        })}
      </group>
    </Depan>
  );
};
