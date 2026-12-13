import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface ParticleStreamProps {
  points: [number, number, number][];
  color: string;
  count?: number;
  radius?: number;
  speed?: number;
  isPlaying?: boolean;
  simSpeed?: number;
  visible?: boolean;
  jitter?: number;
  phaseOffset?: number;
  fadeEnds?: boolean;
  showPathGuide?: boolean;
}

/**
 * Smooth 3D biological particle flow along an anatomical CatmullRomCurve3 path.
 */
export const ParticleStream: React.FC<ParticleStreamProps> = ({
  points,
  color,
  count = 8,
  radius = 0.065,
  speed = 0.25,
  isPlaying = true,
  simSpeed = 1,
  visible = true,
  jitter = 0.03,
  phaseOffset = 0,
  fadeEnds = false,
  showPathGuide = false,
}) => {
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(...p)),
        false,
        'centripetal',
        0.25,
      ),
    [points],
  );
  const guideGeometry = useMemo(
    () =>
      showPathGuide
        ? new THREE.TubeGeometry(curve, Math.max(64, points.length * 10), radius * 0.45, 8, false)
        : null,
    [curve, points.length, radius, showPathGuide],
  );
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const refs = useRef<THREE.Mesh[]>([]);
  const phaseRef = useRef(0);

  useFrame((_, delta) => {
    if (!visible) return;
    if (isPlaying) {
      phaseRef.current += Math.min(0.05, delta) * speed * simSpeed;
    }
    for (let i = 0; i < count; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const u = (phaseRef.current + phaseOffset + i / count) % 1;
      curve.getPointAt(u, tmp);
      const j = Math.sin(u * Math.PI * 6 + i * 1.9) * jitter;
      m.position.set(tmp.x + j, tmp.y + Math.cos(u * 10 + i) * jitter, tmp.z);
      if (fadeEnds) {
        let s = 1;
        if (u < 0.08) {
          s = 0.45 + (u / 0.08) * 0.55;
        } else if (u > 0.88) {
          s = Math.max(0.35, 1 - ((u - 0.88) / 0.12) * 0.65);
        }
        m.scale.setScalar(s);
      } else {
        m.scale.setScalar(1);
      }
    }
  });

  if (!visible) return null;

  return (
    <group>
      {guideGeometry && (
        <mesh geometry={guideGeometry}>
          <meshBasicMaterial color={color} transparent opacity={0.18} depthWrite={false} />
        </mesh>
      )}
      {Array.from({ length: count }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            if (el) refs.current[i] = el;
          }}
        >
          <sphereGeometry args={[radius, 14, 14]} />
          <meshPhysicalMaterial
            color={color}
            emissive={color}
            emissiveIntensity={0.85}
            roughness={0.22}
            clearcoat={0.6}
          />
        </mesh>
      ))}
    </group>
  );
};
