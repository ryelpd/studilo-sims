import React, { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas, advance, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, useTexture } from '@react-three/drei';
import { Bloom, EffectComposer, N8AO, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { setUi, useUi, type Pandang } from '../../store/uiStore';

/* ============================================================================
 * The lab room: OptikaLab's oak table on its steel frame, the studio light and
 * the grey backdrop, with the table top at y = 0. Drawn on demand, so the
 * device rests while nothing moves.
 * ========================================================================== */

export interface Rangkaan { w: number; h: number; at: [number, number, number] }
export interface Bingkai extends Rangkaan {
  /** direction of the default view */
  iso: [number, number, number];
  /** size and centre for the straight views: from the front and the sides, and from above */
  lurus?: Rangkaan;
  denah?: Rangkaan;
}
export const INSPECTOR_PX = 334;
/** the walls of module 2 reach higher: they stay clear of the camera buttons */
const [TOP_PX, TOP2_PX] = [94, 158];
const DOCK_PX = 166;
const FOV = 30;
const BACKGROUND = '#dad7d2';

/** The part of the window that no panel covers. */
function useBidang() {
  const { size } = useThree();
  const hud = useUi((s) => s.showHud);
  const buku = useUi((s) => s.inspectorOpen);
  const kanan = hud && buku && size.width > 860 ? INSPECTOR_PX : 0;
  const modul = useUi((s) => s.activeModule);
  const dua = modul === 'tampak' || (size.width < 1100 && modul !== 'susun');
  const atas = hud ? (dua ? TOP2_PX : TOP_PX) : 20;
  const bawah = hud ? DOCK_PX : 20;
  return useMemo(() => ({ W: size.width, H: size.height, kanan, atas, bawah }), [size.width, size.height, kanan, atas, bawah]);
}

/* All the way round (PRD §2), never below the table. The straight views use a very long lens, so that they look
   like the drawings on paper: the camera steps back while it zooms in, and the size of the shape stays the same. */
const LURUS: Partial<Record<Pandang, [number, number, number]>> = { depan: [0, 0, 1], atas: [0, 1, 0.0004], samping: [1, 0, 0], kiri: [-1, 0, 0] };
const FOV_LURUS = 4;
const tanF = (fov: number) => Math.tan(THREE.MathUtils.degToRad(fov / 2));
/** Direction towards the eye, for the X-ray. */
export const mata = new THREE.Vector3(0, 0, 1);
/** The camera is lent to the photographer: it does not count as turned by hand. */
let memotret = false;

const Kamera: React.FC<{ bingkai: Bingkai }> = ({ bingkai }) => {
  const pandang = useUi((s) => s.pandang);
  const no = useUi((s) => s.pandangNo);
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((v) => v.camera) as THREE.PerspectiveCamera;
  const invalidate = useThree((v) => v.invalidate);
  const f = useBidang();
  /** where to: angles, centre, visible half height, lens */
  const go = useRef<{ s: THREE.Spherical; t: THREE.Vector3; tan: number } | null>(null);
  const tiba = useRef<THREE.Spherical | null>(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    // the free area is not centred in the window: slide the picture instead of turning the camera
    camera.setViewOffset(f.W, f.H, f.kanan / 2, (f.bawah - f.atas) / 2, f.W, f.H);
    invalidate();
  }, [camera, f, invalidate]);

  const arah = pandang === 'bebas' ? undefined : LURUS[pandang];
  const r = (arah && (pandang === 'atas' ? bingkai.denah : bingkai.lurus)) ?? bingkai;
  const jarak = (R: number) => {
    camera.near = Math.max(0.5, R - 40);
    camera.far = R + 160;
    camera.updateProjectionMatrix();
  };
  useEffect(() => {
    if (pandang === 'bebas') return;
    const setengah = Math.max((r.h / 2) * (f.H / (f.H - f.atas - f.bawah)), (r.w / 2) * (f.H / (f.W - f.kanan))) * 1.04;
    const tan = tanF(arah ? FOV_LURUS : FOV);
    const s = new THREE.Spherical().setFromVector3(new THREE.Vector3(...(arah ?? bingkai.iso)));
    s.radius = setengah / tan;
    const c = controls.current!;
    [c.minDistance, c.maxDistance] = [0, Infinity];
    c.enableRotate = false;
    tiba.current = null;
    go.current = { s, t: new THREE.Vector3(...r.at), tan };
    if (first.current) {
      first.current = false;
      camera.fov = arah ? FOV_LURUS : FOV;
      camera.position.setFromSpherical(s).add(go.current.t);
      c.target.copy(go.current.t);
      jarak(s.radius);
      c.update();
    }
    invalidate();
    // the numbers of `bingkai` decide, not the object
  }, [pandang, no, f, r.w, r.h, ...r.at, ...bingkai.iso]); // eslint-disable-line

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c || memotret) return;
    mata.copy(camera.position).sub(c.target).normalize();
    const now = new THREE.Spherical().setFromVector3(camera.position.clone().sub(c.target));
    if (!go.current) {
      // somebody turned the model by hand: it is no longer one of the presets
      const q = tiba.current;
      if (q && pandang !== 'bebas' && (Math.abs(now.phi - q.phi) > 0.03 || (q.phi > 0.02 && Math.abs(Math.sin((now.theta - q.theta) / 2)) > 0.015))) setUi({ pandang: 'bebas' });
      return;
    }
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 5.5);
    const { s, t, tan } = go.current;
    const tan0 = tanF(camera.fov);
    if (now.phi < 0.01) now.theta = s.theta;
    // the short way round
    const dth = Math.atan2(Math.sin(s.theta - now.theta), Math.cos(s.theta - now.theta));
    const [h0, h1] = [now.radius * tan0, s.radius * tan];
    const sisa = Math.abs(dth) + Math.abs(s.phi - now.phi) + Math.abs(h1 - h0) / h1 + Math.abs(Math.log(tan / tan0)) + c.target.distanceTo(t) / h1;
    const sampai = sisa < 0.004;
    const m = sampai ? 1 : k;
    const tn = Math.exp(Math.log(tan0) + (Math.log(tan) - Math.log(tan0)) * m);
    camera.fov = THREE.MathUtils.radToDeg(Math.atan(tn)) * 2;
    now.set((h0 + (h1 - h0) * m) / tn, now.phi + (s.phi - now.phi) * m, now.theta + dth * m);
    c.target.lerp(t, m);
    camera.position.setFromSpherical(now).add(c.target);
    jarak(now.radius);
    c.update();
    if (sampai) {
      go.current = null;
      tiba.current = now.clone();
      [c.minDistance, c.maxDistance] = [now.radius * 0.45, now.radius * 1.8];
      c.enableRotate = true;
    }
    invalidate();
  });
  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.1} enablePan={false} minPolarAngle={0} maxPolarAngle={Math.PI / 2} />;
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
export let fotoTajam: (at: [number, number, number], w: number, h: number, /** towards the eye */ arah?: [number, number, number]) => HTMLCanvasElement | null = () => null;
const [P0, P1, KANAN] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const Potret: React.FC = () => {
  const { gl, invalidate } = useThree();
  segarkan = invalidate;
  const get = useThree((v) => v.get);
  useEffect(() => {
    fotoTajam = (at, w, h, arah3 = [0, 0, 1]) => {
      const camera = get().camera as THREE.PerspectiveCamera;
      const lama = camera.view ? { ...camera.view } : null;
      // the camera steps in front of the picture and goes back afterwards; its controls keep still meanwhile
      const ctl = get().controls as unknown as { enabled: boolean } | null;
      const [pos, arah, boleh] = [camera.position.clone(), camera.quaternion.clone(), ctl?.enabled ?? true];
      if (ctl) ctl.enabled = false;
      memotret = true;
      const [fov, dekat, batas] = [camera.fov, camera.near, camera.far];
      P0.set(...at);
      const jauh = 190;
      [camera.fov, camera.near, camera.far] = [FOV_LURUS, 140, 340];
      camera.updateProjectionMatrix();
      camera.position.set(...arah3).normalize().multiplyScalar(jauh).add(P0);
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
      [camera.fov, camera.near, camera.far] = [fov, dekat, batas];
      if (lama) camera.setViewOffset(lama.fullWidth, lama.fullHeight, lama.offsetX, lama.offsetY, lama.width, lama.height);
      else camera.clearViewOffset();
      camera.position.copy(pos);
      camera.quaternion.copy(arah);
      camera.updateMatrixWorld();
      if (ctl) ctl.enabled = boleh;
      memotret = false;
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
