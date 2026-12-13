import React, { useMemo } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
import { buildPolyhedron } from '../../../geometry/solidGeometry';
import {
  computeBallsInTube,
  computeConeTreat,
  computePackaging,
  computeTank,
  computeTentRoof,
  formatIDR,
  formatNumID,
} from '../../../math/solidEngine';
import { useRuang } from '../../../store/RuangContext';
import { LabLabel } from '../LabLabel';

/**
 * Modul 4B: Sandbox 5 Masalah Nyata Bangun Ruang (Clean Geometric Translucent Style)
 */
export const RealWorldScene: React.FC = () => {
  const {
    rwScenario,
    piMode,
    pkgShape,
    pkgP,
    pkgL,
    pkgT,
    pkgLidless,
    pkgCostPerCm2,
    tentMode,
    tentB,
    tentH,
    tentP,
    roofS,
    roofT,
    tankMode,
    tankR,
    tankT,
    tankDome,
    tankFillPct,
    coneMode,
    coneR,
    coneT,
    ballsR,
    ballsCount,
  } = useRuang();

  const pkg = useMemo(
    () => computePackaging({ shape: pkgShape, p: pkgP, l: pkgL, t: pkgT, lidless: pkgLidless, costPerCm2: pkgCostPerCm2 }),
    [pkgShape, pkgP, pkgL, pkgT, pkgLidless, pkgCostPerCm2],
  );
  const tent = useMemo(
    () => computeTentRoof({ mode: tentMode, b: tentB, h: tentH, p: tentP, s: roofS, t: roofT }),
    [tentMode, tentB, tentH, tentP, roofS, roofT],
  );
  const tank = useMemo(
    () => computeTank({ mode: tankMode, r: tankR, t: tankT, dome: tankDome, fillPct: tankFillPct, piMode }),
    [tankMode, tankR, tankT, tankDome, tankFillPct, piMode],
  );
  const cone = useMemo(
    () => computeConeTreat({ mode: coneMode, r: coneR, t: coneT, piMode }),
    [coneMode, coneR, coneT, piMode],
  );
  const balls = useMemo(
    () => computeBallsInTube({ r: ballsR, count: ballsCount, piMode }),
    [ballsR, ballsCount, piMode],
  );

  // 1. KEMASAN KARTON
  if (rwScenario === 'kemasan') {
    const scale = 3.2 / Math.max(pkgP, pkgL, pkgT, 6);
    const w = pkgP * scale;
    const d = (pkgShape === 'kubus' ? pkgP : pkgL) * scale;
    const h = (pkgShape === 'kubus' ? pkgP : pkgT) * scale;

    if (pkgShape === 'prisma3') {
      const poly = buildPolyhedron(
        'prisma',
        { s: 4, p: pkgP, l: pkgL, t: pkgT, a: pkgP, r: 3 },
        3,
        scale * 0.85,
      );
      return (
        <group>
          <group>
            {poly.edges.map(([a, b], i) => (
              <Line key={i} points={[poly.vertices[a], poly.vertices[b]]} color="#78350f" lineWidth={2.4} />
            ))}
            <mesh position={[0, (pkgT * scale * 0.85) * 0.5, 0]}>
              <cylinderGeometry args={[pkgP * scale * 0.48, pkgP * scale * 0.48, pkgT * scale * 0.85, 3]} />
              <meshStandardMaterial color="#c8965a" roughness={0.8} metalness={0.04} transparent opacity={0.96} />
            </mesh>
          </group>
          <LabLabel
            position={[0, h + 0.6, 0]}
            text={`Kemasan Prisma | Karton = ${formatNumID(pkg.cartonAreaCm2, 1)} cm^2 | Biaya ${formatIDR(pkg.totalCostIDR)}`}
            color="#92400e"
            fontSize={0.18}
          />
        </group>
      );
    }

    const wallT = 0.04;
    return (
      <group>
        {pkgLidless ? (
          /* Hollow Open-Top Cardboard Box */
          <group>
            {/* Bottom */}
            <mesh position={[0, wallT * 0.5, 0]}>
              <boxGeometry args={[w, wallT, d]} />
              <meshStandardMaterial color="#b48046" roughness={0.85} />
            </mesh>
            {/* Front & Back walls */}
            <mesh position={[0, h * 0.5, d * 0.5 - wallT * 0.5]}>
              <boxGeometry args={[w, h, wallT]} />
              <meshStandardMaterial color="#c8965a" roughness={0.82} />
            </mesh>
            <mesh position={[0, h * 0.5, -d * 0.5 + wallT * 0.5]}>
              <boxGeometry args={[w, h, wallT]} />
              <meshStandardMaterial color="#c8965a" roughness={0.82} />
            </mesh>
            {/* Left & Right walls */}
            <mesh position={[-w * 0.5 + wallT * 0.5, h * 0.5, 0]}>
              <boxGeometry args={[wallT, h, d - wallT * 2]} />
              <meshStandardMaterial color="#bd894d" roughness={0.82} />
            </mesh>
            <mesh position={[w * 0.5 - wallT * 0.5, h * 0.5, 0]}>
              <boxGeometry args={[wallT, h, d - wallT * 2]} />
              <meshStandardMaterial color="#bd894d" roughness={0.82} />
            </mesh>
            {/* Open Back Flap */}
            <group position={[0, h, -d * 0.5]} rotation={[-2.15, 0, 0]}>
              <mesh position={[0, 0, d * 0.5]}>
                <boxGeometry args={[w, 0.03, d]} />
                <meshStandardMaterial color="#d8ab74" roughness={0.8} />
              </mesh>
            </group>
          </group>
        ) : (
          /* Closed Kraft Cardboard Box with Packing Tape & Shipping Label */
          <group>
            <mesh position={[0, h * 0.5, 0]}>
              <boxGeometry args={[w, h, d]} />
              <meshStandardMaterial color="#c8965a" roughness={0.82} metalness={0.04} />
            </mesh>
            {/* Top Center Flap Seam */}
            <Line
              points={[new THREE.Vector3(-w * 0.5, h + 0.005, 0), new THREE.Vector3(w * 0.5, h + 0.005, 0)]}
              color="#78350f"
              lineWidth={1.6}
            />
            {/* Glossy Packing Tape Strip (Top + Side Folds) */}
            <mesh position={[0, h + 0.006, 0]}>
              <boxGeometry args={[w + 0.01, 0.008, Math.min(0.28, d * 0.22)]} />
              <meshStandardMaterial color="#fcd34d" roughness={0.22} metalness={0.05} transparent opacity={0.72} />
            </mesh>
            {[-w * 0.5 - 0.004, w * 0.5 + 0.004].map((tx, idx) => (
              <mesh key={idx} position={[tx, h - Math.min(0.18, h * 0.22) * 0.5, 0]}>
                <boxGeometry args={[0.008, Math.min(0.18, h * 0.22), Math.min(0.28, d * 0.22)]} />
                <meshStandardMaterial color="#fcd34d" roughness={0.22} transparent opacity={0.72} />
              </mesh>
            ))}
            {/* Front Shipping Label Sticker */}
            <mesh position={[w * 0.16, h * 0.58, d * 0.5 + 0.006]}>
              <boxGeometry args={[Math.min(0.75, w * 0.38), Math.min(0.45, h * 0.36), 0.006]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.6} />
            </mesh>
            <mesh position={[w * 0.16, h * 0.64, d * 0.5 + 0.011]}>
              <boxGeometry args={[Math.min(0.55, w * 0.28), 0.04, 0.004]} />
              <meshStandardMaterial color="#0284c7" roughness={0.5} />
            </mesh>
            <mesh position={[w * 0.16, h * 0.52, d * 0.5 + 0.011]}>
              <boxGeometry args={[Math.min(0.55, w * 0.28), 0.08, 0.004]} />
              <meshStandardMaterial color="#1e293b" roughness={0.7} />
            </mesh>
          </group>
        )}

        {/* Crisp edge wireframe */}
        <lineSegments position={[0, h * 0.5, 0]}>
          <edgesGeometry args={[new THREE.BoxGeometry(w, h, d)]} />
          <lineBasicMaterial color="#78350f" />
        </lineSegments>

        <LabLabel
          position={[0, h + 0.68, 0]}
          text={`Karton = ${formatNumID(pkg.cartonAreaCm2, 1)} cm^2 | Isi = ${formatNumID(pkg.volumeMl, 0)} mL | ${formatIDR(pkg.totalCostIDR)}`}
          color="#92400e"
          fontSize={0.18}
        />
      </group>
    );
  }

  // 2. TENDA KEMAH / ATAP LIMAS
  if (rwScenario === 'tenda') {
    if (tentMode === 'tenda') {
      const scale = 3.8 / Math.max(tentB, tentH, tentP);
      const b = tentB * scale;
      const h = tentH * scale;
      const p = tentP * scale;
      // Triangular prism tent lying horizontally along Z
      const positions = new Float32Array([
        // Left slope
        -b / 2, 0, p / 2,   0, h, p / 2,   0, h, -p / 2,
        -b / 2, 0, p / 2,   0, h, -p / 2,  -b / 2, 0, -p / 2,
        // Right slope
        b / 2, 0, p / 2,    0, h, -p / 2,  0, h, p / 2,
        b / 2, 0, p / 2,    b / 2, 0, -p / 2, 0, h, -p / 2,
        // Front & Back triangles
        -b / 2, 0, p / 2,   b / 2, 0, p / 2, 0, h, p / 2,
        -b / 2, 0, -p / 2,  0, h, -p / 2,  b / 2, 0, -p / 2,
      ]);
      return (
        <group>
          {/* Waterproof Tent Floor Mat */}
          <mesh position={[0, 0.015, 0]}>
            <boxGeometry args={[b * 1.01, 0.03, p * 1.01]} />
            <meshStandardMaterial color="#334155" roughness={0.85} />
          </mesh>

          {/* Tent Canvas Body with Computed Normals */}
          <mesh>
            <bufferGeometry onUpdate={(g) => g.computeVertexNormals()}>
              <bufferAttribute attach="attributes-position" args={[positions, 3]} />
            </bufferGeometry>
            <meshStandardMaterial color="#f97316" roughness={0.68} metalness={0.04} transparent opacity={0.95} side={THREE.DoubleSide} />
          </mesh>

          {/* Front Doorway Flap & Zipper Detail */}
          <Line
            points={[
              new THREE.Vector3(-b * 0.22, 0.03, p / 2 + 0.01),
              new THREE.Vector3(0, h * 0.72, p / 2 + 0.01),
              new THREE.Vector3(b * 0.22, 0.03, p / 2 + 0.01),
            ]}
            color="#431407"
            lineWidth={2}
          />
          <Line
            points={[new THREE.Vector3(0, h * 0.72, p / 2 + 0.01), new THREE.Vector3(0, 0.03, p / 2 + 0.01)]}
            color="#1e293b"
            lineWidth={2.2}
          />

          {/* Metallic Ridge Pole & Front/Back Support Poles */}
          <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.022, 0.022, p + 0.16, 12]} />
            <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.7} />
          </mesh>
          {[-p / 2, p / 2].map((pz, idx) => (
            <mesh key={idx} position={[0, h * 0.5, pz]}>
              <cylinderGeometry args={[0.02, 0.02, h, 12]} />
              <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.7} />
            </mesh>
          ))}

          {/* Corner Stakes & Guy-Lines */}
          {[
            [-b / 2, p / 2],
            [b / 2, p / 2],
            [-b / 2, -p / 2],
            [b / 2, -p / 2],
          ].map(([cx, cz], idx) => {
            const sx = cx + (cx > 0 ? 0.32 : -0.32);
            const sz = cz + (cz > 0 ? 0.22 : -0.22);
            return (
              <group key={idx}>
                <mesh position={[sx, 0.06, sz]}>
                  <cylinderGeometry args={[0.016, 0.01, 0.14, 8]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
                </mesh>
                <Line
                  points={[new THREE.Vector3(0, h, cz), new THREE.Vector3(sx, 0.08, sz)]}
                  color="#64748b"
                  lineWidth={1.3}
                />
              </group>
            );
          })}

          {/* Crisp Seams */}
          <Line
            points={[
              new THREE.Vector3(-b / 2, 0.02, p / 2),
              new THREE.Vector3(0, h, p / 2),
              new THREE.Vector3(b / 2, 0.02, p / 2),
              new THREE.Vector3(b / 2, 0.02, -p / 2),
              new THREE.Vector3(0, h, -p / 2),
              new THREE.Vector3(-b / 2, 0.02, -p / 2),
              new THREE.Vector3(-b / 2, 0.02, p / 2),
            ]}
            color="#7c2d12"
            lineWidth={2.2}
          />
          <LabLabel
            position={[0, h + 0.48, 0]}
            text={`Tenda Prisma | Terpal = ${formatNumID(tent.fabricAreaM2, 2)} m^2 | Volume = ${formatNumID(tent.volumeM3, 2)} m^3`}
            color="#9a3412"
            fontSize={0.18}
          />
        </group>
      );
    }

    // Atap Limas Segiempat on top of detailed house body
    const scale = 3.2 / Math.max(roofS, roofT);
    const s = roofS * scale;
    const t = roofT * scale;
    const houseH = 1.25;
    const positions = new Float32Array([
      -s / 2, houseH, s / 2,   s / 2, houseH, s / 2,   0, houseH + t, 0,
      s / 2, houseH, s / 2,    s / 2, houseH, -s / 2,  0, houseH + t, 0,
      s / 2, houseH, -s / 2,   -s / 2, houseH, -s / 2, 0, houseH + t, 0,
      -s / 2, houseH, -s / 2,  -s / 2, houseH, s / 2,  0, houseH + t, 0,
    ]);
    const hw = s * 0.88;
    return (
      <group>
        {/* Foundation Plinth */}
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[hw * 1.05, 0.1, hw * 1.05]} />
          <meshStandardMaterial color="#64748b" roughness={0.85} />
        </mesh>
        {/* House Walls */}
        <mesh position={[0, houseH * 0.5 + 0.05, 0]}>
          <boxGeometry args={[hw, houseH - 0.05, hw]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.75} />
        </mesh>
        {/* Front Door & Windows */}
        <mesh position={[0, 0.42, hw * 0.5 + 0.01]}>
          <boxGeometry args={[hw * 0.24, 0.68, 0.02]} />
          <meshStandardMaterial color="#78350f" roughness={0.7} />
        </mesh>
        {[-hw * 0.28, hw * 0.28].map((wx, idx) => (
          <mesh key={idx} position={[wx, 0.72, hw * 0.5 + 0.01]}>
            <boxGeometry args={[hw * 0.18, 0.26, 0.02]} />
            <meshStandardMaterial color="#38bdf8" roughness={0.2} metalness={0.1} />
          </mesh>
        ))}

        {/* Pyramid Roof with Overhang & Hip Edges */}
        <mesh>
          <bufferGeometry onUpdate={(g) => g.computeVertexNormals()}>
            <bufferAttribute attach="attributes-position" args={[positions, 3]} />
          </bufferGeometry>
          <meshStandardMaterial color="#b45309" roughness={0.72} side={THREE.DoubleSide} />
        </mesh>
        <Line
          points={[
            new THREE.Vector3(-s / 2, houseH, s / 2),
            new THREE.Vector3(s / 2, houseH, s / 2),
            new THREE.Vector3(s / 2, houseH, -s / 2),
            new THREE.Vector3(-s / 2, houseH, -s / 2),
            new THREE.Vector3(-s / 2, houseH, s / 2),
          ]}
          color="#451a03"
          lineWidth={2.2}
        />
        {[
          [-s / 2, s / 2],
          [s / 2, s / 2],
          [s / 2, -s / 2],
          [-s / 2, -s / 2],
        ].map(([rx, rz], idx) => (
          <Line
            key={idx}
            points={[new THREE.Vector3(rx, houseH, rz), new THREE.Vector3(0, houseH + t, 0)]}
            color="#451a03"
            lineWidth={2}
          />
        ))}
        <LabLabel
          position={[0, houseH + t + 0.45, 0]}
          text={`Atap Limas | ts = ${formatNumID(tent.slantCm, 1)} cm | Genteng = ${formatNumID(tent.fabricAreaM2, 2)} m^2`}
          color="#92400e"
          fontSize={0.18}
        />
      </group>
    );
  }

  // 3. TANDON AIR / KALENG MINUMAN
  if (rwScenario === 'tandon') {
    const scale = 3.2 / Math.max(tankR * 2, tankT);
    const r = Math.max(0.45, tankR * scale);
    const t = Math.max(0.9, tankT * scale);
    const waterH = t * (tankFillPct / 100);
    const isCan = tankMode === 'kaleng';

    return (
      <group>
        {/* Translucent Tank / Can Body */}
        <mesh position={[0, t * 0.5, 0]} renderOrder={2}>
          <cylinderGeometry args={[r, r, t, 48, 1, true]} />
          <meshStandardMaterial
            color={isCan ? '#cbd5e1' : '#94a3b8'}
            transparent
            opacity={0.26}
            roughness={0.15}
            metalness={isCan ? 0.45 : 0.15}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Bottom Base Disc & Metallic Rim */}
        <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[r, 48]} />
          <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.6} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.024, 10, 48]} />
          <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.65} />
        </mesh>

        {/* Structural Reinforcement Ribs (Tandon) or Top Rim */}
        {!isCan &&
          [0.35, 0.7].map((frac, idx) => (
            <mesh key={idx} position={[0, t * frac, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[r * 1.005, 0.016, 8, 48]} />
              <meshStandardMaterial color="#64748b" roughness={0.4} metalness={0.5} />
            </mesh>
          ))}
        <mesh position={[0, t, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.024, 10, 48]} />
          <meshStandardMaterial color={isCan ? '#94a3b8' : '#334155'} roughness={0.3} metalness={0.7} />
        </mesh>

        {/* Top Dome / Flat Lid + Manhole Hatch or Pull Tab */}
        {tankDome ? (
          <>
            <mesh position={[0, t, 0]} renderOrder={2}>
              <sphereGeometry args={[r, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
              <meshStandardMaterial
                color="#94a3b8"
                transparent
                opacity={0.28}
                roughness={0.15}
                metalness={0.2}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            {/* Top Inspection Hatch */}
            <mesh position={[0, t + r + 0.02, 0]}>
              <cylinderGeometry args={[r * 0.28, r * 0.3, 0.08, 24]} />
              <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.65} />
            </mesh>
          </>
        ) : (
          <>
            <mesh position={[0, t, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
              <circleGeometry args={[r, 48]} />
              <meshStandardMaterial
                color={isCan ? '#cbd5e1' : '#94a3b8'}
                transparent
                opacity={0.35}
                roughness={0.2}
                metalness={0.5}
                side={THREE.DoubleSide}
              />
            </mesh>
            {isCan ? (
              <mesh position={[0.08, t + 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <torusGeometry args={[r * 0.14, 0.015, 8, 20]} />
                <meshStandardMaterial color="#64748b" roughness={0.25} metalness={0.8} />
              </mesh>
            ) : (
              <mesh position={[0, t + 0.03, 0]}>
                <cylinderGeometry args={[r * 0.25, r * 0.28, 0.07, 24]} />
                <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.65} />
              </mesh>
            )}
          </>
        )}

        {/* Outlet Valve Pipe for Tandon */}
        {!isCan && (
          <group position={[r, 0.18, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} position={[0.1, 0, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.22, 14]} />
              <meshStandardMaterial color="#475569" roughness={0.35} metalness={0.65} />
            </mesh>
            <mesh position={[0.2, 0.04, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 0.03, 16]} />
              <meshStandardMaterial color="#dc2626" roughness={0.45} />
            </mesh>
          </group>
        )}

        {/* Glossy Water Fill + Meniscus */}
        {waterH > 0.03 && (
          <>
            <mesh position={[0, waterH * 0.5, 0]} renderOrder={1}>
              <cylinderGeometry args={[r * 0.965, r * 0.965, waterH, 48]} />
              <meshStandardMaterial color="#0284c7" roughness={0.12} metalness={0.1} transparent opacity={0.8} />
            </mesh>
            <mesh position={[0, waterH, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
              <circleGeometry args={[r * 0.965, 48]} />
              <meshStandardMaterial color="#38bdf8" roughness={0.06} metalness={0.15} transparent opacity={0.92} side={THREE.DoubleSide} />
            </mesh>
            <Line
              points={Array.from({ length: 49 }, (_, i) => {
                const a = (i * Math.PI * 2) / 48;
                return new THREE.Vector3(Math.cos(a) * r * 0.965, waterH + 0.004, Math.sin(a) * r * 0.965);
              })}
              color="#bae6fd"
              lineWidth={1.6}
            />
          </>
        )}

        <LabLabel
          position={[0, t + (tankDome ? r : 0) + 0.48, 0]}
          text={`Air ${tankFillPct}% = ${formatNumID(tank.waterLiters, 2)} L / ${formatNumID(tank.totalLiters, 1)} L | Cat = ${formatNumID(tank.paintAreaM2, 2)} m^2`}
          color="#0369a1"
          fontSize={0.175}
        />
      </group>
    );
  }

  // 4. TOPI ULANG TAHUN & ES KRIM CONE
  if (rwScenario === 'eskrim') {
    const scale = 2.8 / Math.max(coneR * 2, coneT);
    const r = Math.max(0.42, coneR * scale);
    const t = Math.max(0.9, coneT * scale);

    if (coneMode === 'topi') {
      const bandHeights = [0.28, 0.55];
      return (
        <group>
          {/* Solid Festive Cardboard Cone */}
          <mesh key="topi-cone-shell" position={[0, t * 0.5, 0]}>
            <cylinderGeometry args={[0.008, r, t, 48, 1, true]} />
            <meshStandardMaterial
              color="#db2777"
              roughness={0.55}
              metalness={0.05}
              transparent
              opacity={0.98}
              depthWrite
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Decorative Ribbon Bands */}
          {bandHeights.map((frac, idx) => {
            const rr = r * (1 - frac) * 1.008;
            return (
              <mesh key={idx} position={[0, t * frac, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[rr, 0.022, 10, 48]} />
                <meshStandardMaterial color={idx === 0 ? '#fde047' : '#38bdf8'} roughness={0.4} metalness={0.15} />
              </mesh>
            );
          })}
          {/* Base Rim Trim */}
          <mesh position={[0, 0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[r, 0.032, 12, 48]} />
            <meshStandardMaterial color="#fbcfe8" roughness={0.6} />
          </mesh>
          {/* Pom-pom at Apex */}
          <mesh position={[0, t + 0.08, 0]}>
            <sphereGeometry args={[0.13, 24, 18]} />
            <meshStandardMaterial color="#fde047" roughness={0.65} />
          </mesh>
          {/* Slant Height (s) Highlight Line */}
          <Line
            points={[new THREE.Vector3(r * 1.01, 0.015, 0), new THREE.Vector3(0, t, 0)]}
            color="#fef08a"
            lineWidth={2.6}
          />
          <LabLabel
            position={[0, t + 0.48, 0]}
            text={`Topi Kerucut | s = ${formatNumID(cone.slantCm, 1)} cm | Selimut = ${formatNumID(cone.selimutAreaCm2, 1)} cm^2`}
            color="#be185d"
            fontSize={0.18}
          />
        </group>
      );
    }

    // Waffle cone ribs (8 slant lines + 4 horizontal rings for clear 3D waffle depth)
    const waffleRibs = Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI * 2) / 8;
      return [new THREE.Vector3(Math.cos(a) * r, t, Math.sin(a) * r), new THREE.Vector3(0, 0, 0)];
    });
    const waffleRings = [0.25, 0.5, 0.75, 1].map((frac) =>
      Array.from({ length: 49 }, (_, i) => {
        const a = (i * Math.PI * 2) / 48;
        const rr = r * frac;
        return new THREE.Vector3(Math.cos(a) * rr, t * frac, Math.sin(a) * rr);
      })
    );

    return (
      <group>
        {/* Waffle Cone standing apex down with crisp ribs & rim */}
        <mesh key="eskrim-waffle-cone" position={[0, t * 0.5, 0]} rotation={[Math.PI, 0, 0]}>
          <cylinderGeometry args={[0.008, r, t, 48, 1, false]} />
          <meshStandardMaterial
            color="#c68642"
            roughness={0.75}
            metalness={0.05}
            transparent
            opacity={0.99}
            depthWrite
            side={THREE.DoubleSide}
          />
        </mesh>
        {waffleRibs.map((pts, idx) => (
          <Line key={`rib-${idx}`} points={pts} color="#78350f" lineWidth={1.4} />
        ))}
        {waffleRings.map((pts, idx) => (
          <Line key={`ring-${idx}`} points={pts} color="#92400e" lineWidth={idx === 3 ? 2.4 : 1.3} />
        ))}

        {/* Strawberry Ice Cream Scoop + Collar */}
        <mesh position={[0, t, 0]}>
          <sphereGeometry args={[r * 0.98, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5]} />
          <meshStandardMaterial color="#f472b6" roughness={0.45} metalness={0.05} />
        </mesh>
        <mesh position={[0, t + 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r * 0.97, 0.035, 10, 44]} />
          <meshStandardMaterial color="#fbcfe8" roughness={0.5} />
        </mesh>

        <LabLabel
          position={[0, t + r + 0.45, 0]}
          text={`Es Krim = ${formatNumID(cone.totalVolumeCm3, 1)} cm^3 (${formatNumID(cone.coneVolumeCm3, 1)} cone + ${formatNumID(cone.scoopVolumeCm3, 1)} scoop)`}
          color="#be185d"
          fontSize={0.175}
        />
      </group>
    );
  }

  // 5. PENGEMASAN BOLA DALAM TABUNG
  const rBall = Math.min(0.68, 1.9 / ballsCount);
  const tubeH = 2 * rBall * ballsCount;
  const seamPts = Array.from({ length: 49 }, (_, i) => {
    const t = (i / 48) * Math.PI * 2;
    const sr = rBall * 0.985;
    // Classic tennis ball saddle curve
    const x = sr * Math.sin(t) * Math.cos(t * 0.5);
    const y = sr * Math.cos(t) * 0.88;
    const z = sr * Math.sin(t) * Math.sin(t * 0.5) + sr * 0.25 * Math.cos(2 * t);
    return new THREE.Vector3(x, y, z).normalize().multiplyScalar(sr);
  });

  return (
    <group>
      {/* Clear PET Canister Body */}
      <mesh position={[0, tubeH * 0.5, 0]} renderOrder={2}>
        <cylinderGeometry args={[rBall * 1.04, rBall * 1.04, tubeH, 48, 1, true]} />
        <meshStandardMaterial
          color="#cbd5e1"
          transparent
          opacity={0.22}
          roughness={0.08}
          metalness={0.12}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Bottom Metal Cap Disc + 3D Rims */}
      <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[rBall * 1.04, 48]} />
        <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.016, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[rBall * 1.04, 0.022, 10, 48]} />
        <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.65} />
      </mesh>
      <mesh position={[0, tubeH, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[rBall * 1.04, 0.024, 10, 48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.65} />
      </mesh>

      {Array.from({ length: ballsCount }).map((_, idx) => (
        <group key={idx} position={[0, rBall + idx * 2 * rBall, 0]} rotation={[0.3 * idx, 0.8 * idx, 0.2]}>
          <mesh renderOrder={1}>
            <sphereGeometry args={[rBall * 0.975, 40, 28]} />
            <meshStandardMaterial color="#a3e635" roughness={0.58} metalness={0.05} />
          </mesh>
          <Line points={seamPts} color="#f8fafc" lineWidth={1.6} />
        </group>
      ))}

      <LabLabel
        position={[0, tubeH + 0.48, 0]}
        text={`${ballsCount} Bola dalam Tabung | Ruang Kosong = ${formatNumID(balls.emptyVolumeCm3, 1)} cm^3 (33,3%)`}
        color="#3f6212"
        fontSize={0.18}
      />
    </group>
  );
};
