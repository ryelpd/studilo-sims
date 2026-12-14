import React, { useEffect, useMemo } from 'react';
import { Line } from '@react-three/drei';
import * as THREE from 'three';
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
import { Dim, Guide, SoftShadow, makeTennisSeam } from './rwParts';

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

  const rBall = Math.min(0.68, 1.9 / ballsCount);
  const seamGeo = useMemo(() => makeTennisSeam(rBall * 0.975), [rBall]);
  useEffect(() => () => seamGeo.dispose(), [seamGeo]);

  // Triangular-prism package lying on a rectangular face (Toblerone style)
  const prismScale = 3.2 / Math.max(pkgP, pkgL, pkgT, 6);
  const prismGeo = useMemo(() => {
    const a = pkgP * prismScale;
    const len = pkgT * prismScale;
    const shape = new THREE.Shape();
    shape.moveTo(-a / 2, 0);
    shape.lineTo(a / 2, 0);
    shape.lineTo(0, (a * Math.sqrt(3)) / 2);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    return g;
  }, [pkgP, pkgT, prismScale]);
  useEffect(() => () => prismGeo.dispose(), [prismGeo]);
  const prismEdges = useMemo(() => new THREE.EdgesGeometry(prismGeo), [prismGeo]);
  useEffect(() => () => prismEdges.dispose(), [prismEdges]);
  const boxEdges = useMemo(() => {
    const sc = 3.2 / Math.max(pkgP, pkgL, pkgT, 6);
    const ww = pkgP * sc;
    const dd = (pkgShape === 'kubus' ? pkgP : pkgL) * sc;
    const hh = (pkgShape === 'kubus' ? pkgP : pkgT) * sc;
    return new THREE.EdgesGeometry(new THREE.BoxGeometry(ww, hh, dd));
  }, [pkgP, pkgL, pkgT, pkgShape]);
  useEffect(() => () => boxEdges.dispose(), [boxEdges]);

  // 1. KEMASAN KARTON
  if (rwScenario === 'kemasan') {
    const scale = 3.2 / Math.max(pkgP, pkgL, pkgT, 6);
    const w = pkgP * scale;
    const d = (pkgShape === 'kubus' ? pkgP : pkgL) * scale;
    const h = (pkgShape === 'kubus' ? pkgP : pkgT) * scale;

    const C = '#92400e';
    if (pkgShape === 'prisma3') {
      const a = pkgP * prismScale;
      const len = pkgT * prismScale;
      return (
        <group>
          <SoftShadow w={a * 1.7} d={len * 1.35} />
          <mesh geometry={prismGeo}>
            <meshStandardMaterial color="#c8965a" roughness={0.82} metalness={0.03} />
          </mesh>
          <lineSegments geometry={prismEdges}>
            <lineBasicMaterial color="#78350f" />
          </lineSegments>
          <Dim a={[-a / 2, 0.02, len / 2 + 0.28]} b={[a / 2, 0.02, len / 2 + 0.28]} tick={[0, 0, 0.07]} label={`a = ${formatNumID(pkgP, 1)} cm`} labelOffset={[0, 0, 0.22]} color={C} />
          <Dim a={[a / 2 + 0.3, 0.02, len / 2]} b={[a / 2 + 0.3, 0.02, -len / 2]} tick={[0.07, 0, 0]} label={`t = ${formatNumID(pkgT, 1)} cm`} labelOffset={[0.42, 0, 0]} color={C} />
          <LabLabel
            position={[0, -0.02, len / 2 + 1.45]}
            text={`Kemasan Prisma Segitiga\nKarton = ${formatNumID(pkg.cartonAreaCm2, 1)} cm^2 · Biaya ${formatIDR(pkg.totalCostIDR)}`}
            color={C}
            fontSize={0.17}
          />
        </group>
      );
    }

    const wallT = 0.04;
    return (
      <group>
        <SoftShadow w={w * 1.6} d={d * 1.6} />
        {pkgLidless ? (
          /* Hollow Open-Top Cardboard Box */
          <group>
            {/* Bottom */}
            <mesh position={[0, wallT * 0.5, 0]}>
              <boxGeometry args={[w, wallT, d]} />
              <meshStandardMaterial color="#9a6a36" roughness={0.9} />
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

        <lineSegments position={[0, h * 0.5, 0]} geometry={boxEdges}>
          <lineBasicMaterial color="#78350f" />
        </lineSegments>

        {(() => {
          const isCube = pkgShape === 'kubus';
          const fmt = (v: number) => `${formatNumID(v, 1)} cm`;
          return (
            <>
              <Dim a={[-w / 2, 0.02, d / 2 + 0.28]} b={[w / 2, 0.02, d / 2 + 0.28]} tick={[0, 0, 0.07]} label={`${isCube ? 's' : 'p'} = ${fmt(pkgP)}`} labelOffset={[0, 0, 0.22]} color={C} />
              {!isCube && (
                <Dim a={[w / 2 + 0.3, 0.02, d / 2]} b={[w / 2 + 0.3, 0.02, -d / 2]} tick={[0.07, 0, 0]} label={`l = ${fmt(pkgL)}`} labelOffset={[0.42, 0, 0]} color={C} />
              )}
              {!isCube && (
                <Dim a={[-w / 2 - 0.3, 0, d / 2]} b={[-w / 2 - 0.3, h, d / 2]} tick={[0.07, 0, 0]} label={`t = ${fmt(pkgT)}`} labelOffset={[-0.42, 0, 0]} color={C} />
              )}
            </>
          );
        })()}

        <LabLabel
          position={[0, -0.02, d / 2 + 1.45]}
          text={`Karton = ${formatNumID(pkg.cartonAreaCm2, 1)} cm^2 · Isi = ${formatNumID(pkg.volumeMl, 0)} mL\nBiaya bahan ${formatIDR(pkg.totalCostIDR)}`}
          color={C}
          fontSize={0.17}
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
      const C = '#9a3412';
      return (
        <group>
          <SoftShadow w={b * 1.7} d={p * 1.5} />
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
          {/* dimensions */}
          <Dim a={[-b / 2, 0.02, p / 2 + 0.5]} b={[b / 2, 0.02, p / 2 + 0.5]} tick={[0, 0, 0.07]} label={`b = ${tentB} cm`} labelOffset={[0, 0, 0.22]} color={C} />
          <Dim a={[b / 2 + 0.6, 0.02, p / 2]} b={[b / 2 + 0.6, 0.02, -p / 2]} tick={[0.07, 0, 0]} label={`p = ${tentP} cm`} labelOffset={[0.45, 0, 0]} color={C} />
          <Guide a={[0, h, p / 2]} b={[-b / 2 - 0.6, h, p / 2]} />
          <Dim a={[-b / 2 - 0.6, 0, p / 2]} b={[-b / 2 - 0.6, h, p / 2]} tick={[0.07, 0, 0]} label={`h = ${tentH} cm`} labelOffset={[-0.45, 0, 0]} color={C} />
          <LabLabel
            position={[0, -0.02, p / 2 + 1.65]}
            text={`Tenda Prisma · Terpal = ${formatNumID(tent.fabricAreaM2, 2)} m^2\nVolume ruang = ${formatNumID(tent.volumeM3, 2)} m^3`}
            color={C}
            fontSize={0.17}
          />
        </group>
      );
    }

    // Atap Limas Segiempat on top of detailed house body
    const scale = 2.7 / Math.max(roofS, roofT * 1.3);
    const s = roofS * scale;
    const t = roofT * scale;
    const houseH = 1.1;
    const positions = new Float32Array([
      -s / 2, houseH, s / 2,   s / 2, houseH, s / 2,   0, houseH + t, 0,
      s / 2, houseH, s / 2,    s / 2, houseH, -s / 2,  0, houseH + t, 0,
      s / 2, houseH, -s / 2,   -s / 2, houseH, -s / 2, 0, houseH + t, 0,
      -s / 2, houseH, -s / 2,  -s / 2, houseH, s / 2,  0, houseH + t, 0,
    ]);
    const hw = s * 0.88;
    const C = '#92400e';
    return (
      <group>
        <SoftShadow w={s * 1.5} d={s * 1.5} />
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
          <meshStandardMaterial color="#b45309" roughness={0.72} side={THREE.DoubleSide} transparent opacity={0.88} depthWrite={false} />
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
        {/* tinggi atap t (inside, dashed) and tinggi sisi tegak ts on the front face */}
        <Line points={[new THREE.Vector3(0, houseH, 0), new THREE.Vector3(0, houseH + t, 0)]} color="#1e293b" lineWidth={1.6} dashed dashSize={0.07} gapSize={0.05} />
        <Line points={[new THREE.Vector3(0, houseH, 0), new THREE.Vector3(0, houseH, s / 2)]} color="#1e293b" lineWidth={1.2} dashed dashSize={0.05} gapSize={0.05} />
        <Line points={[new THREE.Vector3(0, houseH + 0.01, s / 2 + 0.01), new THREE.Vector3(0, houseH + t, 0)]} color="#facc15" lineWidth={3.4} />
        <LabLabel position={[0.32, houseH + t * 0.5, s / 4 + 0.12]} text={`ts = ${formatNumID(tent.slantCm, 1)} cm`} color="#a16207" fontSize={0.15} />
        <Guide a={[0, houseH + t, 0]} b={[s / 2 + 0.45, houseH + t, 0]} />
        <Guide a={[s / 2, houseH, 0]} b={[s / 2 + 0.45, houseH, 0]} />
        <Dim a={[s / 2 + 0.45, houseH, 0]} b={[s / 2 + 0.45, houseH + t, 0]} tick={[0.07, 0, 0]} label={`t = ${roofT} cm`} labelOffset={[0.42, 0, 0]} color={C} />
        <Dim a={[-s / 2, houseH, s / 2 + 0.3]} b={[s / 2, houseH, s / 2 + 0.3]} tick={[0, 0.07, 0]} label={`s = ${roofS} cm`} labelOffset={[0, -0.2, 0.05]} color={C} />
        <LabLabel
          position={[0, -0.02, s / 2 + 0.75]}
          text={`Atap Limas · Genteng = ${formatNumID(tent.fabricAreaM2, 2)} m^2\nVolume loteng = ${formatNumID(tent.volumeM3, 2)} m^3`}
          color={C}
          fontSize={0.17}
        />
      </group>
    );
  }

  // 3. TANDON AIR / KALENG MINUMAN
  if (rwScenario === 'tandon') {
    const scale = 3.0 / Math.max(tankR * 2, tankT + (tankDome ? tankR : 0));
    const r = Math.max(0.45, tankR * scale);
    const t = Math.max(0.9, tankT * scale);
    const waterH = t * (tankFillPct / 100);
    const isCan = tankMode === 'kaleng';

    const C = '#0369a1';
    return (
      <group>
        <SoftShadow w={r * 3.4} d={r * 3.4} />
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
          <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.55} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.016, 10, 48]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.25} />
        </mesh>

        {/* Structural Reinforcement Ribs (Tandon) or Top Rim */}
        {!isCan &&
          [0.35, 0.7].map((frac, idx) => (
            <mesh key={idx} position={[0, t * frac, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[r * 1.004, 0.012, 8, 48]} />
              <meshStandardMaterial color="#94a3b8" roughness={0.4} metalness={0.2} />
            </mesh>
          ))}
        <mesh position={[0, t, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[r, 0.016, 10, 48]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.25} />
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

        {/* water level marker */}
        {waterH > 0.03 && (
          <>
            <Line points={[new THREE.Vector3(r + 0.04, waterH, 0), new THREE.Vector3(r + 0.34, waterH, 0)]} color="#0284c7" lineWidth={2.2} />
            <LabLabel position={[r + 0.62, waterH, 0]} text={`${tankFillPct}%`} color="#0284c7" fontSize={0.15} />
          </>
        )}
        {/* r on the rim, t on the left */}
        <Line points={[new THREE.Vector3(0, t + 0.012, 0), new THREE.Vector3(r, t + 0.012, 0)]} color={C} lineWidth={2} />
        <mesh position={[0, t + 0.012, 0]}>
          <sphereGeometry args={[0.03, 10, 8]} />
          <meshBasicMaterial color={C} />
        </mesh>
        <LabLabel position={[r * 0.5, t + 0.2, 0]} text={`r = ${formatNumID(tankR, 1)} cm`} color={C} fontSize={0.15} />
        {(() => {
          // left-hand side as seen from the iso camera
          const k = r + 0.35;
          const x = -0.8 * k;
          const z = 0.6 * k;
          return (
            <>
              <Guide a={[-0.8 * r, t, 0.6 * r]} b={[x, t, z]} />
              <Dim a={[x, 0, z]} b={[x, t, z]} tick={[-0.056, 0, 0.042]} label={`t = ${formatNumID(tankT, 1)} cm`} labelOffset={[-0.45, 0, 0]} color={C} />
            </>
          );
        })()}
        <LabLabel
          position={[0, -0.02, r + 0.85]}
          text={`${isCan ? 'Kaleng' : 'Tandon'} · Air ${tankFillPct}% = ${formatNumID(tank.waterLiters, 2)} L dari ${formatNumID(tank.totalLiters, 1)} L\nLuas cat = ${formatNumID(tank.paintAreaM2, 2)} m^2`}
          color={C}
          fontSize={0.17}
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
      const C = '#be185d';
      return (
        <group>
          <SoftShadow w={r * 3} d={r * 3} />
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
            points={[new THREE.Vector3(r * 0.6 * 1.012, 0.015, r * 0.8 * 1.012), new THREE.Vector3(0, t * 1.003, 0)]}
            color="#facc15"
            lineWidth={3.4}
          />
          <LabLabel position={[r * 0.3 + 0.42, t * 0.5, r * 0.4 + 0.1]} text={`s = ${formatNumID(cone.slantCm, 1)} cm`} color="#a16207" fontSize={0.15} />
          <Guide a={[0, t, 0]} b={[-r - 0.4, t, 0]} />
          <Dim a={[-r - 0.4, 0, 0]} b={[-r - 0.4, t, 0]} tick={[0.07, 0, 0]} label={`t = ${formatNumID(coneT, 1)} cm`} labelOffset={[-0.45, 0, 0]} color={C} />
          <Guide a={[r, 0.02, 0]} b={[r, 0.02, r + 0.3]} />
          <Dim a={[0, 0.02, r + 0.3]} b={[r, 0.02, r + 0.3]} tick={[0, 0, 0.07]} label={`r = ${formatNumID(coneR, 1)} cm`} labelOffset={[0, 0, 0.22]} color={C} />
          <LabLabel
            position={[0, -0.02, r + 1.4]}
            text={`Topi Kerucut (tanpa alas)\nKarton selimut = ${formatNumID(cone.selimutAreaCm2, 1)} cm^2`}
            color={C}
            fontSize={0.17}
          />
        </group>
      );
    }

    // Diamond waffle lattice: two families of helices from apex to rim
    const waffleRibs = [1, -1].flatMap((dir) =>
      Array.from({ length: 10 }, (_, i) => {
        const a0 = (i * Math.PI * 2) / 10;
        return Array.from({ length: 25 }, (_, k) => {
          const f = k / 24;
          const a = a0 + dir * f * 1.4;
          return new THREE.Vector3(Math.cos(a) * r * f * 1.012, t * f, Math.sin(a) * r * f * 1.012);
        });
      }),
    );
    const waffleRings = [1].map((frac) =>
      Array.from({ length: 49 }, (_, i) => {
        const a = (i * Math.PI * 2) / 48;
        return new THREE.Vector3(Math.cos(a) * r * frac, t * frac, Math.sin(a) * r * frac);
      }),
    );
    const C = '#be185d';

    return (
      <group>
        <SoftShadow w={r * 2.2} d={r * 2.2} />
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
          <Line key={`rib-${idx}`} points={pts} color="#6b3410" lineWidth={1.6} />
        ))}
        {waffleRings.map((pts, idx) => (
          <Line key={`ring-${idx}`} points={pts} color="#92400e" lineWidth={2.4} />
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

        {/* scoop drips / ruffle */}
        {Array.from({ length: 14 }, (_, i) => {
          const a = (i * Math.PI * 2) / 14;
          return (
            <mesh key={i} position={[Math.cos(a) * r * 0.93, t - 0.01 - (i % 3) * 0.035, Math.sin(a) * r * 0.93]}>
              <sphereGeometry args={[r * 0.17, 14, 10]} />
              <meshStandardMaterial color="#f472b6" roughness={0.45} />
            </mesh>
          );
        })}
        <Guide a={[r, t, 0]} b={[r + 0.45, t, 0]} />
        <Dim a={[r + 0.45, 0, 0]} b={[r + 0.45, t, 0]} tick={[0.07, 0, 0]} label={`t = ${formatNumID(coneT, 1)} cm`} labelOffset={[0.45, 0, 0]} color={C} />
        <Guide a={[-r, t, 0]} b={[-r, 0.02, 0]} />
        <Dim a={[-r, 0.02, 0]} b={[0, 0.02, 0]} tick={[0, 0, 0.07]} label={`r = ${formatNumID(coneR, 1)} cm`} labelOffset={[0, 0, 0.24]} color={C} />
        <LabLabel
          position={[0, -0.02, r + 0.85]}
          text={`Es Krim = ${formatNumID(cone.totalVolumeCm3, 1)} cm^3\n(kerucut ${formatNumID(cone.coneVolumeCm3, 1)} + 1/2 bola ${formatNumID(cone.scoopVolumeCm3, 1)})`}
          color={C}
          fontSize={0.17}
        />
      </group>
    );
  }

  // 5. PENGEMASAN BOLA DALAM TABUNG
  const tubeR = rBall * 1.04;
  const tubeH = 2 * rBall * ballsCount;
  const C = '#3f6212';
  return (
    <group scale={ballsCount > 1 ? 0.86 : 1.15}>
      <SoftShadow w={tubeR * 4} d={tubeR * 4} />
      {/* Clear PET canister */}
      <mesh position={[0, tubeH * 0.5, 0]} renderOrder={2}>
        <cylinderGeometry args={[tubeR, tubeR, tubeH, 56, 1, true]} />
        <meshStandardMaterial color="#e0f2fe" transparent opacity={0.2} roughness={0.05} metalness={0.1} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      {/* silhouette rims */}
      {[0.02, tubeH].map((y, i) => (
        <Line
          key={i}
          points={Array.from({ length: 65 }, (_, k) => {
            const a = (k / 64) * Math.PI * 2;
            return new THREE.Vector3(Math.cos(a) * tubeR, y, Math.sin(a) * tubeR);
          })}
          color="#94a3b8"
          lineWidth={1.4}
        />
      ))}
      {/* Bottom cap: white plastic */}
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[tubeR * 1.05, tubeR * 1.05, 0.06, 48]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.45} />
      </mesh>
      {/* Top lid: translucent plastic */}
      <mesh position={[0, tubeH + 0.035, 0]} renderOrder={3}>
        <cylinderGeometry args={[tubeR * 1.06, tubeR * 1.06, 0.07, 48]} />
        <meshStandardMaterial color="#f8fafc" transparent opacity={0.55} roughness={0.25} depthWrite={false} />
      </mesh>

      {Array.from({ length: ballsCount }).map((_, idx) => (
        <group key={idx} position={[0, rBall + idx * 2 * rBall, 0]} rotation={[0.5 + 0.9 * idx, 0.8 * idx, 0.25]}>
          <mesh renderOrder={1}>
            <sphereGeometry args={[rBall * 0.975, 48, 32]} />
            <meshStandardMaterial color="#d9f03f" roughness={0.88} />
          </mesh>
          <mesh geometry={seamGeo}>
            <meshStandardMaterial color="#f8fafc" roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* 2r per ball and total height */}
      {ballsCount > 1 &&
        Array.from({ length: ballsCount }).map((_, idx) => (
          <Dim
            key={idx}
            a={[tubeR + 0.22, idx * 2 * rBall + 0.03, 0]}
            b={[tubeR + 0.22, (idx + 1) * 2 * rBall - 0.03, 0]}
            tick={[0.05, 0, 0]}
            label="2r"
            labelOffset={[0.24, 0, 0]}
            color="#65a30d"
          />
        ))}
      <Dim
        a={[tubeR + (ballsCount > 1 ? 0.78 : 0.3), 0, 0]}
        b={[tubeR + (ballsCount > 1 ? 0.78 : 0.3), tubeH, 0]}
        tick={[0.07, 0, 0]}
        label={`t = ${ballsCount > 1 ? '6r' : '2r'} = ${formatNumID(balls.tubeHeightCm, 1)} cm`}
        labelOffset={[0.62, 0, 0]}
        color={C}
      />
      <Guide a={[0, tubeH - rBall, 0]} b={[-tubeR - 0.3, tubeH - rBall, 0]} />
      <Dim
        a={[-tubeR - 0.3, tubeH - rBall, 0]}
        b={[-tubeR - 0.3, tubeH, 0]}
        tick={[0.06, 0, 0]}
        label={`r = ${formatNumID(ballsR, 1)} cm`}
        labelOffset={[-0.5, 0, 0]}
        color={C}
      />

      <LabLabel
        position={[0, -0.02, tubeR + 0.85]}
        text={`${ballsCount} bola dalam tabung\nRuang kosong = ${formatNumID(balls.emptyVolumeCm3, 1)} cm^3 = 1/3 V tabung`}
        color={C}
        fontSize={0.17}
      />
    </group>
  );
};
