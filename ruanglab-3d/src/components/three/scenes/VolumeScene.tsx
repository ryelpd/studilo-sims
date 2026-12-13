import React, { useEffect, useMemo, useRef } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import {
  WORLD_PER_CM,
  buildPolyhedron,
} from '../../../geometry/solidGeometry';
import {
  clamp,
  formatNumID,
  hemisphereFillHeight,
  polyCircumR,
  pourFraction,
} from '../../../math/solidEngine';
import { useRuang } from '../../../store/RuangContext';
import { PolyhedronView } from '../PolyhedronView';
import { CurvedSolidView } from '../CurvedSolidView';
import { LabLabel } from '../LabLabel';

interface TripodStandProps {
  x: number;
  collarR: number;
  collarY: number;
  label: string;
  labelColor: string;
}

const TripodStand: React.FC<TripodStandProps> = ({ x, collarR, collarY, label, labelColor }) => {
  const footR = collarR * 1.32;
  const legData = useMemo(() => {
    return [0, 1, 2].map((leg) => {
      const ang = (leg * Math.PI * 2) / 3 + Math.PI / 6;
      const top = new THREE.Vector3(Math.cos(ang) * collarR, collarY, Math.sin(ang) * collarR);
      const bot = new THREE.Vector3(Math.cos(ang) * footR, 0.015, Math.sin(ang) * footR);
      const mid = top.clone().add(bot).multiplyScalar(0.5);
      const dir = bot.clone().sub(top);
      const len = dir.length();
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return { mid, len, quat };
    });
  }, [collarR, collarY, footR]);

  return (
    <group position={[x, 0, 0]}>
      {/* Upper support collar */}
      <mesh position={[0, collarY, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[collarR, 0.022, 10, 40]} />
        <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.65} />
      </mesh>
      {/* Grounded base ring */}
      <mesh position={[0, 0.016, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[footR, 0.02, 10, 40]} />
        <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.55} />
      </mesh>
      {/* 3 steel tripod legs */}
      {legData.map((l, idx) => (
        <mesh key={idx} position={l.mid} quaternion={l.quat}>
          <cylinderGeometry args={[0.018, 0.022, l.len, 10]} />
          <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.65} />
        </mesh>
      ))}
      <LabLabel position={[0, -0.28, 0]} text={label} color={labelColor} fontSize={0.16} />
    </group>
  );
};

interface LiquidStreamProps {
  spoutX: number;
  spoutY: number;
  targetX: number;
  targetY: number;
}

const LiquidStream: React.FC<LiquidStreamProps> = ({ spoutX, spoutY, targetX, targetY }) => {
  const geo = useMemo(() => {
    const midX = (spoutX + targetX) * 0.5 + 0.12;
    const peakY = Math.max(spoutY, targetY) + 0.14;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(spoutX, spoutY, 0),
      new THREE.Vector3((spoutX + midX) * 0.5, (spoutY + peakY) * 0.5 + 0.05, 0),
      new THREE.Vector3(midX, peakY, 0),
      new THREE.Vector3((midX + targetX) * 0.5 + 0.05, (peakY + targetY) * 0.5, 0),
      new THREE.Vector3(targetX, targetY, 0),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.045, 12, false);
  }, [spoutX, spoutY, targetX, targetY]);

  useEffect(() => {
    return () => geo.dispose();
  }, [geo]);

  return (
    <group>
      <mesh geometry={geo} renderOrder={5}>
        <meshStandardMaterial color="#38bdf8" roughness={0.08} metalness={0.12} transparent opacity={0.88} />
      </mesh>
      <mesh position={[targetX, targetY + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]} renderOrder={5}>
        <torusGeometry args={[0.11, 0.016, 8, 24]} />
        <meshStandardMaterial color="#7dd3fc" roughness={0.1} transparent opacity={0.75} />
      </mesh>
    </group>
  );
};

/**
 * Modul 3: Lab Pembuktian & Eksperimen Volume
 * 3A — Susunan Kubus Satuan & Irisan Lapisan (Kubus, Balok, Prisma, Tabung)
 * 3B — Lab Tuang Cairan Virtual 1/3 (Limas -> Prisma & Kerucut -> Tabung)
 * 3C — Pembuktian Volume Bola Archimedes (2x Kerucut = 1/2 Bola)
 */
export const VolumeScene: React.FC = () => {
  const {
    volumeSub,
    solid,
    dims,
    baseSides,
    fillProgress,
    pourPair,
    pourCount,
    pourAnim,
    isPouring,
    archCount,
    archAnim,
    isArchPouring,
    renderMode,
  } = useRuang();

  const cubesInstRef = useRef<THREE.InstancedMesh>(null);

  // ==================== 3A: UNIT CUBES & SLICE STACK ====================
  const solid3A =
    solid === 'kubus' || solid === 'balok' || solid === 'prisma' || solid === 'tabung'
      ? solid
      : 'kubus';

  const nx = Math.max(1, Math.round(solid3A === 'kubus' ? dims.s : dims.p));
  const nz = Math.max(1, Math.round(solid3A === 'kubus' ? dims.s : dims.l));
  const ny = Math.max(1, Math.round(solid3A === 'kubus' ? dims.s : dims.t));
  const totalUnitCubes = nx * ny * nz;
  const visibleCubes = Math.floor(fillProgress * totalUnitCubes + 0.0001);

  const boxDims3A = useMemo(
    () => ({ ...dims, s: nx, p: nx, l: nz, t: ny }),
    [dims, nx, nz, ny],
  );

  const poly3AData = useMemo(() => {
    if (solid3A === 'tabung') return null;
    return buildPolyhedron(solid3A, boxDims3A, baseSides);
  }, [solid3A, boxDims3A, baseSides]);

  useEffect(() => {
    if (volumeSub !== '3a' || (solid3A !== 'kubus' && solid3A !== 'balok')) return;
    const mesh = cubesInstRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    const u = WORLD_PER_CM;
    const layerPalette = [
      '#38bdf8',
      '#fbbf24',
      '#34d399',
      '#f472b6',
      '#a78bfa',
      '#60a5fa',
      '#fb923c',
      '#2dd4bf',
      '#f87171',
    ];
    const tmpColor = new THREE.Color();

    for (let idx = 0; idx < totalUnitCubes; idx++) {
      if (idx >= visibleCubes) {
        dummy.scale.set(0, 0, 0);
        dummy.position.set(0, -10, 0);
      } else {
        const yLayer = Math.floor(idx / (nx * nz));
        const rem = idx % (nx * nz);
        const zIdx = Math.floor(rem / nx);
        const xIdx = rem % nx;

        const wx = (-nx / 2 + xIdx + 0.5) * u;
        const wy = (yLayer + 0.5) * u;
        const wz = (nz / 2 - zIdx - 0.5) * u;
        dummy.position.set(wx, wy, wz);
        dummy.scale.set(u * 0.87, u * 0.87, u * 0.87);
        tmpColor.set(layerPalette[yLayer % layerPalette.length]);
        mesh.setColorAt(idx, tmpColor);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [volumeSub, solid3A, nx, ny, nz, totalUnitCubes, visibleCubes]);

  // Prisma n-gon base shape for 3A slice stacking
  const prismaSliceGeo = useMemo(() => {
    const a = dims.a * WORLD_PER_CM;
    const R = polyCircumR(baseSides, a);
    const sh = new THREE.Shape();
    for (let i = 0; i < baseSides; i++) {
      const th = -Math.PI / 2 - Math.PI / baseSides + (i * Math.PI * 2) / baseSides;
      const vx = R * Math.cos(th);
      const vy = -R * Math.sin(th);
      if (i === 0) sh.moveTo(vx, vy);
      else sh.lineTo(vx, vy);
    }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    return g;
  }, [dims.a, baseSides]);

  useEffect(() => () => prismaSliceGeo.dispose(), [prismaSliceGeo]);

  // ==================== 3B: POURING PROOF (LIMAS/KERUCUT = 1/3 PRISMA/TABUNG) ====================
  const poly3BPrism = useMemo(() => buildPolyhedron('prisma', dims, baseSides), [dims, baseSides]);

  // Inverted Limas geometry (base at y = +t, apex at y = 0)
  const invertedLimasGeo = useMemo(() => {
    const a = dims.a * WORLD_PER_CM;
    const t = dims.t * WORLD_PER_CM;
    const R = polyCircumR(baseSides, a);
    const basePts: THREE.Vector3[] = [];
    for (let i = 0; i < baseSides; i++) {
      const th = -Math.PI / 2 - Math.PI / baseSides + (i * Math.PI * 2) / baseSides;
      basePts.push(new THREE.Vector3(R * Math.cos(th), t, -R * Math.sin(th)));
    }
    const positions: number[] = [];
    for (let i = 0; i < baseSides; i++) {
      const p1 = basePts[i];
      const p2 = basePts[(i + 1) % baseSides];
      positions.push(0, 0, 0, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.computeVertexNormals();
    return g;
  }, [dims.a, dims.t, baseSides]);

  useEffect(() => () => invertedLimasGeo.dispose(), [invertedLimasGeo]);

  if (volumeSub === '3a') {
    const curLayers = Math.min(ny, Math.ceil(visibleCubes / Math.max(1, nx * nz)));
    const sliceHeightW = Math.max(0.02, fillProgress * dims.t * WORLD_PER_CM);
    const rW = dims.r * WORLD_PER_CM;
    const tW = dims.t * WORLD_PER_CM;
    const filledCmCount = Math.floor(fillProgress * dims.t);

    return (
      <group>
        {(solid3A === 'kubus' || solid3A === 'balok') && poly3AData && (
          <>
            <PolyhedronView data={poly3AData} renderMode="xray" showFaces showEdges />
            <instancedMesh
              ref={cubesInstRef}
              args={[undefined, undefined, totalUnitCubes]}
              frustumCulled={false}
              renderOrder={2}
            >
              <boxGeometry args={[1, 1, 1]} />
              <meshLambertMaterial color="#ffffff" />
            </instancedMesh>
            <LabLabel
              position={[0, ny * WORLD_PER_CM + 0.72, 0]}
              text={`Terisi ${visibleCubes} / ${totalUnitCubes} kubus satuan (Lapis ${curLayers}/${ny})`}
              color="#0369a1"
              fontSize={0.18}
            />
            <LabLabel
              position={[0, 0.08, (nz * WORLD_PER_CM) * 0.5 + 0.45]}
              text={`Alas = ${nx} x ${nz} = ${nx * nz} kubus/lapis`}
              color="#334155"
              fontSize={0.155}
            />
          </>
        )}

        {solid3A === 'prisma' && poly3AData && (
          <>
            <PolyhedronView data={poly3AData} renderMode="xray" showFaces showEdges />
            <mesh
              geometry={prismaSliceGeo}
              position={[0, sliceHeightW, 0]}
              scale={[0.985, sliceHeightW, 0.985]}
              renderOrder={2}
            >
              <meshLambertMaterial color="#38bdf8" transparent opacity={0.78} side={THREE.DoubleSide} />
            </mesh>
            {Array.from({ length: filledCmCount }).map((_, li) => {
              const ly = (li + 1) * WORLD_PER_CM;
              if (ly > sliceHeightW + 0.005) return null;
              const R = polyCircumR(baseSides, dims.a * WORLD_PER_CM) * 0.99;
              const pts = Array.from({ length: baseSides + 1 }, (__, vi) => {
                const th = -Math.PI / 2 - Math.PI / baseSides + ((vi % baseSides) * Math.PI * 2) / baseSides;
                return new THREE.Vector3(R * Math.cos(th), ly, -R * Math.sin(th));
              });
              return <Line key={li} points={pts} color="#0369a1" lineWidth={1.6} renderOrder={3} />;
            })}
            <LabLabel
              position={[0, tW + 0.65, 0]}
              text={`Tinggi Lapisan t = ${formatNumID(fillProgress * dims.t, 1)} / ${dims.t} cm | V = L_alas x t`}
              color="#0369a1"
              fontSize={0.18}
            />
          </>
        )}

        {solid3A === 'tabung' && (
          <>
            <CurvedSolidView solid="tabung" rCm={dims.r} tCm={dims.t} renderMode="xray" showFaces showEdges />
            <mesh position={[0, sliceHeightW * 0.5, 0]} renderOrder={2}>
              <cylinderGeometry args={[rW * 0.98, rW * 0.98, sliceHeightW, 56]} />
              <meshLambertMaterial color="#38bdf8" transparent opacity={0.78} />
            </mesh>
            {Array.from({ length: filledCmCount }).map((_, li) => {
              const ly = (li + 1) * WORLD_PER_CM;
              if (ly > sliceHeightW + 0.005) return null;
              const pts = Array.from({ length: 49 }, (__, ci) => {
                const a = (ci * Math.PI * 2) / 48;
                return new THREE.Vector3(Math.cos(a) * rW * 0.99, ly, Math.sin(a) * rW * 0.99);
              });
              return <Line key={li} points={pts} color="#0369a1" lineWidth={1.6} renderOrder={3} />;
            })}
            <LabLabel
              position={[0, tW + 0.65, 0]}
              text={`Tumpukan Cakram pi.r^2 setinggi ${formatNumID(fillProgress * dims.t, 1)} cm`}
              color="#0369a1"
              fontSize={0.18}
            />
          </>
        )}
      </group>
    );
  }

  if (volumeSub === '3b') {
    const tW = dims.t * WORLD_PER_CM;
    const rW = dims.r * WORLD_PER_CM;
    const aW = dims.a * WORLD_PER_CM;
    const radPrism = polyCircumR(baseSides, aW);
    const rightFillFrac = isPouring
      ? (pourCount + pourAnim) / 3
      : pourFraction(pourCount);
    const leftFillFrac = isPouring ? Math.max(0, 1 - pourAnim) : pourCount < 3 ? 1 : 0;
    const pourEase = isPouring ? Math.sin(pourAnim * Math.PI) : 0;
    const rimR = pourPair === 'limas' ? radPrism : rW;
    const leftX = -Math.max(2.1, rimR + 0.65);
    const rightX = Math.max(1.5, rimR + 0.65);
    const tiltZ = isPouring ? -pourEase * 1.45 : 0;
    const liftY = isPouring ? pourEase * (tW * 0.5 + 0.75) : 0;
    const vesselX = isPouring ? leftX + pourEase * (rightX - leftX - rimR * 0.65) : leftX;

    const spoutX = vesselX + rimR * Math.cos(tiltZ) - tW * 0.5 * Math.sin(tiltZ);
    const spoutY = 0.28 + liftY + tW * 0.5 + rimR * Math.sin(tiltZ) + tW * 0.5 * Math.cos(tiltZ);
    const targetY = Math.max(0.12, rightFillFrac * tW);

    const standCollarR = rimR * 0.52;
    const standCollarY = 0.28 + tW * 0.44;
    const limasTopPts = Array.from({ length: baseSides }, (_, i) => {
      const th = -Math.PI / 2 - Math.PI / baseSides + (i * Math.PI * 2) / baseSides;
      return new THREE.Vector3(radPrism * Math.cos(th), tW, -radPrism * Math.sin(th));
    });
    const coneMeridians = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];

    return (
      <group>
        {/* Grounded Steel Tripod Stand */}
        <TripodStand
          x={leftX}
          collarR={standCollarR}
          collarY={standCollarY}
          label={pourPair === 'limas' ? `Limas (V = 1/3 L.t)` : `Kerucut (V = 1/3 pi.r^2.t)`}
          labelColor="#9f1239"
        />

        {/* Left Inverted Vessel (Limas or Kerucut) */}
        <group position={[vesselX, 0.28 + liftY, 0]}>
          <group position={[0, tW * 0.5, 0]} rotation={[0, 0, tiltZ]}>
            <group position={[0, -tW * 0.5, 0]}>
              {pourPair === 'limas' ? (
                <>
                  <mesh geometry={invertedLimasGeo} renderOrder={2}>
                    <meshStandardMaterial color="#fb7185" transparent opacity={0.26} roughness={0.15} metalness={0.05} side={THREE.DoubleSide} depthWrite={false} />
                  </mesh>
                  <Line points={[...limasTopPts, limasTopPts[0]]} color="#881337" lineWidth={2.2} />
                  {limasTopPts.map((pt, idx) => (
                    <Line key={idx} points={[new THREE.Vector3(0, 0, 0), pt]} color="#881337" lineWidth={1.8} />
                  ))}
                  {leftFillFrac > 0.03 && (
                    <mesh
                      geometry={invertedLimasGeo}
                      scale={[Math.cbrt(leftFillFrac) * 0.96, Math.cbrt(leftFillFrac) * 0.96, Math.cbrt(leftFillFrac) * 0.96]}
                      renderOrder={1}
                    >
                      <meshStandardMaterial color="#0284c7" roughness={0.12} metalness={0.1} transparent opacity={0.82} side={THREE.DoubleSide} />
                    </mesh>
                  )}
                </>
              ) : (
                <>
                  <mesh position={[0, tW * 0.5, 0]} rotation={[Math.PI, 0, 0]} renderOrder={2}>
                    <coneGeometry args={[rW, tW, 48, 1, true]} />
                    <meshStandardMaterial color="#fb7185" transparent opacity={0.26} roughness={0.15} metalness={0.05} side={THREE.DoubleSide} depthWrite={false} />
                  </mesh>
                  <mesh position={[0, tW, 0]} rotation={[Math.PI / 2, 0, 0]}>
                    <torusGeometry args={[rW, 0.018, 10, 48]} />
                    <meshStandardMaterial color="#881337" roughness={0.35} metalness={0.4} />
                  </mesh>
                  {coneMeridians.map((ang, idx) => (
                    <Line
                      key={idx}
                      points={[new THREE.Vector3(Math.cos(ang) * rW, tW, Math.sin(ang) * rW), new THREE.Vector3(0, 0, 0)]}
                      color="#881337"
                      lineWidth={1.4}
                    />
                  ))}
                  {leftFillFrac > 0.03 && (
                    <>
                      <mesh
                        position={[0, tW * Math.cbrt(leftFillFrac) * 0.5, 0]}
                        rotation={[Math.PI, 0, 0]}
                        renderOrder={1}
                      >
                        <coneGeometry
                          args={[rW * Math.cbrt(leftFillFrac) * 0.96, tW * Math.cbrt(leftFillFrac) * 0.96, 48]}
                        />
                        <meshStandardMaterial color="#0284c7" roughness={0.12} metalness={0.1} transparent opacity={0.82} />
                      </mesh>
                      <mesh position={[0, tW * Math.cbrt(leftFillFrac) * 0.96, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
                        <circleGeometry args={[rW * Math.cbrt(leftFillFrac) * 0.96, 40]} />
                        <meshStandardMaterial color="#38bdf8" roughness={0.06} metalness={0.15} transparent opacity={0.9} side={THREE.DoubleSide} />
                      </mesh>
                    </>
                  )}
                </>
              )}
            </group>
          </group>
        </group>

        {/* 3D Pouring Liquid Stream */}
        {isPouring && pourAnim > 0.16 && pourAnim < 0.88 && (
          <LiquidStream spoutX={spoutX} spoutY={spoutY} targetX={rightX} targetY={targetY} />
        )}

        {/* Right Target Vessel (Prisma or Tabung with 1/3, 2/3, 3/3 graduation rings) */}
        <group position={[rightX, 0, 0]}>
          {pourPair === 'limas' ? (
            <PolyhedronView data={poly3BPrism} renderMode="xray" showFaces showEdges />
          ) : (
            <CurvedSolidView solid="tabung" rCm={dims.r} tCm={dims.t} renderMode="xray" showFaces showEdges />
          )}

          {/* Liquid Volume rising from 0 -> 1/3 -> 2/3 -> 3/3 */}
          {rightFillFrac > 0.005 &&
            (pourPair === 'limas' ? (
              <mesh
                geometry={prismaSliceGeo}
                position={[0, rightFillFrac * tW, 0]}
                scale={[0.97, rightFillFrac * tW, 0.97]}
                renderOrder={1}
              >
                <meshStandardMaterial color="#0284c7" roughness={0.12} metalness={0.1} transparent opacity={0.8} side={THREE.DoubleSide} />
              </mesh>
            ) : (
              <>
                <mesh position={[0, rightFillFrac * tW * 0.5, 0]} renderOrder={1}>
                  <cylinderGeometry args={[rW * 0.97, rW * 0.97, rightFillFrac * tW, 48]} />
                  <meshStandardMaterial color="#0284c7" roughness={0.12} metalness={0.1} transparent opacity={0.8} />
                </mesh>
                <mesh position={[0, rightFillFrac * tW, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
                  <circleGeometry args={[rW * 0.97, 48]} />
                  <meshStandardMaterial color="#38bdf8" roughness={0.06} metalness={0.15} transparent opacity={0.9} side={THREE.DoubleSide} />
                </mesh>
              </>
            ))}

          {/* Level Rings at 1/3, 2/3, 3/3 matching polygon or circle */}
          {[1 / 3, 2 / 3, 1].map((frac, idx) => {
            const ly = frac * tW;
            const ringR = pourPair === 'limas' ? radPrism * 1.01 : rW * 1.01;
            const pts =
              pourPair === 'limas'
                ? Array.from({ length: baseSides + 1 }, (_, i) => {
                    const th = -Math.PI / 2 - Math.PI / baseSides + ((i % baseSides) * Math.PI * 2) / baseSides;
                    return new THREE.Vector3(ringR * Math.cos(th), ly, -ringR * Math.sin(th));
                  })
                : Array.from({ length: 41 }, (_, i) => {
                    const a = (i * Math.PI * 2) / 40;
                    return new THREE.Vector3(Math.cos(a) * ringR, ly, Math.sin(a) * ringR);
                  });
            return (
              <group key={idx}>
                <Line points={pts} color={pourCount >= idx + 1 ? '#0369a1' : '#94a3b8'} lineWidth={2} />
                <LabLabel position={[ringR + 0.35, ly, 0]} text={`${idx + 1}/3`} color="#0369a1" fontSize={0.14} />
              </group>
            );
          })}

          <LabLabel
            position={[0, -0.28, 0]}
            text={pourPair === 'limas' ? `Prisma (Terisi ${pourCount}/3)` : `Tabung (Terisi ${pourCount}/3)`}
            color="#0369a1"
            fontSize={0.16}
          />
        </group>

        {pourCount === 3 && (
          <LabLabel
            position={[0, tW + 1.05, 0]}
            text={`3x Tuangan Penuh! Terbukti V = 1/3 x L_alas x t`}
            color="#047857"
            fontSize={0.2}
          />
        )}
      </group>
    );
  }

  // ==================== 3C: ARCHIMEDES HEMISPHERE (2x KERUCUT t=r = SETENGAH BOLA) ====================
  const rArch = Math.max(1.2, dims.r * 0.42);
  const archVMax = (2 / 3) * Math.PI * rArch * rArch * rArch;
  const currentArchFrac = isArchPouring ? (archCount + archAnim) / 2 : archCount / 2;
  const fillV = clamp(currentArchFrac, 0, 1) * archVMax;
  const hCap = hemisphereFillHeight(rArch, fillV);
  const thetaCap = hCap > 1e-4 ? Math.acos(clamp((rArch - hCap) / rArch, -1, 1)) : 0;
  const capTopR = Math.sqrt(Math.max(0, rArch * rArch - (rArch - hCap) * (rArch - hCap)));

  const archEase = isArchPouring ? Math.sin(archAnim * Math.PI) : 0;
  const leftArchX = -Math.max(2.1, rArch + 0.75);
  const rightArchX = Math.max(1.5, rArch + 0.75);
  const coneTilt = isArchPouring ? -archEase * 1.45 : 0;
  const coneLift = isArchPouring ? archEase * (rArch * 0.55 + 0.7) : 0;
  const coneX = isArchPouring ? leftArchX + archEase * (rightArchX - leftArchX - rArch * 0.65) : leftArchX;
  const coneFill = isArchPouring ? Math.max(0, 1 - archAnim) : archCount < 2 ? 1 : 0;
  const archSpoutX = coneX + rArch * Math.cos(coneTilt) - rArch * 0.5 * Math.sin(coneTilt);
  const archSpoutY = 0.25 + coneLift + rArch * 0.5 + rArch * Math.sin(coneTilt) + rArch * 0.5 * Math.cos(coneTilt);
  const archTargetY = Math.max(0.12, hCap);
  const archCollarR = rArch * 0.52;
  const archCollarY = 0.25 + rArch * 0.44;
  const archMeridians = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];

  return (
    <group>
      {/* Grounded Steel Tripod Stand */}
      <TripodStand
        x={leftArchX}
        collarR={archCollarR}
        collarY={archCollarY}
        label={`Kerucut (r, t=r -> V = 1/3 pi.r^3)`}
        labelColor="#9f1239"
      />

      {/* Left Inverted Cone (radius r, height t = r) */}
      <group position={[coneX, 0.25 + coneLift, 0]}>
        <group position={[0, rArch * 0.5, 0]} rotation={[0, 0, coneTilt]}>
          <group position={[0, -rArch * 0.5, 0]}>
            <mesh position={[0, rArch * 0.5, 0]} rotation={[Math.PI, 0, 0]} renderOrder={2}>
              <coneGeometry args={[rArch, rArch, 48, 1, true]} />
              <meshStandardMaterial color="#fb7185" transparent opacity={0.26} roughness={0.15} metalness={0.05} side={THREE.DoubleSide} depthWrite={false} />
            </mesh>
            <mesh position={[0, rArch, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[rArch, 0.02, 10, 48]} />
              <meshStandardMaterial color="#881337" roughness={0.35} metalness={0.4} />
            </mesh>
            {archMeridians.map((ang, idx) => (
              <Line
                key={idx}
                points={[new THREE.Vector3(Math.cos(ang) * rArch, rArch, Math.sin(ang) * rArch), new THREE.Vector3(0, 0, 0)]}
                color="#881337"
                lineWidth={1.4}
              />
            ))}
            {coneFill > 0.03 && (
              <>
                <mesh position={[0, rArch * Math.cbrt(coneFill) * 0.5, 0]} rotation={[Math.PI, 0, 0]} renderOrder={1}>
                  <coneGeometry args={[rArch * Math.cbrt(coneFill) * 0.96, rArch * Math.cbrt(coneFill) * 0.96, 48]} />
                  <meshStandardMaterial color="#0284c7" roughness={0.12} metalness={0.1} transparent opacity={0.82} />
                </mesh>
                <mesh position={[0, rArch * Math.cbrt(coneFill) * 0.96, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
                  <circleGeometry args={[rArch * Math.cbrt(coneFill) * 0.96, 40]} />
                  <meshStandardMaterial color="#38bdf8" roughness={0.06} metalness={0.15} transparent opacity={0.9} side={THREE.DoubleSide} />
                </mesh>
              </>
            )}
          </group>
        </group>
      </group>

      {isArchPouring && archAnim > 0.16 && archAnim < 0.88 && (
        <LiquidStream spoutX={archSpoutX} spoutY={archSpoutY} targetX={rightArchX} targetY={archTargetY} />
      )}

      {/* Right Translucent Hemisphere Bowl (center at y = rArch, bottom pole at y = 0) */}
      <group position={[rightArchX, 0, 0]}>
        <mesh position={[0, rArch, 0]} renderOrder={renderMode === 'wire' ? 0 : 2}>
          <sphereGeometry args={[rArch, 48, 24, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5]} />
          <meshStandardMaterial color="#a78bfa" transparent opacity={0.24} roughness={0.12} metalness={0.05} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        {/* 3D Equator Rim */}
        <mesh position={[0, rArch, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[rArch, 0.025, 12, 56]} />
          <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.5} />
        </mesh>
        {/* Grounded Bowl Base Ring */}
        <mesh position={[0, 0.016, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[rArch * 0.36, 0.018, 10, 36]} />
          <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.55} />
        </mesh>

        {/* Exact Spherical Cap Liquid + Glossy Meniscus Top Disc */}
        {hCap > 0.02 && (
          <>
            <mesh position={[0, rArch, 0]} renderOrder={1}>
              <sphereGeometry
                args={[rArch * 0.975, 48, 24, 0, Math.PI * 2, Math.PI - thetaCap, thetaCap]}
              />
              <meshStandardMaterial color="#0284c7" roughness={0.12} metalness={0.1} transparent opacity={0.82} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, hCap, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
              <circleGeometry args={[capTopR * 0.975, 48]} />
              <meshStandardMaterial color="#38bdf8" roughness={0.06} metalness={0.15} transparent opacity={0.92} side={THREE.DoubleSide} />
            </mesh>
            <Line
              points={Array.from({ length: 49 }, (_, i) => {
                const a = (i * Math.PI * 2) / 48;
                return new THREE.Vector3(Math.cos(a) * capTopR * 0.975, hCap + 0.005, Math.sin(a) * capTopR * 0.975);
              })}
              color="#bae6fd"
              lineWidth={1.6}
            />
          </>
        )}

        <LabLabel position={[0, -0.28, 0]} text={`1/2 Bola (Terisi ${archCount}/2 Kerucut)`} color="#6d28d9" fontSize={0.16} />
      </group>

      {archCount === 2 && (
        <LabLabel
          position={[0, rArch + 1.15, 0]}
          text={`Terbukti! 1/2 Bola = 2/3 pi.r^3 -> 1 Bola Utuh = 4/3 pi.r^3`}
          color="#047857"
          fontSize={0.2}
        />
      )}
    </group>
  );
};
