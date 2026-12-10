import React, { useMemo } from 'react';
import { CM_PER_UNIT, computePrincipalRays3D } from '../../../physics/opticsEngine';
import { useOptics } from '../../../store/OpticsContext';
import { ImageScreen3D } from '../ImageScreen3D';
import {
  CandleOrArrow3D,
  CurvedMirror3D,
  DashedRay3D,
  GlassLens3D,
  OpticalRail3D,
  RayBeam3D,
} from '../OpticalPrimitives';
import { useSingleOptic } from '../rayLabDerived';
import { clipPolyline, cutAtScreen, type P3 } from '../rayClip';
import { useAxisDrag } from '../useAxisDrag';
import { FreeBenchScene } from './FreeBenchScene';

/** Rays that leave the table are cut here (scene units). */
export const RAY_BOX = { xMin: -10, xMax: 10, yMin: -4.6, yMax: 4.6 };

export const RayLabScene: React.FC = () => {
  const { rayLabMode } = useOptics();
  return rayLabMode === 'bench' ? <FreeBenchScene /> : <SingleOpticScene />;
};

const SingleOpticScene: React.FC = () => {
  const {
    opticsType,
    focalLengthCm,
    objectDistanceCm,
    setObjectDistanceCm,
    objectHeightCm,
    showPrincipalRays,
    showVirtualExtensions,
    showTools,
    screenEnabled,
    screenDistanceCm,
    setScreenDistanceCm,
  } = useOptics();

  const { handlers } = useAxisDrag();
  const { output, picture, shape, screenXU } = useSingleOptic();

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

  // Outgoing rays stop at the screen (to the right of a lens, in front of a mirror).
  const drawnRays = useMemo(
    () =>
      rays.map((ray) => {
        const pts = ray.points as P3[];
        const stopped = screenEnabled ? cutAtScreen(pts, 1, screenXU, output.isMirror ? -1 : 1) : pts;
        return { ...ray, segments: clipPolyline(stopped, RAY_BOX) };
      }),
    [rays, screenEnabled, screenXU, output.isMirror]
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
    output.imageHeightCm !== null ? Math.max(-4.5, Math.min(4.5, output.imageHeightCm / CM_PER_UNIT)) : null;

  const screenLabel =
    picture.status === 'tajam' ? 'Layar — TAJAM' : picture.status === 'kabur' ? 'Layar — kabur' : 'Layar';

  return (
    <group>
      <OpticalRail3D
        length={18}
        y={-1.95}
        showRuler={showTools}
        focalCm={focalLengthCm}
        showFocalMarkers={opticsType !== 'plane_mirror'}
      />

      {/* Optical Component at x = 0 */}
      {opticsType === 'plane_mirror' && <CurvedMirror3D variant="plane" mounted />}
      {opticsType === 'concave_mirror' && <CurvedMirror3D variant="concave" mounted />}
      {opticsType === 'convex_mirror' && <CurvedMirror3D variant="convex" mounted />}
      {opticsType === 'convex_lens' && <GlassLens3D variant="convex" mounted />}
      {opticsType === 'concave_lens' && <GlassLens3D variant="concave" mounted />}

      {/* Draggable object candle */}
      <group
        {...handlers('object', objX, (x) => {
          const clamped = Math.max(-8.2, Math.min(-0.8, x));
          setObjectDistanceCm(Math.round(Math.abs(clamped) * CM_PER_UNIT));
        })}
      >
        <CandleOrArrow3D x={objX} heightU={objH} isObject label={`Benda (s=${objectDistanceCm}cm)`} />
      </group>

      {/* Draggable screen */}
      {screenEnabled && (
        <group
          {...handlers('screen', screenXU, (x) => {
            const d = Math.max(0.4, Math.min(9, Math.abs(x)));
            setScreenDistanceCm(Math.round(d * CM_PER_UNIT * 2) / 2);
          })}
        >
          <ImageScreen3D
            x={screenXU}
            shape={shape}
            picture={picture}
            highlight={picture.status === 'tajam'}
            label={`${screenLabel} (${screenDistanceCm.toString().replace('.', ',')} cm)`}
          />
        </group>
      )}

      {/* Image candle. With the screen on, a real image is only seen on the screen (finding it is the task). */}
      {(!screenEnabled || !output.isReal) && !output.isInfinity && imgX !== null && imgH !== null && Math.abs(imgX) <= 10.5 && (
        <CandleOrArrow3D
          x={imgX}
          heightU={imgH}
          isVirtual={!output.isReal}
          label={output.isReal ? 'Bayangan Nyata' : 'Bayangan Maya'}
        />
      )}

      {/* 3 Principal Rays */}
      {showPrincipalRays &&
        drawnRays.map((ray) => (
          <group key={ray.id}>
            {ray.segments.map(([a, b], idx) => (
              <RayBeam3D key={idx} start={a} end={b} color={ray.color} radius={0.025} />
            ))}
            {showVirtualExtensions && ray.virtualExtension && (
              <DashedRay3D points={ray.virtualExtension} color={ray.color} lineWidth={1.8} />
            )}
          </group>
        ))}
    </group>
  );
};
