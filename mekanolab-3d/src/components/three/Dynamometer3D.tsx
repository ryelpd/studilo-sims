import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  BrassMaterial,
  ChromeMaterial,
  Glass,
  GLASS_RENDER_ORDER,
  PaintMaterial,
  SteelMaterial,
} from './labMaterials';
import { LabLabel } from './LabLabel';

interface Dynamometer3DProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  forceN: number;
  maxForceN?: number;
  label?: string;
}

/** Local y of the top hanging ring centre. */
export const DYNO_TOP_RING_Y = 0.68;
/** Distance from the indicator down to the hook centre (the pull rod exits through the bottom bushing). */
const HOOK_DROP = 0.62;

/**
 * Local y of the bottom J-hook centre for a given force (unrotated instrument).
 * Scenes attach their cords / anchors here; it moves down as the spring stretches.
 */
export function dynamometerHookY(forceN: number, maxForceN = 140): number {
  const f = Math.max(0, Math.min(1, forceN / Math.max(1, maxForceN)));
  return ZERO_Y - f * SPAN - HOOK_DROP;
}

const ZERO_Y = -0.02; // indicator height at 0 N
const SPAN = 0.44; // indicator travel from 0 N to Fmax
const PLATE_TOP = 0.32;
const PLATE_BOTTOM = -0.48;
const PLATE_W = 0.122;
const PLATE_Z = -0.066;
const SPRING_R = 0.04;

/** Enamelled backing card (header, slot, calibration note) seen through the barrel behind the spring. */
function makeScaleTexture(maxForceN: number): THREE.CanvasTexture {
  const W = 128;
  const H = Math.round((W * (PLATE_TOP - PLATE_BOTTOM)) / PLATE_W);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const toPx = (worldY: number) => ((PLATE_TOP - worldY) / (PLATE_TOP - PLATE_BOTTOM)) * H;

  // Warm enamel with a faint vertical brushed tone
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#f1efe8');
  g.addColorStop(0.5, '#fbfaf6');
  g.addColorStop(1, '#efede6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Header band
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(0, 0, W, toPx(0.2));
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Google Sans", system-ui, sans-serif';
  ctx.fillText('N', W / 2, toPx(0.285));
  ctx.font = '600 13px "Google Sans", system-ui, sans-serif';
  ctx.fillText('NEWTON', W / 2, toPx(0.245));
  ctx.font = '500 11px "Google Sans", system-ui, sans-serif';
  ctx.fillText(`0 – ${maxForceN} N`, W / 2, toPx(0.214));

  // Central slot the indicator runs in
  ctx.fillStyle = '#d6d3cb';
  ctx.fillRect(W / 2 - 5, toPx(ZERO_Y + 0.02), 10, toPx(ZERO_Y - SPAN - 0.02) - toPx(ZERO_Y + 0.02));

  // Calibration footer
  ctx.fillStyle = '#64748b';
  ctx.font = '500 10px "Google Sans", system-ui, sans-serif';
  ctx.fillText('± 1 % · KALIBRASI', W / 2, toPx(-0.465));

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const GLASS_R = 0.102;
const SCALE_R = GLASS_R + 0.0016;
const SCALE_ARC = 1.15; // radians of barrel covered by the printed scale (centred on +z)
const SCALE_TOP = ZERO_Y + 0.03;
const SCALE_BOTTOM = ZERO_Y - SPAN - 0.006;

/** Graduations printed on the front of the clear barrel, aligned exactly with the indicator travel. */
function makeGlassScaleTexture(maxForceN: number): THREE.CanvasTexture {
  const arcW = SCALE_R * SCALE_ARC;
  const W = 192;
  const H = Math.round((W * (SCALE_TOP - SCALE_BOTTOM)) / arcW);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const toPx = (worldY: number) => ((SCALE_TOP - worldY) / (SCALE_TOP - SCALE_BOTTOM)) * H;
  const x0 = W * 0.14; // tick root (left)
  ctx.strokeStyle = '#0b1f33';
  ctx.fillStyle = '#0b1f33';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineCap = 'round';
  // spine
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x0, toPx(ZERO_Y));
  ctx.lineTo(x0, toPx(ZERO_Y - SPAN));
  ctx.stroke();
  for (let i = 0; i <= 50; i++) {
    const y = toPx(ZERO_Y - (i / 50) * SPAN);
    const major = i % 5 === 0;
    ctx.lineWidth = major ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + (major ? 34 : 18), y);
    ctx.stroke();
    if (major) {
      ctx.font = 'bold 26px "Google Sans", system-ui, sans-serif';
      ctx.fillText(`${Math.round((i / 50) * maxForceN)}`, x0 + 44, y + 1);
    }
  }
  ctx.font = 'bold 20px "Google Sans", system-ui, sans-serif';
  ctx.fillStyle = '#0369a1';
  ctx.fillText('N', W - 30, toPx(ZERO_Y) + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Knurled cylinder (fine vertical ridges) used for the zero-adjust nut and the grip collar. */
function makeKnurlGeometry(radius: number, height: number, ridges = 40): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(radius, radius, height, ridges * 2, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const r = Math.hypot(v.x, v.z);
    if (r < radius * 0.5) continue; // cap centres
    const a = Math.atan2(v.z, v.x);
    const k = 1 + 0.06 * Math.cos(a * ridges);
    pos.setXYZ(i, (v.x / r) * radius * k, v.y, (v.z / r) * radius * k);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * 3D PBR spring balance (neraca pegas / Newton meter): clear borosilicate barrel with steel rims,
 * enamelled scale calibrated to the indicator travel, tempered steel spring with closed end loops,
 * brass indicator slider with a red needle, knurled zero-adjust nut, guide bushing and a J-hook.
 */
export const Dynamometer3D: React.FC<Dynamometer3DProps> = ({
  position,
  rotation = [0, 0, 0],
  forceN,
  maxForceN = 140,
  label,
}) => {
  const scaleTex = useMemo(() => makeScaleTexture(maxForceN), [maxForceN]);
  const glassScaleTex = useMemo(() => makeGlassScaleTexture(maxForceN), [maxForceN]);
  useEffect(
    () => () => {
      scaleTex.dispose();
      glassScaleTex.dispose();
    },
    [scaleTex, glassScaleTex],
  );

  const knurlNut = useMemo(() => makeKnurlGeometry(0.046, 0.055, 28), []);
  const knurlCap = useMemo(() => makeKnurlGeometry(0.108, 0.05, 56), []);
  useEffect(
    () => () => {
      knurlNut.dispose();
      knurlCap.dispose();
    },
    [knurlNut, knurlCap],
  );

  const hookY = dynamometerHookY(forceN, maxForceN);
  const true01 = Math.max(0, Math.min(1, forceN / Math.max(1, maxForceN)));
  const indicatorY = ZERO_Y - true01 * SPAN;

  const springTop = 0.4;
  const springBottom = indicatorY + 0.03;

  const springGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const len = springTop - springBottom;
    const coils = 11;
    const segs = 220;
    // closed top loop (hook over the cap pin)
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.022, springTop + 0.03 + Math.sin(a) * 0.022, 0));
    }
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const ang = Math.PI + t * coils * Math.PI * 2;
      // tightly wound dead coils at each end, open active coils in the middle
      const ease = t < 0.08 ? t * 0.55 : t > 0.92 ? 1 - (1 - t) * 0.55 : 0.044 + (t - 0.08) * (0.912 / 0.84);
      pts.push(new THREE.Vector3(Math.cos(ang) * SPRING_R, springTop - ease * len, Math.sin(ang) * SPRING_R));
    }
    // closed bottom loop onto the indicator eye
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI + (i / 10) * Math.PI;
      pts.push(new THREE.Vector3(-Math.cos(a) * 0.02, springBottom - 0.02 + Math.sin(a) * 0.02, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    return new THREE.TubeGeometry(curve, 360, 0.0085, 8, false);
  }, [springBottom]);
  useEffect(() => () => springGeo.dispose(), [springGeo]);

  const rodTop = indicatorY - 0.01;
  const rodBottom = hookY + 0.05;

  return (
    <group position={position} rotation={rotation}>
      {/* Top brass hanging ring  on a threaded eye-bolt */}
      <mesh position={[0, DYNO_TOP_RING_Y, 0]} castShadow>
        <torusGeometry args={[0.072, 0.016, 14, 32]} />
        <BrassMaterial roughness={0.24} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.014, 0.014, 0.06, 12]} />
        <BrassMaterial />
      </mesh>
      {/* Knurled zero-adjust nut with screwdriver slot */}
      <mesh geometry={knurlNut} position={[0, 0.585, 0]} castShadow>
        <BrassMaterial roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.614, 0]}>
        <boxGeometry args={[0.07, 0.006, 0.012]} />
        <meshStandardMaterial color="#3b2f14" roughness={0.6} metalness={0.6} />
      </mesh>

      {/* Enamelled top cap with knurled grip ring and a steel ferrule */}
      <mesh position={[0, 0.515, 0]} castShadow>
        <cylinderGeometry args={[0.098, 0.106, 0.08, 40]} />
        <PaintMaterial color="#0369a1" roughness={0.3} metalness={0.2} />
      </mesh>
      <mesh geometry={knurlCap} position={[0, 0.47, 0]} castShadow>
        <SteelMaterial roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.438, 0]}>
        <cylinderGeometry args={[0.109, 0.109, 0.016, 40]} />
        <SteelMaterial roughness={0.22} />
      </mesh>
      {/* Spring anchor pin under the cap */}
      <mesh position={[0, springTop + 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.07, 10]} />
        <SteelMaterial roughness={0.3} />
      </mesh>

      {/* Enamelled scale plate on a backing card (behind the spring, never touching it) */}
      <mesh position={[0, (PLATE_TOP + PLATE_BOTTOM) / 2, PLATE_Z - 0.007]}>
        <boxGeometry args={[PLATE_W + 0.006, PLATE_TOP - PLATE_BOTTOM + 0.006, 0.01]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.55} metalness={0.3} />
      </mesh>
      <mesh position={[0, (PLATE_TOP + PLATE_BOTTOM) / 2, PLATE_Z - 0.0015]}>
        <planeGeometry args={[PLATE_W, PLATE_TOP - PLATE_BOTTOM]} />
        <meshPhysicalMaterial map={scaleTex} roughness={0.36} clearcoat={0.6} clearcoatRoughness={0.2} />
      </mesh>

      {/* Tempered steel spring */}
      <mesh geometry={springGeo} castShadow>
        <meshPhysicalMaterial color="#b9c2cc" metalness={1} roughness={0.28} clearcoat={0.3} envMapIntensity={1.4} />
      </mesh>

      {/* Indicator: brass slider disc + red needle reaching across the scale */}
      <group position={[0, indicatorY, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.022, 24]} />
          <BrassMaterial roughness={0.26} />
        </mesh>
        <mesh position={[0, 0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.012, 0.004, 8, 14]} />
          <BrassMaterial />
        </mesh>
        {/* arm from the slider out to the needle, just inside the glass */}
        <mesh position={[0, 0, 0.06]}>
          <boxGeometry args={[0.01, 0.01, 0.064]} />
          <BrassMaterial />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.092, 0.092, 0.008, 40, 1, true, -0.62, 1.24]} />
          <PaintMaterial color="#dc2626" emissive="#b91c1c" emissiveIntensity={0.35} roughness={0.25} />
        </mesh>
      </group>

      {/* Clear borosilicate barrel with steel rims */}
      <mesh position={[0, -0.02, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.102, 0.102, 0.92, 40, 1, true]} />
        <Glass opacity={0.08} tint="#eef8fd" edge={0.6} />
      </mesh>
      {/* Graduations printed on the barrel (alpha-tested, so no sorting flicker) */}
      <mesh position={[0, (SCALE_TOP + SCALE_BOTTOM) / 2, 0]}>
        <cylinderGeometry
          args={[SCALE_R, SCALE_R, SCALE_TOP - SCALE_BOTTOM, 48, 1, true, -SCALE_ARC / 2, SCALE_ARC]}
        />
        <meshStandardMaterial map={glassScaleTex} alphaTest={0.45} roughness={0.4} side={THREE.FrontSide} />
      </mesh>
      {[0.428, -0.468].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <torusGeometry args={[0.104, 0.006, 8, 44]} />
          <SteelMaterial roughness={0.24} />
        </mesh>
      ))}

      {/* Bottom collar with brass guide bushing */}
      <mesh position={[0, -0.5, 0]} castShadow>
        <cylinderGeometry args={[0.108, 0.09, 0.07, 40]} />
        <PaintMaterial color="#0369a1" roughness={0.3} metalness={0.2} />
      </mesh>
      <mesh position={[0, -0.545, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.036, 0.03, 20]} />
        <BrassMaterial roughness={0.28} />
      </mesh>

      {/* Pull rod (indicator -> hook) */}
      <mesh position={[0, (rodTop + rodBottom) / 2, 0]} castShadow>
        <cylinderGeometry args={[0.012, 0.012, Math.max(0.02, rodTop - rodBottom), 12]} />
        <ChromeMaterial roughness={0.18} />
      </mesh>
      {/* Forged J-hook (centre y = dynamometerHookY) */}
      <group position={[0, hookY, 0]}>
        <mesh position={[0, 0.045, 0]} castShadow>
          <sphereGeometry args={[0.018, 14, 10]} />
          <BrassMaterial />
        </mesh>
        <mesh rotation={[0, 0, Math.PI * 0.62]} castShadow>
          <torusGeometry args={[0.05, 0.013, 12, 26, Math.PI * 1.45]} />
          <BrassMaterial roughness={0.26} />
        </mesh>
        <mesh position={[0.046, 0.022, 0]} castShadow>
          <sphereGeometry args={[0.014, 12, 10]} />
          <BrassMaterial />
        </mesh>
      </group>

      <LabLabel
        position={[0.48, indicatorY, 0.06]}
        text={label ?? `${forceN.toFixed(1)} N`}
        color="#0369a1"
        fontSize={0.18}
      />
    </group>
  );
};
