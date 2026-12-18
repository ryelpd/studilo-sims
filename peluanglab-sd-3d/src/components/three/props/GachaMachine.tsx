import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { cached, hash01, mulberry32, smoothstep } from '../pbr/canvas';
import { DECAL_RENDER_ORDER, GLASS_RENDER_ORDER, getEnamelMaterial, getGlassMaterial, useMetals } from '../pbr/materials';
import { getGachaPanelTexture, getMachineDecalTexture, getSheenTexture, type LegendItem } from '../pbr/printed';
import { flatExtrude, lathe, roundedRectShape } from './geometry';
import { HIT_MATERIAL, Halo, useHotspot } from './Hotspot';

/**
 * Japanese-style capsule-toy ("gachapon") cabinet: white moulded body, a clear
 * acrylic window over a physically settled pile of two-tone capsules, a printed
 * header sign, a big turn-knob ringed by arrows and a dark outlet above a small
 * prize shelf. Modelled in "machine units" (height ≈ 4.8); the scene scales it.
 * Front faces +z, the table top is y = 0.
 */

const TAU = Math.PI * 2;
export const CAP_R = 0.28;

/* ----------------------------------------------------------------- layout */

const W = 2.8; // cabinet width
const D = 2.1; // cabinet depth
const FRONT = D / 2; // z of the front face
const SKIRT_H = 0.18;
const LOWER_TOP = 2.1; // top of the control section
const BAND_H = 0.07;
const FLOOR_Y = LOWER_TOP + BAND_H; // top of the accent band: the window shell starts here
const FLOOR_TOP = FLOOR_Y + 0.012; // white floor plate the capsules rest on
const WINDOW_TOP = 4.2;
const CAP_H = 0.56;
export const MACHINE_HEIGHT = WINDOW_TOP + CAP_H;
const POST_W = 0.26;
const BACK_WALL = 0.3;
const INNER_X = W / 2 - POST_W; // half width of the window opening
const BACK_Z = -D / 2 + BACK_WALL; // inner face of the back wall
const PANE_Z = FRONT - 0.07; // the acrylic pane spans PANE_Z … PANE_Z + 0.04

const KNOB = { x: 0.55, y: 1.0 };
const OUTLET = { x: -0.7, y: 1.0, r: 0.4 };
const LIP_TOP = 0.62; // prize shelf under the outlet
const PANEL = { w: 2.6, h: 1.74, y: 1.17 }; // printed plane on the lower front

/* --------------------------------------------------------------- geometry */

/** U-shaped wall of the window section: two side posts and the back wall, open at the front. */
function windowShellShape() {
  const hw = W / 2;
  const hd = D / 2;
  const R = 0.26;
  const r = 0.07;
  const back = hd - BACK_WALL; // shape y of the inner back face (shape y = world −z)
  const s = new THREE.Shape();
  s.moveTo(-hw, -hd);
  s.lineTo(-INNER_X, -hd);
  s.lineTo(-INNER_X, back - r);
  s.absarc(-INNER_X + r, back - r, r, Math.PI, Math.PI / 2, true);
  s.lineTo(INNER_X - r, back);
  s.absarc(INNER_X - r, back - r, r, Math.PI / 2, 0, true);
  s.lineTo(INNER_X, -hd);
  s.lineTo(hw, -hd);
  s.lineTo(hw, hd - R);
  s.absarc(hw - R, hd - R, R, 0, Math.PI / 2, false);
  s.lineTo(-hw + R, hd);
  s.absarc(-hw + R, hd - R, R, Math.PI / 2, Math.PI, false);
  s.lineTo(-hw, -hd);
  return s;
}

const lift = (g: THREE.BufferGeometry, y: number) => g.translate(0, y, 0);

function machineGeos() {
  return cached('gacha2:geos', () => ({
    skirt: flatExtrude(roundedRectShape(W + 0.1, D + 0.1, 0.24), SKIRT_H, 0.035),
    lower: lift(flatExtrude(roundedRectShape(W, D, 0.26), LOWER_TOP - SKIRT_H, 0.05), SKIRT_H),
    band: lift(flatExtrude(roundedRectShape(W + 0.05, D + 0.05, 0.27), BAND_H, 0.02), LOWER_TOP),
    shell: lift(flatExtrude(windowShellShape(), WINDOW_TOP - FLOOR_Y, 0.04), FLOOR_Y),
    cap: lift(flatExtrude(roundedRectShape(W + 0.1, D + 0.1, 0.3), CAP_H, 0.07), WINDOW_TOP),
    pane: new THREE.ExtrudeGeometry(roundedRectShape(INNER_X * 2 + 0.04, WINDOW_TOP - FLOOR_Y + 0.02, 0.08), {
      depth: 0.04,
      bevelEnabled: false,
    }),
    floor: flatExtrude(roundedRectShape(INNER_X * 2 + 0.04, PANE_Z + 0.04 - BACK_Z, 0.06), 0.012).translate(0, FLOOR_Y, (PANE_Z + 0.04 + BACK_Z) / 2),
    sheen: new THREE.PlaneGeometry(INNER_X * 2, WINDOW_TOP - FLOOR_Y),
    sign: new THREE.PlaneGeometry(2.5, 0.4),
    panel: new THREE.PlaneGeometry(PANEL.w, PANEL.h),

    knobHit: new THREE.CircleGeometry(0.82, 40),
    knobPlate: new THREE.CylinderGeometry(0.66, 0.68, 0.07, 64).rotateX(Math.PI / 2),
    knobRing: new THREE.TorusGeometry(0.5, 0.032, 12, 64),
    slot: new THREE.BoxGeometry(0.34, 0.05, 0.03),
    knob: lathe(
      [
        [0.001, 0],
        [0.43, 0],
        [0.47, 0.035],
        [0.47, 0.12],
        [0.43, 0.19],
        [0.3, 0.225],
        [0.001, 0.23],
      ],
      64,
    ).rotateX(Math.PI / 2),
    knobBar: new THREE.CapsuleGeometry(0.075, 0.66, 8, 20).rotateZ(Math.PI / 2),
    knobCap: new THREE.SphereGeometry(0.12, 28, 16, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2),

    outletDark: new THREE.CircleGeometry(OUTLET.r, 56),
    outletRing: new THREE.TorusGeometry(OUTLET.r + 0.02, 0.045, 14, 64),
    lip: flatExtrude(roundedRectShape(1.05, 0.9, 0.22), LIP_TOP - SKIRT_H, 0.045).translate(0, SKIRT_H, 0),
    lipPad: flatExtrude(roundedRectShape(0.78, 0.62, 0.16), 0.012, 0.004),
  }));
}

/* ----------------------------------------------------------- capsule pile */

interface PileSlot {
  x: number;
  y: number;
  z: number;
  q: THREE.Quaternion;
}

const PILE_MAX = 24;

/**
 * Settles capsules on the floor of the window with a few hundred steps of
 * position-based dynamics (gravity, sphere–sphere contact, side/back walls and
 * the acrylic pane). Slots come back sorted bottom-up, so showing only the
 * first n keeps a supported pile whatever the count.
 */
function getPile(): PileSlot[] {
  return cached('gacha2:pile', () => {
    const rand = mulberry32(7331);
    const floor = FLOOR_TOP + CAP_R + 0.003;
    const xMax = INNER_X - CAP_R - 0.015;
    const zMin = BACK_Z + CAP_R + 0.01;
    const zMax = PANE_Z - CAP_R - 0.015;
    const pts = Array.from(
      { length: PILE_MAX },
      (_, i) => new THREE.Vector3((rand() * 2 - 1) * xMax, floor + 0.3 + i * 0.34, zMin + rand() * (zMax - zMin)),
    );
    const minD = CAP_R * 2;
    const d = new THREE.Vector3();
    for (let it = 0; it < 640; it++) {
      const g = it < 520 ? 0.03 : 0;
      for (const p of pts) p.y -= g;
      for (let k = 0; k < 5; k++) {
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            d.subVectors(pts[j], pts[i]);
            const dist = d.length();
            if (dist < minD && dist > 1e-5) {
              d.multiplyScalar((minD - dist) / dist / 2);
              pts[i].sub(d);
              pts[j].add(d);
            }
          }
        }
        for (const p of pts) {
          if (p.y < floor) p.y = floor;
          p.x = THREE.MathUtils.clamp(p.x, -xMax, xMax);
          p.z = THREE.MathUtils.clamp(p.z, zMin, zMax);
        }
      }
    }
    pts.sort((a, b) => a.y - b.y);
    const e = new THREE.Euler();
    return pts.map((p, i) => ({
      x: p.x,
      y: p.y,
      z: p.z,
      q: new THREE.Quaternion().setFromEuler(e.set(hash01(i, 1) * TAU, hash01(i, 2) * TAU, hash01(i, 3) * TAU)),
    }));
  });
}

function capsuleGeos() {
  return cached('gacha:capsule-geos', () => ({
    top: new THREE.SphereGeometry(CAP_R, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2),
    bottom: new THREE.SphereGeometry(CAP_R, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
    band: new THREE.TorusGeometry(CAP_R * 0.992, CAP_R * 0.05, 10, 56).rotateX(Math.PI / 2),
  }));
}

/** White enamel; the shell colour comes from the per-instance (or mesh) colour. */
const shellMaterial = (color: THREE.ColorRepresentation = '#ffffff') =>
  getEnamelMaterial(color, { roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04, peel: [4, 4], peelStrength: 0.05, envMapIntensity: 1.2 });
/** The lower half is the same colour washed out towards ivory, so every capsule still reads as its colour. */
const IVORY = new THREE.Color('#f2efe7');
const TINT = 0.5;
const tinted = (color: THREE.ColorRepresentation) => new THREE.Color(color).lerp(IVORY, TINT);

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const _t = new THREE.Color();

/** The capsules inside the window: three instanced meshes (shell, pale half, seam). */
const Capsules: React.FC<{ colors: string[]; shake: React.MutableRefObject<number> }> = ({ colors, shake }) => {
  const slots = useMemo(getPile, []);
  const geos = capsuleGeos();
  const n = Math.min(colors.length, slots.length);
  const topRef = useRef<THREE.InstancedMesh>(null);
  const botRef = useRef<THREE.InstancedMesh>(null);
  const bandRef = useRef<THREE.InstancedMesh>(null);
  const dirty = useRef(true);

  // stable pseudo-random mix of the colours over the pile positions
  const order = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => i)
        .sort((a, b) => hash01(a, 17) - hash01(b, 17)),
    [n],
  );

  useLayoutEffect(() => {
    const top = topRef.current;
    const bot = botRef.current;
    const band = bandRef.current;
    if (!top || !bot || !band) return;
    for (let k = 0; k < n; k++) {
      _c.set(colors[k]);
      top.setColorAt(order[k], _c);
      bot.setColorAt(order[k], _t.copy(_c).lerp(IVORY, TINT));
      band.setColorAt(order[k], _c.multiplyScalar(0.55));
    }
    for (const mesh of [top, bot, band]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    dirty.current = true;
  }, [colors, n, order]);

  useFrame(({ clock }) => {
    const top = topRef.current;
    const bot = botRef.current;
    const band = bandRef.current;
    if (!top || !bot || !band) return;
    const e = shake.current;
    if (!dirty.current && e <= 0.002) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const s = slots[i];
      const ph = i * 0.85;
      const bounce = e > 0 ? Math.abs(Math.sin(t * 10 + ph)) * e * 0.3 : 0;
      _p.set(s.x + Math.sin(t * 10 + ph) * e * 0.05, s.y + bounce, s.z + Math.cos(t * 10 + ph) * e * 0.03);
      _e.set(Math.sin(t * 7 + ph) * e * 0.9, 0, Math.cos(t * 8 + ph) * e * 0.9);
      _q.copy(s.q).multiply(_q2.setFromEuler(_e));
      _m.compose(_p, _q, _s);
      top.setMatrixAt(i, _m);
      bot.setMatrixAt(i, _m);
      band.setMatrixAt(i, _m);
    }
    for (const mesh of [top, bot, band]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
    dirty.current = e > 0.002;
  });

  return (
    <>
      <instancedMesh ref={topRef} args={[geos.top, shellMaterial(), PILE_MAX]} frustumCulled={false} castShadow receiveShadow />
      <instancedMesh ref={botRef} args={[geos.bottom, shellMaterial(), PILE_MAX]} frustumCulled={false} castShadow receiveShadow />
      <instancedMesh ref={bandRef} args={[geos.band, shellMaterial(), PILE_MAX]} frustumCulled={false} castShadow receiveShadow />
    </>
  );
};

/* -------------------------------------------------------- prize capsule */

const PRIZE_Z0 = 0.68; // fully inside the cabinet, hidden by the front panel
const PRIZE_Z1 = FRONT + 0.37; // resting on the shelf
const PRIZE_REST = LIP_TOP + 0.009 + CAP_R;

/** The capsule that rolled out of the outlet: emerges, drops onto the shelf, settles. */
const PrizeCapsule: React.FC<{ color: string; trigger: number; pull: React.MutableRefObject<number> }> = ({ color, trigger, pull }) => {
  const geos = capsuleGeos();
  const group = useRef<THREE.Group>(null);
  const yaw = useMemo(() => hash01(trigger, 5) * TAU, [trigger]);

  useFrame(() => {
    const g = group.current;
    if (!g) return;
    const u = THREE.MathUtils.clamp((pull.current - 0.42) / 0.95, 0, 1);
    const slide = 1 - (1 - u) * (1 - u);
    const z = PRIZE_Z0 + (PRIZE_Z1 - PRIZE_Z0) * slide;
    const bounce = u > 0.62 ? Math.abs(Math.sin((u - 0.62) * Math.PI * 3.1)) * 0.07 * (1 - u) : 0;
    const y = PRIZE_REST + (OUTLET.y - PRIZE_REST) * (1 - smoothstep(0.3, 0.66, u)) + bounce;
    g.position.set(OUTLET.x, y, z);
    g.rotation.set((z - PRIZE_Z0) / CAP_R, yaw, 0.5);
  });

  return (
    <group ref={group}>
      <mesh geometry={geos.top} material={shellMaterial(color)} castShadow receiveShadow />
      <mesh geometry={geos.bottom} material={shellMaterial(tinted(color))} castShadow receiveShadow />
      <mesh geometry={geos.band} material={shellMaterial(new THREE.Color(color).multiplyScalar(0.55))} castShadow />
    </group>
  );
};

/* --------------------------------------------------------------- machine */

export interface GachaMachineProps {
  /** colour of every capsule inside the window (one entry per capsule) */
  capsules: string[];
  /** theme legend printed on the header sign */
  legend: LegendItem[];
  /** colour of the capsule that came out of the outlet (null = none yet) */
  dispensed: string | null;
  /** increments on every pull: shakes the pile, turns the knob, rolls a capsule out */
  trigger: number;
  position?: [number, number, number];
  scale?: number;
  yaw?: number;
  /** accent colour of the trim, knob bar and printed arrows */
  housing?: string;
  title?: string;
  /** clicking the knob pulls a capsule (no handler = knob is not clickable) */
  onPull?: () => void;
  /** pulse a ring round the knob until the pupil has tried it */
  hint?: boolean;
}

export const GachaMachine: React.FC<GachaMachineProps> = ({
  capsules,
  legend,
  dispensed,
  trigger,
  position = [0, 0, 0],
  scale = 0.95,
  yaw = 0,
  housing = '#b3201f',
  title = 'GACHA PELUANG',
  onPull,
  hint = false,
}) => {
  const metals = useMetals();
  const { hovered, handlers } = useHotspot(onPull);
  const geos = machineGeos();
  const body = getEnamelMaterial('#f2efe7', { roughness: 0.32, peel: [10, 6], peelStrength: 0.07 });
  const accent = getEnamelMaterial(housing, { roughness: 0.34, peel: [14, 5], peelStrength: 0.1 });
  const plate = getEnamelMaterial('#d9d5cc', { roughness: 0.38, peel: [6, 6], peelStrength: 0.06 });
  const dark = getEnamelMaterial('#2a2c31', { roughness: 0.42, peel: [8, 4], peelStrength: 0.1 });
  const glass = getGlassMaterial({ opacity: 0.07, edge: 0.5 });

  const signTex = getMachineDecalTexture(legend, title, housing);
  const panelTex = getGachaPanelTexture({
    accent: housing,
    w: PANEL.w,
    h: PANEL.h,
    knob: [KNOB.x, KNOB.y - PANEL.y],
    outlet: [OUTLET.x, OUTLET.y - PANEL.y],
  });
  const sheenTex = getSheenTexture();
  const sheenMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: sheenTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    [sheenTex],
  );
  const signMat = useMemo(
    () => new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4, metalness: 0, envMapIntensity: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }),
    [signTex],
  );
  const panelMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: panelTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.4,
        metalness: 0,
        envMapIntensity: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [panelTex],
  );

  const shake = useRef(0);
  const pull = useRef(99); // seconds since the last pull
  const seen = useRef(trigger);
  const knob = useRef<THREE.Group>(null);
  const knobRoot = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (knobRoot.current) {
      const s = knobRoot.current.scale.x + ((hovered ? 1.06 : 1) - knobRoot.current.scale.x) * Math.min(1, delta * 14);
      knobRoot.current.scale.setScalar(s);
    }
    if (seen.current !== trigger) {
      seen.current = trigger;
      pull.current = 0;
    }
    pull.current = Math.min(99, pull.current + delta);
    const p = pull.current;
    shake.current = Math.max(0, 1 - p * 1.1);
    if (knob.current) knob.current.rotation.z = p < 0.9 ? -smoothstep(0, 1, p / 0.9) * TAU : 0;
  });

  return (
    <group position={position} rotation-y={yaw} scale={scale}>
      {/* moulded body */}
      <mesh geometry={geos.skirt} material={dark} castShadow receiveShadow />
      <mesh geometry={geos.lower} material={body} castShadow receiveShadow />
      <mesh geometry={geos.band} material={accent} castShadow receiveShadow />
      <mesh geometry={geos.shell} material={body} castShadow receiveShadow />
      <mesh geometry={geos.cap} material={body} castShadow receiveShadow />
      <mesh geometry={geos.floor} material={body} receiveShadow />

      {/* printed header sign and lower front */}
      <mesh geometry={geos.sign} material={signMat} position={[0, WINDOW_TOP + CAP_H / 2, (D + 0.1) / 2 + 0.004]} renderOrder={DECAL_RENDER_ORDER} receiveShadow />
      <mesh geometry={geos.panel} material={panelMat} position={[0, PANEL.y, FRONT + 0.003]} renderOrder={DECAL_RENDER_ORDER} />

      {/* turn knob: the whole dial is the click target */}
      <mesh geometry={geos.knobHit} material={HIT_MATERIAL} position={[KNOB.x, KNOB.y, FRONT + 0.5]} {...handlers} />
      <Halo radius={0.88} hovered={hovered} hint={hint} position={[KNOB.x, KNOB.y, FRONT + 0.012]} />
      <group ref={knobRoot} position={[KNOB.x, KNOB.y, FRONT]}>
        <mesh geometry={geos.knobPlate} material={plate} position={[0, 0, 0.035]} castShadow receiveShadow />
        <mesh geometry={geos.knobRing} material={accent} position={[0, 0, 0.072]} castShadow />
        <mesh geometry={geos.slot} material={metals.black} position={[0, 0.575, 0.07]} />
        <group ref={knob} position={[0, 0, 0.07]}>
          <mesh geometry={geos.knob} material={body} castShadow receiveShadow />
          <mesh geometry={geos.knobBar} material={accent} position={[0, 0, 0.23]} castShadow receiveShadow />
          <mesh geometry={geos.knobCap} material={metals.chrome} position={[0, 0, 0.27]} castShadow />
        </group>
      </group>

      {/* outlet and prize shelf */}
      <group position={[OUTLET.x, OUTLET.y, FRONT]}>
        <mesh geometry={geos.outletDark} material={metals.black} position={[0, 0, 0.004]} />
        <mesh geometry={geos.outletRing} material={body} position={[0, 0, 0.022]} castShadow receiveShadow />
      </group>
      <mesh geometry={geos.lip} material={body} position={[OUTLET.x, 0, 1.38]} castShadow receiveShadow />
      <mesh geometry={geos.lipPad} material={metals.rubber} position={[OUTLET.x, LIP_TOP - 0.003, 1.4]} receiveShadow />

      {/* capsules behind the acrylic window */}
      <Capsules colors={capsules} shake={shake} />
      <mesh geometry={geos.pane} material={glass} position={[0, (FLOOR_Y + WINDOW_TOP) / 2, PANE_Z]} renderOrder={GLASS_RENDER_ORDER} />
      <mesh geometry={geos.sheen} material={sheenMat} position={[0, (FLOOR_Y + WINDOW_TOP) / 2, PANE_Z + 0.046]} renderOrder={DECAL_RENDER_ORDER} />

      {dispensed && <PrizeCapsule color={dispensed} trigger={trigger} pull={pull} />}
    </group>
  );
};
