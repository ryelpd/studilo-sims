import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
export const Tanda: React.FC<{ at: [number, number, number]; children?: string | number | Array<string | number>; kecil?: boolean; kuat?: boolean; warna?: string; /** hides the tag while false */ tampak?: React.RefObject<boolean>; /** a fraction 1/n instead of words */ pecah?: number; /** makes the tag itself a button for the finger */ onKetuk?: () => void }> = ({ at, children, kecil, kuat, warna, tampak, pecah, onKetuk }) => {
  const g = useRef<THREE.Group>(null);
  const el = useRef<HTMLDivElement | null>(null);
  const { gl, invalidate } = useThree();
  const teks = Array.isArray(children) ? children.join('') : String(children ?? '');
  const lebar = useRef(0);
  const tekan = useRef(onKetuk);
  tekan.current = onKetuk;
  useLayoutEffect(() => {
    const d = document.createElement('div');
    d.onclick = () => tekan.current?.();
    d.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;visibility:hidden';
    gl.domElement.parentElement!.appendChild(d);
    el.current = d;
    return () => d.remove();
  }, [gl]);
  useLayoutEffect(() => {
    el.current!.className = `tanda ${kecil ? 'tanda-kecil' : ''} ${kuat ? 'tanda-kuat' : ''}`;
    if (pecah) el.current!.innerHTML = `<span class="pecah"><b>1</b><b>${pecah}</b></span>`;
    else el.current!.textContent = teks;
    el.current!.style.color = warna ?? '';
    el.current!.style.pointerEvents = onKetuk ? 'auto' : 'none';
    el.current!.classList.toggle('tanda-tekan', !!onKetuk);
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

/** The sentence of the moment on a card that leans towards the child at the near edge of the table: nothing can stand in front of it. `baris` are smaller sentences in two columns. */
export const Papan: React.FC<{ z: number; w: number; judul: string; baris?: string[] }> = ({ z, w, judul, baris = [] }) => {
  const ada = baris.length > 0;
  const h = ada ? 0.92 + Math.ceil(baris.length / 2) * 0.46 : 1.12;
  const P = Math.min(140, 2048 / w);
  const tex = useKanvas(
    Math.round(w * P),
    Math.round(h * P),
    (g) => {
      const { width: W, height: H } = g.canvas;
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, H);
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      const muat = (t: string, x: number, y: number, s: number, font: string, max: number) => {
        g.font = `700 ${s * P}px ${font}`;
        const k = Math.min(1, max / g.measureText(t).width);
        g.font = `700 ${s * k * P}px ${font}`;
        g.fillText(t, x, y);
      };
      g.fillStyle = '#26477d';
      muat(judul, W / 2, (ada ? 0.5 : 0.6) * P, ada ? 0.54 : 0.68, 'Kalam, cursive', W - 1.5 * P);
      g.fillStyle = '#31302d';
      baris.forEach((t, i) => {
        const sendiri = i % 2 === 0 && i === baris.length - 1;
        muat(t, sendiri ? W / 2 : W * (i % 2 ? 0.745 : 0.255), (1.02 + Math.floor(i / 2) * 0.46) * P, 0.36, '"Google Sans", Arial, sans-serif', sendiri ? W * 0.5 : W * 0.46);
      });
    },
    [judul, baris.join('|')],
  );
  const th = 0.82;
  const color = MODULE[useUi((s) => s.activeModule)].tape;
  return (
    <group position={[0, 0.03 + (h / 2) * Math.sin(th), z - (h / 2) * Math.cos(th)]} rotation={[th, 0, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[w, 0.05, h]} />
        {[0, 1, 3, 4, 5].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color="#f1efe9" roughness={0.95} />)}
        <meshStandardMaterial attach="material-2" map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.14} roughness={0.95} envMapIntensity={0.55} />
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={ada ? [k * (w / 2 - 0.05), 0.03, -h / 2 + 0.05] : [k * (w / 2 + 0.12), 0.03, 0.06]} rotation={[-Math.PI / 2, 0, k * (ada ? -0.7 : -0.14)]}>
          <planeGeometry args={[1.1, 0.34]} />
          <meshStandardMaterial map={pita(color)} transparent roughness={0.8} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      ))}
    </group>
  );
};

/** Card that stands in front of a plate and shows 1/n, or a sign such as = or >. It pops up when `ada` becomes true. */
export const KartuPecah: React.FC<{ at: [number, number, number]; n?: number; tanda?: string; ada?: boolean; nyala?: string; s?: number }> = ({ at, n, tanda, ada = true, nyala = '#ffffff', s = 1 }) => {
  const g = useRef<THREE.Group>(null);
  const k = useRef(0);
  const invalidate = useThree((v) => v.invalidate);
  const [w, h] = tanda ? [1.1, 1.5] : [1.35, 1.75];
  const P = 150;
  const tex = useKanvas(Math.round(w * P), Math.round(h * P), (c) => {
    const { width: W, height: H } = c.canvas;
    c.fillStyle = nyala;
    c.fillRect(0, 0, W, H);
    c.fillStyle = '#26477d';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (tanda) {
      c.font = `700 ${1.15 * P}px "Google Sans", Arial, sans-serif`;
      return c.fillText(tanda, W / 2, H * 0.52);
    }
    c.font = `700 ${0.78 * P}px "Google Sans", Arial, sans-serif`;
    c.fillText('1', W / 2, H * 0.275);
    c.fillText(String(n), W / 2, H * 0.765);
    c.beginPath();
    c.roundRect(W * 0.2, H * 0.5 - 0.035 * P, W * 0.6, 0.07 * P, 0.035 * P);
    c.fill();
  }, [n, tanda, nyala]);
  useFrame((_, raw) => {
    const o = ada ? 1 : 0;
    if (k.current === o) return void (g.current!.visible = o > 0);
    k.current = Math.max(0, Math.min(1, k.current + ((ada ? 1 : -1.6) * Math.min(raw, 0.04)) / 0.42));
    const u = k.current;
    const e = ada ? 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2 : u * u;
    g.current!.visible = u > 0.01;
    g.current!.scale.setScalar(s * Math.max(0.01, e));
    invalidate();
  });
  const th = 0.86;
  return (
    <group ref={g} position={[at[0], at[1] + 0.03, at[2]]} scale={0.01} visible={false}>
      <group position={[0, (h / 2) * Math.sin(th), -(h / 2) * Math.cos(th)]} rotation={[th, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[w, 0.05, h]} />
          {[0, 1, 3, 4, 5].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color="#f1efe9" roughness={0.95} />)}
          <meshStandardMaterial attach="material-2" map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.16} roughness={0.95} envMapIntensity={0.55} />
        </mesh>
      </group>
    </group>
  );
};
