import React, { useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Billboard, Line, Text } from '@react-three/drei';
import * as THREE from 'three';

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
  radius = 0.032,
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
  }, [start, end]);

  useFrame(({ clock }) => {
    if (!animatePhoton || !photonRef.current || length < 0.05) return;
    const t = (clock.getElapsedTime() * 0.65) % 1;
    photonRef.current.position.lerpVectors(startVec, endVec, t);
  });

  if (length < 0.01) return null;

  return (
    <group>
      {/* Core laser beam */}
      <mesh position={mid} quaternion={quaternion}>
        <cylinderGeometry args={[radius, radius, length, 10]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.6}
          transparent
          opacity={opacity}
          roughness={0.2}
        />
      </mesh>
      {/* Soft outer glow halo */}
      <mesh position={mid} quaternion={quaternion}>
        <cylinderGeometry args={[radius * 2.1, radius * 2.1, length, 10]} />
        <meshBasicMaterial color={color} transparent opacity={opacity * 0.22} depthWrite={false} />
      </mesh>
      {/* Traveling light pulse */}
      {animatePhoton && (
        <mesh ref={photonRef} position={start}>
          <sphereGeometry args={[radius * 2.3, 12, 12]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      )}
    </group>
  );
};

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

interface GlassLens3DProps {
  variant: 'convex' | 'concave' | 'bifocal' | 'cylindrical';
  height?: number;
  thickness?: number;
  position?: [number, number, number];
  rotation?: [number, number, number];
  color?: string;
}

export const GlassLens3D: React.FC<GlassLens3DProps> = ({
  variant,
  height = 3.4,
  thickness = 0.42,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  color = '#7dd3fc',
}) => {
  const geometry = useMemo(() => {
    const halfH = height / 2;
    const pts: THREE.Vector2[] = [];
    const steps = 20;

    if (variant === 'convex' || variant === 'bifocal') {
      // Lathe profile rotated around Y, then we'll rotate mesh around X so axis lies on X
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const r = t * halfH;
        const bulge = Math.sqrt(Math.max(0, 1 - t * t)) * thickness;
        pts.push(new THREE.Vector2(r, bulge));
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const r = t * halfH;
        const bulge = -Math.sqrt(Math.max(0, 1 - t * t)) * thickness;
        pts.push(new THREE.Vector2(r, bulge));
      }
      return new THREE.LatheGeometry(pts, 40);
    }

    if (variant === 'concave') {
      const centerHalf = thickness * 0.25;
      const edgeHalf = thickness * 0.95;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const r = t * halfH;
        const y = centerHalf + t * t * (edgeHalf - centerHalf);
        pts.push(new THREE.Vector2(r, y));
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const r = t * halfH;
        const y = -(centerHalf + t * t * (edgeHalf - centerHalf));
        pts.push(new THREE.Vector2(r, y));
      }
      return new THREE.LatheGeometry(pts, 40);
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
    });
    geom.center();
    return geom;
  }, [variant, height, thickness]);

  const meshRot: [number, number, number] =
    variant === 'cylindrical' ? [0, 0, 0] : [0, 0, Math.PI / 2];

  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geometry} rotation={meshRot} castShadow>
        <meshPhysicalMaterial
          color={color}
          transparent
          opacity={0.48}
          roughness={0.08}
          metalness={0.05}
          transmission={0.55}
          ior={1.52}
          clearcoat={1}
          side={THREE.DoubleSide}
        />
      </mesh>
      {/* Subtle lens rim ring */}
      {variant !== 'cylindrical' && (
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[height / 2, 0.04, 12, 48]} />
          <meshStandardMaterial color="#0284c7" metalness={0.55} roughness={0.35} />
        </mesh>
      )}
      {variant === 'bifocal' && (
        <mesh position={[0, -height * 0.22, 0]} rotation={[0, Math.PI / 2, 0]}>
          <ringGeometry args={[0.1, height * 0.22, 24, 1, 0, Math.PI]} />
          <meshBasicMaterial color="#0ea5e9" transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  );
};

interface CurvedMirror3DProps {
  variant: 'plane' | 'concave' | 'convex';
  height?: number;
  position?: [number, number, number];
}

export const CurvedMirror3D: React.FC<CurvedMirror3DProps> = ({
  variant,
  height = 3.4,
  position = [0, 0, 0],
}) => {
  const { frontGeo, backGeo } = useMemo(() => {
    if (variant === 'plane') {
      const f = new THREE.BoxGeometry(0.1, height, height * 0.85);
      const b = new THREE.BoxGeometry(0.14, height + 0.14, height * 0.85 + 0.14);
      return { frontGeo: f, backGeo: b };
    }
    const radius = 5.4;
    const arcAngle = 0.64;
    const f = new THREE.CylinderGeometry(
      radius,
      radius,
      height * 0.85,
      36,
      1,
      true,
      variant === 'concave' ? -arcAngle / 2 : Math.PI - arcAngle / 2,
      arcAngle
    );
    const b = new THREE.CylinderGeometry(
      radius + (variant === 'concave' ? 0.12 : -0.12),
      radius + (variant === 'concave' ? 0.12 : -0.12),
      height * 0.85 + 0.1,
      36,
      1,
      true,
      variant === 'concave' ? -arcAngle / 2 : Math.PI - arcAngle / 2,
      arcAngle
    );
    return { frontGeo: f, backGeo: b };
  }, [variant, height]);

  const offsetX = variant === 'plane' ? 0 : variant === 'concave' ? -5.4 : 5.4;
  const rotZ = variant === 'plane' ? 0 : Math.PI / 2;

  return (
    <group position={position}>
      <group
        position={[offsetX, 0, 0]}
        rotation={[variant === 'plane' ? 0 : Math.PI / 2, 0, rotZ]}
      >
        <mesh geometry={frontGeo} castShadow>
          <meshStandardMaterial
            color="#f8fafc"
            metalness={0.96}
            roughness={0.05}
            envMapIntensity={1.6}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh geometry={backGeo}>
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
};

interface OpticalRail3DProps {
  length?: number;
  y?: number;
  showRuler?: boolean;
  focalCm?: number;
  showFocalMarkers?: boolean;
}

export const OpticalRail3D: React.FC<OpticalRail3DProps> = ({
  length = 17,
  y = -1.9,
  showRuler = false,
  focalCm = 15,
  showFocalMarkers = false,
}) => {
  const metalTex = useLoader(THREE.TextureLoader, '/textures/optical-metal.webp');
  metalTex.wrapS = metalTex.wrapT = THREE.RepeatWrapping;
  metalTex.repeat.set(4, 1);

  const fU = focalCm / 5;

  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let x = -8; x <= 8; x += 1) arr.push(x);
    return arr;
  }, []);

  return (
    <group>
      {/* Brushed anodized rail */}
      <mesh position={[0, y, 0]} receiveShadow>
        <boxGeometry args={[length, 0.22, 1.1]} />
        <meshStandardMaterial map={metalTex} metalness={0.45} roughness={0.45} />
      </mesh>

      {/* Principal optical axis line */}
      <Line
        points={[
          [-length / 2, 0, 0],
          [length / 2, 0, 0],
        ]}
        color="#94a3b8"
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
                  <sphereGeometry args={[0.09, 12, 12]} />
                  <meshStandardMaterial color="#0f172a" />
                </mesh>
                <Billboard position={[0, -0.35, 0.1]}>
                  <Text fontSize={0.28} color="#0f172a" anchorX="center" anchorY="middle">
                    {m.label}
                  </Text>
                </Billboard>
              </group>
            ))}
        </group>
      )}

      {/* Optional 3D Ruler ticks (Alat Ukur) */}
      {showRuler && (
        <group position={[0, y + 0.13, 0.56]}>
          {ticks.map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <mesh>
                <boxGeometry args={[0.03, 0.04, 0.14]} />
                <meshBasicMaterial color="#0284c7" />
              </mesh>
              <Billboard position={[0, 0.14, 0.1]}>
                <Text fontSize={0.22} color="#0369a1" anchorX="center">
                  {`${Math.abs(x * 5)}cm`}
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

interface CandleOrArrow3DProps {
  x: number;
  heightU: number; // signed: negative if inverted
  isVirtual?: boolean;
  isObject?: boolean;
  label?: string;
}

export const CandleOrArrow3D: React.FC<CandleOrArrow3DProps> = ({
  x,
  heightU,
  isVirtual = false,
  isObject = false,
  label,
}) => {
  const flameRef = useRef<THREE.Mesh>(null);
  const absH = Math.max(0.25, Math.abs(heightU));
  const inverted = heightU < 0;

  useFrame(({ clock }) => {
    if (flameRef.current) {
      const s = 1 + Math.sin(clock.getElapsedTime() * 11) * 0.07;
      flameRef.current.scale.set(1, s, 1);
    }
  });

  const bodyH = absH * 0.72;
  const flameH = absH * 0.28;
  const opacity = isVirtual ? 0.48 : 0.96;
  const bodyColor = isObject ? '#f8fafc' : isVirtual ? '#38bdf8' : '#fb923c';
  const flameColor = isVirtual ? '#0ea5e9' : '#f59e0b';

  return (
    <group position={[x, 0, 0]} rotation={[0, 0, inverted ? Math.PI : 0]}>
      {/* Wax cylinder */}
      <mesh position={[0, bodyH / 2, 0]} castShadow={!isVirtual}>
        <cylinderGeometry args={[0.14, 0.16, bodyH, 16]} />
        <meshStandardMaterial
          color={bodyColor}
          transparent={isVirtual}
          opacity={opacity}
          roughness={0.35}
        />
      </mesh>
      {/* Flame cone */}
      <mesh ref={flameRef} position={[0, bodyH + flameH / 2, 0]}>
        <coneGeometry args={[0.13, flameH, 14]} />
        <meshStandardMaterial
          color={flameColor}
          emissive={flameColor}
          emissiveIntensity={isVirtual ? 0.6 : 1.5}
          transparent={isVirtual}
          opacity={opacity}
        />
      </mesh>
      {label && (
        <Billboard position={[0, absH + 0.35, 0]}>
          <Text
            fontSize={0.26}
            color={isVirtual ? '#0284c7' : '#0f172a'}
            anchorX="center"
          >
            {label}
          </Text>
        </Billboard>
      )}
    </group>
  );
};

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
  return (
    <group position={position} rotation={[0, 0, rotationZ]}>
      {/* Main gunmetal body */}
      <mesh castShadow>
        <cylinderGeometry args={[0.17, 0.21, 0.95, 24]} />
        <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.28} />
      </mesh>
      {/* Brass/gold precision collar */}
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.19, 0.19, 0.16, 24]} />
        <meshStandardMaterial color="#d97706" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Glowing emitter aperture */}
      <mesh position={[0, 0.49, 0]}>
        <sphereGeometry args={[0.1, 14, 14]} />
        <meshBasicMaterial color={beamColor} />
      </mesh>
      {/* Rear power cap */}
      <mesh position={[0, -0.5, 0]}>
        <cylinderGeometry args={[0.14, 0.14, 0.08, 16]} />
        <meshStandardMaterial color="#dc2626" metalness={0.4} roughness={0.4} />
      </mesh>
    </group>
  );
};
