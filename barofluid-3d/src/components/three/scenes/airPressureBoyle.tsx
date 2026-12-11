import React, { useCallback, useMemo, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { BOYLE_RANGE_ML, BOYLE_V0_ML, boylePressureKPa, fmt } from '../../../physics/fluidEngine';
import { actions, getBaro, setBaro, useBaro } from '../../../store/baroStore';
import { useAxisDrag } from '../interaction';
import { TABLE_TOP_Y } from '../SceneViewport';
import { LabLabel } from '../LabLabel';
import { BrassMaterial, CastIronMaterial, Glass, GLASS_RENDER_ORDER, Hose, Rod, SteelMaterial, thickLathe } from '../labGlassware';
import {
  bentPlane,
  BrushedSteel,
  ChromeMaterial,
  DialGauge,
  DialSpec,
  FONT,
  GasMolecules,
  heightToNormalCanvas,
  PaintedMetal,
  RateLcd,
  RubberMaterial,
  smooth,
  useCanvasTexture,
  useDisposable,
  V3,
} from './airPressureKit';

/* ============================================================================
 * Sub-Lab 4A — Boyle's law: sealed piston cylinder, syringe and bicycle pump.
 * Volume comes from the store (boyleVolumeMl); pressure is always boylePressureKPa(V).
 * ========================================================================== */

const T = TABLE_TOP_Y;
const [V_MIN, V_MAX] = BOYLE_RANGE_ML;
const clampV = (v: number) => Math.min(V_MAX, Math.max(V_MIN, Math.round(v)));
const PV_CONST = boylePressureKPa(BOYLE_V0_ML) * BOYLE_V0_ML;

const GAUGE_SPEC: DialSpec = {
  min: 0,
  max: 450,
  major: 50,
  minor: 10,
  unit: 'kPa',
  title: 'MANOMETER',
  subtitle: 'tekanan mutlak  -  kelas 1,0',
  redFrom: 400,
};

/** Smoothed displayed volume (mL) and pressure (kPa), updated every frame from the store value. */
function useDisplayedGas(volume: number) {
  const vRef = useRef(volume);
  const pRef = useRef(boylePressureKPa(volume));
  useFrame((_, dt) => {
    vRef.current += (volume - vRef.current) * smooth(Math.min(dt, 0.05), 9);
    pRef.current = boylePressureKPa(vRef.current);
  });
  return { vRef, pRef };
}

/**
 * Drag along one axis to set the gas volume. `coordOf(v)` maps a volume to the world coordinate of the
 * moving gas boundary; `current()` returns that coordinate now (for a jump-free grab).
 */
function useVolumeDrag(axis: 'x' | 'y', volumeAt: (coord: number) => number, current: () => number) {
  const grab = useRef(0);
  const onDrag = useCallback(
    (c: number) => {
      const v = clampV(volumeAt(c - grab.current));
      if (v !== getBaro().boyleVolumeMl) setBaro({ boyleVolumeMl: v });
    },
    [volumeAt],
  );
  const onEnd = useCallback(() => actions.recordBoyleSample(), []);
  const drag = useAxisDrag(axis, onDrag, onEnd);
  const onPointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      grab.current = e.point[axis] - current();
      drag.onPointerDown(e);
    },
    [axis, current, drag],
  );
  return { ...drag, onPointerDown };
}

/* ---------------------------------------------------------------------------
 * Printed scales
 * ------------------------------------------------------------------------- */

/** Vertical mL scale: canvas y ↔ world height. `y0` = height of 0 mL, `hMax` = height of V_MAX. */
function drawVerticalMlScale(ctx: CanvasRenderingContext2D, w: number, h: number, pad: number, hMax: number) {
  ctx.clearRect(0, 0, w, h);
  const span = hMax + 2 * pad;
  const yOf = (v: number) => h - ((pad + (v / V_MAX) * hMax) / span) * h;
  ctx.strokeStyle = 'rgba(16, 30, 48, 0.92)';
  ctx.fillStyle = 'rgba(16, 30, 48, 0.95)';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const x0 = w * 0.3;
  for (let v = 0; v <= V_MAX; v += 5) {
    const y = yOf(v);
    const major = v % 20 === 0;
    const mid = v % 10 === 0;
    ctx.lineWidth = major ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + (major ? w * 0.26 : mid ? w * 0.18 : w * 0.1), y);
    ctx.stroke();
    if (major) {
      ctx.font = `700 ${Math.round(w * 0.15)}px ${FONT}`;
      ctx.fillText(String(v), x0 + w * 0.3, y);
    }
  }
  ctx.font = `700 ${Math.round(w * 0.13)}px ${FONT}`;
  ctx.fillText('mL', x0 + w * 0.3, yOf(V_MAX) - h * 0.03);
  ctx.save();
  ctx.translate(w * 0.16, h * 0.55);
  ctx.rotate(-Math.PI / 2);
  ctx.font = `600 ${Math.round(w * 0.08)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('BOROSILIKAT 3.3  -  20 deg C', 0, 0);
  ctx.restore();
}

/* ---------------------------------------------------------------------------
 * 1. Sealed piston cylinder on a cast-iron stand
 * ------------------------------------------------------------------------- */

const PX = -2.3;
const R_IN = 0.6;
const WALL = 0.07;
const R_OUT = R_IN + WALL;
const PLINTH_TOP = T + 0.28;
const PLATE_T = 0.12;
const GLASS_BOT = PLINTH_TOP + PLATE_T;
const Y0 = GLASS_BOT + 0.1;
const H_MAX = 2.1;
const PISTON_T = 0.2;
const GLASS_H = Y0 - GLASS_BOT + H_MAX + PISTON_T + 0.06;
const GLASS_TOP = GLASS_BOT + GLASS_H;
const BRIDGE_Y = GLASS_TOP + PLATE_T + 0.36;
const BRIDGE_T = 0.13;
const H_MIN = (V_MIN / V_MAX) * H_MAX;
const ROD_LEN = BRIDGE_Y + BRIDGE_T + 0.16 - (Y0 + H_MIN + PISTON_T);
const TIE = 0.8;
const PITCH = 0.12;
const SCALE_PAD = 0.12;
const GAUGE_POS: V3 = [0.9, T + 2.35, 0.25];

function squarePlateGeometry(size: number, thick: number, hole: number) {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = 0.12;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  if (hole > 0) {
    const p = new THREE.Path();
    p.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thick - 0.03,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 3,
    curveSegments: 40,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.015, 0);
  return g;
}

const ThreadedRod: React.FC<{ length: number; radius: number }> = ({ length, radius }) => {
  const count = Math.floor(length / 0.045);
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useDisposable(() => new THREE.TorusGeometry(radius, radius * 0.24, 6, 20).rotateX(Math.PI / 2), [radius]);
  const mat = useDisposable(
    () => new THREE.MeshPhysicalMaterial({ color: '#d9dee3', metalness: 1, roughness: 0.22, clearcoat: 0.3 }),
    [],
  );
  React.useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    const m = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      m.makeRotationZ(0.06).setPosition(0, 0.03 + i * 0.045, 0);
      im.setMatrixAt(i, m);
    }
    im.instanceMatrix.needsUpdate = true;
  }, [count]);
  return (
    <group>
      <mesh position={[0, length / 2, 0]} castShadow>
        <cylinderGeometry args={[radius, radius, length, 20]} />
        <SteelMaterial roughness={0.2} />
      </mesh>
      <instancedMesh ref={ref} args={[geo, mat, count]} castShadow />
    </group>
  );
};

const PistonCylinder: React.FC = () => {
  const volume = useBaro((s) => s.boyleVolumeMl);
  const { pRef } = useDisplayedGas(volume);
  const hRef = useRef((volume / V_MAX) * H_MAX);
  const rateRef = useRef(0);
  const pistonRef = useRef<THREE.Group>(null);
  const wheelRef = useRef<THREE.Group>(null);
  const hazeRef = useRef<THREE.Mesh>(null);
  const hazeMat = useRef<THREE.MeshPhysicalMaterial>(null);

  useFrame((_, dt) => {
    const target = (volume / V_MAX) * H_MAX;
    hRef.current += (target - hRef.current) * smooth(Math.min(dt, 0.05), 9);
    const h = hRef.current;
    if (pistonRef.current) pistonRef.current.position.y = Y0 + h;
    if (wheelRef.current) wheelRef.current.rotation.y = (h / PITCH) * Math.PI * 2;
    if (hazeRef.current) hazeRef.current.scale.y = Math.max(0.01, h);
    if (hazeMat.current) hazeMat.current.opacity = 0.025 + 0.09 * Math.min(1, pRef.current / 405);
  });

  const volumeAt = useCallback((y: number) => ((y - Y0) / H_MAX) * V_MAX, []);
  const current = useCallback(() => Y0 + hRef.current, []);
  const drag = useVolumeDrag('y', volumeAt, current);

  const plateHole = useDisposable(() => squarePlateGeometry(2 * TIE + 0.36, PLATE_T, R_OUT + 0.01), []);
  const plateSolid = useDisposable(() => squarePlateGeometry(2 * TIE + 0.36, PLATE_T, 0), []);
  const glassGeo = useDisposable(
    () =>
      thickLathe(
        [
          [R_OUT, 0],
          [R_OUT, GLASS_H],
        ],
        WALL,
        64,
        null,
        false,
      ),
    [],
  );
  const pistonGeo = useDisposable(() => {
    const r = R_IN - 0.006;
    const g = r - 0.028;
    const prof: [number, number][] = [
      [0, 0],
      [r - 0.01, 0],
      [r, 0.01],
      [r, 0.03],
      [g, 0.035],
      [g, 0.075],
      [r, 0.08],
      [r, 0.12],
      [g, 0.125],
      [g, 0.165],
      [r, 0.17],
      [r, PISTON_T - 0.01],
      [r - 0.02, PISTON_T],
      [0.14, PISTON_T + 0.01],
      [0, PISTON_T + 0.012],
    ];
    return new THREE.LatheGeometry(
      prof.map(([x, y]) => new THREE.Vector2(x, y)),
      64,
    );
  }, []);
  const hazeGeo = useDisposable(() => new THREE.CylinderGeometry(R_IN - 0.012, R_IN - 0.012, 1, 48, 1, true).translate(0, 0.5, 0), []);
  const scaleGeo = useDisposable(() => bentPlane(1.0, H_MAX + 2 * SCALE_PAD, R_OUT + 0.003, 'y'), []);
  const scaleTex = useCanvasTexture(256, 1024, (ctx, w, h) => drawVerticalMlScale(ctx, w, h, SCALE_PAD, H_MAX), []);

  const p = boylePressureKPa(volume);
  const h = (volume / V_MAX) * H_MAX;
  const wheelY = Y0 + h + PISTON_T + ROD_LEN;

  return (
    <group>
      {/* Cast-iron plinth with levelling feet */}
      <RoundedBox args={[2 * TIE + 0.62, 0.28, 2 * TIE + 0.62]} radius={0.05} smoothness={4} position={[PX, T + 0.14, 0]} castShadow receiveShadow>
        <CastIronMaterial color="#27313b" />
      </RoundedBox>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[PX + sx * (TIE + 0.18), T + 0.02, sz * (TIE + 0.18)]} castShadow>
            <cylinderGeometry args={[0.09, 0.1, 0.04, 20]} />
            <RubberMaterial />
          </mesh>
        )),
      )}
      {/* Base and head plates */}
      <mesh geometry={plateSolid} position={[PX, PLINTH_TOP, 0]} castShadow receiveShadow>
        <BrushedSteel roughness={0.3} />
      </mesh>
      <mesh geometry={plateHole} position={[PX, GLASS_TOP, 0]} castShadow receiveShadow>
        <BrushedSteel roughness={0.3} />
      </mesh>
      {/* Tie rods with acorn nuts */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <group key={`tie${sx}${sz}`} position={[PX + sx * TIE, 0, sz * TIE]}>
            <mesh position={[0, (PLINTH_TOP + GLASS_TOP + PLATE_T) / 2, 0]} castShadow>
              <cylinderGeometry args={[0.035, 0.035, GLASS_TOP + PLATE_T - PLINTH_TOP + 0.06, 16]} />
              <ChromeMaterial roughness={0.14} />
            </mesh>
            <mesh position={[0, GLASS_TOP + PLATE_T + 0.04, 0]} castShadow>
              <cylinderGeometry args={[0.07, 0.07, 0.07, 6]} />
              <ChromeMaterial roughness={0.18} />
            </mesh>
            <mesh position={[0, GLASS_TOP + PLATE_T + 0.08, 0]} castShadow>
              <sphereGeometry args={[0.055, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <ChromeMaterial roughness={0.18} />
            </mesh>
          </group>
        )),
      )}
      {/* Screw bridge */}
      {[-1, 1].map((sx) => (
        <mesh key={`pil${sx}`} position={[PX + sx * 0.72, (GLASS_TOP + PLATE_T + BRIDGE_Y) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, BRIDGE_Y - GLASS_TOP - PLATE_T, 18]} />
          <BrushedSteel />
        </mesh>
      ))}
      <RoundedBox args={[1.72, BRIDGE_T, 0.3]} radius={0.035} smoothness={3} position={[PX, BRIDGE_Y + BRIDGE_T / 2, 0]} castShadow receiveShadow>
        <CastIronMaterial color="#2c3a48" />
      </RoundedBox>
      <mesh position={[PX, BRIDGE_Y + BRIDGE_T / 2, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.13, BRIDGE_T + 0.1, 6]} />
        <BrassMaterial />
      </mesh>

      {/* Bottom plug (gas floor) with port to the gauge line */}
      <mesh position={[PX, (GLASS_BOT + Y0) / 2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[R_IN - 0.003, R_IN - 0.003, Y0 - GLASS_BOT, 48]} />
        <BrushedSteel roughness={0.22} />
      </mesh>
      <mesh position={[PX + 0.25, Y0 + 0.002, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.05, 20]} />
        <meshStandardMaterial color="#0b0c0e" roughness={0.9} />
      </mesh>
      {/* Sealing gaskets */}
      {[GLASS_BOT + 0.012, GLASS_TOP - 0.012].map((y) => (
        <mesh key={y} position={[PX, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[R_OUT + 0.01, 0.018, 10, 64]} />
          <RubberMaterial />
        </mesh>
      ))}

      {/* Gas haze: denser tint when compressed */}
      <mesh ref={hazeRef} geometry={hazeGeo} position={[PX, Y0, 0]} renderOrder={2}>
        <meshPhysicalMaterial ref={hazeMat} color="#a9cdf5" transparent opacity={0.05} depthWrite={false} roughness={0.2} side={THREE.DoubleSide} />
      </mesh>

      {/* Molecules */}
      <group position={[PX, Y0, 0]}>
        <GasMolecules count={150} radius={R_IN} heightRef={hRef} speed={1.5} molR={0.042} rateRef={rateRef} seed={11} />
      </group>

      {/* Thick-walled glass cylinder + printed scale */}
      <mesh geometry={glassGeo} position={[PX, GLASS_BOT, 0]} renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.07} edge={0.6} />
      </mesh>
      <mesh geometry={scaleGeo} position={[PX, Y0 + H_MAX / 2, 0]} rotation={[0, 0.45, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
        <meshStandardMaterial map={scaleTex} transparent depthWrite={false} roughness={0.5} />
      </mesh>

      {/* Moving assembly: piston, O-rings, threaded rod, handwheel */}
      <group ref={pistonRef} position={[PX, Y0 + h, 0]}>
        <mesh geometry={pistonGeo} castShadow receiveShadow>
          <ChromeMaterial roughness={0.16} />
        </mesh>
        {[0.055, 0.145].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[R_IN - 0.024, 0.022, 10, 64]} />
            <RubberMaterial color="#141516" />
          </mesh>
        ))}
        <mesh position={[0, PISTON_T + 0.05, 0]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.08, 6]} />
          <ChromeMaterial roughness={0.2} />
        </mesh>
        <group position={[0, PISTON_T, 0]} {...drag}>
          <ThreadedRod length={ROD_LEN} radius={0.05} />
          <group ref={wheelRef} position={[0, ROD_LEN, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.1, 0.1, 0.14, 24]} />
              <ChromeMaterial />
            </mesh>
            <mesh position={[0, 0.09, 0]} castShadow>
              <sphereGeometry args={[0.07, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <ChromeMaterial />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.44, 0.042, 14, 72]} />
              <ChromeMaterial roughness={0.14} />
            </mesh>
            {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((a) => (
              <Rod key={a} a={[0, 0, 0]} b={[Math.cos(a) * 0.43, 0, Math.sin(a) * 0.43]} radius={0.028}>
                <ChromeMaterial roughness={0.14} />
              </Rod>
            ))}
            <mesh position={[0.44, 0.13, 0]} castShadow>
              <cylinderGeometry args={[0.045, 0.05, 0.22, 18]} />
              <meshPhysicalMaterial color="#141210" roughness={0.3} clearcoat={1} clearcoatRoughness={0.1} />
            </mesh>
            <mesh position={[0.44, 0.25, 0]} castShadow>
              <sphereGeometry args={[0.05, 16, 10]} />
              <meshPhysicalMaterial color="#141210" roughness={0.3} clearcoat={1} clearcoatRoughness={0.1} />
            </mesh>
            {/* Generous invisible grab volume */}
            <mesh visible={false}>
              <cylinderGeometry args={[0.5, 0.5, 0.35, 16]} />
              <meshBasicMaterial />
            </mesh>
          </group>
        </group>
      </group>

      {/* Gauge line, foot and manometer */}
      <Rod a={[PX + TIE + 0.18, PLINTH_TOP - 0.06, 0.12]} b={[GAUGE_POS[0], PLINTH_TOP - 0.06, GAUGE_POS[2]]} radius={0.032}>
        <BrassMaterial />
      </Rod>
      <mesh position={[PX + TIE + 0.18, PLINTH_TOP - 0.06, 0.12]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.1, 6]} />
        <BrassMaterial />
      </mesh>
      <mesh position={[GAUGE_POS[0], PLINTH_TOP - 0.06, GAUGE_POS[2]]} castShadow>
        <sphereGeometry args={[0.055, 16, 12]} />
        <BrassMaterial />
      </mesh>
      <Rod a={[GAUGE_POS[0], PLINTH_TOP - 0.06, GAUGE_POS[2]]} b={[GAUGE_POS[0], GAUGE_POS[1] - 0.62 - 0.4, GAUGE_POS[2]]} radius={0.032}>
        <BrassMaterial />
      </Rod>
      <RoundedBox args={[0.5, 0.1, 0.5]} radius={0.03} smoothness={3} position={[GAUGE_POS[0], T + 0.05, GAUGE_POS[2]]} castShadow receiveShadow>
        <CastIronMaterial />
      </RoundedBox>
      <mesh position={[GAUGE_POS[0], T + 0.17, GAUGE_POS[2]]} castShadow>
        <cylinderGeometry args={[0.05, 0.06, 0.16, 16]} />
        <SteelMaterial />
      </mesh>
      <DialGauge position={GAUGE_POS} rotation={[0, 0.3, 0]} radius={0.62} spec={GAUGE_SPEC} valueRef={pRef} stem={0.27} />

      <RateLcd position={[GAUGE_POS[0] + 0.15, T + 0.32, 1.45]} rotation={[-0.55, 0.3, 0]} rateRef={rateRef} caption="pada piston" />

      {/* Labels */}
      <LabLabel position={[PX, T + 0.42, TIE + 0.75]} text="Silinder Gas Tertutup (suhu tetap)" fontSize={0.22} />
      <LabLabel position={[PX - 1.45, Y0 + h, 0.55]} text={`V = ${fmt(volume)} mL`} color="#1d4ed8" fontSize={0.24} />
      <LabLabel position={[GAUGE_POS[0], GAUGE_POS[1] + 0.98, GAUGE_POS[2]]} text={`P = ${fmt(p, 1)} kPa`} color="#b91c1c" fontSize={0.26} />
      <LabLabel
        position={[GAUGE_POS[0], GAUGE_POS[1] + 1.36, GAUGE_POS[2]]}
        text={`P x V = ${fmt(PV_CONST)} kPa.mL (tetap)`}
        color="#0f172a"
        fontSize={0.18}
      />
      <LabLabel position={[PX + 0.95, wheelY + 0.35, 0]} text="Seret roda pemutar" color="#475569" fontSize={0.15} />
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * 2. Plastic syringe, tip capped and piped to a small manometer
 * ------------------------------------------------------------------------- */

const SX0 = -3.75; // inner face of the barrel tip = 0 mL
const SY = T + 1.05;
const RB = 0.42;
const SW = 0.035;
const L_MAX = 3.3;
const BARREL_LEN = L_MAX + 0.3;
const SEAL_T = 0.24;
const SROD_LEN = 3.5;
const MINI_GAUGE: V3 = [-5.45, T + 1.85, 0.2];

function drawSyringeScale(ctx: CanvasRenderingContext2D, w: number, h: number, x0: number, span: number) {
  ctx.clearRect(0, 0, w, h);
  const xOf = (v: number) => ((SX0 + (v / V_MAX) * L_MAX - x0) / span) * w;
  ctx.strokeStyle = 'rgba(12, 14, 18, 0.95)';
  ctx.fillStyle = 'rgba(12, 14, 18, 0.95)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let v = 0; v <= V_MAX; v += 2) {
    const x = xOf(v);
    const major = v % 10 === 0;
    const half = v % 5 === 0;
    ctx.lineWidth = major ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(x, h * 0.16);
    ctx.lineTo(x, h * (major ? 0.56 : half ? 0.44 : 0.36));
    ctx.stroke();
    if (major && v > 0) {
      ctx.font = `700 ${Math.round(h * 0.26)}px ${FONT}`;
      ctx.fillText(String(v), x, h * 0.6);
    }
  }
  ctx.beginPath();
  ctx.lineWidth = 3;
  ctx.moveTo(xOf(0), h * 0.16);
  ctx.lineTo(xOf(V_MAX), h * 0.16);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = `700 ${Math.round(h * 0.24)}px ${FONT}`;
  ctx.fillText('mL', xOf(V_MAX) + w * 0.012, h * 0.6);
}

const SyringeRig: React.FC = () => {
  const volume = useBaro((s) => s.boyleVolumeMl);
  const { pRef } = useDisplayedGas(volume);
  const lRef = useRef((volume / V_MAX) * L_MAX);
  const rateRef = useRef(0);
  const plungerRef = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    lRef.current += ((volume / V_MAX) * L_MAX - lRef.current) * smooth(Math.min(dt, 0.05), 9);
    if (plungerRef.current) plungerRef.current.position.x = SX0 + lRef.current;
  });

  const volumeAt = useCallback((x: number) => ((x - SX0) / L_MAX) * V_MAX, []);
  const current = useCallback(() => SX0 + lRef.current, []);
  const drag = useVolumeDrag('x', volumeAt, current);

  const barrelGeo = useDisposable(
    () =>
      thickLathe(
        [
          [0, 0],
          [RB * 0.5, 0],
          [RB + SW - 0.03, 0.004],
          [RB + SW, 0.035],
          [RB + SW, BARREL_LEN + SW],
        ],
        SW,
        56,
      ),
    [],
  );
  const sealGeo = useDisposable(() => {
    const r = RB - 0.004;
    const prof: [number, number][] = [
      [0, -0.02],
      [r * 0.55, -0.02],
      [r - 0.03, 0.01],
      [r, 0.03],
      [r, 0.07],
      [r - 0.035, 0.09],
      [r - 0.035, 0.15],
      [r, 0.17],
      [r, 0.2],
      [r - 0.05, SEAL_T],
      [0, SEAL_T],
    ];
    const g = new THREE.LatheGeometry(
      prof.map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    );
    g.rotateZ(-Math.PI / 2);
    return g;
  }, []);
  const flangeGeo = useDisposable(() => {
    const s = new THREE.Shape();
    s.absellipse(0, 0, 0.95, 0.56, 0, Math.PI * 2, false, 0);
    const hole = new THREE.Path();
    hole.absarc(0, 0, RB + SW * 0.5, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 48 });
    g.rotateY(Math.PI / 2);
    return g;
  }, []);
  const scaleSpan = L_MAX + 0.5;
  const scaleX0 = SX0 - 0.1;
  const scaleGeo = useDisposable(() => bentPlane(0.55, scaleSpan, RB + SW + 0.003, 'x'), []);
  const scaleTex = useCanvasTexture(2048, 256, (ctx, w, h) => drawSyringeScale(ctx, w, h, scaleX0, scaleSpan), []);

  const plasticMat = (
    <meshPhysicalMaterial color="#f3f5f6" roughness={0.36} clearcoat={0.4} clearcoatRoughness={0.3} sheen={0.3} sheenColor="#ffffff" />
  );
  const p = boylePressureKPa(volume);
  const L = (volume / V_MAX) * L_MAX;
  const cradleH = SY - RB - SW - 0.02 - T;

  return (
    <group>
      {/* Cradles */}
      {[SX0 + 0.55, SX0 + 2.75].map((x) => (
        <group key={x}>
          <RoundedBox args={[0.36, cradleH, 0.95]} radius={0.04} smoothness={3} position={[x, T + cradleH / 2, 0]} castShadow receiveShadow>
            <PaintedMetal color="#39424c" roughness={0.45} />
          </RoundedBox>
          <mesh position={[x, SY, 0]} rotation={[0, Math.PI / 2, Math.PI]} castShadow>
            <torusGeometry args={[RB + SW + 0.03, 0.03, 10, 40, Math.PI]} />
            <RubberMaterial color="#25272b" />
          </mesh>
        </group>
      ))}

      {/* Barrel (clear polypropylene) with printed graduations */}
      <mesh geometry={barrelGeo} position={[SX0 - SW, SY, 0]} rotation={[0, 0, -Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.12} tint="#f2f6f8" edge={0.45} />
      </mesh>
      <mesh geometry={scaleGeo} position={[scaleX0 + scaleSpan / 2, SY, 0]} rotation={[-0.4, 0, 0]} renderOrder={GLASS_RENDER_ORDER + 1}>
        <meshStandardMaterial map={scaleTex} transparent depthWrite={false} roughness={0.5} />
      </mesh>
      <mesh geometry={flangeGeo} position={[SX0 + BARREL_LEN - 0.02, SY, 0]} castShadow renderOrder={GLASS_RENDER_ORDER}>
        <Glass opacity={0.22} tint="#eef3f6" edge={0.5} />
      </mesh>
      {/* Nozzle, Luer tip and red sealing cap */}
      <mesh position={[SX0 - SW - 0.16, SY, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.08, RB * 0.55, 0.32, 32]} />
        <Glass opacity={0.18} tint="#eef3f6" edge={0.5} />
      </mesh>
      <mesh position={[SX0 - SW - 0.45, SY, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.04, 0.055, 0.28, 20]} />
        <Glass opacity={0.22} tint="#eef3f6" edge={0.5} />
      </mesh>
      <mesh position={[SX0 - SW - 0.64, SY, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.085, 0.085, 0.2, 24]} />
        <RubberMaterial color="#b3261e" roughness={0.5} />
      </mesh>
      <Hose
        points={[
          [SX0 - SW - 0.72, SY, 0],
          [SX0 - 1.1, SY - 0.05, 0.1],
          [MINI_GAUGE[0] + 0.5, T + 0.35, 0.35],
          [MINI_GAUGE[0], T + 0.55, MINI_GAUGE[2]],
        ]}
        radius={0.045}
        color="#d8e2e7"
        opacity={0.8}
      />

      {/* Molecules (local +y along +x) */}
      <group position={[SX0, SY, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <GasMolecules count={110} radius={RB} heightRef={lRef} speed={1.4} molR={0.034} rateRef={rateRef} seed={23} />
      </group>

      {/* Plunger: rubber seal, cross-rib rod, thumb press */}
      <group ref={plungerRef} position={[SX0 + L, SY, 0]}>
        <mesh geometry={sealGeo} castShadow>
          <RubberMaterial color="#202226" roughness={0.5} />
        </mesh>
        <group {...drag}>
          <RoundedBox args={[SROD_LEN, 0.06, 0.62]} radius={0.02} smoothness={2} position={[SEAL_T + SROD_LEN / 2, 0, 0]} castShadow>
            {plasticMat}
          </RoundedBox>
          <RoundedBox args={[SROD_LEN, 0.62, 0.06]} radius={0.02} smoothness={2} position={[SEAL_T + SROD_LEN / 2, 0, 0]} castShadow>
            {plasticMat}
          </RoundedBox>
          <mesh position={[SEAL_T + SROD_LEN, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.5, 0.5, 0.07, 48]} />
            {plasticMat}
          </mesh>
        </group>
      </group>

      {/* Mini manometer on a stand */}
      <RoundedBox args={[0.6, 0.1, 0.6]} radius={0.03} smoothness={3} position={[MINI_GAUGE[0], T + 0.05, MINI_GAUGE[2]]} castShadow receiveShadow>
        <CastIronMaterial />
      </RoundedBox>
      <Rod a={[MINI_GAUGE[0], T + 0.1, MINI_GAUGE[2]]} b={[MINI_GAUGE[0], MINI_GAUGE[1] - 0.42 - 0.3, MINI_GAUGE[2]]} radius={0.035}>
        <BrassMaterial />
      </Rod>
      <DialGauge position={MINI_GAUGE} rotation={[0, 0.35, 0]} radius={0.42} spec={GAUGE_SPEC} valueRef={pRef} stem={0.14} />
      <RateLcd position={[SX0 + 1.65, T + 0.3, 1.25]} rotation={[-0.55, 0.15, 0]} rateRef={rateRef} caption="pada penghisap" />

      <LabLabel position={[SX0 + 1.4, SY + 1.5, 0]} text="Alat Suntik (ujung ditutup rapat)" fontSize={0.24} />
      <LabLabel position={[SX0 + L, SY + 0.85, 0.2]} text={`V = ${fmt(volume)} mL`} color="#1d4ed8" fontSize={0.24} />
      <LabLabel position={[MINI_GAUGE[0], MINI_GAUGE[1] + 0.8, MINI_GAUGE[2]]} text={`P = ${fmt(p, 1)} kPa`} color="#b91c1c" fontSize={0.24} />
      <LabLabel position={[SX0 + L + SEAL_T + SROD_LEN, SY + 0.75, 0]} text="Seret pendorong" color="#475569" fontSize={0.15} />
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * 3. Bicycle floor pump (cutaway) feeding a tyre through a check valve
 * ------------------------------------------------------------------------- */

const BX = -2.5;
const P_TYRE_KPA = 150;
const FOOT_TOP = T + 0.12;
const BASE_TOP = T + 0.48;
const PR_IN = 0.36;
const PR_OUT = 0.4;
const PY0 = BASE_TOP + 0.04;
const HP_MAX = 2.2;
const CUP_T = 0.18;
const BARREL_H = HP_MAX + CUP_T + 0.12;
const CAP_Y = PY0 + BARREL_H;
const HP_MIN = (V_MIN / V_MAX) * HP_MAX;
const PROD_LEN = BARREL_H + 0.28 - HP_MIN - CUP_T;
const CUT = 0.72; // half-angle of the cutaway window
const CUT_YAW = 0.2;
const VALVE_Y = T + 0.3;
const VALVE_X0 = BX + 0.47;
const WX = 2.45;
const WY = T + 1.6;
const VALVE_ANG = (200 * Math.PI) / 180;
const PUMP_GAUGE: V3 = [BX - 0.95, T + 0.78, 0.2];

function treadTextures() {
  const w = 256;
  const h = 64;
  const height = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = y / h - 0.5;
      const chevron = (x / w) * 8 + Math.abs(v) * 1.6;
      const k = chevron - Math.floor(chevron);
      const block = Math.abs(v) < 0.32 ? (k < 0.55 ? 1 : 0) : 0.6;
      height[y * w + x] = block;
    }
  }
  const normal = new THREE.CanvasTexture(heightToNormalCanvas(height, w, h, 1.6));
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(10, 1);
  normal.colorSpace = THREE.NoColorSpace;
  return normal;
}

const PumpRig: React.FC = () => {
  const volume = useBaro((s) => s.boyleVolumeMl);
  const { vRef, pRef } = useDisplayedGas(volume);
  const hRef = useRef((volume / V_MAX) * HP_MAX);
  const pistonRef = useRef<THREE.Group>(null);
  const ballRef = useRef<THREE.Mesh>(null);
  const springRef = useRef<THREE.Group>(null);
  const flowRef = useRef<THREE.InstancedMesh>(null);
  const tyreRef = useRef<THREE.Mesh>(null);
  const prevV = useRef(volume);
  const flow = useRef(0);
  const open = useRef(0);
  const inflate = useRef(0.3);
  const flowT = useRef(0);

  const volumeAt = useCallback((y: number) => ((y - PY0) / HP_MAX) * V_MAX, []);
  const current = useCallback(() => PY0 + hRef.current, []);
  const drag = useVolumeDrag('y', volumeAt, current);

  const hosePts = useMemo<V3[]>(() => {
    const vx = WX + Math.cos(VALVE_ANG) * 0.74;
    const vy = WY + Math.sin(VALVE_ANG) * 0.74;
    return [
      [VALVE_X0 + 0.72, VALVE_Y, 0],
      [VALVE_X0 + 1.05, VALVE_Y + 0.02, 0.25],
      [vx - 0.35, vy - 0.25, 0.42],
      [vx - 0.05, vy, 0.22],
      [vx + 0.02, vy + 0.01, 0.04],
    ];
  }, []);
  const hoseCurve = useMemo(() => new THREE.CatmullRomCurve3(hosePts.map((p) => new THREE.Vector3(...p))), [hosePts]);

  const barrelOuter = useDisposable(() => new THREE.CylinderGeometry(PR_OUT, PR_OUT, BARREL_H, 56, 1, true, CUT, Math.PI * 2 - 2 * CUT), []);
  const barrelInner = useDisposable(() => new THREE.CylinderGeometry(PR_IN, PR_IN, BARREL_H, 56, 1, true, CUT, Math.PI * 2 - 2 * CUT), []);
  const cupGeo = useDisposable(() => {
    const r = PR_IN - 0.004;
    const prof: [number, number][] = [
      [0, 0.07],
      [r * 0.72, 0.07],
      [r - 0.01, 0.0],
      [r, 0.0],
      [r, 0.05],
      [r - 0.05, 0.12],
      [r - 0.055, CUP_T],
      [0, CUP_T],
    ];
    return new THREE.LatheGeometry(
      prof.map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    );
  }, []);
  const springGeo = useDisposable(() => {
    const pts: THREE.Vector3[] = [];
    const turns = 6;
    for (let i = 0; i <= 120; i++) {
      const t = i / 120;
      const a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(t, Math.cos(a) * 0.06, Math.sin(a) * 0.06));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.008, 6, false);
  }, []);
  const tyreGeo = useDisposable(() => new THREE.TorusGeometry(1.28, 0.17, 24, 120), []);
  const treadNormal = useDisposable(() => treadTextures(), []);
  const rimGeo = useDisposable(() => {
    const prof: [number, number][] = [
      [1.04, -0.08],
      [1.1, -0.1],
      [1.15, -0.11],
      [1.16, -0.08],
      [1.12, -0.04],
      [1.12, 0.04],
      [1.16, 0.08],
      [1.15, 0.11],
      [1.1, 0.1],
      [1.04, 0.08],
      [1.04, -0.08],
    ];
    const g = new THREE.LatheGeometry(
      prof.map(([x, y]) => new THREE.Vector2(x, y)),
      120,
    );
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  const flowGeo = useDisposable(() => new THREE.SphereGeometry(0.028, 10, 8), []);
  const flowMat = useDisposable(
    () => new THREE.MeshStandardMaterial({ color: '#4a82d6', emissive: '#4a82d6', emissiveIntensity: 0.4, roughness: 0.3 }),
    [],
  );
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    hRef.current += ((volume / V_MAX) * HP_MAX - hRef.current) * smooth(dt, 9);
    if (pistonRef.current) pistonRef.current.position.y = PY0 + hRef.current;
    const dv = vRef.current - prevV.current;
    prevV.current = vRef.current;
    const isOpen = pRef.current > P_TYRE_KPA;
    open.current += ((isOpen ? 1 : 0) - open.current) * smooth(dt, 14);
    const compressing = isOpen && dv < -0.02 ? 1 : 0;
    flow.current += (compressing - flow.current) * smooth(dt, compressing ? 10 : 3);
    if (ballRef.current) ballRef.current.position.x = VALVE_X0 + 0.2 + open.current * 0.13;
    if (springRef.current) springRef.current.scale.x = 0.3 - open.current * 0.13;
    inflate.current = Math.min(1, inflate.current + flow.current * dt * 0.05);
    if (tyreRef.current) {
      const s = 0.94 + inflate.current * 0.06;
      tyreRef.current.scale.set(1, 1, s * 0.9);
    }
    flowT.current += dt * 0.9 * flow.current;
    const im = flowRef.current;
    if (im) {
      const n = 18;
      for (let i = 0; i < n; i++) {
        const t = (flowT.current + i / n) % 1;
        hoseCurve.getPointAt(t, tmp);
        const sc = flow.current > 0.05 ? flow.current : 0;
        m4.makeScale(sc, sc, sc).setPosition(tmp.x, tmp.y, tmp.z);
        im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
    }
  });

  const p = boylePressureKPa(volume);
  const valveOpen = p > P_TYRE_KPA;
  const h = (volume / V_MAX) * HP_MAX;
  const handleY = PY0 + h + CUP_T + PROD_LEN;
  const cutColor = '#d9472b';
  const stemPos: V3 = [WX + Math.cos(VALVE_ANG) * 0.98, WY + Math.sin(VALVE_ANG) * 0.98, 0];

  return (
    <group>
      {/* Foot plate with treads */}
      <RoundedBox args={[2.3, 0.12, 0.9]} radius={0.04} smoothness={3} position={[BX - 0.3, T + 0.06, 0]} castShadow receiveShadow>
        <CastIronMaterial color="#1f262d" />
      </RoundedBox>
      {[-1, 1].map((s) => (
        <RoundedBox key={s} args={[0.5, 0.03, 0.82]} radius={0.012} smoothness={2} position={[BX + s * 0.72 - (s < 0 ? 0.2 : 0), FOOT_TOP + 0.012, 0]} receiveShadow>
          <RubberMaterial color="#131416" roughness={0.85} />
        </RoundedBox>
      ))}
      {/* Base housing */}
      <RoundedBox args={[0.94, BASE_TOP - FOOT_TOP, 0.94]} radius={0.08} smoothness={4} position={[BX, (BASE_TOP + FOOT_TOP) / 2, 0]} castShadow receiveShadow>
        <PaintedMetal color="#1d58a6" roughness={0.3} />
      </RoundedBox>
      <mesh position={[BX, PY0 - 0.02, 0]}>
        <cylinderGeometry args={[PR_IN, PR_IN, 0.04, 40]} />
        <BrushedSteel roughness={0.3} />
      </mesh>

      {/* Cutaway barrel: painted outside, brushed inside, red-painted cut faces */}
      <group position={[BX, PY0 + BARREL_H / 2, 0]} rotation={[0, CUT_YAW, 0]}>
        <mesh geometry={barrelOuter} castShadow receiveShadow>
          <PaintedMetal color="#1d58a6" roughness={0.28} />
        </mesh>
        <mesh geometry={barrelInner} receiveShadow>
          <BrushedSteel roughness={0.32} side={THREE.BackSide} />
        </mesh>
        {[-CUT, CUT].map((a) => (
          <mesh key={a} position={[Math.sin(a) * (PR_IN + PR_OUT) * 0.5, 0, Math.cos(a) * (PR_IN + PR_OUT) * 0.5]} rotation={[0, a, 0]}>
            <boxGeometry args={[0.002, BARREL_H, PR_OUT - PR_IN]} />
            <meshStandardMaterial color={cutColor} roughness={0.55} />
          </mesh>
        ))}
      </group>
      <mesh position={[BX, CAP_Y + 0.06, 0]} castShadow>
        <cylinderGeometry args={[PR_OUT + 0.03, PR_OUT + 0.04, 0.12, 48]} />
        <PaintedMetal color="#16191d" roughness={0.4} />
      </mesh>
      <mesh position={[BX, CAP_Y + 0.15, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.11, 0.08, 24]} />
        <ChromeMaterial />
      </mesh>

      {/* Molecules */}
      <group position={[BX, PY0, 0]}>
        <GasMolecules count={110} radius={PR_IN} heightRef={hRef} speed={1.4} molR={0.034} seed={37} />
      </group>

      {/* Piston: leather cup seal, retainer, rod, T-handle */}
      <group ref={pistonRef} position={[BX, PY0 + h, 0]}>
        <mesh geometry={cupGeo} castShadow receiveShadow>
          <meshPhysicalMaterial color="#6e4125" roughness={0.72} sheen={0.4} sheenColor="#a7714a" side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, CUP_T + 0.02, 0]} castShadow>
          <cylinderGeometry args={[PR_IN - 0.08, PR_IN - 0.08, 0.04, 36]} />
          <ChromeMaterial roughness={0.2} />
        </mesh>
        <group {...drag}>
          <mesh position={[0, CUP_T + PROD_LEN / 2, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, PROD_LEN, 18]} />
            <ChromeMaterial />
          </mesh>
          <group position={[0, CUP_T + PROD_LEN, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.1, 0.1, 0.16, 20]} />
              <PaintedMetal color="#16191d" />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.05, 0.05, 1.4, 18]} />
              <ChromeMaterial />
            </mesh>
            {[-1, 1].map((s) => (
              <group key={s}>
                <mesh position={[s * 0.45, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.085, 0.085, 0.5, 24]} />
                  <RubberMaterial color="#17181a" roughness={0.78} />
                </mesh>
                <mesh position={[s * 0.7, 0, 0]} castShadow>
                  <sphereGeometry args={[0.085, 18, 12]} />
                  <RubberMaterial color="#17181a" roughness={0.78} />
                </mesh>
              </group>
            ))}
            <mesh visible={false}>
              <boxGeometry args={[1.6, 0.3, 0.35]} />
              <meshBasicMaterial />
            </mesh>
          </group>
        </group>
      </group>

      {/* Check valve: clear housing, brass seat, steel ball and spring */}
      <mesh position={[VALVE_X0 + 0.3, VALVE_Y, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={GLASS_RENDER_ORDER}>
        <cylinderGeometry args={[0.12, 0.12, 0.6, 32, 1, true]} />
        <Glass opacity={0.14} edge={0.6} />
      </mesh>
      {[VALVE_X0, VALVE_X0 + 0.6].map((x) => (
        <mesh key={x} position={[x, VALVE_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.13, 0.13, 0.05, 6]} />
          <BrassMaterial />
        </mesh>
      ))}
      <mesh position={[VALVE_X0 + 0.11, VALVE_Y, 0]} rotation={[0, Math.PI / 2, 0]}>
        <torusGeometry args={[0.07, 0.022, 10, 32]} />
        <BrassMaterial />
      </mesh>
      <mesh ref={ballRef} position={[VALVE_X0 + 0.2, VALVE_Y, 0]} castShadow>
        <sphereGeometry args={[0.08, 24, 16]} />
        <ChromeMaterial roughness={0.06} />
      </mesh>
      <group ref={springRef} position={[VALVE_X0 + 0.58, VALVE_Y, 0]} rotation={[0, Math.PI, 0]} scale={[0.3, 1, 1]}>
        <mesh geometry={springGeo}>
          <SteelMaterial roughness={0.3} />
        </mesh>
      </group>
      <mesh position={[VALVE_X0 + 0.68, VALVE_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.045, 0.055, 0.16, 16]} />
        <BrassMaterial />
      </mesh>
      <Hose points={hosePts} radius={0.05} color="#1b1c1f" />
      <instancedMesh ref={flowRef} args={[flowGeo, flowMat, 18]} frustumCulled={false} />

      {/* Gauge on the base */}
      <Rod a={[BX - 0.47, T + 0.3, 0]} b={[PUMP_GAUGE[0], T + 0.3, PUMP_GAUGE[2]]} radius={0.03}>
        <BrassMaterial />
      </Rod>
      <Rod a={[PUMP_GAUGE[0], T + 0.12, PUMP_GAUGE[2]]} b={[PUMP_GAUGE[0], PUMP_GAUGE[1] - 0.36 - 0.2, PUMP_GAUGE[2]]} radius={0.035}>
        <BrassMaterial />
      </Rod>
      <DialGauge position={PUMP_GAUGE} rotation={[-0.15, 0.4, 0]} radius={0.36} spec={GAUGE_SPEC} valueRef={pRef} stem={0.08} />

      {/* Bicycle wheel on a stand */}
      <group position={[WX, WY, 0]}>
        <mesh ref={tyreRef} geometry={tyreGeo} castShadow receiveShadow>
          <meshPhysicalMaterial color="#1e1f21" roughness={0.82} normalMap={treadNormal} normalScale={new THREE.Vector2(0.9, 0.9)} clearcoat={0.08} />
        </mesh>
        <mesh geometry={rimGeo} castShadow receiveShadow>
          <BrushedSteel color="#c9ced4" roughness={0.3} side={THREE.DoubleSide} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.5, 20]} />
          <BrushedSteel />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, 0, s * 0.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.15, 0.025, 28]} />
            <BrushedSteel />
          </mesh>
        ))}
        {Array.from({ length: 24 }).map((_, i) => {
          const a = (i / 24) * Math.PI * 2;
          const side = i % 2 === 0 ? 1 : -1;
          const a0 = a + side * 0.25;
          return (
            <Rod key={i} a={[Math.cos(a0) * 0.14, Math.sin(a0) * 0.14, side * 0.1]} b={[Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0]} radius={0.008} castShadow={false} radialSegments={6}>
              <ChromeMaterial roughness={0.2} />
            </Rod>
          );
        })}
      </group>
      {/* Schrader valve stem + hose chuck */}
      <Rod a={stemPos} b={[WX + Math.cos(VALVE_ANG) * 0.8, WY + Math.sin(VALVE_ANG) * 0.8, 0]} radius={0.03}>
        <BrassMaterial />
      </Rod>
      <mesh position={[WX + Math.cos(VALVE_ANG) * 0.76, WY + Math.sin(VALVE_ANG) * 0.76, 0.02]} rotation={[0, 0, VALVE_ANG + Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.14, 18]} />
        <RubberMaterial color="#26282c" />
      </mesh>
      {/* Wheel stand (A-frame legs each side) */}
      {[-1, 1].map((sz) => (
        <group key={sz}>
          {[-1, 1].map((sx) => (
            <Rod key={sx} a={[WX + sx * 0.75, T + 0.05, sz * 0.42]} b={[WX, WY, sz * 0.27]} radius={0.035}>
              <PaintedMetal color="#2b3036" roughness={0.45} />
            </Rod>
          ))}
          <mesh position={[WX, WY, sz * 0.27]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.08, 6]} />
            <ChromeMaterial />
          </mesh>
        </group>
      ))}
      <RoundedBox args={[1.8, 0.06, 1.1]} radius={0.025} smoothness={2} position={[WX, T + 0.03, 0]} castShadow receiveShadow>
        <PaintedMetal color="#2b3036" roughness={0.45} />
      </RoundedBox>

      <LabLabel position={[BX - 0.2, T + 0.2, 1.45]} text="Pompa Sepeda (dibelah)" fontSize={0.22} />
      <LabLabel position={[BX - 1.25, T + 2.25, 0.3]} text={`V = ${fmt(volume)} mL`} color="#1d4ed8" fontSize={0.22} />
      <LabLabel position={[BX - 1.25, T + 1.55, 0.3]} text={`P = ${fmt(p, 1)} kPa`} color="#b91c1c" fontSize={0.22} />
      <LabLabel
        position={[VALVE_X0 + 0.95, VALVE_Y + 0.55, 0.55]}
        text={valveOpen ? 'Katup searah: TERBUKA' : 'Katup searah: tertutup'}
        color={valveOpen ? '#15803d' : '#475569'}
        fontSize={0.16}
      />
      <LabLabel position={[WX - 0.3, WY + 1.8, 0]} text={`Ban: P = ${fmt(P_TYRE_KPA)} kPa`} fontSize={0.2} />
      <LabLabel
        position={[WX - 0.3, WY + 1.52, 0]}
        text={valveOpen ? 'P pompa > P ban: udara masuk ban' : 'P pompa < P ban: tekan lagi'}
        color={valveOpen ? '#15803d' : '#64748b'}
        fontSize={0.15}
      />
      <LabLabel position={[BX + 0.95, handleY + 0.1, 0]} text="Seret gagang" color="#475569" fontSize={0.15} />
    </group>
  );
};

/* ---------------------------------------------------------------------------
 * Sub-lab switch
 * ------------------------------------------------------------------------- */

export const BoyleLab: React.FC = () => {
  const app = useBaro((s) => s.boyleApp);
  return (
    <group>
      {app === 'piston' && <PistonCylinder />}
      {app === 'suntik' && <SyringeRig />}
      {app === 'pompa' && <PumpRig />}
    </group>
  );
};
