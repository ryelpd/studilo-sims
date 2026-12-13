import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { RenderMode } from '../../store/RuangContext';
import { WORLD_PER_CM } from '../../geometry/solidGeometry';
import { LabLabel } from './LabLabel';

interface CurvedSolidViewProps {
  solid: 'tabung' | 'kerucut' | 'bola';
  rCm: number;
  tCm: number;
  renderMode: RenderMode;
  showFaces?: boolean;
  showEdges?: boolean;
  showVertices?: boolean;
}

function circleLoopPoints(radius: number, y: number, segments = 64): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i * Math.PI * 2) / segments;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, y, Math.sin(a) * radius));
  }
  return pts;
}

/**
 * Clean Geometric Translucent renderer for curved solids (Tabung, Kerucut, Bola).
 */
export const CurvedSolidView: React.FC<CurvedSolidViewProps> = ({
  solid,
  rCm,
  tCm,
  renderMode,
  showFaces = true,
  showEdges = true,
  showVertices = false,
}) => {
  const r = rCm * WORLD_PER_CM;
  const t = tCm * WORLD_PER_CM;
  const showFaceMesh = showFaces && renderMode !== 'wire';
  const isXray = renderMode === 'xray';
  const faceOpacity = isXray ? 0.16 : 0.78;

  const bottomLoop = useMemo(() => circleLoopPoints(r, 0.004), [r]);
  const topLoop = useMemo(() => circleLoopPoints(r, t), [r, t]);
  const equatorLoop = useMemo(() => circleLoopPoints(r, r), [r]);
  const meridianLoop = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i * Math.PI * 2) / 64;
      pts.push(new THREE.Vector3(Math.cos(a) * r, r + Math.sin(a) * r, 0));
    }
    return pts;
  }, [r]);

  if (solid === 'tabung') {
    return (
      <group>
        {showFaceMesh && (
          <>
            <mesh position={[0, t * 0.5, 0]} renderOrder={isXray ? 1 : 0}>
              <cylinderGeometry args={[r, r, t, 56, 1, true]} />
              <meshLambertMaterial color="#fcd34d" transparent opacity={faceOpacity} side={THREE.DoubleSide} depthWrite={!isXray} />
            </mesh>
            <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={isXray ? 1 : 0}>
              <circleGeometry args={[r, 56]} />
              <meshLambertMaterial color="#93c5fd" transparent opacity={faceOpacity} side={THREE.DoubleSide} depthWrite={!isXray} />
            </mesh>
            <mesh position={[0, t, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={isXray ? 1 : 0}>
              <circleGeometry args={[r, 56]} />
              <meshLambertMaterial color="#86efac" transparent opacity={faceOpacity} side={THREE.DoubleSide} depthWrite={!isXray} />
            </mesh>
          </>
        )}
        {showEdges && (
          <>
            <Line points={bottomLoop} color="#0f172a" lineWidth={2.4} dashed={isXray} dashScale={4} depthTest={!isXray} renderOrder={3} />
            <Line points={topLoop} color="#0f172a" lineWidth={2.4} dashed={isXray} dashScale={4} depthTest={!isXray} renderOrder={3} />
          </>
        )}
      </group>
    );
  }

  if (solid === 'kerucut') {
    return (
      <group>
        {showFaceMesh && (
          <>
            <mesh position={[0, t * 0.5, 0]} renderOrder={isXray ? 1 : 0}>
              <coneGeometry args={[r, t, 56, 1, true]} />
              <meshLambertMaterial color="#fda4af" transparent opacity={faceOpacity} side={THREE.DoubleSide} depthWrite={!isXray} />
            </mesh>
            <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={isXray ? 1 : 0}>
              <circleGeometry args={[r, 56]} />
              <meshLambertMaterial color="#93c5fd" transparent opacity={faceOpacity} side={THREE.DoubleSide} depthWrite={!isXray} />
            </mesh>
          </>
        )}
        {showEdges && (
          <>
            <Line points={bottomLoop} color="#0f172a" lineWidth={2.4} dashed={isXray} dashScale={4} depthTest={!isXray} renderOrder={3} />
            <Line
              points={[
                new THREE.Vector3(-r, 0, 0),
                new THREE.Vector3(0, t, 0),
                new THREE.Vector3(r, 0, 0),
              ]}
              color="#334155"
              lineWidth={1.6}
              dashed
              dashScale={4}
              depthTest={!isXray}
              renderOrder={2}
            />
          </>
        )}
        {showVertices && (
          <group position={[0, t, 0]}>
            <mesh renderOrder={4}>
              <sphereGeometry args={[0.07, 12, 12]} />
              <meshBasicMaterial color="#0f172a" />
            </mesh>
            <LabLabel position={[0, 0.24, 0]} text="T (Puncak)" color="#0f172a" fontSize={0.17} />
          </group>
        )}
      </group>
    );
  }

  // BOLA
  return (
    <group>
      {showFaceMesh && (
        <mesh position={[0, r, 0]} renderOrder={isXray ? 1 : 0}>
          <sphereGeometry args={[r, 48, 32]} />
          <meshLambertMaterial color="#c4b5fd" transparent opacity={isXray ? 0.16 : 0.72} side={THREE.DoubleSide} depthWrite={!isXray} />
        </mesh>
      )}
      {showEdges && (
        <>
          <Line points={equatorLoop} color="#475569" lineWidth={1.6} dashed dashScale={4} depthTest={!isXray} renderOrder={2} />
          <Line points={meridianLoop} color="#475569" lineWidth={1.6} dashed dashScale={4} depthTest={!isXray} renderOrder={2} />
        </>
      )}
    </group>
  );
};
