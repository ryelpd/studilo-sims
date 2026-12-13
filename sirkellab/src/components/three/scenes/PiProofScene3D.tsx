import React, { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useSirkel } from '../../../store/SirkelContext';
import {
  computeRollMetrics,
  computeSectorRearrangement,
  formatNumID,
  formatPiMeasure,
} from '../../../math/circleEngine';
import {
  BrassMaterial,
  CastIronMaterial,
  ChromeMaterial,
  OakWoodMaterial,
  OpticalMetalMaterial,
  PaintMaterial,
  Rod,
  RubberMaterial,
  SteelMaterial,
} from '../labMaterials';
import { getDraftingBoardTexture, getMetricRulerTexture } from '../pbr/textures';
import { TABLE_TOP_Y } from '../Scene3DViewport';
import { LabLabel } from '../LabLabel';

/**
 * Modul 2 (3D PBR):
 * 2A — Eksperimen Menggelindingkan Roda (Keliling & Penemuan Nilai pi)
 * 2B — Pembuktian Luas Lingkaran via Susun Ulang n-Juring
 */
export const PiProofScene3D: React.FC = () => {
  const {
    proofSub,
    rollDiameterCm,
    rollProgress,
    piMode,
    sectorRadiusCm,
    sectorCount,
    arrangeProgress,
    showGrid,
  } = useSirkel();

  // Matched 1:1 aspect ratio ruler texture for 2A rail (plane 10.6 x 0.56 => aspect 18.9286; 3600 / 190 = 18.947)
  const rulerTex = useMemo(() => getMetricRulerTexture(100, 3600, 190, 0.03), []);
  const boardTex = useMemo(() => getDraftingBoardTexture(showGrid), [showGrid]);

  const roll = useMemo(
    () => computeRollMetrics(rollDiameterCm, rollProgress, piMode),
    [rollDiameterCm, rollProgress, piMode],
  );

  // Precision-lathed brass wheel rim & grooved rubber tire tread for 2A
  const RULER_PLANE_W = 10.6;
  const RULER_PAD_FRAC = 0.03;
  const CM_SCALE_2A = (RULER_PLANE_W * (1 - RULER_PAD_FRAC * 2)) / 100; // 0.09964 world units per cm
  const wheelRadius2A = roll.radiusCm * CM_SCALE_2A;

  const { wheelRimGeo, wheelTireGeo } = useMemo(() => {
    const r = wheelRadius2A;
    const rInner = r * 0.78;
    const rRim = r * 0.9;
    const hw = 0.088;
    const rimPts = [
      new THREE.Vector2(rInner, -hw * 0.85),
      new THREE.Vector2(rRim, -hw),
      new THREE.Vector2(r * 0.96, -hw),
      new THREE.Vector2(r * 0.96, -hw * 0.72),
      new THREE.Vector2(rRim * 0.985, -hw * 0.65),
      new THREE.Vector2(rRim * 0.985, hw * 0.65),
      new THREE.Vector2(r * 0.96, hw * 0.72),
      new THREE.Vector2(r * 0.96, hw),
      new THREE.Vector2(rRim, hw),
      new THREE.Vector2(rInner, hw * 0.85),
      new THREE.Vector2(rInner, -hw * 0.85),
    ];

    const rBase = r * 0.935;
    const rGroove = r * 0.965;
    const tw = 0.095;
    const tirePts = [
      new THREE.Vector2(rBase, -tw * 0.75),
      new THREE.Vector2(r * 0.988, -tw * 0.95),
      new THREE.Vector2(r, -tw * 0.72),
      new THREE.Vector2(r, -tw * 0.36),
      new THREE.Vector2(rGroove, -tw * 0.24),
      new THREE.Vector2(rGroove, tw * 0.24),
      new THREE.Vector2(r, tw * 0.36),
      new THREE.Vector2(r, tw * 0.72),
      new THREE.Vector2(r * 0.988, tw * 0.95),
      new THREE.Vector2(rBase, tw * 0.75),
      new THREE.Vector2(rBase, -tw * 0.75),
    ];

    return {
      wheelRimGeo: new THREE.LatheGeometry(rimPts, 52),
      wheelTireGeo: new THREE.LatheGeometry(tirePts, 52),
    };
  }, [wheelRadius2A]);

  useEffect(() => {
    return () => {
      wheelRimGeo.dispose();
      wheelTireGeo.dispose();
    };
  }, [wheelRimGeo, wheelTireGeo]);

  const sectorData = useMemo(
    () => computeSectorRearrangement(sectorRadiusCm, sectorCount, arrangeProgress, piMode),
    [sectorRadiusCm, sectorCount, arrangeProgress, piMode],
  );

  // Solid watertight 3D sector wedge tile (explicit polygon contour guarantees crisp top/bottom caps for all n=4..64)
  const { wedgeGeo, wedgeRimGeo } = useMemo(() => {
    const rWorld = sectorData.radiusCm * 0.145;
    // Slight angular inset (97.5%) creates crisp physical hairline seams between adjacent tiles
    const h = sectorData.halfAngleRad * (sectorData.sectorCount <= 32 ? 0.975 : 0.985);
    const arcSegs = Math.max(6, Math.round(96 / sectorData.sectorCount));

    const s = new THREE.Shape();
    s.moveTo(0, 0);
    for (let i = 0; i <= arcSegs; i++) {
      const a = -h + (2 * h * i) / arcSegs;
      s.lineTo(Math.cos(a) * rWorld, Math.sin(a) * rWorld);
    }
    s.closePath();

    const body = new THREE.ExtrudeGeometry(s, {
      depth: 0.14,
      bevelEnabled: false,
    });

    // Raised outer circumference accent strip on each wedge (visualizes 1/2 K = pi*r along the curved edge!)
    const rim = new THREE.Shape();
    const rInnerRim = rWorld * 0.92;
    for (let i = 0; i <= arcSegs; i++) {
      const a = -h + (2 * h * i) / arcSegs;
      if (i === 0) rim.moveTo(Math.cos(a) * rWorld, Math.sin(a) * rWorld);
      else rim.lineTo(Math.cos(a) * rWorld, Math.sin(a) * rWorld);
    }
    for (let i = arcSegs; i >= 0; i--) {
      const a = -h + (2 * h * i) / arcSegs;
      rim.lineTo(Math.cos(a) * rInnerRim, Math.sin(a) * rInnerRim);
    }
    rim.closePath();

    const rimGeo = new THREE.ExtrudeGeometry(rim, {
      depth: 0.025,
      bevelEnabled: false,
    });

    return { wedgeGeo: body, wedgeRimGeo: rimGeo };
  }, [sectorData.radiusCm, sectorData.halfAngleRad, sectorData.sectorCount]);

  useEffect(() => {
    return () => {
      wedgeGeo.dispose();
      wedgeRimGeo.dispose();
    };
  }, [wedgeGeo, wedgeRimGeo]);

  if (proofSub === 'keliling') {
    const MAX_RULER_CM = 100;
    const RULER_PLANE_H = 0.56;
    // Zero cm tick aligned to exact pixel pad (padFrac = 0.03) on centered ruler plane
    const x0 = -RULER_PLANE_W * 0.5 + RULER_PLANE_W * RULER_PAD_FRAC; // -4.982
    const wheelRadiusW = wheelRadius2A;
    const travelW = roll.unrolledLengthTrueCm * CM_SCALE_2A;
    const wheelX = x0 + travelW;
    const RAIL_TOP = TABLE_TOP_Y + 0.24;
    const wheelCenterY = RAIL_TOP + wheelRadiusW + 0.012;
    const remainingArc = Math.max(0.001, (1 - rollProgress) * Math.PI * 2);
    const milestoneMultiples = [1, 2, 3, Math.PI];

    return (
      <group position={[-0.35, 0, 0]}>
        {/* Precision Cast-Iron & Brushed-Aluminum Metric Ruler Track Bench */}
        <group position={[0, TABLE_TOP_Y, 0]}>
          <RoundedBox args={[11.4, 0.16, 1.65]} radius={0.03} position={[0, 0.08, 0]} castShadow receiveShadow>
            <CastIronMaterial />
          </RoundedBox>
          <RoundedBox args={[11.0, 0.08, 1.38]} radius={0.015} position={[0, 0.2, 0]} castShadow receiveShadow>
            <OpticalMetalMaterial repeat={[4, 1]} color="#cbd5e1" roughness={0.34} />
          </RoundedBox>
          {/* Recessed dark gunmetal wheel & tape track groove */}
          <mesh position={[0, 0.242, -0.14]} receiveShadow>
            <boxGeometry args={[RULER_PLANE_W, 0.012, 0.32]} />
            <CastIronMaterial color="#3b4654" />
          </mesh>
          {/* Centered 1:1 Stainless Steel Metric Ruler Plate (ZERO overhang, ZERO text stretch!) */}
          <mesh position={[0, 0.245, 0.34]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[RULER_PLANE_W, RULER_PLANE_H]} />
            <meshStandardMaterial map={rulerTex} roughness={0.36} metalness={0.18} />
          </mesh>
        </group>

        {/* Brass Zero-Point Reference Bar & Rear Anchor Flag at exact 0 cm tick */}
        <group position={[x0, RAIL_TOP, 0]}>
          <mesh position={[0, 0.01, -0.02]} receiveShadow>
            <boxGeometry args={[0.026, 0.016, 0.38]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[0, 0.16, -0.44]} castShadow>
            <cylinderGeometry args={[0.024, 0.032, 0.32, 14]} />
            <BrassMaterial />
          </mesh>
          <mesh position={[0, 0.33, -0.44]} castShadow>
            <sphereGeometry args={[0.042, 12, 12]} />
            <PaintMaterial color="#dc2626" />
          </mesh>
          <LabLabel position={[0, 0.5, -0.44]} text="0 cm" color="#0f172a" fontSize={0.15} />
        </group>

        {/* Unrolled Bright Orange Measuring Ribbon sitting flush along the track groove */}
        {travelW > 0.03 && (
          <mesh position={[x0 + travelW * 0.5, RAIL_TOP + 0.022, -0.14]} castShadow receiveShadow>
            <boxGeometry args={[travelW, 0.024, 0.13]} />
            <PaintMaterial color="#f97316" roughness={0.26} metalness={0.1} />
          </mesh>
        )}

        {/* Staggered Rear Milestone Brass/Chrome Flags at 1d, 2d, 3d, and pi*d */}
        {milestoneMultiples.map((m, idx) => {
          const isPi = idx === 3;
          const distCm = m * roll.diameterCm;
          if (distCm > MAX_RULER_CM + 1) return null;
          const fx = x0 + distCm * CM_SCALE_2A;
          const active = roll.unrolledLengthTrueCm >= distCm - 0.15;
          const poleH = isPi ? 0.72 : 0.42;
          return (
            <group key={idx} position={[fx, RAIL_TOP, -0.48]}>
              <mesh position={[0, 0.018, 0]} castShadow>
                <cylinderGeometry args={[0.042, 0.048, 0.036, 14]} />
                <BrassMaterial />
              </mesh>
              <mesh position={[0, poleH * 0.5, 0]} castShadow>
                <cylinderGeometry args={[0.017, 0.017, poleH, 10]} />
                {isPi ? <BrassMaterial /> : <ChromeMaterial />}
              </mesh>
              <mesh position={[0, poleH + 0.02, 0]} castShadow>
                <sphereGeometry args={[isPi ? 0.052 : 0.038, 14, 12]} />
                <PaintMaterial color={isPi ? '#ea580c' : active ? '#0284c7' : '#94a3b8'} />
              </mesh>
              <LabLabel
                position={[0, isPi ? poleH + 0.22 : poleH + 0.17, 0]}
                text={isPi ? `pi x d = ${formatPiMeasure(roll.diameterCm, piMode, 'cm', 2)}` : `${m}d`}
                color={isPi ? '#c2410c' : '#0369a1'}
                fontSize={isPi ? 0.175 : 0.14}
              />
            </group>
          );
        })}

        {/* Precision-Machined Rolling Measuring Wheel */}
        <group position={[wheelX, wheelCenterY, -0.14]}>
          <group rotation={[0, 0, -roll.wheelAngleRad]}>
            {/* LatheGeometry Wide Grooved Rubber Tire */}
            <mesh geometry={wheelTireGeo} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <RubberMaterial color="#2b323c" />
            </mesh>
            {/* LatheGeometry Flanged Machined Brass Rim */}
            <mesh geometry={wheelRimGeo} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <BrassMaterial />
            </mesh>
            {/* 8 Tapered Chrome Radial Spokes */}
            {Array.from({ length: 8 }).map((_, sIdx) => {
              const ang = (sIdx * Math.PI) / 4;
              return (
                <Rod
                  key={sIdx}
                  a={[Math.cos(ang) * 0.08, Math.sin(ang) * 0.08, 0]}
                  b={[Math.cos(ang) * wheelRadiusW * 0.8, Math.sin(ang) * wheelRadiusW * 0.8, 0]}
                  radius={0.017}
                >
                  <ChromeMaterial />
                </Rod>
              );
            })}
            {/* Stepped Cast-Iron & Brass Hub Flange + 6 Hex Bolts + Chrome Dome Axle Cap */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.13, 0.15, 24]} />
              <CastIronMaterial />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.075, 0.075, 0.22, 20]} />
              <BrassMaterial />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.036, 0.036, 0.26, 16]} />
              <ChromeMaterial />
            </mesh>
            {Array.from({ length: 6 }).map((_, bIdx) => {
              const ba = (bIdx * Math.PI) / 3;
              return (
                <mesh
                  key={bIdx}
                  position={[Math.cos(ba) * 0.098, Math.sin(ba) * 0.098, 0.078]}
                  rotation={[Math.PI / 2, 0, 0]}
                >
                  <cylinderGeometry args={[0.013, 0.013, 0.018, 6]} />
                  <ChromeMaterial />
                </mesh>
              );
            })}
            {/* Flush Recessed Diameter Reference Bar with Brass End Collars */}
            <Rod a={[-wheelRadiusW * 0.78, 0, 0]} b={[wheelRadiusW * 0.78, 0, 0]} radius={0.02}>
              <PaintMaterial color="#0284c7" />
            </Rod>
            {[-1, 1].map((side) => (
              <mesh
                key={side}
                position={[side * wheelRadiusW * 0.74, 0, 0]}
                rotation={[0, 0, Math.PI / 2]}
                castShadow
              >
                <cylinderGeometry args={[0.03, 0.03, 0.04, 14]} />
                <BrassMaterial />
              </mesh>
            ))}
            {/* Red Start-Contact Stud at Bottom Tire Rim */}
            <mesh position={[0, -wheelRadiusW + 0.008, 0.088]} castShadow>
              <sphereGeometry args={[0.045, 14, 14]} />
              <PaintMaterial color="#dc2626" />
            </mesh>
          </group>

          {/* Subtle Brass Plumb Pointer toward the Front Metric Ruler Edge */}
          <Rod a={[0, 0, 0.14]} b={[0, -wheelRadiusW + 0.03, 0.24]} radius={0.011} castShadow={false}>
            <BrassMaterial />
          </Rod>

          {/* Remaining Unrolled Bright Orange Ribbon Hugging Tire Groove */}
          {rollProgress < 0.995 && (
            <mesh rotation={[0, 0, -Math.PI * 0.5]} castShadow>
              <torusGeometry args={[wheelRadiusW + 0.01, 0.022, 12, 56, remainingArc]} />
              <PaintMaterial color="#f97316" roughness={0.26} />
            </mesh>
          )}

          {/* Wheel Readout clamped slightly inward on left so it never clips viewport edge */}
          <LabLabel
            position={[Math.max(0.55 - travelW, 0), wheelRadiusW + 0.34, 0]}
            text={`d = ${roll.diameterCm} cm | Rasio K/d = ${formatNumID(roll.ratioKd, 4)}`}
            color="#0f172a"
            fontSize={0.175}
          />
        </group>
      </group>
    );
  }

  // ==================== 2B. PEMBUKTIAN LUAS (SUSUN ULANG n-JURING) ====================
  const BOARD_TOP = TABLE_TOP_Y + 0.24;
  const scaleW = 0.145;
  const rCircleW = sectorData.radiusCm * scaleW;
  const rectLenW = sectorData.arrangedLengthCm * scaleW;
  const rectWidthW = sectorData.arrangedWidthCm * scaleW;

  return (
    <group position={[-0.35, 0, 0]}>
      {/* Large Precision Oak & Slate-Trimmed Drafting Board */}
      <group position={[0, TABLE_TOP_Y, 0]}>
        <RoundedBox args={[9.4, 0.18, 5.2]} radius={0.04} position={[0, 0.09, 0]} castShadow receiveShadow>
          <OakWoodMaterial repeat={[2.4, 1.5]} />
        </RoundedBox>
        {[-4.45, 4.45].map((bx) =>
          [-2.38, 2.38].map((bz) => (
            <mesh key={`${bx}-${bz}`} position={[bx, 0.186, bz]} castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.02, 14]} />
              <BrassMaterial />
            </mesh>
          )),
        )}
        <RoundedBox args={[8.85, 0.06, 4.65]} radius={0.02} position={[0, 0.21, 0]} receiveShadow>
          <meshStandardMaterial map={boardTex} roughness={0.65} metalness={0.04} />
        </RoundedBox>
      </group>

      {/* Subtle Brass Center Pivot Pin when in Circle Formation */}
      {arrangeProgress < 0.25 && (
        <mesh position={[0, BOARD_TOP + 0.16, 0]} castShadow>
          <cylinderGeometry args={[0.065, 0.075, 0.08, 20]} />
          <BrassMaterial />
        </mesh>
      )}

      {/* Animated n Solid 3D Sector Manipulative Tiles (Sky-Blue top half, Warm-Orange bottom half) */}
      {sectorData.pieces.map((p) => {
        const midLift = Math.sin(arrangeProgress * Math.PI) * (p.group === 'top' ? 0.26 : 0.07);
        const isTop = p.group === 'top';
        return (
          <group
            key={p.index}
            position={[p.apexX * scaleW, BOARD_TOP + 0.012 + midLift, -p.apexY * scaleW]}
            rotation={[-Math.PI / 2, 0, p.rotationRad]}
          >
            <mesh geometry={wedgeGeo} castShadow receiveShadow>
              <PaintMaterial
                color={isTop ? '#38bdf8' : '#fb923c'}
                roughness={0.3}
                metalness={0.08}
              />
            </mesh>
            {/* Darker Contrasting Outer Arc Rim Strip showing 1/2 K = pi*r */}
            <mesh geometry={wedgeRimGeo} position={[0, 0, 0.14]} castShadow>
              <PaintMaterial
                color={isTop ? '#0369a1' : '#c2410c'}
                roughness={0.26}
                metalness={0.18}
              />
            </mesh>
          </group>
        );
      })}

      {/* Circle Mode Label (before arrangement) */}
      {arrangeProgress <= 0.45 && (
        <LabLabel
          position={[0, BOARD_TOP + 0.3, -rCircleW - 0.42]}
          text={`Lingkaran Dibagi n = ${sectorData.sectorCount} Juring | r = ${formatNumID(sectorData.radiusCm, 1)} cm`}
          color="#0f172a"
          fontSize={0.18}
        />
      )}

      {/* Live Brass Dimension Calipers & Proof Annotations when arranged */}
      {arrangeProgress > 0.45 && (
        <group position={[0, BOARD_TOP + 0.18, 0]}>
          {/* Top Length Caliper: p = pi * r */}
          <Rod a={[-rectLenW * 0.5, 0, -rectWidthW * 0.5 - 0.34]} b={[rectLenW * 0.5, 0, -rectWidthW * 0.5 - 0.34]} radius={0.018}>
            <BrassMaterial />
          </Rod>
          <LabLabel
            position={[0, 0.26, -rectWidthW * 0.5 - 0.54]}
            text={`Panjang p = 1/2 K = ${formatPiMeasure(sectorData.radiusCm, piMode, 'cm', 2)}`}
            color="#0369a1"
            fontSize={0.18}
          />

          {/* Right Width Caliper: l = r */}
          <Rod a={[rectLenW * 0.5 + 0.38, 0, -rectWidthW * 0.5]} b={[rectLenW * 0.5 + 0.38, 0, rectWidthW * 0.5]} radius={0.018}>
            <SteelMaterial color="#0f766e" />
          </Rod>
          <LabLabel
            position={[rectLenW * 0.5 + 1.05, 0.24, 0]}
            text={`Lebar l = r = ${formatNumID(sectorData.radiusCm, 1)} cm`}
            color="#0f766e"
            fontSize={0.17}
          />

          <LabLabel
            position={[0, 0.28, rectWidthW * 0.5 + 0.56]}
            text={`L = p x l = (pi x r) x r = ${formatPiMeasure(sectorData.radiusCm * sectorData.radiusCm, piMode, 'cm^2', 2)}`}
            color="#c2410c"
            fontSize={0.19}
          />
        </group>
      )}
    </group>
  );
};
