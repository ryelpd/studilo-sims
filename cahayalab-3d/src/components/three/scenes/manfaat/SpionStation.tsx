import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { PaperTag, Screen, TABLE_TOP, ViewWindow } from '../../kit/props';
import { Beam, BeamPath, LightSpot } from '../../kit/light';
import { Label3D } from '../../Label3D';
import { canvasTexture } from '../../kit/canvasTex';
import { getManfaat, setManfaat, useManfaat } from '../../../../store/manfaatStore';
import { inMirrorView, MIRROR_FOV, torchSpot } from '../../../../science/manfaat';
import { rad } from '../../../../science/optics';
import { ToyCar, useLiveView, viewDisc } from './common';

/* ============================================================================
 * Stasiun 2 — Kaca Spion & Lampu Senter.
 *  (a) a road bend diorama: a house hides the side road; a convex road mirror
 *      (cermin tikungan) on a pole shows it. The mirror face is a live camera
 *      view (wide 100° for convex, narrow 26° for flat), flipped like a mirror.
 *  (b) a cut-away torch: concave reflector behind the bulb → narrow, long,
 *      bright beam; without it → wide, dim glow (small bright vs big faint spot).
 * ========================================================================== */

const T = TABLE_TOP;
/** road diorama board centre (world) */
const B = new THREE.Vector3(-0.66, T, 0.0);
/** in board coordinates */
const MIRROR = new THREE.Vector3(0.38, 0.23, -0.5);
const DRIVER = new THREE.Vector3(-0.31, 0.075, -0.36);
const AIM = new THREE.Vector3(0.2, 0.02, -0.3);
const N = DRIVER.clone().sub(MIRROR).normalize().add(AIM.clone().sub(MIRROR).normalize()).normalize();
const W_MIRROR = MIRROR.clone().add(B);
const W_EYE = MIRROR.clone().add(N.clone().multiplyScalar(0.02)).add(B);
const W_AIM = AIM.clone().add(B);
const AXIS = W_AIM.clone().sub(W_EYE);
const HUD_RES: [number, number] = [384, 256];
const R_MIRROR = 0.09;

/* ----------------------------------------------------------- road board */

function dashTex() {
  const t = canvasTexture(512, 16, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ffffff';
    for (let x = 8; x < w; x += 64) c.fillRect(x, 3, 36, h - 6);
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

const House: React.FC = () => {
  const roof = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.175, 0);
    s.lineTo(0.175, 0);
    s.lineTo(0, 0.11);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.54, bevelEnabled: false });
    g.translate(0, 0, -0.27);
    return g;
  }, []);
  return (
    <group position={[-0.125, 0.02, 0.07]}>
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.3, 0.2, 0.5]} />
        <PbrMaterial tex="painted_wood" color="#fda4af" roughness={0.6} />
      </mesh>
      <mesh geometry={roof} position={[0, 0.2, 0]} castShadow receiveShadow>
        <PbrMaterial tex="terracotta" repeat={[1.2, 1]} roughness={0.75} />
      </mesh>
      {/* windows and a door facing both roads */}
      <mesh position={[0.1505, 0.11, -0.1]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.09, 0.07]} />
        <meshPhysicalMaterial color="#bae6fd" roughness={0.1} clearcoat={1} />
      </mesh>
      <mesh position={[0.1505, 0.075, 0.12]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.06, 0.11]} />
        <PbrMaterial tex="painted_wood" color="#92400e" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.11, 0.2505]}>
        <planeGeometry args={[0.12, 0.07]} />
        <meshPhysicalMaterial color="#bae6fd" roughness={0.1} clearcoat={1} />
      </mesh>
    </group>
  );
};

const Tree: React.FC<{ position: THREE.Vector3Tuple; s?: number }> = ({ position, s = 1 }) => (
  <group position={position} scale={s}>
    <mesh position={[0, 0.06, 0]} castShadow>
      <cylinderGeometry args={[0.012, 0.016, 0.12, 10]} />
      <PbrMaterial tex="rough_wood" color="#a16207" roughness={0.8} />
    </mesh>
    <mesh position={[0, 0.16, 0]} castShadow>
      <sphereGeometry args={[0.07, 20, 14]} />
      <PbrMaterial tex="leaf_surface" color="#86efac" roughness={0.7} />
    </mesh>
  </group>
);

/** Red car driving along the hidden road; tells the HUD when the mirror shows it. */
const HiddenCar: React.FC<{ kind: 'cembung' | 'datar'; labels: boolean }> = ({ kind, labels }) => {
  const g = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 7;
    const k = THREE.MathUtils.smoothstep(t, 0, 5.2);
    const z = 0.55 - k * 0.64;
    if (g.current) g.current.position.set(0.12, 0.021, z);
    v.set(0.12, 0.05, z).add(B).sub(W_EYE);
    const seen = inMirrorView(kind, [AXIS.x, AXIS.y, AXIS.z], [v.x, v.y, v.z]);
    if (seen !== getManfaat().carSeen) setManfaat({ carSeen: seen });
  });
  return (
    <group ref={g}>
      <ToyCar color="#ef4444" rotation={[0, Math.PI, 0]} />
      {labels && <Label3D position={[0, 0.11, 0]} title="Mobil merah" small color="#dc2626" />}
    </group>
  );
};

const RoadMirror: React.FC<{ kind: 'cembung' | 'datar'; labels: boolean }> = ({ kind, labels }) => {
  const group = useRef<THREE.Group>(null);
  const fov = MIRROR_FOV[kind];
  const fbo = useLiveView(
    256,
    (cam) => {
      cam.fov = fov;
      cam.position.copy(W_EYE);
      cam.up.set(0, 1, 0);
      cam.lookAt(W_AIM);
    },
    group,
  );
  const face = useMemo(() => viewDisc(R_MIRROR, kind === 'cembung' ? 0.55 : 0, true), [kind]);
  useLayoutEffect(() => {
    group.current?.lookAt(W_MIRROR.clone().add(N));
  }, []);
  return (
    <group>
      {/* pole: orange & white stripes */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[MIRROR.x, 0.02 + 0.03 + i * 0.06, MIRROR.z]} castShadow>
          <cylinderGeometry args={[0.007, 0.007, 0.06, 12]} />
          <PbrMaterial tex="painted_wood" color={i % 2 ? '#ffffff' : '#f97316'} roughness={0.45} clearcoat={0.5} />
        </mesh>
      ))}
      <group ref={group} position={MIRROR}>
        {/* orange housing at the back */}
        <mesh position={[0, 0, -0.012]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[R_MIRROR + 0.008, R_MIRROR + 0.006, 0.018, 40]} />
          <PbrMaterial tex="toy_plastic" color="#f97316" roughness={0.35} clearcoat={0.7} />
        </mesh>
        <mesh>
          <torusGeometry args={[R_MIRROR + 0.004, 0.0055, 12, 48]} />
          <PbrMaterial tex="toy_plastic" color="#ea580c" roughness={0.35} clearcoat={0.7} />
        </mesh>
        {/* the live mirror picture */}
        <mesh geometry={face} position={[0, 0, -0.002]}>
          <meshBasicMaterial map={fbo.texture} toneMapped={false} />
        </mesh>
        {/* glassy sheen on top */}
        <mesh geometry={face} position={[0, 0, -0.0012]}>
          <meshPhysicalMaterial color="#ffffff" transparent opacity={0.12} roughness={0.05} metalness={0.2} clearcoat={1} depthWrite={false} />
        </mesh>
      </group>
      {labels && <Label3D position={[MIRROR.x + 0.04, MIRROR.y + 0.12, MIRROR.z]} title={kind === 'cembung' ? 'Cermin cembung' : 'Cermin datar'} sub="cermin tikungan" small color="#ea580c" />}
    </group>
  );
};

const RoadBend: React.FC = () => {
  const mirror = useManfaat((s) => s.mirror);
  const labels = useManfaat((s) => s.part) === 'spion';
  const dashA = useMemo(() => {
    const t = dashTex();
    t.repeat.set(1.3, 1);
    return t;
  }, []);
  const dashB = useMemo(() => {
    const t = dashTex();
    t.repeat.set(1.6, 1);
    return t;
  }, []);
  // light from the road reaches the driver's eye via the mirror
  const path = useMemo<THREE.Vector3Tuple[]>(() => [W_AIM.toArray(), W_MIRROR.toArray(), DRIVER.clone().add(B).toArray()], []);
  return (
    <group>
      <group position={B}>
        <mesh position={[0, 0.01, 0]} receiveShadow castShadow>
          <boxGeometry args={[1.1, 0.02, 1.2]} />
          <PbrMaterial tex="grass" repeat={[1.1, 1.2]} color="#d9f99d" roughness={0.9} />
        </mesh>
        {/* asphalt roads (L-bend) */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.14, 0.0205, -0.32]} receiveShadow>
          <planeGeometry args={[0.82, 0.2]} />
          <PbrMaterial tex="asphalt" repeat={[0.82 / 0.4, 0.5]} roughness={0.85} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.17, 0.021, 0.09]} receiveShadow>
          <planeGeometry args={[0.2, 1.02]} />
          <PbrMaterial tex="asphalt" repeat={[0.5, 1.02 / 0.4]} roughness={0.85} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.24, 0.0215, -0.32]}>
          <planeGeometry args={[0.62, 0.008]} />
          <meshStandardMaterial map={dashA} transparent roughness={0.6} depthWrite={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[0.17, 0.0215, 0.19]}>
          <planeGeometry args={[0.82, 0.008]} />
          <meshStandardMaterial map={dashB} transparent roughness={0.6} depthWrite={false} />
        </mesh>
        <House />
        <Tree position={[-0.44, 0.02, 0.44]} />
        <Tree position={[0.43, 0.02, 0.36]} s={0.85} />
        <Tree position={[-0.45, 0.02, -0.52]} s={0.7} />
        {/* our (blue) car waits at the bend; the red one comes from the hidden road */}
        <ToyCar color="#3b82f6" position={[-0.36, 0.021, -0.36]} rotation={[0, Math.PI / 2, 0]} />
        <HiddenCar kind={mirror} labels={labels} />
        <RoadMirror kind={mirror} labels={labels} />
        {labels && <Label3D position={[-0.36, 0.13, -0.36]} title="Mobil kita" small color="#2563eb" />}
      </group>
      <BeamPath points={path} radius={0.006} spread={0.0004} color="#fff1b8" strength={0.6} />
      <ViewWindow eye={W_EYE.toArray()} look={W_AIM.toArray()} fov={MIRROR_FOV[mirror]} res={HUD_RES} hudKey="spion" size={[0, 0]} flipX />
    </group>
  );
};

/* ---------------------------------------------------------------- torch */

const TORCH = new THREE.Vector3(0.32, T + 0.28, 0.08);
const SCREEN_X = 0.9;
const SPOT_X = SCREEN_X - 0.0065;
const F = 0.016;

/** Half (cut-away) lathe around the torch axis (+X). */
function halfLathe(points: THREE.Vector2[], full = false) {
  const g = new THREE.LatheGeometry(points, 40, full ? 0 : Math.PI / 2, full ? Math.PI * 2 : Math.PI);
  g.rotateZ(-Math.PI / 2);
  return g;
}

function reflectorProfile() {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const r = 0.005 + (i / 14) * 0.047;
    pts.push(new THREE.Vector2(r, (r * r) / (4 * F) - F));
  }
  return pts;
}

const Torch: React.FC = () => {
  const on = useManfaat((s) => s.torchOn);
  const labels = useManfaat((s) => s.part) === 'senter';
  const reflector = useManfaat((s) => s.reflector);
  const spot = useRef<THREE.SpotLight>(null);
  const target = useRef<THREE.Object3D>(null);
  const withR = reflector === 'cekung';
  const reflGeo = useMemo(() => halfLathe(reflectorProfile()), []);
  const reflFull = useMemo(() => {
    const g = new THREE.LatheGeometry(reflectorProfile(), 40);
    return g;
  }, []);
  const headGeo = useMemo(
    () => halfLathe([new THREE.Vector2(0.028, -0.04), new THREE.Vector2(0.036, -0.02), new THREE.Vector2(0.056, 0.004), new THREE.Vector2(0.06, 0.026), new THREE.Vector2(0.056, 0.03)]),
    [],
  );
  useLayoutEffect(() => {
    if (spot.current && target.current) spot.current.target = target.current;
  }, []);
  const b = torchSpot(reflector, SPOT_X - TORCH.x);
  const toggle = () => setManfaat({ torchOn: !getManfaat().torchOn });
  const hover = {
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      document.body.style.cursor = 'pointer';
    },
    onPointerOut: () => {
      document.body.style.cursor = '';
    },
  };
  return (
    <group>
      <group
        position={TORCH}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        {...hover}
      >
        {/* body + grip + tail */}
        <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.13, 0, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.19, 32]} />
          <PbrMaterial tex="toy_plastic" color="#10b981" roughness={0.35} clearcoat={0.6} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.16, 0, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 0.06, 32]} />
          <PbrMaterial tex="rubber_grip" roughness={0.85} />
        </mesh>
        <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.228, 0, 0]} castShadow>
          <cylinderGeometry args={[0.027, 0.03, 0.012, 28]} />
          <PbrMaterial tex="flashlight_metal" color="#cbd5e1" metalness={0.85} roughness={0.3} />
        </mesh>
        {/* switch */}
        <mesh position={[-0.08, 0.031, 0]}>
          <boxGeometry args={[0.03, 0.01, 0.018]} />
          <meshStandardMaterial color={on ? '#ef4444' : '#7f1d1d'} roughness={0.4} />
        </mesh>
        {/* head, cut open on the viewer's side */}
        <mesh geometry={headGeo} castShadow>
          <PbrMaterial tex="toy_plastic" color="#facc15" roughness={0.35} clearcoat={0.6} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0.03, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.058, 0.004, 10, 48]} />
          <PbrMaterial tex="flashlight_metal" color="#e2e8f0" metalness={0.9} roughness={0.25} />
        </mesh>
        {withR && (
          <mesh geometry={reflGeo}>
            <meshStandardMaterial color="#f8fafc" metalness={1} roughness={0.07} side={THREE.DoubleSide} envMapIntensity={1.5} />
          </mesh>
        )}
        {/* bulb at the focus of the reflector */}
        <mesh rotation={[0, 0, Math.PI / 2]} position={[-0.014, 0, 0]}>
          <cylinderGeometry args={[0.005, 0.005, 0.012, 12]} />
          <meshStandardMaterial color="#a8a29e" metalness={0.9} roughness={0.3} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.009, 20, 14]} />
          <meshPhysicalMaterial color="#ffffff" transparent opacity={0.35} roughness={0.05} clearcoat={1} depthWrite={false} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.0045, 14, 10]} />
          <meshStandardMaterial color={on ? '#fff7d6' : '#d6d3d1'} emissive="#ffd27a" emissiveIntensity={on ? 6 : 0} toneMapped={false} />
        </mesh>
        <spotLight
          ref={spot}
          position={[0.004, 0, 0]}
          color="#fff3d6"
          intensity={on ? (withR ? 22 : 1.3) : 0}
          distance={4}
          decay={1.5}
          angle={withR ? rad(b.halfAngle) * 1.3 : rad(b.halfAngle)}
          penumbra={withR ? 0.35 : 1}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
          shadow-bias={-0.0006}
          shadow-camera-near={0.02}
          shadow-camera-far={4}
        />
        <object3D ref={target} position={[2, 0, 0]} />
        {!withR && on && <pointLight position={[0.01, 0, 0]} color="#ffe7b0" intensity={0.35} distance={0.6} decay={2} />}
      </group>
      {/* wooden stand */}
      <mesh position={[TORCH.x - 0.125, (T + TORCH.y - 0.03) / 2, TORCH.z]} castShadow receiveShadow>
        <boxGeometry args={[0.17, TORCH.y - 0.03 - T, 0.1]} />
        <PbrMaterial tex="painted_wood" color="#a78bfa" roughness={0.5} clearcoat={0.3} />
      </mesh>
      {/* the reflector lies on the table when removed */}
      {!withR && (
        <group position={[TORCH.x + 0.08, T + 0.0, TORCH.z + 0.24]} rotation={[0.25, 0, 0.15]}>
          <mesh geometry={reflFull} position={[0, F + 0.001, 0]} castShadow>
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.22} side={THREE.DoubleSide} envMapIntensity={2} emissive="#94a3b8" emissiveIntensity={0.15} />
          </mesh>
          {labels && <Label3D position={[0, 0.08, 0]} title="Reflektor dilepas" small color="#64748b" />}
        </group>
      )}
      <Screen width={0.7} height={0.5} position={[SCREEN_X, T, TORCH.z]} rotation={[0, -Math.PI / 2, 0]} frameColor="#34d399" />
      {on && (
        <>
          <Beam
            a={[TORCH.x + 0.03, TORCH.y, TORCH.z]}
            b={[SPOT_X, TORCH.y, TORCH.z]}
            r0={withR ? 0.05 : 0.055}
            r1={withR ? b.radius : 0.25}
            strength={withR ? 0.5 : 0.22}
            fadeEnd={withR ? 0.75 : 0.2}
          />
          <LightSpot
            radius={b.radius}
            scale={withR ? [1, 1] : [1.3, 0.95]}
            soft={withR ? 0.35 : 0.95}
            strength={b.strength}
            position={[SPOT_X, TORCH.y, TORCH.z]}
            rotation={[0, -Math.PI / 2, 0]}
          />
        </>
      )}
      {labels && <Label3D position={[TORCH.x - 0.08, TORCH.y + 0.09, TORCH.z]} title="Senter dibelah" sub="klik untuk nyala/mati" small color="#059669" />}
      {labels && withR && <Label3D position={[TORCH.x + 0.01, TORCH.y - 0.075, TORCH.z]} title="Reflektor cekung" small color="#0f766e" />}
    </group>
  );
};

/* -------------------------------------------------------------- station */

export const SpionStation: React.FC = () => {
  return (
    <group>
      <RoadBend />
      <Torch />
      <PaperTag text="Lampu Senter" color="#bbf7d0" position={[0.55, T, 0.5]} width={0.3} />
    </group>
  );
};
