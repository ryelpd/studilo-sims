import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { MODULE, useUi } from '../../store/uiStore';

/* Paper on the 3D table: taped sheets with a handwritten title, number chips, tags. */

function kanvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}
/** Canvas texture that is drawn again when the fonts have arrived. */
export function useKanvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, deps: unknown[]) {
  const [siap, setSiap] = useState(false);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    void Promise.all([document.fonts?.load('700 40px Kalam'), document.fonts?.load('700 40px "Google Sans"')])
      .catch(() => undefined)
      .then(() => {
        setSiap(true);
        invalidate();
      });
  }, [invalidate]);
  const t = useMemo(() => kanvas(w, h, draw), [w, h, siap, ...deps]); // eslint-disable-line
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

const pitaTex = new Map<string, THREE.CanvasTexture>();
function pita(color: string) {
  let t = pitaTex.get(color);
  if (!t)
    pitaTex.set(
      color,
      (t = kanvas(256, 64, (g) => {
        g.beginPath();
        g.moveTo(6, 0);
        g.lineTo(250, 0);
        for (let i = 1; i <= 6; i++) g.lineTo(i % 2 ? 244 : 252, (64 * i) / 6);
        g.lineTo(4, 64);
        for (let i = 5; i >= 0; i--) g.lineTo(i % 2 ? 12 : 4, (64 * i) / 6);
        g.clip();
        g.globalAlpha = 0.9;
        g.fillStyle = color;
        g.fillRect(0, 0, 256, 64);
        g.globalAlpha = 0.25;
        g.fillStyle = '#fff';
        for (let x = 0; x < 256; x += 22) g.fillRect(x, 0, 11, 64);
      })),
    );
  return t;
}
/** A strip of washi tape in the module's colour, lying flat at (x, y, z). */
export const Pita: React.FC<{ x: number; z: number; y?: number; putar?: number; w?: number }> = ({ x, z, y = 0.05, putar = 0, w = 1.9 }) => {
  const color = MODULE[useUi((s) => s.activeModule)].tape;
  return (
    <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, putar]} receiveShadow>
      <planeGeometry args={[w, 0.48]} />
      <meshStandardMaterial map={pita(color)} transparent roughness={0.8} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </mesh>
  );
};

/** A white sheet taped to the table; `judul` is written by hand along its far edge, or its near edge (`bawah`) where things stand on it. */
export const Kertas: React.FC<{ x?: number; z?: number; w: number; d: number; judul?: string; catatan?: string; bawah?: boolean; titik?: number; titikX?: number; titikZ?: number; biru?: boolean; pita?: 'sudut' | 'tengah' | 'tanpa' }> = ({ x = 0, z = 0, w, d, judul, catatan, bawah, titik, titikX = 0, titikZ = 0, biru, pita: rekat = 'sudut' }) => {
  const P = Math.min(140, 2048 / w);
  const tex = useKanvas(
    Math.round(w * P),
    Math.round(d * P),
    (g) => {
      const { width: W, height: H } = g.canvas;
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, H);
      // faint fibres
      for (let i = 0; i < 900; i++) {
        g.fillStyle = i % 2 ? 'rgba(120,105,80,0.05)' : 'rgba(255,255,255,0.7)';
        g.fillRect(((i * 7919) % 9973) * (W / 9973), ((i * 6101) % 9967) * (H / 9967), 1 + (i % 4), 1);
      }
      if (biru) {
        g.fillStyle = '#e6eef8';
        g.fillRect(0.3 * P, 0.3 * P, W - 0.6 * P, H - 0.6 * P);
      }
      if (titik) {
        g.fillStyle = biru ? '#9db8d8' : '#b3b9c2';
        const [a, b] = [Math.ceil(w / titik), Math.ceil(d / titik)];
        for (let i = -a; i <= a; i++)
          for (let j = -b; j <= b; j++) {
            const v = d / 2 + titikZ + j * titik;
            const u = w / 2 + titikX + i * titik;
            if (v < 1.25 || v > d - 0.4 || u < 0.55 || u > w - 0.55) continue;
            g.beginPath();
            g.arc(u * P, v * P, 0.055 * P, 0, 7);
            g.fill();
          }
      }
      g.textBaseline = 'middle';
      const y = bawah ? H - 0.6 * P : 0.68 * P;
      g.fillStyle = '#222120';
      g.font = `700 ${0.62 * P}px Kalam, cursive`;
      if (judul) g.fillText(judul, 0.62 * P, y);
      if (catatan) {
        g.fillStyle = '#6b6862';
        g.textAlign = 'right';
        g.font = `600 ${0.36 * P}px "Google Sans", Arial, sans-serif`;
        g.fillText(catatan, W - 0.62 * P, y);
      }
    },
    [judul, catatan, bawah, titik, titikX, titikZ, biru],
  );
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.04, d]} />
        {[0, 1, 3, 4, 5].map((i) => (
          <meshStandardMaterial key={i} attach={`material-${i}`} color="#f1efe9" roughness={0.95} />
        ))}
        <meshStandardMaterial attach="material-2" map={tex} emissive="#c9dcf2" emissiveMap={tex} emissiveIntensity={0.16} roughness={0.95} envMapIntensity={0.55} />
      </mesh>
      {rekat === 'sudut' && <Pita x={-w / 2 + 0.1} z={-d / 2 + 0.1} putar={0.72} />}
      {rekat === 'sudut' && <Pita x={w / 2 - 0.1} z={-d / 2 + 0.1} putar={-0.72} />}
      {rekat === 'tengah' && <Pita x={0} z={-d / 2 + 0.02} />}
    </group>
  );
};

/** Small paper tag that floats above a 3D point and always faces the reader (one plain DOM node). */
const titik = new THREE.Vector3();
export const Tanda: React.FC<{ at: [number, number, number]; children: string | number | Array<string | number>; kecil?: boolean; kuat?: boolean; warna?: string; /** hides the tag while false */ tampak?: React.RefObject<boolean> }> = ({ at, children, kecil, kuat, warna, tampak }) => {
  const g = useRef<THREE.Group>(null);
  const el = useRef<HTMLDivElement | null>(null);
  const { gl, invalidate } = useThree();
  const teks = Array.isArray(children) ? children.join('') : String(children);
  const lebar = useRef(0);
  useLayoutEffect(() => {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;visibility:hidden';
    gl.domElement.parentElement!.appendChild(d);
    el.current = d;
    return () => d.remove();
  }, [gl]);
  useLayoutEffect(() => {
    el.current!.className = `tanda ${kecil ? 'tanda-kecil' : ''} ${kuat ? 'tanda-kuat' : ''}`;
    el.current!.textContent = teks;
    el.current!.style.color = warna ?? '';
    el.current!.style.zIndex = kuat ? '2' : '1';
    lebar.current = el.current!.offsetWidth / 2 + 8;
    invalidate();
  });
  useFrame(({ camera, size }) => {
    if (!g.current || !el.current) return;
    g.current.getWorldPosition(titik).project(camera);
    el.current.style.visibility = titik.z < 1 && tampak?.current !== false ? 'visible' : 'hidden';
    el.current.style.transform = `translate(-50%, -50%) translate(${Math.max(lebar.current, Math.min(size.width - lebar.current, ((titik.x + 1) / 2) * size.width)).toFixed(1)}px, ${(((1 - titik.y) / 2) * size.height).toFixed(1)}px)`;
  });
  return <group ref={g} position={at} />;
};

const angkaTex = new Map<string, THREE.CanvasTexture>();
/** Number printed on a tile (white disc or plain ink). */
export function angka(n: number | string, polos = false) {
  const key = `${n}${polos}`;
  let t = angkaTex.get(key);
  if (!t)
    angkaTex.set(
      key,
      (t = kanvas(96, 96, (g) => {
        if (!polos) {
          g.fillStyle = 'rgba(255,255,255,0.94)';
          g.beginPath();
          g.arc(48, 48, 44, 0, 7);
          g.fill();
        }
        g.fillStyle = '#26477d';
        g.font = `700 ${String(n).length > 2 ? 42 : 54}px "Google Sans", Arial, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(String(n), 48, 52);
      })),
    );
  return t;
}
export const Angka: React.FC<{ n: number | string; x: number; y: number; z: number; s: number; polos?: boolean }> = ({ n, x, y, z, s, polos }) => (
  <mesh position={[x, y, z]} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[s, s]} />
    <meshBasicMaterial map={angka(n, polos)} transparent depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-3} />
  </mesh>
);

/** Children fall the last bit onto the table when they appear. */
export const Jatuh: React.FC<{ dari?: number; children: React.ReactNode }> = ({ dari = 1.4, children }) => {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, dt) => {
    if (!g.current) return;
    // also when done: R3F applies the JSX props again when a sorted list moves its children
    const gerak = t.current < 1;
    t.current = Math.min(1, t.current + Math.min(dt, 0.05) / 0.26);
    const k = 1 - t.current;
    g.current.position.y = dari * k * k;
    g.current.rotation.x = 0.25 * k;
    if (gerak) invalidate();
  });
  return (
    <group ref={g} position={[0, dari, 0]}>
      {children}
    </group>
  );
};

/** Set inside a standing board (`Berdiri`): the group whose page the children lie on. */
export const PapanCtx = createContext<React.RefObject<THREE.Group | null> | null>(null);
/** Are the data shown as solid things here? */
export const useTiga = () => useContext(PapanCtx) !== null;
/** Drag something over the table, or over a standing board: positions are where the pointer meets the plane at height y of that page. */
export function useSeret(y: number, onDrop: (x: number, z: number, geser: boolean) => void) {
  const { camera, gl, controls, invalidate } = useThree();
  const papan = useContext(PapanCtx);
  const [pos, setPos] = useState<{ x: number; z: number } | null>(null);
  const drop = useRef(onDrop);
  drop.current = onDrop;
  const mulai = (e: { stopPropagation: () => void; nativeEvent: PointerEvent }, onMove?: (x: number, z: number) => void) => {
    e.stopPropagation();
    const id = e.nativeEvent.pointerId;
    const s = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY, geser: false };
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y);
    const g = papan?.current;
    if (g) plane.applyMatrix4(g.matrixWorld);
    const titik = (ev: PointerEvent) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
      const p = ray.ray.intersectPlane(plane, new THREE.Vector3()) ?? new THREE.Vector3(99, 0, 99);
      return g ? g.worldToLocal(p) : p;
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      if (!s.geser && Math.hypot(ev.clientX - s.x, ev.clientY - s.y) < 7) return;
      s.geser = true;
      const p = titik(ev);
      setPos({ x: p.x, z: p.z });
      onMove?.(p.x, p.z);
      invalidate();
    };
    const selesai = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', selesai);
      window.removeEventListener('pointercancel', selesai);
      if (ctl) ctl.enabled = true;
      setPos(null);
      invalidate();
      if (ev.type === 'pointercancel') return;
      const p = titik(ev);
      drop.current(p.x, p.z, s.geser);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', selesai);
    window.addEventListener('pointercancel', selesai);
  };
  return { pos, mulai };
}
/** Pointer handlers for something that can be tapped (ignores the end of a camera drag). */
export const ketukan = (fn: (e: { point: THREE.Vector3 }) => void) => ({
  onClick: (e: { delta: number; stopPropagation: () => void; point: THREE.Vector3 }) => {
    if (e.delta > 7) return;
    e.stopPropagation();
    fn(e);
  },
  onPointerOver: () => (document.body.style.cursor = 'pointer'),
  onPointerOut: () => (document.body.style.cursor = ''),
});
