import React, { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useSirkel } from '../../../store/SirkelContext';
import {
  clamp,
  computeProportionMetrics,
  formatNumID,
  formatPiMeasure,
  normalizeDeg,
  snapAngleIfClose,
} from '../../../math/circleEngine';
import {
  AcrylicMaterial,
  BrassMaterial,
  CastIronMaterial,
  ChromeMaterial,
  PaintMaterial,
  Rod,
  RubberMaterial,
} from '../labMaterials';
import { getFullProtractorTexture } from '../pbr/textures';
import { TABLE_TOP_Y } from '../Scene3DViewport';
import { LabLabel } from '../LabLabel';

const CM_TO_WORLD = 0.125; // max 15 cm -> 1.875, staying cleanly inside outer 360° degree bezel (2.02..2.68)

/**
 * Modul 3 (3D PBR): Meja Busur Derajat 360° untuk Eksplorasi Proporsi Sudut Pusat, Busur & Juring.
 * Mendukung seret langsung pin sudut theta_1 & theta_2 serta Mode Bandingkan 2 Juring.
 */
export const ProportionScene3D: React.FC = () => {
  const {
    propRadiusCm,
    theta1Deg,
    setTheta1Deg,
    theta2Deg,
    setTheta2Deg,
    compareTwoSectors,
    piMode,
    setIsDraggingInteractive,
  } = useSirkel();

  const draggingPinRef = useRef<'t1' | 't2' | null>(null);
  const dialTex = useMemo(() => getFullProtractorTexture(), []);

  const metrics = useMemo(
    () =>
      computeProportionMetrics({
        radiusCm: propRadiusCm,
        theta1Deg,
        theta2Deg,
        compareTwoSectors,
        piMode,
      }),
    [propRadiusCm, theta1Deg, theta2Deg, compareTwoSectors, piMode],
  );

  const rWorld = metrics.radiusCm * CM_TO_WORLD;
  const TABLE_SURFACE_Y = TABLE_TOP_Y + 0.24;

  // Sector 1 spans [0, theta1]; Sector 2 spans [180, 180 + theta2] when possible or cleanly offset in compare mode
  const start1Rad = 0;
  const sweep1Rad = (metrics.theta1Deg * Math.PI) / 180;
  const start2Deg = metrics.theta1Deg > 180 ? 0 : 180;
  const start2Rad = (start2Deg * Math.PI) / 180;
  const sweep2Rad = (metrics.theta2Deg * Math.PI) / 180;

  const { sec1Geo, sec2Geo } = useMemo(() => {
    const segs = 56;
    const s1 = new THREE.Shape();
    s1.moveTo(0, 0);
    for (let i = 0; i <= segs; i++) {
      const a = start1Rad + (sweep1Rad * i) / segs;
      s1.lineTo(Math.cos(a) * rWorld, Math.sin(a) * rWorld);
    }
    s1.closePath();
    const g1 = new THREE.ExtrudeGeometry(s1, { depth: 0.06, bevelEnabled: false });

    const s2 = new THREE.Shape();
    s2.moveTo(0, 0);
    for (let i = 0; i <= segs; i++) {
      const a = start2Rad + (sweep2Rad * i) / segs;
      s2.lineTo(Math.cos(a) * rWorld * 0.94, Math.sin(a) * rWorld * 0.94);
    }
    s2.closePath();
    const g2 = new THREE.ExtrudeGeometry(s2, { depth: 0.078, bevelEnabled: false });

    return { sec1Geo: g1, sec2Geo: g2 };
  }, [rWorld, start1Rad, sweep1Rad, start2Rad, sweep2Rad]);

  useEffect(() => {
    return () => {
      sec1Geo.dispose();
      sec2Geo.dispose();
    };
  }, [sec1Geo, sec2Geo]);

  useEffect(() => {
    const onUp = () => {
      if (draggingPinRef.current) {
        draggingPinRef.current = null;
        setIsDraggingInteractive(false);
      }
    };
    window.addEventListener('pointerup', onUp);
    return () => window.removeEventListener('pointerup', onUp);
  }, [setIsDraggingInteractive]);

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    const which = draggingPinRef.current;
    if (!which) return;
    e.stopPropagation();
    const ang = normalizeDeg((Math.atan2(-e.point.z, e.point.x) * 180) / Math.PI);
    const snapped = clamp(snapAngleIfClose(ang, 3), 5, 355);
    if (which === 't1') {
      setTheta1Deg(snapped);
    } else {
      const rel = normalizeDeg(snapped - start2Deg);
      setTheta2Deg(clamp(rel < 5 ? 5 : rel > 355 ? 355 : rel, 5, 355));
    }
  };

  const DIAL_R = 2.66;
  const end1X = Math.cos(sweep1Rad) * rWorld;
  const end1Z = -Math.sin(sweep1Rad) * rWorld;
  const vernier1X = Math.cos(sweep1Rad) * (DIAL_R * 0.94);
  const vernier1Z = -Math.sin(sweep1Rad) * (DIAL_R * 0.94);
  const mid1Rad = sweep1Rad * 0.5;

  const end2Rad = start2Rad + sweep2Rad;
  const end2X = Math.cos(end2Rad) * rWorld * 0.93;
  const end2Z = -Math.sin(end2Rad) * rWorld * 0.93;
  const vernier2X = Math.cos(end2Rad) * (DIAL_R * 0.94);
  const vernier2Z = -Math.sin(end2Rad) * (DIAL_R * 0.94);
  const mid2Rad = start2Rad + sweep2Rad * 0.5;

  return (
    <group position={[-0.28, 0, 0]}>
      {/* Dark Slate Precision Instrument Base with Brass Corner Feet (high contrast against oak table) */}
      <group position={[0, TABLE_TOP_Y, 0]}>
        {[-2.58, 2.58].map((fx) =>
          [-2.58, 2.58].map((fz) => (
            <group key={`${fx}-${fz}`} position={[fx, 0, fz]}>
              <mesh position={[0, 0.025, 0]} castShadow>
                <cylinderGeometry args={[0.14, 0.16, 0.05, 18]} />
                <RubberMaterial />
              </mesh>
              <mesh position={[0, 0.175, 0]} castShadow>
                <cylinderGeometry args={[0.065, 0.065, 0.024, 6]} />
                <BrassMaterial />
              </mesh>
            </group>
          )),
        )}
        <RoundedBox args={[5.75, 0.14, 5.75]} radius={0.05} position={[0, 0.1, 0]} castShadow receiveShadow>
          <CastIronMaterial color="#2b3644" />
        </RoundedBox>
        <mesh position={[0, 0.195, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[DIAL_R + 0.12, DIAL_R + 0.18, 0.09, 72]} />
          <CastIronMaterial color="#364454" />
        </mesh>
        {/* 360° Protractor Enamel Face */}
        <mesh position={[0, 0.242, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[DIAL_R, 72]} />
          <meshStandardMaterial map={dialTex} roughness={0.42} metalness={0.08} />
        </mesh>
        {/* Stepped Machined Brass Outer Rim Bezel */}
        <mesh position={[0, 0.246, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[DIAL_R + 0.04, 0.052, 16, 80]} />
          <BrassMaterial />
        </mesh>
      </group>

      {/* Drag Capture Plane */}
      <mesh
        position={[0, TABLE_SURFACE_Y + 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={handleMove}
        onPointerUp={() => {
          draggingPinRef.current = null;
          setIsDraggingInteractive(false);
        }}
      >
        <planeGeometry args={[12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Scaled Circle Brass Boundary Ring (cleanly inside 360° degree scale!) */}
      <mesh position={[0, TABLE_SURFACE_Y + 0.028, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[rWorld, 0.022, 12, 64]} />
        <BrassMaterial />
      </mesh>

      {/* Sector 1 (Sky-Blue Acrylic Wedge + Glowing Arc Rim Tube + Central Angle Sweep Arc) */}
      <mesh position={[0, TABLE_SURFACE_Y + 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={sec1Geo}>
        <AcrylicMaterial color="#0ea5e9" opacity={0.48} />
      </mesh>
      <mesh position={[0, TABLE_SURFACE_Y + 0.072, 0]} rotation={[-Math.PI / 2, 0, start1Rad]} castShadow>
        <torusGeometry args={[rWorld, 0.036, 12, 52, sweep1Rad]} />
        <PaintMaterial color="#0284c7" emissive="#0ea5e9" emissiveIntensity={0.32} roughness={0.2} />
      </mesh>
      {/* Inner Central-Angle Indicator Arc around center spindle */}
      <mesh position={[0, TABLE_SURFACE_Y + 0.076, 0]} rotation={[-Math.PI / 2, 0, start1Rad]}>
        <torusGeometry args={[Math.min(0.45, rWorld * 0.32), 0.015, 8, 36, sweep1Rad]} />
        <PaintMaterial color="#0369a1" />
      </mesh>

      {/* Reference Arm (0°) & Rotatable Pointer Arm 1 + Outer Vernier Hairline Needle */}
      <Rod a={[0, TABLE_SURFACE_Y + 0.078, 0]} b={[DIAL_R * 0.94, TABLE_SURFACE_Y + 0.078, 0]} radius={0.014}>
        <BrassMaterial />
      </Rod>
      <Rod a={[0, TABLE_SURFACE_Y + 0.082, 0]} b={[end1X, TABLE_SURFACE_Y + 0.082, end1Z]} radius={0.024}>
        <PaintMaterial color="#0284c7" />
      </Rod>
      <Rod a={[end1X, TABLE_SURFACE_Y + 0.082, end1Z]} b={[vernier1X, TABLE_SURFACE_Y + 0.082, vernier1Z]} radius={0.01} castShadow={false}>
        <ChromeMaterial />
      </Rod>

      {/* Draggable Knurled Brass/Blue Angle Knob 1 */}
      <group
        position={[end1X, TABLE_SURFACE_Y + 0.1, end1Z]}
        onPointerDown={(e) => {
          e.stopPropagation();
          draggingPinRef.current = 't1';
          setIsDraggingInteractive(true);
        }}
      >
        <mesh castShadow>
          <cylinderGeometry args={[0.078, 0.088, 0.14, 18]} />
          <BrassMaterial />
        </mesh>
        <mesh position={[0, 0.105, 0]} castShadow>
          <sphereGeometry args={[0.072, 16, 14]} />
          <PaintMaterial color="#0284c7" />
        </mesh>
      </group>

      {/* Sector 2 (Compare Mode — Amber-Orange Acrylic Wedge + Arc Tube + Vernier Needle) */}
      {compareTwoSectors && (
        <>
          <mesh position={[0, TABLE_SURFACE_Y + 0.024, 0]} rotation={[-Math.PI / 2, 0, 0]} geometry={sec2Geo}>
            <AcrylicMaterial color="#f97316" opacity={0.58} />
          </mesh>
          <mesh position={[0, TABLE_SURFACE_Y + 0.1, 0]} rotation={[-Math.PI / 2, 0, start2Rad]} castShadow>
            <torusGeometry args={[rWorld * 0.93, 0.032, 12, 48, sweep2Rad]} />
            <PaintMaterial color="#ea580c" emissive="#f97316" emissiveIntensity={0.28} roughness={0.22} />
          </mesh>
          <Rod
            a={[0, TABLE_SURFACE_Y + 0.1, 0]}
            b={[Math.cos(start2Rad) * rWorld * 0.93, TABLE_SURFACE_Y + 0.1, -Math.sin(start2Rad) * rWorld * 0.93]}
            radius={0.018}
          >
            <BrassMaterial />
          </Rod>
          <Rod a={[0, TABLE_SURFACE_Y + 0.1, 0]} b={[end2X, TABLE_SURFACE_Y + 0.1, end2Z]} radius={0.022}>
            <PaintMaterial color="#ea580c" />
          </Rod>
          <Rod a={[end2X, TABLE_SURFACE_Y + 0.1, end2Z]} b={[vernier2X, TABLE_SURFACE_Y + 0.1, vernier2Z]} radius={0.01} castShadow={false}>
            <ChromeMaterial />
          </Rod>
          <group
            position={[end2X, TABLE_SURFACE_Y + 0.11, end2Z]}
            onPointerDown={(e) => {
              e.stopPropagation();
              draggingPinRef.current = 't2';
              setIsDraggingInteractive(true);
            }}
          >
            <mesh castShadow>
              <cylinderGeometry args={[0.072, 0.082, 0.13, 16]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, 0.095, 0]} castShadow>
              <sphereGeometry args={[0.066, 14, 14]} />
              <PaintMaterial color="#ea580c" />
            </mesh>
          </group>
          <LabLabel
            position={[
              Math.cos(mid2Rad) * rWorld * 0.56,
              TABLE_SURFACE_Y + 0.34,
              -Math.sin(mid2Rad) * rWorld * 0.56,
            ]}
            text={`theta2 = ${metrics.theta2Deg} deg (${formatNumID(metrics.ratio2Pct, 1)}%)`}
            color="#c2410c"
            fontSize={0.15}
          />
        </>
      )}

      {/* Stepped Center Compass Spindle & Knurled Locking Nut */}
      <group position={[0, TABLE_SURFACE_Y + 0.08, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.12, 0.14, 0.08, 24]} />
          <CastIronMaterial />
        </mesh>
        <mesh position={[0, 0.07, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.082, 0.1, 20]} />
          <BrassMaterial />
        </mesh>
        <mesh position={[0, 0.14, 0]} castShadow>
          <sphereGeometry args={[0.05, 16, 14]} />
          <ChromeMaterial />
        </mesh>
      </group>

      {/* Clean Non-Overlapping Primary Sector & Arc Readout Labels */}
      <LabLabel
        position={[
          Math.cos(mid1Rad) * rWorld * 0.52,
          TABLE_SURFACE_Y + 0.34,
          -Math.sin(mid1Rad) * rWorld * 0.52,
        ]}
        text={`theta1 = ${metrics.theta1Deg} deg (${formatNumID(metrics.ratio1Pct, 1)}%)`}
        color="#0369a1"
        fontSize={0.165}
      />
      <LabLabel
        position={[
          Math.cos(mid1Rad) * (DIAL_R + 0.52),
          TABLE_SURFACE_Y + 0.32,
          -Math.sin(mid1Rad) * (DIAL_R + 0.52),
        ]}
        text={`Busur = ${formatPiMeasure((metrics.theta1Deg / 360) * 2 * metrics.radiusCm, piMode, 'cm', 2)}`}
        color="#0369a1"
        fontSize={0.16}
      />
    </group>
  );
};
