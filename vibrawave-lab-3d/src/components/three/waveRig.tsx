import React, { useEffect, useMemo } from 'react';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { LabLabel } from './LabLabel';
import { getBrushedMetalMaps } from './pbr/textures';
import { TABLE_TOP_Y } from './SceneViewport';

// ---------------------------------------------------------------------------
// Rope: a tube whose centre line is rewritten every frame (no per-frame allocation).
// ---------------------------------------------------------------------------

export interface RopeGeometryHandle {
  geometry: THREE.BufferGeometry;
  /** Rewrite the tube around the polyline (xs[i], ys[i], 0). `u` is the texture coordinate along the rope. */
  update: (xs: Float32Array, ys: Float32Array, us: Float32Array) => void;
}

export function createRopeGeometry(samples: number, radial: number, radius: number): RopeGeometryHandle {
  const ring = radial + 1;
  const positions = new Float32Array(samples * ring * 3);
  const normals = new Float32Array(samples * ring * 3);
  const uvs = new Float32Array(samples * ring * 2);
  const index: number[] = [];
  for (let i = 0; i < samples - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * ring + j;
      const b = (i + 1) * ring + j;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(index);
  // The rope never leaves this volume; a fixed bound avoids recomputing it every frame.
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 30);

  const cos = Array.from({ length: ring }, (_, j) => Math.cos((j / radial) * Math.PI * 2));
  const sin = Array.from({ length: ring }, (_, j) => Math.sin((j / radial) * Math.PI * 2));

  const update = (xs: Float32Array, ys: Float32Array, us: Float32Array) => {
    for (let i = 0; i < samples; i++) {
      const i0 = Math.max(0, i - 1);
      const i1 = Math.min(samples - 1, i + 1);
      let tx = xs[i1] - xs[i0];
      let ty = ys[i1] - ys[i0];
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      // Normal in the plane of the wave, binormal along z.
      const nx = -ty;
      const ny = tx;
      for (let j = 0; j < ring; j++) {
        const k = i * ring + j;
        const ox = nx * cos[j];
        const oy = ny * cos[j];
        const oz = sin[j];
        positions[k * 3] = xs[i] + ox * radius;
        positions[k * 3 + 1] = ys[i] + oy * radius;
        positions[k * 3 + 2] = oz * radius;
        normals[k * 3] = ox;
        normals[k * 3 + 1] = oy;
        normals[k * 3 + 2] = oz;
        uvs[k * 2] = us[i];
        uvs[k * 2 + 1] = j / radial;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
    geometry.attributes.uv.needsUpdate = true;
  };

  return { geometry, update };
}

/** 1 inside the rope, easing to 0 over the last `taper` units before the absorbing end. */
export function absorberEnvelope(x: number, endX: number, taper: number) {
  const d = (endX - x) / taper;
  if (d >= 1) return 1;
  if (d <= 0) return 0;
  return d * d * (3 - 2 * d);
}

// ---------------------------------------------------------------------------
// Mechanical wave driver: housing with a frequency read-out and a drive rod.
// ---------------------------------------------------------------------------

export const DRIVER_HOUSING_TOP = TABLE_TOP_Y + 1.6;

export function useLcdTexture(text: string, fontPx = 54) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { canvas: c, texture: t };
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0b1a12';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#5dff9b';
    ctx.font = `bold ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
    texture.needsUpdate = true;
  }, [canvas, texture, text, fontPx]);
  return texture;
}

interface WaveDriverProps {
  /** x of the drive rod (where the rope or slinky is attached). */
  rodX: number;
  /** Text on the front display, e.g. "1.50 Hz". */
  display: string;
  /** Vertical driver (rope) or horizontal pusher (slinky). */
  orientation: 'vertical' | 'horizontal';
  /** Height of the housing top (defaults to the vertical driver's). */
  topY?: number;
  children?: React.ReactNode;
}

/** Bench-top signal-driven vibrator in powder-coated steel, standing on rubber feet. */
export const WaveDriver: React.FC<WaveDriverProps> = ({ rodX, display, orientation, topY = DRIVER_HOUSING_TOP, children }) => {
  const lcd = useLcdTexture(display);
  const metal = useMemo(() => getBrushedMetalMaps([1, 1]), []);
  const w = 1.25;
  const h = topY - TABLE_TOP_Y;
  const d = 1.15;
  const cx = orientation === 'vertical' ? rodX - 0.32 : rodX - w / 2 - 0.12;
  const cy = TABLE_TOP_Y + h / 2 + 0.06;
  return (
    <group>
      <RoundedBox args={[w, h - 0.06, d]} radius={0.07} smoothness={4} position={[cx, cy, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#2b3038" roughness={0.55} metalness={0.15} clearcoat={0.35} clearcoatRoughness={0.4} />
      </RoundedBox>
      {/* Rubber feet */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[cx + sx * (w / 2 - 0.15), TABLE_TOP_Y + 0.03, sz * (d / 2 - 0.15)]}>
            <cylinderGeometry args={[0.09, 0.1, 0.06, 16]} />
            <meshStandardMaterial color="#111317" roughness={0.9} />
          </mesh>
        ))
      )}
      {/* Front panel: display, knob, terminals */}
      <group position={[cx, cy, d / 2 + 0.002]}>
        <mesh position={[0, 0.28, 0]}>
          <planeGeometry args={[0.8, 0.3]} />
          <meshStandardMaterial map={lcd} emissive="#ffffff" emissiveMap={lcd} emissiveIntensity={0.9} roughness={0.3} />
        </mesh>
        <mesh position={[-0.28, -0.2, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.11, 0.12, 0.07, 24]} />
          <meshStandardMaterial color="#c9ced6" metalness={0.9} roughness={0.25} {...metal} />
        </mesh>
        {[
          { x: 0.16, c: '#d32f2f' },
          { x: 0.36, c: '#1a1a1a' },
        ].map((t) => (
          <mesh key={t.x} position={[t.x, -0.2, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.055, 0.055, 0.07, 16]} />
            <meshStandardMaterial color={t.c} roughness={0.4} />
          </mesh>
        ))}
      </group>
      {/* Bushing the rod slides through */}
      {orientation === 'vertical' ? (
        <mesh position={[rodX, topY + 0.04, 0]}>
          <cylinderGeometry args={[0.14, 0.16, 0.1, 24]} />
          <meshStandardMaterial color="#c8953a" metalness={1} roughness={0.3} />
        </mesh>
      ) : null}
      {children}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Absorbing end clamp on a retort stand
// ---------------------------------------------------------------------------

export const DamperStand: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const metal = useMemo(() => getBrushedMetalMaps([1, 2]), []);
  const postH = y + 0.55 - TABLE_TOP_Y;
  return (
    <group position={[x, 0, 0]}>
      {/* Base plate */}
      <RoundedBox args={[0.9, 0.12, 1.0]} radius={0.03} smoothness={3} position={[0.25, TABLE_TOP_Y + 0.06, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#20242a" metalness={0.6} roughness={0.45} />
      </RoundedBox>
      {/* Post */}
      <mesh position={[0.35, TABLE_TOP_Y + postH / 2, -0.25]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, postH, 20]} />
        <meshStandardMaterial color="#cfd5dc" metalness={0.95} roughness={0.22} {...metal} />
      </mesh>
      {/* Boss head + arm */}
      <mesh position={[0.35, y, -0.25]} castShadow>
        <boxGeometry args={[0.16, 0.16, 0.16]} />
        <meshStandardMaterial color="#2b3038" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0.18, y, -0.12]} rotation={[0, Math.PI / 4, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.4, 12]} />
        <meshStandardMaterial color="#cfd5dc" metalness={0.95} roughness={0.22} />
      </mesh>
      {/* Foam-lined jaws gripping the rope end */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0.02, y + s * 0.11, 0]} castShadow>
          <boxGeometry args={[0.42, 0.14, 0.34]} />
          <meshStandardMaterial color="#3a3f47" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Measuring tape exactly one wavelength long
// ---------------------------------------------------------------------------

function useTapeTexture(lengthM: number) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 64;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { canvas: c, texture: t };
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = '#f5c518';
    ctx.fillRect(0, 0, W, H);
    const pxPerM = W / lengthM;
    const minor = lengthM > 6 ? 0.5 : lengthM > 1.5 ? 0.1 : 0.05;
    const major = lengthM > 6 ? 1 : lengthM > 1.5 ? 0.5 : 0.25;
    ctx.fillStyle = '#1b1b1b';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textBaseline = 'bottom';
    for (let m = 0, n = 0; m <= lengthM + 1e-6; n++, m = n * minor) {
      const x = Math.min(W - 2, m * pxPerM);
      const isMajor = Math.abs(m / major - Math.round(m / major)) < 1e-6;
      ctx.fillRect(x, 0, isMajor ? 3 : 2, isMajor ? H * 0.5 : H * 0.28);
      if (isMajor && m > 0 && m < lengthM - major * 0.4) {
        ctx.textAlign = 'center';
        ctx.fillText(`${Number(m.toFixed(2))}`, x, H - 4);
      }
    }
    texture.needsUpdate = true;
  }, [canvas, texture, lengthM]);
  return texture;
}

interface WavelengthTapeProps {
  wavelength: number;
  /** Centre of the tape (scene x). */
  centerX: number;
  y: number;
  /** Rope extent: the tape never runs past it. */
  minX: number;
  maxX: number;
  /** Top of the dashed guides at both ends (to line them up with crests). */
  guideTopY: number;
  labelBelow?: boolean;
  caption?: string;
}

export const WavelengthTape: React.FC<WavelengthTapeProps> = ({
  wavelength,
  centerX,
  y,
  minX,
  maxX,
  guideTopY,
  labelBelow = true,
  caption = '1 λ',
}) => {
  const span = maxX - minX;
  const tooLong = wavelength > span;
  const len = Math.min(wavelength, span);
  const x0 = Math.max(minX, Math.min(maxX - len, centerX - len / 2));
  const x1 = x0 + len;
  const tex = useTapeTexture(len);
  const z = 0.32;
  const fmt = wavelength.toFixed(2).replace('.', ',');
  return (
    <group>
      <mesh position={[(x0 + x1) / 2, y, z]} castShadow>
        <boxGeometry args={[len, 0.2, 0.02]} />
        <meshStandardMaterial attach="material-0" color="#d9a90f" />
        <meshStandardMaterial attach="material-1" color="#d9a90f" />
        <meshStandardMaterial attach="material-2" color="#e6b70f" />
        <meshStandardMaterial attach="material-3" color="#b38a0b" />
        <meshStandardMaterial attach="material-4" map={tex} roughness={0.45} metalness={0.1} />
        <meshStandardMaterial attach="material-5" color="#d9a90f" />
      </mesh>
      {/* End stops */}
      {[x0, x1].map((x) => (
        <mesh key={x} position={[x, y, z]} castShadow>
          <boxGeometry args={[0.035, 0.32, 0.06]} />
          <meshStandardMaterial color="#1f2937" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      {/* Guides up to the wave, to line the ends up with two neighbouring crests */}
      {[x0, x1].map((x) => (
        <Line
          key={`g${x}`}
          points={[
            [x, y + 0.16, z],
            [x, guideTopY, z],
          ]}
          color="#b45309"
          lineWidth={1.4}
          dashed
          dashSize={0.1}
          gapSize={0.07}
        />
      ))}
      <LabLabel
        position={[(x0 + x1) / 2, labelBelow ? y - 0.34 : y + 0.36, z]}
        text={tooLong ? `${caption} = ${fmt} m (lebih panjang dari tali)` : `${caption} = ${fmt} m`}
        color="#92400e"
        fontSize={0.24}
      />
    </group>
  );
};
