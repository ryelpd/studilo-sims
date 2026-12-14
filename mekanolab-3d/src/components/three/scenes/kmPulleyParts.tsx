import React, { useEffect, useMemo } from 'react';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { kmMats, RopeMat, swapUV } from './kmPulleyMaterials';
import {
  ANCHOR_BAR_Y,
  ANCHOR_PLATE,
  ANCHOR_RING,
  BAR,
  BEAM_BOTTOM,
  BEAM_Y,
  BECKET_RING,
  BECKET_STEM,
  BRIDGE_H,
  CHEEK_T,
  CORD_PITCH,
  CORD_R,
  CZ,
  DISC_R_BIG,
  DISC_R_SMALL,
  DISC_T_BIG,
  DISC_T_SMALL,
  FLANGE,
  HANGER_BASE0,
  HANGER_L,
  HANGER_RING,
  HOOK_RB,
  HOOK_S,
  HOOK_TUBE,
  LIFT_MAX_M,
  loopR,
  massStack,
  MOUNT_PLATE,
  PROFILE as S,
  RAIL_HALF,
  RAIL_Y,
  ROPE_PITCH,
  ROPE_R,
  STRAP_EXT,
  SWIVEL_H,
  TH_C,
  TH_R,
  TH_T,
  UNITS_PER_M,
  UPRIGHT_X as UX,
  WINCH_SCALE,
} from './kmPulleyLayout';

/* ============================================================================
 * Lab KM 4C — PBR parts of the pulley demonstration stand.
 * Satin-anodised T-slot aluminium gantry, powder-coated pulley blocks with
 * turned aluminium sheaves on sealed bearings, zinc-yellow swivel hooks,
 * braided polyester rope with thimble eyes, a brass slotted-mass set and a
 * ratchet bench winch that ties off the spring balance.
 * ========================================================================== */

type V3 = [number, number, number];
type GroupRef = React.RefObject<THREE.Group | null>;


/* ----------------------------------------------------- geometry helpers -- */

function useGeo<T extends THREE.BufferGeometry>(factory: () => T, deps: React.DependencyList): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(factory, deps);
  useEffect(() => () => g.dispose(), [g]);
  return g;
}

type LP = [number, number, boolean?];
/** Lathe profile (r, axial); sharp points are duplicated for hard edges. */
function latheY(pts: LP[], segs = 48) {
  const out: THREE.Vector2[] = [];
  pts.forEach(([r, y, sharp], i) => {
    out.push(new THREE.Vector2(r, y));
    if (sharp && i > 0 && i < pts.length - 1) out.push(new THREE.Vector2(r, y));
  });
  return new THREE.LatheGeometry(out, segs);
}
function latheZ(pts: LP[], segs = 48) {
  const g = latheY(pts, segs);
  g.rotateX(Math.PI / 2);
  return g;
}
const ringProfile = (r0: number, r1: number, h: number): LP[] => [
  [r0, -h],
  [r1, -h, true],
  [r1, h, true],
  [r0, h, true],
  [r0, -h],
];

const SHEAVE_W = 0.11;
const groove = ROPE_R * 1.12;
const rimInner = (R: number) => R - groove - 0.028;

/** Sheave rim with flanges and a round-bottom groove whose centre sits at the rope pitch radius R. */
function sheaveRimGeo(R: number) {
  const W = SHEAVE_W;
  const Rf = R + FLANGE;
  const Rin = rimInner(R);
  const pts: LP[] = [
    [Rin, -W / 2],
    [Rf - 0.007, -W / 2, true],
    [Rf, -W / 2 + 0.007, true],
    [Rf, -(groove + 0.02), true],
  ];
  for (let i = 0; i <= 14; i++) {
    const a = -Math.PI / 2 + (i / 14) * Math.PI;
    pts.push([R - groove * Math.cos(a), groove * Math.sin(a), i === 0 || i === 14]);
  }
  pts.push([Rf, groove + 0.02, true], [Rf, W / 2 - 0.007, true], [Rf - 0.007, W / 2, true], [Rin, W / 2, true], [Rin, -W / 2]);
  return latheZ(pts, 80);
}

/** Web disc with lightening holes (makes the rotation readable). */
function sheaveWebGeo(R: number) {
  const Rin = rimInner(R) + 0.004;
  const rh = 0.05;
  const s = new THREE.Shape();
  s.absarc(0, 0, Rin, 0, Math.PI * 2, false);
  const hub = new THREE.Path();
  hub.absarc(0, 0, rh, 0, Math.PI * 2, true);
  s.holes.push(hub);
  const n = R > 0.22 ? 6 : 5;
  const rm = (Rin + rh) / 2;
  const hr = Math.min((Rin - rh) * 0.3, Math.sin(Math.PI / n) * rm * 0.62);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const p = new THREE.Path();
    p.absarc(Math.cos(a) * rm, Math.sin(a) * rm, hr, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
    curveSegments: 40,
  });
  g.translate(0, 0, -0.011);
  return g;
}

/** Rounded strap (obround) between yBot and yTop, extruded to cheek thickness, centred on z = 0. */
function strapGeo(w: number, yTop: number, yBot: number) {
  const s = new THREE.Shape();
  s.moveTo(w / 2, yBot);
  s.lineTo(w / 2, yTop);
  s.absarc(0, yTop, w / 2, 0, Math.PI, false);
  s.lineTo(-w / 2, yBot);
  s.absarc(0, yBot, w / 2, Math.PI, Math.PI * 2, false);
  const d = CHEEK_T - 0.004;
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 20 });
  g.translate(0, 0, -d / 2);
  return g;
}

/** Slotted mass disc (U-slot along +x to the centre), lying flat, bottom at y = 0. */
function slottedDiscGeo(R: number, t: number) {
  const w = 0.04;
  const a = Math.asin(w / 2 / R);
  const pts: THREE.Vector2[] = [];
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const th = a + (i / n) * (Math.PI * 2 - 2 * a);
    pts.push(new THREE.Vector2(R * Math.cos(th), R * Math.sin(th)));
  }
  const m = 16;
  for (let i = 0; i <= m; i++) {
    const th = -Math.PI / 2 - (i / m) * Math.PI;
    pts.push(new THREE.Vector2((w / 2) * Math.cos(th), (w / 2) * Math.sin(th)));
  }
  const bev = Math.min(0.004, t * 0.2);
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {
    depth: t - 2 * bev,
    bevelEnabled: true,
    bevelThickness: bev,
    bevelSize: bev * 0.8,
    bevelSegments: 2,
    curveSegments: 56,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, bev, 0);
  // planar top-down uvs so the lathe-turned brass rings read as facing marks
  const pos = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, Math.atan2(pos.getZ(i), pos.getX(i)) / Math.PI, (Math.hypot(pos.getX(i), pos.getZ(i)) / R) * 1.5);
  uv.needsUpdate = true;
  return g;
}

/** 40-series style T-slot aluminium profile (size x size) with chamfered corners and a core bore. */
function tSlotShape(size: number) {
  const h = size / 2;
  const c = size * 0.05;
  const w0 = size * 0.21;
  const lip = size * 0.08;
  const w1 = size * 0.52;
  const dm = size * 0.16;
  const d1 = size * 0.3;
  const side: [number, number][] = [
    [h - c, h],
    [w0 / 2, h],
    [w0 / 2, h - lip],
    [w1 / 2, h - lip],
    [w1 / 2, h - dm],
    [w0 * 0.55, h - d1],
    [-w0 * 0.55, h - d1],
    [-w1 / 2, h - dm],
    [-w1 / 2, h - lip],
    [-w0 / 2, h - lip],
    [-w0 / 2, h],
    [-h + c, h],
  ];
  const s = new THREE.Shape();
  let first = true;
  for (let k = 0; k < 4; k++) {
    for (const [x0, y0] of side) {
      let x = x0;
      let y = y0;
      for (let r = 0; r < k; r++) {
        const tmp = x;
        x = -y;
        y = tmp;
      }
      if (first) {
        s.moveTo(x, y);
        first = false;
      } else s.lineTo(x, y);
    }
  }
  s.closePath();
  const bore = new THREE.Path();
  bore.absarc(0, 0, size * 0.1, 0, Math.PI * 2, true);
  s.holes.push(bore);
  return s;
}

function plateGeo(pts: [number, number][], depth: number) {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.003, bevelSegments: 1 });
}

class HookCurve extends THREE.Curve<THREE.Vector3> {
  private neck = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -HOOK_S / 3, 0),
    new THREE.Vector3(-HOOK_RB, (-2 * HOOK_S) / 3, 0),
    new THREE.Vector3(-HOOK_RB, -HOOK_S, 0),
  );
  constructor() {
    super();
  }
  getPoint(u: number, target = new THREE.Vector3()) {
    const neckLen = 0.06;
    const tipA = 0.95;
    const arcLen = HOOK_RB * (Math.PI + tipA);
    const frac = neckLen / (neckLen + arcLen);
    if (u < frac) return target.copy(this.neck.getPoint(u / frac));
    const phi = Math.PI + ((u - frac) / (1 - frac)) * (Math.PI + tipA);
    return target.set(HOOK_RB * Math.cos(phi), -HOOK_S + HOOK_RB * Math.sin(phi), 0);
  }
}

/* ---------------------------------------------------------- hardware -- */

/** Forged hook with a spring safety latch, in the XY plane; origin = neck top. */
const Hook: React.FC = () => {
  const m = kmMats();
  const curve = useMemo(() => new HookCurve(), []);
  const tube = useGeo(() => new THREE.TubeGeometry(curve, 64, HOOK_TUBE, 12, false), [curve]);
  const tip = useMemo(() => curve.getPoint(1), [curve]);
  const latch = useMemo(() => {
    const a = new THREE.Vector3(-0.012, -0.012, 0);
    const d = tip.clone().sub(a);
    return {
      pos: a.clone().add(tip).multiplyScalar(0.5),
      len: d.length(),
      rot: Math.atan2(d.y, d.x),
    };
  }, [tip]);
  return (
    <group>
      <mesh geometry={tube} material={m.yellow} castShadow />
      <mesh position={tip} material={m.yellow}>
        <sphereGeometry args={[HOOK_TUBE, 12, 8]} />
      </mesh>
      <mesh position={latch.pos} rotation={[0, 0, latch.rot]} material={m.zinc} castShadow>
        <boxGeometry args={[latch.len, 0.006, 0.02]} />
      </mesh>
    </group>
  );
};

/** Hex bolt head / nut with its axis along local y. */
const Hex: React.FC<{ position?: V3; rotation?: V3; r: number; h: number; material?: THREE.Material }> = ({
  position,
  rotation,
  r,
  h,
  material,
}) => (
  <mesh position={position} rotation={rotation} material={material ?? kmMats().zinc} castShadow>
    <cylinderGeometry args={[r, r, h, 6]} />
  </mesh>
);

/** Button-head socket screw, head axis along local +y. */
const ButtonScrew: React.FC<{ position: V3; rotation?: V3; r?: number }> = ({ position, rotation, r = 0.015 }) => {
  const m = kmMats();
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0.003, 0]} scale={[1, 0.45, 1]} material={m.oxide}>
        <sphereGeometry args={[r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[0, 0.0015, 0]} material={m.oxide}>
        <cylinderGeometry args={[r, r, 0.003, 16]} />
      </mesh>
    </group>
  );
};

/**
 * Spliced rope eye around a galvanised thimble with a swaged ferrule.
 * Origin = inner contact point of the thimble; dir 1: rope leaves upward, -1: downward.
 */
export const RopeEye: React.FC<{ position: V3; dir: 1 | -1; plane: 'xy' | 'yz'; rho?: number }> = ({
  position,
  dir,
  plane,
  rho = ROPE_R,
}) => {
  const m = kmMats();
  const DELTA = 0.45;
  const LR = loopR(rho);
  const thimble = useGeo(() => new THREE.TorusGeometry(TH_R, TH_T, 10, 28), []);
  const loop = useGeo(() => swapUV(new THREE.TorusGeometry(LR, rho * 0.9, 8, 32, Math.PI * 2 - 2 * DELTA)), [LR, rho]);
  const ropeMat = useMemo(() => {
    const r = new RopeMat(rho >= ROPE_R ? ROPE_PITCH : CORD_PITCH);
    r.span(0, LR * (Math.PI * 2 - 2 * DELTA));
    return r;
  }, [LR, rho]);
  useEffect(() => () => ropeMat.dispose(), [ropeMat]);
  return (
    <group position={position} rotation={[0, plane === 'yz' ? Math.PI / 2 : 0, dir === -1 ? Math.PI : 0]}>
      <mesh geometry={thimble} position={[0, TH_C, 0]} material={m.zinc} castShadow />
      <mesh geometry={loop} position={[0, TH_C, 0]} rotation={[0, 0, Math.PI / 2 + DELTA]} material={ropeMat.material} castShadow />
      <RoundedBox
        args={[rho * 4.6, 0.055, rho * 2.8]}
        radius={rho * 0.9}
        smoothness={3}
        position={[0, TH_C + LR + 0.0275, 0]}
        material={m.ferrule}
        castShadow
      />
    </group>
  );
};

/* ------------------------------------------------------ sheaves & blocks -- */

/** Turned aluminium sheave on a sealed ball bearing; spins about z via wheelRef. */
const Sheave: React.FC<{ R: number; wheelRef: (g: THREE.Group | null) => void }> = ({ R, wheelRef }) => {
  const m = kmMats();
  const rim = useGeo(() => sheaveRimGeo(R), [R]);
  const web = useGeo(() => sheaveWebGeo(R), [R]);
  const hub = useGeo(
    () =>
      latheZ(
        [
          [0.018, -0.05],
          [0.05, -0.05, true],
          [0.055, -0.045, true],
          [0.055, 0.045, true],
          [0.05, 0.05, true],
          [0.018, 0.05, true],
          [0.018, -0.05],
        ],
        40,
      ),
    [],
  );
  const race = useGeo(() => latheZ(ringProfile(0.036, 0.044, 0.003), 40), []);
  const seal = useGeo(() => latheZ(ringProfile(0.02, 0.036, 0.002), 40), []);
  return (
    <group ref={wheelRef}>
      <mesh geometry={rim} material={m.turned} castShadow receiveShadow />
      <mesh geometry={web} material={m.turned} castShadow receiveShadow />
      <mesh geometry={hub} material={m.turned} castShadow />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={race} material={m.bright} position={[0, 0, s * 0.0535]} />
          <mesh geometry={seal} material={m.rubber} position={[0, 0, s * 0.0525]} />
        </group>
      ))}
      {/* balance mark so the turning is legible */}
      <mesh position={[(rimInner(R) + 0.05) / 2, 0, 0.0145]} material={m.anodRed}>
        <cylinderGeometry args={[0.012, 0.012, 0.004, 12]} />
      </mesh>
    </group>
  );
};

/** Axle bolt through both cheeks: hex head + washer in front, nyloc nut behind, spacers inside. */
const AxleBolt: React.FC = () => {
  const m = kmMats();
  const outer = CZ + CHEEK_T / 2;
  return (
    <group>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
        <cylinderGeometry args={[0.017, 0.017, 2 * outer + 0.04, 16]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0, s * 0.0608]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
          <cylinderGeometry args={[0.026, 0.026, 0.0186, 24]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0, s * (outer + 0.002)]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
          <cylinderGeometry args={[0.034, 0.034, 0.004, 24]} />
        </mesh>
      ))}
      <Hex position={[0, 0, outer + 0.012]} rotation={[Math.PI / 2, 0, 0]} r={0.03} h={0.016} />
      <Hex position={[0, 0, -outer - 0.013]} rotation={[Math.PI / 2, 0, 0]} r={0.03} h={0.018} />
      <mesh position={[0, 0, -outer - 0.026]} rotation={[Math.PI / 2, 0, 0]} material={m.plastic}>
        <cylinderGeometry args={[0.022, 0.026, 0.008, 18]} />
      </mesh>
    </group>
  );
};

/** Spacer bridge between the two cheeks with through-bolt heads. */
const Bridge: React.FC<{ y: number; w: number }> = ({ y, w }) => {
  const m = kmMats();
  return (
    <group position={[0, y, 0]}>
      <RoundedBox args={[w - 0.012, BRIDGE_H, 2 * (CZ - CHEEK_T / 2) - 0.002]} radius={0.007} smoothness={3} material={m.zinc} castShadow />
      {[-1, 1].map((s) => (
        <Hex key={s} position={[0, 0, s * (CZ + CHEEK_T / 2 + 0.004)]} rotation={[Math.PI / 2, 0, 0]} r={0.018} h={0.008} />
      ))}
    </group>
  );
};

/** Threaded hanger rod + lock nuts + T-slot clamp plate under the crossbeam. Origin at the rod foot. */
const BeamMount: React.FC<{ len: number }> = ({ len }) => {
  const m = kmMats();
  return (
    <group>
      <Hex position={[0, 0.009, 0]} r={0.026} h={0.018} />
      <mesh position={[0, len / 2, 0]} material={m.zinc} castShadow>
        <cylinderGeometry args={[0.014, 0.014, len, 14]} />
      </mesh>
      {/* thread crests */}
      {Array.from({ length: Math.max(0, Math.floor((len - 0.06) / 0.018)) }, (_, i) => (
        <mesh key={i} position={[0, 0.03 + i * 0.018, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
          <torusGeometry args={[0.014, 0.0025, 4, 16]} />
        </mesh>
      ))}
      <Hex position={[0, len - 0.009, 0]} r={0.026} h={0.018} />
      <RoundedBox
        args={[0.2, MOUNT_PLATE, 0.13]}
        radius={0.004}
        smoothness={2}
        position={[0, len + MOUNT_PLATE / 2, 0]}
        material={m.zinc}
        castShadow
        receiveShadow
      />
      {[-0.07, 0.07].map((x) => (
        <ButtonScrew key={x} position={[x, len, 0]} rotation={[Math.PI, 0, 0]} />
      ))}
    </group>
  );
};

/** Swivel + hook under a lower block; origin = underside of the bridge / yoke. */
const SwivelHook: React.FC = () => {
  const m = kmMats();
  return (
    <group>
      <mesh position={[0, -0.012, 0]} material={m.zinc} castShadow>
        <cylinderGeometry args={[0.028, 0.03, 0.024, 20]} />
      </mesh>
      <Hex position={[0, -0.031, 0]} r={0.022} h={0.018} />
      <group position={[0, -SWIVEL_H, 0]}>
        <Hook />
      </group>
    </group>
  );
};

/**
 * Pulley block (one or two sheaves side by side in the rope plane).
 * upper: cheeks rise to a bridge / yoke that hangs from the beam by threaded rods.
 * lower: cheeks drop to a bridge / yoke carrying a swivel hook; optional becket on top.
 * Origin = centre between the sheave axles.
 */
export const PulleyBlock: React.FC<{
  kind: 'upper' | 'lower';
  R: number;
  /** Sheave centre x offsets (1 or 2 entries). */
  xs: number[];
  wheelRefs: ((g: THREE.Group | null) => void)[];
  arcs: THREE.Object3D[];
  becket?: boolean;
  mountLen?: number;
  children?: React.ReactNode;
}> = ({ kind, R, xs, wheelRefs, arcs, becket = false, mountLen = 0.1, children }) => {
  const m = kmMats();
  const w = R > 0.22 ? 0.13 : 0.11;
  const twin = xs.length > 1;
  const yTop = kind === 'upper' || becket ? R + STRAP_EXT : 0;
  const yBot = kind === 'lower' ? -(R + STRAP_EXT) : 0;
  // twin straps end inside the yoke
  const sTop = twin && kind === 'upper' ? yTop - 0.015 : yTop;
  const sBot = twin && kind === 'lower' ? yBot + 0.015 : yBot;
  const strap = useGeo(() => strapGeo(w, sTop, sBot), [w, sTop, sBot]);
  const yokeW = twin ? xs[xs.length - 1] - xs[0] + w + 0.04 : 0;
  const yokeD = 2 * (CZ + CHEEK_T / 2) + 0.016;
  return (
    <group>
      {xs.map((x, i) => (
        <group key={x} position={[x, 0, 0]}>
          <Sheave R={R} wheelRef={wheelRefs[i]} />
          <AxleBolt />
          {[-1, 1].map((s) => (
            <mesh key={s} geometry={strap} position={[0, 0, s * CZ]} material={m.blue} castShadow receiveShadow />
          ))}
          {!twin && kind === 'upper' && <Bridge y={yTop} w={w} />}
          {!twin && kind === 'lower' && <Bridge y={yBot} w={w} />}
          {becket && <Bridge y={yTop} w={w} />}
          {arcs[i] && <primitive object={arcs[i]} />}
        </group>
      ))}
      {twin && (
        <group position={[0, kind === 'upper' ? yTop : yBot, 0]}>
          <RoundedBox args={[yokeW, BRIDGE_H, yokeD]} radius={0.01} smoothness={3} material={m.blue} castShadow receiveShadow />
          {xs.map((x) =>
            [-1, 1].map((s) => (
              <ButtonScrew key={`${x}${s}`} position={[x, 0, s * (yokeD / 2)]} rotation={[(s * Math.PI) / 2, 0, 0]} r={0.016} />
            )),
          )}
          {/* engraved-look white KM tag on the yoke face */}
          <mesh position={[0, 0, yokeD / 2 + 0.004]} material={m.enamel}>
            <boxGeometry args={[0.15, 0.032, 0.004]} />
          </mesh>
          <Text position={[0, 0, yokeD / 2 + 0.0105]} fontSize={0.019} letterSpacing={0.06} color="#1b2430" anchorX="center" anchorY="middle">
            SWL 50 kg
          </Text>
        </group>
      )}
      {kind === 'upper' && (
        <group position={[0, yTop + BRIDGE_H / 2, 0]}>
          {(twin ? xs : [0]).map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <BeamMount len={mountLen} />
            </group>
          ))}
        </group>
      )}
      {kind === 'lower' && (
        <group position={[0, yBot - BRIDGE_H / 2, 0]}>
          <SwivelHook />
        </group>
      )}
      {becket && (
        <group position={[0, yTop + BRIDGE_H / 2, 0]}>
          <mesh position={[0, BECKET_STEM / 2, 0]} material={m.zinc}>
            <cylinderGeometry args={[0.012, 0.015, BECKET_STEM, 12]} />
          </mesh>
          <mesh position={[0, BECKET_STEM + BECKET_RING, 0]} rotation={[0, Math.PI / 2, 0]} material={m.zinc} castShadow>
            <torusGeometry args={[BECKET_RING, BAR, 12, 32]} />
          </mesh>
        </group>
      )}
      {children}
    </group>
  );
};

/** Eye nut under the crossbeam for a rope dead end. */
export const BeamAnchor: React.FC<{ x: number }> = ({ x }) => {
  const m = kmMats();
  const top = BEAM_BOTTOM - 0.002;
  return (
    <group position={[x, 0, 0]}>
      <RoundedBox args={[0.14, ANCHOR_PLATE, 0.11]} radius={0.004} smoothness={2} position={[0, top - ANCHOR_PLATE / 2, 0]} material={m.zinc} castShadow />
      {[-0.045, 0.045].map((px) => (
        <ButtonScrew key={px} position={[px, top - ANCHOR_PLATE, 0]} rotation={[Math.PI, 0, 0]} r={0.012} />
      ))}
      <mesh position={[0, top - ANCHOR_PLATE - 0.01, 0]} material={m.zinc}>
        <cylinderGeometry args={[0.013, 0.016, 0.02, 12]} />
      </mesh>
      <mesh position={[0, ANCHOR_BAR_Y + ANCHOR_RING, 0]} rotation={[0, Math.PI / 2, 0]} material={m.zinc} castShadow>
        <torusGeometry args={[ANCHOR_RING, BAR, 12, 32]} />
      </mesh>
    </group>
  );
};

/* ------------------------------------------------------- mass hanger -- */

/** Slotted-mass hanger (10 N) + 50 N and 10 N brass slotted masses. Origin = top ring bar centreline. */
export const SlottedMassHanger: React.FC<{ loadN: number }> = ({ loadN }) => {
  const m = kmMats();
  const big = useGeo(() => slottedDiscGeo(DISC_R_BIG, DISC_T_BIG), []);
  const small = useGeo(() => slottedDiscGeo(DISC_R_SMALL, DISC_T_SMALL), []);
  const base = useGeo(
    () =>
      latheY(
        [
          [0, -0.015],
          [0.15, -0.015, true],
          [0.156, -0.009, true],
          [0.156, 0.009, true],
          [0.15, 0.015, true],
          [0.02, 0.015, true],
          [0, 0.015],
        ],
        56,
      ),
    [],
  );
  const { n50, n10 } = massStack(loadN);
  const baseTop = -HANGER_L + 0.03;
  const discs: { geo: THREE.BufferGeometry; y: number; rot: number }[] = [];
  let y = baseTop + 0.0015;
  for (let i = 0; i < n50; i++) {
    discs.push({ geo: big, y, rot: Math.PI / 2 + (i % 2) * Math.PI * 0.85 });
    y += DISC_T_BIG + 0.0015;
  }
  for (let i = 0; i < n10; i++) {
    discs.push({ geo: small, y, rot: Math.PI / 2 + ((i + 1) % 2) * Math.PI * 0.9 + 0.2 });
    y += DISC_T_SMALL + 0.0015;
  }
  return (
    <group>
      <mesh position={[0, -HANGER_RING, 0]} rotation={[0, Math.PI / 2, 0]} material={m.zinc} castShadow>
        <torusGeometry args={[HANGER_RING, BAR, 12, 32]} />
      </mesh>
      <Hex position={[0, -2 * HANGER_RING - 0.012, 0]} r={0.02} h={0.02} />
      <mesh position={[0, (-2 * HANGER_RING - 0.02 + baseTop) / 2, 0]} material={m.zinc} castShadow>
        <cylinderGeometry args={[0.016, 0.016, -2 * HANGER_RING - 0.02 - baseTop, 14]} />
      </mesh>
      <mesh geometry={base} position={[0, -HANGER_L + 0.015, 0]} material={m.zinc} castShadow receiveShadow />
      {discs.map((d, i) => (
        <mesh key={i} geometry={d.geo} position={[0, d.y, 0]} rotation={[0, d.rot, 0]} material={m.brass} castShadow receiveShadow />
      ))}
    </group>
  );
};

/* ----------------------------------------------------------- winch -- */

/** Ratchet bench winch, built at module-3 scale and scaled by WINCH_SCALE. Cord leaves the drum at +x going up. */
export const BenchWinch: React.FC<{ drumRef: GroupRef }> = ({ drumRef }) => {
  const m = kmMats();
  const DCY = 0.2;
  const DR = 0.042;
  const coilR = CORD_R / WINCH_SCALE;
  const frame = useGeo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.12, 0);
    s.lineTo(0.12, 0);
    s.lineTo(0.065, DCY - 0.03);
    s.absarc(0, DCY - 0.03, 0.065, 0, Math.PI, false);
    s.lineTo(-0.12, 0);
    const hole = new THREE.Path();
    hole.absarc(0, 0.085, 0.03, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 24 });
    g.translate(0, 0, -0.005);
    return g;
  }, []);
  const drum = useGeo(
    () =>
      latheZ(
        [
          [0.012, -0.075],
          [0.08, -0.075, true],
          [0.08, -0.063, true],
          [0.03, -0.063, true],
          [0.03, 0.063, true],
          [0.08, 0.063, true],
          [0.08, 0.075, true],
          [0.012, 0.075, true],
          [0.012, -0.075],
        ],
        48,
      ),
    [],
  );
  const coil = useGeo(() => swapUV(new THREE.TorusGeometry(DR, coilR * 0.95, 8, 40)), []);
  const coilMat = useMemo(() => {
    const r = new RopeMat(CORD_PITCH / WINCH_SCALE);
    r.span(0, 4 * CORD_PITCH);
    return r;
  }, []);
  useEffect(() => () => coilMat.dispose(), [coilMat]);
  const ratchet = useGeo(() => {
    const s = new THREE.Shape();
    const n = 14;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 0.8) / n) * Math.PI * 2;
      const pts: [number, number][] = [
        [Math.cos(a0) * 0.045, Math.sin(a0) * 0.045],
        [Math.cos(a1) * 0.058, Math.sin(a1) * 0.058],
        [Math.cos(a1 + 0.02) * 0.045, Math.sin(a1 + 0.02) * 0.045],
      ];
      pts.forEach(([x, y], k) => (i === 0 && k === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1 });
    g.translate(0, 0, -0.004);
    return g;
  }, []);
  return (
    <group scale={WINCH_SCALE}>
      {[
        [-0.14, -0.1],
        [0.14, -0.1],
        [-0.14, 0.1],
        [0.14, 0.1],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.003, z]} material={m.rubber}>
          <cylinderGeometry args={[0.016, 0.018, 0.006, 16]} />
        </mesh>
      ))}
      <RoundedBox args={[0.34, 0.024, 0.26]} radius={0.006} smoothness={3} position={[0, 0.018, 0]} material={m.graphite} castShadow receiveShadow />
      {[
        [-0.14, -0.1],
        [0.14, -0.1],
        [-0.14, 0.1],
        [0.14, 0.1],
      ].map(([x, z]) => (
        <ButtonScrew key={`${x}${z}`} position={[x, 0.03, z]} r={0.012} />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={frame} position={[0, 0.03, s * 0.085]} material={m.blue} castShadow receiveShadow />
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, DCY, s * 0.098]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
          <cylinderGeometry args={[0.024, 0.024, 0.012, 24]} />
        </mesh>
      ))}
      <group position={[0, DCY, -0.106]}>
        <mesh position={[0.088, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
          <cylinderGeometry args={[0.008, 0.008, 0.02, 12]} />
        </mesh>
        <RoundedBox args={[0.064, 0.012, 0.008]} radius={0.003} smoothness={2} position={[0.058, 0.058, 0]} rotation={[0, 0, 0.36]} material={m.oxide} />
      </group>
      <group ref={drumRef} position={[0, DCY, 0]}>
        <mesh geometry={drum} material={m.zinc} castShadow />
        {[-0.048, -0.024, 0, 0.024, 0.048].map((z) => (
          <mesh key={z} geometry={coil} position={[0, 0, z]} material={coilMat.material} castShadow />
        ))}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.005]} material={m.zinc}>
          <cylinderGeometry args={[0.012, 0.012, 0.25, 14]} />
        </mesh>
        <mesh geometry={ratchet} position={[0, 0, -0.106]} material={m.oxide} castShadow />
        <group position={[0, 0, 0.114]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={m.oxide}>
            <cylinderGeometry args={[0.022, 0.022, 0.016, 20]} />
          </mesh>
          <RoundedBox args={[0.15, 0.028, 0.012]} radius={0.005} smoothness={3} position={[0.06, 0, 0]} material={m.oxide} castShadow />
          <mesh position={[0.125, 0, 0.012]} rotation={[Math.PI / 2, 0, 0]} material={m.zinc}>
            <cylinderGeometry args={[0.008, 0.008, 0.016, 12]} />
          </mesh>
          <mesh position={[0.125, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={m.rubber} castShadow>
            <capsuleGeometry args={[0.015, 0.04, 6, 16]} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

/* ---------------------------------------------------------- gantry -- */

const Member: React.FC<{ a: V3; b: V3; size?: number }> = ({ a, b, size = S }) => {
  const { len, quat } = useMemo(() => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const l = d.length();
    return { len: l, quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a.join(), b.join()]);
  const geo = useGeo(() => {
    const g = new THREE.ExtrudeGeometry(tSlotShape(size), { depth: len, bevelEnabled: false, curveSegments: 6 });
    // brushed streaks run along the extrusion
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + pos.getY(i)) * 2, pos.getZ(i) * 0.5);
    uv.needsUpdate = true;
    return g;
  }, [len, size]);
  return <mesh geometry={geo} position={a} quaternion={quat} material={kmMats().alu} castShadow receiveShadow />;
};

let HEIGHT_TEX: THREE.CanvasTexture | null = null;
const SCALE_Y0 = HANGER_BASE0 - 0.055;
const SCALE_Y1 = HANGER_BASE0 + LIFT_MAX_M * UNITS_PER_M + 0.14;
/** Printed lift scale: 0 at the hanger base's rest height, 0.1 m minor / 0.5 m major ticks. */
function heightScaleTexture() {
  if (HEIGHT_TEX) return HEIGHT_TEX;
  const W = 128;
  const span = SCALE_Y1 - SCALE_Y0;
  const H = Math.round((W * span) / 0.1);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5f3ec';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#d7d2c4';
  ctx.fillRect(0, 0, 6, H);
  ctx.fillRect(W - 6, 0, 6, H);
  const toPx = (y: number) => ((SCALE_Y1 - y) / span) * H;
  ctx.fillStyle = '#16191d';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = 'bold 30px "Google Sans", system-ui, sans-serif';
  for (let i = 0; i <= LIFT_MAX_M * 10 + 0.001; i++) {
    const y = toPx(HANGER_BASE0 + (i / 10) * UNITS_PER_M);
    const major = i % 5 === 0;
    const len = major ? 44 : 24;
    ctx.fillRect(8, y - (major ? 2.5 : 1.5), len, major ? 5 : 3);
    if (major) ctx.fillText(i === 0 ? '0' : (i / 10).toFixed(1), 58, y);
  }
  ctx.fillStyle = '#b3261e';
  ctx.font = 'bold 26px "Google Sans", system-ui, sans-serif';
  ctx.fillText('h (m)', 14, toPx(SCALE_Y1) + 24);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  HEIGHT_TEX = t;
  return t;
}

/** Red anodised cursor that rides the lift scale (position set by the scene each frame). */
export const HeightCursor: React.FC<{ cursorRef: GroupRef }> = ({ cursorRef }) => {
  const m = kmMats();
  return (
    <group ref={cursorRef} position={[-UX, HANGER_BASE0, S / 2]}>
      <RoundedBox args={[0.17, 0.045, 0.03]} radius={0.008} smoothness={2} position={[0, 0, 0.029]} material={m.anodRed} castShadow />
      {/* clear index window with a hairline */}
      <mesh position={[0.03, 0, 0.0445]} material={m.oxide}>
        <boxGeometry args={[0.1, 0.004, 0.002]} />
      </mesh>
      <mesh position={[-0.098, 0, 0.022]} rotation={[0, 0, Math.PI / 2]} material={m.anodRed}>
        <coneGeometry args={[0.018, 0.03, 3]} />
      </mesh>
      <group position={[0.1, 0, 0.029]}>
        <mesh rotation={[0, 0, Math.PI / 2]} material={m.zinc}>
          <cylinderGeometry args={[0.006, 0.006, 0.03, 10]} />
        </mesh>
        <mesh position={[0.02, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.oxide} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 0.016, 14]} />
        </mesh>
      </group>
    </group>
  );
};

/** Satin-anodised T-slot gantry: foot rails on levelling feet, uprights, crossbeam, gussets, lift scale, nameplate. */
export const PulleyGantry: React.FC = () => {
  const m = kmMats();
  const scaleTex = useMemo(() => heightScaleTexture(), []);
  const corner = useGeo(
    () =>
      plateGeo(
        [
          [0, 0],
          [0.5, 0],
          [0.5, -S],
          [S, -(S + 0.34)],
          [0, -(S + 0.34)],
        ],
        0.008,
      ),
    [],
  );
  const foot = useGeo(
    () =>
      plateGeo(
        [
          [-0.4, 0],
          [0.4, 0],
          [0.4, S],
          [S / 2, S + 0.32],
          [-S / 2, S + 0.32],
          [-0.4, S],
        ],
        0.008,
      ),
    [],
  );
  const cornerScrews: [number, number][] = [
    [S / 2, -S / 2],
    [S / 2, -S - 0.1],
    [S / 2, -S - 0.24],
    [S + 0.11, -S / 2],
    [S + 0.26, -S / 2],
  ];
  const footScrews: [number, number][] = [
    [-0.3, S / 2],
    [0.3, S / 2],
    [0, S + 0.1],
    [0, S + 0.23],
  ];
  const scaleH = SCALE_Y1 - SCALE_Y0;
  const backZ = -RAIL_HALF + S / 2 + 0.02;
  return (
    <group>
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <Member a={[sx * UX, RAIL_Y, -RAIL_HALF]} b={[sx * UX, RAIL_Y, RAIL_HALF]} />
          <Member a={[sx * UX, RAIL_Y + S / 2, 0]} b={[sx * UX, BEAM_BOTTOM, 0]} />
          {[-1, 1].map((sz) => (
            <RoundedBox
              key={sz}
              args={[S - 0.004, S - 0.004, 0.01]}
              radius={0.003}
              smoothness={2}
              position={[sx * UX, RAIL_Y, sz * (RAIL_HALF + 0.005)]}
              material={m.plastic}
            />
          ))}
          {/* levelling feet: rubber pad, swivel ball, threaded stud, lock nut, knurled knob */}
          {[-0.48, 0.48].map((z) => (
            <group key={z} position={[sx * UX, 0, z]}>
              <mesh position={[0, 0.008, 0]} material={m.rubber} receiveShadow castShadow>
                <cylinderGeometry args={[0.07, 0.074, 0.016, 32]} />
              </mesh>
              <mesh position={[0, 0.021, 0]} material={m.zinc} castShadow>
                <cylinderGeometry args={[0.05, 0.062, 0.01, 32]} />
              </mesh>
              <mesh position={[0, 0.03, 0]} material={m.zinc}>
                <sphereGeometry args={[0.018, 14, 10]} />
              </mesh>
              <mesh position={[0, 0.038, 0]} material={m.zinc}>
                <cylinderGeometry args={[0.013, 0.013, 0.024, 12]} />
              </mesh>
              <Hex position={[0, 0.044, 0]} r={0.026} h={0.01} />
            </group>
          ))}
          {/* foot gussets on both x-faces of the upright */}
          {[-1, 1].map((face) => {
            const x = sx * UX + face * (S / 2 + 0.006);
            return (
              <group key={face} position={[x, RAIL_Y - S / 2, 0]} rotation={[0, (face * Math.PI) / 2, 0]}>
                <mesh geometry={foot} material={m.alu} castShadow receiveShadow />
                {footScrews.map(([px, py]) => (
                  <ButtonScrew key={`${px}${py}`} position={[px, py, 0.0095]} rotation={[Math.PI / 2, 0, 0]} />
                ))}
              </group>
            );
          })}
          {/* corner gussets front & back */}
          {[-1, 1].map((sz) => (
            <group key={sz} position={[sx * (UX + S / 2), BEAM_BOTTOM + S, sz * (S / 2 + 0.006)]} scale={[-sx, 1, sz]}>
              <mesh geometry={corner} material={m.alu} castShadow receiveShadow />
              {cornerScrews.map(([px, py]) => (
                <ButtonScrew key={`${px}${py}`} position={[px, py, 0.0095]} rotation={[Math.PI / 2, 0, 0]} />
              ))}
            </group>
          ))}
          <RoundedBox
            args={[0.01, S - 0.004, S - 0.004]}
            radius={0.003}
            smoothness={2}
            position={[sx * (UX + S / 2 + 0.005), BEAM_Y, 0]}
            material={m.plastic}
          />
        </group>
      ))}
      {/* rear stretcher ties the foot rails together */}
      <Member a={[-UX + S / 2, RAIL_Y, backZ]} b={[UX - S / 2, RAIL_Y, backZ]} />
      <Member a={[-UX - S / 2, BEAM_Y, 0]} b={[UX + S / 2, BEAM_Y, 0]} />

      {/* brass nameplate on the crossbeam */}
      <group position={[0, BEAM_Y, S / 2 + 0.002]}>
        <RoundedBox args={[1.62, 0.11, 0.008]} radius={0.003} smoothness={2} position={[0, 0, 0.004]} material={m.plate} castShadow />
        {[-0.76, 0.76].map((x) => (
          <mesh key={x} position={[x, 0, 0.0085]} rotation={[Math.PI / 2, 0, 0]} material={m.plate}>
            <sphereGeometry args={[0.012, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        ))}
        <Text
          position={[0, 0.002, 0.013]}
          fontSize={0.058}
          letterSpacing={0.08}
          color="#3a2a0c"
          anchorX="center"
          anchorY="middle"
          fontWeight={700}
        >
          KATROL · KEUNTUNGAN MEKANIK
        </Text>
      </group>

      {/* lift scale on the left upright's front face */}
      <group position={[-UX, SCALE_Y0 + scaleH / 2, S / 2]}>
        <RoundedBox args={[0.13, scaleH, 0.008]} radius={0.003} smoothness={2} position={[0, 0, 0.004]} material={m.aluDark} castShadow />
        <mesh position={[0, 0, 0.0125]}>
          <planeGeometry args={[0.118, scaleH - 0.012]} />
          <meshStandardMaterial map={scaleTex} roughness={0.5} metalness={0} />
        </mesh>
      </group>
    </group>
  );
};
