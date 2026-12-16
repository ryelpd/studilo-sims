import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { Label3D } from '../../Label3D';
import { useBayangan } from '../../../../store/bayanganStore';
import { useUi } from '../../../../store/uiStore';
import { fmtHour, POLE_H, sunDirection, sunWords } from '../../../../science/bayangan';
import { sunAt } from '../../../../science/optics';

/* ============================================================================
 * Sub-Lab 2A exp 2 — Matahari Pagi–Siang–Sore: a school yard (grass) with a
 * Merah-Putih flag pole, a tree and a paper compass rose. The sun runs over
 * an arc from Timur (+X) to Barat (−X); a real directional light from the sun
 * casts the pole's shadow (tight shadow camera). The classroom key light is
 * muted while the yard is shown so there is only one sun.
 * ========================================================================== */

const SUN_R = 3.1;

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const skyFrag = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform vec3 uGlow;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(uHorizon, uTop, pow(h, 0.55));
    float s = max(dot(d, normalize(uSunDir)), 0.0);
    c += uGlow * (pow(s, 24.0) * 0.6 + pow(s, 4.0) * 0.18);
    gl_FragColor = vec4(c, 1.0);
  }
`;

/** Gradient sky dome that warms up in the morning and afternoon. */
const Sky: React.FC<{ hour: number }> = ({ hour }) => {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uGlow: { value: new THREE.Color() } }), []);
  const elev = sunAt(hour).elevation;
  const dir = sunDirection(hour);
  useFrame(() => {
    const u = mat.current?.uniforms;
    if (!u) return;
    const warm = THREE.MathUtils.clamp(1 - (elev - 8) / 40, 0, 1);
    u.uTop.value.set('#5aa9ea').lerp(new THREE.Color('#7f9fd6'), warm * 0.5);
    u.uHorizon.value.set('#e3f2ff').lerp(new THREE.Color('#ffd7a8'), warm);
    u.uGlow.value.set('#fff3c4').lerp(new THREE.Color('#ffb066'), warm);
    u.uSunDir.value.set(...dir);
  });
  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[38, 32, 16]} />
      <shaderMaterial ref={mat} vertexShader={skyVert} fragmentShader={skyFrag} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} />
    </mesh>
  );
};

function compassTexture() {
  return canvasTexture(1024, 1024, (c, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    c.fillStyle = '#ece6d8';
    c.beginPath();
    c.arc(cx, cy, w * 0.49, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#7c3aed';
    c.lineWidth = 10;
    c.beginPath();
    c.arc(cx, cy, w * 0.46, 0, Math.PI * 2);
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = '#a78bfa';
    c.beginPath();
    c.arc(cx, cy, w * 0.3, 0, Math.PI * 2);
    c.stroke();
    // tick marks
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r0 = w * (i % 4 === 0 ? 0.36 : 0.41);
      c.lineWidth = i % 4 === 0 ? 6 : 3;
      c.strokeStyle = '#475569';
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.lineTo(cx + Math.cos(a) * w * 0.455, cy + Math.sin(a) * w * 0.455);
      c.stroke();
    }
    // canvas: up = Utara (−Z), right = Timur (+X)
    const words: Array<[string, number, string]> = [
      ['UTARA', -Math.PI / 2, '#2563eb'],
      ['TIMUR', 0, '#ea580c'],
      ['SELATAN', Math.PI / 2, '#16a34a'],
      ['BARAT', Math.PI, '#db2777'],
    ];
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (const [t, a, col] of words) {
      c.save();
      c.translate(cx + Math.cos(a) * w * 0.385, cy + Math.sin(a) * w * 0.385);
      c.rotate(a + Math.PI / 2);
      c.fillStyle = col;
      c.font = `800 ${w * 0.062}px ${FONT}`;
      c.fillText(t, 0, 0);
      c.restore();
    }
  });
}

/** Paper compass rose lying on the grass, centred on the pole. */
const Compass: React.FC = () => {
  const tex = useMemo(() => compassTexture(), []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
      <circleGeometry args={[0.95, 64]} />
      <meshStandardMaterial map={tex} roughness={0.92} transparent alphaTest={0.5} />
    </mesh>
  );
};

/** Flag pole with the Merah Putih on a concrete base. */
const FlagPole: React.FC = () => (
  <group>
    <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.16, 0.19, 0.1, 32]} />
      <PbrMaterial tex="painted_wood" color="#d6d3d1" roughness={0.8} />
    </mesh>
    <mesh position={[0, POLE_H / 2, 0]} castShadow>
      <cylinderGeometry args={[0.032, 0.038, POLE_H, 20]} />
      <PbrMaterial tex="flashlight_metal" color="#f1f5f9" metalness={0.75} roughness={0.3} />
    </mesh>
    <mesh position={[0, POLE_H + 0.03, 0]} castShadow>
      <sphereGeometry args={[0.04, 20, 14]} />
      <meshStandardMaterial color="#f5c542" metalness={0.9} roughness={0.25} />
    </mesh>
    {/* flag: red over white, slightly waving */}
    {[
      ['#e11d2a', POLE_H - 0.07],
      ['#ffffff', POLE_H - 0.19],
    ].map(([col, y]) => (
      <mesh key={col as string} position={[0.2, y as number, 0]} rotation={[0, -0.18, 0]} castShadow>
        <planeGeometry args={[0.36, 0.12, 8, 1]} />
        <PbrMaterial tex="construction_paper" color={col as string} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
    ))}
  </group>
);

const Tree: React.FC<{ position: THREE.Vector3Tuple; scale?: number }> = ({ position, scale = 1 }) => (
  <group position={position} scale={scale}>
    <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[0.07, 0.11, 1.2, 14]} />
      <PbrMaterial tex="rough_wood" repeat={[1, 2]} color="#8b5a2b" roughness={0.9} />
    </mesh>
    {(
      [
        [0, 1.45, 0, 0.55],
        [0.35, 1.3, 0.12, 0.4],
        [-0.33, 1.32, -0.05, 0.42],
        [0.05, 1.8, -0.05, 0.42],
        [0.0, 1.35, 0.32, 0.36],
      ] as const
    ).map(([x, y, z, r], i) => (
      <mesh key={i} position={[x, y, z]} castShadow receiveShadow>
        <sphereGeometry args={[r, 28, 18]} />
        <PbrMaterial tex="leaf_surface" repeat={[2, 2]} color={i % 2 ? '#4ade80' : '#22c55e'} roughness={0.7} />
      </mesh>
    ))}
  </group>
);

const Fence: React.FC = () => (
  <group position={[0, 0, -2.6]}>
    <mesh position={[0, 0.32, 0]} castShadow>
      <boxGeometry args={[6.4, 0.05, 0.03]} />
      <PbrMaterial tex="painted_wood" color="#f8fafc" roughness={0.5} />
    </mesh>
    {Array.from({ length: 21 }, (_, i) => (
      <mesh key={i} position={[-3.2 + i * 0.32, 0.25, 0.02]} castShadow>
        <boxGeometry args={[0.07, 0.5, 0.02]} />
        <PbrMaterial tex="painted_wood" color={i % 2 ? '#fde68a' : '#bfdbfe'} roughness={0.5} />
      </mesh>
    ))}
  </group>
);

/** Red-white surveyor tape laid beside the pole's shadow, with a peg at the shadow tip. */
const MeasureTape: React.FC<{ hour: number }> = ({ hour }) => {
  const tex = useMemo(() => {
    const t = canvasTexture(8, 64, (c, w, h) => {
      c.fillStyle = '#ef4444';
      c.fillRect(0, 0, w, h / 2);
      c.fillStyle = '#fafafa';
      c.fillRect(0, h / 2, w, h / 2);
    });
    t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter;
    return t;
  }, []);
  const d = sunDirection(hour);
  const hl = Math.hypot(d[0], d[2]) || 1;
  const ux = -d[0] / hl;
  const uz = -d[2] / hl;
  const len = Math.min(sunWords(hour).length, 4.2);
  const rot = Math.atan2(ux, uz);
  useEffect(() => {
    tex.repeat.set(1, len / 0.5);
    tex.needsUpdate = true;
  }, [tex, len]);
  if (len < 0.08) return null;
  // tape runs from the base rim to the tip, 12 cm to the side of the shadow
  const side: [number, number] = [uz * 0.12, -ux * 0.12];
  const start = 0.2;
  const mid = (start + len) / 2;
  return (
    <group>
      {len > start + 0.05 && (
        <mesh position={[ux * mid + side[0], 0.016, uz * mid + side[1]]} rotation={[-Math.PI / 2, 0, rot]} receiveShadow>
          <planeGeometry args={[0.05, len - start]} />
          <meshStandardMaterial map={tex} roughness={0.6} />
        </mesh>
      )}
      <group position={[ux * len, 0, uz * len]}>
        <mesh position={[0, 0.08, 0]} castShadow>
          <cylinderGeometry args={[0.012, 0.004, 0.16, 10]} />
          <PbrMaterial tex="painted_wood" color="#7c3aed" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.17, 0]} castShadow>
          <sphereGeometry args={[0.03, 16, 12]} />
          <PbrMaterial tex="toy_plastic" color="#facc15" roughness={0.3} clearcoat={0.7} />
        </mesh>
      </group>
    </group>
  );
};

/** The sun: glowing disc on the dashed day arc + the real directional light. */
const Sun: React.FC<{ hour: number }> = ({ hour }) => {
  const light = useRef<THREE.DirectionalLight>(null);
  const high = useUi((s) => s.quality) === 'high';
  const dir = sunDirection(hour);
  const elev = sunAt(hour).elevation;
  const warm = THREE.MathUtils.clamp(1 - (elev - 8) / 40, 0, 1);
  const col = useMemo(() => new THREE.Color('#fff4dc').lerp(new THREE.Color('#ffae5c'), warm), [warm]);
  const pos: THREE.Vector3Tuple = [dir[0] * SUN_R, dir[1] * SUN_R, dir[2] * SUN_R];
  const arc = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let h = 6; h <= 18.001; h += 0.25) {
      const d = sunDirection(h);
      pts.push(new THREE.Vector3(d[0] * SUN_R, d[1] * SUN_R, d[2] * SUN_R));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, []);
  const marks = useMemo(() => [6, 9, 12, 15, 18].map((h) => ({ h, d: sunDirection(h) })), []);
  useLayoutEffect(() => {
    const l = light.current;
    if (!l) return;
    l.target.position.set(0, 0, 0);
    l.target.updateMatrixWorld();
  }, []);
  return (
    <>
      <directionalLight
        ref={light}
        position={[dir[0] * 8, dir[1] * 8, dir[2] * 8]}
        color={col}
        intensity={2.5 + 0.7 * Math.min(1, elev / 40)}
        castShadow
        shadow-mapSize-width={high ? 2048 : 1024}
        shadow-mapSize-height={high ? 2048 : 1024}
        shadow-camera-left={-3.2}
        shadow-camera-right={3.2}
        shadow-camera-top={3.2}
        shadow-camera-bottom={-3.2}
        shadow-camera-near={0.5}
        shadow-camera-far={18}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <mesh>
        <tubeGeometry args={[arc, 96, 0.012, 6, false]} />
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.55} toneMapped={false} />
      </mesh>
      {marks.map(({ h, d }) => (
        <mesh key={h} position={[d[0] * SUN_R, d[1] * SUN_R, d[2] * SUN_R]}>
          <sphereGeometry args={[0.035, 12, 8]} />
          <meshBasicMaterial color="#fbbf24" toneMapped={false} />
        </mesh>
      ))}
      <group position={pos}>
        <mesh>
          <sphereGeometry args={[0.2, 32, 20]} />
          <meshBasicMaterial color={new THREE.Color('#ffc21a').lerp(new THREE.Color('#ff7a1a'), warm).multiplyScalar(1.5)} toneMapped={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.32, 24, 16]} />
          <meshBasicMaterial color={new THREE.Color('#ffd23f').lerp(new THREE.Color('#ff9a3c'), warm)} transparent opacity={0.3} depthWrite={false} toneMapped={false} />
        </mesh>
        <Label3D position={[0, 0.42, 0]} title={`Matahari ${fmtHour(hour)}`} small side="center" color="#d97706" />
      </group>
    </>
  );
};

/** Mutes the classroom key light (and its shadow) while the yard is shown. */
function useOnlyOneSun(mine: React.RefObject<THREE.Group | null>) {
  const scene = useThree((s) => s.scene);
  const key = useRef<THREE.DirectionalLight | null>(null);
  useEffect(() => {
    let found: THREE.DirectionalLight | null = null;
    scene.traverse((o) => {
      if (found || !(o instanceof THREE.DirectionalLight)) return;
      let p: THREE.Object3D | null = o;
      while (p && p !== mine.current) p = p.parent;
      if (!p && o.castShadow) found = o;
    });
    key.current = found;
    const k = found as THREE.DirectionalLight | null;
    if (k) k.castShadow = false;
    return () => {
      if (k) k.castShadow = true;
    };
  }, [scene, mine]);
  useFrame(() => {
    if (key.current) key.current.intensity = 0;
    // softer sky fill outdoors so the sun's shadows read clearly
    scene.environmentIntensity *= 0.42;
  });
}

export const SunYard: React.FC = () => {
  const hour = useBayangan((s) => s.hour);
  const group = useRef<THREE.Group>(null);
  useOnlyOneSun(group);
  const w = sunWords(hour);
  const d = sunDirection(hour);
  const hl = Math.hypot(d[0], d[2]) || 1;
  const len = Math.min(w.length, 4.2);
  const tip: THREE.Vector3Tuple = [(-d[0] / hl) * len, 0.05, (-d[2] / hl) * len];
  return (
    <group ref={group}>
      <Sky hour={hour} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]} receiveShadow>
        <circleGeometry args={[14, 72]} />
        <PbrMaterial tex="grass" repeat={[14, 14]} roughness={0.95} normalScale={0.6} />
      </mesh>
      <Compass />
      <FlagPole />
      <Tree position={[-2.5, 0, -1.7]} scale={0.85} />
      <Tree position={[0.9, 0, -2.25]} scale={0.7} />
      <Fence />
      <Sun hour={hour} />
      <Label3D position={[3.1, 0.15, 0.2]} title="Timur" small side="center" color="#ea580c" />
      <Label3D position={[-3.1, 0.15, 0.2]} title="Barat" small side="center" color="#db2777" />
      <MeasureTape hour={hour} />
      {w.length > 0.35 && <Label3D position={tip} title="Ujung bayangan" sub={`± ${Math.round(w.length * 100)} cm`} small side="center" color="#7c3aed" />}
    </group>
  );
};
