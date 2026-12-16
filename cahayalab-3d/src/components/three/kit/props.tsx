import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeElements, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox, useFBO } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../textures';
import { canvasTexture, FONT } from './canvasTex';
import { Label3D } from '../Label3D';

/* ============================================================================
 * Shared PBR props for the CahayaLab table-top experiments (metres):
 *  - <Classroom>     bright classroom corner: vinyl floor, plaster wall,
 *                    colourful paper bunting, kid table (top at TABLE_TOP)
 *  - <Flashlight>    toy LED torch, aims along local +Z, optional real
 *                    spot light with soft shadows, clickable switch
 *  - <Screen>        white projection screen on wooden feet (faces +Z)
 *  - <ViewWindow>    "Pandangan Mata" / viewfinder: renders the scene from an
 *                    eye camera into a paper-framed window in the room
 *  - <Apple>, <RobotToy>, <RubberDuck>  toys with real PBR materials
 * ========================================================================== */

export const TABLE_TOP = 0.76;

/** Crayon colours of the paper bunting & toys. */
export const CRAYON = ['#f43f5e', '#f59e0b', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];

/** Kid-sized wooden table with painted legs. Everything stands on y = TABLE_TOP. */
export const KidTable: React.FC<{ width?: number; depth?: number; legColor?: string } & ThreeElements['group']> = ({ width = 2.6, depth = 1.3, legColor = '#3b82f6', ...rest }) => (
  <group {...rest}>
    <RoundedBox args={[width, 0.04, depth]} radius={0.015} smoothness={3} position={[0, TABLE_TOP - 0.02, 0]} receiveShadow castShadow>
      <PbrMaterial tex="bench_wood" repeat={[width / 1.2, depth / 1.2]} roughness={0.5} normalScale={0.25} clearcoat={0.4} clearcoatRoughness={0.35} />
    </RoundedBox>
    {[
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([sx, sz]) => (
      <mesh key={`${sx}${sz}`} position={[sx * (width / 2 - 0.08), (TABLE_TOP - 0.04) / 2, sz * (depth / 2 - 0.08)]} castShadow receiveShadow>
        <cylinderGeometry args={[0.028, 0.024, TABLE_TOP - 0.04, 16]} />
        <PbrMaterial tex="painted_wood" color={legColor} roughness={0.45} clearcoat={0.5} />
      </mesh>
    ))}
    <mesh position={[0, TABLE_TOP - 0.07, 0]} receiveShadow>
      <boxGeometry args={[width - 0.12, 0.06, depth - 0.12]} />
      <PbrMaterial tex="painted_wood" color="#fde68a" roughness={0.6} />
    </mesh>
  </group>
);

/** Triangular paper flags on a string between two points. */
export const Bunting: React.FC<{ from: THREE.Vector3Tuple; to: THREE.Vector3Tuple; flags?: number; sag?: number }> = ({ from, to, flags = 12, sag = 0.18 }) => {
  const items = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    return Array.from({ length: flags }, (_, i) => {
      const t = (i + 0.5) / flags;
      const p = a.clone().lerp(b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      return { p, color: CRAYON[i % CRAYON.length], tilt: Math.cos(t * Math.PI) * 0.22 };
    });
  }, [from, to, flags, sag]);
  const tri = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.07, 0);
    s.lineTo(0.07, 0);
    s.lineTo(0, -0.16);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, []);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(items.map((f) => f.p)), [items]);
  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 48, 0.003, 6, false]} />
        <meshStandardMaterial color="#e2e0dd" roughness={0.8} />
      </mesh>
      {items.map((f, i) => (
        <mesh key={i} geometry={tri} position={f.p} rotation={[0, 0, f.tilt]} castShadow>
          <PbrMaterial tex="construction_paper" color={f.color} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
};

/** Classroom corner around the table: floor, back wall, side wall, bunting. */
export const Classroom: React.FC<{ width?: number; depth?: number; tableWidth?: number; tableDepth?: number; table?: boolean; wallZ?: number }> = ({
  width = 9,
  depth = 7,
  tableWidth = 2.6,
  tableDepth = 1.3,
  table = true,
  wallZ = -1.6,
}) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, wallZ + depth / 2]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <PbrMaterial tex="floor_vinyl" repeat={[width / 1.4, depth / 1.4]} roughness={0.6} normalScale={0.2} />
    </mesh>
    <mesh position={[0, 1.6, wallZ]} receiveShadow>
      <planeGeometry args={[width, 3.2]} />
      <PbrMaterial tex="wall_plaster" repeat={[width / 2.4, 3.2 / 2.4]} color="#fff7ed" roughness={0.95} normalScale={0.2} />
    </mesh>
    {/* skirting board */}
    <mesh position={[0, 0.06, wallZ + 0.01]}>
      <boxGeometry args={[width, 0.12, 0.02]} />
      <PbrMaterial tex="painted_wood" color="#60a5fa" roughness={0.5} />
    </mesh>
    <Bunting from={[-width / 2 + 0.6, 2.35, wallZ + 0.05]} to={[width / 2 - 0.6, 2.35, wallZ + 0.05]} flags={18} sag={0.22} />
    {table && <KidTable width={tableWidth} depth={tableDepth} />}
  </group>
);

/* ----------------------------------------------------------- flashlight */

export interface FlashlightProps {
  on: boolean;
  /** light colour (filter), white by default */
  color?: THREE.ColorRepresentation;
  /** body colour (toy plastic) */
  bodyColor?: string;
  /** add a real spot light that casts soft shadows */
  castLight?: boolean;
  /** spot light half-angle (rad) and intensity */
  angle?: number;
  intensity?: number;
  distance?: number;
  /** click on the switch */
  onToggle?: () => void;
  /** pointer handlers for dragging the torch (spread on the body) */
  dragHandlers?: Partial<Record<'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerOver' | 'onPointerOut', (e: ThreeEvent<PointerEvent>) => void>>;
  /** show the label */
  label?: string;
  shadowMapSize?: number;
}

/** LED torch (length 0.24) with its lens at local z = +0.12, aiming +Z. */
export const Flashlight: React.FC<FlashlightProps & ThreeElements['group']> = ({
  on,
  color = '#fff6e0',
  bodyColor = '#facc15',
  castLight = false,
  angle = 0.35,
  intensity = 9,
  distance = 6,
  onToggle,
  dragHandlers,
  label,
  shadowMapSize = 1024,
  ...rest
}) => {
  const spot = useRef<THREE.SpotLight>(null);
  const target = useRef<THREE.Object3D>(null);
  useLayoutEffect(() => {
    if (spot.current && target.current) spot.current.target = target.current;
  }, [castLight]);
  const lens = useMemo(() => new THREE.Color(color), [color]);
  return (
    <group {...rest}>
      <group {...dragHandlers}>
        {/* body */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.03]} castShadow>
          <cylinderGeometry args={[0.026, 0.026, 0.16, 28]} />
          <PbrMaterial tex="toy_plastic" color={bodyColor} roughness={0.35} clearcoat={0.6} />
        </mesh>
        {/* rubber grip ring */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.06]} castShadow>
          <cylinderGeometry args={[0.028, 0.028, 0.05, 28]} />
          <PbrMaterial tex="rubber_grip" roughness={0.85} />
        </mesh>
        {/* head */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.085]} castShadow>
          <cylinderGeometry args={[0.042, 0.028, 0.07, 32]} />
          <PbrMaterial tex="flashlight_metal" color="#dbe4ee" metalness={0.85} roughness={0.3} />
        </mesh>
        {/* tail cap */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.115]} castShadow>
          <cylinderGeometry args={[0.024, 0.026, 0.012, 24]} />
          <PbrMaterial tex="flashlight_metal" color="#9aa6b2" metalness={0.85} roughness={0.35} />
        </mesh>
      </group>
      {/* lens: glows when on */}
      <mesh position={[0, 0, 0.1205]}>
        <circleGeometry args={[0.038, 32]} />
        <meshStandardMaterial color={on ? lens : '#cfd8e3'} emissive={lens} emissiveIntensity={on ? 3.2 : 0} roughness={0.15} metalness={0} toneMapped={false} />
      </mesh>
      {/* switch button */}
      <mesh
        position={[0, 0.028, -0.01]}
        onClick={(e) => {
          if (!onToggle) return;
          e.stopPropagation();
          onToggle();
        }}
        onPointerOver={(e) => {
          if (!onToggle) return;
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <boxGeometry args={[0.018, 0.01, 0.03]} />
        <meshStandardMaterial color={on ? '#ef4444' : '#7f1d1d'} roughness={0.4} />
      </mesh>
      {castLight && (
        <>
          <spotLight
            ref={spot}
            position={[0, 0, 0.11]}
            color={color}
            intensity={on ? intensity : 0}
            distance={distance}
            angle={angle}
            penumbra={0.55}
            decay={1.4}
            castShadow
            shadow-mapSize-width={shadowMapSize}
            shadow-mapSize-height={shadowMapSize}
            shadow-bias={-0.0006}
            shadow-normalBias={0.01}
            shadow-radius={4}
            shadow-camera-near={0.03}
            shadow-camera-far={distance}
          />
          <object3D ref={target} position={[0, 0, 2]} />
        </>
      )}
      {label && <Label3D position={[0, 0.09, 0]} title={label} side="center" small color="#b45309" />}
    </group>
  );
};

/* ----------------------------------------------------------------- screen */

/** White screen (w × h) standing on the table, surface facing +Z, bottom on y = 0. */
export const Screen: React.FC<{ width?: number; height?: number; frameColor?: string } & ThreeElements['group']> = ({ width = 0.6, height = 0.42, frameColor = '#f472b6', ...rest }) => (
  <group {...rest}>
    <mesh position={[0, height / 2 + 0.03, 0]} receiveShadow castShadow>
      <boxGeometry args={[width, height, 0.012]} />
      <PbrMaterial tex="screen_fabric" repeat={[width / 0.5, height / 0.5]} roughness={0.95} />
    </mesh>
    {/* painted frame */}
    {[
      [0, height + 0.035, width + 0.03, 0.02],
      [0, 0.025, width + 0.03, 0.02],
    ].map(([x, y, w, h], i) => (
      <mesh key={i} position={[x, y, 0]} castShadow>
        <boxGeometry args={[w, h, 0.02]} />
        <PbrMaterial tex="painted_wood" color={frameColor} roughness={0.45} clearcoat={0.4} />
      </mesh>
    ))}
    {[-1, 1].map((s) => (
      <group key={s}>
        <mesh position={[(s * (width + 0.01)) / 2, height / 2 + 0.03, 0]} castShadow>
          <boxGeometry args={[0.02, height + 0.03, 0.02]} />
          <PbrMaterial tex="painted_wood" color={frameColor} roughness={0.45} clearcoat={0.4} />
        </mesh>
        <mesh position={[(s * (width + 0.01)) / 2, 0.01, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.04, 0.02, 0.14]} />
          <PbrMaterial tex="painted_wood" color={frameColor} roughness={0.45} />
        </mesh>
      </group>
    ))}
  </group>
);

/* ------------------------------------------------------------ view window */

/** What a ViewWindow currently shows, mirrored into the HUD by <HudView>. */
const hudViews = new Map<string, { canvas: HTMLCanvasElement; version: number }>();
const hudListeners = new Set<() => void>();
export function getHudView(key: string) {
  return hudViews.get(key);
}
export function subscribeHudViews(l: () => void) {
  hudListeners.add(l);
  return () => {
    hudListeners.delete(l);
  };
}

export interface ViewWindowProps {
  /** eye / camera position and the point it looks at (world) */
  eye: THREE.Vector3Tuple;
  look: THREE.Vector3Tuple;
  fov?: number;
  /** render-target size in pixels */
  res?: [number, number];
  /** size of the framed window in the room (world units); 0 = HUD only */
  size?: [number, number];
  title?: string;
  sub?: string;
  /** force a black view (eyes closed / no light) */
  blackout?: boolean;
  /** mirror the HUD copy into this key (<HudView viewKey=…/>) */
  hudKey?: string;
  /** flip left-right (mirror views) */
  flipX?: boolean;
  frameColor?: string;
}

/**
 * Renders the scene from `eye` into a texture every frame and shows it in a
 * paper-framed window (and optionally in the HUD inspector). The window hides
 * itself while rendering so it never sees itself.
 */
export const ViewWindow: React.FC<ViewWindowProps & ThreeElements['group']> = ({
  eye,
  look,
  fov = 40,
  res = [384, 256],
  size = [0.5, 0.33],
  title,
  sub,
  blackout,
  hudKey,
  flipX,
  frameColor = '#f59e0b',
  ...rest
}) => {
  // multisampled targets cannot be read back (GL INVALID_OPERATION), so a
  // window mirrored into the HUD renders without MSAA, in 8-bit (drei defaults
  // to half-float, which readPixels cannot return as bytes)
  const fbo = useFBO(res[0], res[1], { colorSpace: THREE.SRGBColorSpace, type: THREE.UnsignedByteType, samples: hudKey ? 0 : 4 });
  const cam = useMemo(() => new THREE.PerspectiveCamera(fov, res[0] / res[1], 0.02, 60), [fov, res]);
  const group = useRef<THREE.Group>(null);
  const gl = useThree((s) => s.gl);
  const pixels = useMemo(() => new Uint8Array(res[0] * res[1] * 4), [res]);
  const frame = useRef(0);
  const hudCanvas = useMemo(() => {
    if (!hudKey) return null;
    const c = document.createElement('canvas');
    c.width = res[0];
    c.height = res[1];
    return c;
  }, [hudKey, res]);
  useEffect(() => {
    if (!hudKey || !hudCanvas) return;
    hudViews.set(hudKey, { canvas: hudCanvas, version: 0 });
    hudListeners.forEach((l) => l());
    return () => {
      hudViews.delete(hudKey);
      hudListeners.forEach((l) => l());
    };
  }, [hudKey, hudCanvas]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: fbo.texture, toneMapped: false }), [fbo.texture]);
  useEffect(() => {
    fbo.texture.wrapS = THREE.RepeatWrapping;
    fbo.texture.repeat.x = flipX ? -1 : 1;
    fbo.texture.offset.x = flipX ? 1 : 0;
    fbo.texture.needsUpdate = true;
  }, [fbo.texture, flipX]);

  useFrame(({ scene }) => {
    cam.position.set(...eye);
    cam.lookAt(...look);
    cam.updateMatrixWorld();
    const g = group.current;
    const was = g ? g.visible : true;
    if (g) g.visible = false;
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(fbo);
    if (blackout) {
      const pc = gl.getClearColor(new THREE.Color());
      const pa = gl.getClearAlpha();
      gl.setClearColor('#000000', 1);
      gl.clear(true, true, true);
      gl.setClearColor(pc, pa);
    } else gl.render(scene, cam);
    gl.setRenderTarget(prev);
    if (g) g.visible = was;
    // HUD copy every 4th frame (cheap 2D canvas)
    if (hudCanvas && (frame.current++ & 3) === 0) {
      gl.readRenderTargetPixels(fbo, 0, 0, res[0], res[1], pixels);
      const ctx = hudCanvas.getContext('2d')!;
      const img = ctx.createImageData(res[0], res[1]);
      const row = res[0] * 4;
      for (let y = 0; y < res[1]; y++) {
        const src = (res[1] - 1 - y) * row;
        if (flipX) {
          for (let x = 0; x < res[0]; x++) {
            const s = src + (res[0] - 1 - x) * 4;
            const d = y * row + x * 4;
            img.data[d] = pixels[s];
            img.data[d + 1] = pixels[s + 1];
            img.data[d + 2] = pixels[s + 2];
            img.data[d + 3] = 255;
          }
        } else img.data.set(pixels.subarray(src, src + row), y * row);
      }
      ctx.putImageData(img, 0, 0);
      const v = hudViews.get(hudKey!);
      if (v) v.version++;
    }
  });

  return (
    <group ref={group} {...rest}>
      {size[0] > 0 && (
        <>
          <mesh material={mat} position={[0, 0, 0.006]}>
            <planeGeometry args={size} />
          </mesh>
          {/* paper frame */}
          <mesh position={[0, 0, -0.002]} castShadow>
            <boxGeometry args={[size[0] + 0.05, size[1] + 0.05, 0.008]} />
            <PbrMaterial tex="construction_paper" color="#ffffff" roughness={0.9} />
          </mesh>
          <mesh position={[0, size[1] / 2 + 0.028, 0.008]} rotation={[0, 0, -0.06]}>
            <planeGeometry args={[0.12, 0.03]} />
            <meshStandardMaterial color={frameColor} roughness={0.9} transparent opacity={0.85} />
          </mesh>
          {title && <Label3D position={[0, -size[1] / 2 - 0.05, 0.01]} title={title} sub={sub} side="center" small color="#b45309" />}
        </>
      )}
    </group>
  );
};

/* ------------------------------------------------------------------- toys */

/** Red apple (radius ≈ 0.045), sits on y = 0. */
export const Apple: React.FC<{ tint?: string } & ThreeElements['group']> = ({ tint = '#ffffff', ...rest }) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const a = t * Math.PI;
      const r = Math.sin(a) * (0.047 + 0.006 * Math.sin(a * 2)) * (1 - 0.18 * Math.pow(Math.cos(a), 8));
      const y = (1 - Math.cos(a)) * 0.043 - 0.006 * Math.pow(Math.sin(a), 8) * (t > 0.5 ? -1 : 1) * 0;
      pts.push(new THREE.Vector2(Math.max(0.0005, r), y + (t < 0.08 ? 0.004 * (1 - t / 0.08) : 0) - (t > 0.92 ? 0.007 * ((t - 0.92) / 0.08) : 0)));
    }
    const g = new THREE.LatheGeometry(pts, 40);
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group {...rest}>
      <mesh geometry={geo} castShadow receiveShadow>
        <PbrMaterial tex="apple_skin" repeat={[2, 1]} color={tint} roughness={0.32} clearcoat={0.7} clearcoatRoughness={0.25} normalScale={0.4} />
      </mesh>
      <mesh position={[0.002, 0.086, 0]} rotation={[0, 0, -0.18]} castShadow>
        <cylinderGeometry args={[0.0028, 0.0035, 0.026, 8]} />
        <meshStandardMaterial color="#5b3a1e" roughness={0.8} />
      </mesh>
      <mesh position={[0.016, 0.092, 0]} rotation={[0.2, 0.3, -0.9]} scale={[1, 0.45, 0.18]} castShadow>
        <sphereGeometry args={[0.016, 16, 10]} />
        <PbrMaterial tex="leaf_surface" roughness={0.5} />
      </mesh>
    </group>
  );
};

function chestTexture(text: string) {
  return canvasTexture(256, 128, (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d4ed8';
    c.font = `800 ${h * 0.62}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h * 0.56);
  });
}

/** Toy robot (height ≈ 0.2) with "AKU" on its chest and a raised left arm (to see mirror swaps). */
export const RobotToy: React.FC<{ chest?: string } & ThreeElements['group']> = ({ chest = 'AKU', ...rest }) => {
  const tex = useMemo(() => chestTexture(chest), [chest]);
  return (
    <group {...rest}>
      {/* legs */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.022, 0.03, 0]} castShadow>
          <boxGeometry args={[0.026, 0.06, 0.032]} />
          <PbrMaterial tex="toy_plastic" color="#334155" roughness={0.4} clearcoat={0.5} />
        </mesh>
      ))}
      {/* body */}
      <RoundedBox args={[0.09, 0.08, 0.055]} radius={0.01} smoothness={3} position={[0, 0.1, 0]} castShadow>
        <PbrMaterial tex="toy_plastic" color="#f43f5e" roughness={0.35} clearcoat={0.6} />
      </RoundedBox>
      <mesh position={[0, 0.102, 0.0281]}>
        <planeGeometry args={[0.07, 0.035]} />
        <meshStandardMaterial map={tex} roughness={0.5} />
      </mesh>
      {/* head */}
      <RoundedBox args={[0.07, 0.055, 0.05]} radius={0.01} smoothness={3} position={[0, 0.17, 0]} castShadow>
        <PbrMaterial tex="toy_plastic" color="#e2e8f0" roughness={0.3} clearcoat={0.6} />
      </RoundedBox>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.016, 0.175, 0.0255]}>
          <circleGeometry args={[0.008, 20]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 0.21, 0]}>
        <cylinderGeometry args={[0.002, 0.002, 0.025, 6]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.225, 0]}>
        <sphereGeometry args={[0.007, 12, 8]} />
        <meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={0.6} />
      </mesh>
      {/* arms: its own left arm (viewer's right) raised */}
      <mesh position={[0.058, 0.15, 0]} rotation={[0, 0, 0.5]} castShadow>
        <boxGeometry args={[0.018, 0.07, 0.018]} />
        <PbrMaterial tex="toy_plastic" color="#facc15" roughness={0.35} clearcoat={0.5} />
      </mesh>
      <mesh position={[-0.056, 0.09, 0]} rotation={[0, 0, -0.08]} castShadow>
        <boxGeometry args={[0.018, 0.065, 0.018]} />
        <PbrMaterial tex="toy_plastic" color="#facc15" roughness={0.35} clearcoat={0.5} />
      </mesh>
    </group>
  );
};

/** Yellow rubber duck (height ≈ 0.11), facing +Z. */
export const RubberDuck: React.FC<ThreeElements['group']> = (props) => (
  <group {...props}>
    <mesh position={[0, 0.038, 0]} scale={[1.15, 0.8, 1.35]} castShadow receiveShadow>
      <sphereGeometry args={[0.042, 32, 20]} />
      <PbrMaterial tex="toy_plastic" color="#facc15" roughness={0.3} clearcoat={0.8} />
    </mesh>
    <mesh position={[0, 0.088, 0.018]} castShadow>
      <sphereGeometry args={[0.027, 28, 18]} />
      <PbrMaterial tex="toy_plastic" color="#facc15" roughness={0.3} clearcoat={0.8} />
    </mesh>
    <mesh position={[0, 0.083, 0.047]} rotation={[Math.PI / 2, 0, 0]} scale={[1.3, 1, 0.5]} castShadow>
      <coneGeometry args={[0.012, 0.022, 16]} />
      <PbrMaterial tex="toy_plastic" color="#f97316" roughness={0.35} clearcoat={0.6} />
    </mesh>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[s * 0.012, 0.096, 0.04]}>
        <sphereGeometry args={[0.0045, 10, 8]} />
        <meshStandardMaterial color="#111827" roughness={0.2} />
      </mesh>
    ))}
    <mesh position={[0, 0.05, -0.05]} rotation={[-0.7, 0, 0]} castShadow>
      <coneGeometry args={[0.016, 0.03, 12]} />
      <PbrMaterial tex="toy_plastic" color="#facc15" roughness={0.3} clearcoat={0.8} />
    </mesh>
  </group>
);

/** A flat colourful construction-paper tag lying on the table (title card for a station). */
export const PaperTag: React.FC<{ text: string; color?: string; width?: number } & ThreeElements['group']> = ({ text, color = '#fde68a', width = 0.34, ...rest }) => {
  const tex = useMemo(
    () =>
      canvasTexture(512, 128, (c, w, h) => {
        c.fillStyle = color;
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#222120';
        c.font = `700 ${h * 0.42}px Kalam, ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, w / 2, h * 0.54);
      }),
    [text, color],
  );
  return (
    <group {...rest}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0015, 0]} receiveShadow>
        <planeGeometry args={[width, width / 4]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
    </group>
  );
};
