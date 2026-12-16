import React, { useMemo, useRef } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox, useFBO } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { Bunting, RobotToy, RubberDuck, TABLE_TOP } from '../../kit/props';
import { useDrag } from '../../kit/useDrag';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { Label3D } from '../../Label3D';
import { roomDark } from '../../Viewport';
import { getBayangan, setBayangan, useBayangan, type MirrorToy } from '../../../../store/bayanganStore';
import { MIRROR_F, MIRRORS, mirrorView, TOY_RANGE } from '../../../../science/bayangan';
import { clamp, type MirrorKind } from '../../../../science/optics';
import { INSET_RES, insetWanted, writeInset } from './mirrorInset';
import { makeImageUniforms, patchImageTree, setImageMap, type ImageUniforms } from './mirrorWorld';

/* ============================================================================
 * Sub-Lab 2B — Ruang Cermin. A vanity mirror (datar / cembung / cekung) at the
 * back of the table, a toy on a measuring track in front of it (axis-locked
 * dragging along Z). The mirror face shows the "image world" (mirrorWorld.ts)
 * rendered from the student's own viewpoint, so the picture in the mirror is
 * mirrorImage() for every point: swapped left-right, smaller & wide (convex),
 * upright-bigger / upside-down (concave), blurry around the focal point.
 * ========================================================================== */

export const MIRROR_Z = -0.34;
const MIRROR_Y = TABLE_TOP + 0.19;
const C = new THREE.Vector3(0, MIRROR_Y, MIRROR_Z);
const FLAT_W = 0.3;
const FLAT_H = 0.3;
const RIM = 0.15;
const CAP_R = 0.34;
const SAG = CAP_R * (1 - Math.cos(Math.asin(RIM / CAP_R)));
const TRACK_Y = TABLE_TOP + 0.012;
const TRACK_LEN = 0.8;
const EPS = 0.004;
/** on-axis observer used for the concave mirror (its real images float in front of it) */
const OBS_D = 1.3;
/** far wall of the room that only the mirror can see (behind the student) */
const FRONT_WALL_Z = MIRROR_Z + 3.6;

/* ------------------------------------------------------------ the toys */

function cardTexture() {
  return canvasTexture(512, 320, (c, w, h) => {
    c.fillStyle = '#fffbeb';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f59e0b';
    c.lineWidth = 14;
    c.strokeRect(10, 10, w - 20, h - 20);
    c.fillStyle = '#dc2626';
    c.font = `900 ${h * 0.36}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('SAINS', w / 2, h * 0.42);
    c.fillStyle = '#2563eb';
    c.font = `800 ${h * 0.17}px ${FONT}`;
    c.fillText('KELAS 5', w / 2, h * 0.76);
  });
}

/** Paper card with the word SAINS on both faces (text-reversal demo). */
const WordCard: React.FC<React.ComponentProps<'group'>> = (props) => {
  const tex = useMemo(() => cardTexture(), []);
  return (
    <group {...props}>
      <mesh position={[0, 0.005, 0]} castShadow>
        <boxGeometry args={[0.12, 0.01, 0.05]} />
        <PbrMaterial tex="painted_wood" color="#a78bfa" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.07, 0]} castShadow>
        <boxGeometry args={[0.17, 0.11, 0.003]} />
        <PbrMaterial tex="construction_paper" color="#fde68a" roughness={0.9} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[0, 0.07, s * 0.0017]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[0.16, 0.1]} />
          <meshStandardMaterial map={tex} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
};

/** The chosen toy, facing the mirror (−Z). */
const Toy: React.FC<{ kind: MirrorToy; z: number }> = ({ kind, z }) => (
  <group position={[0, TRACK_Y, z]} rotation={[0, Math.PI, 0]}>
    {kind === 'robot' && <RobotToy />}
    {kind === 'bebek' && <RubberDuck scale={1.1} />}
    {kind === 'kartu' && <WordCard />}
  </group>
);

/* ------------------------------------------------------- the image world */

/** Box clipped to the z-range [lo, hi] (pieces must not cross the focal plane). */
const Slab: React.FC<{ x: [number, number]; y: [number, number]; z: [number, number]; range: [number, number]; children: React.ReactNode }> = ({ x, y, z, range, children }) => {
  const z0 = Math.max(z[0], range[0]);
  const z1 = Math.min(z[1], range[1]);
  if (z1 - z0 < 1e-3) return null;
  return (
    <mesh position={[(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z0 + z1) / 2]}>
      <boxGeometry args={[x[1] - x[0], y[1] - y[0], z1 - z0]} />
      {children}
    </mesh>
  );
};

function boardTexture() {
  return canvasTexture(1024, 512, (c, w, h) => {
    c.fillStyle = '#1f4d3a';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.font = `700 ${h * 0.16}px Kalam, ${FONT}`;
    c.textAlign = 'center';
    c.fillText('Ayo belajar cahaya!', w / 2, h * 0.36);
    c.fillStyle = '#fde68a';
    c.font = `700 ${h * 0.12}px Kalam, ${FONT}`;
    c.fillText('IPAS Kelas V', w / 2, h * 0.62);
  });
}

/** Everything in front of the mirror that it can reflect, cut to `range`. */
const ImageContent: React.FC<{ range: [number, number]; toy: MirrorToy | null; toyZ: number }> = ({ range, toy, toyZ }) => {
  const board = useMemo(() => boardTexture(), []);
  const inRange = (z: number) => z >= range[0] && z <= range[1];
  return (
    <>
      {/* table top + track */}
      <Slab x={[-1.3, 1.3]} y={[TABLE_TOP - 0.04, TABLE_TOP]} z={[MIRROR_Z + 0.002, 0.65]} range={range}>
        <PbrMaterial tex="bench_wood" repeat={[2.2, 1.1]} roughness={0.5} normalScale={0.25} />
      </Slab>
      <Slab x={[-0.05, 0.05]} y={[TABLE_TOP, TRACK_Y]} z={[MIRROR_Z + 0.03, MIRROR_Z + 0.03 + TRACK_LEN]} range={range}>
        <PbrMaterial tex="painted_wood" color="#fde68a" roughness={0.55} />
      </Slab>
      {/* floor, side walls, ceiling, the far wall behind the student */}
      <Slab x={[-4.5, 4.5]} y={[-0.02, 0]} z={[MIRROR_Z + 0.002, FRONT_WALL_Z]} range={range}>
        <PbrMaterial tex="floor_vinyl" repeat={[6, 3]} roughness={0.6} normalScale={0.2} />
      </Slab>
      {[-1, 1].map((s) => (
        <Slab key={s} x={s < 0 ? [-4.52, -4.5] : [4.5, 4.52]} y={[0, 3.2]} z={[MIRROR_Z + 0.002, FRONT_WALL_Z]} range={range}>
          <PbrMaterial tex="wall_plaster" repeat={[2, 1.3]} color="#e0f2fe" roughness={0.95} />
        </Slab>
      ))}
      <Slab x={[-4.5, 4.5]} y={[3.2, 3.22]} z={[MIRROR_Z + 0.002, FRONT_WALL_Z]} range={range}>
        <meshStandardMaterial color="#f8fafc" roughness={0.95} />
      </Slab>
      {inRange(FRONT_WALL_Z) && (
        <group>
          <mesh position={[0, 1.6, FRONT_WALL_Z + 0.01]}>
            <boxGeometry args={[9, 3.2, 0.02]} />
            <PbrMaterial tex="wall_plaster" repeat={[3.7, 1.3]} color="#fff7ed" roughness={0.95} />
          </mesh>
          <mesh position={[0, 1.45, FRONT_WALL_Z - 0.01]}>
            <boxGeometry args={[2.2, 1.1, 0.03]} />
            <meshStandardMaterial map={board} roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.45, FRONT_WALL_Z - 0.002]}>
            <boxGeometry args={[2.32, 1.22, 0.02]} />
            <PbrMaterial tex="painted_wood" color="#b45309" roughness={0.6} />
          </mesh>
          <mesh position={[-3.1, 1.05, FRONT_WALL_Z - 0.01]}>
            <boxGeometry args={[0.95, 2.1, 0.04]} />
            <PbrMaterial tex="painted_wood" color="#3b82f6" roughness={0.45} />
          </mesh>
          <mesh position={[2.9, 1.5, FRONT_WALL_Z - 0.01]}>
            <boxGeometry args={[1.3, 0.9, 0.03]} />
            <meshStandardMaterial color="#bae6fd" roughness={0.2} metalness={0.1} />
          </mesh>
          <Bunting from={[-3.9, 2.55, FRONT_WALL_Z - 0.05]} to={[3.9, 2.55, FRONT_WALL_Z - 0.05]} flags={14} sag={0.2} />
        </group>
      )}
      {toy && inRange(toyZ) && <Toy kind={toy} z={toyZ} />}
    </>
  );
};

const ImageGroup: React.FC<{ uniforms: ImageUniforms; groupRef: React.RefObject<THREE.Group | null>; children: React.ReactNode }> = ({ uniforms, groupRef: g, children }) => {
  useFrame(() => {
    if (g.current) patchImageTree(g.current, uniforms);
  }, 0.4);
  return <group ref={g}>{children}</group>;
};

/* ------------------------------------------------------- the mirror face */

const faceVert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vW;
  void main() {
    vW = (modelMatrix * vec4(position, 1.0)).xyz;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;
const faceFrag = /* glsl */ `
  uniform sampler2D tImg;
  uniform vec2 uRes;
  uniform float uBlur;
  uniform float uDim;
  uniform float uMode;
  uniform mat4 uObsVP;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vW;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 uv = gl_FragCoord.xy / uRes;
    if (uMode > 0.5) {
      vec4 o = uObsVP * vec4(vW, 1.0);
      uv = o.xy / o.w * 0.5 + 0.5;
    }
    vec3 c;
    if (uBlur < 0.0005) c = texture2D(tImg, uv).rgb;
    else {
      c = vec3(0.0);
      float rot = hash(gl_FragCoord.xy) * 6.2831;
      for (int i = 0; i < 24; i++) {
        float a = float(i) * 2.39996 + rot;
        float r = sqrt((float(i) + 0.5) / 24.0) * uBlur;
        c += texture2D(tImg, uv + vec2(cos(a), sin(a) * uRes.x / uRes.y) * r).rgb;
      }
      c /= 24.0;
    }
    vec3 n = normalize(gl_FrontFacing ? vN : -vN);
    vec3 v = normalize(vV);
    float fres = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 4.0);
    vec3 l = normalize(vec3(-0.35, 0.75, 0.55));
    float spec = pow(max(dot(reflect(-v, n), l), 0.0), 60.0);
    c = c * vec3(0.9, 0.93, 0.96) + (fres * 0.18 + spec * 0.35) * uDim;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const MirrorFace: React.FC<{ kind: MirrorKind; tex: THREE.Texture; blur: number; obsVP: THREE.Matrix4 }> = ({ kind, tex, blur, obsVP }) => {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const gl = useThree((s) => s.gl);
  const uniforms = useMemo(
    () => ({ tImg: { value: tex }, uRes: { value: new THREE.Vector2(1, 1) }, uBlur: { value: 0 }, uDim: { value: 1 }, uMode: { value: 0 }, uObsVP: { value: new THREE.Matrix4() } }),
    [tex],
  );
  const geo = useMemo(() => {
    if (kind === 'datar') return new THREE.PlaneGeometry(FLAT_W, FLAT_H);
    const theta = Math.asin(RIM / CAP_R);
    const g = new THREE.SphereGeometry(CAP_R, 64, 20, 0, Math.PI * 2, 0, theta);
    if (kind === 'cembung') {
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, -CAP_R);
    } else {
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0, CAP_R);
    }
    return g;
  }, [kind]);
  const size = useMemo(() => new THREE.Vector2(), []);
  useFrame(() => {
    const u = mat.current?.uniforms;
    if (!u) return;
    gl.getDrawingBufferSize(size);
    u.uRes.value.copy(size);
    u.uBlur.value = blur * (kind === 'cekung' ? 0.09 : 0.03);
    u.uDim.value = 1 - 0.8 * roomDark.k;
    u.uMode.value = kind === 'cekung' ? 1 : 0;
    u.uObsVP.value.copy(obsVP);
  });
  return (
    <mesh geometry={geo}>
      <shaderMaterial ref={mat} vertexShader={faceVert} fragmentShader={faceFrag} uniforms={uniforms} side={kind === 'datar' ? THREE.FrontSide : kind === 'cembung' ? THREE.FrontSide : THREE.BackSide} />
    </mesh>
  );
};

/** Frame + stand of the vanity mirror. */
const MirrorStand: React.FC<{ kind: MirrorKind }> = ({ kind }) => {
  const flat = kind === 'datar';
  const halfW = flat ? FLAT_W / 2 + 0.02 : RIM + 0.014;
  return (
    <group>
      {/* base */}
      <RoundedBox args={[halfW * 2 + 0.1, 0.024, 0.12]} radius={0.008} smoothness={3} position={[0, TABLE_TOP + 0.012, MIRROR_Z - 0.05]} castShadow receiveShadow>
        <PbrMaterial tex="painted_wood" color="#8b5cf6" roughness={0.42} clearcoat={0.6} />
      </RoundedBox>
      {/* side posts with pivot knobs */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (halfW + 0.022), 0, MIRROR_Z - 0.03]}>
          <mesh position={[0, TABLE_TOP + 0.115, 0]} castShadow>
            <boxGeometry args={[0.018, 0.19, 0.026]} />
            <PbrMaterial tex="painted_wood" color="#8b5cf6" roughness={0.42} clearcoat={0.6} />
          </mesh>
          <mesh position={[-s * 0.008, MIRROR_Y, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.014, 0.014, 0.03, 20]} />
            <meshStandardMaterial color="#facc15" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
      <group position={C.toArray()}>
        {flat ? (
          <>
            {(
              [
                [0, FLAT_H / 2 + 0.012, FLAT_W + 0.048, 0.024],
                [0, -FLAT_H / 2 - 0.012, FLAT_W + 0.048, 0.024],
                [FLAT_W / 2 + 0.012, 0, 0.024, FLAT_H],
                [-FLAT_W / 2 - 0.012, 0, 0.024, FLAT_H],
              ] as const
            ).map(([x, y, w, h], i) => (
              <RoundedBox key={i} args={[w, h, 0.03]} radius={0.006} smoothness={2} position={[x, y, -0.006]} castShadow>
                <PbrMaterial tex="painted_wood" color="#ec4899" roughness={0.35} clearcoat={0.8} />
              </RoundedBox>
            ))}
            <mesh position={[0, 0, -0.014]} castShadow>
              <boxGeometry args={[FLAT_W + 0.01, FLAT_H + 0.01, 0.01]} />
              <PbrMaterial tex="painted_wood" color="#f5d0fe" roughness={0.5} />
            </mesh>
          </>
        ) : (
          <>
            <mesh position={[0, 0, kind === 'cembung' ? -SAG : SAG]}>
              <torusGeometry args={[RIM + 0.006, 0.012, 16, 72]} />
              <PbrMaterial tex="flashlight_metal" color="#e2e8f0" metalness={0.92} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0, (kind === 'cembung' ? -SAG : 0) - 0.012]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[RIM + 0.012, RIM + 0.012, 0.014, 64]} />
              <PbrMaterial tex="painted_wood" color={kind === 'cembung' ? '#0ea5e9' : '#f97316'} roughness={0.4} clearcoat={0.6} />
            </mesh>
            {kind === 'cekung' && (
              <mesh position={[0, 0, SAG / 2 - 0.004]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[RIM + 0.006, RIM + 0.006, SAG + 0.004, 64, 1, true]} />
                <PbrMaterial tex="flashlight_metal" color="#cbd5e1" metalness={0.9} roughness={0.25} side={THREE.DoubleSide} />
              </mesh>
            )}
          </>
        )}
      </group>
    </group>
  );
};

/** Measuring track (cm from the mirror) with a focal-point marker for the concave mirror. */
const Track: React.FC<{ kind: MirrorKind }> = ({ kind }) => {
  const ruler = useMemo(
    () =>
      canvasTexture(64, 1024, (c, w, h) => {
        c.fillStyle = '#fef3c7';
        c.fillRect(0, 0, w, h);
        const per = h / (TRACK_LEN * 100);
        c.strokeStyle = '#3f3f46';
        c.fillStyle = '#27272a';
        c.font = `700 ${w * 0.36}px ${FONT}`;
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        // canvas top = far end (toward the student), bottom = mirror
        for (let i = 0; i <= TRACK_LEN * 100; i++) {
          const y = h - (i - 3) * per;
          if (y < 0 || y > h) continue;
          const big = i % 10 === 0;
          c.lineWidth = big ? 2.5 : 1;
          c.beginPath();
          c.moveTo(0, y);
          c.lineTo(w * (big ? 0.4 : i % 5 === 0 ? 0.28 : 0.16), y);
          c.stroke();
          if (big && i > 0) c.fillText(String(i), w * 0.96, y);
        }
      }),
    [],
  );
  const z0 = MIRROR_Z + 0.03;
  return (
    <group>
      <mesh position={[0, (TABLE_TOP + TRACK_Y) / 2, z0 + TRACK_LEN / 2]} castShadow receiveShadow>
        <boxGeometry args={[0.1, TRACK_Y - TABLE_TOP, TRACK_LEN]} />
        <PbrMaterial tex="painted_wood" color="#fde68a" roughness={0.55} />
      </mesh>
      <mesh position={[0.032, TRACK_Y + 0.0008, z0 + TRACK_LEN / 2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.034, TRACK_LEN]} />
        <meshStandardMaterial map={ruler} roughness={0.7} />
      </mesh>
      {kind === 'cekung' && (
        <group position={[-0.065, TABLE_TOP, MIRROR_Z + MIRROR_F]}>
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.003, 0.003, 0.1, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[-0.018, 0.088, 0]}>
            <planeGeometry args={[0.036, 0.024]} />
            <PbrMaterial tex="construction_paper" color="#f97316" roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <Label3D position={[0, 0.13, 0]} title="Titik api" small side="center" color="#ea580c" />
        </group>
      )}
    </group>
  );
};

export const MirrorRoom: React.FC = () => {
  const kind = useBayangan((s) => s.mirror);
  const toy = useBayangan((s) => s.toy);
  const d = clamp(useBayangan((s) => s.toyD), TOY_RANGE[0], TOY_RANGE[1]);
  const view = mirrorView(kind, d);
  const toyZ = MIRROR_Z + d;
  const { gl, size, viewport, camera, scene } = useThree();
  const imgScene = useMemo(() => {
    const s = new THREE.Scene();
    s.matrixWorldAutoUpdate = true;
    return s;
  }, []);
  const res = useMemo(() => {
    const k = Math.min(viewport.dpr, 1.5) * 0.85;
    return [Math.max(64, Math.round(size.width * k)), Math.max(64, Math.round(size.height * k))] as const;
  }, [size.width, size.height, viewport.dpr]);
  const fbo = useFBO(res[0], res[1], { samples: 4, type: THREE.HalfFloatType });
  // on-axis observer view: concave mirror face + the inspector inset
  const obsFbo = useFBO(INSET_RES * 2, INSET_RES * 2, { samples: 4, type: THREE.HalfFloatType });
  const small = useFBO(INSET_RES, INSET_RES, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace });
  const pixels = useMemo(() => new Uint8Array(INSET_RES * INSET_RES * 4), []);
  const frame = useRef(0);
  const near = useMemo(() => makeImageUniforms(), []);
  const far = useMemo(() => makeImageUniforms(), []);
  const lights = useRef<THREE.Group>(null);
  const nearGroup = useRef<THREE.Group>(null);
  const farGroup = useRef<THREE.Group>(null);
  const clear = useMemo(() => new THREE.Color(), []);
  const obsCam = useMemo(() => new THREE.PerspectiveCamera(20, 1, 0.05, 40), []);
  const obsVP = useMemo(() => new THREE.Matrix4(), []);
  const bg = useMemo(() => new THREE.Color(), []);

  // concave: split the world at the focal plane (virtual images before it, real inverted images after)
  const F = kind === 'datar' ? Infinity : kind === 'cembung' ? -MIRROR_F : MIRROR_F;
  const nearRange: [number, number] = kind === 'cekung' ? [MIRROR_Z, MIRROR_Z + MIRROR_F - EPS] : [MIRROR_Z, Infinity];
  const farRange: [number, number] = [MIRROR_Z + MIRROR_F + EPS, Infinity];
  const toyShown = view.none ? null : toy;

  useFrame(() => {
    setImageMap(near, C, F, kind === 'cembung' ? -1 : 1, false);
    setImageMap(far, C, F, -1, true);
    imgScene.environment = scene.environment;
    imgScene.environmentIntensity = scene.environmentIntensity;
    const lit = 1 - 0.93 * roomDark.k;
    lights.current?.children.forEach((l) => {
      const light = l as THREE.Light;
      light.intensity = (light.userData.base as number) * lit;
    });
    const prev = gl.getRenderTarget();
    const pa = gl.getClearAlpha();
    gl.getClearColor(clear);
    bg.set('#f8fafc').lerp(new THREE.Color('#0f172a'), roomDark.k);
    gl.setClearColor(bg, 1);
    // the student stands on the mirror axis, a little behind the toy
    const half = (kind === 'datar' ? Math.max(FLAT_W, FLAT_H) / 2 : RIM) + 0.015;
    obsCam.aspect = 1;
    obsCam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / OBS_D));
    obsCam.position.set(C.x, C.y + 0.02, C.z + OBS_D);
    obsCam.lookAt(C);
    obsCam.updateProjectionMatrix();
    obsCam.updateMatrixWorld();
    obsVP.multiplyMatrices(obsCam.projectionMatrix, obsCam.matrixWorldInverse);
    const inset = insetWanted() && (frame.current++ % 3 === 0);
    const autoClear = gl.autoClear;
    gl.autoClear = false;
    const draw = (target: THREE.WebGLRenderTarget, cam: THREE.Camera) => {
      gl.setRenderTarget(target);
      gl.clear(true, true, true);
      const ng = nearGroup.current;
      const fg = farGroup.current;
      if (kind === 'cekung' && ng && fg) {
        // a reflected ray meets the nearer object first: real images of far
        // things never cover the virtual images of things close to the mirror
        ng.visible = false;
        gl.render(imgScene, cam);
        gl.clear(false, true, false);
        ng.visible = true;
        fg.visible = false;
        gl.render(imgScene, cam);
        fg.visible = true;
      } else gl.render(imgScene, cam);
    };
    // concave: seen by a student on the mirror axis; flat & convex: the true reflection from the student's own camera
    if (kind === 'cekung') draw(obsFbo, obsCam);
    else draw(fbo, camera);
    if (inset) {
      draw(small, obsCam);
      gl.readRenderTargetPixels(small, 0, 0, INSET_RES, INSET_RES, pixels);
      writeInset(pixels);
    }
    gl.autoClear = autoClear;
    gl.setRenderTarget(prev);
    gl.setClearColor(clear, pa);
  }, 0.5);

  const drag = useDrag({
    axis: 'z',
    planeY: TABLE_TOP + 0.1,
    getPosition: () => new THREE.Vector3(0, TABLE_TOP + 0.1, MIRROR_Z + getBayangan().toyD),
    onDrag: (p) => setBayangan({ toyD: clamp(p.z - MIRROR_Z, TOY_RANGE[0], TOY_RANGE[1]) }),
  });

  return (
    <>
      {createPortal(
        <>
          <group ref={lights}>
            <ambientLight intensity={0.3} userData={{ base: 0.3 }} />
            <hemisphereLight args={['#ffffff', '#c8b89a', 0.5]} userData={{ base: 0.5 }} />
            <directionalLight position={[1.5, 4, 3]} intensity={1.8} color="#fff8ee" userData={{ base: 1.8 }} />
          </group>
          <ImageGroup uniforms={near} groupRef={nearGroup}>
            <ImageContent range={nearRange} toy={toyShown && (kind !== 'cekung' || d < MIRROR_F) ? toyShown : null} toyZ={toyZ} />
          </ImageGroup>
          {kind === 'cekung' && (
            <ImageGroup uniforms={far} groupRef={farGroup}>
              <ImageContent range={farRange} toy={toyShown && d > MIRROR_F ? toyShown : null} toyZ={toyZ} />
            </ImageGroup>
          )}
        </>,
        imgScene,
      )}

      <MirrorStand kind={kind} />
      <group position={C.toArray()}>
        <MirrorFace key={kind} kind={kind} tex={kind === 'cekung' ? obsFbo.texture : fbo.texture} blur={view.blur} obsVP={obsVP} />
        <Label3D position={[0, (kind === 'datar' ? FLAT_H / 2 : RIM) + 0.07, 0]} title={MIRRORS[kind].name} sub={`Bayangan: ${view.text.toLowerCase()}`} small side="center" color="#7c3aed" />
      </group>
      <Track kind={kind} />

      {/* the toy (drag it along the track) */}
      <group {...drag.handlers}>
        <Toy kind={toy} z={toyZ} />
        <mesh position={[0, TRACK_Y + 0.002, toyZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.062, 0.074, 40]} />
          <meshStandardMaterial color="#7c3aed" emissive="#7c3aed" emissiveIntensity={0.35} roughness={0.5} />
        </mesh>
      </group>
    </>
  );
};
