import React, { useEffect, useMemo } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { PolyhedronData } from '../../geometry/solidGeometry';
import { RenderMode } from '../../store/RuangContext';
import { LabLabel } from './LabLabel';

const ROLE_COLORS = {
  alas: '#93c5fd',
  tutup: '#86efac',
  tegak: ['#fcd34d', '#fda4af', '#c4b5fd', '#5eead4', '#fdba74', '#a5b4fc'],
};

interface PolyhedronViewProps {
  data: PolyhedronData;
  renderMode: RenderMode;
  showFaces?: boolean;
  showEdges?: boolean;
  showVertices?: boolean;
  showFaceNumbers?: boolean;
  edgeColor?: string;
}

/**
 * Clean translucent + crisp-edge renderer for polyhedra (Kubus, Balok, Prisma, Limas).
 */
export const PolyhedronView: React.FC<PolyhedronViewProps> = ({
  data,
  renderMode,
  showFaces = true,
  showEdges = true,
  showVertices = false,
  showFaceNumbers = false,
  edgeColor = '#0f172a',
}) => {
  const faceMeshes = useMemo(() => {
    let tegakIdx = 0;
    return data.faces.map((f) => {
      const positions: number[] = [];
      const v0 = data.vertices[f.indices[0]];
      for (let i = 1; i < f.indices.length - 1; i++) {
        const v1 = data.vertices[f.indices[i]];
        const v2 = data.vertices[f.indices[i + 1]];
        positions.push(v0.x, v0.y, v0.z, v1.x, v1.y, v1.z, v2.x, v2.y, v2.z);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.computeVertexNormals();

      const centroid = new THREE.Vector3();
      for (const idx of f.indices) centroid.add(data.vertices[idx]);
      centroid.divideScalar(f.indices.length);

      const color =
        f.role === 'alas'
          ? ROLE_COLORS.alas
          : f.role === 'tutup'
            ? ROLE_COLORS.tutup
            : ROLE_COLORS.tegak[tegakIdx++ % ROLE_COLORS.tegak.length];

      return { geo, color, centroid, label: f.label };
    });
  }, [data]);

  useEffect(() => {
    return () => {
      faceMeshes.forEach((m) => m.geo.dispose());
    };
  }, [faceMeshes]);

  const edgeSegments = useMemo(() => {
    const segs: [THREE.Vector3, THREE.Vector3][] = [];
    for (const [a, b] of data.edges) {
      segs.push([data.vertices[a], data.vertices[b]]);
    }
    return segs;
  }, [data]);

  const showFaceMesh = showFaces && renderMode !== 'wire';
  const faceOpacity = renderMode === 'xray' ? 0.16 : 0.78;
  const isXray = renderMode === 'xray';

  return (
    <group>
      {showFaceMesh &&
        faceMeshes.map((fm, idx) => (
          <mesh key={idx} geometry={fm.geo} renderOrder={isXray ? 1 : 0}>
            <meshLambertMaterial
              color={fm.color}
              transparent
              opacity={faceOpacity}
              side={THREE.DoubleSide}
              depthWrite={!isXray}
            />
          </mesh>
        ))}

      {showEdges &&
        edgeSegments.map((pts, idx) => (
          <Line
            key={idx}
            points={pts}
            color={edgeColor}
            lineWidth={isXray ? 2.0 : 2.5}
            dashed={isXray}
            dashScale={4}
            dashSize={0.22}
            gapSize={0.14}
            depthTest={!isXray}
            renderOrder={3}
          />
        ))}

      {showVertices &&
        data.vertices.map((v, idx) => (
          <group key={idx} position={[v.x, v.y, v.z]}>
            <mesh renderOrder={4}>
              <sphereGeometry args={[0.068, 12, 12]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
            <LabLabel
              position={[
                v.x === 0 ? 0 : Math.sign(v.x) * 0.2,
                v.y > 0.1 ? 0.22 : -0.14,
                v.z === 0 ? 0 : Math.sign(v.z) * 0.2,
              ]}
              text={data.labels[idx]}
              color="#0f172a"
              fontSize={0.17}
            />
          </group>
        ))}

      {showFaceNumbers &&
        faceMeshes.map((fm, idx) => (
          <LabLabel
            key={`fn-${idx}`}
            position={[fm.centroid.x, fm.centroid.y, fm.centroid.z]}
            text={`S${idx + 1}`}
            color="#334155"
            fontSize={0.14}
          />
        ))}
    </group>
  );
};
