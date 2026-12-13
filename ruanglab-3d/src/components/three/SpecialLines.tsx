import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import {
  BaseSides,
  SolidDims,
  SolidMetrics,
  SolidType,
  formatNumID,
  polyApothem,
  polyCircumR,
} from '../../math/solidEngine';
import { WORLD_PER_CM } from '../../geometry/solidGeometry';
import { LabLabel } from './LabLabel';

interface SpecialLinesProps {
  solid: SolidType;
  dims: SolidDims;
  baseSides: BaseSides;
  metrics: SolidMetrics;
  showFaceDiag: boolean;
  showSpaceDiag: boolean;
  showDiagPlane: boolean;
  showHeight: boolean;
  showApothem: boolean;
  showRadius: boolean;
  showSlant: boolean;
  showGreatCircle: boolean;
}

/**
 * High-contrast special geometric lines, right-angle Pythagoras helpers, and diagonal planes.
 */
export const SpecialLines: React.FC<SpecialLinesProps> = ({
  solid,
  dims,
  baseSides,
  metrics,
  showFaceDiag,
  showSpaceDiag,
  showDiagPlane,
  showHeight,
  showApothem,
  showRadius,
  showSlant,
  showGreatCircle,
}) => {
  const greatCirclePts = useMemo(() => {
    const r = dims.r * WORLD_PER_CM;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i * Math.PI * 2) / 64;
      pts.push(new THREE.Vector3(Math.cos(a) * r, r, Math.sin(a) * r));
    }
    return pts;
  }, [dims.r]);

  if (solid === 'kubus' || solid === 'balok') {
    const p = (solid === 'kubus' ? dims.s : dims.p) * WORLD_PER_CM;
    const l = (solid === 'kubus' ? dims.s : dims.l) * WORLD_PER_CM;
    const t = (solid === 'kubus' ? dims.s : dims.t) * WORLD_PER_CM;

    const A = new THREE.Vector3(-p / 2, 0.005, l / 2);
    const C = new THREE.Vector3(p / 2, 0.005, -l / 2);
    const G = new THREE.Vector3(p / 2, t, -l / 2);
    const E = new THREE.Vector3(-p / 2, t, l / 2);

    // Small 90° bracket at C in triangle A-C-G
    const dirCA = A.clone().sub(C).normalize().multiplyScalar(0.18);
    const dirCG = G.clone().sub(C).normalize().multiplyScalar(0.18);
    const c1 = C.clone().add(dirCA);
    const c2 = c1.clone().add(dirCG);
    const c3 = C.clone().add(dirCG);

    return (
      <group>
        {/* Diagonal Bidang AC */}
        {showFaceDiag && (
          <>
            <Line points={[A, C]} color="#2563eb" lineWidth={3.2} depthTest={false} renderOrder={5} />
            <LabLabel
              position={[0, 0.14, 0.16]}
              text={`Diag. Bidang = ${formatNumID(metrics.special.faceDiag ?? 0, 2)} cm`}
              color="#1d4ed8"
              fontSize={0.16}
            />
          </>
        )}

        {/* Diagonal Ruang AG + Triangle Edge CG */}
        {showSpaceDiag && (
          <>
            <Line points={[A, G]} color="#dc2626" lineWidth={3.5} depthTest={false} renderOrder={6} />
            <Line points={[C, G]} color="#0d9488" lineWidth={2.5} depthTest={false} renderOrder={5} />
            <Line points={[c1, c2, c3]} color="#0f172a" lineWidth={1.8} depthTest={false} renderOrder={6} />
            <LabLabel
              position={[0.05, t * 0.56, -0.05]}
              text={`Diag. Ruang = ${formatNumID(metrics.special.spaceDiag ?? 0, 2)} cm`}
              color="#dc2626"
              fontSize={0.17}
            />
          </>
        )}

        {/* Bidang Diagonal ACGE */}
        {showDiagPlane && (
          <mesh renderOrder={2}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[
                  new Float32Array([
                    A.x, A.y, A.z,
                    C.x, C.y, C.z,
                    G.x, G.y, G.z,
                    A.x, A.y, A.z,
                    G.x, G.y, G.z,
                    E.x, E.y, E.z,
                  ]),
                  3,
                ]}
              />
            </bufferGeometry>
            <meshBasicMaterial color="#a78bfa" transparent opacity={0.34} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        )}
      </group>
    );
  }

  if (solid === 'prisma') {
    const a = dims.a * WORLD_PER_CM;
    const t = dims.t * WORLD_PER_CM;
    const R = polyCircumR(baseSides, a);
    const t0 = -Math.PI / 2 - Math.PI / baseSides;
    const t2 = t0 + (2 * Math.PI * 2) / baseSides;
    const v0 = new THREE.Vector3(R * Math.cos(t0), 0.008, -R * Math.sin(t0));
    const v2 = new THREE.Vector3(R * Math.cos(t2), 0.008, -R * Math.sin(t2));
    const v1Top = new THREE.Vector3(R * Math.cos(t0 + (Math.PI * 2) / baseSides), t, -R * Math.sin(t0 + (Math.PI * 2) / baseSides));

    return (
      <group>
        {showHeight && (
          <>
            <Line points={[new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, t, 0)]} color="#0d9488" lineWidth={3.2} depthTest={false} renderOrder={5} />
            <LabLabel position={[0.28, t * 0.52, 0]} text={`t = ${formatNumID(dims.t, 1)} cm`} color="#0f766e" fontSize={0.17} />
          </>
        )}
        {showFaceDiag && (
          <>
            <Line points={[v0, v1Top]} color="#2563eb" lineWidth={2.8} depthTest={false} renderOrder={5} />
            {baseSides >= 4 && (
              <Line points={[v0, v2]} color="#ea580c" lineWidth={2.8} depthTest={false} renderOrder={5} />
            )}
          </>
        )}
      </group>
    );
  }

  if (solid === 'limas') {
    const a = dims.a * WORLD_PER_CM;
    const t = dims.t * WORLD_PER_CM;
    const apothem = polyApothem(baseSides, a);
    const center = new THREE.Vector3(0, 0.005, 0);
    const apex = new THREE.Vector3(0, t, 0);
    // Front edge midpoint sits squarely at (0, 0, +apothem)
    const frontMid = new THREE.Vector3(0, 0.005, apothem);

    const sq = Math.min(0.16, apothem * 0.35);
    const c1 = new THREE.Vector3(0, sq, 0);
    const c2 = new THREE.Vector3(0, sq, sq);
    const c3 = new THREE.Vector3(0, 0.005, sq);

    return (
      <group>
        {showHeight && (
          <>
            <Line points={[center, apex]} color="#0d9488" lineWidth={3.2} depthTest={false} renderOrder={5} />
            <LabLabel position={[-0.28, t * 0.48, 0]} text={`t = ${formatNumID(dims.t, 1)} cm`} color="#0f766e" fontSize={0.17} />
          </>
        )}
        {showApothem && (
          <>
            <Line points={[center, frontMid]} color="#2563eb" lineWidth={2.8} depthTest={false} renderOrder={5} />
            <Line points={[frontMid, apex]} color="#dc2626" lineWidth={3.4} depthTest={false} renderOrder={6} />
            <Line points={[c1, c2, c3]} color="#0f172a" lineWidth={1.8} depthTest={false} renderOrder={6} />
            <LabLabel
              position={[0.38, t * 0.5, apothem * 0.65]}
              text={`ts = ${formatNumID(metrics.special.slantFaceHeight ?? 0, 2)} cm`}
              color="#dc2626"
              fontSize={0.17}
            />
          </>
        )}
      </group>
    );
  }

  if (solid === 'tabung' || solid === 'kerucut') {
    const r = dims.r * WORLD_PER_CM;
    const t = dims.t * WORLD_PER_CM;
    const center = new THREE.Vector3(0, 0.006, 0);
    const rimPt = new THREE.Vector3(r, 0.006, 0);
    const topCenter = new THREE.Vector3(0, t, 0);

    return (
      <group>
        {showRadius && (
          <>
            <Line points={[center, rimPt]} color="#2563eb" lineWidth={3.2} depthTest={false} renderOrder={5} />
            <LabLabel position={[r * 0.5, 0.16, 0.16]} text={`r = ${formatNumID(dims.r, 1)} cm`} color="#1d4ed8" fontSize={0.16} />
          </>
        )}
        {showHeight && (
          <>
            <Line points={[center, topCenter]} color="#0d9488" lineWidth={3.2} depthTest={false} renderOrder={5} />
            <LabLabel position={[-0.3, t * 0.5, 0]} text={`t = ${formatNumID(dims.t, 1)} cm`} color="#0f766e" fontSize={0.17} />
          </>
        )}
        {solid === 'kerucut' && showSlant && (
          <>
            <Line points={[rimPt, topCenter]} color="#dc2626" lineWidth={3.4} depthTest={false} renderOrder={6} />
            <LabLabel
              position={[r * 0.65 + 0.2, t * 0.55, 0]}
              text={`s = ${formatNumID(metrics.special.slant ?? 0, 2)} cm`}
              color="#dc2626"
              fontSize={0.17}
            />
          </>
        )}
      </group>
    );
  }

  // BOLA
  const r = dims.r * WORLD_PER_CM;
  return (
    <group>
      {showRadius && (
        <>
          <Line
            points={[new THREE.Vector3(0, r, 0), new THREE.Vector3(r, r, 0)]}
            color="#2563eb"
            lineWidth={3.2}
            depthTest={false}
            renderOrder={5}
          />
          <LabLabel position={[r * 0.5, r + 0.18, 0]} text={`r = ${formatNumID(dims.r, 1)} cm`} color="#1d4ed8" fontSize={0.16} />
        </>
      )}
      {showGreatCircle && (
        <>
          <Line points={greatCirclePts} color="#dc2626" lineWidth={3.2} depthTest={false} renderOrder={5} />
          <LabLabel position={[0, r + 0.22, r + 0.24]} text={`Lingkaran Besar (d = ${formatNumID(2 * dims.r, 1)} cm)`} color="#dc2626" fontSize={0.16} />
        </>
      )}
    </group>
  );
};
