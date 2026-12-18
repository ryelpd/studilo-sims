import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Globe2, Map, Pause, Play, RotateCcw } from 'lucide-react';
import { ASSET_PATHS, assetUrl } from '../../data/nusalabData';

export interface PlanetGlobeViewProps {
  onSwitchToMap: () => void;
  focusMode: boolean;
}

/**
 * Interactive 3D Paper-Craft Planet Bumi powered by Three.js + 1K Nano Banana 3 equirectangular Earth texture.
 * Visualizes Garis Khatulistiwa (0 deg), Letak Astronomis (6 LU - 11 LS, 95 BT - 141 BT), and 3 Indonesian time zones.
 */
export function PlanetGlobeView({ onSwitchToMap, focusMode }: PlanetGlobeViewProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showAstroGrid, setShowAstroGrid] = useState(true);
  const autoRotateRef = useRef(true);
  const gridGroupRef = useRef<THREE.Group | null>(null);
  const resetViewRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    if (gridGroupRef.current) {
      gridGroupRef.current.visible = showAstroGrid;
    }
  }, [showAstroGrid]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 1200;
    const height = container.clientHeight || 720;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 3.35);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    // Warm studio lighting matching Paper UI
    const ambient = new THREE.AmbientLight(0xfff9ee, 1.35);
    scene.add(ambient);
    const sunLight = new THREE.DirectionalLight(0xfff3d6, 1.45);
    sunLight.position.set(4, 2.5, 4);
    scene.add(sunLight);
    const rimLight = new THREE.DirectionalLight(0x9bd7e8, 0.55);
    rimLight.position.set(-4, -2, -2);
    scene.add(rimLight);

    // Earth group (rotated so Indonesia ~118E faces camera initially)
    const earthGroup = new THREE.Group();
    // Standard Three.js SphereGeometry UV puts +180/+90 depending on texture; our Nano Banana 3 texture is centered at 118E!
    // Center of texture is U=0.5, which on SphereGeometry maps to -X/+Z; rotate Y = -Math.PI/2 faces center of texture toward +Z camera.
    const DEFAULT_ROT_Y = -Math.PI / 2;
    const DEFAULT_ROT_X = 0.08;
    earthGroup.rotation.set(DEFAULT_ROT_X, DEFAULT_ROT_Y, 0);
    scene.add(earthGroup);

    const loader = new THREE.TextureLoader();
    const earthTex = loader.load(assetUrl(ASSET_PATHS.planetEarth));
    earthTex.colorSpace = THREE.SRGBColorSpace;

    const sphereGeo = new THREE.SphereGeometry(1.12, 64, 48);
    const sphereMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      roughness: 0.82,
      metalness: 0.04,
    });
    const earthMesh = new THREE.Mesh(sphereGeo, sphereMat);
    earthGroup.add(earthMesh);

    // Astronomical Grid & Equator Ring (0 deg)
    const gridGroup = new THREE.Group();
    gridGroupRef.current = gridGroup;
    earthGroup.add(gridGroup);

    // Glowing Equator (0 deg)
    const eqGeo = new THREE.TorusGeometry(1.135, 0.011, 16, 128);
    const eqMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const eqRing = new THREE.Mesh(eqGeo, eqMat);
    eqRing.rotation.x = Math.PI / 2;
    gridGroup.add(eqRing);

    // 6 LU & 11 LS Tropical Indonesia Band
    const addLatRing = (latDeg: number, color: number) => {
      const phi = (latDeg * Math.PI) / 180;
      const r = Math.cos(phi) * 1.13;
      const y = Math.sin(phi) * 1.13;
      const geo = new THREE.TorusGeometry(r, 0.0045, 12, 96);
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 });
      const ring = new THREE.Mesh(geo, mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      gridGroup.add(ring);
    };
    addLatRing(6, 0x10b981);
    addLatRing(-11, 0x10b981);

    // Subtle atmosphere halo
    const haloGeo = new THREE.SphereGeometry(1.19, 48, 32);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.14,
      side: THREE.BackSide,
    });
    scene.add(new THREE.Mesh(haloGeo, haloMat));

    resetViewRef.current = () => {
      earthGroup.rotation.set(DEFAULT_ROT_X, DEFAULT_ROT_Y, 0);
    };

    // Drag-to-rotate controls
    let dragging = false;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      earthGroup.rotation.y += dx * 0.0065;
      earthGroup.rotation.x = Math.max(-0.8, Math.min(0.8, earthGroup.rotation.x + dy * 0.005));
    };
    const onPointerUp = () => {
      dragging = false;
    };

    const dom = renderer.domElement;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.position.z = Math.max(2.15, Math.min(4.6, camera.position.z + e.deltaY * 0.002));
    };
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1200;
      const h = container.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (!dragging && autoRotateRef.current) {
        earthGroup.rotation.y += 0.0022;
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      sphereGeo.dispose();
      sphereMat.dispose();
      eqGeo.dispose();
      eqMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      earthTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full paper-desk overflow-hidden select-none">
      {/* Three.js Globe Canvas */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Left Paper Info Card */}
      {!focusMode && (
        <div className="paper-torn-wrap fixed left-4 top-18 z-20 w-72 sm:w-80 pointer-events-auto">
          <span
            aria-hidden="true"
            className="paper-tape pointer-events-none !absolute -top-2 left-1/2 -translate-x-1/2 h-3 w-14 -rotate-2 z-20"
          />
          <div className="paper-ring-holes paper-ruled paper-torn-bottom px-4 pb-5">
            <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
              <Globe2 className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>Planet Bumi &amp; Letak Astronomis</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-700 leading-relaxed">
              Geser bola Bumi untuk mengamati garis <strong className="text-amber-700">Khatulistiwa (0°)</strong> yang membelah Indonesia menjadi dua belahan bumi.
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 px-2.5 py-1.5">
                <div className="font-bold text-emerald-900">Garis Lintang</div>
                <div className="text-emerald-800">6° LU – 11° LS</div>
              </div>
              <div className="rounded-xl border border-sky-300 bg-sky-50/90 px-2.5 py-1.5">
                <div className="font-bold text-sky-900">Garis Bujur</div>
                <div className="text-sky-800">95° BT – 141° BT</div>
              </div>
            </div>
            <div className="mt-2 rounded-xl border border-amber-300/80 bg-amber-50/85 px-2.5 py-1.5 text-[11px] text-amber-950">
              <strong>3 Zona Waktu:</strong> WIB (UTC+7), WITA (UTC+8), dan WIT (UTC+9) karena rentang 46° bujur.
            </div>
          </div>
        </div>
      )}

      {/* Bottom Controls Dock */}
      {!focusMode && (
        <div className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-20 frosted-hud flex flex-wrap items-center gap-1.5 rounded-2xl p-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 hover:bg-stone-200/70 cursor-pointer"
          >
            {autoRotate ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{autoRotate ? 'Jeda Putar' : 'Putar Bumi'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAstroGrid((v) => !v)}
            className={`rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer ${
              showAstroGrid
                ? 'bg-amber-600 text-white'
                : 'text-slate-700 hover:bg-stone-200/70'
            }`}
          >
            Garis Khatulistiwa 0°
          </button>

          <button
            type="button"
            onClick={() => resetViewRef.current?.()}
            className="flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 hover:bg-stone-200/70 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Fokus Indonesia</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToMap}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 cursor-pointer shadow-xs"
          >
            <Map className="h-3.5 w-3.5" />
            <span>Buka Peta Detail Leaflet</span>
          </button>
        </div>
      )}
    </div>
  );
}
