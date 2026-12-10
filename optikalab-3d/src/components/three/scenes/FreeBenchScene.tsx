import React, { useMemo } from 'react';
import { Billboard, Text } from '@react-three/drei';
import { CM_PER_UNIT } from '../../../physics/opticsEngine';
import { BENCH_RAIL_LENGTH_CM, useOptics } from '../../../store/OpticsContext';
import { ImageScreen3D } from '../ImageScreen3D';
import { CandleOrArrow3D, DashedRay3D, GlassLens3D, OpticalRail3D, RayBeam3D } from '../OpticalPrimitives';
import { benchToScene, useBench } from '../rayLabDerived';
import { clipPolyline, type P3 } from '../rayClip';
import { useAxisDrag } from '../useAxisDrag';

const RAIL_LEN_U = BENCH_RAIL_LENGTH_CM / CM_PER_UNIT;
const BOX = { xMin: -RAIL_LEN_U / 2 - 0.5, xMax: RAIL_LEN_U / 2 + 0.5, yMin: -4.6, yMax: 4.6 };
const toCm = (xU: number) => xU * CM_PER_UNIT + BENCH_RAIL_LENGTH_CM / 2;
const snap = (cm: number) => Math.round(cm * 2) / 2;
const fmt = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');

/** Points of a traced ray (cm, rail readings) in scene units on the axis plane. */
const toScenePts = (pts: [number, number][]): P3[] => pts.map(([x, y]) => [benchToScene(x), y / CM_PER_UNIT, 0]);

/**
 * Bangku optik bebas: an object candle, up to three thin lenses and an optional screen, all
 * draggable along a 90 cm rail. Each lens forms an image that is the object of the next one.
 */
export const FreeBenchScene: React.FC = () => {
  const {
    benchObjectXCm,
    setBenchObjectXCm,
    benchLenses,
    setBenchLenses,
    benchScreenXCm,
    setBenchScreenXCm,
    objectHeightCm,
    screenEnabled,
    showPrincipalRays,
    showVirtualExtensions,
    showTools,
  } = useOptics();
  const { handlers } = useAxisDrag();
  const { system, picture, blockedLensIds } = useBench();

  const rays = useMemo(
    () =>
      system.rays.map((r) => ({
        ...r,
        segments: clipPolyline(toScenePts(r.points), BOX),
        extension: r.virtualExtension ? toScenePts(r.virtualExtension) : undefined,
      })),
    [system.rays]
  );

  const objX = benchToScene(benchObjectXCm);
  const objH = objectHeightCm / CM_PER_UNIT;
  const screenX = benchToScene(benchScreenXCm);
  const lastLensCm = system.activeLenses[system.activeLenses.length - 1]?.xCm;

  // Other items limit how far something can be dragged (keep 2 cm apart).
  const occupied = (exceptId: string) =>
    [
      exceptId === 'object' ? null : benchObjectXCm,
      exceptId === 'screen' || !screenEnabled ? null : benchScreenXCm,
      ...benchLenses.filter((l) => l.id !== exceptId).map((l) => l.xCm),
    ].filter((v): v is number => v !== null);
  const freeSpot = (id: string, wanted: number) => {
    const cm = Math.max(0, Math.min(BENCH_RAIL_LENGTH_CM, snap(wanted)));
    return occupied(id).some((o) => Math.abs(o - cm) < 2) ? null : cm;
  };

  const onRail = (cm: number) => cm >= -1 && cm <= BENCH_RAIL_LENGTH_CM + 1;
  const clampH = (hCm: number) => Math.max(-4.5, Math.min(4.5, hCm / CM_PER_UNIT));

  return (
    <group>
      <OpticalRail3D length={RAIL_LEN_U} y={-1.95} showRuler={showTools} rulerZeroX={-RAIL_LEN_U / 2} />

      {/* Object */}
      <group
        {...handlers('object', objX, (x) => {
          const cm = freeSpot('object', Math.min(toCm(x), BENCH_RAIL_LENGTH_CM - 5));
          if (cm !== null) setBenchObjectXCm(cm);
        })}
      >
        <CandleOrArrow3D x={objX} heightU={objH} isObject label={`Benda (${fmt(benchObjectXCm)} cm)`} />
      </group>

      {/* Lenses with their focal points */}
      {benchLenses.map((lens, i) => {
        const x = benchToScene(lens.xCm);
        const fU = lens.focalCm / CM_PER_UNIT;
        const blocked = blockedLensIds.includes(lens.id);
        const sign = lens.kind === 'convex' ? '+' : '−';
        return (
          <group key={lens.id}>
            <group
              {...handlers(lens.id, x, (nx) => {
                const cm = freeSpot(lens.id, toCm(nx));
                if (cm !== null)
                  setBenchLenses((prev) => prev.map((l) => (l.id === lens.id ? { ...l, xCm: cm } : l)));
              })}
            >
              <GlassLens3D variant={lens.kind} position={[x, 0, 0]} height={3.0} mounted />
              <Billboard position={[x, 1.95, 0]}>
                <Text
                  fontSize={0.24}
                  color={blocked ? '#94a3b8' : '#0f172a'}
                  anchorX="center"
                  outlineWidth={0.014}
                  outlineColor="#ffffff"
                >
                  {`L${i + 1} (f = ${sign}${fmt(lens.focalCm)} cm) · ${fmt(lens.xCm)} cm`}
                </Text>
              </Billboard>
            </group>
            {[-1, 1].map((side) => {
              const fx = x + side * fU;
              if (fx < -RAIL_LEN_U / 2 || fx > RAIL_LEN_U / 2) return null;
              return (
                <group key={side} position={[fx, 0, 0]}>
                  <mesh>
                    <sphereGeometry args={[0.06, 12, 12]} />
                    <meshStandardMaterial color="#0f172a" />
                  </mesh>
                  <Billboard position={[0, -0.3, 0.1]}>
                    <Text fontSize={0.2} color="#334155" anchorX="center" outlineWidth={0.01} outlineColor="#ffffff">
                      {`F${i + 1}`}
                    </Text>
                  </Billboard>
                </group>
              );
            })}
          </group>
        );
      })}

      {/* Intermediate images (faint) and the final image */}
      {system.images.map((img, i) => {
        const isFinal = i === system.images.length - 1;
        if (img.isInfinity || !onRail(img.xCm) || !Number.isFinite(img.heightCm)) return null;
        // With the screen on, the final real image is only seen on the screen.
        if (isFinal && screenEnabled && img.isReal) return null;
        if (!isFinal && !showVirtualExtensions) return null;
        const lensNo = benchLenses.findIndex((l) => l.id === system.activeLenses[i].id) + 1;
        const label = isFinal
          ? `Bayangan Akhir (${img.isReal ? 'nyata' : 'maya'})`
          : `Bayangan L${lensNo}${img.isReal ? '' : ' (maya)'}`;
        return (
          <CandleOrArrow3D
            key={i}
            x={benchToScene(img.xCm)}
            heightU={clampH(img.heightCm)}
            isVirtual={!isFinal || !img.isReal}
            label={label}
          />
        );
      })}

      {/* Screen */}
      {screenEnabled && (
        <group
          {...handlers('screen', screenX, (x) => {
            const cm = freeSpot('screen', Math.max(toCm(x), benchObjectXCm + 3));
            if (cm !== null) setBenchScreenXCm(cm);
          })}
        >
          <ImageScreen3D
            x={screenX}
            shape="full"
            picture={picture}
            highlight={picture.status === 'tajam'}
            label={`Layar${picture.status === 'tajam' ? ' — TAJAM' : picture.status === 'kabur' ? ' — kabur' : ''} (${fmt(benchScreenXCm)} cm)`}
          />
        </group>
      )}

      {/* Rays traced through every lens */}
      {showPrincipalRays &&
        rays.map((ray) => (
          <group key={ray.id}>
            {ray.segments.map(([a, b], idx) => (
              <RayBeam3D key={idx} start={a} end={b} color={ray.color} radius={0.022} />
            ))}
            {showVirtualExtensions && ray.extension && lastLensCm !== undefined && (
              <DashedRay3D points={ray.extension} color={ray.color} lineWidth={1.6} />
            )}
          </group>
        ))}
    </group>
  );
};
