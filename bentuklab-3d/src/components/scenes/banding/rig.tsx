import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { fitDistance } from '../../../math/banding';
import type { SolidId, StickerId } from '../../../math/solids';

/* ============================================================================
 * Shared bits of the Modul 2 3D scenes: a smooth camera rig that frames a
 * box of content for any canvas size, and a warm wood-grain material for
 * boards, turntables and the tray (simple boxes with a nice material).
 * ========================================================================== */

export interface Shot {
  /** point to look at */
  target: [number, number, number];
  /** degrees above the table (0 = table level, 90 = from above) */
  elev: number;
  /** degrees round the y axis (0 = from the front) */
  azim?: number;
  /** half width / half height of the content to frame (world units) */
  halfW: number;
  halfH: number;
  /** move the framed content down by this fraction of the view height */
  shiftY?: number;
  /** lens angle (default 30); a narrow lens looks almost flat from above */
  fov?: number;
}

const FOV = 30;


/** Camera that glides to `shot` and keeps it framed when the canvas resizes. */
export const CameraRig: React.FC<{ shot: Shot; speed?: number }> = ({ shot, speed = 3.2 }) => {
  const { camera, size } = useThree();
  const cur = useRef<{ t: THREE.Vector3; elev: number; azim: number; dist: number; shift: number; fov: number } | null>(null);
  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const fov = shot.fov ?? FOV;
    const dist = fitDistance(shot.halfW, shot.halfH, fov, aspect) + Math.max(shot.halfW, shot.halfH) * 0.12;
    const want = { t: new THREE.Vector3(...shot.target), elev: shot.elev, azim: shot.azim ?? 0, dist, shift: shot.shiftY ?? 0, fov };
    if (!cur.current) cur.current = { t: want.t.clone(), elev: want.elev, azim: want.azim, dist: want.dist, shift: want.shift, fov };
    const c = cur.current;
    const k = 1 - Math.exp(-speed * Math.min(dt, 0.05));
    c.t.lerp(want.t, k);
    c.elev += (want.elev - c.elev) * k;
    c.azim += (want.azim - c.azim) * k;
    c.dist += (want.dist - c.dist) * k;
    c.shift += (want.shift - c.shift) * k;
    c.fov += (want.fov - c.fov) * k;
    if (Math.abs(cam.fov - c.fov) > 0.001) {
      cam.fov = c.fov;
      cam.updateProjectionMatrix();
    }
    if (Math.abs(c.shift) > 0.001) cam.setViewOffset(size.width, size.height, 0, -c.shift * size.height, size.width, size.height);
    else if (cam.view) cam.clearViewOffset();
    const e = (c.elev * Math.PI) / 180;
    const a = (c.azim * Math.PI) / 180;
    cam.position.set(c.t.x + Math.sin(a) * Math.cos(e) * c.dist, c.t.y + Math.sin(e) * c.dist, c.t.z + Math.cos(a) * Math.cos(e) * c.dist);
    // from straight above keep "up" toward the back of the table
    cam.up.set(0, 1, 0);
    if (c.elev > 85) cam.up.set(0, 0, -1);
    cam.lookAt(c.t);
  });
  return null;
};

let woodCache: THREE.CanvasTexture | null = null;

/** Procedural light-oak grain (canvas texture, made once). */
export function woodTexture(): THREE.CanvasTexture {
  if (woodCache) return woodCache;
  const W = 512;
  const H = 128;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#e2bf8f');
  grad.addColorStop(0.5, '#d8b080');
  grad.addColorStop(1, '#e0bb8a');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 46; i++) {
    const y0 = rnd() * H;
    const amp = 1.5 + rnd() * 4;
    const f = 0.004 + rnd() * 0.01;
    const ph = rnd() * 6;
    g.strokeStyle = `rgba(${120 + rnd() * 30}, ${78 + rnd() * 20}, ${40}, ${0.08 + rnd() * 0.16})`;
    g.lineWidth = 0.6 + rnd() * 1.6;
    g.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1 + ph) * amp * 0.3;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
  // a couple of soft knots
  for (let i = 0; i < 2; i++) {
    const x = 80 + rnd() * (W - 160);
    const y = 20 + rnd() * (H - 40);
    const rg = g.createRadialGradient(x, y, 1, x, y, 14);
    rg.addColorStop(0, 'rgba(120,74,36,0.35)');
    rg.addColorStop(1, 'rgba(120,74,36,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.ellipse(x, y, 16, 7, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  woodCache = t;
  return t;
}

/** Wood material; `repeat` scales the grain on long boards. */
export const Wood: React.FC<{ repeat?: [number, number]; tint?: string; rot?: number }> = ({ repeat = [1, 1], tint = '#ffffff', rot = 0 }) => {
  const map = useMemo(() => {
    const t = woodTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(repeat[0], repeat[1]);
    t.rotation = rot;
    return t;
  }, [repeat[0], repeat[1], rot]); // eslint-disable-line react-hooks/exhaustive-deps
  return <meshStandardMaterial map={map} color={tint} roughness={0.62} metalness={0} />;
};

/** Paper: matte white with a hint of warmth. */
export const PaperMat: React.FC<{ color?: string }> = ({ color = '#fbfaf7' }) => <meshStandardMaterial color={color} roughness={0.92} metalness={0} />;

/** Which everyday sticker to show for a solid on the result cards. */
export const STICKER_OF: Record<SolidId, StickerId> = {
  bola: 'bola_sepak',
  tabung: 'kaleng',
  kerucut: 'topi_ultah',
  kubus: 'dadu',
  balok: 'kotak_susu',
  limas_segitiga: 'dadu_limas',
  limas_segiempat: 'piramida',
  limas_segilima: 'maskot',
  limas_segienam: 'atap_gazebo',
};

/**
 * drei <Html> that mounts one frame later: an Html mounted in the same
 * commit as the canvas can lose its content when the event target connects.
 */
export const Label: React.FC<React.ComponentProps<typeof Html>> = (props) => {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOk(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return ok ? <Html {...props} /> : null;
};

let blobTex: THREE.CanvasTexture | null = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const rg = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  rg.addColorStop(0, 'rgba(59,42,20,0.55)');
  rg.addColorStop(0.6, 'rgba(59,42,20,0.2)');
  rg.addColorStop(1, 'rgba(59,42,20,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 64, 64);
  blobTex = new THREE.CanvasTexture(cv);
  return blobTex;
}

/** Soft round contact shadow (a transparent disk) for moving solids. */
export const Blob = React.forwardRef<THREE.Mesh, { r: number }>(({ r }, ref) => (
  <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
    <planeGeometry args={[r * 2.6, r * 2.6]} />
    <meshBasicMaterial map={blobTexture()} transparent depthWrite={false} />
  </mesh>
));
Blob.displayName = 'Blob';
