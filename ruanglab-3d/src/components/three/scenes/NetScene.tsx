import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { NetFace, getNets } from '../../../geometry/netBuilder';
import { WORLD_PER_CM } from '../../../geometry/solidGeometry';
import { clamp, computeSolidMetrics, formatNumID } from '../../../math/solidEngine';
import { RenderMode, useRuang } from '../../../store/RuangContext';
import { LabLabel } from '../LabLabel';

/* ============================================================================
 * 1. HIERARCHICAL POLYHEDRON HINGE-TREE NET NODE
 * ========================================================================== */

const NetFaceNode: React.FC<{
  face: NetFace;
  allFaces: NetFace[];
  unfold: number;
  renderMode: RenderMode;
}> = ({ face, allFaces, unfold, renderMode }) => {
  const children = useMemo(
    () => allFaces.filter((f) => f.parentId === face.id),
    [allFaces, face.id],
  );

  const { shapeGeo, outlinePts, centroidXZ } = useMemo(() => {
    const sh = new THREE.Shape();
    face.poly.forEach((v, i) => {
      // Shape is authored in (x, -z) so after rotateX(Math.PI / 2) or (-Math.PI / 2)...
      // With rotateX(Math.PI / 2): (sx, sy, 0) -> (sx, 0, +sy)!
      // Therefore setting shape point = (v.x, v.y) puts vertices at exact world (v.x, 0, v.y)!
      if (i === 0) sh.moveTo(v.x, v.y);
      else sh.lineTo(v.x, v.y);
    });
    sh.closePath();

    const geo = new THREE.ShapeGeometry(sh);
    geo.rotateX(Math.PI / 2);

    const pts = face.poly.map((v) => new THREE.Vector3(v.x, 0.002, v.y));
    pts.push(pts[0].clone());

    const c = new THREE.Vector2();
    for (const v of face.poly) c.add(v);
    c.divideScalar(face.poly.length);

    return { shapeGeo: geo, outlinePts: pts, centroidXZ: c };
  }, [face]);

  useEffect(() => () => shapeGeo.dispose(), [shapeGeo]);

  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    if (face.axis && face.hingeA) {
      q.setFromAxisAngle(face.axis, face.signedFold * (1 - unfold));
    }
    return q;
  }, [face.axis, face.hingeA, face.signedFold, unfold]);

  const showMesh = renderMode !== 'wire';
  const isXray = renderMode === 'xray';
  const opacity = face.overlap ? 0.85 : isXray ? 0.2 : 0.84;

  const content = (
    <>
      {showMesh && (
        <mesh geometry={shapeGeo} renderOrder={face.overlap ? 2 : 1}>
          <meshLambertMaterial
            color={face.color}
            transparent
            opacity={opacity}
            side={THREE.DoubleSide}
            depthWrite={!isXray}
          />
        </mesh>
      )}
      <Line
        points={outlinePts}
        color={face.overlap ? '#b91c1c' : '#0f172a'}
        lineWidth={face.overlap ? 2.8 : 2.2}
        renderOrder={3}
      />
      {unfold > 0.96 && (
        <LabLabel
          position={[centroidXZ.x, 0.07, centroidXZ.y]}
          text={face.overlap ? 'BERTUMPUK!' : `${face.label}\n${formatNumID(face.areaCm2, 1)} cm^2`}
          color={face.overlap ? '#b91c1c' : '#0f172a'}
          fontSize={0.145}
        />
      )}
      {children.map((child) => (
        <NetFaceNode key={child.id} face={child} allFaces={allFaces} unfold={unfold} renderMode={renderMode} />
      ))}
    </>
  );

  if (!face.hingeA) {
    return <group>{content}</group>;
  }

  return (
    <group position={[face.hingeA.x, face.hingeA.y, face.hingeA.z]}>
      <group quaternion={quat}>
        <group position={[-face.hingeA.x, -face.hingeA.y, -face.hingeA.z]}>{content}</group>
      </group>
    </group>
  );
};

/* ============================================================================
 * 2. CURVED SOLID UNROLLS: TABUNG, KERUCUT, BOLA
 * ========================================================================== */

const CylinderNet: React.FC<{ rCm: number; tCm: number; unfold: number; renderMode: RenderMode }> = ({
  rCm,
  tCm,
  unfold,
  renderMode,
}) => {
  const r = rCm * WORLD_PER_CM;
  const t = tCm * WORLD_PER_CM;
  const W = Math.PI * 2 * r;
  const COLS = 64;
  const meshRef = useRef<THREE.Mesh>(null);

  const lateralGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(W, t, COLS, 1);
    return geo;
  }, [W, t]);

  useEffect(() => () => lateralGeo.dispose(), [lateralGeo]);

  useFrame(() => {
    const pos = lateralGeo.attributes.position as THREE.BufferAttribute;
    const u = clamp(unfold, 0, 1);
    const inv = 1 - u;

    for (let row = 0; row <= 1; row++) {
      const y = row === 0 ? t : 0; // PlaneGeometry top row=0, bottom row=1
      for (let col = 0; col <= COLS; col++) {
        const idx = row * (COLS + 1) + col;
        const xFlat = (col / COLS - 0.5) * W;
        if (inv < 1e-4) {
          pos.setXYZ(idx, xFlat, y, 0);
        } else {
          const R = r / inv;
          const theta = xFlat / R;
          pos.setXYZ(idx, R * Math.sin(theta), y, -R * (1 - Math.cos(theta)));
        }
      }
    }
    pos.needsUpdate = true;
    lateralGeo.computeVertexNormals();
  });

  const showMesh = renderMode !== 'wire';
  const isXray = renderMode === 'xray';
  const opacity = isXray ? 0.18 : 0.82;
  const centerZ = r * (1 - unfold) + t * 0.5 * unfold;

  // Cap border loops
  const capLoop = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i * Math.PI * 2) / 48;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    return pts;
  }, [r]);

  const rectLoop = useMemo(
    () => [
      new THREE.Vector3(-W * 0.5, 0, 0.004),
      new THREE.Vector3(W * 0.5, 0, 0.004),
      new THREE.Vector3(W * 0.5, t, 0.004),
      new THREE.Vector3(-W * 0.5, t, 0.004),
      new THREE.Vector3(-W * 0.5, 0, 0.004),
    ],
    [W, t]
  );

  return (
    <group position={[0, 0.025 * unfold, centerZ]} rotation={[-unfold * Math.PI * 0.5, 0, 0]}>
      {showMesh && (
        <mesh ref={meshRef} geometry={lateralGeo} renderOrder={1}>
          <meshLambertMaterial color="#fcd34d" transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={!isXray} />
        </mesh>
      )}
      {unfold > 0.96 && <Line points={rectLoop} color="#0f172a" lineWidth={2.2} />}
      {unfold > 0.96 && (
        <LabLabel
          position={[0, t * 0.5, 0.1]}
          text={`Selimut: 2.pi.r x t = ${formatNumID(2 * Math.PI * rCm, 1)} x ${formatNumID(tCm, 1)} cm`}
          color="#92400e"
          fontSize={0.17}
        />
      )}

      {/* Top Cap hinged along top edge (0, t, 0) */}
      <group position={[0, t, 0]} rotation={[unfold * Math.PI * 0.5, 0, 0]}>
        <group position={[0, 0, -r]} rotation={[Math.PI * 0.5, 0, 0]}>
          {showMesh && (
            <mesh>
              <circleGeometry args={[r, 48]} />
              <meshLambertMaterial color="#86efac" transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={!isXray} />
            </mesh>
          )}
          <Line points={capLoop} color="#0f172a" lineWidth={2.2} />
        </group>
      </group>

      {/* Bottom Cap hinged along bottom edge (0, 0, 0) */}
      <group position={[0, 0, 0]} rotation={[-unfold * Math.PI * 0.5, 0, 0]}>
        <group position={[0, 0, -r]} rotation={[Math.PI * 0.5, 0, 0]}>
          {showMesh && (
            <mesh>
              <circleGeometry args={[r, 48]} />
              <meshLambertMaterial color="#93c5fd" transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={!isXray} />
            </mesh>
          )}
          <Line points={capLoop} color="#0f172a" lineWidth={2.2} />
        </group>
      </group>
    </group>
  );
};

const ConeNet: React.FC<{ rCm: number; tCm: number; unfold: number; renderMode: RenderMode }> = ({
  rCm,
  tCm,
  unfold,
  renderMode,
}) => {
  const r = rCm * WORLD_PER_CM;
  const t = tCm * WORLD_PER_CM;
  const s = Math.hypot(r, t);
  const sCm = Math.hypot(rCm, tCm);
  const thetaTotal = (Math.PI * 2 * r) / s;

  const RINGS = 10;
  const SEGS = 56;
  const lateralGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1, SEGS, RINGS);
    return geo;
  }, []);

  useEffect(() => () => lateralGeo.dispose(), [lateralGeo]);

  useFrame(() => {
    const pos = lateralGeo.attributes.position as THREE.BufferAttribute;
    const u = clamp(unfold, 0, 1);
    const sinA = THREE.MathUtils.lerp(r / s, 1, u);
    const cosA = Math.sqrt(Math.max(0, 1 - sinA * sinA));
    const tiltX = u * Math.PI * 0.5;
    const cT = Math.cos(tiltX);
    const sT = Math.sin(tiltX);

    for (let row = 0; row <= RINGS; row++) {
      const rho = (row / RINGS) * s;
      for (let col = 0; col <= SEGS; col++) {
        const idx = row * (SEGS + 1) + col;
        const psi = (col / SEGS - 0.5) * thetaTotal;
        const beta = psi / Math.max(1e-4, sinA);

        const lx = rho * sinA * Math.sin(beta);
        const ly = -rho * cosA;
        const lz = rho * sinA * Math.cos(beta);

        // Rotate about +X by +u*pi/2 so flat sector lies in z = 0 hanging down from apex
        const ry = ly * cT - lz * sT;
        const rz = ly * sT + lz * cT;
        pos.setXYZ(idx, lx, ry, rz);
      }
    }
    pos.needsUpdate = true;
    lateralGeo.computeVertexNormals();
  });

  // Compute exact front rim hinge H(rho=s, psi=0) in apex-local coords
  const sinA = THREE.MathUtils.lerp(r / s, 1, unfold);
  const cosA = Math.sqrt(Math.max(0, 1 - sinA * sinA));
  const tiltX = unfold * Math.PI * 0.5;
  const rawY = -s * cosA;
  const rawZ = s * sinA;
  const hingeY = rawY * Math.cos(tiltX) - rawZ * Math.sin(tiltX);
  const hingeZ = rawY * Math.sin(tiltX) + rawZ * Math.cos(tiltX);

  const apexY = THREE.MathUtils.lerp(t, 0.025, unfold);
  const apexZ = -unfold * (s * 0.5 + r);
  const showMesh = renderMode !== 'wire';
  const isXray = renderMode === 'xray';
  const opacity = isXray ? 0.18 : 0.82;

  const discLoop = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i * Math.PI * 2) / 48;
      pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
    }
    return pts;
  }, [r]);

  const sectorLoop = useMemo(() => {
    const pts: THREE.Vector3[] = [new THREE.Vector3(0, 0, 0.004)];
    for (let i = 0; i <= 48; i++) {
      const psi = (i / 48 - 0.5) * thetaTotal;
      pts.push(new THREE.Vector3(s * Math.sin(psi), -s * Math.cos(psi), 0.004));
    }
    pts.push(new THREE.Vector3(0, 0, 0.004));
    return pts;
  }, [s, thetaTotal]);

  return (
    <group position={[0, apexY, apexZ]} rotation={[-unfold * Math.PI * 0.5, 0, 0]}>
      {showMesh && (
        <mesh geometry={lateralGeo} renderOrder={1}>
          <meshLambertMaterial color="#fda4af" transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={!isXray} />
        </mesh>
      )}
      {unfold > 0.94 && <Line points={sectorLoop} color="#0f172a" lineWidth={2.2} />}

      {/* Hinged Base Disc matching hinge H at front rim */}
      <group position={[0, hingeY, hingeZ]} rotation={[(1 - unfold) * Math.PI * 0.5, 0, 0]}>
        <group position={[0, -r, 0]}>
          {showMesh && (
            <mesh>
              <circleGeometry args={[r, 48]} />
              <meshLambertMaterial color="#93c5fd" transparent opacity={opacity} side={THREE.DoubleSide} depthWrite={!isXray} />
            </mesh>
          )}
          <Line points={discLoop} color="#0f172a" lineWidth={2.2} />
        </group>
      </group>

      {unfold > 0.94 && (
        <LabLabel
          position={[0, -s * 0.5, 0.12]}
          text={`Selimut Juring: r_juring = s = ${formatNumID(sCm, 1)} cm | Busur = 2.pi.r`}
          color="#9f1239"
          fontSize={0.165}
        />
      )}
    </group>
  );
};

function smoothstep(t: number) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

const SphereGoresNet: React.FC<{ rCm: number; unfold: number; renderMode: RenderMode }> = ({
  rCm,
  unfold,
  renderMode,
}) => {
  const r = rCm * WORLD_PER_CM;
  const N_GORES = 8;
  const LAT_SEGS = 12;
  const LON_SEGS = 6;
  const goreColors = ['#c4b5fd', '#a5b4fc', '#93c5fd', '#5eead4', '#86efac', '#fcd34d', '#fdba74', '#fda4af'];

  // 4 target disc centers lying flat on floor to the right in a 2x2 grid
  const gap = r * 2.28;
  const targetDiscCenters = useMemo(
    () => [
      new THREE.Vector3(0.9, 0.014, -gap * 0.5),
      new THREE.Vector3(0.9 + gap, 0.014, -gap * 0.5),
      new THREE.Vector3(0.9, 0.014, gap * 0.5),
      new THREE.Vector3(0.9 + gap, 0.014, gap * 0.5),
    ],
    [gap],
  );

  const goreGeos = useMemo(() => {
    return Array.from({ length: N_GORES }, () => new THREE.PlaneGeometry(1, 1, LON_SEGS, LAT_SEGS));
  }, []);

  useEffect(() => () => goreGeos.forEach((g) => g.dispose()), [goreGeos]);

  useFrame(() => {
    const u = clamp(unfold, 0, 1);
    const sphereX = THREE.MathUtils.lerp(0, -gap * 0.85, smoothstep(u * 2));
    const sphereCenter = new THREE.Vector3(sphereX, r, 0);

    for (let g = 0; g < N_GORES; g++) {
      const pos = goreGeos[g].attributes.position as THREE.BufferAttribute;
      const ui = smoothstep(u * 1.45 - g * 0.055);
      const lift = Math.sin(ui * Math.PI) * 0.65;

      const discIdx = Math.floor(g / 2);
      const isUpperHalf = g % 2 === 0;
      const dc = targetDiscCenters[discIdx];

      const phi0 = -Math.PI + (g * Math.PI * 2) / N_GORES;
      const dPhi = (Math.PI * 2) / N_GORES;

      for (let i = 0; i <= LAT_SEGS; i++) {
        const latFrac = i / LAT_SEGS; // 0 (south) .. 1 (north)
        const lat = -Math.PI * 0.5 + latFrac * Math.PI;
        const targetAng = isUpperHalf ? latFrac * Math.PI : Math.PI + latFrac * Math.PI;

        for (let j = 0; j <= LON_SEGS; j++) {
          const lonFrac = j / LON_SEGS;
          const idx = i * (LON_SEGS + 1) + j;
          const phi = phi0 + lonFrac * dPhi;

          // Folded 3D position on sphere
          const sx = sphereCenter.x + r * Math.cos(lat) * Math.cos(phi);
          const sy = sphereCenter.y + r * Math.sin(lat);
          const sz = sphereCenter.z + r * Math.cos(lat) * Math.sin(phi);

          // Target flat disc position (area-preserving sqrt mapping onto 4 circles of radius r)
          const tr = r * Math.sqrt(lonFrac);
          const tx = dc.x + tr * Math.cos(targetAng);
          const ty = dc.y;
          const tz = dc.z - tr * Math.sin(targetAng);

          pos.setXYZ(
            idx,
            THREE.MathUtils.lerp(sx, tx, ui),
            THREE.MathUtils.lerp(sy, ty, ui) + lift,
            THREE.MathUtils.lerp(sz, tz, ui),
          );
        }
      }
      pos.needsUpdate = true;
      goreGeos[g].computeVertexNormals();
    }
  });

  const ringLoop = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i * Math.PI * 2) / 40;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    return pts;
  }, [r]);

  const showMesh = renderMode !== 'wire';
  const isXray = renderMode === 'xray';

  return (
    <group>
      {goreGeos.map((geo, g) => (
        <mesh key={g} geometry={geo} renderOrder={2}>
          <meshLambertMaterial
            color={goreColors[g]}
            wireframe={!showMesh}
            transparent
            opacity={isXray ? 0.25 : 0.85}
            side={THREE.DoubleSide}
            depthWrite={!isXray}
          />
        </mesh>
      ))}

      {/* 4 Target Disc Outlines showing L_bola = 4 * pi * r^2 */}
      {unfold > 0.15 &&
        targetDiscCenters.map((dc, idx) => (
          <group key={idx} position={[dc.x, 0.008, dc.z]}>
            <Line points={ringLoop} color="#64748b" lineWidth={1.8} dashed dashScale={4} />
            <LabLabel position={[0, 0.12, 0]} text={`Lingkaran ${idx + 1} (pi.r^2)`} color="#475569" fontSize={0.135} />
          </group>
        ))}

      {unfold > 0.85 && (
        <LabLabel
          position={[targetDiscCenters[0].x + gap * 0.5, 0.26, -gap - 0.25]}
          text={`Kulit Bola Tepat Menutupi 4 Lingkaran -> L = 4 x pi x r^2`}
          color="#0369a1"
          fontSize={0.18}
        />
      )}
    </group>
  );
};

/* ============================================================================
 * MODUL 2 ROOT SCENE
 * ========================================================================== */

export const NetScene: React.FC = () => {
  const { solid, dims, baseSides, unfold, netPatternId, piMode, renderMode } = useRuang();
  const isPoly = solid === 'kubus' || solid === 'balok' || solid === 'prisma' || solid === 'limas';
  const metrics = useMemo(() => computeSolidMetrics(solid, dims, baseSides, piMode), [solid, dims, baseSides, piMode]);

  const activePattern = useMemo(() => {
    if (!isPoly) return null;
    const pats = getNets(solid, dims, baseSides);
    return pats.find((p) => p.id === netPatternId) ?? pats[0];
  }, [isPoly, solid, dims, baseSides, netPatternId]);

  if (isPoly && activePattern) {
    const rootFace = activePattern.faces[0];
    const centerOffX = -activePattern.flatCenterOffset.x * unfold;
    const centerOffZ = -activePattern.flatCenterOffset.y * unfold;

    let minFlatZ = Infinity;
    for (const f of activePattern.faces) {
      for (const v of f.poly) {
        const z = v.y + centerOffZ;
        if (z < minFlatZ) minFlatZ = z;
      }
    }

    return (
      <group>
        <group position={[centerOffX, 0.006, centerOffZ]}>
          <NetFaceNode face={rootFace} allFaces={activePattern.faces} unfold={unfold} renderMode={renderMode} />
        </group>

        {!activePattern.valid && activePattern.warning && (
          <LabLabel position={[0, 2.2, 0]} text={activePattern.warning} color="#dc2626" fontSize={0.18} />
        )}

        {activePattern.valid && unfold > 0.96 && (
          <LabLabel
            position={[0, 0.42, minFlatZ - 0.55]}
            text={`Total Luas Jaring-Jaring = ${formatNumID(metrics.surfaceArea, 2)} cm^2 (${metrics.surfaceFormulaSummary})`}
            color="#0369a1"
            fontSize={0.18}
          />
        )}
      </group>
    );
  }

  if (solid === 'tabung') {
    return <CylinderNet rCm={dims.r} tCm={dims.t} unfold={unfold} renderMode={renderMode} />;
  }
  if (solid === 'kerucut') {
    return <ConeNet rCm={dims.r} tCm={dims.t} unfold={unfold} renderMode={renderMode} />;
  }
  return <SphereGoresNet rCm={dims.r} unfold={unfold} renderMode={renderMode} />;
};
