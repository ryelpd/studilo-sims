import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createLcdTexture } from '../pbr/textures';
import { BrassMaterial, ChromeMaterial, Glass, GLASS_RENDER_ORDER, PaintMaterial, Rod, RubberMaterial, SteelMaterial } from '../labMaterials';

/* ============================================================================
 * Realistic PBR apparatus for the solar energy chain (Modul 2A):
 *   SunLamp   – spring-balanced studio lamp with mirror reflector, halogen capsule and real spotlight
 *   PvModule  – monocrystalline PV module on a tilt stand, MC4 leads and a digital multimeter
 *   DeskFan   – enamel desk fan with piano-key switches, translucent blades and domed wire guards
 * All parts are in station-local space: y = 0 is the top of the plinth deck.
 * ========================================================================== */

type V3 = [number, number, number];

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ */
/* Sun lamp                                                            */
/* ------------------------------------------------------------------ */

const LAMP_X = -0.18;

/** Helical extension spring between two points (tube following a helix). */
const Spring: React.FC<{ a: V3; b: V3; radius?: number; turns?: number }> = ({ a, b, radius = 0.022, turns = 22 }) => {
  const geo = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const axis = vb.clone().sub(va);
    const len = axis.length();
    axis.normalize();
    const u = new THREE.Vector3(0, 0, 1).cross(axis).normalize();
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    const v = axis.clone().cross(u).normalize();
    const pts: THREE.Vector3[] = [];
    const N = turns * 12;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const ang = t * turns * Math.PI * 2;
      pts.push(
        va
          .clone()
          .addScaledVector(axis, t * len)
          .addScaledVector(u, Math.cos(ang) * radius)
          .addScaledVector(v, Math.sin(ang) * radius),
      );
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, 0.0045, 6, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.join(), b.join(), radius, turns]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} castShadow>
      <SteelMaterial roughness={0.3} />
    </mesh>
  );
};

/** Flexible cable along a smooth path. */
export const Cable: React.FC<{ points: V3[]; radius?: number; color: string }> = ({ points, radius = 0.016, color }) => {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 64, radius, 10, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(points), radius]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshPhysicalMaterial color={color} roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.3} />
    </mesh>
  );
};

const Knuckle: React.FC<{ position: V3 }> = ({ position }) => (
  <group position={position}>
    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.058, 0.058, 0.13, 22]} />
      <PaintMaterial color="#2b3038" roughness={0.42} />
    </mesh>
    {[1, -1].map((s) => (
      <mesh key={s} position={[0, 0, s * 0.085]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.04, 0.034, 0.045, 12]} />
        <BrassMaterial roughness={0.3} />
      </mesh>
    ))}
  </group>
);

export const SunLamp: React.FC<{ beam: boolean }> = ({ beam }) => {
  const shade = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const y = -0.3 + t * 0.56;
      pts.push(new THREE.Vector2(0.1 + 0.33 * Math.pow(t, 0.62), y));
    }
    return new THREE.LatheGeometry(pts, 56);
  }, []);
  const base = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.4, 0],
          [0.415, 0.012],
          [0.42, 0.04],
          [0.39, 0.075],
          [0.2, 0.1],
          [0.08, 0.11],
          [0, 0.11],
        ].map(([r, y]) => new THREE.Vector2(r, y)),
        64,
      ),
    [],
  );
  const coneTex = useMemo(
    () =>
      canvasTexture(16, 256, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, 'rgba(255,236,170,0)');
        g.addColorStop(0.55, 'rgba(255,236,170,0.35)');
        g.addColorStop(1, 'rgba(255,240,190,1)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 16, 256);
      }),
    [],
  );
  useEffect(
    () => () => {
      shade.dispose();
      base.dispose();
      coneTex.dispose();
    },
    [shade, base, coneTex],
  );
  const target = useMemo(() => new THREE.Object3D(), []);
  const filamentRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (filamentRef.current) filamentRef.current.emissiveIntensity = 7 + Math.sin(clock.getElapsedTime() * 50) * 0.15;
  });

  const elbow: V3 = [-0.42, 0.9, 0];
  const top: V3 = [-0.06, 1.47, 0];
  return (
    <group>
      {/* Weighted spun-steel base with rubber foot ring */}
      <group position={[LAMP_X, 0, 0]}>
        <mesh position={[0, 0.006, 0]}>
          <torusGeometry args={[0.36, 0.012, 8, 48]} />
          <RubberMaterial color="#111317" />
        </mesh>
        <mesh geometry={base} castShadow receiveShadow>
          <PaintMaterial color="#2a2f37" roughness={0.38} metalness={0.55} />
        </mesh>
        {/* Rocker switch with amber power lamp */}
        <group position={[0.2, 0.085, 0.24]} rotation={[-0.35, 0.6, 0]}>
          <RoundedBox args={[0.1, 0.04, 0.07]} radius={0.012} castShadow>
            <RubberMaterial color="#14161a" />
          </RoundedBox>
          <mesh position={[0, 0.025, 0]} rotation={[0.25, 0, 0]}>
            <boxGeometry args={[0.07, 0.016, 0.05]} />
            <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={1.4} toneMapped={false} />
          </mesh>
        </group>
        {/* Pivot boss */}
        <mesh position={[0, 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.09, 0.1, 24]} />
          <ChromeMaterial roughness={0.12} />
        </mesh>
        {/* Power cord trailing off the back of the plinth */}
      </group>
      <Cable
        points={[
          [LAMP_X - 0.05, 0.05, -0.3],
          [LAMP_X - 0.12, 0.03, -0.5],
          [LAMP_X - 0.3, 0.02, -0.62],
          [LAMP_X - 0.6, -0.12, -0.72],
          [LAMP_X - 0.85, -0.2, -0.85],
        ]}
        radius={0.014}
        color="#16181c"
      />

      {/* Spring-balanced twin-rod arm */}
      <Knuckle position={[LAMP_X, 0.2, 0]} />
      {[0.035, -0.035].map((z) => (
        <Rod key={`l${z}`} a={[LAMP_X, 0.2, z]} b={[elbow[0], elbow[1], z]} radius={0.014}>
          <ChromeMaterial />
        </Rod>
      ))}
      <Spring a={[LAMP_X - 0.02, 0.32, 0.09]} b={[elbow[0] + 0.04, elbow[1] - 0.18, 0.09]} />
      <Knuckle position={elbow} />
      {[0.035, -0.035].map((z) => (
        <Rod key={`u${z}`} a={[elbow[0], elbow[1], z]} b={[top[0], top[1], z]} radius={0.013}>
          <ChromeMaterial />
        </Rod>
      ))}
      <Spring a={[elbow[0] + 0.06, elbow[1] + 0.1, 0.09]} b={[top[0] - 0.08, top[1] - 0.1, 0.09]} radius={0.02} turns={18} />
      <Knuckle position={top} />

      {/* Lamp head (axis +y = beam direction, aimed at the PV module) */}
      <group position={[0.12, 1.46, 0]} rotation={[0, 0, -2.02]}>
        {/* Finned heatsink cap */}
        <mesh position={[0, -0.36, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.12, 0.16, 28]} />
          <PaintMaterial color="#1c2026" roughness={0.5} metalness={0.6} />
        </mesh>
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.125, -0.36, Math.sin(a) * 0.125]} rotation={[0, -a, 0]} castShadow>
              <boxGeometry args={[0.05, 0.15, 0.008]} />
              <PaintMaterial color="#1c2026" roughness={0.5} metalness={0.6} />
            </mesh>
          );
        })}
        {/* Powder-coated outer shell + mirror-polished inner reflector */}
        <mesh geometry={shade} castShadow>
          <meshPhysicalMaterial color="#1d2127" metalness={0.5} roughness={0.38} clearcoat={0.7} clearcoatRoughness={0.2} side={THREE.FrontSide} />
        </mesh>
        <mesh geometry={shade} scale={[0.985, 1, 0.985]}>
          <meshPhysicalMaterial color="#f5f7fa" metalness={1} roughness={0.06} side={THREE.BackSide} emissive="#ffe8a8" emissiveIntensity={0.25} />
        </mesh>
        <mesh position={[0, 0.26, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.43, 0.018, 12, 64]} />
          <ChromeMaterial />
        </mesh>
        {/* Halogen capsule with incandescent coil */}
        <mesh position={[0, -0.13, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.1, 12]} />
          <SteelMaterial />
        </mesh>
        <mesh position={[0, -0.02, 0]} renderOrder={GLASS_RENDER_ORDER}>
          <capsuleGeometry args={[0.045, 0.12, 8, 16]} />
          <Glass opacity={0.18} edge={0.6} />
        </mesh>
        <mesh position={[0, -0.02, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.1, 8]} />
          <meshStandardMaterial ref={filamentRef} color="#fff3c4" emissive="#ffd27a" emissiveIntensity={7} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.0, 0]}>
          <sphereGeometry args={[0.09, 16, 12]} />
          <meshBasicMaterial color="#fff2c2" transparent opacity={0.35} depthWrite={false} toneMapped={false} />
        </mesh>
        {/* Tempered front lens + wire guard */}
        <mesh position={[0, 0.255, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={GLASS_RENDER_ORDER}>
          <circleGeometry args={[0.425, 48]} />
          <Glass opacity={0.1} tint="#fff8e6" edge={0.3} />
        </mesh>
        {[0.15, 0.3].map((r) => (
          <mesh key={r} position={[0, 0.3, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r, 0.006, 6, 40]} />
            <ChromeMaterial />
          </mesh>
        ))}
        {[0, Math.PI / 2].map((a) => (
          <mesh key={a} position={[0, 0.3, 0]} rotation={[0, a, Math.PI / 2]}>
            <cylinderGeometry args={[0.006, 0.006, 0.86, 6]} />
            <ChromeMaterial />
          </mesh>
        ))}

        {/* Real light + soft beam that fades with distance */}
        <spotLight
          position={[0, 0.05, 0]}
          target={target}
          angle={0.5}
          penumbra={0.65}
          intensity={beam ? 22 : 6}
          distance={7}
          decay={1.4}
          color="#fff0c8"
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.02}
        />
        <primitive object={target} position={[0, 3, 0]} />
        {beam && (
          <mesh position={[0, 0.26 + 0.875, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
            <cylinderGeometry args={[0.95, 0.42, 1.75, 40, 1, true]} />
            <meshBasicMaterial
              map={coneTex}
              color="#ffe9a8"
              transparent
              opacity={0.22}
              depthWrite={false}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        )}
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Photovoltaic module                                                 */
/* ------------------------------------------------------------------ */

const PANEL_POS = new THREE.Vector3(0, 0.78, 0);
const PANEL_ROT = new THREE.Euler(0.46, -0.22, 0);
const PANEL_W = 1.56;
const PANEL_D = 1.1;

/** Monocrystalline cells: pseudo-square wafers with chamfered corners, busbars and fingers. */
function makePvMaps() {
  const W = 1536;
  const H = 1080;
  const cols = 6;
  const rows = 4;
  const gap = 14;
  const margin = 26;
  const cw = (W - margin * 2 - gap * (cols - 1)) / cols;
  const ch = (H - margin * 2 - gap * (rows - 1)) / rows;
  let seed = 9;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const cells: { x: number; y: number }[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: margin + c * (cw + gap), y: margin + r * (ch + gap) });
  const cham = cw * 0.11;
  const cellPath = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    ctx.beginPath();
    ctx.moveTo(x + cham, y);
    ctx.lineTo(x + cw - cham, y);
    ctx.lineTo(x + cw, y + cham);
    ctx.lineTo(x + cw, y + ch - cham);
    ctx.lineTo(x + cw - cham, y + ch);
    ctx.lineTo(x + cham, y + ch);
    ctx.lineTo(x, y + ch - cham);
    ctx.lineTo(x, y + cham);
    ctx.closePath();
  };
  const map = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = '#e6eaef'; // white backsheet between cells
    ctx.fillRect(0, 0, W, H);
    for (const cell of cells) {
      const g = ctx.createLinearGradient(cell.x, cell.y, cell.x + cw, cell.y + ch);
      const v = rnd() * 10;
      g.addColorStop(0, `rgb(${12 + v},${22 + v},${48 + v * 1.5})`);
      g.addColorStop(1, `rgb(${8 + v},${16 + v},${36 + v})`);
      ctx.fillStyle = g;
      cellPath(ctx, cell.x, cell.y);
      ctx.fill();
      // crystalline speckle
      for (let i = 0; i < 220; i++) {
        ctx.fillStyle = `rgba(90,120,190,${rnd() * 0.08})`;
        ctx.fillRect(cell.x + rnd() * cw, cell.y + rnd() * ch, 2, 2);
      }
      // fingers
      ctx.strokeStyle = 'rgba(190,200,215,0.32)';
      ctx.lineWidth = 1;
      for (let fy = cell.y + 6; fy < cell.y + ch - 4; fy += 7) {
        ctx.beginPath();
        ctx.moveTo(cell.x + 3, fy);
        ctx.lineTo(cell.x + cw - 3, fy);
        ctx.stroke();
      }
      // busbars
      ctx.fillStyle = '#c9ced6';
      for (let b = 1; b <= 3; b++) ctx.fillRect(cell.x + (cw * b) / 4 - 3, cell.y, 6, ch);
    }
    // interconnect ribbons at top/bottom margins
    ctx.fillStyle = '#b8bec7';
    ctx.fillRect(margin, 8, W - margin * 2, 8);
    ctx.fillRect(margin, H - 16, W - margin * 2, 8);
  });
  const rough = canvasTexture(
    W / 4,
    H / 4,
    (ctx) => {
      ctx.fillStyle = 'rgb(150,150,150)';
      ctx.fillRect(0, 0, W / 4, H / 4);
      ctx.fillStyle = 'rgb(60,60,60)';
      for (const cell of cells) for (let b = 1; b <= 3; b++) ctx.fillRect((cell.x + (cw * b) / 4 - 3) / 4, cell.y / 4, 2, ch / 4);
    },
    false,
  );
  return { map, rough };
}

export const PvModule: React.FC<{ watts: number; active: boolean }> = ({ watts, active }) => {
  const maps = useMemo(() => makePvMaps(), []);
  useEffect(
    () => () => {
      maps.map.dispose();
      maps.rough.dispose();
    },
    [maps],
  );
  // World-ish point of the junction box under the module, for the MC4 leads
  const jb = useMemo(() => new THREE.Vector3(0.42, -0.07, -0.28).applyEuler(PANEL_ROT).add(PANEL_POS), []);
  const volts = active ? 36.0 : 0;
  const amps = active && volts > 0 ? watts / volts : 0;
  const lcd = useMemo(
    () => createLcdTexture(`${active ? watts : 0} W`, `${volts.toFixed(1)} V   ${amps.toFixed(2)} A`),
    [active, watts, volts, amps],
  );
  useEffect(() => () => lcd.dispose(), [lcd]);
  const frameMat = <SteelMaterial color="#c3c8cf" roughness={0.34} />;

  return (
    <group>
      {/* Tilt stand: base rail, A-frame side brackets with slotted quadrants */}
      <RoundedBox args={[1.16, 0.05, 0.62]} radius={0.015} position={[0, 0.025, -0.02]} castShadow receiveShadow>
        <SteelMaterial color="#9aa3ad" roughness={0.4} />
      </RoundedBox>
      {[-0.5, 0.5].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Rod a={[0, 0.05, 0.22]} b={[0, 0.74, 0.02]} radius={0.022}>
            <SteelMaterial color="#b7bdc5" roughness={0.3} />
          </Rod>
          <Rod a={[0, 0.05, -0.26]} b={[0, 0.74, 0.0]} radius={0.022}>
            <SteelMaterial color="#b7bdc5" roughness={0.3} />
          </Rod>
          {/* Slotted angle quadrant + wing nut */}
          <mesh position={[x > 0 ? 0.03 : -0.03, 0.62, -0.04]} rotation={[0, Math.PI / 2, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.012, 24, 1, false, Math.PI * 0.95, Math.PI * 0.6]} />
            <SteelMaterial color="#aab1ba" roughness={0.35} />
          </mesh>
          <group position={[x > 0 ? 0.055 : -0.055, 0.76, 0]} rotation={[0, 0, Math.PI / 2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.03, 0.03, 0.035, 12]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, x > 0 ? -0.03 : 0.03, 0]} castShadow>
              <boxGeometry args={[0.14, 0.02, 0.018]} />
              <BrassMaterial />
            </mesh>
          </group>
        </group>
      ))}

      {/* Module */}
      <group position={PANEL_POS.toArray()} rotation={[PANEL_ROT.x, PANEL_ROT.y, PANEL_ROT.z]}>
        {/* Backsheet */}
        <mesh position={[0, -0.012, 0]} receiveShadow castShadow>
          <boxGeometry args={[PANEL_W - 0.04, 0.02, PANEL_D - 0.04]} />
          <meshStandardMaterial color="#eef1f4" roughness={0.6} />
        </mesh>
        {/* Cell layer under low-iron tempered glass with AR coating sheen */}
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[PANEL_W - 0.06, PANEL_D - 0.06]} />
          <meshPhysicalMaterial
            map={maps.map}
            roughnessMap={maps.rough}
            roughness={0.9}
            metalness={0.25}
            clearcoat={1}
            clearcoatRoughness={0.02}
            iridescence={0.35}
            iridescenceIOR={1.45}
            iridescenceThicknessRange={[220, 420]}
            emissive="#0b1d4a"
            emissiveIntensity={active ? 0.08 : 0}
          />
        </mesh>
        {/* Anodised aluminium frame with corner keys */}
        {[-1, 1].map((s) => (
          <group key={`z${s}`}>
            <mesh position={[0, 0.008, s * (PANEL_D / 2 - 0.012)]} castShadow>
              <boxGeometry args={[PANEL_W + 0.02, 0.05, 0.034]} />
              {frameMat}
            </mesh>
            <mesh position={[0, -0.05, s * (PANEL_D / 2 - 0.02)]} castShadow>
              <boxGeometry args={[PANEL_W, 0.07, 0.012]} />
              {frameMat}
            </mesh>
          </group>
        ))}
        {[-1, 1].map((s) => (
          <group key={`x${s}`}>
            <mesh position={[s * (PANEL_W / 2 - 0.002), 0.008, 0]} castShadow>
              <boxGeometry args={[0.034, 0.05, PANEL_D - 0.01]} />
              {frameMat}
            </mesh>
            <mesh position={[s * (PANEL_W / 2 - 0.01), -0.05, 0]} castShadow>
              <boxGeometry args={[0.012, 0.07, PANEL_D - 0.03]} />
              {frameMat}
            </mesh>
          </group>
        ))}
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}${sz}`} position={[sx * (PANEL_W / 2 - 0.002), 0.012, sz * (PANEL_D / 2 - 0.012)]}>
              <boxGeometry args={[0.04, 0.054, 0.04]} />
              <meshStandardMaterial color="#2a2e34" roughness={0.6} />
            </mesh>
          )),
        )}
        {/* Junction box */}
        <RoundedBox args={[0.3, 0.06, 0.2]} radius={0.012} position={[0.42, -0.055, -0.28]} castShadow>
          <meshStandardMaterial color="#1a1d22" roughness={0.55} />
        </RoundedBox>
        {/* Rating plate on the lower frame edge */}
        <mesh position={[0.48, 0.0, PANEL_D / 2 + 0.006]}>
          <planeGeometry args={[0.3, 0.035]} />
          <meshStandardMaterial color="#e5e7eb" roughness={0.5} />
        </mesh>
      </group>

      {/* MC4 leads from the junction box to the plinth's + / - binding posts */}
      <Cable points={[[jb.x, jb.y, jb.z], [0.62, 0.3, 0.05], [0.86, 0.08, 0.34], [1.0, 0.0, 0.42], [1.05, -0.1, 0.42]]} color="#b91c1c" />
      <Cable points={[[jb.x + 0.06, jb.y, jb.z], [0.66, 0.28, 0.12], [0.88, 0.07, 0.5], [1.0, 0.0, 0.58], [1.05, -0.1, 0.58]]} color="#16181c" />

      {/* Digital multimeter in a yellow holster reading the module output */}
      <group position={[-0.62, 0.0, 0.42]} rotation={[-0.55, 0.45, 0]}>
        <RoundedBox args={[0.3, 0.06, 0.48]} radius={0.03} position={[0, 0.03, 0]} castShadow>
          <meshPhysicalMaterial color="#f5b700" roughness={0.6} clearcoat={0.2} />
        </RoundedBox>
        <RoundedBox args={[0.25, 0.03, 0.42]} radius={0.015} position={[0, 0.06, 0]} castShadow>
          <meshStandardMaterial color="#2b2f36" roughness={0.45} />
        </RoundedBox>
        <mesh position={[0, 0.077, -0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.2, 0.11]} />
          <meshStandardMaterial map={lcd} emissive="#c6e0b4" emissiveIntensity={active ? 0.35 : 0.05} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.082, 0.08]} castShadow>
          <cylinderGeometry args={[0.06, 0.065, 0.03, 24]} />
          <RubberMaterial color="#121418" />
        </mesh>
        <mesh position={[0, 0.1, 0.08]} rotation={[0, 0.6, 0]}>
          <boxGeometry args={[0.02, 0.012, 0.1]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
        {[-0.07, 0, 0.07].map((x, i) => (
          <mesh key={x} position={[x, 0.078, 0.19]}>
            <cylinderGeometry args={[0.018, 0.018, 0.012, 14]} />
            <meshStandardMaterial color={i === 0 ? '#111' : i === 1 ? '#111' : '#b91c1c'} roughness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Desk fan                                                            */
/* ------------------------------------------------------------------ */

const ENAMEL = '#e9e4d8';

/** One domed wire guard: radial spokes + concentric rings, merged into a single mesh. */
function guardGeometry(rim: number, rimZ: number, centreZ: number, inner: number, spokes: number, rings: number[]) {
  const parts: THREE.BufferGeometry[] = [];
  const zAt = (r: number) => centreZ + (rimZ - centreZ) * Math.pow((r - inner) / (rim - inner), 1.6);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) {
      const r = inner + ((rim - inner) * k) / 10;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, zAt(r)));
    }
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0055, 5, false));
  }
  for (const r of rings) {
    const t = new THREE.TorusGeometry(r, 0.006, 5, 72);
    t.translate(0, 0, zAt(r));
    parts.push(t);
  }
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

/** Fan blade with real twist (pitch decreases toward the tip). */
function bladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.04, 0.06);
  s.bezierCurveTo(-0.17, 0.18, -0.17, 0.36, -0.06, 0.42);
  s.bezierCurveTo(0.04, 0.46, 0.14, 0.4, 0.13, 0.28);
  s.bezierCurveTo(0.12, 0.17, 0.06, 0.1, 0.04, 0.06);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 18 });
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = Math.max(0, v.y);
    const pitch = 0.62 - r * 0.7; // radians of twist about the radial (y) axis
    const c = Math.cos(pitch);
    const sn = Math.sin(pitch);
    const x = v.x * c - v.z * sn;
    const z = v.x * sn + v.z * c;
    p.setXYZ(i, x, v.y, z - r * r * 0.12); // slight forward cup
  }
  g.computeVertexNormals();
  return g;
}

export const DeskFan: React.FC<{ fanRef: React.RefObject<THREE.Group | null>; spinning: boolean; children?: React.ReactNode }> = ({ fanRef, spinning, children }) => {
  const geos = useMemo(() => {
    const front = guardGeometry(0.5, 0.12, 0.31, 0.1, 36, [0.18, 0.27, 0.36, 0.44]);
    const rear = guardGeometry(0.49, 0.08, -0.1, 0.13, 30, [0.22, 0.33, 0.43]);
    const blade = bladeGeometry();
    const motor = new THREE.LatheGeometry(
      [
        [0, -0.32],
        [0.07, -0.31],
        [0.13, -0.27],
        [0.165, -0.18],
        [0.17, -0.06],
        [0.15, 0.02],
        [0.08, 0.05],
        [0, 0.05],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      40,
    );
    motor.rotateX(Math.PI / 2);
    const baseG = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.4, 0],
        [0.41, 0.015],
        [0.4, 0.06],
        [0.33, 0.1],
        [0.12, 0.12],
        [0, 0.12],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      64,
    );
    return { front, rear, blade, motor, baseG };
  }, []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const blurTex = useMemo(
    () =>
      canvasTexture(256, 256, (ctx) => {
        const g = ctx.createRadialGradient(128, 128, 20, 128, 128, 126);
        g.addColorStop(0, 'rgba(190,225,255,0)');
        g.addColorStop(0.25, 'rgba(190,225,255,0.5)');
        g.addColorStop(0.85, 'rgba(190,225,255,0.35)');
        g.addColorStop(1, 'rgba(190,225,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
      }),
    [],
  );
  useEffect(() => () => blurTex.dispose(), [blurTex]);
  const bladeMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#8cc8f0',
        transparent: true,
        opacity: spinning ? 0.35 : 0.72,
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [spinning],
  );
  useEffect(() => () => bladeMat.dispose(), [bladeMat]);

  return (
    <group>
      {/* Enamel base with piano-key speed switches */}
      <group scale={[1, 1, 0.86]}>
        <mesh geometry={geos.baseG} castShadow receiveShadow>
          <PaintMaterial color={ENAMEL} roughness={0.28} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.006, 0]}>
          <torusGeometry args={[0.37, 0.012, 8, 56]} />
          <RubberMaterial color="#1b1d21" />
        </mesh>
      </group>
      <mesh position={[0, 0.11, 0.2]} rotation={[-0.35, 0, 0]}>
        <boxGeometry args={[0.36, 0.02, 0.1]} />
        <ChromeMaterial roughness={0.15} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const pressed = spinning ? i === 2 : i === 0;
        return (
          <RoundedBox
            key={i}
            args={[0.07, 0.035, 0.09]}
            radius={0.01}
            position={[-0.12 + i * 0.08, pressed ? 0.11 : 0.125, 0.2]}
            rotation={[-0.35, 0, 0]}
            castShadow
          >
            <meshPhysicalMaterial color={i === 0 ? '#3f3f46' : '#f8fafc'} roughness={0.25} clearcoat={0.8} />
          </RoundedBox>
        );
      })}
      {/* Chrome telescopic stem with locking collar and tilt yoke */}
      <mesh position={[0, 0.36, -0.04]} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 0.5, 24]} />
        <ChromeMaterial />
      </mesh>
      <mesh position={[0, 0.62, -0.04]} castShadow>
        <cylinderGeometry args={[0.032, 0.032, 0.18, 20]} />
        <ChromeMaterial />
      </mesh>
      <mesh position={[0, 0.6, -0.04]} castShadow>
        <cylinderGeometry args={[0.056, 0.056, 0.05, 24]} />
        <PaintMaterial color={ENAMEL} roughness={0.3} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.74, -0.04]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <torusGeometry args={[0.2, 0.022, 10, 40, Math.PI]} />
        <PaintMaterial color={ENAMEL} roughness={0.3} metalness={0.1} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[s * 0.22, 0.94, -0.04]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.04, 16]} />
          <BrassMaterial />
        </mesh>
      ))}

      {/* Head */}
      <group position={[0, 0.96, 0]}>
        <mesh geometry={geos.motor} castShadow receiveShadow>
          <PaintMaterial color={ENAMEL} roughness={0.26} metalness={0.12} />
        </mesh>
        {/* Rear vent louvres */}
        {[0.05, 0.085, 0.12].map((r) => (
          <mesh key={r} position={[0, 0, -0.318]}>
            <torusGeometry args={[r, 0.008, 6, 32]} />
            <meshStandardMaterial color="#3a3d42" roughness={0.6} />
          </mesh>
        ))}
        {/* Oscillation knob */}
        <mesh position={[0, 0.17, -0.18]} castShadow>
          <cylinderGeometry args={[0.025, 0.03, 0.08, 14]} />
          <ChromeMaterial />
        </mesh>
        {/* Chrome motor bell + shaft */}
        <mesh position={[0, 0, 0.06]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.085, 0.1, 0.05, 28]} />
          <ChromeMaterial roughness={0.1} />
        </mesh>

        {/* Rear guard + rim band with clips */}
        <mesh geometry={geos.rear} castShadow>
          <ChromeMaterial roughness={0.12} />
        </mesh>
        <mesh position={[0, 0, 0.1]} castShadow>
          <torusGeometry args={[0.5, 0.016, 10, 72]} />
          <ChromeMaterial />
        </mesh>
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.1]} rotation={[0, 0, a]}>
              <boxGeometry args={[0.03, 0.04, 0.06]} />
              <ChromeMaterial roughness={0.15} />
            </mesh>
          );
        })}

        {/* Rotor: spinner + 4 twisted translucent blades */}
        <group ref={fanRef} position={[0, 0, 0.14]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.085, 0.06, 24]} />
            <ChromeMaterial />
          </mesh>
          <mesh position={[0, 0, 0.04]} scale={[1, 1, 0.75]}>
            <sphereGeometry args={[0.075, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <ChromeMaterial />
          </mesh>
          {[0, 1, 2, 3].map((b) => (
            <group key={b} rotation={[0, 0, (b * Math.PI) / 2]}>
              <mesh geometry={geos.blade} material={bladeMat} renderOrder={GLASS_RENDER_ORDER} castShadow />
            </group>
          ))}
        </group>
        {spinning && (
          <mesh position={[0, 0, 0.15]} renderOrder={GLASS_RENDER_ORDER + 1}>
            <circleGeometry args={[0.46, 48]} />
            <meshBasicMaterial map={blurTex} transparent opacity={0.45} depthWrite={false} />
          </mesh>
        )}

        {/* Front domed guard + badge */}
        <mesh geometry={geos.front} castShadow>
          <ChromeMaterial roughness={0.12} />
        </mesh>
        <mesh position={[0, 0, 0.315]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.016, 32]} />
          <PaintMaterial color={ENAMEL} roughness={0.25} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0, 0.325]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, 0.006, 32]} />
          <BrassMaterial roughness={0.2} />
        </mesh>
        {children}
      </group>

      {/* Mains lead from the fan base to the plinth terminals */}
      <Cable
        points={[
          [-0.1, 0.05, -0.3],
          [-0.4, 0.03, -0.25],
          [-0.75, 0.02, 0.1],
          [-0.92, 0.0, 0.42],
          [-1.02, -0.1, 0.42],
        ]}
        radius={0.014}
        color="#16181c"
      />
    </group>
  );
};
