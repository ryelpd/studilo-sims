import React, { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { SceneCamera } from '../../Viewport';
import { Flashlight, Screen, TABLE_TOP, ViewWindow } from '../../kit/props';
import { Beam, BeamPath, LightSpot } from '../../kit/light';
import { useDrag } from '../../kit/useDrag';
import { Label3D } from '../../Label3D';
import { PbrMaterial } from '../../textures';
import { setRoom, useUi } from '../../../../store/uiStore';
import { HOLE_R, PIN_BEAM_R, SAMPLES, setSifat, useSifat, getSifat } from '../../../../store/sifatStore';
import { TRANSMISSION, firstBlockingCard, rad, reflect, scatterDirections, type V2 } from '../../../../science/optics';
import { HoledCard, Pencil, WaterGlass } from './parts';

const T = TABLE_TOP;
/** beam height above the table for the torch stations */
const BY = 0.1;

/* ============================================================================
 * Stasiun 1 — Cahaya merambat lurus: torch → three holed cards → screen.
 * Each card slides sideways (z) on its own; the light only reaches the screen
 * when all three holes are on one straight line.
 * ========================================================================== */
const CARD_X = [-0.32, -0.04, 0.24];
const TORCH_X = -0.72;
const SCREEN_X = 0.62;

const CardDragger: React.FC<{ i: number }> = ({ i }) => {
  const z = useSifat((s) => s.cards[i]);
  const drag = useDrag({
    axis: 'z',
    planeY: T + 0.03,
    bounds: [[CARD_X[i], CARD_X[i]], [-0.12, 0.12]],
    getPosition: () => [CARD_X[i], T + 0.03, getSifat().cards[i]],
    onDrag: (p) => {
      const c = [...getSifat().cards] as [number, number, number];
      // snap gently onto the beam line
      c[i] = Math.abs(p.z) < 0.006 ? 0 : p.z;
      setSifat({ cards: c });
    },
  });
  const aligned = Math.abs(z) <= HOLE_R - PIN_BEAM_R;
  return (
    <group position={[CARD_X[i], T, z]}>
      <group {...drag.handlers}>
        <HoledCard rotation={[0, Math.PI / 2, 0]} holeY={BY - 0.03} holeR={HOLE_R} highlight={!aligned} />
        {/* grab handle: coloured knob on top */}
        <mesh position={[0, 0.265, 0]}>
          <sphereGeometry args={[0.018, 20, 14]} />
          <meshStandardMaterial color={['#f43f5e', '#22c55e', '#3b82f6'][i]} roughness={0.35} />
        </mesh>
      </group>
      {/* slide track on the table */}
      <mesh position={[0, 0.002, -z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[0.03, 0.3]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
      </mesh>
    </group>
  );
};

const LurusStation: React.FC = () => {
  const torch = useSifat((s) => s.torch);
  const cards = useSifat((s) => s.cards);
  const blocked = firstBlockingCard(cards, HOLE_R, PIN_BEAM_R);
  const start: THREE.Vector3Tuple = [TORCH_X + 0.12, T + BY, 0];
  const end: THREE.Vector3Tuple = blocked < 0 ? [SCREEN_X - 0.012, T + BY, 0] : [CARD_X[blocked] - 0.006, T + BY, 0];
  return (
    <>
      <SceneCamera target={[-0.05, T + 0.12, 0]} dir={[0.25, 0.55, 1]} fit={[1.6, 0.6]} minDistance={0.5} maxDistance={5} />
      <Flashlight position={[TORCH_X, T + BY, 0]} rotation={[0, Math.PI / 2, 0]} on={torch} onToggle={() => setSifat({ torch: !torch })} castLight angle={0.12} intensity={6} label="Senter" />
      <mesh position={[TORCH_X, T + BY / 2 - 0.01, 0]} castShadow>
        <boxGeometry args={[0.08, BY - 0.04, 0.06]} />
        <PbrMaterial tex="painted_wood" color="#a78bfa" roughness={0.5} clearcoat={0.4} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <CardDragger key={i} i={i} />
      ))}
      <Screen position={[SCREEN_X, T, 0]} rotation={[0, -Math.PI / 2, 0]} width={0.42} height={0.3} frameColor="#f472b6" />
      {torch && (
        <>
          <Beam a={start} b={end} r0={0.012} r1={0.016} strength={1.1} />
          {blocked < 0 ? (
            <LightSpot radius={0.03} position={[SCREEN_X - 0.014, T + BY, 0]} rotation={[0, -Math.PI / 2, 0]} strength={1.4} />
          ) : (
            <LightSpot radius={0.028} position={[CARD_X[blocked] - 0.0045, T + BY, cards[blocked] * 0]} rotation={[0, -Math.PI / 2, 0]} strength={1.1} color="#ffe9a8" />
          )}
        </>
      )}
      <Label3D position={[SCREEN_X, T + 0.36, 0]} title={blocked < 0 ? 'Cahaya sampai!' : 'Layar gelap'} color={blocked < 0 ? '#16a34a' : '#64748b'} side="center" small />
    </>
  );
};

/* ============================================================================
 * Stasiun 2 — Cahaya menembus benda bening: the chosen sample stands between
 * the torch and a screen; how much light gets through depends on its clarity.
 * ========================================================================== */
const SampleMesh: React.FC<{ id: keyof typeof SAMPLES }> = ({ id }) => {
  const high = useUi((s) => s.quality) === 'high';
  switch (id) {
    case 'gelas':
      return <WaterGlass level={0.012} r={0.045} h={0.14} />;
    case 'plastik':
      return (
        <mesh position={[0, 0.11, 0]} rotation={[0, Math.PI / 2, 0]}>
          <boxGeometry args={[0.2, 0.2, 0.004]} />
          {high ? (
            <meshPhysicalMaterial color="#f0f9ff" roughness={0.04} transmission={1} thickness={0.004} ior={1.45} transparent />
          ) : (
            <meshPhysicalMaterial color="#e0f2fe" roughness={0.05} transparent opacity={0.25} />
          )}
        </mesh>
      );
    case 'kalkir':
      return (
        <mesh position={[0, 0.11, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <planeGeometry args={[0.2, 0.2]} />
          <PbrMaterial tex="tracing_paper" color="#ffffff" roughness={0.75} transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      );
    case 'kacaEs':
      return (
        <mesh position={[0, 0.11, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[0.2, 0.2, 0.006]} />
          <PbrMaterial tex="frosted_glass" color="#f1f5f9" roughness={0.6} transparent opacity={0.72} />
        </mesh>
      );
    case 'karton':
      return (
        <mesh position={[0, 0.11, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
          <boxGeometry args={[0.2, 0.2, 0.006]} />
          <PbrMaterial tex="cardboard" color="#ffffff" roughness={0.92} />
        </mesh>
      );
    case 'kayu':
      return (
        <RoundedBox args={[0.07, 0.16, 0.16]} radius={0.006} position={[0, 0.08, 0]} castShadow receiveShadow>
          <PbrMaterial tex="rough_wood" color="#ffffff" roughness={0.85} />
        </RoundedBox>
      );
    case 'buku':
      return (
        <group position={[0, 0.1, 0]}>
          <RoundedBox args={[0.04, 0.2, 0.15]} radius={0.004} castShadow receiveShadow>
            <PbrMaterial tex="painted_wood" color="#3b82f6" roughness={0.5} clearcoat={0.4} />
          </RoundedBox>
          <mesh position={[0.0005, 0, 0]}>
            <boxGeometry args={[0.036, 0.19, 0.152]} />
            <meshStandardMaterial color="#fafaf9" roughness={0.9} />
          </mesh>
        </group>
      );
  }
};

const TembusStation: React.FC = () => {
  const torch = useSifat((s) => s.torch);
  const sample = useSifat((s) => s.sample);
  const k = TRANSMISSION[SAMPLES[sample].clarity];
  const sx = -0.05;
  const start: THREE.Vector3Tuple = [-0.52 + 0.12, T + BY, 0];
  return (
    <>
      <SceneCamera target={[0, T + 0.12, 0]} dir={[0.3, 0.5, 1]} fit={[1.3, 0.55]} minDistance={0.5} maxDistance={5} />
      <Flashlight position={[-0.52, T + BY, 0]} rotation={[0, Math.PI / 2, 0]} on={torch} onToggle={() => setSifat({ torch: !torch })} castLight angle={0.22} intensity={7} label="Senter" />
      <mesh position={[-0.52, T + BY / 2 - 0.01, 0]} castShadow>
        <boxGeometry args={[0.08, BY - 0.04, 0.06]} />
        <PbrMaterial tex="painted_wood" color="#a78bfa" roughness={0.5} clearcoat={0.4} />
      </mesh>
      <group position={[sx, T, 0]}>
        <SampleMesh id={sample} />
      </group>
      <Screen position={[0.5, T, 0]} rotation={[0, -Math.PI / 2, 0]} width={0.42} height={0.3} frameColor="#22d3ee" />
      {torch && (
        <>
          <Beam a={start} b={[sx - 0.04, T + BY, 0]} r0={0.025} r1={0.045} />
          {k > 0 && <Beam a={[sx + 0.04, T + BY, 0]} b={[0.488, T + BY, 0]} r0={k < 0.5 ? 0.06 : 0.05} r1={k < 0.5 ? 0.1 : 0.075} strength={k} color={k < 0.5 ? '#fffaf0' : '#fff6d8'} />}
          {k > 0 && <LightSpot radius={k < 0.5 ? 0.1 : 0.075} soft={k < 0.5 ? 0.85 : 0.45} position={[0.487, T + BY, 0]} rotation={[0, -Math.PI / 2, 0]} strength={k * 1.4} />}
          {/* light that does not pass shows up as a bright patch on the sample's front */}
          <LightSpot radius={0.04} position={[sx - (sample === 'kayu' ? 0.037 : sample === 'buku' ? 0.022 : sample === 'gelas' ? 0.048 : 0.006), T + BY, 0]} rotation={[0, -Math.PI / 2, 0]} strength={0.4 + (1 - k) * 0.6} />
        </>
      )}
    </>
  );
};

/* ============================================================================
 * Stasiun 3 — Cahaya dapat dipantulkan: the torch swings on an arc around a
 * surface lying flat on the table. A plane mirror sends one tidy beam out
 * (pantulan teratur); crumpled paper / rough wood scatter it every way
 * (pantulan baur).
 * ========================================================================== */
const PantulStation: React.FC = () => {
  const torch = useSifat((s) => s.torch);
  const surface = useSifat((s) => s.surface);
  const angle = useSifat((s) => s.torchAngle);
  const R = 0.42;
  const hitP: THREE.Vector3Tuple = [0, T + 0.012, 0];
  // the torch lives in the XY plane (z = 0) on an arc above the surface
  const a = rad(angle);
  const torchPos: THREE.Vector3Tuple = [-Math.sin(a) * R, T + 0.012 + Math.cos(a) * R, 0];
  const dIn: V2 = [Math.sin(a), -Math.cos(a)];
  const out = reflect(dIn, [0, 1]);
  const mirror = surface === 'cermin';
  const scatter = useMemo(() => scatterDirections([0, 1], 9, surface === 'kertas' ? 3 : 7), [surface]);

  // drag the torch handle sideways (x) → angle
  const drag = useDrag({
    axis: 'x',
    planeY: T + 0.3,
    bounds: [[-0.4, 0.4]],
    getPosition: () => [torchPos[0], T + 0.3, 0],
    onDrag: (p) => {
      const deg = THREE.MathUtils.clamp((Math.asin(THREE.MathUtils.clamp(-p.x / R, -0.95, 0.95)) * 180) / Math.PI, -60, 60);
      setSifat({ torchAngle: Math.round(deg) });
    },
  });

  const lens: THREE.Vector3Tuple = [torchPos[0] + dIn[0] * 0.12, torchPos[1] + dIn[1] * 0.12, 0];
  const outEnd: THREE.Vector3Tuple = [hitP[0] + out[0] * 0.5, hitP[1] + out[1] * 0.5, 0];
  return (
    <>
      <SceneCamera target={[0, T + 0.16, 0]} dir={[0.05, 0.3, 1]} fit={[1.2, 0.6]} minDistance={0.5} maxDistance={5} />
      {/* protractor arc + normal line, painted on a paper board behind */}
      <group position={[0, T, -0.16]}>
        <mesh position={[0, 0.25, 0]} receiveShadow>
          <boxGeometry args={[1.0, 0.5, 0.01]} />
          <PbrMaterial tex="construction_paper" color="#fefce8" roughness={0.95} />
        </mesh>
        <mesh position={[0, 0.012, 0.006]}>
          <ringGeometry args={[R - 0.004, R + 0.004, 64, 1, 0, Math.PI]} />
          <meshBasicMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[0, 0.012 + 0.23, 0.006]}>
          <planeGeometry args={[0.004, 0.46]} />
          <meshBasicMaterial color="#94a3b8" />
        </mesh>
      </group>
      {/* the surface */}
      <group position={[0, T, 0]}>
        {mirror ? (
          <>
            <RoundedBox args={[0.34, 0.012, 0.24]} radius={0.004} position={[0, 0.006, 0]} castShadow receiveShadow>
              <PbrMaterial tex="painted_wood" color="#38bdf8" roughness={0.4} clearcoat={0.5} />
            </RoundedBox>
            <mesh position={[0, 0.0125, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.31, 0.21]} />
              <meshStandardMaterial color="#ffffff" metalness={1} roughness={0.03} envMapIntensity={1.4} />
            </mesh>
          </>
        ) : surface === 'kertas' ? (
          <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow castShadow>
            <planeGeometry args={[0.32, 0.24, 24, 18]} />
            <PbrMaterial tex="crumpled_paper" color="#ffffff" roughness={0.95} normalScale={1.4} />
          </mesh>
        ) : (
          <RoundedBox args={[0.34, 0.014, 0.24]} radius={0.003} position={[0, 0.007, 0]} castShadow receiveShadow>
            <PbrMaterial tex="rough_wood" color="#ffffff" roughness={0.9} normalScale={1.2} />
          </RoundedBox>
        )}
      </group>
      {/* torch on the arc, aimed at the hit point */}
      <group position={torchPos} rotation={[0, 0, 0]}>
        <group rotation={[Math.PI / 2 - a, Math.PI / 2, 0, 'YXZ']}>
          <Flashlight position={[0, 0, 0]} on={torch} onToggle={() => setSifat({ torch: !torch })} dragHandlers={drag.handlers} label="Senter" />
        </group>
      </group>
      {torch && (
        <>
          <Beam a={lens} b={hitP} r0={0.012} r1={0.018} />
          <LightSpot radius={0.025} position={[0, T + 0.0135 + (mirror ? 0 : 0.004), 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[1 / Math.max(0.5, Math.cos(a)), 1]} strength={1.2} />
          {mirror ? (
            <>
              <Beam a={hitP} b={outEnd} r0={0.018} r1={0.024} />
              <LightSpot radius={0.03} position={[outEnd[0] * 0.98, outEnd[1], -0.15]} strength={1.1} />
            </>
          ) : (
            scatter.map((d, i) => <BeamPath key={i} points={[hitP, [d[0] * 0.24, T + 0.012 + d[1] * 0.24, ((i % 3) - 1) * 0.06]]} radius={0.006} spread={0.01} strength={0.4} />)
          )}
        </>
      )}
      <Label3D position={[0.34, T + 0.46, -0.16]} title={mirror ? 'Pantulan teratur' : 'Pantulan baur'} sub={mirror ? 'satu arah, rapi' : 'menyebar ke segala arah'} color="#b45309" side="center" small />
    </>
  );
};

/* ============================================================================
 * Stasiun 4 — Cahaya dapat dibiaskan: a pencil leaning in a glass of water
 * looks broken at the surface. The camera view is the student's own eye; a
 * "Pandangan Mata" window shows the side view where the break is obvious.
 * The submerged part is drawn where the eye *sees* it (raised & shifted).
 * ========================================================================== */
const GLASS_R = 0.045;
const LEVEL = 0.09;
const BiasStation: React.FC = () => {
  const px = useSifat((s) => s.pencilX);
  const dip = useSifat((s) => s.pencilDip);
  useThreeLocalClipping();
  const tilt = 0.36; // rad from vertical: the pencil leans on the right rim
  const L = 0.19;
  // tip rests on the bottom, left of centre; the slider moves it towards the side
  const tipX = THREE.MathUtils.clamp(-0.026 + px * 0.4, -0.036, -0.014);
  const tipY = 0.012;
  const wet = dip > 0.02;
  const level = wet ? 0.012 + (LEVEL - 0.012) * dip : 0.012;
  // looking through the round glass the water acts like a lens: the part under
  // water appears stretched sideways (×1.45) and raised towards the surface
  // (apparent depth ≈ real ÷ 1.33), so the pencil seems to bend at the surface
  const k = 1.45;
  const lift = 1 / 1.33;
  const above = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, 1, 0), -(T + level))], [level]);
  const below = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, -1, 0), T + level)], [level]);
  return (
    <>
      <SceneCamera target={[-0.1, T + 0.1, 0]} dir={[0.06, 0.12, 1]} fit={[0.95, 0.42]} minDistance={0.3} maxDistance={4} />
      <WaterGlass position={[0, T, 0]} r={GLASS_R} h={0.15} level={level} />
      {/* real pencil above the surface (all of it when the glass is empty) */}
      <group position={[tipX, T + tipY, 0]} rotation={[0, 0, -tilt]}>
        <ClippedPencil planes={wet ? above : []} length={L} />
      </group>
      {/* what the eye sees under water */}
      {wet && (
        <group position={[0, T + level, 0]} scale={[k, lift, 1]}>
          <group position={[tipX, tipY - level, 0.002]} rotation={[0, 0, -tilt]}>
            <ClippedPencil planes={below} length={L} />
          </group>
        </group>
      )}
      <ViewWindow
        position={[-0.36, T + 0.16, -0.1]}
        rotation={[0, 0.35, 0]}
        eye={[0, T + 0.08, 0.45]}
        look={[0, T + 0.08, 0]}
        fov={24}
        size={[0.27, 0.18]}
        title="Pandangan Mata"
        sub="dari samping gelas"
        hudKey="bias"
        frameColor="#06b6d4"
      />
      {wet && <Label3D position={[0.06, T + level, 0]} title="Permukaan air" color="#0284c7" side="right" small />}
    </>
  );
};

/** Pencil whose materials are clipped by the given planes. */
const ClippedPencil: React.FC<{ planes: THREE.Plane[]; length: number }> = ({ planes, length }) => {
  const ref = React.useRef<THREE.Group>(null);
  useEffect(() => {
    ref.current?.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) {
        m.clippingPlanes = planes.length ? planes : null;
        m.needsUpdate = true;
      }
    });
  });
  return (
    <group ref={ref}>
      <Pencil length={length} />
    </group>
  );
};

function useThreeLocalClipping() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.localClippingEnabled = true;
  }, [gl]);
  return gl;
}

export const StationLab: React.FC = () => {
  const station = useSifat((s) => s.station);
  useEffect(() => {
    // bright room for reflection & refraction, dark room shows the straight beam best
    setRoom(station === 'lurus' ? 'gelap' : station === 'tembus' ? 'gelap' : 'terang');
  }, [station]);
  return (
    <>
      {station === 'lurus' && <LurusStation />}
      {station === 'tembus' && <TembusStation />}
      {station === 'pantul' && <PantulStation />}
      {station === 'bias' && <BiasStation />}
    </>
  );
};
