import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { getAcousticFoamMaps, getConcreteMaps, getWaterRippleMaps } from '../pbr/textures';
import {
  capGeometry,
  LcdBox,
  MONITOR_WOOFER_Y,
  SteelMaterial,
  StudioMonitor,
  useWood,
  WaveFront,
} from '../labParts';
import { useVibra } from '../../../store/VibraContext';
import { computeEcho, computeSonar, ROOM_MATERIALS } from '../../../physics/waveEngine';
import { soundEngine } from '../../../audio/soundEngine';

const T = TABLE_TOP_Y;
const fmt = (v: number, d = 2) => v.toFixed(d).replace('.', ',');

/** Smooth deterministic pseudo-noise in roughly [-1, 1]. */
function noise3(x: number, y: number, z: number) {
  return (
    Math.sin(x * 2.1 + y * 1.3) * 0.45 +
    Math.sin(y * 3.7 - z * 2.3 + 1.7) * 0.3 +
    Math.sin(z * 5.1 + x * 4.3 + y * 2.2) * 0.17 +
    Math.sin(x * 9.3 - y * 7.1 + z * 8.7) * 0.08
  );
}

function useCanvasTexture(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  repeat: [number, number] = [1, 1],
) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) draw(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.anisotropy = 8;
    return t;
  }, []);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** Light tripod; origin on the floor, hub at `hubY`. */
const Tripod: React.FC<{ hubY: number; spread?: number }> = ({ hubY, spread = 0.36 }) => {
  const len = Math.hypot(spread, hubY);
  const tilt = Math.atan2(spread, hubY);
  return (
    <group>
      {[0, 1, 2].map((k) => (
        <group key={k} position={[0, hubY, 0]} rotation={[0, -((k / 3) * Math.PI * 2 + Math.PI / 6), 0]}>
          <mesh position={[spread / 2, -hubY / 2, 0]} rotation={[0, 0, tilt]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, len, 8]} />
            <meshStandardMaterial color="#1b1c1f" metalness={0.6} roughness={0.45} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, hubY, 0]} castShadow>
        <cylinderGeometry args={[0.05, 0.05, 0.1, 16]} />
        <meshStandardMaterial color="#1b1c1f" metalness={0.6} roughness={0.45} />
      </mesh>
    </group>
  );
};

/* ============================================================================
 * 4A. TEBING & JARAK: megaphone, a rock cliff, and the echo coming back
 * ============================================================================ */
const GROUND = T + 0.14;
const SRC_X = -4.6;
const MOUTH_X = SRC_X + 0.4;
const HORN_Y = GROUND + 1.3;
const M_TO_UNIT = 9.1 / 500; // 500 m spans 9.1 scene units
const FRONTS = 3;
const FRONT_GAP = 0.32;

const CliffEchoSubScene: React.FC = () => {
  const { cliffDistanceM, airTempC, echoPulseNonce, audioEnabled, isPlaying, slowMo } = useVibra();
  const concrete = useMemo(() => getConcreteMaps([2, 3]), []);
  const echo = useMemo(() => computeEcho(cliffDistanceM, airTempC), [cliffDistanceM, airTempC]);
  const dist = cliffDistanceM * M_TO_UNIT;
  const faceX = MOUTH_X + dist;

  const grass = useCanvasTexture(
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#66744a';
      ctx.fillRect(0, 0, w, h);
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 9000; i++) {
        const g = 85 + rnd() * 50;
        ctx.strokeStyle = `rgba(${60 + rnd() * 45},${g},${40 + rnd() * 25},0.75)`;
        ctx.lineWidth = 1 + rnd();
        const x = rnd() * w;
        const y = rnd() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rnd() - 0.5) * 4, y - 3 - rnd() * 6);
        ctx.stroke();
      }
    },
    [6, 1.5],
  );
  const tape = useCanvasTexture(2048, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f5c518';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b1b1b';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (let m = 0; m <= 500; m += 10) {
      const x = Math.min(w - 2, (m / 500) * w);
      const major = m % 50 === 0;
      ctx.fillRect(x - 1, 0, major ? 3 : 2, major ? h * 0.5 : h * 0.25);
      if (major && m > 0 && m < 500) ctx.fillText(`${m}`, x, h - 3);
    }
  });

  const rockGeo = useMemo(() => {
    const g = new THREE.BoxGeometry(1.2, 3.0, 2.5, 12, 30, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const n = noise3(x * 1.3, y * 1.1, z * 1.2);
      const ledge = Math.sin(y * 4.2 + z * 0.8) * 0.06;
      const taper = 1 - 0.22 * ((y + 1.5) / 3);
      p.setXYZ(
        i,
        x * taper + n * 0.13 + (x < 0 ? ledge : 0),
        y + noise3(z, x, y) * 0.06,
        z * (0.95 + 0.05 * taper) + noise3(y, z, x) * 0.1,
      );
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => rockGeo.dispose(), [rockGeo]);

  const horn = useMemo(() => {
    const pts = [
      new THREE.Vector2(0.07, 0),
      new THREE.Vector2(0.09, 0.2),
      new THREE.Vector2(0.15, 0.4),
      new THREE.Vector2(0.3, 0.6),
      new THREE.Vector2(0.33, 0.62),
    ];
    return new THREE.LatheGeometry(pts, 48).rotateZ(-Math.PI / 2);
  }, []);
  useEffect(() => () => horn.dispose(), [horn]);
  const cap = useMemo(() => capGeometry(0.5), []);
  useEffect(() => () => cap.dispose(), [cap]);

  const outRef = useRef<THREE.Group[]>([]);
  const backRef = useRef<THREE.Group[]>([]);
  const timerRef = useRef(-1);
  const lastShownRef = useRef(-1);
  const [shownSec, setShownSec] = useState<number | null>(null);

  useEffect(() => {
    if (echoPulseNonce === 0) return;
    timerRef.current = 0;
    setShownSec(0);
    if (audioEnabled) soundEngine.playSonarPing(Math.min(2.0, echo.roundTripSec));
  }, [echoPulseNonce, audioEnabled, echo.roundTripSec]);

  useFrame((_, delta) => {
    const hideAll = () => {
      outRef.current.forEach((g) => g && (g.visible = false));
      backRef.current.forEach((g) => g && (g.visible = false));
    };
    if (timerRef.current < 0) {
      hideAll();
      return;
    }
    if (isPlaying) timerRef.current += Math.min(0.05, delta) * slowMo;
    const travelDur = Math.max(0.6, echo.oneWaySec);
    const v = dist / travelDur;
    const t = timerRef.current;
    for (let j = 0; j < FRONTS; j++) {
      const r = v * t - j * FRONT_GAP;
      const o = outRef.current[j];
      const b = backRef.current[j];
      const fade = 1 - j * 0.25;
      if (o) {
        o.visible = r > 0.05 && r < dist;
        o.scale.setScalar(Math.max(0.01, r));
        o.children.forEach((c, k) => {
          ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = k === 0 ? 0.06 * fade : 0.9 * fade;
        });
      }
      if (b) {
        b.visible = r >= dist && r < 2 * dist;
        b.scale.setScalar(Math.max(0.01, r));
        b.children.forEach((c, k) => {
          ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (k === 0 ? 0.06 : 0.85) * fade * 0.85;
        });
      }
    }
    // Stopwatch: real time, scaled from the animation.
    const real = Math.min(echo.roundTripSec, (t / (2 * travelDur)) * echo.roundTripSec);
    if (Math.abs(real - lastShownRef.current) > 0.02 || (real >= echo.roundTripSec && lastShownRef.current !== real)) {
      lastShownRef.current = real;
      setShownSec(real);
    }
    if (t > 2 * travelDur + FRONTS * FRONT_GAP / v) {
      timerRef.current = -1;
      hideAll();
    }
  });

  const done = shownSec !== null && shownSec >= echo.roundTripSec - 1e-6;

  return (
    <group>
      {/* Diorama board with a grass top */}
      <RoundedBox args={[11.8, 0.14, 2.9]} radius={0.03} smoothness={3} position={[0.35, T + 0.07, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#3b2a1d" roughness={0.7} />
      </RoundedBox>
      <mesh position={[0.35, GROUND + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[11.7, 2.8]} />
        <meshStandardMaterial map={grass} color="#c9d1b8" roughness={1} />
      </mesh>

      {/* Measuring tape along the front edge: 0 m at the megaphone mouth */}
      <mesh position={[MOUTH_X + (500 * M_TO_UNIT) / 2, GROUND + 0.006, 1.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[500 * M_TO_UNIT, 0.22]} />
        <meshStandardMaterial map={tape} roughness={0.5} />
      </mesh>
      {/* Flag where the cliff stands */}
      <group position={[faceX, GROUND, 1.2]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.56, 8]} />
          <meshStandardMaterial color="#e5e7eb" />
        </mesh>
        <mesh position={[0.1, 0.48, 0]}>
          <planeGeometry args={[0.2, 0.13]} />
          <meshStandardMaterial color="#ea580c" side={THREE.DoubleSide} />
        </mesh>
      </group>

      {/* Megaphone on a tripod */}
      <group position={[SRC_X, GROUND, 0]}>
        <Tripod hubY={0.45} />
        <mesh position={[-0.25, (0.45 + 1.2) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 1.2 - 0.45, 12]} />
          <SteelMaterial />
        </mesh>
      </group>
      <group position={[SRC_X - 0.22, HORN_Y, 0]}>
        <mesh geometry={horn} castShadow>
          <meshPhysicalMaterial color="#f3f4f6" roughness={0.35} clearcoat={0.6} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0.62, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.33, 0.02, 10, 48]} />
          <meshStandardMaterial color="#dc2626" roughness={0.4} />
        </mesh>
        <mesh position={[-0.17, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.1, 0.1, 0.34, 24]} />
          <meshStandardMaterial color="#374151" roughness={0.5} metalness={0.3} />
        </mesh>
        <mesh position={[-0.12, -0.17, 0]} rotation={[0, 0, 0.25]} castShadow>
          <boxGeometry args={[0.07, 0.22, 0.08]} />
          <meshStandardMaterial color="#1f2937" roughness={0.6} />
        </mesh>
      </group>

      {/* Rock cliff */}
      <group position={[faceX + 0.6, GROUND + 1.5, 0]}>
        <mesh geometry={rockGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color="#8b847b"
            roughness={0.95}
            normalMap={concrete.normalMap}
            normalScale={new THREE.Vector2(1.4, 1.4)}
            roughnessMap={concrete.roughnessMap}
          />
        </mesh>
      </group>
      {[
        [-0.15, 0.12, 0.6, 0.18],
        [-0.3, 0.08, -0.5, 0.13],
        [0.0, 0.1, 1.05, 0.15],
        [-0.45, 0.06, 0.15, 0.09],
      ].map(([dx, dy, z, r], i) => (
        <mesh key={i} position={[faceX + dx, GROUND + dy, z]} rotation={[i, i * 2, 0]} castShadow receiveShadow>
          <dodecahedronGeometry args={[r, 0]} />
          <meshStandardMaterial color="#7d766d" roughness={0.95} flatShading />
        </mesh>
      ))}

      {/* Outgoing sound (cyan) and its echo spreading from the mirror image of the source (amber) */}
      {Array.from({ length: FRONTS }).map((_, j) => (
        <React.Fragment key={j}>
          <WaveFront
            geometry={cap}
            halfAngle={0.5}
            color="#0891b2"
            position={[MOUTH_X, HORN_Y, 0]}
            groupRef={(el) => {
              if (el) outRef.current[j] = el;
            }}
          />
          <group position={[2 * faceX - MOUTH_X, HORN_Y, 0]} rotation={[0, Math.PI, 0]}>
            <WaveFront
              geometry={cap}
              halfAngle={0.5}
              color="#d97706"
              position={[0, 0, 0]}
              groupRef={(el) => {
                if (el) backRef.current[j] = el;
              }}
            />
          </group>
        </React.Fragment>
      ))}

      {/* Stopwatch */}
      <LcdBox
        position={[SRC_X + 0.9, GROUND + 0.2, 0.55]}
        size={[0.85, 0.4, 0.5]}
        text={shownSec === null ? '0,00 s' : `${fmt(shownSec)} s`}
        fontPx={50}
        color={done ? '#1f3a2c' : '#2b3038'}
      />

      <LabLabel position={[SRC_X, HORN_Y + 0.75, 0]} text="Sumber bunyi" color="#0369a1" fontSize={0.22} />
      <LabLabel position={[faceX + 0.5, GROUND + 3.45, 0]} text="Tebing (pemantul)" color="#334155" fontSize={0.22} />
      <LabLabel
        position={[(MOUTH_X + faceX) / 2, GROUND + 0.42, 1.2]}
        text={`s = ${cliffDistanceM} m`}
        color="#92400e"
        fontSize={0.22}
      />
      <LabLabel
        position={[0.3, GROUND + 3.95, 0]}
        text={
          done
            ? `Gema kembali setelah t = ${fmt(echo.roundTripSec)} s  →  s = v·t/2 = ${cliffDistanceM} m`
            : `v = ${fmt(echo.speedMs, 1)} m/s  |  tekan "Kirim Pulsa Bunyi"`
        }
        color={done ? '#047857' : '#475569'}
        fontSize={0.24}
      />
    </group>
  );
};

/* ============================================================================
 * 4B. SONAR KAPAL: cutaway sea tank with a research vessel and an echo sounder
 * ============================================================================ */
const TANK_W = 7.8;
const TANK_D = 3.6;
const TANK_FLOOR = T + 0.24;
const SURFACE_Y = T + 3.2;
const SHIP_X = 0;
const TX_OFFSET = { x: 0.2, y: -0.2 };

function seabedHeight(x: number, z: number) {
  const mound = 0.55 * Math.exp(-((x + 2.2) ** 2 + (z - 0.3) ** 2) / 0.9);
  return 0.07 * (noise3(x * 0.9, 0.3, z * 1.1) + 1) + mound;
}

function waveHeight(x: number, z: number, t: number) {
  return 0.025 * Math.sin(1.7 * x + 1.3 * t) + 0.015 * Math.sin(2.3 * z - 1.1 * t + x);
}

const ShipSonarSubScene: React.FC = () => {
  const { sonarDepthM, sonarPulseNonce, audioEnabled, isPlaying, slowMo, simTimeRef } = useVibra();
  const waterMaps = useMemo(() => getWaterRippleMaps([3, 2]), []);
  const sonar = useMemo(() => computeSonar(sonarDepthM), [sonarDepthM]);

  const visualDepth = 1.2 + ((sonarDepthM - 100) / 2400) * 1.55;
  const seabedY = SURFACE_Y - visualDepth;
  const txY = SURFACE_Y + TX_OFFSET.y;
  const hitY = seabedY + seabedHeight(SHIP_X + TX_OFFSET.x, 0);
  const D = txY - hitY;

  const sand = useCanvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b59a70';
    ctx.fillRect(0, 0, w, h);
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 6000; i++) {
      const v = 120 + rnd() * 80;
      ctx.fillStyle = `rgba(${v + 30},${v + 10},${v - 30},0.5)`;
      ctx.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }
  }, [4, 2]);
  const strata = useCanvasTexture(256, 256, (ctx, w, h) => {
    const bands = ['#6f5a40', '#7d6648', '#5e4b36', '#8a7252', '#6a5539', '#77603f'];
    let y = 0;
    let i = 0;
    while (y < h) {
      const bh = 14 + ((i * 37) % 30);
      ctx.fillStyle = bands[i % bands.length];
      ctx.fillRect(0, y, w, bh);
      y += bh;
      i++;
    }
    for (let k = 0; k < 1500; k++) {
      ctx.fillStyle = `rgba(30,20,10,${Math.random() * 0.25})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, [3, 1]);

  const seabedGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(TANK_W, TANK_D, 78, 36);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, seabedHeight(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  const surfaceGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(TANK_W, TANK_D, 64, 30);
    g.rotateX(-Math.PI / 2);
    (g.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    return g;
  }, []);
  const hullGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.0, -0.38);
    s.lineTo(0.4, -0.38);
    s.quadraticCurveTo(0.95, -0.34, 1.2, 0);
    s.quadraticCurveTo(0.95, 0.34, 0.4, 0.38);
    s.lineTo(-1.0, 0.38);
    s.lineTo(-1.0, -0.38);
    const mk = (depth: number) =>
      new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 }).rotateX(
        -Math.PI / 2,
      );
    return { red: mk(0.16), white: mk(0.24) };
  }, []);
  const cap = useMemo(() => capGeometry(0.38), []);
  useEffect(
    () => () => {
      seabedGeo.dispose();
      surfaceGeo.dispose();
      hullGeo.red.dispose();
      hullGeo.white.dispose();
      cap.dispose();
    },
    [seabedGeo, surfaceGeo, hullGeo, cap],
  );

  const shipRef = useRef<THREE.Group>(null);
  const radarRef = useRef<THREE.Mesh>(null);
  const downRef = useRef<THREE.Group[]>([]);
  const upRef = useRef<THREE.Group[]>([]);
  const beamRef = useRef<THREE.Mesh>(null);
  const spotRef = useRef<THREE.Mesh>(null);
  const timerRef = useRef(-1);
  const [measured, setMeasured] = useState<number | null>(null);

  useEffect(() => {
    if (sonarPulseNonce === 0) return;
    timerRef.current = 0;
    setMeasured(null);
    if (audioEnabled) soundEngine.playSonarPing(Math.min(1.8, sonar.roundTripSec));
  }, [sonarPulseNonce, audioEnabled, sonar.roundTripSec]);

  useFrame((_, delta) => {
    const tw = simTimeRef.current;
    // Sea surface
    const p = surfaceGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, waveHeight(p.getX(i), p.getZ(i), tw));
    p.needsUpdate = true;
    surfaceGeo.computeVertexNormals();
    if (shipRef.current) {
      shipRef.current.position.y = SURFACE_Y + waveHeight(SHIP_X, 0, tw);
      shipRef.current.rotation.z = (waveHeight(SHIP_X + 0.5, 0, tw) - waveHeight(SHIP_X - 0.5, 0, tw)) * 0.8;
    }
    if (radarRef.current) radarRef.current.rotation.y += Math.min(0.05, delta) * 2.5;

    const hide = () => {
      downRef.current.forEach((g) => g && (g.visible = false));
      upRef.current.forEach((g) => g && (g.visible = false));
      if (beamRef.current) beamRef.current.visible = false;
      if (spotRef.current) spotRef.current.visible = false;
    };
    if (timerRef.current < 0) {
      hide();
      return;
    }
    if (isPlaying) timerRef.current += Math.min(0.05, delta) * slowMo;
    const halfDur = Math.max(0.55, sonar.roundTripSec * 0.8);
    const v = D / halfDur;
    const t = timerRef.current;
    for (let j = 0; j < FRONTS; j++) {
      const r = v * t - j * 0.22;
      const fade = 1 - j * 0.25;
      const dn = downRef.current[j];
      const up = upRef.current[j];
      if (dn) {
        dn.visible = r > 0.05 && r < D;
        dn.scale.setScalar(Math.max(0.01, r));
        dn.children.forEach((c, k) => {
          ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (k === 0 ? 0.08 : 0.95) * fade;
        });
      }
      if (up) {
        up.visible = r >= D && r < 2 * D;
        up.scale.setScalar(Math.max(0.01, r));
        up.children.forEach((c, k) => {
          ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (k === 0 ? 0.08 : 0.9) * fade * 0.8;
        });
      }
    }
    if (beamRef.current) beamRef.current.visible = t < 2 * halfDur;
    if (spotRef.current) {
      const since = v * t - D;
      spotRef.current.visible = since > 0 && since < 0.9;
      (spotRef.current.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - since / 0.9);
    }
    if (t >= 2 * halfDur && measured === null) setMeasured(sonar.roundTripSec);
    if (t > 2 * halfDur + FRONTS * 0.22 / v) {
      timerRef.current = -1;
      hide();
    }
  });

  const waterH = SURFACE_Y - (seabedY - 0.02);
  const beamR = D * Math.tan(0.38);
  const glass = {
    color: '#eef7ff',
    transmission: 0.92,
    transparent: true,
    opacity: 0.18,
    roughness: 0.03,
    ior: 1.5,
    thickness: 0.05,
    depthWrite: false,
    side: THREE.DoubleSide,
  } as const;
  const tankTop = SURFACE_Y + 0.3;

  return (
    <group>
      {/* Plinth */}
      <RoundedBox args={[TANK_W + 0.5, 0.24, TANK_D + 0.5]} radius={0.04} smoothness={3} position={[0, T + 0.12, 0]} castShadow receiveShadow>
        <meshPhysicalMaterial color="#1f2328" roughness={0.45} clearcoat={0.4} />
      </RoundedBox>

      {/* Sediment block and seabed */}
      <mesh position={[0, (TANK_FLOOR + seabedY) / 2, 0]} receiveShadow>
        <boxGeometry args={[TANK_W, seabedY - TANK_FLOOR, TANK_D]} />
        <meshStandardMaterial map={strata} roughness={0.95} />
      </mesh>
      <mesh geometry={seabedGeo} position={[0, seabedY, 0]} receiveShadow castShadow>
        <meshStandardMaterial map={sand} roughness={0.95} />
      </mesh>
      {[
        [2.4, 0.4, 0.22],
        [2.8, -0.9, 0.15],
        [-0.9, 1.1, 0.18],
      ].map(([x, z, r], i) => (
        <mesh key={i} position={[x, seabedY + seabedHeight(x, z) + r * 0.4, z]} rotation={[i, i * 1.7, 0]} castShadow>
          <dodecahedronGeometry args={[r, 0]} />
          <meshStandardMaterial color="#5f5a52" roughness={0.95} flatShading />
        </mesh>
      ))}

      {/* Sea water */}
      <mesh position={[0, SURFACE_Y - waterH / 2, 0]} renderOrder={1}>
        <boxGeometry args={[TANK_W - 0.02, waterH, TANK_D - 0.02]} />
        <meshPhysicalMaterial
          color="#1d6a9e"
          transmission={0.3}
          transparent
          opacity={0.62}
          roughness={0.12}
          ior={1.33}
          thickness={2}
          attenuationColor="#0c5a8a"
          attenuationDistance={2.5}
          depthWrite={false}
        />
      </mesh>
      <mesh geometry={surfaceGeo} position={[0, SURFACE_Y, 0]} renderOrder={2}>
        <meshPhysicalMaterial
          color="#3b8fc4"
          transmission={0.45}
          transparent
          opacity={0.55}
          roughness={0.04}
          metalness={0.05}
          normalMap={waterMaps.normalMap}
          normalScale={new THREE.Vector2(0.5, 0.5)}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Glass tank with an aluminium frame */}
      {[
        { p: [0, 0, TANK_D / 2 + 0.01], s: [TANK_W, 1, 0.02] },
        { p: [0, 0, -TANK_D / 2 - 0.01], s: [TANK_W, 1, 0.02] },
        { p: [TANK_W / 2 + 0.01, 0, 0], s: [0.02, 1, TANK_D] },
        { p: [-TANK_W / 2 - 0.01, 0, 0], s: [0.02, 1, TANK_D] },
      ].map((w, i) => (
        <mesh key={i} position={[w.p[0], (TANK_FLOOR + tankTop) / 2, w.p[2]]} renderOrder={3}>
          <boxGeometry args={[w.s[0], tankTop - TANK_FLOOR, w.s[2]]} />
          <meshPhysicalMaterial {...glass} />
        </mesh>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (TANK_W / 2 + 0.02), (TANK_FLOOR + tankTop) / 2, sz * (TANK_D / 2 + 0.02)]} castShadow>
            <boxGeometry args={[0.07, tankTop - TANK_FLOOR, 0.07]} />
            <meshStandardMaterial color="#b9c0c8" metalness={0.85} roughness={0.35} />
          </mesh>
        )),
      )}
      {[-1, 1].map((sz) => (
        <mesh key={`r${sz}`} position={[0, tankTop, sz * (TANK_D / 2 + 0.02)]}>
          <boxGeometry args={[TANK_W + 0.1, 0.05, 0.07]} />
          <meshStandardMaterial color="#b9c0c8" metalness={0.85} roughness={0.35} />
        </mesh>
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={`s${sx}`} position={[sx * (TANK_W / 2 + 0.02), tankTop, 0]}>
          <boxGeometry args={[0.07, 0.05, TANK_D + 0.1]} />
          <meshStandardMaterial color="#b9c0c8" metalness={0.85} roughness={0.35} />
        </mesh>
      ))}

      {/* Research vessel */}
      <group ref={shipRef} position={[SHIP_X, SURFACE_Y, 0]}>
        <mesh geometry={hullGeo.red} position={[0, -0.2, 0]} castShadow>
          <meshStandardMaterial color="#9f1d1d" roughness={0.6} />
        </mesh>
        <mesh geometry={hullGeo.white} position={[0, -0.03, 0]} castShadow>
          <meshPhysicalMaterial color="#f4f6f8" roughness={0.35} clearcoat={0.5} />
        </mesh>
        <mesh position={[0.1, 0.235, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2.0, 0.72]} />
          <meshStandardMaterial color="#7b8790" roughness={0.8} />
        </mesh>
        <RoundedBox args={[0.85, 0.3, 0.6]} radius={0.04} smoothness={3} position={[-0.15, 0.4, 0]} castShadow>
          <meshPhysicalMaterial color="#f4f6f8" roughness={0.35} clearcoat={0.5} />
        </RoundedBox>
        <RoundedBox args={[0.55, 0.22, 0.56]} radius={0.04} smoothness={3} position={[0.05, 0.66, 0]} castShadow>
          <meshPhysicalMaterial color="#f4f6f8" roughness={0.35} clearcoat={0.5} />
        </RoundedBox>
        <mesh position={[0.05, 0.69, 0]}>
          <boxGeometry args={[0.565, 0.075, 0.57]} />
          <meshPhysicalMaterial color="#1b2733" roughness={0.05} metalness={0.4} clearcoat={1} />
        </mesh>
        <mesh position={[-0.05, 0.95, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.025, 0.36, 10]} />
          <meshStandardMaterial color="#e5e7eb" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh ref={radarRef} position={[-0.05, 1.1, 0]}>
          <boxGeometry args={[0.04, 0.03, 0.3]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
        {/* Stern A-frame */}
        {[-0.28, 0.28].map((z) => (
          <mesh key={z} position={[-0.88, 0.45, z]} castShadow>
            <boxGeometry args={[0.05, 0.45, 0.05]} />
            <meshStandardMaterial color="#ea7a12" roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[-0.88, 0.67, 0]}>
          <boxGeometry args={[0.05, 0.05, 0.61]} />
          <meshStandardMaterial color="#ea7a12" roughness={0.5} />
        </mesh>
        {/* Transducer dome under the hull */}
        <mesh position={[TX_OFFSET.x, TX_OFFSET.y - 0.01, 0]} rotation={[Math.PI, 0, 0]}>
          <sphereGeometry args={[0.07, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#111827" roughness={0.4} />
        </mesh>
      </group>

      {/* SONAR beam, outgoing pulse (cyan) and echo from the seabed (amber) */}
      <mesh ref={beamRef} position={[SHIP_X + TX_OFFSET.x, txY - D / 2, 0]} visible={false}>
        <coneGeometry args={[beamR, D, 40, 1, true]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.07} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={spotRef} position={[SHIP_X + TX_OFFSET.x, hitY + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <circleGeometry args={[beamR, 40]} />
        <meshBasicMaterial color="#fde68a" transparent opacity={0.6} depthWrite={false} />
      </mesh>
      {Array.from({ length: FRONTS }).map((_, j) => (
        <React.Fragment key={j}>
          <group position={[SHIP_X + TX_OFFSET.x, txY, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <WaveFront
              geometry={cap}
              halfAngle={0.38}
              color="#0891b2"
              position={[0, 0, 0]}
              groupRef={(el) => {
                if (el) downRef.current[j] = el;
              }}
            />
          </group>
          <group position={[SHIP_X + TX_OFFSET.x, hitY - D, 0]} rotation={[0, 0, Math.PI / 2]}>
            <WaveFront
              geometry={cap}
              halfAngle={0.38}
              color="#d97706"
              position={[0, 0, 0]}
              groupRef={(el) => {
                if (el) upRef.current[j] = el;
              }}
            />
          </group>
        </React.Fragment>
      ))}

      {/* Depth dimension in front of the glass */}
      <Line
        points={[
          [1.1, SURFACE_Y, TANK_D / 2 + 0.12],
          [1.1, hitY, TANK_D / 2 + 0.12],
        ]}
        color="#0f172a"
        lineWidth={1.5}
        dashed
        dashSize={0.1}
        gapSize={0.06}
      />
      <LabLabel position={[1.9, (SURFACE_Y + hitY) / 2, TANK_D / 2 + 0.15]} text={`d = ${sonarDepthM} m`} color="#0c4a6e" fontSize={0.26} />

      {/* Echo sounder console on the bench */}
      <LcdBox
        position={[TANK_W / 2 + 1.0, T + 0.24, 1.1]}
        size={[1.05, 0.48, 0.62]}
        text={measured === null ? 't = --- s' : `t = ${fmt(measured)} s`}
        fontPx={40}
      />
      <LabLabel
        position={[0, tankTop + 1.25, 0]}
        text={
          measured === null
            ? 'SONAR: v air laut = 1500 m/s, tekan "Tembak Pulsa SONAR"'
            : `Gema diterima setelah ${fmt(measured)} s  →  d = v·t/2 = ${sonarDepthM} m`
        }
        color={measured === null ? '#475569' : '#047857'}
        fontSize={0.24}
      />
    </group>
  );
};

/* ============================================================================
 * 4C. STUDIO AKUSTIK: the same room finished in concrete, wood slats or foam
 * ============================================================================ */
const ROOM_X = 3.35;
const ROOM_BACK = -1.85;
const ROOM_FRONT = 2.0;
const FLOOR_Y = T + 0.16;
const WALL_H = 3.0;
const RAYS = 30;
const RAY_V = 2.6;
const TRAIL = 1.1;
const TRAIL_SEG = 8;

const MON_POS = { x: -2.35, z: -0.85 };
const MON_SCALE = 0.55;
const MON_STAND_H = 0.9;
const MIC_POS = { x: 2.1, z: 0.55 };

interface RayPath {
  pts: { x: number; z: number; s: number; bounce: number }[];
}

function traceRay(x0: number, z0: number, ang: number, maxLen: number, inset: number): RayPath {
  let x = x0;
  let z = z0;
  let dx = Math.cos(ang);
  let dz = Math.sin(ang);
  let s = 0;
  let bounce = 0;
  const pts = [{ x, z, s, bounce }];
  const xmin = -ROOM_X + inset;
  const xmax = ROOM_X - inset;
  const zmin = ROOM_BACK + inset;
  const zmax = ROOM_FRONT;
  while (s < maxLen && pts.length < 64) {
    const tx = dx > 0 ? (xmax - x) / dx : dx < 0 ? (xmin - x) / dx : Infinity;
    const tz = dz > 0 ? (zmax - z) / dz : dz < 0 ? (zmin - z) / dz : Infinity;
    const step = Math.min(tx, tz);
    x += dx * step;
    z += dz * step;
    s += step;
    bounce++;
    pts.push({ x, z, s, bounce });
    if (tx < tz) dx = -dx;
    else dz = -dz;
  }
  return { pts };
}

function pointAt(path: RayPath, s: number) {
  const pts = path.pts;
  if (s <= 0) return { x: pts[0].x, z: pts[0].z, bounce: 0 };
  for (let i = 1; i < pts.length; i++) {
    if (s <= pts[i].s) {
      const a = pts[i - 1];
      const b = pts[i];
      const f = (s - a.s) / Math.max(1e-6, b.s - a.s);
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, bounce: a.bounce };
    }
  }
  const last = pts[pts.length - 1];
  return { x: last.x, z: last.z, bounce: last.bounce };
}

const StudioAcousticsSubScene: React.FC = () => {
  const { roomMaterial, studioClapNonce, audioEnabled, isPlaying, slowMo } = useVibra();
  const wood = useWood();
  const foam = useMemo(() => getAcousticFoamMaps([1, 1]), []);
  const concrete = useMemo(() => getConcreteMaps([3, 2]), []);
  const matInfo = ROOM_MATERIALS[roomMaterial];
  const inset = roomMaterial === 'busa' ? 0.17 : roomMaterial === 'kayu' ? 0.06 : 0.0;

  const yaw = -Math.atan2(MIC_POS.z - MON_POS.z, MIC_POS.x - MON_POS.x);
  const srcY = FLOOR_Y + MON_STAND_H + MON_SCALE * MONITOR_WOOFER_Y;
  const srcX = MON_POS.x + Math.cos(yaw) * 0.4;
  const srcZ = MON_POS.z - Math.sin(yaw) * 0.4;

  // Show the rays for a duration proportional to the reverberation time.
  const showDur = Math.max(0.9, matInfo.reverberationTimeSec * 3);
  const paths = useMemo(
    () =>
      Array.from({ length: RAYS }, (_, i) => traceRay(srcX, srcZ, (i / RAYS) * Math.PI * 2 + 0.05, RAY_V * showDur + TRAIL, inset)),
    [srcX, srcZ, showDur, inset],
  );

  const lineGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RAYS * TRAIL_SEG * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(RAYS * TRAIL_SEG * 2 * 4), 4).setUsage(THREE.DynamicDrawUsage));
    return g;
  }, []);
  useEffect(() => () => lineGeo.dispose(), [lineGeo]);
  const headsRef = useRef<THREE.InstancedMesh>(null);
  const linesRef = useRef<THREE.LineSegments>(null);
  const clapTimerRef = useRef(-1);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const cDirect = useMemo(() => new THREE.Color('#0ea5e9'), []);
  const cReflect = useMemo(() => new THREE.Color('#f59e0b'), []);
  const tmpColor = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    if (studioClapNonce === 0) return;
    clapTimerRef.current = 0;
    if (audioEnabled) soundEngine.playClapWithRoomReverb(matInfo.reflectionCoeff);
  }, [studioClapNonce, audioEnabled, matInfo.reflectionCoeff]);

  useFrame((_, delta) => {
    const heads = headsRef.current;
    const lines = linesRef.current;
    if (!heads || !lines) return;
    const t = clapTimerRef.current;
    if (t < 0 || t > showDur) {
      heads.visible = false;
      lines.visible = false;
      if (t > showDur) clapTimerRef.current = -1;
      if (t >= 0 && isPlaying) clapTimerRef.current += Math.min(0.05, delta) * slowMo;
      return;
    }
    heads.visible = true;
    lines.visible = true;
    if (isPlaying) clapTimerRef.current += Math.min(0.05, delta) * slowMo;
    const s = t * RAY_V;
    const life = 1 - t / showDur;
    const pos = lineGeo.attributes.position as THREE.BufferAttribute;
    const col = lineGeo.attributes.color as THREE.BufferAttribute;
    const R = matInfo.reflectionCoeff;
    for (let r = 0; r < RAYS; r++) {
      const path = paths[r];
      const head = pointAt(path, s);
      const eHead = Math.pow(R, head.bounce) * life;
      dummy.position.set(head.x, srcY, head.z);
      dummy.scale.setScalar(Math.max(0.001, Math.sqrt(eHead)));
      dummy.updateMatrix();
      heads.setMatrixAt(r, dummy.matrix);
      heads.setColorAt(r, head.bounce === 0 ? cDirect : cReflect);
      for (let k = 0; k < TRAIL_SEG; k++) {
        const s0 = Math.max(0, s - (TRAIL * k) / TRAIL_SEG);
        const s1 = Math.max(0, s - (TRAIL * (k + 1)) / TRAIL_SEG);
        const p0 = pointAt(path, s0);
        const p1 = pointAt(path, s1);
        const idx = (r * TRAIL_SEG + k) * 2;
        pos.setXYZ(idx, p0.x, srcY, p0.z);
        pos.setXYZ(idx + 1, p1.x, srcY, p1.z);
        const e0 = Math.pow(R, p0.bounce) * life * (1 - k / TRAIL_SEG);
        const e1 = Math.pow(R, p1.bounce) * life * (1 - (k + 1) / TRAIL_SEG);
        tmpColor.copy(p0.bounce === 0 ? cDirect : cReflect);
        col.setXYZW(idx, tmpColor.r, tmpColor.g, tmpColor.b, e0 * 0.9);
        tmpColor.copy(p1.bounce === 0 ? cDirect : cReflect);
        col.setXYZW(idx + 1, tmpColor.r, tmpColor.g, tmpColor.b, e1 * 0.9);
      }
    }
    heads.instanceMatrix.needsUpdate = true;
    if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    pos.needsUpdate = true;
    col.needsUpdate = true;
  });

  // ---- Wall treatment instances --------------------------------------------
  const wallSpots = useMemo(() => {
    const out: { p: [number, number, number]; ry: number }[] = [];
    const step = roomMaterial === 'busa' ? 0.3 : 0.14;
    const yStart = FLOOR_Y + (roomMaterial === 'busa' ? 0.15 : WALL_H / 2);
    const rows = roomMaterial === 'busa' ? Math.floor((WALL_H - 0.1) / step) : 1;
    for (let row = 0; row < rows; row++) {
      const y = yStart + row * step;
      for (let x = -ROOM_X + step / 2; x < ROOM_X; x += step) out.push({ p: [x, y, ROOM_BACK], ry: 0 });
      for (let z = ROOM_BACK + step / 2; z < ROOM_FRONT; z += step) {
        out.push({ p: [-ROOM_X, y, z], ry: Math.PI / 2 });
        out.push({ p: [ROOM_X, y, z], ry: -Math.PI / 2 });
      }
    }
    return out;
  }, [roomMaterial]);

  const treatRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = treatRef.current;
    if (!m) return;
    wallSpots.forEach((w, i) => {
      dummy.position.set(...w.p);
      dummy.rotation.set(0, w.ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [wallSpots, dummy]);

  const pyramid = useMemo(() => {
    // Four-sided pyramid, base on the wall (z = 0), tip pointing into the room (+z).
    const g = new THREE.ConeGeometry(0.205, 0.17, 4, 1);
    g.rotateY(Math.PI / 4);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, 0.085);
    return g;
  }, []);
  const slat = useMemo(() => new THREE.BoxGeometry(0.08, WALL_H - 0.2, 0.05).translate(0, 0, 0.025), []);
  useEffect(
    () => () => {
      pyramid.dispose();
      slat.dispose();
    },
    [pyramid, slat],
  );

  const wallBase =
    roomMaterial === 'beton' ? (
      <meshStandardMaterial
        color="#b4b9bf"
        normalMap={concrete.normalMap}
        roughnessMap={concrete.roughnessMap}
        roughness={0.7}
      />
    ) : roomMaterial === 'kayu' ? (
      <meshStandardMaterial color="#e7e1d6" roughness={0.85} />
    ) : (
      <meshStandardMaterial color="#2a2d33" roughness={0.95} />
    );

  const floorMat =
    roomMaterial === 'beton' ? (
      <meshPhysicalMaterial
        color="#9aa0a6"
        normalMap={concrete.normalMap}
        normalScale={new THREE.Vector2(0.3, 0.3)}
        roughness={0.3}
        clearcoat={0.6}
        clearcoatRoughness={0.25}
      />
    ) : roomMaterial === 'kayu' ? (
      <meshPhysicalMaterial map={wood} color="#d0a374" roughness={0.45} clearcoat={0.5} clearcoatRoughness={0.3} />
    ) : (
      <meshStandardMaterial color="#3b3f47" normalMap={foam.normalMap} normalScale={new THREE.Vector2(0.4, 0.4)} roughness={1} />
    );

  const roomW = ROOM_X * 2 + 0.4;
  const roomD = ROOM_FRONT - ROOM_BACK + 0.2;

  return (
    <group>
      {/* Floor slab */}
      <mesh position={[0, T + 0.08, (ROOM_FRONT + ROOM_BACK) / 2 - 0.1]} castShadow receiveShadow>
        <boxGeometry args={[roomW, 0.16, roomD]} />
        <meshStandardMaterial color="#2b2f35" roughness={0.7} />
      </mesh>
      <mesh position={[0, FLOOR_Y + 0.002, (ROOM_FRONT + ROOM_BACK) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[ROOM_X * 2, ROOM_FRONT - ROOM_BACK]} />
        {floorMat}
      </mesh>

      {/* Walls (front wall removed for the cutaway) */}
      <mesh position={[0, FLOOR_Y + WALL_H / 2, ROOM_BACK - 0.1]} castShadow receiveShadow>
        <boxGeometry args={[roomW, WALL_H, 0.2]} />
        {wallBase}
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (ROOM_X + 0.1), FLOOR_Y + WALL_H / 2, (ROOM_FRONT + ROOM_BACK) / 2]} castShadow receiveShadow>
          <boxGeometry args={[0.2, WALL_H, ROOM_FRONT - ROOM_BACK]} />
          {wallBase}
        </mesh>
      ))}

      {roomMaterial === 'kayu' && (
        <instancedMesh key="slats" ref={treatRef} args={[slat, undefined, wallSpots.length]} castShadow receiveShadow>
          <meshPhysicalMaterial map={wood} color="#c08a55" roughness={0.5} clearcoat={0.4} />
        </instancedMesh>
      )}
      {roomMaterial === 'busa' && (
        <instancedMesh key="foam" ref={treatRef} args={[pyramid, undefined, wallSpots.length]} receiveShadow>
          <meshStandardMaterial
            color="#3a3e46"
            map={foam.map}
            normalMap={foam.normalMap}
            roughnessMap={foam.roughnessMap}
            roughness={1}
            flatShading
          />
        </instancedMesh>
      )}

      {/* Outline of the removed front wall */}
      <Line
        points={[
          [-ROOM_X, FLOOR_Y, ROOM_FRONT],
          [-ROOM_X, FLOOR_Y + WALL_H, ROOM_FRONT],
          [ROOM_X, FLOOR_Y + WALL_H, ROOM_FRONT],
          [ROOM_X, FLOOR_Y, ROOM_FRONT],
        ]}
        color="#94a3b8"
        lineWidth={1}
        dashed
        dashSize={0.12}
        gapSize={0.08}
      />

      {/* Monitor on a stand */}
      <group position={[MON_POS.x, FLOOR_Y, MON_POS.z]} rotation={[0, yaw, 0]}>
        <mesh position={[0, 0.02, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.6, 0.04, 0.6]} />
          <meshStandardMaterial color="#1b1c1f" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0, MON_STAND_H / 2, 0]} castShadow>
          <boxGeometry args={[0.16, MON_STAND_H, 0.16]} />
          <meshStandardMaterial color="#1b1c1f" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0, MON_STAND_H - 0.02, 0]} castShadow>
          <boxGeometry args={[0.6, 0.04, 0.68]} />
          <meshStandardMaterial color="#1b1c1f" metalness={0.5} roughness={0.5} />
        </mesh>
        <group position={[0, MON_STAND_H, 0]} scale={MON_SCALE}>
          <StudioMonitor />
        </group>
      </group>

      {/* Condenser microphone on a stand with shock mount */}
      <group position={[MIC_POS.x, FLOOR_Y, MIC_POS.z]}>
        <Tripod hubY={0.4} spread={0.32} />
        <mesh position={[0, (0.4 + 1.35) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.02, 0.02, 1.35 - 0.4, 12]} />
          <SteelMaterial />
        </mesh>
        <mesh position={[0, 1.47, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.11, 0.012, 8, 32]} />
          <meshStandardMaterial color="#1b1c1f" roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.47, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.06, 0.3, 24]} />
          <meshPhysicalMaterial color="#c9b37a" metalness={1} roughness={0.25} clearcoat={0.5} />
        </mesh>
        <mesh position={[0, 1.66, 0]} castShadow>
          <capsuleGeometry args={[0.068, 0.08, 8, 24]} />
          <meshStandardMaterial color="#8d8f93" metalness={0.9} roughness={0.55} wireframe={false} />
        </mesh>
      </group>

      {/* Sound rays: direct (blue) then reflected (amber); brightness = remaining energy */}
      <lineSegments ref={linesRef} geometry={lineGeo} frustumCulled={false} visible={false}>
        <lineBasicMaterial vertexColors transparent depthWrite={false} />
      </lineSegments>
      <instancedMesh ref={headsRef} args={[undefined, undefined, RAYS]} frustumCulled={false} visible={false}>
        <sphereGeometry args={[0.06, 12, 10]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      <LcdBox
        position={[2.75, FLOOR_Y + 0.22, 1.45]}
        size={[1.0, 0.44, 0.55]}
        text={`T60 ${fmt(matInfo.reverberationTimeSec)} s`}
        fontPx={40}
      />

      <LabLabel
        position={[0, FLOOR_Y + WALL_H + 0.45, ROOM_BACK]}
        text={`${matInfo.label}: ${matInfo.acousticEffect}`}
        color={roomMaterial === 'busa' ? '#047857' : roomMaterial === 'kayu' ? '#b45309' : '#be123c'}
        fontSize={0.26}
      />
      <LabLabel
        position={[0, FLOOR_Y + WALL_H + 0.1, ROOM_BACK]}
        text={`Tiap pantulan menyisakan ${Math.round(matInfo.reflectionCoeff * 100)}% energi bunyi`}
        color="#475569"
        fontSize={0.19}
      />
    </group>
  );
};

export const EchoSonarScene: React.FC = () => {
  const { echoLab } = useVibra();

  return (
    <group>
      {echoLab === 'tebing' && <CliffEchoSubScene />}
      {echoLab === 'sonar' && <ShipSonarSubScene />}
      {echoLab === 'studio' && <StudioAcousticsSubScene />}
    </group>
  );
};
