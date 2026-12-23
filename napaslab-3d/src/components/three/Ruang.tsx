import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, advance, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, useTexture } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { MODULE, setUi, useUi, type Pandang } from '../../store/uiStore';

/* ============================================================================
 * The lab room: OptikaLab's oak table on its steel frame, the studio light and
 * the grey backdrop, with the table top at y = 0. Drawn on demand, so the
 * device rests while nothing moves.
 * ========================================================================== */

export interface Bingkai {
  /** size of the scene that must stay in view, and its centre */
  w: number;
  h: number;
  at: [number, number, number];
  /** direction of the default view */
  iso: [number, number, number];
  /** size and centre for the view from the side */
  samping?: { w: number; at: [number, number, number] };
}
export const INSPECTOR_PX = 334;
const [TOP_PX, TOP2_PX] = [94, 166];
const DOCK_PX = 104;
const FOV = 30;
const BACKGROUND = '#dad7d2';

/** The part of the window that no panel covers. */
function useBidang() {
  const { size } = useThree();
  const hud = useUi((s) => s.showHud);
  const buku = useUi((s) => s.inspectorOpen);
  const kanan = hud && buku && size.width > 860 ? INSPECTOR_PX : 0;
  const dua = useUi((s) => MODULE[s.activeModule].subs.length > 1);
  const atas = hud ? (dua ? TOP2_PX : TOP_PX) : 20;
  const bawah = hud ? DOCK_PX : 20;
  return useMemo(() => ({ W: size.width, H: size.height, kanan, atas, bawah }), [size.width, size.height, kanan, atas, bawah]);
}

/* Anti-flip (PRD §2): around every preset the child can only look 15 degrees to either side, so left
   and right never change places. The limits are off while the camera flies from one preset to another. */
const DARI_ATAS: [number, number, number] = [0, 0, 0];
const GESER = THREE.MathUtils.degToRad(15);
function lepas(c: OrbitControlsImpl) {
  c.enableRotate = false;
  c.minAzimuthAngle = -Infinity;
  c.maxAzimuthAngle = Infinity;
  c.minPolarAngle = 0;
  c.maxPolarAngle = Math.PI / 2;
}
function kunci(c: OrbitControlsImpl, pandang: Pandang) {
  const th = pandang === 'samping' ? Math.PI / 2 : 0;
  c.enableRotate = true;
  c.minAzimuthAngle = th - GESER;
  c.maxAzimuthAngle = th + GESER;
  c.minPolarAngle = pandang === 'atas' ? 0 : THREE.MathUtils.degToRad(35);
  c.maxPolarAngle = THREE.MathUtils.degToRad(pandang === 'atas' ? 20 : pandang === 'samping' ? 80 : 74);
}

const Kamera: React.FC<{ bingkai: Bingkai }> = ({ bingkai }) => {
  const pandang = useUi((s) => s.pandang);
  const no = useUi((s) => s.pandangNo);
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, invalidate } = useThree();
  const f = useBidang();
  const go = useRef<{ p: THREE.Vector3; t: THREE.Vector3 } | null>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    // the free area is not centred in the window: slide the picture instead of turning the camera
    (camera as THREE.PerspectiveCamera).setViewOffset(f.W, f.H, f.kanan / 2, (f.bawah - f.atas) / 2, f.W, f.H);
    invalidate();
  }, [camera, f, invalidate]);

  const { iso } = bingkai;
  // from above the whole depth of the table must fit
  const h = pandang === 'atas' ? 12.6 : bingkai.h;
  const sisi = pandang === 'samping' ? bingkai.samping : undefined;
  const w = sisi?.w ?? bingkai.w;
  const at = sisi?.at ?? (pandang === 'atas' ? DARI_ATAS : bingkai.at);
  useEffect(() => {
    const dir: Record<Pandang, [number, number, number]> = { depan: iso, atas: [0, 16, 0.2], samping: [16, 5.2, 0.01] };
    const t = new THREE.Vector3(...at);
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const [bw, bh] = [w, h];
    const d = Math.max((bh / 2 / tan) * (f.H / (f.H - f.atas - f.bawah)), (bw / 2 / tan) * (f.H / (f.W - f.kanan))) * 1.04;
    go.current = { p: new THREE.Vector3(...dir[pandang]).normalize().multiplyScalar(d).add(t), t };
    if (first.current && controls.current) {
      first.current = false;
      camera.position.copy(go.current.p);
      controls.current.target.copy(t);
      controls.current.update();
      go.current = null;
      kunci(controls.current, pandang);
    } else if (controls.current) lepas(controls.current);
    invalidate();
    // the numbers of `bingkai` decide, not the object
  }, [pandang, no, f, w, h, ...at, ...iso]); // eslint-disable-line

  useFrame((_, dt) => {
    if (!go.current || !controls.current) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 6);
    // turn around the target, so every preset ends square to the table
    const { p, t } = go.current;
    const now = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.current.target));
    const end = new THREE.Spherical().setFromVector3(p.clone().sub(t));
    if (now.phi < 0.01) now.theta = end.theta;
    const sisa = Math.abs(end.theta - now.theta) + Math.abs(end.phi - now.phi) + Math.abs(end.radius - now.radius) / end.radius + controls.current.target.distanceTo(t) / end.radius;
    now.set(now.radius + (end.radius - now.radius) * k, now.phi + (end.phi - now.phi) * k, now.theta + (end.theta - now.theta) * k);
    controls.current.target.lerp(t, k);
    camera.position.setFromSpherical(now).add(controls.current.target);
    controls.current.update();
    if (sisa < 0.002) {
      go.current = null;
      kunci(controls.current, pandang);
    }
    invalidate();
  });
  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.1} enablePan={false} minDistance={6} maxDistance={70}  />;
};

const Studio: React.FC = () => (
  <Environment resolution={256} frames={1} environmentIntensity={1}>
    <mesh scale={60}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshBasicMaterial color="#3d3b38" side={THREE.BackSide} />
    </mesh>
    <Lightformer form="rect" intensity={4} color="#ffffff" position={[0, 9, -9]} rotation={[Math.PI / 2 + 0.6, 0, 0]} scale={[20, 7, 1]} />
    <Lightformer form="rect" intensity={8} color="#eef6ff" position={[-10, 3, 5]} rotation={[0, Math.PI / 2.6, 0]} scale={[1.6, 12, 1]} />
    <Lightformer form="rect" intensity={6} color="#fff2e0" position={[10, 3, -4]} rotation={[0, -Math.PI / 1.6, 0]} scale={[1.6, 12, 1]} />
    <Lightformer form="rect" intensity={5} color="#ffffff" position={[-4, 4, -12]} scale={[3, 8, 1]} />
    <Lightformer form="rect" intensity={5} color="#ffffff" position={[6, 4, -12]} scale={[3, 8, 1]} />
    <Lightformer form="rect" intensity={1.6} color="#ffffff" position={[0, 3, 15]} scale={[18, 5, 1]} />
    <Lightformer form="rect" intensity={0.8} color="#d5dbe2" position={[0, -8, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[40, 40, 1]} />
  </Environment>
);

export const TABLE_W = 26;
export const TABLE_D = 12;
const TOP_T = 0.4;
const TABLE_H = 15;
/** Oak texture of OptikaLab's table; also used for other wooden things. */
export function useKayu(rx: number, ry: number) {
  const src = useTexture(`${import.meta.env.BASE_URL}textures/wood-rough.webp`);
  const kayu = useMemo(() => {
    const t = src.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [src, rx, ry]);
  useEffect(() => () => kayu.dispose(), [kayu]);
  return kayu;
}
const Meja: React.FC = () => {
  const kayu = useKayu(3, 1.4);
  const inset = 0.9;
  const kaki = TABLE_H - TOP_T;
  const besi = <meshStandardMaterial color="#3b3f45" roughness={0.6} metalness={0.35} />;
  return (
    <group>
      <mesh position={[0, -TOP_T / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[TABLE_W, TOP_T, TABLE_D]} />
        {[0, 1, 3, 4, 5].map((i) => (
          <meshStandardMaterial key={i} attach={`material-${i}`} color={i === 3 ? '#4a3726' : '#5a4330'} roughness={0.78} />
        ))}
        <meshStandardMaterial attach="material-2" map={kayu} roughness={0.8} metalness={0} envMapIntensity={0.6} />
      </mesh>
      {[-1, 1].map((s) => (
        <React.Fragment key={s}>
          <mesh position={[0, -TOP_T - 0.55, s * (TABLE_D / 2 - inset)]} castShadow>
            <boxGeometry args={[TABLE_W - inset * 2, 1.1, 0.15]} />
            {besi}
          </mesh>
          <mesh position={[s * (TABLE_W / 2 - inset), -TOP_T - 0.55, 0]} castShadow>
            <boxGeometry args={[0.15, 1.1, TABLE_D - inset * 2]} />
            {besi}
          </mesh>
          {[-1, 1].map((z) => (
            <mesh key={z} position={[s * (TABLE_W / 2 - inset), -TOP_T - kaki / 2, z * (TABLE_D / 2 - inset)]} castShadow receiveShadow>
              <boxGeometry args={[0.6, kaki, 0.6]} />
              {besi}
            </mesh>
          ))}
        </React.Fragment>
      ))}
      <mesh position={[0, -TABLE_H, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[240, 240]} />
        <meshStandardMaterial color="#cdc9c3" roughness={0.95} metalness={0} />
      </mesh>
    </group>
  );
};

const Kabut: React.FC = () => {
  const fog = useRef<THREE.Fog>(null);
  useFrame(({ camera }) => {
    if (!fog.current) return;
    const d = camera.position.length();
    fog.current.near = d + 12;
    fog.current.far = d + 45;
  });
  return <fog ref={fog} attach="fog" args={[BACKGROUND, 45, 80]} />;
};

/** Lowers the quality for good once 40 frames in a row (while something moves) were slow. */
const JagaMutu: React.FC = () => {
  const slow = useRef(0);
  useFrame((_, dt) => {
    if (dt > 0.4) return;
    slow.current = dt > 0.036 ? slow.current + 1 : Math.max(0, slow.current - 2);
    if (slow.current > 40) setUi({ mutu: 'rendah' });
  });
  return null;
};

/** Small picture (3:2) of one spot of the scene for the report, taken right after a frame has been drawn. */
let minta: Array<{ at: [number, number, number]; lebar: number; res: (url: string) => void }> = [];
let segarkan: () => void = () => {};
export const jepret = (at: [number, number, number], lebar: number) =>
  new Promise<string>((res) => {
    minta.push({ at, lebar, res });
    segarkan();
  });
/** Sharp picture of one upright rectangle of the scene, taken straight from the front: for a moment only that part fills the whole canvas. The screen never shows it, because both frames are drawn before the browser paints. */
export let fotoTajam: (at: [number, number, number], w: number, h: number) => HTMLCanvasElement | null = () => null;
const [P0, P1, KANAN] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const Potret: React.FC = () => {
  const { gl, invalidate } = useThree();
  segarkan = invalidate;
  const get = useThree((v) => v.get);
  useEffect(() => {
    fotoTajam = (at, w, h) => {
      const camera = get().camera as THREE.PerspectiveCamera;
      const lama = camera.view ? { ...camera.view } : null;
      // the camera steps in front of the picture and goes back afterwards; its controls keep still meanwhile
      const ctl = get().controls as unknown as { enabled: boolean } | null;
      const [pos, arah, boleh] = [camera.position.clone(), camera.quaternion.clone(), ctl?.enabled ?? true];
      if (ctl) ctl.enabled = false;
      const jauh = P0.set(...at).distanceTo(pos);
      camera.position.set(at[0], at[1], at[2] + jauh);
      camera.lookAt(...at);
      const { width: W, height: H } = gl.domElement;
      camera.setViewOffset(W, H, 0, 0, W, H);
      camera.updateMatrixWorld();
      KANAN.setFromMatrixColumn(camera.matrixWorld, 0);
      P0.set(...at);
      P1.copy(P0).addScaledVector(KANAN, w / 2).project(camera);
      P0.project(camera);
      const lebar = (P1.x - P0.x) * W;
      const s = Math.min(W / lebar, H / ((lebar * h) / w));
      camera.setViewOffset(W * s, H * s, ((P0.x + 1) / 2) * W * s - W / 2, ((1 - P0.y) / 2) * H * s - H / 2, W, H);
      advance(performance.now());
      const c = document.createElement('canvas');
      [c.width, c.height] = [Math.round(lebar * s), Math.round((lebar * s * h) / w)];
      c.getContext('2d')!.drawImage(gl.domElement, (W - c.width) / 2, (H - c.height) / 2, c.width, c.height, 0, 0, c.width, c.height);
      if (lama) camera.setViewOffset(lama.fullWidth, lama.fullHeight, lama.offsetX, lama.offsetY, lama.width, lama.height);
      else camera.clearViewOffset();
      camera.position.copy(pos);
      camera.quaternion.copy(arah);
      camera.updateMatrixWorld();
      if (ctl) ctl.enabled = boleh;
      advance(performance.now());
      // `advance` uses up the frame that was asked for: without this the scene would stand still afterwards
      invalidate();
      return c;
    };
    return () => void (fotoTajam = () => null);
  }, [get, gl, invalidate]);
  useEffect(() => () => void (minta = []), []);
  useFrame(({ camera }) => {
    if (!minta.length) return;
    const antre = minta;
    minta = [];
    const { width: W, height: H } = gl.domElement;
    for (const { at, lebar, res } of antre) {
      KANAN.setFromMatrixColumn(camera.matrixWorld, 0);
      P0.set(...at);
      P1.copy(P0).addScaledVector(KANAN, lebar / 2);
      P0.project(camera);
      P1.project(camera);
      const w = Math.min(W, Math.hypot(P1.x - P0.x, 0) * W);
      const h = (w * 2) / 3;
      const x = Math.max(0, Math.min(W - w, ((P0.x + 1) / 2) * W - w / 2));
      const y = Math.max(0, Math.min(H - h, ((1 - P0.y) / 2) * H - h / 2));
      const c = document.createElement('canvas');
      c.width = 840;
      c.height = 560;
      c.getContext('2d')!.drawImage(gl.domElement, x, y, w, h, 0, 0, 840, 560);
      res(c.toDataURL('image/jpeg', 0.82));
    }
  }, 2);
  return null;
};

export const Ruang: React.FC<{ bingkai: Bingkai; children: React.ReactNode }> = ({ bingkai, children }) => {
  const high = useUi((s) => s.mutu === 'tinggi');
  return (
    <div className="fixed inset-0 h-screen w-screen touch-none" style={{ background: BACKGROUND }}>
      <Canvas shadows="soft" flat frameloop="demand" dpr={high ? [1, 1.75] : 1} camera={{ position: [8, 8, 30], fov: FOV, near: 0.5, far: 220 }} gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }} onCreated={({ gl }) => (gl.localClippingEnabled = true)}>
        {high && <JagaMutu />}
        <color attach="background" args={[BACKGROUND]} />
        <Kabut />
        <Studio />
        <ambientLight intensity={0.12} />
        <directionalLight position={[6, 14, 9]} intensity={2.4} color="#fffdf9" castShadow shadow-mapSize-width={high ? 2048 : 1024} shadow-mapSize-height={high ? 2048 : 1024} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={60} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-radius={6} />
        <Kamera bingkai={bingkai} />
        <Suspense fallback={null}>
          <Meja />
        </Suspense>
        <Suspense fallback={null}>{children}</Suspense>
        <Potret />
        <EffectComposer multisampling={0} enableNormalPass={false}>
          {high ? <N8AO aoRadius={0.9} distanceFalloff={0.6} intensity={2} quality="medium" halfRes /> : <></>}
          <Bloom mipmapBlur luminanceThreshold={1.1} luminanceSmoothing={0.2} intensity={0.5} radius={0.6} />
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <Vignette offset={0.32} darkness={0.34} />
          <SMAA />
        </EffectComposer>
      </Canvas>
    </div>
  );
};
