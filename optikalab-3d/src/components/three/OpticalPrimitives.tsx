import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Line, Text } from '@react-three/drei';
import * as THREE from 'three';
import { getBrushedMetalMaps } from './pbr/textures';

// ---------------------------------------------------------------------------
// Shared PBR material presets
// ---------------------------------------------------------------------------

/** Top of the optical rail as rendered by the scenes (rail y = -1.95, half-height 0.11). */
export const RAIL_TOP_Y = -1.84;

export const ANODIZED_BLACK = { color: '#1d2025', metalness: 0.72, roughness: 0.42 } as const;
const STAINLESS = { color: '#c9ced4', metalness: 1, roughness: 0.28 } as const;

/** HDR colour (values > 1) so the bloom pass picks it up as a light source. */
function useHdrColor(color: string, intensity: number) {
  return useMemo(() => new THREE.Color(color).multiplyScalar(intensity), [color, intensity]);
}

/** Dispose a geometry created in useMemo once it is replaced or unmounted. */
function useDisposable<T extends { dispose: () => void }>(obj: T) {
  useEffect(() => () => obj.dispose(), [obj]);
  return obj;
}

// ---------------------------------------------------------------------------
// Laboratory mounts: post + post-holder + rail carrier
// ---------------------------------------------------------------------------

interface PostMountProps {
  /** Local y where the post meets the optic (bottom of the mount ring). */
  topY: number;
  /** Local y of the rail top. */
  baseY?: number;
}

/** Stainless optical post in a black post-holder, clamped to a rail carrier. */
export const PostMount3D: React.FC<PostMountProps> = ({ topY, baseY = RAIL_TOP_Y }) => {
  const span = topY - baseY;
  if (span <= 0.05) return null;
  const carrierH = 0.12;
  const holderH = Math.min(span * 0.55, 0.9);
  const postBottom = baseY + carrierH;
  return (
    <group>
      {/* Rail carrier */}
      <mesh position={[0, baseY + carrierH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.55, carrierH, 0.95]} />
        <meshStandardMaterial {...ANODIZED_BLACK} />
      </mesh>
      {/* Thumbscrew */}
      <mesh position={[0, baseY + carrierH / 2, 0.55]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.16, 16]} />
        <meshStandardMaterial {...STAINLESS} />
      </mesh>
      {/* Post holder */}
      <mesh position={[0, postBottom + holderH / 2, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.1, holderH, 24]} />
        <meshStandardMaterial {...ANODIZED_BLACK} />
      </mesh>
      {/* Stainless post */}
      <mesh position={[0, (postBottom + topY) / 2, 0]} castShadow>
        <cylinderGeometry args={[0.065, 0.065, topY - postBottom, 20]} />
        <meshStandardMaterial {...STAINLESS} />
      </mesh>
    </group>
  );
};

// ---------------------------------------------------------------------------
// Light rays
// ---------------------------------------------------------------------------

interface RayBeam3DProps {
  start: [number, number, number];
  end: [number, number, number];
  color?: string;
  radius?: number;
  opacity?: number;
  animatePhoton?: boolean;
}

export const RayBeam3D: React.FC<RayBeam3DProps> = ({
  start,
  end,
  color = '#ef4444',
  radius = 0.026,
  opacity = 0.95,
  animatePhoton = true,
}) => {
  const photonRef = useRef<THREE.Mesh>(null);
  const { mid, length, quaternion, startVec, endVec } = useMemo(() => {
    const s = new THREE.Vector3(...start);
    const e = new THREE.Vector3(...end);
    const dir = new THREE.Vector3().subVectors(e, s);
    const len = dir.length();
    const m = new THREE.Vector3().addVectors(s, e).multiplyScalar(0.5);
    const q = new THREE.Quaternion();
    if (len > 0.0001) {
      q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    }
    return { mid: m, length: len, quaternion: q, startVec: s, endVec: e };
  }, [start[0], start[1], start[2], end[0], end[1], end[2]]);

  // Laser core is emitted light: HDR so it blooms; the halo is a faint additive scatter.
  const coreColor = useHdrColor(color, 3.2 * opacity);
  const haloColor = useHdrColor(color, 1);
  const photonColor = useHdrColor('#ffffff', 6);

  useFrame(({ clock }) => {
    if (!animatePhoton || !photonRef.current || length < 0.05) return;
    const t = (clock.getElapsedTime() * 0.65) % 1;
    photonRef.current.position.lerpVectors(startVec, endVec, t);
  });

  if (length < 0.01) return null;

  return (
    <group>
      <mesh position={mid} quaternion={quaternion}>
        <cylinderGeometry args={[radius, radius, length, 10, 1, true]} />
        <meshBasicMaterial color={coreColor} transparent={opacity < 1} opacity={Math.min(1, opacity + 0.05)} fog={false} />
      </mesh>
      <mesh position={mid} quaternion={quaternion}>
        <cylinderGeometry args={[radius * 3, radius * 3, length, 12, 1, true]} />
        <meshBasicMaterial
          color={haloColor}
          transparent
          opacity={opacity * 0.16}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          fog={false}
        />
      </mesh>
      {animatePhoton && (
        <mesh ref={photonRef} position={start}>
          <sphereGeometry args={[radius * 2.2, 12, 12]} />
          <meshBasicMaterial color={photonColor} fog={false} />
        </mesh>
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Virtual-ray extensions (dashed)
// ---------------------------------------------------------------------------

interface DashedRay3DProps {
  points: [number, number, number][];
  color?: string;
  lineWidth?: number;
  dashSize?: number;
  gapSize?: number;
}

export const DashedRay3D: React.FC<DashedRay3DProps> = ({
  points,
  color = '#64748b',
  lineWidth = 1.8,
  dashSize = 0.22,
  gapSize = 0.14,
}) => {
  if (points.length < 2) return null;
  return (
    <Line
      points={points}
      color={color}
      lineWidth={lineWidth}
      dashed
      dashSize={dashSize}
      gapSize={gapSize}
    />
  );
};

// ---------------------------------------------------------------------------
// Optical glass
// ---------------------------------------------------------------------------

interface GlassLens3DProps {
  variant: 'convex' | 'concave' | 'bifocal' | 'cylindrical';
  height?: number;
  thickness?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** Glass tint, used as the volume attenuation colour. */
  color?: string;
  /** Stand the lens on a post + carrier down to the rail (only for upright lenses on the bench). */
  mounted?: boolean;
  /** No retaining ring (e.g. the crystalline lens inside the eye). */
  bare?: boolean;
}

export const GlassLens3D: React.FC<GlassLens3DProps> = ({
  variant,
  height = 3.4,
  thickness = 0.42,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color = '#7dd3fc',
  mounted = false,
  bare = false,
}) => {
  const geometry = useDisposable(
    useMemo(() => {
      const halfH = height / 2;
      const pts: THREE.Vector2[] = [];
      const steps = 32;
      // A real lens keeps a thin cylindrical edge so the mount ring has something to hold.
      const edge = thickness * 0.08;

      if (variant === 'convex' || variant === 'bifocal') {
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          pts.push(new THREE.Vector2(t * halfH, edge + Math.sqrt(Math.max(0, 1 - t * t)) * thickness));
        }
        for (let i = steps; i >= 0; i--) {
          const t = i / steps;
          pts.push(new THREE.Vector2(t * halfH, -(edge + Math.sqrt(Math.max(0, 1 - t * t)) * thickness)));
        }
        return new THREE.LatheGeometry(pts, 64);
      }

      if (variant === 'concave') {
        const centerHalf = thickness * 0.25;
        const edgeHalf = thickness * 0.95;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          pts.push(new THREE.Vector2(t * halfH, centerHalf + t * t * (edgeHalf - centerHalf)));
        }
        for (let i = steps; i >= 0; i--) {
          const t = i / steps;
          pts.push(new THREE.Vector2(t * halfH, -(centerHalf + t * t * (edgeHalf - centerHalf))));
        }
        return new THREE.LatheGeometry(pts, 64);
      }

      // Cylindrical extruded slab
      const shape = new THREE.Shape();
      shape.moveTo(-thickness * 0.4, -halfH);
      shape.quadraticCurveTo(thickness * 0.65, 0, -thickness * 0.4, halfH);
      shape.lineTo(-thickness * 0.85, halfH);
      shape.lineTo(-thickness * 0.85, -halfH);
      shape.closePath();
      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: height * 0.65,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        curveSegments: 24,
      });
      geom.center();
      return geom;
    }, [variant, height, thickness])
  );

  // Crown glass: near-colourless, tint only builds up through the volume.
  const attenuation = useMemo(() => new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45), [color]);

  const meshRot: [number, number, number] = variant === 'cylindrical' ? [0, 0, 0] : [0, 0, Math.PI / 2];
  const ringTube = Math.max(0.05, thickness * 0.16);
  const ringRadius = height / 2 + ringTube * 0.4;

  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geometry} rotation={meshRot} castShadow>
        <meshPhysicalMaterial
          color="#ffffff"
          transmission={1}
          thickness={thickness * 2}
          roughness={0.03}
          metalness={0}
          ior={1.52}
          dispersion={0.6}
          attenuationColor={attenuation}
          attenuationDistance={2.2}
          specularIntensity={1}
          envMapIntensity={1.3}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Black anodised retaining ring */}
      {variant !== 'cylindrical' && !bare && (
        <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
          <torusGeometry args={[ringRadius, ringTube, 16, 96]} />
          <meshStandardMaterial {...ANODIZED_BLACK} />
        </mesh>
      )}
      {variant === 'bifocal' && (
        <mesh position={[0, -height * 0.22, 0]} rotation={[0, Math.PI / 2, 0]}>
          <ringGeometry args={[0.1, height * 0.22, 32, 1, 0, Math.PI]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.25}
            roughness={0.05}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}
      {mounted && variant !== 'cylindrical' && <PostMount3D topY={-ringRadius - ringTube} />}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Mirrors
// ---------------------------------------------------------------------------

interface CurvedMirror3DProps {
  variant: 'plane' | 'concave' | 'convex';
  height?: number;
  position?: [number, number, number];
  /** Stand the mirror on a post + carrier down to the rail. */
  mounted?: boolean;
}

export const CurvedMirror3D: React.FC<CurvedMirror3DProps> = ({
  variant,
  height = 3.4,
  position = [0, 0, 0],
  mounted = false,
}) => {
  const { frontGeo, backGeo } = useMemo(() => {
    if (variant === 'plane') {
      const f = new THREE.BoxGeometry(0.06, height, height * 0.85);
      f.translate(-0.04, 0, 0);
      const b = new THREE.BoxGeometry(0.1, height + 0.12, height * 0.85 + 0.12);
      b.translate(0.04, 0, 0);
      return { frontGeo: f, backGeo: b };
    }
    // Cylinder axis is rotated onto Z so the mirror's cross-section is an arc in the XY plane.
    // After rotateX(π/2) a cylinder vertex at angle θ lies at (r·sinθ, −r·cosθ).
    //  - concave (centre of curvature at x = −R): arc around θ = +π/2, vertex at x = 0
    //  - convex  (centre of curvature at x = +R): arc around θ = −π/2, vertex at x = 0
    const radius = 5.4;
    const arcAngle = 0.64;
    const thetaMid = variant === 'concave' ? Math.PI / 2 : -Math.PI / 2;
    const centreX = variant === 'concave' ? -radius : radius;
    const backRadius = radius + (variant === 'concave' ? 0.12 : -0.12);
    const build = (r: number, h: number) => {
      const g = new THREE.CylinderGeometry(r, r, h, 64, 1, true, thetaMid - arcAngle / 2, arcAngle);
      g.rotateX(Math.PI / 2);
      g.translate(centreX, 0, 0);
      return g;
    };
    return { frontGeo: build(radius, height * 0.85), backGeo: build(backRadius, height * 0.85 + 0.1) };
  }, [variant, height]);

  useEffect(
    () => () => {
      frontGeo.dispose();
      backGeo.dispose();
    },
    [frontGeo, backGeo]
  );

  const halfArc = variant === 'plane' ? height / 2 : 5.4 * Math.sin(0.32);

  return (
    <group position={position}>
      {/* Front-surface protected silver */}
      <mesh geometry={frontGeo} castShadow>
        <meshPhysicalMaterial
          color="#f4f6f8"
          metalness={1}
          roughness={0.02}
          envMapIntensity={1.5}
          clearcoat={0.4}
          clearcoatRoughness={0.05}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Black anodised backing plate */}
      <mesh geometry={backGeo} castShadow>
        <meshStandardMaterial {...ANODIZED_BLACK} side={THREE.DoubleSide} />
      </mesh>
      {mounted && <PostMount3D topY={-halfArc - 0.06} />}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Optical rail
// ---------------------------------------------------------------------------

interface OpticalRail3DProps {
  length?: number;
  y?: number;
  showRuler?: boolean;
  focalCm?: number;
  showFocalMarkers?: boolean;
  /** Scene x of the ruler's zero; when omitted the labels show the distance from the centre. */
  rulerZeroX?: number;
}

/** Engraved millimetre scale on the rail's front face: minor tick every 1 cm, major every 5 cm. */
const RailScale: React.FC<{ length: number; z: number; y: number }> = ({ length, z, y }) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const ticks = useMemo(() => {
    const arr: { x: number; major: boolean }[] = [];
    const n = Math.floor(length / 2 / 0.2);
    for (let i = -n; i <= n; i++) arr.push({ x: i * 0.2, major: i % 5 === 0 });
    return arr;
  }, [length]);

  useEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    ticks.forEach((t, i) => {
      const h = t.major ? 0.085 : 0.045;
      m.makeScale(1, h, 1).setPosition(t.x, y + 0.035 - h / 2, z);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [ticks, y, z]);

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, ticks.length]}>
      <boxGeometry args={[0.012, 1, 0.004]} />
      <meshStandardMaterial color="#e8eaed" roughness={0.6} metalness={0} />
    </instancedMesh>
  );
};

export const OpticalRail3D: React.FC<OpticalRail3DProps> = ({
  length = 17,
  y = -1.9,
  showRuler = false,
  focalCm = 15,
  showFocalMarkers = false,
  rulerZeroX,
}) => {
  const brushed = useMemo(() => getBrushedMetalMaps([Math.max(1, length / 3), 1]), [length]);
  const fU = focalCm / 5;

  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let x = -8; x <= 8; x += 1) arr.push(x);
    return arr;
  }, []);

  // Profile: wide base (y-0.11 .. y+0.03) with a narrower dovetail ridge on top (.. y+0.11).
  const baseH = 0.14;
  const ridgeH = 0.08;
  const baseW = 1.0;
  const ridgeW = 0.46;

  return (
    <group>
      <mesh position={[0, y - 0.11 + baseH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, baseH, baseW]} />
        <meshStandardMaterial
          {...ANODIZED_BLACK}
          roughnessMap={brushed.roughnessMap}
          normalMap={brushed.normalMap}
          normalScale={new THREE.Vector2(0.25, 0.25)}
        />
      </mesh>
      <mesh position={[0, y + 0.03 + ridgeH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, ridgeH, ridgeW]} />
        <meshStandardMaterial
          {...ANODIZED_BLACK}
          roughnessMap={brushed.roughnessMap}
          normalMap={brushed.normalMap}
          normalScale={new THREE.Vector2(0.25, 0.25)}
        />
      </mesh>
      {/* End caps */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[(side * (length + 0.06)) / 2, y - 0.11 + baseH / 2 + 0.01, 0]} castShadow>
          <boxGeometry args={[0.06, baseH + 0.04, baseW + 0.04]} />
          <meshStandardMaterial color="#2b2f36" metalness={0.5} roughness={0.5} />
        </mesh>
      ))}
      <RailScale length={length} z={baseW / 2 + 0.003} y={y - 0.11 + baseH / 2} />

      {/* Principal optical axis line */}
      <Line
        points={[
          [-length / 2, 0, 0],
          [length / 2, 0, 0],
        ]}
        color="#64748b"
        lineWidth={1.2}
        dashed
        dashSize={0.25}
        gapSize={0.18}
      />

      {/* Focal Markers (F and 2F) */}
      {showFocalMarkers && (
        <group>
          {[
            { x: -fU, label: 'F₁' },
            { x: -2 * fU, label: '2F₁' },
            { x: fU, label: 'F₂' },
            { x: 2 * fU, label: '2F₂' },
          ]
            .filter((m) => Math.abs(m.x) <= length / 2)
            .map((m) => (
              <group key={m.label} position={[m.x, 0, 0]}>
                <mesh>
                  <sphereGeometry args={[0.08, 16, 16]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.3} roughness={0.4} />
                </mesh>
                <Billboard position={[0, -0.35, 0.1]}>
                  <Text fontSize={0.28} color="#0f172a" anchorX="center" anchorY="middle" outlineWidth={0.012} outlineColor="#ffffff">
                    {m.label}
                  </Text>
                </Billboard>
              </group>
            ))}
        </group>
      )}

      {/* Optional 3D Ruler ticks (Alat Ukur) */}
      {showRuler && (
        <group position={[0, y + 0.13, 0.62]}>
          {ticks.map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.03, 0.04, 0.14]} />
                <meshBasicMaterial color="#0284c7" />
              </mesh>
              <Billboard position={[0, -0.12, 0.42]}>
                <Text fontSize={0.22} color="#0369a1" anchorX="center" outlineWidth={0.02} outlineColor="#ffffff">
                  {`${rulerZeroX === undefined ? Math.abs(x * 5) : Math.round((x - rulerZeroX) * 5)}cm`}
                </Text>
              </Billboard>
            </group>
          ))}
        </group>
      )}
    </group>
  );
};

interface Protractor3DProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  radius?: number;
}

export const Protractor3D: React.FC<Protractor3DProps> = ({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  radius = 2.4,
}) => {
  const degreeMarks = useMemo(() => {
    const marks: { angle: number; label?: string }[] = [];
    for (let deg = 0; deg <= 180; deg += 15) {
      marks.push({
        angle: (deg * Math.PI) / 180,
        label: deg % 30 === 0 ? `${Math.abs(90 - deg)}°` : undefined,
      });
    }
    return marks;
  }, []);

  return (
    <group position={position} rotation={rotation}>
      <mesh>
        <ringGeometry args={[radius * 0.25, radius, 48, 1, 0, Math.PI]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.18}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh>
        <ringGeometry args={[radius - 0.03, radius, 48, 1, 0, Math.PI]} />
        <meshBasicMaterial color="#0284c7" side={THREE.DoubleSide} />
      </mesh>
      {degreeMarks.map((m, i) => {
        const cx = Math.cos(m.angle) * (radius - 0.12);
        const cy = Math.sin(m.angle) * (radius - 0.12);
        return (
          <group key={i}>
            <Line
              points={[
                [Math.cos(m.angle) * (radius - 0.26), Math.sin(m.angle) * (radius - 0.26), 0.01],
                [Math.cos(m.angle) * radius, Math.sin(m.angle) * radius, 0.01],
              ]}
              color="#0369a1"
              lineWidth={m.label ? 2 : 1}
            />
            {m.label && (
              <Billboard position={[cx * 0.8, cy * 0.8, 0.02]}>
                <Text fontSize={0.18} color="#0c4a6e" anchorX="center" anchorY="middle">
                  {m.label}
                </Text>
              </Billboard>
            )}
          </group>
        );
      })}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Object candle / image
// ---------------------------------------------------------------------------

interface CandleOrArrow3DProps {
  x: number;
  heightU: number; // signed: negative if inverted
  isVirtual?: boolean;
  isObject?: boolean;
  label?: string;
  /** Where the object's stand meets a surface (rail top by default). */
  standBaseY?: number;
}

export const CandleOrArrow3D: React.FC<CandleOrArrow3DProps> = ({
  x,
  heightU,
  isVirtual = false,
  isObject = false,
  label,
  standBaseY = RAIL_TOP_Y,
}) => {
  const flameRef = useRef<THREE.Group>(null);
  const absH = Math.max(0.25, Math.abs(heightU));
  const inverted = heightU < 0;

  useFrame(({ clock }) => {
    if (!flameRef.current) return;
    const t = clock.getElapsedTime();
    const s = 1 + Math.sin(t * 11) * 0.06 + Math.sin(t * 23.7) * 0.03;
    flameRef.current.scale.set(1 - (s - 1) * 0.5, s, 1 - (s - 1) * 0.5);
    flameRef.current.rotation.z = Math.sin(t * 3.1) * 0.04;
  });

  const bodyH = absH * 0.72;
  const flameH = absH * 0.28;
  const bodyR = 0.14;

  // Real images are drawn in amber wax, the object in ivory wax, virtual images as a cyan "ghost".
  const waxColor = isObject ? '#f3ede1' : '#f59e5b';
  const flameCore = useHdrColor(isVirtual ? '#9be7ff' : '#ffe3a1', isVirtual ? 2.2 : 7);
  const flameOuter = useHdrColor(isVirtual ? '#38bdf8' : '#ff8a2a', isVirtual ? 1 : 2.6);

  return (
    <group position={[x, 0, 0]}>
      <group rotation={[0, 0, inverted ? Math.PI : 0]}>
        {/* Wax body */}
        <mesh position={[0, bodyH / 2, 0]} castShadow={!isVirtual} receiveShadow={!isVirtual}>
          <cylinderGeometry args={[bodyR, bodyR * 1.08, bodyH, 32]} />
          {isVirtual ? (
            <meshPhysicalMaterial
              color="#7dd3fc"
              emissive="#0ea5e9"
              emissiveIntensity={0.45}
              transparent
              opacity={0.42}
              roughness={0.2}
              depthWrite={false}
            />
          ) : (
            <meshPhysicalMaterial
              color={waxColor}
              roughness={0.55}
              transmission={0.22}
              thickness={0.35}
              attenuationColor={isObject ? '#f1cf96' : '#f08a3c'}
              attenuationDistance={0.35}
              sheen={0.5}
              sheenColor="#fff4e0"
              sheenRoughness={0.6}
            />
          )}
        </mesh>
        {/* Wick */}
        <mesh position={[0, bodyH + flameH * 0.12, 0]}>
          <cylinderGeometry args={[0.012, 0.012, flameH * 0.25, 6]} />
          <meshStandardMaterial color="#1a1410" roughness={0.9} transparent={isVirtual} opacity={isVirtual ? 0.4 : 1} />
        </mesh>
        {/* Flame: bright core + soft additive envelope (bloom does the glow) */}
        <group ref={flameRef} position={[0, bodyH + flameH * 0.15, 0]}>
          <mesh position={[0, flameH * 0.32, 0]} scale={[1, 1.9, 1]}>
            <sphereGeometry args={[flameH * 0.2, 16, 16]} />
            <meshBasicMaterial color={flameCore} transparent opacity={isVirtual ? 0.6 : 1} fog={false} />
          </mesh>
          <mesh position={[0, flameH * 0.4, 0]} scale={[1, 2.1, 1]}>
            <sphereGeometry args={[flameH * 0.3, 16, 16]} />
            <meshBasicMaterial
              color={flameOuter}
              transparent
              opacity={isVirtual ? 0.25 : 0.4}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              fog={false}
            />
          </mesh>
        </group>
      </group>
      {/* Objects stand on a post down to the rail; images are optical, they float. */}
      {isObject && !inverted && <PostMount3D topY={0} baseY={standBaseY} />}
      {label && (
        <Billboard position={[0, inverted ? -absH - 0.35 : absH + 0.35, 0]}>
          <Text
            fontSize={0.26}
            color={isVirtual ? '#0284c7' : '#0f172a'}
            anchorX="center"
            outlineWidth={0.014}
            outlineColor="#ffffff"
          >
            {label}
          </Text>
        </Billboard>
      )}
    </group>
  );
};

// ---------------------------------------------------------------------------
// Laser source
// ---------------------------------------------------------------------------

interface LaserEmitter3DProps {
  position: [number, number, number];
  rotationZ?: number;
  beamColor?: string;
}

export const LaserEmitter3D: React.FC<LaserEmitter3DProps> = ({
  position,
  rotationZ = 0,
  beamColor = '#ef4444',
}) => {
  const apertureColor = useHdrColor(beamColor, 5);
  const brushed = useMemo(() => getBrushedMetalMaps([1, 1]), []);
  return (
    <group position={position} rotation={[0, 0, rotationZ]}>
      {/* Anodised housing */}
      <mesh castShadow>
        <cylinderGeometry args={[0.17, 0.2, 0.95, 40]} />
        <meshStandardMaterial
          {...ANODIZED_BLACK}
          roughnessMap={brushed.roughnessMap}
          normalMap={brushed.normalMap}
          normalScale={new THREE.Vector2(0.2, 0.2)}
        />
      </mesh>
      {/* Knurled brass focus collar */}
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.19, 0.19, 0.16, 40]} />
        <meshStandardMaterial color="#c8953a" metalness={1} roughness={0.3} />
      </mesh>
      {/* Output window */}
      <mesh position={[0, 0.455, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.02, 32]} />
        <meshPhysicalMaterial color="#ffffff" transmission={1} roughness={0.02} thickness={0.02} ior={1.5} />
      </mesh>
      {/* Emitting aperture */}
      <mesh position={[0, 0.47, 0]}>
        <sphereGeometry args={[0.055, 16, 16]} />
        <meshBasicMaterial color={apertureColor} fog={false} />
      </mesh>
      {/* Rear cap with power LED */}
      <mesh position={[0, -0.5, 0]} castShadow>
        <cylinderGeometry args={[0.15, 0.15, 0.08, 32]} />
        <meshStandardMaterial {...STAINLESS} />
      </mesh>
      <mesh position={[0.1, -0.5, 0.1]}>
        <sphereGeometry args={[0.025, 8, 8]} />
        <meshBasicMaterial color={apertureColor} fog={false} />
      </mesh>
    </group>
  );
};
