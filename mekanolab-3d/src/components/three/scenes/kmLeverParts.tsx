import React, { useEffect, useMemo } from 'react';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps, getGranularMaps } from '../pbr/textures';
import { ChromeMaterial, RubberMaterial, SteelMaterial } from '../labMaterials';

/* ============================================================================
 * Lab KM 4A — precision lever apparatus parts (beam, rider clamps, pivot head,
 * slotted-mass hanger, cast base, table anchor). Geometry conventions:
 *  - Beam frame: fulcrum at origin, beam along +X, 2.8 world units per metre.
 *  - Beam body z in [-BEAM_HALF_D, +BEAM_HALF_D], y in [-BEAM_HALF_H, +BEAM_HALF_H].
 *  - Hang frames: origin = bottom contact of a rider's eye ring; parts hang along -Y.
 * ========================================================================== */

type V3 = [number, number, number];

export const UNITS_PER_M = 2.8;
export const BEAM_X_MIN = -2.6;
export const BEAM_X_MAX = 3.1;
export const BEAM_HALF_H = 0.065;
export const BEAM_HALF_D = 0.18;
/** Distance (beam frame, along -Y) from beam axis to the rider eye-ring bottom contact. */
export const RIDER_EYE_DROP = 0.173;
/** Column / pivot head axis sits behind the beam plane. */
export const COLUMN_Z = -0.5;

const SCALE_X_MIN = -2.56;
const SCALE_X_MAX = 3.06;
const SCALE_H = 0.11;

/* ------------------------------------------------------------------ */
/* Procedural textures (module-cached)                                 */
/* ------------------------------------------------------------------ */

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  return { c, ctx };
}

function heightToNormal(h: Float32Array, w: number, hh: number, strength: number) {
  const { c, ctx } = canvas(w, hh);
  const img = ctx.createImageData(w, hh);
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (h[y * w + ((x + 1) % w)] - h[y * w + ((x - 1 + w) % w)]) * strength;
      const dy = (h[((y + 1) % hh) * w + x] - h[((y - 1 + hh) % hh) * w + x]) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * w + x) * 4;
      img.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function tex(c: HTMLCanvasElement, srgb: boolean, wrap: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

let knurlTex: THREE.Texture | null = null;
/** Diamond knurl normal map (tiles around a cylinder side). */
function getKnurlNormal() {
  if (knurlTex) return knurlTex;
  const S = 128;
  const P = 16;
  const h = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const a = (((x + y) % P) + P) % P / P;
      const b = (((x - y) % P) + P) % P / P;
      h[y * S + x] = Math.min(1 - Math.abs(2 * a - 1), 1 - Math.abs(2 * b - 1));
    }
  }
  knurlTex = tex(heightToNormal(h, S, S, 2.4), false, true);
  knurlTex.repeat.set(5, 1);
  return knurlTex;
}

let cordTex: { map: THREE.Texture; normal: THREE.Texture } | null = null;
/** Braided waxed-cotton cord: one tile = circumference (u) x one braid pitch (v). */
function getCordMaps() {
  if (cordTex) return cordTex;
  const S = 128;
  const N = 3;
  const h = new Float32Array(S * S);
  const { c, ctx } = canvas(S, S);
  const img = ctx.createImageData(S, S);
  for (let py = 0; py < S; py++) {
    for (let px = 0; px < S; px++) {
      const u = (px + 0.5) / S;
      const v = (py + 0.5) / S;
      const a = (u - v) * N;
      const b = (u + v) * N;
      const fa = a - Math.floor(a);
      const fb = b - Math.floor(b);
      const topA = ((Math.floor(a) + Math.floor(b)) & 1) === 0;
      const across = topA ? fa : fb;
      const along = topA ? fb : fa;
      const hg = Math.pow(Math.sin(Math.PI * across), 0.6) * (0.55 + 0.45 * Math.sin(Math.PI * along));
      h[py * S + px] = hg;
      const shade = 0.55 + 0.45 * hg;
      const i = (py * S + px) * 4;
      img.data[i] = 236 * shade;
      img.data[i + 1] = 228 * shade;
      img.data[i + 2] = 206 * shade;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  cordTex = { map: tex(c, true, true), normal: tex(heightToNormal(h, S, S, 2.2), false, true) };
  return cordTex;
}

const scaleCache = new Map<string, THREE.Texture>();
/**
 * Printed ivory-enamel centre-zero cm scale for the beam faces. 1 cm ticks, numbered every 10 cm.
 * `mirrored` is for the back face (plane turned 180 deg about Y): tick positions are mirrored so they
 * still line up with world cm, while the numerals stay readable.
 */
function getBeamScaleTexture(mirrored: boolean): THREE.Texture {
  const key = mirrored ? 'back' : 'front';
  const hit = scaleCache.get(key);
  if (hit) return hit;
  const W = 8192;
  const H = 160;
  const { c, ctx } = canvas(W, H);
  const span = SCALE_X_MAX - SCALE_X_MIN;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f6f1e4');
  g.addColorStop(0.5, '#fbf7ec');
  g.addColorStop(1, '#efe8d6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1f2630';
  ctx.fillRect(0, 4, W, 3);
  ctx.fillRect(0, H - 7, W, 3);

  const toPx = (cm: number) => {
    const x = (cm / 100) * UNITS_PER_M;
    return mirrored ? ((SCALE_X_MAX - x) / span) * W : ((x - SCALE_X_MIN) / span) * W;
  };

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (let cm = -95; cm <= 112; cm++) {
    const px = toPx(cm);
    if (px < 24 || px > W - 24) continue;
    const major = cm % 10 === 0;
    const mid = cm % 5 === 0;
    if (cm === 0) {
      ctx.fillStyle = '#c81e1e';
      ctx.fillRect(px - 3.5, 7, 7, 100);
      ctx.font = 'bold 50px "Google Sans", system-ui, sans-serif';
      ctx.fillText('0', px, 150);
      continue;
    }
    ctx.fillStyle = '#151b23';
    const len = major ? 58 : mid ? 42 : 24;
    const lw = major ? 4 : mid ? 3 : 2;
    ctx.fillRect(px - lw / 2, 7, lw, len);
    if (major) {
      ctx.font = 'bold 46px "Google Sans", system-ui, sans-serif';
      ctx.fillText(`${Math.abs(cm)}`, px, 112);
    }
  }

  // Arm captions printed between numerals along the bottom edge
  ctx.font = '600 24px "Google Sans", system-ui, sans-serif';
  ctx.fillStyle = '#9a3412';
  ctx.fillText('<  LENGAN BEBAN  lb  (cm)', toPx(-45), 146);
  ctx.fillStyle = '#075985';
  ctx.fillText('LENGAN KUASA  lk  (cm)  >', toPx(45), 146);
  ctx.fillStyle = '#4b5563';
  ctx.font = '600 20px "Google Sans", system-ui, sans-serif';
  ctx.fillText('MEKANOLAB  ·  KELAS 0,5', toPx(95), 146);

  const t = tex(c, true, false);
  scaleCache.set(key, t);
  return t;
}

const PROT_R = 0.73;
const PROT_IN = 0.42;
let protTex: THREE.Texture | null = null;
/** Ivory enamel tilt-arc graduated +-30 deg (1 deg ticks), mapped on a RingGeometry of outer radius PROT_R. */
function getTiltArcTexture() {
  if (protTex) return protTex;
  const S = 1024;
  const { c, ctx } = canvas(S, S);
  const P = (x: number, y: number): [number, number] => [((x / PROT_R + 1) / 2) * S, (1 - (y / PROT_R + 1) / 2) * S];
  const cx = S / 2;
  const cy = S / 2;
  const k = S / 2 / PROT_R;
  // Enamel band
  ctx.fillStyle = '#f5f0e2';
  ctx.beginPath();
  ctx.arc(cx, cy, PROT_R * k, 0, Math.PI * 2);
  ctx.arc(cx, cy, PROT_IN * k, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.strokeStyle = '#1f2630';
  ctx.lineWidth = 3;
  for (const r of [PROT_R - 0.012, PROT_IN + 0.012]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Coloured zones: green +-1 deg (balanced band), soft amber beyond
  const zone = (d0: number, d1: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    const a0 = -((90 + d1) * Math.PI) / 180;
    const a1 = -((90 + d0) * Math.PI) / 180;
    ctx.arc(cx, cy, (PROT_R - 0.016) * k, a0, a1);
    ctx.arc(cx, cy, (PROT_R - 0.05) * k, a1, a0, true);
    ctx.fill();
  };
  zone(-1.2, 1.2, 'rgba(16,185,129,0.85)');
  zone(1.2, 31, 'rgba(245,158,11,0.28)');
  zone(-31, -1.2, 'rgba(245,158,11,0.28)');

  for (let d = -30; d <= 30; d++) {
    const a = ((90 + d) * Math.PI) / 180;
    const major = d % 10 === 0;
    const mid = d % 5 === 0;
    const len = major ? 0.1 : mid ? 0.07 : 0.042;
    const [x0, y0] = P(Math.cos(a) * (PROT_R - 0.014), Math.sin(a) * (PROT_R - 0.014));
    const [x1, y1] = P(Math.cos(a) * (PROT_R - 0.014 - len), Math.sin(a) * (PROT_R - 0.014 - len));
    ctx.strokeStyle = d === 0 ? '#c81e1e' : '#151b23';
    ctx.lineWidth = major ? 5 : mid ? 3.5 : 2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    if (major) {
      const [tx, ty] = P(Math.cos(a) * 0.555, Math.sin(a) * 0.555);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(-(d * Math.PI) / 180);
      ctx.fillStyle = d === 0 ? '#c81e1e' : '#151b23';
      ctx.font = 'bold 44px "Google Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d === 0 ? '0°' : `${Math.abs(d)}`, 0, 0);
      ctx.restore();
    }
  }
  const [lx, ly] = P(0, 0.47);
  ctx.fillStyle = '#374151';
  ctx.font = '600 24px "Google Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUDUT KEMIRINGAN (°)', lx, ly);
  protTex = tex(c, true, false);
  return protTex;
}

/* ------------------------------------------------------------------ */
/* Materials                                                           */
/* ------------------------------------------------------------------ */

const NS_PEEL = new THREE.Vector2(0.22, 0.22);
const NS_BRUSH = new THREE.Vector2(0.12, 0.12);
const NS_KNURL = new THREE.Vector2(0.9, 0.9);

/** Hammertone stove-enamel cast iron. */
export const HammertoneEnamel: React.FC<{ color?: string; roughness?: number }> = ({ color = '#1f3a5c', roughness = 0.46 }) => {
  const maps = useMemo(() => getGranularMaps('#808080', 0.22, [4, 4]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={0.32}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={NS_PEEL}
      clearcoat={0.75}
      clearcoatRoughness={0.28}
      envMapIntensity={1.1}
    />
  );
};

/** Satin clear-anodised aluminium (brushed along the part's U). */
export const AnodisedAluminium: React.FC<{
  color?: string;
  roughness?: number;
  repeat?: [number, number];
  metalness?: number;
  envMapIntensity?: number;
  clearcoat?: number;
}> = ({ color = '#cfd5dc', roughness = 0.32, repeat = [6, 1], metalness = 0.88, envMapIntensity = 1.5, clearcoat = 0.35 }) => {
  const maps = useMemo(() => getBrushedMetalMaps(repeat), [repeat]);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={metalness}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={NS_BRUSH}
      clearcoat={clearcoat}
      clearcoatRoughness={0.2}
      envMapIntensity={envMapIntensity}
    />
  );
};

/** Machined brass with a fine (not grainy) brushed normal. */
const SatinBrass: React.FC<{ color?: string; roughness?: number }> = ({ color = '#d6a23e', roughness = 0.24 }) => {
  const maps = useMemo(() => getBrushedMetalMaps([1, 1]), []);
  return (
    <meshPhysicalMaterial
      color={color}
      metalness={1}
      roughness={roughness}
      normalMap={maps.normalMap}
      normalScale={NS_BRUSH}
      clearcoat={0.3}
      clearcoatRoughness={0.14}
      envMapIntensity={1.0}
    />
  );
};

const KnurledBrass: React.FC = () => (
  <meshPhysicalMaterial
    color="#cf9d45"
    metalness={1}
    roughness={0.34}
    normalMap={getKnurlNormal()}
    normalScale={NS_KNURL}
    clearcoat={0.2}
    clearcoatRoughness={0.3}
  />
);

const PrintedEnamel: React.FC<{ map: THREE.Texture }> = ({ map }) => (
  <meshPhysicalMaterial map={map} roughness={0.38} metalness={0} clearcoat={0.55} clearcoatRoughness={0.12} envMapIntensity={0.8} />
);

/* ------------------------------------------------------------------ */
/* Small hardware                                                      */
/* ------------------------------------------------------------------ */

const DomeScrew: React.FC<{ position: V3; rotation?: V3; r?: number }> = ({ position, rotation = [0, 0, 0], r = 0.014 }) => (
  <mesh position={position} rotation={rotation} scale={[1, 0.45, 1]}>
    <sphereGeometry args={[r, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
    <ChromeMaterial roughness={0.14} />
  </mesh>
);

/** Knurled thumb knob (axis +Y) on a steel stud. */
const ThumbKnob: React.FC<{ position: V3; rotation?: V3; r?: number; h?: number; cap?: string }> = ({
  position,
  rotation = [0, 0, 0],
  r = 0.045,
  h = 0.04,
  cap,
}) => (
  <group position={position} rotation={rotation}>
    <mesh castShadow>
      <cylinderGeometry args={[r, r, h, 28]} />
      <KnurledBrass />
    </mesh>
    <mesh position={[0, h / 2 + 0.004, 0]}>
      <cylinderGeometry args={[r * 0.86, r * 0.98, 0.008, 28]} />
      {cap ? <meshPhysicalMaterial color={cap} roughness={0.3} metalness={0.1} clearcoat={0.9} clearcoatRoughness={0.1} /> : <SatinBrass roughness={0.2} />}
    </mesh>
  </group>
);

/* ------------------------------------------------------------------ */
/* Beam                                                                */
/* ------------------------------------------------------------------ */

/** Anodised precision meter beam with printed scales both faces, brass hub & end caps, balance nuts. */
export const MeterBeam: React.FC = () => {
  const front = getBeamScaleTexture(false);
  const back = getBeamScaleTexture(true);
  const len = BEAM_X_MAX - BEAM_X_MIN;
  const cx = (BEAM_X_MAX + BEAM_X_MIN) / 2;
  const scaleCx = (SCALE_X_MAX + SCALE_X_MIN) / 2;
  const scaleW = SCALE_X_MAX - SCALE_X_MIN;
  const zFace = BEAM_HALF_D + 0.0045;
  return (
    <group>
      <RoundedBox args={[len, BEAM_HALF_H * 2, BEAM_HALF_D * 2]} radius={0.014} smoothness={3} position={[cx, 0, 0]} castShadow receiveShadow>
        <AnodisedAluminium repeat={[10, 1]} color="#3b434d" roughness={0.42} metalness={0.7} envMapIntensity={0.9} clearcoat={0.15} />
      </RoundedBox>
      <mesh position={[scaleCx, 0, zFace]}>
        <planeGeometry args={[scaleW, SCALE_H]} />
        <PrintedEnamel map={front} />
      </mesh>
      <mesh position={[scaleCx, 0, -zFace]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[scaleW, SCALE_H]} />
        <PrintedEnamel map={back} />
      </mesh>
      {/* Brass end caps + threaded balance studs with knurled trim nuts */}
      {[BEAM_X_MIN, BEAM_X_MAX].map((ex) => {
        const s = Math.sign(ex);
        return (
          <group key={ex} position={[ex, 0, 0]}>
            <RoundedBox args={[0.05, BEAM_HALF_H * 2 + 0.016, BEAM_HALF_D * 2 + 0.016]} radius={0.01} smoothness={2} castShadow>
              <SatinBrass roughness={0.22} />
            </RoundedBox>
            <mesh position={[s * 0.09, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.016, 0.016, 0.14, 12]} />
              <SteelMaterial roughness={0.3} />
            </mesh>
            <ThumbKnob position={[s * 0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]} r={0.042} h={0.05} />
          </group>
        );
      })}
      {/* Central brass bearing hub */}
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, 0.4, 40]} />
        <SatinBrass roughness={0.2} />
      </mesh>
      {/* Front visible ball bearing: outer race + balls (rotate with beam) */}
      <mesh position={[0, 0, 0.204]}>
        <torusGeometry args={[0.088, 0.014, 12, 40]} />
        <SteelMaterial roughness={0.2} />
      </mesh>
      {Array.from({ length: 11 }, (_, i) => {
        const a = (i / 11) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.064, Math.sin(a) * 0.064, 0.206]}>
            <sphereGeometry args={[0.0135, 12, 8]} />
            <ChromeMaterial roughness={0.1} />
          </mesh>
        );
      })}
      {/* Rear tilt needle (reads against the fixed arc on the pivot head) */}
      <group position={[0, 0, -0.226]}>
        <mesh position={[0, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.038, 24]} />
          <SatinBrass roughness={0.24} />
        </mesh>
        <mesh position={[0, 0.34, 0]} castShadow>
          <boxGeometry args={[0.014, 0.56, 0.008]} />
          <meshPhysicalMaterial color="#111418" roughness={0.35} metalness={0.4} clearcoat={0.6} />
        </mesh>
        <mesh position={[0, 0.67, 0]} rotation={[0, 0, Math.PI]}>
          <coneGeometry args={[0.016, 0.1, 3]} />
          <meshPhysicalMaterial color="#dc2626" roughness={0.3} metalness={0.1} clearcoat={0.8} />
        </mesh>
      </group>
    </group>
  );
};

/** Nickel-plated sliding rider (cursor) with window, red hairline, knurled locking screw and eye ring. */
export const RiderClamp: React.FC<{ x: number; accent: string }> = ({ x, accent }) => {
  const zIn = BEAM_HALF_D + 0.011;
  const plateT = 0.02;
  const zMid = zIn + plateT / 2;
  const bridgeY = BEAM_HALF_H + 0.004 + 0.018;
  return (
    <group position={[x, 0, 0]}>
      {/* Top & bottom bridges */}
      {[1, -1].map((s) => (
        <RoundedBox key={s} args={[0.17, 0.036, zIn * 2 + plateT * 2]} radius={0.009} smoothness={2} position={[0, s * bridgeY, 0]} castShadow receiveShadow>
          <SteelMaterial roughness={0.3} color="#dde2e8" />
        </RoundedBox>
      ))}
      {/* Back plate */}
      <mesh position={[0, 0, -zMid]} castShadow>
        <boxGeometry args={[0.17, (bridgeY - 0.018) * 2, plateT]} />
        <SteelMaterial roughness={0.3} color="#dde2e8" />
      </mesh>
      {/* Front window frame (side cheeks) */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.07, 0, zMid]} castShadow>
          <boxGeometry args={[0.03, (bridgeY - 0.018) * 2, plateT]} />
          <SteelMaterial roughness={0.3} color="#dde2e8" />
        </mesh>
      ))}
      {/* Red index hairline across the window */}
      <mesh position={[0, 0, zIn - 0.003]}>
        <boxGeometry args={[0.006, BEAM_HALF_H * 2 + 0.004, 0.003]} />
        <meshStandardMaterial color="#e11d1d" emissive="#b91c1c" emissiveIntensity={0.35} roughness={0.35} />
      </mesh>
      {/* Index pointer notches above/below window */}
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, s * (bridgeY + 0.0), zIn + plateT + 0.002]} rotation={[0, 0, s > 0 ? Math.PI : 0]}>
          <coneGeometry args={[0.016, 0.026, 3]} />
          <meshStandardMaterial color={accent} roughness={0.35} />
        </mesh>
      ))}
      {/* Locking thumbscrew */}
      <mesh position={[0, bridgeY + 0.018 + 0.012, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.026, 12]} />
        <SteelMaterial roughness={0.3} />
      </mesh>
      <ThumbKnob position={[0, bridgeY + 0.018 + 0.044, 0]} r={0.046} h={0.04} cap={accent} />
      {/* Eye stud + eye ring (ring in YZ plane so the hook/ring below interlocks) */}
      <mesh position={[0, -bridgeY - 0.018 - 0.006, 0]}>
        <cylinderGeometry args={[0.013, 0.013, 0.014, 12]} />
        <SteelMaterial roughness={0.3} />
      </mesh>
      <mesh position={[0, -(RIDER_EYE_DROP - 0.028), 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        <torusGeometry args={[0.028, 0.0085, 10, 22]} />
        <ChromeMaterial roughness={0.12} />
      </mesh>
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Stand                                                               */
/* ------------------------------------------------------------------ */

const LevellingFoot: React.FC<{ position: V3 }> = ({ position }) => (
  <group position={position}>
    <mesh position={[0, 0.009, 0]} receiveShadow castShadow>
      <cylinderGeometry args={[0.062, 0.068, 0.018, 24]} />
      <RubberMaterial color="#16181c" />
    </mesh>
    <mesh position={[0, 0.03, 0]} castShadow>
      <cylinderGeometry args={[0.04, 0.05, 0.024, 6]} />
      <SteelMaterial roughness={0.32} />
    </mesh>
    <ThumbKnob position={[0, 0.06, 0]} r={0.055} h={0.03} />
    <mesh position={[0, 0.085, 0]}>
      <cylinderGeometry args={[0.016, 0.016, 0.04, 12]} />
      <SteelMaterial roughness={0.3} />
    </mesh>
  </group>
);

/** Circular bull's-eye spirit level in a brass bezel (opaque, no transmission). */
const BubbleLevel: React.FC<{ position: V3 }> = ({ position }) => (
  <group position={position}>
    <mesh position={[0, 0.02, 0]} castShadow>
      <cylinderGeometry args={[0.1, 0.104, 0.04, 36]} />
      <SatinBrass roughness={0.32} />
    </mesh>
    <mesh position={[0, 0.0405, 0]}>
      <cylinderGeometry args={[0.078, 0.078, 0.002, 36]} />
      <meshPhysicalMaterial color="#b8e06a" roughness={0.06} metalness={0} clearcoat={1} clearcoatRoughness={0.03} emissive="#5b7a12" emissiveIntensity={0.12} />
    </mesh>
    <mesh position={[0, 0.0425, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.03, 0.036, 32]} />
      <meshStandardMaterial color="#111827" roughness={0.4} />
    </mesh>
    <mesh position={[0, 0.0415, 0]} scale={[1, 0.28, 1]}>
      <sphereGeometry args={[0.024, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshPhysicalMaterial color="#f7fde8" roughness={0.04} clearcoat={1} clearcoatRoughness={0.02} />
    </mesh>
    <mesh position={[0, 0.042, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.083, 0.008, 8, 36]} />
      <SatinBrass roughness={0.3} />
    </mesh>
  </group>
);

/**
 * Heavy hammertone base (behind the beam plane so loads/anchor never collide), levelling feet,
 * spirit level, nameplate, turned stainless column and the pivot head with a fixed tilt arc.
 * Origin = table top under the fulcrum. `pivotH` = fulcrum height above the table.
 */
export const LeverStand: React.FC<{ pivotH: number }> = ({ pivotH }) => {
  const arcTex = getTiltArcTexture();
  const baseW = 1.75;
  const baseD = 0.74;
  const baseZ = COLUMN_Z - 0.18;
  const footH = 0.07;
  const baseH = 0.13;
  const baseTop = footH + baseH;
  const headH = 0.36;
  const colTop = pivotH - headH / 2 + 0.01;
  const frontZ = baseZ + baseD / 2;

  const sectorGeo = useMemo(() => {
    const a0 = (54 * Math.PI) / 180;
    const a1 = (126 * Math.PI) / 180;
    const s = new THREE.Shape();
    s.moveTo(Math.cos(a0) * 0.085, Math.sin(a0) * 0.085);
    s.absarc(0, 0, 0.76, a0, a1, false);
    s.absarc(0, 0, 0.085, a1, a0, true);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 2, curveSegments: 48 });
    return g;
  }, []);
  useEffect(() => () => sectorGeo.dispose(), [sectorGeo]);

  return (
    <group>
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <LevellingFoot key={`${sx}${sz}`} position={[sx * (baseW / 2 - 0.12), 0, baseZ + sz * (baseD / 2 - 0.11)]} />))}
      <RoundedBox args={[baseW, baseH, baseD]} radius={0.035} smoothness={4} position={[0, footH + baseH / 2, baseZ]} castShadow receiveShadow>
        <HammertoneEnamel />
      </RoundedBox>
      {/* Raised machined plinth & hex collar around the column */}
      <mesh position={[0, baseTop + 0.02, COLUMN_Z]} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.22, 0.04, 40]} />
        <HammertoneEnamel color="#22416a" />
      </mesh>
      <mesh position={[0, baseTop + 0.065, COLUMN_Z]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.05, 6]} />
        <SatinBrass roughness={0.24} />
      </mesh>
      <BubbleLevel position={[0.56, baseTop, baseZ - 0.06]} />
      {/* Brass nameplate on the base front face */}
      <group position={[-0.28, footH + baseH / 2, frontZ + 0.006]}>
        <RoundedBox args={[0.98, 0.085, 0.012]} radius={0.004} smoothness={2}>
          <SatinBrass roughness={0.3} color="#d2a24a" />
        </RoundedBox>
        <Text position={[0, 0.006, 0.0072]} fontSize={0.04} letterSpacing={0.08} color="#3b2a0e" anchorX="center" anchorY="middle" fontWeight={700}>
          TUAS · KEUNTUNGAN MEKANIK
        </Text>
        <Text position={[0, -0.026, 0.0072]} fontSize={0.017} letterSpacing={0.12} color="#5a4218" anchorX="center" anchorY="middle">
          MEKANOLAB  ·  MODUL 4A  ·  w·lb = F·lk
        </Text>
        {[-0.465, 0.465].map((x) => (
          <DomeScrew key={x} position={[x, 0, 0.006]} rotation={[Math.PI / 2, 0, 0]} r={0.011} />
        ))}
      </group>
      {/* Turned stainless column */}
      <mesh position={[0, (baseTop + colTop) / 2, COLUMN_Z]} castShadow receiveShadow>
        <cylinderGeometry args={[0.068, 0.068, colTop - baseTop, 32]} />
        <SteelMaterial roughness={0.3} color="#d3d9df" />
      </mesh>
      {/* Pivot head (cast, enamelled) with clamp screw */}
      <group position={[0, pivotH, COLUMN_Z]}>
        <RoundedBox args={[0.32, headH, 0.26]} radius={0.04} smoothness={4} castShadow receiveShadow>
          <HammertoneEnamel />
        </RoundedBox>
        <mesh position={[0.2, -0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.014, 0.014, 0.08, 12]} />
          <SteelMaterial />
        </mesh>
        <ThumbKnob position={[0.25, -0.1, 0]} rotation={[0, 0, -Math.PI / 2]} r={0.04} h={0.04} />
        {/* Bearing boss towards the beam */}
        <mesh position={[0, 0, (0.13 + 0.238) / 2]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.082, 0.09, 0.238 - 0.13, 32]} />
          <SatinBrass roughness={0.22} />
        </mesh>
        {/* Fixed tilt arc (brushed aluminium sector + printed enamel band) */}
        <group position={[0, 0, 0.238]}>
          <mesh geometry={sectorGeo} position={[0, 0, 0.003]} castShadow receiveShadow>
            <AnodisedAluminium color="#c3c9d1" roughness={0.36} repeat={[2, 2]} />
          </mesh>
          <mesh position={[0, 0, 0.0185]}>
            <ringGeometry args={[PROT_IN, PROT_R, 64, 1, (57 * Math.PI) / 180, (66 * Math.PI) / 180]} />
            <PrintedEnamel map={arcTex} />
          </mesh>
          {[60, 120].map((d) => {
            const a = (d * Math.PI) / 180;
            return <DomeScrew key={d} position={[Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.015]} rotation={[Math.PI / 2, 0, 0]} />;
          })}
        </group>
        {/* Steel axle (static) reaching through the beam hub */}
        <mesh position={[0, 0, (0.13 + 0.735) / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.032, 0.032, 0.735 - 0.13, 20]} />
          <SteelMaterial roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
};

/** Static (non-rotating) front of the pivot: inner race, axle nut, status jewel. Origin = fulcrum. */
export const PivotFront: React.FC<{ balanced: boolean }> = ({ balanced }) => (
  <group>
    <mesh position={[0, 0, 0.206]}>
      <torusGeometry args={[0.042, 0.012, 10, 32]} />
      <SteelMaterial roughness={0.18} />
    </mesh>
    <mesh position={[0, 0, 0.226]} rotation={[Math.PI / 2, 0, 0]} castShadow>
      <cylinderGeometry args={[0.05, 0.05, 0.022, 6]} />
      <SteelMaterial roughness={0.26} color="#cfd5db" />
    </mesh>
    <mesh position={[0, 0, 0.24]} rotation={[Math.PI / 2, 0, 0]}>
      <torusGeometry args={[0.04, 0.008, 10, 28]} />
      <SatinBrass roughness={0.18} />
    </mesh>
    <mesh position={[0, 0, 0.238]} scale={[1, 1, 0.75]}>
      <sphereGeometry args={[0.038, 24, 16]} />
      <meshPhysicalMaterial
        color={balanced ? '#10b981' : '#f59e0b'}
        emissive={balanced ? '#059669' : '#d97706'}
        emissiveIntensity={balanced ? 1.1 : 0.45}
        roughness={0.08}
        clearcoat={1}
        clearcoatRoughness={0.04}
      />
    </mesh>
  </group>
);

/* ------------------------------------------------------------------ */
/* Slotted mass hanger                                                 */
/* ------------------------------------------------------------------ */

const MASS_R = 0.19;
const HANGER_N = 10;
const DISC_T: Record<20 | 10 | 5, number> = { 20: 0.074, 10: 0.04, 5: 0.022 };
const DISC_GAP = 0.003;
/** Staggered slot headings (slot never faces the camera-side stamp at +Z, i.e. heading -PI/2). */
const SLOT_ROT = [0.35, 2.75, 1.2, 3.6, 0.0, 2.2, 0.8];
export const HANGER_STEM_TOP = -0.13;
export const HANGER_BASE_TOP = -0.7;
const HANGER_BASE_T = 0.05;

function slottedDiscGeometry(t: number) {
  // Bevel grows the contour outward by `bev`, so draw it inset to keep the finished radius = MASS_R.
  const bev = 0.004;
  const R = MASS_R - bev;
  const hw = 0.026 + bev;
  const rh = 0.03 + bev;
  const a0 = Math.asin(hw / R);
  const b0 = Math.asin(hw / rh);
  const s = new THREE.Shape();
  s.moveTo(Math.cos(a0) * R, Math.sin(a0) * R);
  s.absarc(0, 0, R, a0, Math.PI * 2 - a0, false);
  s.lineTo(Math.cos(b0) * rh, -hw);
  s.absarc(0, 0, rh, -b0, b0, true);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 56 });
  g.translate(0, 0, bev);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Split leverLoadN into the hanger (10 N) plus slotted 20/10/5 N masses (bottom-up order). */
function massStack(loadN: number): (20 | 10 | 5)[] {
  let rem = Math.max(0, Math.round(loadN) - HANGER_N);
  const out: (20 | 10 | 5)[] = [];
  while (rem >= 20) {
    out.push(20);
    rem -= 20;
  }
  if (rem >= 10) {
    out.push(10);
    rem -= 10;
  }
  if (rem >= 5) out.push(5);
  return out;
}

/** Hook-topped 10 N hanger carrying a stack of slotted masses. Origin = hook contact point. */
export const SlottedMassHanger: React.FC<{ loadN: number }> = ({ loadN }) => {
  const geos = useMemo(() => ({ 20: slottedDiscGeometry(DISC_T[20]), 10: slottedDiscGeometry(DISC_T[10]), 5: slottedDiscGeometry(DISC_T[5]) }), []);
  useEffect(() => () => Object.values(geos).forEach((g) => g.dispose()), [geos]);
  const baseGeo = useMemo(
    () =>
      new THREE.LatheGeometry(
        (
          [
            [0, 0],
            [MASS_R - 0.008, 0],
            [MASS_R, 0.008],
            [MASS_R, HANGER_BASE_T - 0.008],
            [MASS_R - 0.008, HANGER_BASE_T],
            [0.03, HANGER_BASE_T],
            [0.03, HANGER_BASE_T + 0.012],
            [0, HANGER_BASE_T + 0.012],
          ] as [number, number][]
        ).map(([r, y]) => new THREE.Vector2(r, y)),
        48,
      ),
    [],
  );
  useEffect(() => () => baseGeo.dispose(), [baseGeo]);

  const stack = massStack(loadN);
  let y = HANGER_BASE_TOP + 0.001;
  const discs = stack.map((n, i) => {
    const d = { n, y, rot: SLOT_ROT[i % SLOT_ROT.length] };
    y += DISC_T[n] + DISC_GAP;
    return d;
  });

  return (
    <group>
      {/* J-hook (XY plane) through the rider eye */}
      <mesh position={[0, -0.034, 0]} rotation={[0, 0, Math.PI * 1.5]} castShadow>
        <torusGeometry args={[0.034, 0.0085, 10, 24, Math.PI * 1.36]} />
        <ChromeMaterial roughness={0.12} />
      </mesh>
      <mesh position={[0, -0.1, 0]} castShadow>
        <cylinderGeometry args={[0.0085, 0.0085, 0.066, 10]} />
        <ChromeMaterial roughness={0.12} />
      </mesh>
      {/* Knurled stem cap */}
      <mesh position={[0, HANGER_STEM_TOP - 0.012, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.03, 24]} />
        <KnurledBrass />
      </mesh>
      {/* Stem */}
      <mesh position={[0, (HANGER_STEM_TOP - 0.027 + HANGER_BASE_TOP) / 2, 0]} castShadow>
        <cylinderGeometry args={[0.019, 0.019, HANGER_STEM_TOP - 0.027 - HANGER_BASE_TOP, 16]} />
        <SteelMaterial roughness={0.26} />
      </mesh>
      {/* 10 N black enamel hanger base */}
      <mesh geometry={baseGeo} position={[0, HANGER_BASE_TOP - HANGER_BASE_T, 0]} castShadow receiveShadow>
        <HammertoneEnamel color="#15181d" roughness={0.42} />
      </mesh>
      <Text
        position={[0, HANGER_BASE_TOP - HANGER_BASE_T / 2, MASS_R + 0.004]}
        fontSize={0.026}
        color="#e5e7eb"
        anchorX="center"
        anchorY="middle"
        fontWeight={700}
      >
        10 N
      </Text>
      {/* Slotted masses: 20 N graphite-enamelled iron, 10 N / 5 N brass; slots staggered, values stamped on the rim */}
      {discs.map((d, i) => (
        <group key={i} position={[0, d.y, 0]}>
          <mesh geometry={geos[d.n]} rotation={[0, d.rot, 0]} castShadow receiveShadow>
            {d.n === 20 ? <HammertoneEnamel color="#2a2e35" roughness={0.4} /> : <SatinBrass roughness={d.n === 10 ? 0.36 : 0.4} />}
          </mesh>
          <Text
            position={[0, DISC_T[d.n] / 2, MASS_R + 0.004]}
            fontSize={d.n === 20 ? 0.032 : d.n === 10 ? 0.024 : 0.015}
            letterSpacing={0.05}
            color={d.n === 20 ? '#f1f5f9' : '#3b2a0e'}
            anchorX="center"
            anchorY="middle"
            fontWeight={700}
          >
            {`${d.n} N`}
          </Text>
        </group>
      ))}
    </group>
  );
};

/* ------------------------------------------------------------------ */
/* Table anchor + cord                                                 */
/* ------------------------------------------------------------------ */

/** Eye-ring top (cord tie point) height above the table. */
export const ANCHOR_EYE_TOP = 0.126;

/** Weighted cast table anchor with rubber pads and a brass eye-bolt. Origin = table top. */
export const TableAnchor: React.FC = () => (
  <group>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[s * 0.13, 0.003, 0]} receiveShadow>
        <boxGeometry args={[0.08, 0.006, 0.26]} />
        <RubberMaterial color="#121418" />
      </mesh>
    ))}
    <RoundedBox args={[0.4, 0.06, 0.3]} radius={0.018} smoothness={3} position={[0, 0.036, 0]} castShadow receiveShadow>
      <HammertoneEnamel color="#2a2f36" />
    </RoundedBox>
    <mesh position={[0, 0.071, 0]} castShadow>
      <cylinderGeometry args={[0.032, 0.036, 0.01, 6]} />
      <SatinBrass roughness={0.26} />
    </mesh>
    <mesh position={[0, 0.098 - 0.028 + 0.004, 0]}>
      <cylinderGeometry args={[0.009, 0.009, 0.012, 10]} />
      <SatinBrass />
    </mesh>
    <mesh position={[0, ANCHOR_EYE_TOP - 0.028, 0]} castShadow>
      <torusGeometry args={[0.028, 0.0085, 10, 22]} />
      <SatinBrass roughness={0.22} />
    </mesh>
    {[-0.15, 0.15].map((x) => (
      <DomeScrew key={x} position={[x, 0.066, 0.1]} r={0.013} />
    ))}
  </group>
);

/** Braided cord material whose braid pitch is kept constant while the cord mesh is scaled in Y. */
export function useCordMaterial() {
  const mat = useMemo(() => {
    const src = getCordMaps();
    const map = src.map.clone();
    const normal = src.normal.clone();
    map.needsUpdate = normal.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({
      map,
      normalMap: normal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.82,
      metalness: 0,
      sheen: 0.4,
      sheenColor: new THREE.Color('#fffaf0'),
      sheenRoughness: 0.6,
    });
  }, []);
  useEffect(
    () => () => {
      mat.map?.dispose();
      mat.normalMap?.dispose();
      mat.dispose();
    },
    [mat],
  );
  return mat;
}

export const CORD_PITCH = 0.03;
