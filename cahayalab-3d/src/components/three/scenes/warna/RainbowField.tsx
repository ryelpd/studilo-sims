import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { PbrMaterial } from '../../textures';
import { Beam, BeamPath } from '../../kit/light';
import { Label3D } from '../../Label3D';
import { useUi } from '../../../../store/uiStore';
import { useWarna } from '../../../../store/warnaStore';
import { RAINBOW_DEG, SPECTRUM, type V2 } from '../../../../science/optics';
import { traceDrop, waterIndex } from '../../../../science/warna';

/* ============================================================================
 * 3A · Pelangi Alami — outdoor lawn. A child stands with the Sun low behind
 * her; when it rains in front of her and the Sun shines, a rainbow appears
 * opposite the Sun: the 7 colours sit on a cone of ~40–42° around the
 * anti-solar point (RAINBOW_DEG), centred on her eyes. A magnified raindrop
 * on a post shows one drop working like a tiny prism.
 * ========================================================================== */

/** observer's eyes (the rainbow cone is centred here) */
const EYE = new THREE.Vector3(0, 1.2, 0);
const SUN_EL = THREE.MathUtils.degToRad(21);
const SUN_AZ = THREE.MathUtils.degToRad(14);
/** direction from the observer to the Sun (behind her, low) */
const SUN_DIR = new THREE.Vector3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), Math.cos(SUN_AZ) * Math.cos(SUN_EL)).normalize();
const ANTI = SUN_DIR.clone().negate();
const BOW_D = 9;

/* ------------------------------------------------------------------- sky */

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const skyFrag = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  varying vec3 vDir;
  void main() {
    float h = vDir.y;
    vec3 c = h > 0.0 ? mix(uHorizon, uTop, pow(smoothstep(0.0, 0.75, h), 0.8)) : mix(uHorizon, uGround, smoothstep(0.0, -0.2, h));
    gl_FragColor = vec4(c, 1.0);
  }
`;

const Sky: React.FC<{ rain: boolean; sun: boolean }> = ({ rain, sun }) => {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTop: { value: new THREE.Color('#3f8fe0') }, uHorizon: { value: new THREE.Color('#cfe6f7') }, uGround: { value: new THREE.Color('#a9c48a') } }), []);
  const goal = useMemo(() => ({ top: new THREE.Color(), hor: new THREE.Color() }), []);
  useFrame((_, dt) => {
    const u = mat.current?.uniforms;
    if (!u) return;
    if (rain && !sun) {
      goal.top.set('#6b7686');
      goal.hor.set('#b9c0c9');
    } else if (rain) {
      goal.top.set('#5a86b8');
      goal.hor.set('#d3dee8');
    } else if (sun) {
      goal.top.set('#3f8fe0');
      goal.hor.set('#d4ebfa');
    } else {
      goal.top.set('#8f9cab');
      goal.hor.set('#d5dae0');
    }
    const k = 1 - Math.exp(-dt * 2.5);
    u.uTop.value.lerp(goal.top, k);
    u.uHorizon.value.lerp(goal.hor, k);
  });
  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[95, 32, 16]} />
      <shaderMaterial ref={mat} vertexShader={skyVert} fragmentShader={skyFrag} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  );
};

/* --------------------------------------------------------------- rainbow */

const bowVert = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const bowFrag = /* glsl */ `
  uniform vec3 uEye;
  uniform vec3 uAnti;
  uniform float uOpacity;
  uniform float uInner;
  uniform float uOuter;
  uniform vec3 uCols[7];
  varying vec3 vWorld;
  vec3 ramp(float t) {
    // t: 0 = violet (inner) … 1 = red (outer)
    float x = clamp(t, 0.0, 1.0) * 6.0;
    int i = int(floor(x));
    float f = fract(x);
    vec3 a = uCols[6 - min(i, 6)];
    vec3 b = uCols[6 - min(i + 1, 6)];
    return mix(a, b, smoothstep(0.0, 1.0, f));
  }
  void main() {
    if (vWorld.y < 0.0) discard;
    float th = degrees(acos(clamp(dot(normalize(vWorld - uEye), uAnti), -1.0, 1.0)));
    float t = (th - uInner) / (uOuter - uInner);
    float band = smoothstep(-0.18, 0.05, t) * (1.0 - smoothstep(0.95, 1.2, t));
    // the sky inside a rainbow is a little brighter
    float inside = (1.0 - smoothstep(-0.05, 0.05, t)) * smoothstep(-6.0, 0.0, t) * 0.12;
    float fadeGround = smoothstep(0.0, 1.6, vWorld.y);
    float a = (band * 0.62 + inside) * uOpacity * fadeGround;
    vec3 col = mix(vec3(1.0), ramp(t), band);
    gl_FragColor = vec4(col, a);
  }
`;

const Rainbow: React.FC<{ show: boolean }> = ({ show }) => {
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const inner = RAINBOW_DEG.ungu;
  const outer = RAINBOW_DEG.merah;
  const uniforms = useMemo(
    () => ({
      uEye: { value: EYE.clone() },
      uAnti: { value: ANTI.clone() },
      uOpacity: { value: 0 },
      uInner: { value: inner },
      uOuter: { value: outer },
      uCols: { value: SPECTRUM.map((b) => new THREE.Color(b.hex)) },
    }),
    [inner, outer],
  );
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    m.position.copy(EYE).addScaledVector(ANTI, BOW_D);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), SUN_DIR);
  }, []);
  useFrame((_, dt) => {
    const u = mat.current?.uniforms;
    if (!u) return;
    u.uOpacity.value += ((show ? 1 : 0) - u.uOpacity.value) * (1 - Math.exp(-dt * 1.6));
    if (mesh.current) mesh.current.visible = u.uOpacity.value > 0.003;
  });
  const rIn = BOW_D * Math.tan(THREE.MathUtils.degToRad(inner - 8));
  const rOut = BOW_D * Math.tan(THREE.MathUtils.degToRad(outer + 1.5));
  return (
    <mesh ref={mesh} renderOrder={-5}>
      <ringGeometry args={[rIn, rOut, 160, 4]} />
      <shaderMaterial ref={mat} vertexShader={bowVert} fragmentShader={bowFrag} uniforms={uniforms} transparent depthWrite={false} fog={false} />
    </mesh>
  );
};

/* ------------------------------------------------------------------ rain */

const RAIN_N = 520;
const RAIN_BOX = { x: [-10, 10], y: [0, 9], z: [-12, -2.5] } as const;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const Rain: React.FC<{ on: boolean }> = ({ on }) => {
  const inst = useRef<THREE.InstancedMesh>(null);
  const drops = useMemo(() => {
    const r = seeded(7);
    return Array.from({ length: RAIN_N }, () => ({
      x: RAIN_BOX.x[0] + r() * (RAIN_BOX.x[1] - RAIN_BOX.x[0]),
      y: RAIN_BOX.y[0] + r() * (RAIN_BOX.y[1] - RAIN_BOX.y[0]),
      z: RAIN_BOX.z[0] + r() * (RAIN_BOX.z[1] - RAIN_BOX.z[0]),
      v: 7 + r() * 3,
    }));
  }, []);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const vis = useRef(0);
  useFrame((_, dt) => {
    const m = inst.current;
    if (!m) return;
    vis.current += ((on ? 1 : 0) - vis.current) * (1 - Math.exp(-dt * 3));
    m.visible = vis.current > 0.02;
    if (!m.visible) return;
    const h = RAIN_BOX.y[1] - RAIN_BOX.y[0];
    for (let i = 0; i < RAIN_N; i++) {
      const d = drops[i];
      d.y -= d.v * Math.min(dt, 0.05);
      if (d.y < 0) d.y += h;
      tmp.position.set(d.x + d.y * 0.04, d.y, d.z);
      tmp.rotation.set(0, 0, 0.04);
      tmp.scale.set(1, vis.current, 1);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={inst} args={[undefined, undefined, RAIN_N]} frustumCulled={false} renderOrder={2}>
      <capsuleGeometry args={[0.018, 0.42, 2, 6]} />
      <meshStandardMaterial color="#e8f4ff" transparent opacity={0.55} roughness={0.1} metalness={0} envMapIntensity={1.6} depthWrite={false} />
    </instancedMesh>
  );
};

const Clouds: React.FC<{ rain: boolean }> = ({ rain }) => {
  const group = useRef<THREE.Group>(null);
  const puffs = useMemo(() => {
    const r = seeded(3);
    return Array.from({ length: 9 }, (_, i) => ({
      p: [-9 + i * 2.2 + r() * 1.2, 10.5 + r() * 1.4, -11 + r() * 6] as THREE.Vector3Tuple,
      s: [2.4 + r() * 1.6, 0.9 + r() * 0.5, 1.8 + r() * 1.2] as THREE.Vector3Tuple,
    }));
  }, []);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const goal = rain ? 1 : 0;
    const k = g.userData.k ?? 0;
    const nk = k + (goal - k) * (1 - Math.exp(-dt * 2));
    g.userData.k = nk;
    g.visible = nk > 0.02;
    g.position.y = (1 - nk) * 6;
  });
  return (
    <group ref={group}>
      {puffs.map((c, i) => (
        <mesh key={i} position={c.p} scale={c.s}>
          <sphereGeometry args={[1, 20, 12]} />
          <meshStandardMaterial color="#9aa5b3" roughness={1} />
        </mesh>
      ))}
    </group>
  );
};

/* ------------------------------------------------------------ lawn props */

const Tree: React.FC<{ position: THREE.Vector3Tuple; s?: number }> = ({ position, s = 1 }) => (
  <group position={position} scale={s}>
    <mesh position={[0, 1, 0]} castShadow>
      <cylinderGeometry args={[0.14, 0.2, 2, 10]} />
      <PbrMaterial tex="rough_wood" color="#8b5a2b" roughness={0.9} />
    </mesh>
    <mesh position={[0, 2.6, 0]} castShadow>
      <icosahedronGeometry args={[1.15, 2]} />
      <PbrMaterial tex="leaf_surface" repeat={[2, 2]} color="#7ccf62" roughness={0.75} />
    </mesh>
  </group>
);

/** Child seen from behind, looking at the rain (her eyes = EYE). */
const Child: React.FC = () => (
  <group position={[EYE.x, 0, EYE.z]}>
    {[-1, 1].map((sx) => (
      <mesh key={sx} position={[sx * 0.07, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.05, 0.6, 12]} />
        <PbrMaterial tex="toy_plastic" color="#1d4ed8" roughness={0.6} />
      </mesh>
    ))}
    <mesh position={[0, 0.86, 0]} castShadow>
      <capsuleGeometry args={[0.16, 0.36, 4, 16]} />
      <PbrMaterial tex="toy_plastic" color="#f472b6" roughness={0.55} />
    </mesh>
    <mesh position={[0, 1.2, 0]} castShadow>
      <sphereGeometry args={[0.13, 24, 16]} />
      <meshStandardMaterial color="#e0a57a" roughness={0.7} />
    </mesh>
    <mesh position={[0, 1.24, 0.02]} scale={[1.05, 1, 1.05]} castShadow>
      <sphereGeometry args={[0.135, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
      <meshStandardMaterial color="#2b1a10" roughness={0.8} />
    </mesh>
  </group>
);

/* -------------------------------------------------------- magnified drop */

const DROP_C = new THREE.Vector3(3.9, 2.6, 0.6);
const DROP_R = 0.8;
/** for the model only: dispersion made even larger so the fan is visible */
const dropN = (nm: number) => 1.333 + (waterIndex(nm) - 1.333) * 2.6;

const MagnifiedDrop: React.FC<{ sun: boolean }> = ({ sun }) => {
  const high = useUi((s) => s.quality) === 'high';
  // sunlight drawn coming from the right (schematic), so x is mirrored
  const to3 = (p: V2): THREE.Vector3Tuple => [DROP_C.x - p[0] * DROP_R, DROP_C.y + p[1] * DROP_R, DROP_C.z + 0.02];
  const paths = useMemo(() => SPECTRUM.map((b) => ({ band: b, t: traceDrop(dropN(b.nm), 0.84, 2.6) })), []);
  const white = paths[0].t.points;
  return (
    <group>
      {/* post + holder */}
      <mesh position={[DROP_C.x, (DROP_C.y - DROP_R) / 2, DROP_C.z]} castShadow>
        <cylinderGeometry args={[0.06, 0.08, DROP_C.y - DROP_R, 12]} />
        <PbrMaterial tex="painted_wood" color="#f59e0b" roughness={0.5} clearcoat={0.4} />
      </mesh>
      <mesh position={[DROP_C.x, DROP_C.y - DROP_R + 0.02, DROP_C.z]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.04, 10, 32]} />
        <PbrMaterial tex="painted_wood" color="#f59e0b" roughness={0.5} clearcoat={0.4} />
      </mesh>
      <mesh position={DROP_C} castShadow>
        <sphereGeometry args={[DROP_R, 48, 32]} />
        {high ? (
          <meshPhysicalMaterial color="#eef8ff" transmission={1} ior={1.33} thickness={1.2} roughness={0.02} attenuationColor="#d7efff" attenuationDistance={4} envMapIntensity={1.4} clearcoat={1} />
        ) : (
          <meshPhysicalMaterial color="#d8efff" transparent opacity={0.3} roughness={0.04} clearcoat={1} envMapIntensity={1.4} depthWrite={false} />
        )}
      </mesh>
      {sun && (
        <>
          <Beam a={to3(white[0])} b={to3(white[1])} r0={0.05} r1={0.05} color="#ffffff" fadeEnd={1} always />
          {paths.map(({ band, t }) => (
            <BeamPath key={band.key} points={t.points.slice(1).map(to3)} color={band.hex} radius={0.016} spread={0.0015} strength={0.95} always />
          ))}
        </>
      )}
      <Label3D position={[DROP_C.x, DROP_C.y + DROP_R + 0.35, DROP_C.z]} title="Satu tetes hujan (diperbesar)" sub={sun ? 'cahaya masuk, memantul, keluar terurai' : 'nyalakan Matahari'} side="center" small color="#0369a1" />
    </group>
  );
};

/* -------------------------------------------------------------- the scene */

export const RainbowField: React.FC = () => {
  const rain = useWarna((s) => s.rain);
  const sun = useWarna((s) => s.sun);
  const dropModel = useWarna((s) => s.dropModel);
  const sunLight = useRef<THREE.DirectionalLight>(null);
  const target = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    if (sunLight.current) sunLight.current.target = target;
  }, [target]);
  useFrame((_, dt) => {
    const l = sunLight.current;
    if (l) l.intensity += ((sun ? 2.4 : 0) - l.intensity) * (1 - Math.exp(-dt * 3));
  });
  const sunPos = EYE.clone().addScaledVector(SUN_DIR, 30);
  return (
    <>
      <SceneCamera target={[0, 3.4, -6]} dir={[0.06, 0.13, 1]} fit={[19, 9.5]} minDistance={3} maxDistance={60} maxPolar={Math.PI * 0.495} />
      <Sky rain={rain} sun={sun} />
      {/* lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -10]} receiveShadow>
        <circleGeometry args={[70, 64]} />
        <PbrMaterial tex="grass" repeat={[46, 46]} color="#b7dd8f" roughness={0.95} normalScale={0.6} />
      </mesh>
      <directionalLight
        ref={sunLight}
        position={sunPos}
        color="#fff1d6"
        intensity={2.4}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-14}
        shadow-camera-right={14}
        shadow-camera-top={14}
        shadow-camera-bottom={-14}
        shadow-camera-near={5}
        shadow-camera-far={60}
        shadow-bias={-0.0005}
      />
      <primitive object={target} position={[0, 0, -4]} />
      <Tree position={[-8.5, 0, -9]} s={1.3} />
      <Tree position={[8.8, 0, -7]} s={1.1} />
      <Tree position={[11, 0, -14]} s={1.5} />
      <Tree position={[-12, 0, -16]} s={1.6} />
      <Child />
      <Label3D position={[EYE.x + 0.3, 1.55, EYE.z]} title="Pengamat" sub="Matahari di belakangnya" side="right" small color="#be185d" />
      <Rainbow show={rain && sun} />
      <Rain on={rain} />
      <Clouds rain={rain} />
      {dropModel && <MagnifiedDrop sun={sun} />}
    </>
  );
};
