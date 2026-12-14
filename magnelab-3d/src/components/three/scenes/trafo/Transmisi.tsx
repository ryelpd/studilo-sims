import React, { useMemo, useRef } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFrame, type ThreeElements } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SceneCamera } from '../../Viewport';
import { Label3D } from '../../Label3D';
import { PbrMaterial } from '../../textures';
import { OKABE } from '../../kit/colors';
import { useUi } from '../../../../store/uiStore';
import { useTrafo } from '../../../../store/trafoStore';
import { fmt, fmtUnit, transmission } from '../../../../science/trafo';
import { AcClock, LaminatedCore, Winding } from './parts';

/* ============================================================================
 * 4B · Kasus 1 — Jaringan transmisi PLN (maket diorama):
 * pembangkit (PLTU + generator 11 kV) → trafo step-up di gardu induk → SUTET
 * (menara rangka baja, 4 konduktor) → trafo step-down → rumah 220 V.
 * The line current I = P/V drives the number/speed of the current beads and
 * the line heating P_hilang = I²R glows the conductors red (and they sag).
 * ========================================================================== */

const TOP = 0.3;
const TOWERS = [-2.3, 0.15, 2.6];
const GANTRY_A = -3.85;
const GANTRY_B = 4.05;
const PHASES: Array<[number, number]> = [
  [1.95, -0.62],
  [1.95, 0.62],
  [2.3, -0.48],
  [2.3, 0.48],
];

/* ---------------------------- geometry helpers ---------------------------- */

const UP = new THREE.Vector3(0, 1, 0);
function strut(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 5, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

function towerGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  const H = 2.62;
  const hw = (y: number) => 0.36 - (0.27 * y) / H;
  const levels = [0, 0.32, 0.62, 0.9, 1.16, 1.4, 1.62, 1.82, 1.95, 2.12, 2.3, 2.45, H];
  const corner = (y: number, sx: number, sz: number) => V(sx * hw(y), y, sz * hw(y));
  const C: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (const [sx, sz] of C) parts.push(strut(corner(0, sx, sz), corner(H, sx, sz), 0.022));
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i];
    const y1 = levels[i + 1];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = C[k];
      const [bx, bz] = C[(k + 1) % 4];
      parts.push(strut(corner(y1, ax, az), corner(y1, bx, bz), 0.009));
      parts.push(strut(corner(y0, ax, az), corner(y1, bx, bz), 0.007));
      parts.push(strut(corner(y0, bx, bz), corner(y1, ax, az), 0.007));
    }
  }
  // cross-arms (along Z) at the two phase levels + earth-wire peak
  for (const [y, reach] of [
    [1.95, 0.66],
    [2.3, 0.52],
  ] as Array<[number, number]>) {
    for (const s of [-1, 1]) {
      parts.push(strut(V(-hw(y), y, s * hw(y)), V(0, y, s * reach), 0.012));
      parts.push(strut(V(hw(y), y, s * hw(y)), V(0, y, s * reach), 0.012));
      parts.push(strut(V(-hw(y + 0.14), y + 0.14, s * hw(y + 0.14)), V(0, y, s * reach), 0.008));
      parts.push(strut(V(hw(y + 0.14), y + 0.14, s * hw(y + 0.14)), V(0, y, s * reach), 0.008));
    }
  }
  for (const [sx, sz] of C) parts.push(strut(corner(H, sx, sz), V(0, H + 0.22, 0), 0.01));
  // concrete footings
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

function insulatorGeometry(points: THREE.Vector3[]) {
  const parts: THREE.BufferGeometry[] = [];
  for (const p of points) {
    for (let i = 0; i < 5; i++) {
      const d = new THREE.CylinderGeometry(0.03, 0.03, 0.012, 14);
      d.translate(p.x, p.y + 0.02 + i * 0.026, p.z);
      parts.push(d);
    }
    const rod = new THREE.CylinderGeometry(0.006, 0.006, 0.15, 6);
    rod.translate(p.x, p.y + 0.075, p.z);
    parts.push(rod);
  }
  const g = mergeGeometries(parts);
  parts.forEach((x) => x.dispose());
  return g;
}

/** sagging conductor between a and b (catenary-like parabola) */
function span(a: THREE.Vector3, b: THREE.Vector3, sag: number, n = 18) {
  const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push(a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)));
  }
  return out;
}

/* ---------------------------- substation parts ---------------------------- */

/** Oil-filled power transformer: grey tank, radiators, porcelain bushings. X-ray shows core & coils. */
export const PowerTransformer: React.FC<{ xray?: boolean; scale?: number; ratioLabel?: string } & ThreeElements['group']> = ({ xray = false, ...rest }) => {
  const fins = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1])
      for (let i = 0; i < 7; i++) {
        const f = new THREE.BoxGeometry(0.012, 0.42, 0.14);
        f.translate(-0.24 + i * 0.08, 0.32, s * 0.3);
        parts.push(f);
      }
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return g;
  }, []);
  const bushing = useMemo(() => {
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(0.045, 0)];
    for (let i = 0; i < 6; i++) {
      const y = 0.03 + i * 0.05;
      pts.push(new THREE.Vector2(0.032, y), new THREE.Vector2(0.06, y + 0.012), new THREE.Vector2(0.032, y + 0.03));
    }
    pts.push(new THREE.Vector2(0.025, 0.34), new THREE.Vector2(0, 0.35));
    return new THREE.LatheGeometry(pts, 20);
  }, []);
  return (
    <group {...rest}>
      <RoundedBox args={[0.7, 0.56, 0.44]} radius={0.03} smoothness={2} position={[0, 0.32, 0]} castShadow={!xray} receiveShadow>
        <PbrMaterial tex="aluminum" color="#c9d3cd" metalness={0.35} roughness={0.5} clearcoat={0.5} transparent={xray} opacity={xray ? 0.18 : 1} depthWrite={!xray} />
      </RoundedBox>
      <mesh geometry={fins} castShadow>
        <PbrMaterial tex="aluminum" color="#aab3ae" metalness={0.7} roughness={0.45} />
      </mesh>
      {/* conservator */}
      <mesh position={[0.05, 0.72, -0.12]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.48, 20]} />
        <PbrMaterial tex="aluminum" color="#c9d3cd" metalness={0.35} roughness={0.5} />
      </mesh>
      {[-0.2, 0, 0.2].map((x) => (
        <mesh key={x} geometry={bushing} position={[x, 0.6, 0.08]} castShadow>
          <meshPhysicalMaterial color="#7c4a2d" roughness={0.18} clearcoat={1} clearcoatRoughness={0.05} />
        </mesh>
      ))}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[0.86, 0.04, 0.6]} />
        <PbrMaterial tex="concrete" repeat={[0.6, 0.4]} roughness={0.9} />
      </mesh>
      {xray && (
        <group position={[0, 0.08, 0]}>
          <LaminatedCore w={0.5} h={0.42} d={0.12} t={0.09} plates={8} />
          <Winding turns={200} height={0.22} rIn={0.075} rOut={0.1} div={20} position={[-0.205, 0.21, 0]} flange={false} current={0.8} phase="cos" />
          <Winding turns={800} height={0.22} rIn={0.075} rOut={0.1} div={20} position={[0.205, 0.21, 0]} flange={false} current={0.5} phase="cos" />
        </group>
      )}
    </group>
  );
};

/** Steel portal gantry carrying the 4 phases at a substation. */
const Gantry: React.FC<ThreeElements['group']> = (props) => {
  const geom = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (const z of [-0.72, 0.72]) {
      parts.push(strut(V(0, 0, z), V(0, 2.4, z), 0.03));
    }
    parts.push(strut(V(0, 1.95, -0.76), V(0, 1.95, 0.76), 0.022));
    parts.push(strut(V(0, 2.3, -0.76), V(0, 2.3, 0.76), 0.022));
    for (const y of [0.6, 1.2]) parts.push(strut(V(0, y, -0.72), V(0, y + 0.6, 0.72), 0.008));
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return g;
  }, []);
  return (
    <group {...props}>
      <mesh geometry={geom} castShadow>
        <PbrMaterial tex="aluminum" color="#c7cdd3" metalness={0.85} roughness={0.38} />
      </mesh>
    </group>
  );
};

const House: React.FC<{ glow: number; w?: number; d?: number; roofColor?: string } & ThreeElements['group']> = ({ glow, w = 0.62, d = 0.5, roofColor = '#ffffff', ...rest }) => {
  const roof = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2 - 0.06, 0);
    s.lineTo(0, 0.26);
    s.lineTo(w / 2 + 0.06, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.1, bevelEnabled: false });
    g.translate(0, 0, -(d + 0.1) / 2);
    return g;
  }, [w, d]);
  return (
    <group {...rest}>
      <RoundedBox args={[w, 0.36, d]} radius={0.01} smoothness={2} position={[0, 0.18, 0]} castShadow receiveShadow>
        <PbrMaterial tex="concrete" repeat={[0.5, 0.3]} color="#fff4e2" roughness={0.85} />
      </RoundedBox>
      <mesh geometry={roof} position={[0, 0.36, 0]} castShadow receiveShadow>
        <PbrMaterial tex="trafo_roof_tile" repeat={[1.2, 0.8]} color={roofColor} roughness={0.7} />
      </mesh>
      {[-0.16, 0.16].map((x) => (
        <mesh key={x} position={[x, 0.2, d / 2 + 0.002]}>
          <planeGeometry args={[0.12, 0.11]} />
          <meshStandardMaterial color="#1e293b" emissive="#ffc46b" emissiveIntensity={glow * 2.2} roughness={0.2} />
        </mesh>
      ))}
      <mesh position={[0, 0.1, d / 2 + 0.002]}>
        <planeGeometry args={[0.1, 0.2]} />
        <PbrMaterial tex="wood_base" color="#8a5a3a" roughness={0.6} />
      </mesh>
    </group>
  );
};

const PowerPlant: React.FC<ThreeElements['group']> = (props) => {
  const tower = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const y = (i / 16) * 1.25;
      const r = 0.3 + 0.22 * Math.pow((y - 0.85) / 0.85, 2);
      pts.push(new THREE.Vector2(r, y));
    }
    return new THREE.LatheGeometry(pts, 40);
  }, []);
  const steam = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = steam.current;
    if (!g) return;
    g.children.forEach((c, i) => {
      const t = (clock.elapsedTime * 0.25 + i / g.children.length) % 1;
      c.position.y = 1.3 + t * 0.9;
      c.scale.setScalar(0.18 + t * 0.35);
      ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.55 * (1 - t);
    });
  });
  return (
    <group {...props}>
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[2.1, 0.04, 1.9]} />
        <PbrMaterial tex="concrete" repeat={[1.4, 1.2]} roughness={0.9} />
      </mesh>
      <RoundedBox args={[1.0, 0.7, 0.8]} radius={0.02} smoothness={2} position={[0.35, 0.39, 0.35]} castShadow receiveShadow>
        <PbrMaterial tex="concrete" repeat={[0.8, 0.5]} color="#e8edf1" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[1.04, 0.08, 0.84]} radius={0.01} smoothness={2} position={[0.35, 0.76, 0.35]} castShadow>
        <PbrMaterial tex="aluminum" color="#5b6b7a" metalness={0.6} roughness={0.5} />
      </RoundedBox>
      {/* window band */}
      <mesh position={[0.35, 0.45, 0.752]}>
        <planeGeometry args={[0.86, 0.12]} />
        <meshPhysicalMaterial color="#334155" roughness={0.08} metalness={0.2} clearcoat={1} />
      </mesh>
      {/* chimney with red-white bands */}
      <mesh position={[0.65, 1.15, -0.45]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 2.2, 24]} />
        <PbrMaterial tex="concrete" repeat={[0.5, 2]} color="#f1f5f9" roughness={0.8} />
      </mesh>
      {[1.9, 2.15].map((y) => (
        <mesh key={y} position={[0.65, y, -0.45]}>
          <cylinderGeometry args={[0.078, 0.08, 0.1, 24]} />
          <meshStandardMaterial color="#c2410c" roughness={0.6} />
        </mesh>
      ))}
      <mesh geometry={tower} position={[-0.45, 0.04, -0.25]} castShadow receiveShadow>
        <PbrMaterial tex="concrete" repeat={[2, 1]} color="#e2e6ea" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <group ref={steam} position={[-0.45, 0, -0.25]}>
        {Array.from({ length: 5 }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshStandardMaterial color="#ffffff" transparent opacity={0.4} roughness={1} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

const DistWire: React.FC<{ points: Array<[number, number, number]> }> = ({ points }) => {
  const key = JSON.stringify(points);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), 24, 0.006, 5, false), [key]);
  return (
    <mesh geometry={g}>
      <meshStandardMaterial color="#1f2937" roughness={0.5} />
    </mesh>
  );
};

/* -------------------------------- scene ----------------------------------- */

export const TransmisiDiorama: React.FC = () => {
  const tx = useTrafo((s) => s.tx);
  const fieldLines = useUi((u) => u.fieldLines);
  const xray = useUi((u) => u.xray);
  const r = transmission({ P: tx.P_kW * 1e3, V: tx.V_kV * 1e3, R: tx.R, Vgen: tx.Vgen_kV * 1e3 });
  const heat = Math.sqrt(r.lossFrac);
  const sagK = 1 + r.lossFrac * 1.6;

  const towerGeom = useMemo(() => towerGeometry(), []);
  const { conductorGeom, curves, insGeom } = useMemo(() => {
    const curves: THREE.CatmullRomCurve3[] = [];
    const tubes: THREE.BufferGeometry[] = [];
    const tips: THREE.Vector3[] = [];
    const xs = [GANTRY_A, ...TOWERS, GANTRY_B];
    for (const [y, z] of PHASES) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < xs.length - 1; i++) {
        const insA = i > 0 ? 0.15 : 0;
        const insB = i + 1 < xs.length - 1 ? 0.15 : 0;
        const a = V(xs[i], TOP + y - insA, z);
        const b = V(xs[i + 1], TOP + y - insB, z);
        const sp = span(a, b, 0.22 * sagK * (Math.abs(b.x - a.x) / 2.4));
        pts.push(...(i ? sp.slice(1) : sp));
      }
      const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      curves.push(c);
      tubes.push(new THREE.TubeGeometry(c, 260, 0.011, 6, false));
    }
    for (const x of TOWERS) for (const [y, z] of PHASES) tips.push(V(x, TOP + y - 0.15, z * (z > 0 ? 1 : 1)));
    const conductorGeom = mergeGeometries(tubes);
    tubes.forEach((t) => t.dispose());
    return { conductorGeom, curves, insGeom: insulatorGeometry(tips) };
  }, [sagK]);

  // current beads
  const nPer = Math.round(THREE.MathUtils.clamp(Math.sqrt(r.I) * 2.2, 2, 26));
  const speed = 0.012 + 0.0035 * Math.sqrt(r.I);
  const beads = useRef<THREE.InstancedMesh>(null);
  const st = useRef({ u: 0 });
  const m = useMemo(() => new THREE.Matrix4(), []);
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    st.current.u = (st.current.u + Math.min(dt, 0.05) * speed) % 1;
    const im = beads.current;
    if (!im) return;
    let k = 0;
    curves.forEach((c, ci) => {
      for (let i = 0; i < nPer; i++) {
        const u = (st.current.u + i / nPer + ci * 0.13) % 1;
        c.getPointAt(u, p);
        m.makeTranslation(p.x, p.y, p.z);
        im.setMatrixAt(k++, m);
      }
    });
    im.count = k;
    im.instanceMatrix.needsUpdate = true;
  });

  const midX = (TOWERS[0] + TOWERS[1]) / 2;
  const homeGlow = THREE.MathUtils.clamp(1 - r.lossFrac * 1.4, 0.05, 1);
  return (
    <>
      <SceneCamera target={[0.45, 1.2, 0.2]} dir={[0.06, 0.42, 1]} fit={[15.4, 4.6]} minDistance={4} maxDistance={40} />
      <AcClock />
      {/* maket plinth */}
      <RoundedBox args={[14.4, 0.3, 4.6]} radius={0.04} smoothness={3} position={[0.4, 0.15, 0]} castShadow receiveShadow>
        <PbrMaterial tex="wood_base" repeat={[6, 2]} roughness={0.55} clearcoat={0.4} />
      </RoundedBox>
      <mesh position={[0.4, TOP + 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14.2, 4.4]} />
        <PbrMaterial tex="grass" repeat={[9, 2.8]} roughness={0.95} color="#cfe8b8" />
      </mesh>
      {/* road */}
      <mesh position={[0.4, TOP + 0.006, 1.55]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14.2, 0.5]} />
        <PbrMaterial tex="concrete" repeat={[14, 0.5]} color="#b8bec5" roughness={0.9} />
      </mesh>

      <PowerPlant position={[-5.6, TOP, -0.3]} />
      {/* generator → step-up */}
      <PowerTransformer position={[-4.45, TOP, 0.55]} xray={xray} />
      <Gantry position={[GANTRY_A, TOP, 0]} />
      {TOWERS.map((x) => (
        <group key={x} position={[x, TOP, 0]}>
          <mesh geometry={towerGeom} castShadow>
            <PbrMaterial tex="aluminum" color="#d2d7dc" metalness={0.85} roughness={0.36} />
          </mesh>
          {[-1, 1].map((sx) =>
            [-1, 1].map((sz) => (
              <mesh key={`${sx}${sz}`} position={[sx * 0.36, 0.04, sz * 0.36]} receiveShadow>
                <boxGeometry args={[0.16, 0.08, 0.16]} />
                <PbrMaterial tex="concrete" roughness={0.9} />
              </mesh>
            )),
          )}
        </group>
      ))}
      <mesh geometry={insGeom} castShadow>
        <meshPhysicalMaterial color="#6d8f7a" roughness={0.12} clearcoat={1} transmission={0} />
      </mesh>
      <mesh geometry={conductorGeom} castShadow>
        <meshStandardMaterial color="#9aa1a8" metalness={0.85} roughness={0.35} emissive="#ff3b0a" emissiveIntensity={heat * 2.4} />
      </mesh>
      {fieldLines && (
        <instancedMesh ref={beads} args={[undefined, undefined, 4 * 26]} frustumCulled={false} renderOrder={12}>
          <sphereGeometry args={[0.032, 10, 8]} />
          <meshBasicMaterial color={OKABE.I} toneMapped={false} />
        </instancedMesh>
      )}
      <Gantry position={[GANTRY_B, TOP, 0]} />
      <PowerTransformer position={[4.6, TOP, 0.55]} xray={xray} />

      {/* distribution to houses */}
      <group position={[5.3, TOP, 0]}>
        <mesh position={[0.25, 0.65, -0.55]} castShadow>
          <cylinderGeometry args={[0.025, 0.035, 1.3, 12]} />
          <PbrMaterial tex="concrete" color="#d6d3cd" roughness={0.8} />
        </mesh>
        <mesh position={[0.25, 1.05, -0.55]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 0.16, 16]} />
          <PbrMaterial tex="steel" color="#9aa3a0" metalness={0.6} roughness={0.5} />
        </mesh>
        <DistWire points={[[-0.7, 0.62, 0.63], [-0.2, 0.95, 0.0], [0.25, 1.08, -0.55]]} />
        <DistWire points={[[0.25, 1.08, -0.55], [0.1, 0.75, -0.1], [0.05, 0.5, 0.25]]} />
        <DistWire points={[[0.25, 1.08, -0.55], [0.6, 0.8, -0.65], [0.85, 0.5, -0.75]]} />
        <DistWire points={[[0.25, 1.08, -0.55], [0.7, 0.8, 0.0], [0.95, 0.48, 0.6]]} />
        <House position={[0.05, 0, 0.25]} glow={homeGlow} />
        <House position={[0.85, 0, -0.75]} glow={homeGlow} rotation={[0, -0.3, 0]} />
        <House position={[0.95, 0, 0.6]} glow={homeGlow} w={0.5} rotation={[0, -0.15, 0]} />
      </group>

      {/* labels */}
      <Label3D position={[-5.6, TOP + 2.55, -0.6]} side="center" color="#334155" title="Pembangkit" sub={`generator ${fmt(tx.Vgen_kV)} kV`} />
      <Label3D position={[-4.45, TOP + 1.05, 0.55]} side="left" color="#b45309" title={tx.V_kV > tx.Vgen_kV ? 'Trafo step-up' : tx.V_kV < tx.Vgen_kV ? 'Trafo (menurunkan!)' : 'Tanpa trafo (1:1)'} sub={`${fmt(tx.Vgen_kV)} kV → ${fmt(tx.V_kV)} kV`} />
      <Label3D position={[midX, TOP + 2.95, 0]} side="center" color="#b45309" title={`Saluran ${fmt(tx.V_kV)} kV · I = ${fmtUnit(r.I, 'A')}`} sub={`P hilang = I²R = ${fmtUnit(r.Ploss, 'W')} (${fmt(r.lossFrac * 100, 3)}%)`} />
      <Label3D position={[4.6, TOP + 2.75, 0.55]} side="center" color="#1d4ed8" title="Trafo step-down" sub={`${fmt(tx.V_kV)} kV → 220 V`} />
      <Label3D position={[5.95, TOP + 1.25, 0.1]} side="center" small color="#15803d" title="Rumah 220 V" sub={`diterima ≈ ${fmtUnit(r.Pdelivered, 'W')}`} />
      {r.lossFrac > 0.05 && <Label3D position={[TOWERS[2] - 1.2, TOP + 1.2, 0.8]} side="center" small color="#b91c1c" title="Kabel memanas!" sub="arus terlalu besar" />}
    </>
  );
};
