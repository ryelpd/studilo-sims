import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { PbrMaterial } from '../../textures';
import { CRAYON, Flashlight, Screen, TABLE_TOP } from '../../kit/props';
import { Beam, LightSpot } from '../../kit/light';
import { useDrag } from '../../kit/useDrag';
import { canvasTexture, FONT, redraw } from '../../kit/canvasTex';
import { Label3D } from '../../Label3D';
import { roomDark } from '../../Viewport';
import { getBayangan, setBayangan, useBayangan, type PuppetShape } from '../../../../store/bayanganStore';
import { useUi } from '../../../../store/uiStore';
import { clampObject, clampTorch, materialShadow, RIG, shadowRig } from '../../../../science/bayangan';
import type { Clarity } from '../../../../science/optics';
import { drawMask, EDGE_POINTS, HOLDER, kancilShape, MASK, OBJ_SIZE, type MaskKind } from './shapes';

/* ============================================================================
 * Sub-Lab 2A — Panggung Bayangan (exp 1 "jarak" and exp 3 "bahan").
 * A wooden rail runs diagonally over the table (rig-local +X). The torch and
 * the object ride on sliding carriages (axis-locked dragging along the rail),
 * the white screen stands at the far end. The shadow on the screen is drawn
 * geometrically: silhouette mask × shadowScale, soft rim from penumbra(),
 * darkness from shadowDarkness(), clipped to the torch's lit circle.
 * ========================================================================== */

export const RIG_POS: THREE.Vector3Tuple = [0.02, TABLE_TOP, 0.1];
export const RIG_YAW = 0.55;
const RAIL_LEN = RIG.railTo - RIG.railFrom;

const overlayVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const overlayFrag = /* glsl */ `
  uniform sampler2D uMask;
  uniform vec2 uSize;
  uniform vec2 uAxis;
  uniform float uScale;
  uniform vec2 uMaskMin;
  uniform vec2 uMaskSize;
  uniform float uSpotR;
  uniform float uAlpha;
  uniform float uDark;
  varying vec2 vUv;
  void main() {
    vec2 p = (vUv - 0.5) * uSize;
    vec2 q = (p - uAxis) / uScale;
    vec2 m = (q - uMaskMin) / uMaskSize;
    float inside = step(0.0, m.x) * step(m.x, 1.0) * step(0.0, m.y) * step(m.y, 1.0);
    vec4 t = texture2D(uMask, clamp(m, 0.0, 1.0));
    float a = max(t.r * uDark, t.g) * t.a * inside;
    float d = length(p - uAxis);
    float spot = 1.0 - smoothstep(uSpotR * 0.72, uSpotR * 1.04, d);
    gl_FragColor = vec4(0.015, 0.012, 0.03, a * spot * uAlpha);
  }
`;

/** Dark silhouette on the screen (rendered over the LightSpot). */
const ShadowOverlay: React.FC<{ kind: MaskKind; scale: number; rim: number; spotR: number; darkness: number; on: boolean }> = ({ kind, scale, rim, spotR, darkness, on }) => {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const tex = useMemo(() => {
    const t = canvasTexture(Math.round(MASK.w * MASK.px), Math.round(MASK.h * MASK.px), () => {});
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 1;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    return t;
  }, []);
  // soft rim measured in the object plane = rim on the screen ÷ scale
  const blurM = Math.round((rim / scale) * 2000) / 2000;
  useEffect(() => {
    redraw(tex, (ctx, w, h) => drawMask(ctx, w, h, kind, blurM));
  }, [tex, kind, blurM]);
  useEffect(() => () => tex.dispose(), [tex]);
  const uniforms = useMemo(
    () => ({
      uMask: { value: tex },
      uSize: { value: new THREE.Vector2(RIG.screenW, RIG.screenH) },
      uAxis: { value: new THREE.Vector2(0, RIG.axisY - (0.03 + RIG.screenH / 2)) },
      uScale: { value: 1 },
      uMaskMin: { value: new THREE.Vector2(MASK.uMin, MASK.vMin) },
      uMaskSize: { value: new THREE.Vector2(MASK.w, MASK.h) },
      uSpotR: { value: 0.2 },
      uAlpha: { value: 0 },
      uDark: { value: 1 },
    }),
    [tex],
  );
  useFrame(() => {
    const u = mat.current?.uniforms;
    if (!u) return;
    u.uScale.value = scale;
    u.uSpotR.value = spotR;
    u.uAlpha.value = on ? 0.62 + 0.36 * roomDark.k : 0;
    u.uDark.value = darkness;
  });
  return (
    <mesh position={[0, 0.03 + RIG.screenH / 2, 0.0072]} renderOrder={8}>
      <planeGeometry args={[RIG.screenW, RIG.screenH]} />
      <shaderMaterial ref={mat} vertexShader={overlayVert} fragmentShader={overlayFrag} uniforms={uniforms} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-6} />
    </mesh>
  );
};

/** Wooden rail with a printed centimetre ruler on top. */
const Rail: React.FC = () => {
  const ruler = useMemo(
    () =>
      canvasTexture(2048, 64, (c, w, h) => {
        c.fillStyle = '#fef3c7';
        c.fillRect(0, 0, w, h);
        const pxPerCm = w / (RAIL_LEN * 100);
        c.strokeStyle = '#3f3f46';
        c.fillStyle = '#27272a';
        c.font = `700 ${h * 0.4}px ${FONT}`;
        c.textAlign = 'center';
        for (let i = 0; i <= RAIL_LEN * 100; i++) {
          const x = i * pxPerCm;
          const big = i % 10 === 0;
          c.lineWidth = big ? 2.5 : 1.2;
          c.beginPath();
          c.moveTo(x, 0);
          c.lineTo(x, h * (big ? 0.45 : i % 5 === 0 ? 0.32 : 0.2));
          c.stroke();
          if (big && i > 0 && i < RAIL_LEN * 100 - 2) c.fillText(String(i), x, h * 0.9);
        }
      }),
    [],
  );
  const cx = (RIG.railFrom + RIG.railTo) / 2;
  return (
    <group>
      <mesh position={[cx, RIG.railTop / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[RAIL_LEN, RIG.railTop, 0.08]} />
        <PbrMaterial tex="rough_wood" repeat={[RAIL_LEN / 0.8, 0.1]} color="#e7c9a0" roughness={0.75} />
      </mesh>
      <mesh position={[cx, RIG.railTop + 0.0008, 0.026]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[RAIL_LEN, 0.026]} />
        <meshStandardMaterial map={ruler} roughness={0.7} />
      </mesh>
      {/* groove the carriages slide in */}
      <mesh position={[cx, RIG.railTop + 0.0006, -0.012]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[RAIL_LEN - 0.02, 0.012]} />
        <meshStandardMaterial color="#6b4a2b" roughness={0.9} />
      </mesh>
    </group>
  );
};

/** Sliding carriage with a violet grip knob (shows it can be dragged). */
const Carriage: React.FC<{ color: string; handlers: ReturnType<typeof useDrag>['handlers'] }> = ({ color, handlers }) => (
  <group {...handlers}>
    <RoundedBox args={[0.07, 0.04, 0.084]} radius={0.008} smoothness={3} position={[0, RIG.railTop + 0.02, 0]} castShadow receiveShadow>
      <PbrMaterial tex="painted_wood" color={color} roughness={0.45} clearcoat={0.5} />
    </RoundedBox>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[0, RIG.railTop + 0.022, s * 0.047]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.011, 0.011, 0.07, 20]} />
        <PbrMaterial tex="toy_plastic" color="#7c3aed" roughness={0.35} clearcoat={0.6} />
      </mesh>
    ))}
  </group>
);

const Rod: React.FC<{ top: number; r?: number }> = ({ top, r = HOLDER.rodR }) => {
  const bottom = RIG.railTop + 0.04;
  return (
    <mesh position={[0, (bottom + top) / 2, 0]}>
      <cylinderGeometry args={[r, r, top - bottom, 12]} />
      <PbrMaterial tex="rough_wood" color="#c08a55" roughness={0.7} />
    </mesh>
  );
};

/** The kancil wayang cut from construction paper, on a thin bamboo stick. */
const Wayang: React.FC = () => {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(kancilShape(), { depth: 0.003, bevelEnabled: false, curveSegments: 10 });
    g.translate(0, 0, -0.0015);
    return g;
  }, []);
  return (
    <group position={[0, RIG.axisY, 0]}>
      <mesh geometry={geo} rotation={[0, -Math.PI / 2, 0]}>
        <PbrMaterial tex="construction_paper" color="#c2410c" roughness={0.85} />
      </mesh>
    </group>
  );
};

const PuppetObject: React.FC<{ shape: PuppetShape }> = ({ shape }) => {
  if (shape === 'wayang')
    return (
      <>
        <Wayang />
        <Rod top={RIG.axisY - OBJ_SIZE.wayang.hv + 0.006} r={0.0028} />
      </>
    );
  if (shape === 'kubus')
    return (
      <>
        <RoundedBox args={[0.08, 0.08, 0.08]} radius={0.006} smoothness={3} position={[0, RIG.axisY, 0]}>
          <PbrMaterial tex="painted_wood" color={CRAYON[5]} roughness={0.4} clearcoat={0.6} />
        </RoundedBox>
        <Rod top={RIG.axisY - 0.038} />
      </>
    );
  return (
    <>
      <mesh position={[0, RIG.axisY, 0]}>
        <sphereGeometry args={[0.045, 40, 28]} />
        <PbrMaterial tex="toy_plastic" color={CRAYON[0]} roughness={0.28} clearcoat={0.9} />
      </mesh>
      <Rod top={RIG.axisY - 0.043} />
    </>
  );
};

/** Exp 3: dark wood block / tracing paper / clear plastic sheet in a little clip. */
const MaterialObject: React.FC<{ material: Clarity }> = ({ material }) => {
  const balanced = useUi((s) => s.quality) === 'balanced';
  const s = OBJ_SIZE.plat.hu * 2;
  return (
    <>
      {material === 'gelap' && (
        <RoundedBox args={[0.04, s, s]} radius={0.004} smoothness={2} position={[0, RIG.axisY, 0]}>
          <PbrMaterial tex="rough_wood" color="#8a5a2e" roughness={0.75} />
        </RoundedBox>
      )}
      {material === 'buram' && (
        <mesh position={[0, RIG.axisY, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[s, s]} />
          <PbrMaterial tex="tracing_paper" color="#f8f4e8" roughness={0.8} transparent opacity={0.82} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      )}
      {material === 'bening' && (
        <mesh position={[0, RIG.axisY, 0]}>
          <boxGeometry args={[0.004, s, s]} />
          {balanced ? (
            <meshStandardMaterial color="#dff6ff" roughness={0.05} transparent opacity={0.22} depthWrite={false} />
          ) : (
            <meshPhysicalMaterial color="#ffffff" roughness={0.04} transmission={1} ior={1.49} thickness={0.004} transparent opacity={1} envMapIntensity={1.2} clearcoat={1} />
          )}
        </mesh>
      )}
      {/* clip */}
      <mesh position={[0, RIG.axisY - s / 2 - 0.006, 0]}>
        <boxGeometry args={[0.014, 0.014, 0.03]} />
        <meshStandardMaterial color="#52525b" metalness={0.7} roughness={0.35} />
      </mesh>
      <Rod top={RIG.axisY - s / 2 - 0.01} />
    </>
  );
};

export const ShadowStage: React.FC<{ mode: 'jarak' | 'bahan' }> = ({ mode }) => {
  const torchX = clampTorch(useBayangan((s) => s.torchX));
  const objX = clampObject(torchX, useBayangan((s) => s.objX));
  const on = useBayangan((s) => s.torchOn);
  const shape = useBayangan((s) => s.shape);
  const material = useBayangan((s) => s.material);
  const rig = useRef<THREE.Group>(null);
  const r = shadowRig(torchX, objX);
  const kind: MaskKind = mode === 'bahan' ? 'plat' : shape;
  const size = OBJ_SIZE[kind];
  // the near face of a thick object sets the silhouette size
  const nearScale = r.lightToScreen / Math.max(0.02, r.lightToObject - (mode === 'bahan' && material === 'gelap' ? 0.02 : size.depth));
  const darkness = mode === 'bahan' ? materialShadow(material).darkness : 1;

  const toLocal = (p: THREE.Vector3) => (rig.current ? rig.current.worldToLocal(p.clone()) : p.clone());
  const toWorld = (x: number) => (rig.current ? rig.current.localToWorld(new THREE.Vector3(x, RIG.axisY, 0)) : new THREE.Vector3());
  const torchDrag = useDrag({
    axis: 'xz',
    planeY: TABLE_TOP + RIG.axisY,
    getPosition: () => toWorld(getBayangan().torchX),
    onDrag: (p) => {
      const x = clampTorch(toLocal(p).x);
      const st = getBayangan();
      setBayangan({ torchX: x, objX: clampObject(x, st.objX) });
    },
  });
  const objDrag = useDrag({
    axis: 'xz',
    planeY: TABLE_TOP + RIG.axisY,
    getPosition: () => toWorld(clampObject(getBayangan().torchX, getBayangan().objX)),
    onDrag: (p) => setBayangan({ objX: clampObject(getBayangan().torchX, toLocal(p).x) }),
  });

  const lens: THREE.Vector3Tuple = [r.lensX, RIG.axisY, 0];
  const hit: THREE.Vector3Tuple = [RIG.screenX - 0.008, RIG.axisY, 0];
  const k = r.lightToScreen / r.lightToObject;
  const edge = ([u, v]: [number, number]): THREE.Vector3Tuple => [RIG.screenX - 0.008, RIG.axisY + v * k, u * k];
  const top = size.hv;

  return (
    <group ref={rig} position={RIG_POS} rotation={[0, RIG_YAW, 0]}>
      <Rail />
      {/* rail end stops */}
      {[RIG.railFrom, RIG.railTo].map((x) => (
        <mesh key={x} position={[x, RIG.railTop + 0.012, 0]} castShadow>
          <boxGeometry args={[0.02, 0.024, 0.09]} />
          <PbrMaterial tex="painted_wood" color="#7c3aed" roughness={0.45} />
        </mesh>
      ))}

      {/* torch on its carriage */}
      <group position={[torchX, 0, 0]}>
        <Carriage color="#facc15" handlers={torchDrag.handlers} />
        <mesh position={[0, (RIG.railTop + 0.04 + RIG.axisY - 0.026) / 2, 0]} castShadow>
          <cylinderGeometry args={[0.006, 0.006, RIG.axisY - 0.026 - RIG.railTop - 0.04, 12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.3} />
        </mesh>
        <mesh position={[0, RIG.axisY - 0.03, 0]} castShadow>
          <boxGeometry args={[0.03, 0.012, 0.03]} />
          <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.35} />
        </mesh>
        <Flashlight
          position={[0, RIG.axisY, 0]}
          rotation={[0, Math.PI / 2, 0]}
          on={on}
          castLight
          angle={RIG.beamAngle * 1.12}
          intensity={2.4}
          distance={4}
          onToggle={() => setBayangan({ torchOn: !getBayangan().torchOn })}
          dragHandlers={torchDrag.handlers}
          label="Senter"
        />
      </group>

      {/* object on its carriage */}
      <group position={[objX, 0, 0]}>
        <group {...objDrag.handlers}>
          {mode === 'jarak' ? <PuppetObject shape={shape} /> : <MaterialObject material={material} />}
        </group>
        <Carriage color={mode === 'jarak' ? '#22c55e' : '#06b6d4'} handlers={objDrag.handlers} />
        <Label3D position={[0, RIG.axisY + top + 0.05, 0]} title="Benda" small side="center" color="#7c3aed" />
      </group>

      {/* screen */}
      <group position={[RIG.screenX, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <Screen width={RIG.screenW} height={RIG.screenH} frameColor="#a78bfa" />
        {on && <LightSpot radius={r.spotR} position={[0, RIG.axisY, 0.0068]} strength={0.6} soft={0.35} />}
        <ShadowOverlay kind={kind} scale={nearScale} rim={r.rim} spotR={r.spotR} darkness={darkness} on={on} />
        <Label3D position={[0, RIG.screenH + 0.1, 0]} title="Layar" sub={on ? (darkness < 0.1 ? 'hampir tanpa bayangan' : `bayangan ${(Math.round(r.scale * 2) / 2).toLocaleString('id-ID')}× besar benda`) : 'senter mati'} small side="center" color="#7c3aed" />
      </group>

      {/* light: the beam cone and three rays grazing the object's edges */}
      {on && (
        <>
          <Beam a={lens} b={hit} r0={0.032} r1={r.spotR * 0.92} strength={0.55} fadeEnd={0.5} />
          {darkness > 0.1 && (
            <>
              {EDGE_POINTS[kind].map((p, i) => (
                <Beam key={i} a={lens} b={edge(p)} r0={0.0025} r1={0.004} color="#fde047" strength={0.9} fadeEnd={0.9} />
              ))}
            </>
          )}
        </>
      )}
    </group>
  );
};
