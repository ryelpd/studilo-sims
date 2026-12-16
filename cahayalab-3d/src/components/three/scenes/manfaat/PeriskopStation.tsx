import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { CRAYON, PaperTag, TABLE_TOP, ViewWindow } from '../../kit/props';
import { BeamPath, LightSpot, RayPulses } from '../../kit/light';
import { useDrag } from '../../kit/useDrag';
import { Label3D } from '../../Label3D';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { getManfaat, setManfaat, useManfaat } from '../../../../store/manfaatStore';
import { mirrorHalf, PERI, tracePeriscope } from '../../../../science/manfaat';
import { rad, type V2 } from '../../../../science/optics';
import { Eyeball } from './common';

/* ============================================================================
 * Stasiun 1 — Rakit Periskop. Side view plane = world XY at z = PZ:
 * eye (left) · cardboard periscope · brick wall · sea tray with a toy boat.
 * The light path is traced in 2D (science/manfaat.ts) and drawn as beams.
 * ========================================================================== */

const T = TABLE_TOP;
export const PX = -0.12;
const PZ = 0;
const W = PERI.w;
const HW = W / 2;
const TH = 0.006; // cardboard thickness
const WALL_X = 0.08;
const WALL_H = 0.4;
const SEA = { x0: 0.16, x1: 1.04, z0: -0.45, z1: 0.35, h: 0.26 };
const BOAT: THREE.Vector3Tuple = [PX + PERI.boatX, T + SEA.h - 0.02, -0.04];

const VIEW_RES: [number, number] = [384, 256];
const toW = (p: V2): THREE.Vector3Tuple => [PX + p[0], T + p[1], PZ];

/* ------------------------------------------------------------------ boat */

const Boat: React.FC = () => {
  const g = useRef<THREE.Group>(null);
  const flag = useRef<THREE.Mesh>(null);
  const hull = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.085, 0.04);
    s.lineTo(0.1, 0.04);
    s.quadraticCurveTo(0.085, 0.0, 0.05, -0.012);
    s.lineTo(-0.07, -0.012);
    s.quadraticCurveTo(-0.085, 0.0, -0.085, 0.04);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 10 });
    geo.translate(0, 0, -0.03);
    return geo;
  }, []);
  const sail = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(0.075, 0);
    s.lineTo(0, 0.16);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (g.current) {
      g.current.position.y = BOAT[1] + Math.sin(t * 1.6) * 0.004;
      g.current.rotation.x = Math.sin(t * 1.3) * 0.04;
      g.current.rotation.z = Math.sin(t * 1.1 + 1) * 0.03;
    }
    if (flag.current) flag.current.rotation.y = Math.sin(t * 5) * 0.25;
  });
  // the boat sails along z (side view from the periscope, which looks along −x)
  return (
    <group ref={g} position={BOAT} rotation={[0, Math.PI / 2, 0]}>
      <mesh geometry={hull} castShadow receiveShadow>
        <PbrMaterial tex="toy_plastic" color="#ef4444" roughness={0.3} clearcoat={0.8} />
      </mesh>
      {/* white stripe + cabin */}
      <mesh position={[0.005, 0.043, 0]}>
        <boxGeometry args={[0.19, 0.006, 0.074]} />
        <PbrMaterial tex="painted_wood" color="#f8fafc" roughness={0.5} />
      </mesh>
      <RoundedBox args={[0.06, 0.035, 0.05]} radius={0.006} smoothness={2} position={[-0.035, 0.063, 0]} castShadow>
        <PbrMaterial tex="painted_wood" color="#fde68a" roughness={0.5} clearcoat={0.4} />
      </RoundedBox>
      {/* mast + paper sail + paper flag */}
      <mesh position={[0.015, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.0035, 0.004, 0.2, 10]} />
        <PbrMaterial tex="rough_wood" color="#c08a5a" roughness={0.7} />
      </mesh>
      <mesh geometry={sail} position={[0.02, 0.055, 0]} castShadow>
        <PbrMaterial tex="construction_paper" color="#ffffff" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={sail} position={[0.01, 0.07, 0]} rotation={[0, Math.PI, 0]} scale={[0.6, 0.75, 1]} castShadow>
        <PbrMaterial tex="construction_paper" color="#38bdf8" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <group position={[0.015, 0.232, 0]}>
        <mesh ref={flag} position={[0.022, 0, 0]} castShadow>
          <planeGeometry args={[0.045, 0.026]} />
          <PbrMaterial tex="construction_paper" color="#facc15" roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
};

/* ------------------------------------------------------------- sea tray */

const SeaTray: React.FC = () => {
  const water = useRef<THREE.Mesh>(null);
  const w = SEA.x1 - SEA.x0;
  const d = SEA.z1 - SEA.z0;
  const cx = (SEA.x0 + SEA.x1) / 2;
  const cz = (SEA.z0 + SEA.z1) / 2;
  useFrame(({ clock }) => {
    const m = water.current?.material as THREE.MeshPhysicalMaterial | undefined;
    if (!m?.map) return;
    const t = clock.elapsedTime * 0.015;
    m.map.offset.set(t, t * 0.6);
    m.normalMap?.offset.set(-t * 0.8, t);
  });
  const sides: Array<[number, number, number, number, number]> = [
    // x, z, sx, sz (box), colour index
    [cx, SEA.z1, w + 0.02, 0.02, 4],
    [cx, SEA.z0, w + 0.02, 0.02, 4],
    [SEA.x0, cz, 0.02, d, 5],
    [SEA.x1, cz, 0.02, d, 5],
  ];
  return (
    <group>
      {sides.map(([x, z, sx, sz, c], i) => (
        <mesh key={i} position={[x, T + SEA.h / 2, z]} castShadow receiveShadow>
          <boxGeometry args={[sx, SEA.h, sz]} />
          <PbrMaterial tex="painted_wood" color={CRAYON[c]} roughness={0.45} clearcoat={0.4} />
        </mesh>
      ))}
      <mesh ref={water} rotation={[-Math.PI / 2, 0, 0]} position={[cx, T + SEA.h - 0.022, cz]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <PbrMaterial tex="sea_water" repeat={[1.71, 1.53]} color="#bfe9ff" roughness={0.12} normalScale={0.6} clearcoat={1} clearcoatRoughness={0.05} />
      </mesh>
    </group>
  );
};

/* ---------------------------------------------------------------- wall */

const BrickWall: React.FC = () => {
  const len = 0.7;
  return (
    <group position={[WALL_X, T, -0.05]}>
      <mesh position={[0, WALL_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.06, WALL_H, len]} />
        <PbrMaterial tex="brick_wall" repeat={[len / 0.45, WALL_H / 0.45]} roughness={0.85} />
      </mesh>
      <mesh position={[0, WALL_H + 0.008, 0]} castShadow>
        <boxGeometry args={[0.075, 0.016, len + 0.02]} />
        <PbrMaterial tex="painted_wood" color="#cbd5e1" roughness={0.8} />
      </mesh>
    </group>
  );
};

/* ----------------------------------------------------------- periscope */

function labelTex() {
  return canvasTexture(512, 128, (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#059669';
    c.font = `800 ${h * 0.5}px Kalam, ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('PERISKOP', w / 2, h * 0.56);
  });
}

const Tube: React.FC = () => {
  const { yTop, yBot, open, yCeil } = PERI;
  const H = yCeil + TH;
  const tex = useMemo(labelTex, []);
  // walls: [x, y0, y1] along the height; the front (+z) is cut away
  const right: Array<[number, number]> = [
    [0, yTop - open],
    [yTop + open, H],
  ];
  const left: Array<[number, number]> = [
    [0, yBot - open],
    [yBot + open, H],
  ];
  return (
    <group position={[PX, T, PZ]}>
      {/* back wall */}
      <mesh position={[0, H / 2, -HW - TH / 2]} castShadow receiveShadow>
        <boxGeometry args={[W + TH * 2, H, TH]} />
        <PbrMaterial tex="cardboard" repeat={[0.3, 1]} roughness={0.9} />
      </mesh>
      {right.map(([a, b], i) => (
        <mesh key={`r${i}`} position={[HW + TH / 2, (a + b) / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[TH, b - a, W]} />
          <PbrMaterial tex="cardboard" repeat={[0.3, (b - a) * 2]} roughness={0.9} />
        </mesh>
      ))}
      {left.map(([a, b], i) => (
        <mesh key={`l${i}`} position={[-HW - TH / 2, (a + b) / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[TH, b - a, W]} />
          <PbrMaterial tex="cardboard" repeat={[0.3, (b - a) * 2]} roughness={0.9} />
        </mesh>
      ))}
      {/* top & bottom caps */}
      {[H - TH / 2, TH / 2 + 0.006].map((y, i) => (
        <mesh key={i} position={[0, y, 0]} castShadow receiveShadow>
          <boxGeometry args={[W + TH * 2, TH, W]} />
          <PbrMaterial tex="cardboard" repeat={[0.3, 0.3]} roughness={0.9} />
        </mesh>
      ))}
      {/* cut-away front: only thin green paper edges remain */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (HW + TH / 2 - 0.004), H / 2, HW + 0.001]} castShadow>
          <boxGeometry args={[0.014, H, 0.003]} />
          <PbrMaterial tex="construction_paper" color="#22c55e" roughness={0.9} />
        </mesh>
      ))}
      {/* name strip on the right wall, below the top opening */}
      <mesh position={[HW + TH + 0.0008, 0.3, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.075, 0.019]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
    </group>
  );
};

/** One flat mirror on an axle; drag its coloured knob left/right to turn it (5° steps). */
const PeriMirror: React.FC<{ which: 'top' | 'bottom'; color: string }> = ({ which, color }) => {
  const deg = useManfaat((s) => s[which]);
  const y = which === 'top' ? PERI.yTop : PERI.yBot;
  const half = mirrorHalf(deg);
  const acc = useRef(0);
  const knobPos: THREE.Vector3Tuple = [PX, T + y, PZ + HW + 0.045];
  const drag = useDrag({
    axis: 'x',
    planeY: T + y,
    getPosition: () => knobPos,
    onStart: () => {
      acc.current = getManfaat()[which];
    },
    onDrag: (_p, delta) => {
      acc.current = THREE.MathUtils.clamp(acc.current + delta.x * 600, 0, 90);
      const snapped = Math.round(acc.current / 5) * 5;
      if (snapped !== getManfaat()[which]) setManfaat({ [which]: snapped } as Partial<{ top: number; bottom: number }>);
    },
  });
  return (
    <group position={[PX, T + y, PZ]}>
      <group rotation={[0, 0, rad(deg)]}>
        <mesh castShadow>
          <boxGeometry args={[half * 2, 0.004, W - 0.004]} />
          <meshStandardMaterial color="#eef4fa" metalness={1} roughness={0.04} envMapIntensity={1.4} />
        </mesh>
        {/* painted back of the mirror card (towards the reflecting face's back) */}
        <mesh position={[0, which === 'top' ? 0.0032 : -0.0032, 0]}>
          <boxGeometry args={[half * 2 + 0.002, 0.0024, W - 0.002]} />
          <PbrMaterial tex="construction_paper" color={color} roughness={0.85} />
        </mesh>
      </group>
      {/* axle sticking out of the cut-away side */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, HW / 2 + 0.02]}>
        <cylinderGeometry args={[0.0035, 0.0035, HW + 0.045, 10]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.3} />
      </mesh>
      {/* knob (drag handle) with a pointer showing the tilt */}
      <group position={[0, 0, HW + 0.045]} {...drag.handlers}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.014, 0.014, 0.01, 32]} />
          <PbrMaterial tex="toy_plastic" color={color} roughness={0.35} clearcoat={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.0055]} rotation={[0, 0, rad(deg)]}>
          <boxGeometry args={[0.024, 0.004, 0.002]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
};

/* -------------------------------------------------------------- station */

export const PeriskopStation: React.FC = () => {
  const top = useManfaat((s) => s.top);
  const bottom = useManfaat((s) => s.bottom);
  const viewOpen = useManfaat((s) => s.viewOpen);
  const trace = useMemo(() => tracePeriscope(top, bottom), [top, bottom]);
  const ok = trace.status === 'mata';
  const points = useMemo(() => trace.points.map(toW), [trace]);
  const eyePos = toW([PERI.eyeX, PERI.yBot]);
  // viewfinder: through the top opening towards the boat, or the cardboard inside
  const eye: THREE.Vector3Tuple = ok ? toW([HW + 0.03, PERI.yTop]) : toW([-HW + 0.012, PERI.yBot + 0.012]);
  const look: THREE.Vector3Tuple = ok ? [BOAT[0], BOAT[1] + 0.08, BOAT[2]] : toW([HW, PERI.yBot + 0.03]);
  return (
    <group>
      <BrickWall />
      <SeaTray />
      <Boat />
      <Tube />
      <PeriMirror which="top" color="#f43f5e" />
      <PeriMirror which="bottom" color="#3b82f6" />
      <Eyeball position={eyePos} stand={PERI.yBot - 0.006} glow={ok ? 1 : 0} />
      {/* the light from the boat */}
      <BeamPath points={points} radius={0.011} spread={0.0008} color="#fff1b8" />
      {ok && <RayPulses points={points} count={7} speed={0.45} size={0.007} />}
      {ok && <LightSpot radius={0.016} position={[eyePos[0] + 0.0245, eyePos[1], eyePos[2]]} rotation={[0, -Math.PI / 2, 0]} strength={1.2} color="#fff6c8" />}
      {!ok && trace.status === 'dinding' && (
        <LightSpot
          radius={0.014}
          position={[points[points.length - 1][0], points[points.length - 1][1], PZ + 0.001]}
          strength={0.9}
          color="#fff1b8"
        />
      )}
      <ViewWindow
        eye={eye}
        look={look}
        fov={ok ? 34 : 70}
        hudKey="periskop"
        res={VIEW_RES}
        size={viewOpen ? [0.46, 0.3] : [0, 0]}
        position={[-0.72, T + 0.36, -0.18]}
        rotation={[0, 0.25, 0]}
        title="Jendela Pengintip"
        sub={ok ? 'Kapal terlihat!' : 'Hanya dinding tabung'}
        frameColor="#059669"
      />
      <Label3D position={[PX, T + PERI.yCeil + 0.06, PZ]} title="Periskop kardus" sub="putar tombol cermin" small color="#059669" />
      <Label3D position={[BOAT[0], T + SEA.h + 0.3, BOAT[2]]} title="Kapal di laut" small color="#0284c7" />
      <Label3D position={[eyePos[0] - 0.02, eyePos[1] + 0.06, eyePos[2]]} title="Mata" small side="left" color="#2563eb" />
      <PaperTag text="Rakit Periskop" color="#bbf7d0" position={[-0.3, T, 0.4]} rotation={[0, 0.06, 0]} width={0.28} />
    </group>
  );
};
