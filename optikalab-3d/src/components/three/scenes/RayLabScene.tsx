import React, { useMemo, useState } from 'react';
import * as THREE from 'three';
import {
  CM_PER_UNIT,
  computeMirrorOrLens,
  computePrincipalRays3D,
} from '../../../physics/opticsEngine';
import { useOptics } from '../../../store/OpticsContext';
import {
  CandleOrArrow3D,
  CurvedMirror3D,
  DashedRay3D,
  GlassLens3D,
  OpticalRail3D,
  RayBeam3D,
} from '../OpticalPrimitives';

export const RayLabScene: React.FC = () => {
  const {
    opticsType,
    focalLengthCm,
    objectDistanceCm,
    setObjectDistanceCm,
    objectHeightCm,
    showPrincipalRays,
    showVirtualExtensions,
    showTools,
  } = useOptics();

  const [draggingObject, setDraggingObject] = useState(false);

  const output = useMemo(
    () =>
      computeMirrorOrLens({
        type: opticsType,
        focalLengthCm,
        objectDistanceCm,
        objectHeightCm,
      }),
    [opticsType, focalLengthCm, objectDistanceCm, objectHeightCm]
  );

  const rays = useMemo(
    () =>
      computePrincipalRays3D({
        type: opticsType,
        focalLengthCm,
        objectDistanceCm,
        objectHeightCm,
      }),
    [opticsType, focalLengthCm, objectDistanceCm, objectHeightCm]
  );

  const objX = -objectDistanceCm / CM_PER_UNIT;
  const objH = objectHeightCm / CM_PER_UNIT;

  const imgX =
    output.imageDistanceCm !== null
      ? output.isMirror
        ? -output.imageDistanceCm / CM_PER_UNIT
        : output.imageDistanceCm / CM_PER_UNIT
      : null;
  const imgH =
    output.imageHeightCm !== null
      ? Math.max(-4.5, Math.min(4.5, output.imageHeightCm / CM_PER_UNIT))
      : null;

  return (
    <group>
      <OpticalRail3D
        length={18}
        y={-1.9}
        showRuler={showTools}
        focalCm={focalLengthCm}
        showFocalMarkers={opticsType !== 'plane_mirror'}
      />

      {/* Optical Component at x = 0 */}
      {opticsType === 'plane_mirror' && <CurvedMirror3D variant="plane" />}
      {opticsType === 'concave_mirror' && <CurvedMirror3D variant="concave" />}
      {opticsType === 'convex_mirror' && <CurvedMirror3D variant="convex" />}
      {opticsType === 'convex_lens' && <GlassLens3D variant="convex" />}
      {opticsType === 'concave_lens' && <GlassLens3D variant="concave" />}

      {/* Interactive 3D Drag Handle around the Object Candle */}
      <group
        onPointerOver={() => {
          document.body.style.cursor = 'ew-resize';
        }}
        onPointerOut={() => {
          if (!draggingObject) document.body.style.cursor = 'auto';
        }}
        onPointerDown={(e) => {
          e.stopPropagation();
          setDraggingObject(true);
          document.body.style.cursor = 'ew-resize';
        }}
      >
        <CandleOrArrow3D x={objX} heightU={objH} isObject label={`Benda (s=${objectDistanceCm}cm)`} />
      </group>

      {/* Invisible drag plane while dragging object along X */}
      {draggingObject && (
        <mesh
          position={[0, 0, 0]}
          onPointerMove={(e) => {
            e.stopPropagation();
            const clampedX = Math.max(-8.2, Math.min(-0.8, e.point.x));
            setObjectDistanceCm(Math.round(Math.abs(clampedX) * CM_PER_UNIT));
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setDraggingObject(false);
            document.body.style.cursor = 'auto';
          }}
        >
          <planeGeometry args={[40, 24]} />
          <meshBasicMaterial transparent opacity={0} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Projected Image Candle (clamped visually inside rail) */}
      {!output.isInfinity && imgX !== null && imgH !== null && Math.abs(imgX) <= 10.5 && (
        <CandleOrArrow3D
          x={imgX}
          heightU={imgH}
          isVirtual={!output.isReal}
          label={output.isReal ? 'Bayangan Nyata' : 'Bayangan Maya'}
        />
      )}

      {/* 3 Principal Rays */}
      {showPrincipalRays &&
        rays.map((ray) => (
          <group key={ray.id}>
            {ray.points.slice(0, -1).map((pt, idx) => (
              <RayBeam3D
                key={idx}
                start={pt}
                end={ray.points[idx + 1]}
                color={ray.color}
                radius={0.025}
              />
            ))}
            {showVirtualExtensions && ray.virtualExtension && (
              <DashedRay3D points={ray.virtualExtension} color={ray.color} lineWidth={1.8} />
            )}
          </group>
        ))}
    </group>
  );
};
