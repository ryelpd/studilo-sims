import React, { useEffect, useMemo, useRef } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useSirkel } from '../../../store/SirkelContext';
import { clamp, computeAnatomyMetrics, formatNumID, formatPiMeasure, normalizeDeg } from '../../../math/circleEngine';
import {
  AcrylicMaterial,
  BrassMaterial,
  CastIronMaterial,
  ChromeMaterial,
  OakWoodMaterial,
  PaintMaterial,
  Rod,
} from '../labMaterials';
import { getDraftingBoardTexture } from '../pbr/textures';
import { TABLE_TOP_Y } from '../Scene3DViewport';
import { LabLabel } from '../LabLabel';

type DragTarget = 'O' | 'A' | 'B' | 'R' | null;

const CM_TO_WORLD = 0.145; // 10 cm -> 1.45 m radius on drafting board

/**
 * Modul 1 (3D PBR): Papan Anatomi & 8 Unsur Lingkaran Interaktif.
 * Pin kuningan O, A, B, dan R dapat langsung diseret di atas papan gambar.
 */
export const AnatomyScene3D: React.FC = () => {
  const {
    anatomyRadiusCm,
    setAnatomyRadiusCm,
    centerOffset,
    setCenterOffset,
    angleADeg,
    setAngleADeg,
    angleBDeg,
    setAngleBDeg,
    radiusArmDeg,
    setRadiusArmDeg,
    visibleElements,
    compareOverlay,
    piMode,
    showGrid,
    setIsDraggingInteractive,
  } = useSirkel();

  const draggingRef = useRef<DragTarget>(null);
  const boardTex = useMemo(() => getDraftingBoardTexture(showGrid), [showGrid]);

  const metrics = useMemo(
    () =>
      computeAnatomyMetrics({
        centerX: centerOffset.x,
        centerY: centerOffset.y,
        radiusCm: anatomyRadiusCm,
        angleADeg,
        angleBDeg,
        radiusArmDeg,
        piMode,
      }),
    [centerOffset.x, centerOffset.y, anatomyRadiusCm, angleADeg, angleBDeg, radiusArmDeg, piMode],
  );

  // Convert 2D board cm coords -> 3D world coords on top of drafting board (boardY = TABLE_TOP_Y + 0.22)
  const BOARD_TOP = TABLE_TOP_Y + 0.24;
  const toW = (p: { x: number; y: number }, yOff = 0): [number, number, number] => [
    p.x * CM_TO_WORLD,
    BOARD_TOP + yOff,
    -p.y * CM_TO_WORLD,
  ];

  const rWorld = metrics.radiusCm * CM_TO_WORLD;
  const cxW = metrics.center.x * CM_TO_WORLD;
  const czW = -metrics.center.y * CM_TO_WORLD;

  // Extruded translucent Juring (Sector) & Tembereng (Segment) geometries (explicit lineTo avoids missing caps)
  const { sectorGeo, segmentGeo } = useMemo(() => {
    const startRad = (metrics.minorStartDeg * Math.PI) / 180;
    const sweepRad = Math.max(0.02, (metrics.minorSweepDeg * Math.PI) / 180);
    const segs = 44;

    const secShape = new THREE.Shape();
    secShape.moveTo(0, 0);
    for (let i = 0; i <= segs; i++) {
      const a = startRad + (sweepRad * i) / segs;
      secShape.lineTo(Math.cos(a) * rWorld, Math.sin(a) * rWorld);
    }
    secShape.closePath();
    const sGeo = new THREE.ExtrudeGeometry(secShape, {
      depth: 0.045,
      bevelEnabled: false,
    });

    const segShape = new THREE.Shape();
    for (let i = 0; i <= segs; i++) {
      const a = startRad + (sweepRad * i) / segs;
      if (i === 0) segShape.moveTo(Math.cos(a) * rWorld, Math.sin(a) * rWorld);
      else segShape.lineTo(Math.cos(a) * rWorld, Math.sin(a) * rWorld);
    }
    segShape.closePath();
    const sgGeo = new THREE.ExtrudeGeometry(segShape, {
      depth: 0.058,
      bevelEnabled: false,
    });

    return { sectorGeo: sGeo, segmentGeo: sgGeo };
  }, [metrics.minorStartDeg, metrics.minorSweepDeg, rWorld]);

  useEffect(() => {
    return () => {
      sectorGeo.dispose();
      segmentGeo.dispose();
    };
  }, [sectorGeo, segmentGeo]);

  // Visibility logic supporting both manual checkboxes & quick comparison overlay
  const showJuring =
    compareOverlay === 'juring_tembereng'
      ? true
      : compareOverlay === 'busur_talibusur'
        ? false
        : visibleElements.juring;
  const showTembereng =
    compareOverlay === 'juring_tembereng'
      ? true
      : compareOverlay === 'busur_talibusur'
        ? false
        : visibleElements.tembereng;
  const showBusur =
    compareOverlay === 'busur_talibusur'
      ? true
      : compareOverlay === 'juring_tembereng'
        ? false
        : visibleElements.busur;
  const showTaliBusur =
    compareOverlay === 'busur_talibusur'
      ? true
      : compareOverlay === 'juring_tembereng'
        ? false
        : visibleElements.tali_busur;
  const showDiameter = compareOverlay === 'none' && visibleElements.diameter;
  const showRadius = compareOverlay === 'none' && visibleElements.jari_jari;
  const showApothem = compareOverlay === 'none' && visibleElements.apotema;

  // Interactive board dragging handlers
  const handlePointerMove = (e: ThreeEvent<PointerEvent>) => {
    const active = draggingRef.current;
    if (!active) return;
    e.stopPropagation();
    const lx = e.point.x / CM_TO_WORLD;
    const ly = -e.point.z / CM_TO_WORLD;

    if (active === 'O') {
      setCenterOffset({
        x: Number(clamp(lx, -8, 8).toFixed(1)),
        y: Number(clamp(ly, -6, 6).toFixed(1)),
      });
    } else if (active === 'R') {
      const dx = lx - centerOffset.x;
      const dy = ly - centerOffset.y;
      const newR = clamp(Math.hypot(dx, dy), 4, 15);
      setAnatomyRadiusCm(Number(newR.toFixed(1)));
      setRadiusArmDeg(Math.round(normalizeDeg((Math.atan2(dy, dx) * 180) / Math.PI)));
    } else if (active === 'A') {
      const dx = lx - centerOffset.x;
      const dy = ly - centerOffset.y;
      setAngleADeg(Math.round(normalizeDeg((Math.atan2(dy, dx) * 180) / Math.PI)));
    } else if (active === 'B') {
      const dx = lx - centerOffset.x;
      const dy = ly - centerOffset.y;
      setAngleBDeg(Math.round(normalizeDeg((Math.atan2(dy, dx) * 180) / Math.PI)));
    }
  };

  const stopDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = null;
    setIsDraggingInteractive(false);
  };

  const startDrag = (target: DragTarget) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    draggingRef.current = target;
    setIsDraggingInteractive(true);
  };

  useEffect(() => {
    const onWinUp = () => {
      if (draggingRef.current) {
        draggingRef.current = null;
        setIsDraggingInteractive(false);
      }
    };
    window.addEventListener('pointerup', onWinUp);
    return () => window.removeEventListener('pointerup', onWinUp);
  }, [setIsDraggingInteractive]);

  // Coordinates for right-angle bracket at apothem foot
  const rightAngleSize = Math.min(0.16, rWorld * 0.14);
  const foot = metrics.chordMidpoint;
  const uApo = metrics.apothemUnitVec;
  const uCh = metrics.chordUnitVec;
  const pC1 = toW({ x: foot.x - (uApo.x * rightAngleSize) / CM_TO_WORLD, y: foot.y - (uApo.y * rightAngleSize) / CM_TO_WORLD }, 0.082);
  const pC2 = toW(
    {
      x: foot.x - ((uApo.x - uCh.x) * rightAngleSize) / CM_TO_WORLD,
      y: foot.y - ((uApo.y - uCh.y) * rightAngleSize) / CM_TO_WORLD,
    },
    0.082,
  );
  const pC3 = toW({ x: foot.x + (uCh.x * rightAngleSize) / CM_TO_WORLD, y: foot.y + (uCh.y * rightAngleSize) / CM_TO_WORLD }, 0.082);

  // Diameter endpoints perpendicular-ish to chord for clear visibility
  const diamDeg = normalizeDeg(radiusArmDeg + 90);
  const diamRad = (diamDeg * Math.PI) / 180;
  const diamP1 = {
    x: metrics.center.x + metrics.radiusCm * Math.cos(diamRad),
    y: metrics.center.y + metrics.radiusCm * Math.sin(diamRad),
  };
  const diamP2 = {
    x: metrics.center.x - metrics.radiusCm * Math.cos(diamRad),
    y: metrics.center.y - metrics.radiusCm * Math.sin(diamRad),
  };

  const minorStartRad = (metrics.minorStartDeg * Math.PI) / 180;
  const minorSweepRad = Math.max(0.02, (metrics.minorSweepDeg * Math.PI) / 180);
  const majorSweepRad = Math.max(0.02, (metrics.majorSweepDeg * Math.PI) / 180);
  const midMinorRad = minorStartRad + minorSweepRad * 0.5;
  const midMajorRad = minorStartRad + minorSweepRad + majorSweepRad * 0.5;

  return (
    <group>
      {/* Chamfered Oak & Precision Drafting Board seated cleanly on LabTable */}
      <group position={[0, TABLE_TOP_Y, 0]}>
        <RoundedBox args={[7.4, 0.18, 5.4]} radius={0.04} smoothness={3} position={[0, 0.09, 0]} castShadow receiveShadow>
          <OakWoodMaterial repeat={[2, 1.5]} />
        </RoundedBox>
        {/* Brass corner bezel plates */}
        {[-3.52, 3.52].map((bx) =>
          [-2.52, 2.52].map((bz) => (
            <mesh key={`${bx}-${bz}`} position={[bx, 0.185, bz]} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 0.02, 14]} />
              <BrassMaterial />
            </mesh>
          )),
        )}
        {/* White Precision Coordinate Board */}
        <RoundedBox args={[6.9, 0.06, 4.9]} radius={0.02} smoothness={2} position={[0, 0.21, 0]} receiveShadow>
          <meshStandardMaterial map={boardTex} roughness={0.62} metalness={0.04} />
        </RoundedBox>
      </group>

      {/* Invisible drag capture plane over the drafting board */}
      <mesh
        position={[0, BOARD_TOP + 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={handlePointerMove}
        onPointerUp={stopDrag}
      >
        <planeGeometry args={[14, 11]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Precision Machined Brass Circle Ring */}
      <mesh position={[cxW, BOARD_TOP + 0.025, czW]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[rWorld, 0.026, 14, 72]} />
        <BrassMaterial />
      </mesh>

      {/* 6. Juring (Translucent Sky-Blue Acrylic Wedge) */}
      {showJuring && (
        <mesh position={[cxW, BOARD_TOP + 0.006, czW]} rotation={[-Math.PI / 2, 0, 0]} geometry={sectorGeo}>
          <AcrylicMaterial color="#0ea5e9" opacity={0.48} />
        </mesh>
      )}

      {/* 7. Tembereng (Translucent Amber-Orange Acrylic Segment sitting slightly above Juring) */}
      {showTembereng && (
        <mesh position={[cxW, BOARD_TOP + 0.014, czW]} rotation={[-Math.PI / 2, 0, 0]} geometry={segmentGeo}>
          <AcrylicMaterial color="#f97316" opacity={0.62} />
        </mesh>
      )}

      {/* 4. Busur Minor (Emerald Tube) & Busur Mayor (Violet Subtle Tube) */}
      {showBusur && (
        <>
          <mesh position={[cxW, BOARD_TOP + 0.065, czW]} rotation={[-Math.PI / 2, 0, minorStartRad]} castShadow>
            <torusGeometry args={[rWorld, 0.036, 12, 48, minorSweepRad]} />
            <PaintMaterial color="#10b981" roughness={0.22} />
          </mesh>
          <mesh
            position={[cxW, BOARD_TOP + 0.042, czW]}
            rotation={[-Math.PI / 2, 0, minorStartRad + minorSweepRad]}
            castShadow
          >
            <torusGeometry args={[rWorld, 0.022, 10, 48, majorSweepRad]} />
            <PaintMaterial color="#8b5cf6" roughness={0.3} transparent opacity={0.75} />
          </mesh>
          <LabLabel
            position={[
              cxW + Math.cos(midMinorRad) * (rWorld + 0.36),
              BOARD_TOP + 0.28,
              czW - Math.sin(midMinorRad) * (rWorld + 0.36),
            ]}
            text={`Busur Minor ${formatNumID(metrics.minorArcCm, 1)} cm`}
            color="#047857"
            fontSize={0.16}
          />
          <LabLabel
            position={[
              cxW + Math.cos(midMajorRad) * (rWorld + 0.36),
              BOARD_TOP + 0.24,
              czW - Math.sin(midMajorRad) * (rWorld + 0.36),
            ]}
            text={`Busur Mayor ${formatNumID(metrics.majorArcCm, 1)} cm`}
            color="#6d28d9"
            fontSize={0.14}
          />
        </>
      )}

      {/* 3. Diameter Rod (d = 2r) */}
      {showDiameter && (
        <>
          <Rod a={toW(diamP1, 0.068)} b={toW(diamP2, 0.068)} radius={0.022}>
            <PaintMaterial color="#ec4899" roughness={0.25} />
          </Rod>
          <LabLabel
            position={toW(
              {
                x: (metrics.center.x + diamP2.x) * 0.5,
                y: (metrics.center.y + diamP2.y) * 0.5,
              },
              0.24,
            )}
            text={`d = ${formatNumID(metrics.diameterCm, 1)} cm`}
            color="#be185d"
            fontSize={0.16}
          />
        </>
      )}

      {/* 2. Jari-jari Rod (r) + Interactive Radius Pin */}
      {showRadius && (
        <>
          <Rod a={toW(metrics.center, 0.074)} b={toW(metrics.pointRadiusEnd, 0.074)} radius={0.024}>
            <PaintMaterial color="#0284c7" roughness={0.25} />
          </Rod>
          <group position={toW(metrics.pointRadiusEnd, 0.09)} onPointerDown={startDrag('R')}>
            <mesh castShadow>
              <cylinderGeometry args={[0.078, 0.088, 0.14, 18]} />
              <PaintMaterial color="#0284c7" />
            </mesh>
            <mesh position={[0, 0.11, 0]} castShadow>
              <sphereGeometry args={[0.072, 16, 14]} />
              <ChromeMaterial />
            </mesh>
          </group>
          <LabLabel
            position={toW(
              {
                x: (metrics.center.x + metrics.pointRadiusEnd.x) * 0.55,
                y: (metrics.center.y + metrics.pointRadiusEnd.y) * 0.55,
              },
              0.26,
            )}
            text={`r = ${formatNumID(metrics.radiusCm, 1)} cm`}
            color="#0369a1"
            fontSize={0.17}
          />
        </>
      )}

      {/* 5. Tali Busur (or auto Diameter when chord crosses O!) */}
      {showTaliBusur && (
        <>
          <Rod a={toW(metrics.pointA, 0.078)} b={toW(metrics.pointB, 0.078)} radius={0.028}>
            {metrics.isChordDiameter ? <BrassMaterial /> : <PaintMaterial color="#d97706" roughness={0.25} />}
          </Rod>
          <LabLabel
            position={toW(metrics.chordMidpoint, 0.34)}
            text={
              metrics.isChordDiameter
                ? `Diameter (d=2r=${formatNumID(metrics.diameterCm, 1)} cm)`
                : `Tali Busur = ${formatNumID(metrics.chordCm, 1)} cm`
            }
            color="#b45309"
            fontSize={0.17}
          />
        </>
      )}

      {/* 8. Apotema with Dynamic 90-deg Right-Angle Bracket */}
      {showApothem && !metrics.isChordDiameter && metrics.apothemCm > 0.25 && (
        <>
          <Rod a={toW(metrics.center, 0.08)} b={toW(metrics.chordMidpoint, 0.08)} radius={0.019}>
            <PaintMaterial color="#0d9488" roughness={0.25} />
          </Rod>
          <Rod a={pC1} b={pC2} radius={0.011} castShadow={false}>
            <ChromeMaterial />
          </Rod>
          <Rod a={pC2} b={pC3} radius={0.011} castShadow={false}>
            <ChromeMaterial />
          </Rod>
          <LabLabel
            position={toW(
              {
                x: (metrics.center.x + metrics.chordMidpoint.x) * 0.5,
                y: (metrics.center.y + metrics.chordMidpoint.y) * 0.5,
              },
              0.24,
            )}
            text={`Apotema ${formatNumID(metrics.apothemCm, 1)} cm (90 deg)`}
            color="#0f766e"
            fontSize={0.15}
          />
        </>
      )}

      {/* Draggable Points A & B on Circumference */}
      {(showBusur || showTaliBusur || showJuring || showTembereng) && (
        <>
          <group position={toW(metrics.pointA, 0.09)} onPointerDown={startDrag('A')}>
            <mesh castShadow>
              <cylinderGeometry args={[0.07, 0.08, 0.14, 16]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, 0.1, 0]} castShadow>
              <sphereGeometry args={[0.068, 16, 14]} />
              <PaintMaterial color="#ef4444" />
            </mesh>
            <LabLabel position={[0, 0.28, 0]} text="A" color="#dc2626" fontSize={0.18} />
          </group>

          <group position={toW(metrics.pointB, 0.09)} onPointerDown={startDrag('B')}>
            <mesh castShadow>
              <cylinderGeometry args={[0.07, 0.08, 0.14, 16]} />
              <BrassMaterial />
            </mesh>
            <mesh position={[0, 0.1, 0]} castShadow>
              <sphereGeometry args={[0.068, 16, 14]} />
              <PaintMaterial color="#ef4444" />
            </mesh>
            <LabLabel position={[0, 0.28, 0]} text="B" color="#dc2626" fontSize={0.18} />
          </group>
        </>
      )}

      {/* 1. Titik Pusat O (Draggable Brass Boss) */}
      {visibleElements.pusat && (
        <group position={toW(metrics.center, 0.09)} onPointerDown={startDrag('O')}>
          <mesh castShadow>
            <cylinderGeometry args={[0.085, 0.095, 0.15, 20]} />
            <CastIronMaterial />
          </mesh>
          <mesh position={[0, 0.11, 0]} castShadow>
            <sphereGeometry args={[0.08, 18, 16]} />
            <BrassMaterial />
          </mesh>
          <LabLabel position={[0, 0.3, 0]} text="O" color="#0f172a" fontSize={0.2} />
        </group>
      )}

      {/* Juring & Tembereng floating callouts */}
      {showJuring && (
        <LabLabel
          position={[
            cxW + Math.cos(midMinorRad) * rWorld * 0.56,
            BOARD_TOP + 0.22,
            czW - Math.sin(midMinorRad) * rWorld * 0.56,
          ]}
          text={`Juring ${formatPiMeasure((metrics.minorSweepDeg / 360) * metrics.radiusCm * metrics.radiusCm, piMode, 'cm^2', 1)}`}
          color="#0369a1"
          fontSize={0.15}
        />
      )}
      {showTembereng && metrics.segmentAreaCm2 > 0.5 && (
        <LabLabel
          position={[
            cxW + Math.cos(midMinorRad) * rWorld * 0.88,
            BOARD_TOP + 0.18,
            czW - Math.sin(midMinorRad) * rWorld * 0.88,
          ]}
          text={`Tembereng ${formatNumID(metrics.segmentAreaCm2, 1)} cm^2`}
          color="#c2410c"
          fontSize={0.14}
        />
      )}

      {/* Compact Board Header */}
      <LabLabel
        position={[0, BOARD_TOP + 0.25, -2.28]}
        text="Seret Pin O, A, B, atau Biru (r) Langsung di Papan Geometri"
        color="#334155"
        fontSize={0.16}
      />
    </group>
  );
};
