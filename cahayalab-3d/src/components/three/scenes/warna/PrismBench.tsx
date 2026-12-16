import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SceneCamera } from '../../Viewport';
import { Classroom, Flashlight, Screen, TABLE_TOP } from '../../kit/props';
import { Beam, BeamPath, LightSpot } from '../../kit/light';
import { useDrag } from '../../kit/useDrag';
import { canvasTexture, FONT } from '../../kit/canvasTex';
import { PbrMaterial } from '../../textures';
import { Label3D } from '../../Label3D';
import { useUi } from '../../../../store/uiStore';
import { getWarna, setWarna, useWarna } from '../../../../store/warnaStore';
import { prismPolygon, type V2 } from '../../../../science/optics';
import { PRISM, PRISM_SCREEN, tracePrism } from '../../../../science/warna';

/* ============================================================================
 * 3A · Prisma Kaca — dark room. A white torch shines along the table into an
 * equilateral glass prism on a turntable; the beam is traced (top view) for
 * each of the 7 rainbow colours with the exaggerated-dispersion glass index
 * and fans out onto a white screen: Me-Ji-Ku-Hi-Bi-Ni-U. Turning the prism
 * (drag the pink ring) can also make the light reflect inside or miss.
 * ========================================================================== */

const Y = TABLE_TOP;
/** turntable top (prism stands here) */
const PLATE_TOP = Y + 0.06;
const PRISM_H = 0.12;
/** height of the light beam above the floor */
export const BEAM_Y = PLATE_TOP + 0.055;
const to3 = (p: V2): THREE.Vector3Tuple => [p[0], BEAM_Y, p[1]];
const RING_R = 0.14;

function usePrismGeometry() {
  return useMemo(() => {
    const poly = prismPolygon([0, 0], PRISM.side, 0);
    const shape = new THREE.Shape(poly.map(([a, b]) => new THREE.Vector2(a, -b)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: PRISM_H - 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0.002, 0);
    g.computeVertexNormals();
    const edges = new THREE.EdgesGeometry(g, 30);
    return { g, edges };
  }, []);
}

/** Static dial ring under the turntable: ticks every 10° (slider value). */
function useDialTexture() {
  return useMemo(
    () =>
      canvasTexture(512, 512, (c, w) => {
        const cx = w / 2;
        const R = w / 2;
        c.clearRect(0, 0, w, w);
        c.fillStyle = '#fdf2f8';
        c.beginPath();
        c.arc(cx, cx, R, 0, Math.PI * 2);
        c.fill();
        for (let a = -40; a <= 40; a += 5) {
          const phi = ((90 + PRISM.baseDeg + a) * Math.PI) / 180;
          const major = a % 10 === 0;
          const r0 = R * (major ? 0.8 : 0.85);
          c.strokeStyle = a === 0 ? '#e11d74' : '#7a2950';
          c.lineWidth = a === 0 ? 7 : major ? 4 : 2;
          c.beginPath();
          c.moveTo(cx + Math.cos(phi) * r0, cx + Math.sin(phi) * r0);
          c.lineTo(cx + Math.cos(phi) * R * 0.97, cx + Math.sin(phi) * R * 0.97);
          c.stroke();
          if (major) {
            c.save();
            c.translate(cx + Math.cos(phi) * R * 0.88, cx + Math.sin(phi) * R * 0.88);
            c.rotate(phi + Math.PI / 2);
            c.fillStyle = a === 0 ? '#e11d74' : '#5b1838';
            c.font = `800 ${a === 0 ? 30 : 24}px ${FONT}`;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(a > 0 ? `+${a}` : String(a), 0, -2);
            c.restore();
          }
        }
      }),
    [],
  );
}

const GlassMaterial: React.FC = () => {
  const high = useUi((s) => s.quality) === 'high';
  return high ? (
    <meshPhysicalMaterial
      color="#f7fcff"
      transmission={1}
      ior={1.55}
      thickness={0.1}
      roughness={0.03}
      dispersion={5}
      attenuationColor="#e3f4ff"
      attenuationDistance={0.9}
      specularIntensity={1}
      clearcoat={1}
      clearcoatRoughness={0.05}
      envMapIntensity={1.4}
    />
  ) : (
    <meshPhysicalMaterial color="#e6f5ff" transparent opacity={0.32} roughness={0.05} metalness={0} clearcoat={1} envMapIntensity={1.4} depthWrite={false} />
  );
};

const Turntable: React.FC<{ angle: number }> = ({ angle }) => {
  const { g, edges } = usePrismGeometry();
  const dial = useDialTexture();
  const start = useRef<{ pointer: number | null; angle: number }>({ pointer: null, angle: 0 });
  const drag = useDrag({
    axis: 'xz',
    planeY: PLATE_TOP - 0.01,
    onStart: () => {
      start.current = { pointer: null, angle: getWarna().prismAngle };
    },
    onDrag: (p) => {
      const a = (Math.atan2(p.z - PRISM.center[1], p.x - PRISM.center[0]) * 180) / Math.PI;
      const s = start.current;
      if (s.pointer === null) {
        s.pointer = a;
        return;
      }
      let d = a - s.pointer;
      d = ((((d + 180) % 360) + 360) % 360) - 180;
      setWarna({ prismAngle: Math.round(THREE.MathUtils.clamp(s.angle + d, PRISM.minDeg, PRISM.maxDeg)) });
    },
  });
  const rotY = (-(PRISM.baseDeg + angle) * Math.PI) / 180;
  return (
    <group position={[PRISM.center[0], Y, PRISM.center[1]]}>
      {/* static wooden base + dial */}
      <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.175, 0.18, 0.03, 48]} />
        <PbrMaterial tex="painted_wood" color="#fbcfe8" roughness={0.5} clearcoat={0.4} />
      </mesh>
      <mesh position={[0, 0.0305, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[0.118, 0.175, 64]} />
        <meshStandardMaterial map={dial} roughness={0.7} transparent />
      </mesh>
      {/* rotating plate with the prism and the pink handle ring */}
      <group rotation={[0, rotY, 0]}>
        <mesh position={[0, 0.045, 0]} castShadow receiveShadow {...drag.handlers}>
          <cylinderGeometry args={[0.115, 0.115, 0.03, 48]} />
          <PbrMaterial tex="toy_plastic" color="#f8fafc" roughness={0.35} clearcoat={0.6} />
        </mesh>
        {/* pointer to the dial */}
        <mesh position={[0, 0.062, 0.1]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.012, 0.03, 3]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.045, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow {...drag.handlers}>
          <torusGeometry args={[RING_R, 0.009, 12, 72]} />
          <PbrMaterial tex="toy_plastic" color="#e11d74" roughness={0.3} clearcoat={0.8} />
        </mesh>
        <mesh position={[0, 0.06, RING_R]} castShadow {...drag.handlers}>
          <cylinderGeometry args={[0.016, 0.018, 0.05, 20]} />
          <PbrMaterial tex="toy_plastic" color="#e11d74" roughness={0.3} clearcoat={0.8} />
        </mesh>
        <mesh geometry={g} position={[0, PLATE_TOP - Y, 0]} castShadow>
          <GlassMaterial />
        </mesh>
        <lineSegments geometry={edges} position={[0, PLATE_TOP - Y, 0]}>
          <lineBasicMaterial color="#d9f2ff" transparent opacity={0.55} />
        </lineSegments>
      </group>
    </group>
  );
};

/** Wooden cradle that holds the torch at beam height. */
const TorchCradle: React.FC<{ x: number; z: number }> = ({ x, z }) => {
  const h = BEAM_Y - Y - 0.03;
  return (
    <group position={[x, Y, z]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.16, h, 0.07]} />
        <PbrMaterial tex="painted_wood" color="#60a5fa" roughness={0.45} clearcoat={0.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, h + 0.01, s * 0.03]} castShadow>
          <boxGeometry args={[0.12, 0.024, 0.012]} />
          <PbrMaterial tex="painted_wood" color="#60a5fa" roughness={0.45} clearcoat={0.4} />
        </mesh>
      ))}
    </group>
  );
};

export const PrismBench: React.FC = () => {
  const on = useWarna((s) => s.prismTorch);
  const angle = useWarna((s) => s.prismAngle);
  const trace = useMemo(() => tracePrism(angle), [angle]);
  const lens = to3(PRISM.torch);
  const torchPos: THREE.Vector3Tuple = [PRISM.torch[0] - 0.12, BEAM_Y, PRISM.torch[1]];
  const scr = PRISM_SCREEN;
  const scrRot = Math.atan2(scr.normal[0], scr.normal[1]);
  const inPoints = trace.rays[0].points;
  const whiteEnd = trace.entry ? to3(trace.entry) : to3(inPoints[inPoints.length - 1]);

  return (
    <>
      <SceneCamera target={[-0.08, Y + 0.1, -0.16]} dir={[-0.22, 0.9, 1]} fit={[1.5, 0.8]} minDistance={0.5} maxDistance={6} />
      <Classroom />
      <TorchCradle x={PRISM.torch[0] - 0.12} z={PRISM.torch[1]} />
      <Flashlight position={torchPos} rotation={[0, Math.PI / 2, 0]} on={on} color="#ffffff" onToggle={() => setWarna({ prismTorch: !on })} label="Senter cahaya putih" />
      <Turntable angle={angle} />
      <Screen position={[scr.center[0], Y, scr.center[1]]} rotation={[0, scrRot, 0]} width={scr.half * 2} height={0.3} frameColor="#f472b6" />
      <Label3D position={[-0.06, PLATE_TOP + 0.02, 0.17]} title="Prisma kaca" sub="seret cincin merah muda untuk memutar" side="left" small color="#be185d" />

      {on && (
        <>
          <Beam a={lens} b={whiteEnd} r0={0.011} r1={0.013} color="#ffffff" fadeEnd={0.95} />
          {trace.entry &&
            trace.rays.map((r) => (
              <BeamPath key={r.band.key} points={r.points.slice(1).map(to3)} color={r.band.hex} radius={0.0045} spread={0.0006} strength={0.85} />
            ))}
          {trace.rays.map((r) =>
            r.onScreen ? (
              <LightSpot
                key={r.band.key}
                radius={0.021}
                color={r.band.hex}
                strength={1}
                soft={0.7}
                scale={[0.85, 3]}
                position={[r.onScreen[0] + scr.normal[0] * 0.009, BEAM_Y, r.onScreen[1] + scr.normal[1] * 0.009]}
                rotation={[0, scrRot, 0]}
              />
            ) : null,
          )}
          {/* the prism glints where the light goes in */}
          {trace.entry && <pointLight position={[trace.entry[0] - 0.05, BEAM_Y + 0.02, trace.entry[1]]} intensity={0.06} distance={0.25} decay={2} color="#ffffff" />}
        </>
      )}
    </>
  );
};
