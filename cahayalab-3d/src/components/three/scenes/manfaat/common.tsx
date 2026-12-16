import React, { useMemo, useRef } from 'react';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import { RoundedBox, useFBO } from '@react-three/drei';
import * as THREE from 'three';
import { RealEye } from '../../kit/eye';
import { PbrMaterial } from '../../textures';

/* Shared bits of the Modul 4 stations: live cameras rendered into textures
 * (road mirror, magnifying glass), a toy eyeball and toy cars. */

/* Live views mirrored into the HUD (e.g. "Pandangan lewat lup"): one 2D canvas per key. */
const liveHuds = new Map<string, HTMLCanvasElement>();
export function liveHudCanvas(key: string) {
  let c = liveHuds.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = c.height = 256;
    liveHuds.set(key, c);
  }
  return c;
}

/**
 * Renders the scene from an extra camera into a square texture every frame.
 * `update` places the camera; `hide` is made invisible while rendering (so a
 * mirror or a lens never sees itself). With `hud` the picture is also copied
 * (every 4th frame, optionally turned upside down) into liveHudCanvas(key).
 */
export function useLiveView(
  res: number,
  update: (cam: THREE.PerspectiveCamera) => void,
  hide?: React.RefObject<THREE.Object3D | null>,
  hud?: { key: string; rotate?: boolean },
) {
  const fbo = useFBO(res, res, { colorSpace: THREE.SRGBColorSpace, samples: 4, type: THREE.UnsignedByteType });
  const cam = useMemo(() => new THREE.PerspectiveCamera(40, 1, 0.01, 40), []);
  const upd = useRef(update);
  upd.current = update;
  const hudRef = useRef(hud);
  hudRef.current = hud;
  const copy = useMemo(() => ({ frame: 0, buf: new Uint8Array(0), tmp: null as HTMLCanvasElement | null }), []);
  useFrame(({ gl, scene }) => {
    upd.current(cam);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const h = hide?.current;
    const was = h ? h.visible : true;
    if (h) h.visible = false;
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(fbo);
    gl.render(scene, cam);
    gl.setRenderTarget(prev);
    if (h) h.visible = was;
    const hd = hudRef.current;
    if (hd && (copy.frame++ & 3) === 0) {
      const w = fbo.width;
      const hh = fbo.height;
      if (copy.buf.length !== w * hh * 4) copy.buf = new Uint8Array(w * hh * 4);
      gl.readRenderTargetPixels(fbo, 0, 0, w, hh, copy.buf);
      if (!copy.tmp) copy.tmp = document.createElement('canvas');
      const t = copy.tmp;
      if (t.width !== w || t.height !== hh) {
        t.width = w;
        t.height = hh;
      }
      const tctx = t.getContext('2d')!;
      const img = tctx.createImageData(w, hh);
      const row = w * 4;
      for (let y = 0; y < hh; y++) img.data.set(copy.buf.subarray((hh - 1 - y) * row, (hh - y) * row), y * row);
      for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
      tctx.putImageData(img, 0, 0);
      const out = liveHudCanvas(hd.key);
      const ctx = out.getContext('2d')!;
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (hd.rotate) {
        ctx.translate(out.width, out.height);
        ctx.rotate(Math.PI);
      }
      ctx.drawImage(t, 0, 0, out.width, out.height);
      ctx.restore();
    }
  });
  return fbo;
}

/** Disc geometry (radius r, facing +Z) whose UVs map a square view onto it; `mirror` flips left-right. */
export function viewDisc(r: number, dome = 0, mirror = false) {
  let g: THREE.BufferGeometry;
  if (dome > 0) {
    // spherical cap (convex), apex towards +Z
    const R = r / Math.sin(dome);
    g = new THREE.SphereGeometry(R, 40, 12, 0, Math.PI * 2, 0, dome);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, -R * Math.cos(dome));
  } else g = new THREE.CircleGeometry(r, 48);
  const pos = g.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv[i * 2] = 0.5 + ((mirror ? -x : x) / r) * 0.5;
    uv[i * 2 + 1] = 0.5 + (y / r) * 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Realistic model eye (OptikaLab textures) looking along local +X; `glow` lights the iris. */
export const Eyeball: React.FC<{ glow?: number; stand?: number } & ThreeElements['group']> = ({ glow = 0, stand = 0, ...rest }) => (
  <group {...rest}>
    <RealEye r={0.026} glow={glow} />
    {stand > 0 && (
      <mesh position={[0, -stand / 2 - 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.006, 0.014, stand, 12]} />
        <PbrMaterial tex="painted_wood" color="#64748b" roughness={0.5} />
      </mesh>
    )}
  </group>
);

/** Toy car (length ≈ 0.13) facing local +Z, wheels on y = 0. */
export const ToyCar: React.FC<{ color: string; cabin?: string } & ThreeElements['group']> = ({ color, cabin = '#e0f2fe', ...rest }) => {
  const wheels = useRef<THREE.InstancedMesh>(null);
  const wheelGeo = useMemo(() => new THREE.CylinderGeometry(0.014, 0.014, 0.012, 18).rotateZ(Math.PI / 2), []);
  React.useLayoutEffect(() => {
    const m = wheels.current;
    if (!m) return;
    const o = new THREE.Object3D();
    [
      [-0.034, 0.042],
      [0.034, 0.042],
      [-0.034, -0.042],
      [0.034, -0.042],
    ].forEach(([x, z], i) => {
      o.position.set(x, 0.014, z);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <group {...rest}>
      <RoundedBox args={[0.064, 0.028, 0.13]} radius={0.01} smoothness={3} position={[0, 0.03, 0]} castShadow>
        <PbrMaterial tex="toy_plastic" color={color} roughness={0.3} clearcoat={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.054, 0.026, 0.062]} radius={0.01} smoothness={3} position={[0, 0.054, -0.008]} castShadow>
        <meshPhysicalMaterial color={cabin} roughness={0.08} metalness={0.1} clearcoat={1} />
      </RoundedBox>
      <instancedMesh ref={wheels} args={[wheelGeo, undefined, 4]} castShadow>
        <PbrMaterial tex="rubber_grip" color="#334155" roughness={0.8} />
      </instancedMesh>
    </group>
  );
};
