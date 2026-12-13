import React, { useEffect, useMemo, useRef } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { buildPolyhedron } from '../../../geometry/solidGeometry';
import { computeScaleComparison, formatNumID, scaleDims } from '../../../math/solidEngine';
import { useRuang } from '../../../store/RuangContext';
import { PolyhedronView } from '../PolyhedronView';
import { CurvedSolidView } from '../CurvedSolidView';
import { LabLabel } from '../LabLabel';

/**
 * Modul 4A: Lab Faktor Skala Side-by-Side (k = 0.5 .. 4.0)
 * Menampilkan bangun asal (k=1) di kiri & bangun hasil skala di kanan,
 * lengkap grid pembagian k^2 & animasi pecah k^3 kubus kecil pada Kubus!
 */
export const ScaleScene: React.FC = () => {
  const { solid, dims, baseSides, k, explodeCubes, piMode, renderMode } = useRuang();
  const subCubesRef = useRef<THREE.InstancedMesh>(null);

  const comp = useMemo(
    () => computeScaleComparison(solid, dims, baseSides, k, piMode),
    [solid, dims, baseSides, k, piMode],
  );

  // Common adaptive scale factor so both k=0.5 and k=4 fit cleanly in viewport!
  const maxDimCm = useMemo(() => {
    if (solid === 'kubus') return dims.s;
    if (solid === 'balok') return Math.max(dims.p, dims.l, dims.t);
    if (solid === 'prisma' || solid === 'limas') return Math.max(dims.a * 1.8, dims.t);
    if (solid === 'bola') return dims.r * 2;
    return Math.max(dims.r * 2, dims.t);
  }, [solid, dims]);

  const worldPerCm = Math.min(0.28, 3.3 / Math.max(1, k * maxDimCm));
  const scaledDims = useMemo(() => scaleDims(dims, k), [dims, k]);

  const origFootprint = (solid === 'bola' || solid === 'tabung' || solid === 'kerucut' ? dims.r * 2 : maxDimCm) * worldPerCm;
  const scaledFootprint = origFootprint * k;
  const gap = 1.65;
  const totalSpan = origFootprint + gap + scaledFootprint;
  const leftX = -totalSpan * 0.5 + origFootprint * 0.5;
  const rightX = totalSpan * 0.5 - scaledFootprint * 0.5;

  const isPoly = solid === 'kubus' || solid === 'balok' || solid === 'prisma' || solid === 'limas';
  const origPoly = useMemo(
    () => (isPoly ? buildPolyhedron(solid, dims, baseSides, worldPerCm) : null),
    [isPoly, solid, dims, baseSides, worldPerCm],
  );
  const scaledPoly = useMemo(
    () => (isPoly ? buildPolyhedron(solid, scaledDims, baseSides, worldPerCm) : null),
    [isPoly, solid, scaledDims, baseSides, worldPerCm],
  );

  // Integer k >= 2 visual k^2 face grid & k^3 sub-cubes for Kubus!
  const kInt = Math.round(k);
  const showCubeSubdivision = solid === 'kubus' && Math.abs(k - kInt) < 0.01 && kInt >= 2;
  const totalSubCubes = showCubeSubdivision ? kInt * kInt * kInt : 0;

  useEffect(() => {
    if (!showCubeSubdivision || !explodeCubes) return;
    const mesh = subCubesRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const cellW = dims.s * worldPerCm;
    const spread = 1.18;

    let idx = 0;
    for (let iy = 0; iy < kInt; iy++) {
      for (let iz = 0; iz < kInt; iz++) {
        for (let ix = 0; ix < kInt; ix++) {
          const px = (ix - (kInt - 1) * 0.5) * cellW * spread;
          const py = (iy + 0.5) * cellW * spread;
          const pz = (iz - (kInt - 1) * 0.5) * cellW * spread;
          dummy.position.set(px, py, pz);
          dummy.scale.set(cellW * 0.94, cellW * 0.94, cellW * 0.94);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx++, dummy.matrix);
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [showCubeSubdivision, explodeCubes, kInt, dims.s, worldPerCm]);

  // Grid lines on front & top face of scaled cube when k is integer >= 2
  const cubeGridLines = useMemo(() => {
    if (!showCubeSubdivision) return [];
    const lines: [THREE.Vector3, THREE.Vector3][] = [];
    const S = dims.s * kInt * worldPerCm;
    const h = S * 0.5;
    for (let i = 1; i < kInt; i++) {
      const p = -h + (S * i) / kInt;
      const py = (S * i) / kInt;
      // Front face (+z)
      lines.push([new THREE.Vector3(p, 0, h + 0.004), new THREE.Vector3(p, S, h + 0.004)]);
      lines.push([new THREE.Vector3(-h, py, h + 0.004), new THREE.Vector3(h, py, h + 0.004)]);
      // Top face (y=S)
      lines.push([new THREE.Vector3(p, S + 0.004, -h), new THREE.Vector3(p, S + 0.004, h)]);
      lines.push([new THREE.Vector3(-h, S + 0.004, p), new THREE.Vector3(h, S + 0.004, p)]);
      // Right face (+x)
      lines.push([new THREE.Vector3(h + 0.004, 0, p), new THREE.Vector3(h + 0.004, S, p)]);
      lines.push([new THREE.Vector3(h + 0.004, py, -h), new THREE.Vector3(h + 0.004, py, h)]);
    }
    return lines;
  }, [showCubeSubdivision, dims.s, kInt, worldPerCm]);

  const curvedRatio = worldPerCm / 0.32;

  return (
    <group>
      {/* Left: Original Solid (k = 1) */}
      <group position={[leftX, 0, 0]}>
        {isPoly && origPoly ? (
          <PolyhedronView data={origPoly} renderMode={renderMode} showFaces showEdges />
        ) : (
          <CurvedSolidView
            solid={solid as 'tabung' | 'kerucut' | 'bola'}
            rCm={dims.r * curvedRatio}
            tCm={dims.t * curvedRatio}
            renderMode={renderMode}
            showFaces
            showEdges
          />
        )}
        <LabLabel
          position={[0, -0.25, origFootprint * 0.5 + 0.35]}
          text={`Asal (k=1) | L=${formatNumID(comp.original.surfaceArea, 1)} | V=${formatNumID(comp.original.volume, 1)}`}
          color="#334155"
          fontSize={0.155}
        />
      </group>

      {/* Center Scale Arrow Indicator */}
      <LabLabel
        position={[(leftX + rightX) * 0.5, 1.35, 0]}
        text={`x ${formatNumID(k, 2)} (L x${formatNumID(comp.multipliers.areaK2, 2)}, V x${formatNumID(comp.multipliers.volumeK3, 2)})`}
        color="#0284c7"
        fontSize={0.175}
      />

      {/* Right: Scaled Solid (k) */}
      <group position={[rightX, 0, 0]}>
        {showCubeSubdivision && explodeCubes ? (
          <instancedMesh ref={subCubesRef} args={[undefined, undefined, totalSubCubes]} frustumCulled={false}>
            <boxGeometry args={[1, 1, 1]} />
            <meshLambertMaterial color="#38bdf8" transparent opacity={0.86} />
          </instancedMesh>
        ) : isPoly && scaledPoly ? (
          <>
            <PolyhedronView data={scaledPoly} renderMode={renderMode} showFaces showEdges />
            {cubeGridLines.map((pts, i) => (
              <Line key={i} points={pts} color="#0369a1" lineWidth={1.8} renderOrder={4} />
            ))}
          </>
        ) : (
          <CurvedSolidView
            solid={solid as 'tabung' | 'kerucut' | 'bola'}
            rCm={scaledDims.r * curvedRatio}
            tCm={scaledDims.t * curvedRatio}
            renderMode={renderMode}
            showFaces
            showEdges
          />
        )}

        <LabLabel
          position={[0, -0.25, scaledFootprint * 0.5 + 0.35]}
          text={`Skala k=${formatNumID(k, 2)} | L=${formatNumID(comp.scaled.surfaceArea, 1)} | V=${formatNumID(comp.scaled.volume, 1)}`}
          color="#0369a1"
          fontSize={0.16}
        />
      </group>
    </group>
  );
};
