import React, { useMemo, useRef } from 'react';
import { useFrame, type ThreeElements, type ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { RealEye } from '../../kit/eye';
import { SceneCamera } from '../../Viewport';
import { Apple, Classroom, Flashlight, TABLE_TOP, ViewWindow } from '../../kit/props';
import { Beam } from '../../kit/light';
import { canvasTexture } from '../../kit/canvasTex';
import { PbrMaterial } from '../../textures';
import { Label3D } from '../../Label3D';
import { setWarna, useWarna } from '../../../../store/warnaStore';
import { LIGHT_FILTERS, type FilterId, type ObjectId } from '../../../../science/optics';
import { FILTER_IDS, OBJECT_IDS, seenBeam, seenLabel } from '../../../../science/warna';

/* ============================================================================
 * 3B · Mengapa Benda Tampak Berwarna? — dark room. A torch on a clamp stand
 * shines through a colour-filter wheel (putih / merah / hijau / biru) onto a
 * red apple, a green leaf, a blue block and white paper. The spot light
 * really takes the filter colour, so under green light the apple goes dark.
 * Thin beams: torch → each object (light colour) and object → model eye in
 * the reflected colour (none when the object looks dark).
 * ========================================================================== */

const Y = TABLE_TOP;
const OBJ_Z = -0.06;
export const OBJ_X: Record<ObjectId, number> = { apel: -0.39, daun: -0.13, balok: 0.13, kertas: 0.39 };
/** point on each object the light hits / leaves from */
const HIT_Y: Record<ObjectId, number> = { apel: 0.06, daun: 0.025, balok: 0.06, kertas: 0.055 };
const SHORT: Record<ObjectId, string> = { apel: 'Apel', daun: 'Daun', balok: 'Balok', kertas: 'Kertas' };

const TORCH = new THREE.Vector3(-0.66, Y + 0.48, 0.3);
const AIM = new THREE.Vector3(0.02, Y + 0.02, OBJ_Z);
const TORCH_DIR = AIM.clone().sub(TORCH).normalize();
const TORCH_Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), TORCH_DIR);
const LENS = TORCH.clone().addScaledVector(TORCH_DIR, 0.14);
const EYE = new THREE.Vector3(0.66, Y + 0.2, 0.34);
const EYE_LOOK = new THREE.Vector3(0, Y + 0.05, OBJ_Z);

/* ------------------------------------------------------------ props */

function leafGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, 24, 10);
  const p = g.attributes.position;
  const L = 0.21;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5; // 0 … 1 along the leaf
    const v = p.getY(i) * 2; // −1 … 1 across
    const w = Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.02)), 0.85) * 0.055 * (1 - 0.25 * u);
    const x = (u - 0.5) * L;
    const z = v * w;
    // curl the sides up and arch the middle
    const y = Math.pow(Math.abs(v), 2) * w * 0.55 + Math.sin(Math.PI * u) * 0.012;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

const Leaf: React.FC<{ onPick: (e: ThreeEvent<MouseEvent>) => void } & Omit<ThreeElements['group'], 'onClick'>> = ({ onPick, ...rest }) => {
  const geo = useMemo(() => leafGeometry(), []);
  return (
    <group {...rest} onClick={onPick}>
      <mesh geometry={geo} position={[0, 0.004, 0]} castShadow receiveShadow>
        <PbrMaterial tex="leaf_surface" color="#ffffff" roughness={0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-0.1, 0.006, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.0025, 0.003, 0.05, 8]} />
        <meshStandardMaterial color="#3f6b1f" roughness={0.7} />
      </mesh>
    </group>
  );
};

/** White construction paper folded into a tent card. */
const PaperTent: React.FC<{ onPick: (e: ThreeEvent<MouseEvent>) => void } & Omit<ThreeElements['group'], 'onClick'>> = ({ onPick, ...rest }) => (
  <group {...rest} onClick={onPick}>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[0, 0.05, s * 0.026]} rotation={[s * 0.5, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.15, 0.11, 0.0015]} />
        <PbrMaterial tex="construction_paper" color="#ffffff" roughness={0.9} />
      </mesh>
    ))}
  </group>
);

function filterWheelTexture() {
  return canvasTexture(512, 512, (c, w) => {
    const cx = w / 2;
    const R = w / 2;
    c.clearRect(0, 0, w, w);
    c.fillStyle = '#334155';
    c.beginPath();
    c.arc(cx, cx, R * 0.98, 0, Math.PI * 2);
    c.fill();
    FILTER_IDS.forEach((id, k) => {
      const th = (k * Math.PI) / 2; // counter-clockwise, y up
      const x = cx + Math.cos(th) * R * 0.62;
      const y = cx - Math.sin(th) * R * 0.62;
      c.save();
      c.globalCompositeOperation = 'destination-out';
      c.beginPath();
      c.arc(x, y, R * 0.31, 0, Math.PI * 2);
      c.fill();
      c.restore();
      if (id !== 'putih') {
        c.fillStyle = LIGHT_FILTERS[id].hex + 'a6';
        c.beginPath();
        c.arc(x, y, R * 0.31, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = '#f8fafc';
      c.lineWidth = 10;
      c.beginPath();
      c.arc(x, y, R * 0.32, 0, Math.PI * 2);
      c.stroke();
    });
    c.fillStyle = '#e2e8f0';
    c.beginPath();
    c.arc(cx, cx, R * 0.1, 0, Math.PI * 2);
    c.fill();
  });
}

const WHEEL_OFF = 0.05;
const WHEEL_R = 0.08;

/** Filter wheel in front of the lens; the chosen window turns down onto the lens. */
const FilterWheel: React.FC<{ filter: FilterId }> = ({ filter }) => {
  const tex = useMemo(() => filterWheelTexture(), []);
  const disc = useRef<THREE.Mesh>(null);
  const k = FILTER_IDS.indexOf(filter);
  useFrame((_, dt) => {
    const m = disc.current;
    if (!m) return;
    const goal = -Math.PI / 2 - (k * Math.PI) / 2;
    let d = goal - m.rotation.z;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    m.rotation.z += d * (1 - Math.exp(-dt * 8));
  });
  return (
    <group position={[0, WHEEL_OFF, 0.132]}>
      <mesh
        ref={disc}
        onClick={(e) => {
          e.stopPropagation();
          setWarna({ filter: FILTER_IDS[(k + 1) % FILTER_IDS.length] });
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <circleGeometry args={[WHEEL_R, 64]} />
        <meshStandardMaterial map={tex} transparent roughness={0.4} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* axle to the torch head */}
      <mesh position={[0, 0, -0.008]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.007, 0.007, 0.018, 12]} />
        <PbrMaterial tex="flashlight_metal" color="#cbd5e1" metalness={0.85} roughness={0.3} />
      </mesh>
    </group>
  );
};

/** Clamp stand that holds the torch above the table (behind the torch). */
const ClampStand: React.FC = () => {
  const back = new THREE.Vector3(TORCH_DIR.x, 0, TORCH_DIR.z).normalize().multiplyScalar(-0.14);
  const bx = TORCH.x + back.x;
  const bz = TORCH.z + back.z;
  const top = TORCH.y + 0.06;
  const armLen = Math.hypot(back.x, back.z);
  const armYaw = Math.atan2(-back.x, -back.z);
  return (
    <group>
      <RoundedBox args={[0.18, 0.025, 0.16]} radius={0.008} smoothness={3} position={[bx, Y + 0.0125, bz]} castShadow receiveShadow>
        <PbrMaterial tex="painted_wood" color="#8b5cf6" roughness={0.45} clearcoat={0.5} />
      </RoundedBox>
      <mesh position={[bx, (Y + top) / 2, bz]} castShadow>
        <cylinderGeometry args={[0.009, 0.009, top - Y, 12]} />
        <PbrMaterial tex="flashlight_metal" color="#cbd5e1" metalness={0.85} roughness={0.3} />
      </mesh>
      <group position={[(bx + TORCH.x) / 2, top, (bz + TORCH.z) / 2]} rotation={[0, armYaw, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.007, 0.007, armLen + 0.02, 10]} />
          <PbrMaterial tex="flashlight_metal" color="#cbd5e1" metalness={0.85} roughness={0.3} />
        </mesh>
      </group>
      <mesh position={[TORCH.x, (top + TORCH.y + 0.03) / 2, TORCH.z]} castShadow>
        <boxGeometry args={[0.02, top - TORCH.y - 0.02, 0.02]} />
        <PbrMaterial tex="toy_plastic" color="#8b5cf6" roughness={0.4} />
      </mesh>
    </group>
  );
};

/** Model eye on a little stand, looking at the objects. */
const ModelEye: React.FC = () => {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    g.current?.lookAt(EYE_LOOK);
  });
  return (
    <group>
      <mesh position={[EYE.x, (Y + EYE.y - 0.05) / 2, EYE.z]} castShadow>
        <cylinderGeometry args={[0.008, 0.012, EYE.y - 0.05 - Y, 10]} />
        <PbrMaterial tex="painted_wood" color="#f472b6" roughness={0.45} />
      </mesh>
      <mesh position={[EYE.x, Y + 0.008, EYE.z]} castShadow receiveShadow>
        <cylinderGeometry args={[0.05, 0.055, 0.016, 24]} />
        <PbrMaterial tex="painted_wood" color="#f472b6" roughness={0.45} />
      </mesh>
      <group ref={g} position={EYE}>
        {/* lookAt aims local +Z; the realistic eye looks along its +X */}
        <RealEye r={0.048} rotation={[0, -Math.PI / 2, 0]} />
      </group>
      <Label3D position={[EYE.x, EYE.y + 0.08, EYE.z]} title="Mata" side="center" small color="#be185d" />
    </group>
  );
};

/* ------------------------------------------------------------ scene */

export const ColorObjectsBench: React.FC = () => {
  const on = useWarna((s) => s.lampOn);
  const filter = useWarna((s) => s.filter);
  const focus = useWarna((s) => s.focus);
  const f = LIGHT_FILTERS[filter];
  // the real lamp uses the filter's (nearly pure) linear colour, so absorption is honest
  const lampColor = useMemo(() => new THREE.Color().setRGB(...LIGHT_FILTERS[filter].rgb), [filter]);
  const pick = (id: ObjectId) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setWarna({ focus: id });
  };
  const hit = (id: ObjectId): THREE.Vector3Tuple => [OBJ_X[id], Y + HIT_Y[id], OBJ_Z];
  const eyeEnd = (id: ObjectId): THREE.Vector3Tuple => {
    const a = new THREE.Vector3(...hit(id));
    const e = EYE.clone().sub(a);
    const L = e.length();
    return a.addScaledVector(e.normalize(), L - 0.055).toArray();
  };
  const lensT = LENS.toArray() as THREE.Vector3Tuple;

  return (
    <>
      <SceneCamera target={[-0.1, Y + 0.16, 0.05]} dir={[0.08, 0.55, 1]} fit={[1.75, 0.9]} minDistance={0.5} maxDistance={6} />
      <Classroom />
      <ClampStand />
      <group position={TORCH} quaternion={TORCH_Q}>
        <Flashlight on={on} color={lampColor} castLight angle={0.62} intensity={7} distance={2.2} onToggle={() => setWarna({ lampOn: !on })} />
        <FilterWheel filter={filter} />
      </group>
      <Label3D position={[TORCH.x + 0.02, TORCH.y + 0.13, TORCH.z]} title="Senter + roda filter" sub={`Cahaya ${filter === 'putih' ? 'putih' : f.name.toLowerCase()}`} side="left" small color="#be185d" />

      {/* the four objects */}
      <Apple position={[OBJ_X.apel, Y, OBJ_Z]} onClick={pick('apel')} />
      <Leaf position={[OBJ_X.daun, Y, OBJ_Z]} rotation={[0, 0.5, 0]} onPick={pick('daun')} />
      <RoundedBox args={[0.1, 0.1, 0.1]} radius={0.008} smoothness={3} position={[OBJ_X.balok, Y + 0.05, OBJ_Z]} rotation={[0, 0.35, 0]} castShadow receiveShadow onClick={pick('balok')}>
        <PbrMaterial tex="painted_wood" color="#2f62e6" roughness={0.45} clearcoat={0.35} />
      </RoundedBox>
      <PaperTent position={[OBJ_X.kertas, Y, OBJ_Z]} rotation={[0, -0.25, 0]} onPick={pick('kertas')} />
      {/* focus marker: a pink paper ring under the chosen object */}
      <mesh position={[OBJ_X[focus], Y + 0.002, OBJ_Z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.085, 0.1, 48]} />
        <meshStandardMaterial color="#ec4899" roughness={0.8} emissive="#ec4899" emissiveIntensity={0.35} />
      </mesh>
      {OBJECT_IDS.map((id) => (
        <Label3D
          key={id}
          position={[OBJ_X[id], Y + 0.16, OBJ_Z]}
          title={SHORT[id]}
          sub={on ? `tampak ${seenLabel(id, filter)}` : 'tidak terlihat'}
          side="center"
          small
          active={id === focus}
          onClick={() => setWarna({ focus: id })}
          color="#be185d"
        />
      ))}
      <ModelEye />

      {on &&
        OBJECT_IDS.map((id) => {
          const sb = seenBeam(id, filter);
          return (
            <React.Fragment key={id}>
              <Beam a={lensT} b={hit(id)} r0={0.004} r1={0.007} color={filter === 'putih' ? '#ffffff' : f.hex} strength={0.75} fadeEnd={0.9} />
              {!sb.dark && <Beam a={hit(id)} b={eyeEnd(id)} r0={0.005} r1={0.004} color={sb.hex} strength={0.5 + 0.5 * sb.strength} fadeEnd={0.9} />}
            </React.Fragment>
          );
        })}

      {/* what the model eye sees, mirrored into the inspector */}
      <ViewWindow eye={EYE.toArray() as THREE.Vector3Tuple} look={EYE_LOOK.toArray() as THREE.Vector3Tuple} fov={42} size={[0, 0]} hudKey="warna-eye" />
    </>
  );
};
